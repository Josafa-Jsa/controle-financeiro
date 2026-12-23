// src/pages/Admin/ModalTodasFaturasAdmin.jsx
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import ModalPortal from "../../components/Visual Geral do Sistema/ModalPortal.jsx";
import { api } from "../../api/client";
import { getUser, listUsers, updateUserPermissions } from "../../auth/auth";
import { BLOQUEIO_PAGAMENTO_KEY } from "../../services/permissionService";
import {
  aplicarBloqueioPagamentoUsuario,
  removerRestricaoPagamentoEDesconectar,
} from "../../services/bloqueioPagamentoService";
import { registerDeletedContaId, salvarConta } from "../../services/contasService";
import { calcularVencimentoMesAtual, CHAVE_PIX_FIXA } from "../../services/bankPaymentService";
import { sendTelegramEvent, formatCurrencyBRL, formatDateBR } from "../../utils/telegram";

const NOME_CONTA_SYS = "SYS_Liberação e Manutenção";

function parseValorBR(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  const str = String(raw || "").trim();
  if (!str) return NaN;
  const limpo = str.includes(",")
    ? str.replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")
    : str.replace(/[^\d.-]/g, "");
  const num = Number(limpo);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : NaN;
}

export default function ModalTodasFaturasAdmin({ isOpen, onClose, onAtualizado }) {
  const [faturas, setFaturas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(false);

  // Filtros
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("Todos");
  const [filtroUsuarioKey, setFiltroUsuarioKey] = useState("Todos");

  // Formulário Nova Fatura
  const [mostrarFormNova, setMostrarFormNova] = useState(false);
  const [novoUsuarioId, setNovoUsuarioId] = useState("");
  const [novaValor, setNovaValor] = useState("");
  const [novaVencimento, setNovaVencimento] = useState(() => calcularVencimentoMesAtual(new Date()));
  const [novaDescricao, setNovaDescricao] = useState(NOME_CONTA_SYS);
  const [novaObs, setNovaObs] = useState(() => {
    const hoje = new Date();
    const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
    return `Fatura de Liberação e Manutenção Mensal (${mesAno})`;
  });
  const [gerando, setGerando] = useState(false);

  // Edição inline
  const [editandoId, setEditandoId] = useState(null);
  const [editValor, setEditValor] = useState("");
  const [editVencimento, setEditVencimento] = useState("");
  const [editStatus, setEditStatus] = useState("Pendente");
  const [editObs, setEditObs] = useState("");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Cancelamento inline
  const [confirmandoCancelId, setConfirmandoCancelId] = useState(null);
  const [cancelandoId, setCancelandoId] = useState(null);
  const [pagandoId, setPagandoId] = useState(null);

  // Invalidar pagamento & gerar nova fatura corrigida
  const [invalidandoId, setInvalidandoId] = useState(null);
  const [novoValorCorrigido, setNovoValorCorrigido] = useState("");
  const [novaDataCorrigida, setNovaDataCorrigida] = useState("");
  const [bloquearNaInvalidacao, setBloquearNaInvalidacao] = useState(true);
  const [processandoInvalidar, setProcessandoInvalidar] = useState(false);

  const carregarDados = async () => {
    setCarregando(true);
    try {
      const [respContas, listaUsers] = await Promise.all([
        api.get("/contas", {
          params: { verTodas: "true", isAdmin: "true" },
        }),
        Promise.resolve(listUsers()).catch(() => []),
      ]);

      const usersArr = Array.isArray(listaUsers) ? listaUsers : [];
      setUsuarios(usersArr);

      const mapaEmail = {};
      const mapaId = {};
      usersArr.forEach((u) => {
        const em = String(u?.email || "").trim().toLowerCase();
        const uid = String(u?.id || "").trim();
        if (em) mapaEmail[em] = u;
        if (uid) mapaId[uid] = u;
      });

      const todas = Array.isArray(respContas.data) ? respContas.data : [];

      // Seleciona faturas geradas pelo Admin para usuários (evita duplicar o par A Pagar + A Receber na listagem)
      const idsUsuarioPresentes = new Set();
      const listaConsolidada = [];

      // 1. Primeiro adiciona todas as faturas lado Usuário (FATURA_USUARIO_ESPELHO / FATURA_ADMIN_MANUAL)
      for (const c of todas) {
        const refTipo = String(c.referenciaTipo || c.referencia_tipo || "").trim();
        if (refTipo === "FATURA_USUARIO_ESPELHO" || refTipo === "FATURA_ADMIN_MANUAL") {
          idsUsuarioPresentes.add(String(c.id));
          const cEmail = String(c.userEmail || c.user_email || "").trim().toLowerCase();
          const cId = String(c.userId || c.user_id || "").trim();
          const userObj = (cEmail && mapaEmail[cEmail]) || (cId && mapaId[cId]) || null;

          listaConsolidada.push({
            ...c,
            contaUsuarioId: c.id,
            contaAdminId: refTipo === "FATURA_USUARIO_ESPELHO" ? (c.referenciaId || c.referencia_id || null) : null,
            usuarioNome: userObj?.name || userObj?.nome || userObj?.username || c.cliente || cEmail || "Usuário",
            usuarioEmail: cEmail || userObj?.email || "",
            usuarioId: cId || String(userObj?.id || ""),
            usuarioFilial: userObj?.filial || c.filial || "Filial Particular",
          });
        }
      }

      // 2. Fallback: se existir alguma FATURA_ADMIN_RECEBER órfã (sem o par usuário), exibe também
      for (const c of todas) {
        const refTipo = String(c.referenciaTipo || c.referencia_tipo || "").trim();
        const refId = String(c.referenciaId || c.referencia_id || "").trim();
        if (refTipo === "FATURA_ADMIN_RECEBER" && (!refId || !idsUsuarioPresentes.has(refId))) {
          const m = String(c.observacao || "").match(/Cobrança de\s+([^•(]+?)(?:\s*\(([^)]+)\))?(?:\s*•|$)/i);
          const nomeExtraido = m && m[1] ? m[1].trim() : (c.cliente || "Usuário");
          const emailExtraido = m && m[2] && m[2].includes("@") ? m[2].trim().toLowerCase() : "";
          const userObj = emailExtraido ? mapaEmail[emailExtraido] : null;

          listaConsolidada.push({
            ...c,
            contaUsuarioId: refId || null,
            contaAdminId: c.id,
            usuarioNome: userObj?.name || userObj?.nome || nomeExtraido,
            usuarioEmail: emailExtraido || userObj?.email || "",
            usuarioId: String(userObj?.id || ""),
            usuarioFilial: userObj?.filial || c.filial || "Filial Particular",
          });
        }
      }

      listaConsolidada.sort(
        (a, b) =>
          String(b.vencimento || "").localeCompare(String(a.vencimento || "")) ||
          Number(b.id || 0) - Number(a.id || 0)
      );

      setFaturas(listaConsolidada);
    } catch (err) {
      console.error("Erro ao carregar todas as faturas:", err);
      toast.error("Não foi possível carregar as faturas geradas.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const hoje = new Date();
      const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
      setBusca("");
      setFiltroStatus("Todos");
      setFiltroUsuarioKey("Todos");
      setMostrarFormNova(false);
      setNovaValor("");
      setNovaVencimento(calcularVencimentoMesAtual(hoje));
      setNovaDescricao(NOME_CONTA_SYS);
      setNovaObs(`Fatura de Liberação e Manutenção Mensal (${mesAno})`);
      setEditandoId(null);
      setConfirmandoCancelId(null);
      carregarDados();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const usuariosUnicosComFatura = useMemo(() => {
    const map = new Map();
    faturas.forEach((f) => {
      const key = f.usuarioEmail || f.usuarioId || f.usuarioNome;
      if (key && !map.has(key)) {
        map.set(key, { key, nome: f.usuarioNome, email: f.usuarioEmail });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [faturas]);

  const faturasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return faturas.filter((f) => {
      if (filtroStatus !== "Todos" && String(f.status || "Pendente") !== filtroStatus) return false;
      const uKey = f.usuarioEmail || f.usuarioId || f.usuarioNome;
      if (filtroUsuarioKey !== "Todos" && uKey !== filtroUsuarioKey) return false;
      if (q) {
        const match =
          String(f.usuarioNome || "").toLowerCase().includes(q) ||
          String(f.usuarioEmail || "").toLowerCase().includes(q) ||
          String(f.usuarioFilial || "").toLowerCase().includes(q) ||
          String(f.descricao || "").toLowerCase().includes(q) ||
          String(f.codigo || f.id || "").toLowerCase().includes(q) ||
          String(f.observacao || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [faturas, busca, filtroStatus, filtroUsuarioKey]);

  const resumo = useMemo(() => {
    let pendentes = 0;
    let pagas = 0;
    let valorPendente = 0;
    let valorPago = 0;
    faturas.forEach((f) => {
      const val = Number(f.valor || 0);
      if (String(f.status || "").toLowerCase() === "pago") {
        pagas++;
        valorPago += val;
      } else {
        pendentes++;
        valorPendente += val;
      }
    });
    return { total: faturas.length, pendentes, pagas, valorPendente, valorPago };
  }, [faturas]);

  const handleGerarNovaFatura = async (e) => {
    e.preventDefault();
    const targetUser = usuarios.find((u) => String(u.id) === String(novoUsuarioId));
    if (!targetUser) {
      toast.warn("Selecione o usuário para gerar a fatura.");
      return;
    }
    const valorNum = parseValorBR(novaValor);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      toast.warn("Informe um valor válido maior que zero.");
      return;
    }
    if (!novaVencimento) {
      toast.warn("Informe a data de vencimento.");
      return;
    }

    const userEmail = String(targetUser.email || "").trim().toLowerCase();
    const userId = String(targetUser.id || "").trim();
    const userName = targetUser.name || targetUser.nome || targetUser.username || "Usuário";
    const filialUser = String(targetUser.filial || "Filial Particular").trim();
    const mesAno = String(novaVencimento).slice(0, 7);
    const descFinal = String(novaDescricao || NOME_CONTA_SYS).trim() || NOME_CONTA_SYS;
    const obsFinal = String(novaObs || "").trim() || `Fatura de Liberação e Manutenção Mensal (${mesAno})`;

    setGerando(true);
    try {
      const curLogado = getUser() || {};
      const emailLogado = String(curLogado.email || "").toLowerCase().trim();
      const idLogado = String(curLogado.id || "").trim();
      const isSameUser = (userEmail && emailLogado === userEmail) || (userId && idLogado === userId);

      const idUsuario = Date.now();
      const idAdmin = idUsuario + 1;
      const codU = String(idUsuario).slice(-6);
      const codA = String(idAdmin).slice(-6);

      const faturaUsuario = {
        id: idUsuario,
        codigo: codU,
        codigoConta: codU,
        descricao: descFinal,
        tipo: "Pagar",
        valor: valorNum,
        vencimento: novaVencimento,
        status: "Pendente",
        observacao: `${obsFinal} • Chave PIX (CNPJ): ${CHAVE_PIX_FIXA}`,
        chavePix: CHAVE_PIX_FIXA,
        cliente: userName,
        userEmail,
        userId,
        filial: filialUser,
        referenciaTipo: !isSameUser ? "FATURA_USUARIO_ESPELHO" : "FATURA_ADMIN_MANUAL",
        referenciaId: !isSameUser ? String(idAdmin) : null,
        editada: true,
      };

      await api.post("/contas", faturaUsuario, {
        headers: {
          ...(userEmail ? { "x-user-email": userEmail } : {}),
          ...(userId ? { "x-user-id": userId } : {}),
        },
      });

      if (!isSameUser) {
        const faturaAdmin = {
          id: idAdmin,
          codigo: codA,
          codigoConta: codA,
          descricao: `${descFinal} — ${userName}`,
          tipo: "Receber",
          valor: valorNum,
          vencimento: novaVencimento,
          status: "Pendente",
          observacao: `Cobrança de ${userName} (${userEmail || "ID #" + userId}) • ${obsFinal} • Chave PIX: ${CHAVE_PIX_FIXA}`,
          chavePix: CHAVE_PIX_FIXA,
          cliente: userName,
          userEmail: "jsa@jsa.com",
          userId: idLogado || null,
          filial: filialUser,
          referenciaTipo: "FATURA_ADMIN_RECEBER",
          referenciaId: String(idUsuario),
          editada: true,
        };

        await api.post("/contas", faturaAdmin, {
          headers: {
            "x-user-email": "jsa@jsa.com",
            ...(idLogado ? { "x-user-id": idLogado } : {}),
          },
        });
      } else {
        await salvarConta(faturaUsuario, { silencioso: true });
      }

      toast.success(`💳 Fatura de ${formatCurrencyBRL(valorNum)} gerada para ${userName}!`);
      setNovaValor("");
      setMostrarFormNova(false);
      await carregarDados();
      onAtualizado?.();

      sendTelegramEvent({
        title: "Fatura Gerada pelo Admin",
        emoji: "💳",
        screen: "Central de Faturas (Admin)",
        lines: [
          `Usuário: ${userName}`,
          `E-mail: ${userEmail || "Não informado"}`,
          `Valor: ${formatCurrencyBRL(valorNum)}`,
          `Vencimento: ${formatDateBR(novaVencimento)}`,
          `Chave PIX: ${CHAVE_PIX_FIXA}`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao gerar fatura:", err);
      toast.error("Erro ao gerar fatura.");
    } finally {
      setGerando(false);
    }
  };

  const iniciarEdicao = (f) => {
    setConfirmandoCancelId(null);
    setEditandoId(f.id);
    setEditValor(Number(f.valor || 0).toFixed(2));
    setEditVencimento(String(f.vencimento || "").slice(0, 10));
    setEditStatus(f.status || "Pendente");
    setEditObs(f.observacao || "");
  };

  const handleSalvarEdicao = async (f) => {
    const valorNum = parseValorBR(editValor);
    if (!Number.isFinite(valorNum) || valorNum < 0) {
      toast.warn("Informe um valor válido.");
      return;
    }
    if (!editVencimento) {
      toast.warn("Informe a data de vencimento.");
      return;
    }

    setSalvandoEdicao(true);
    try {
      const dataPag =
        editStatus === "Pago" ? f.dataPagamento || new Date().toISOString().slice(0, 10) : null;

      if (f.contaUsuarioId) {
        await api.put(
          `/contas/${f.contaUsuarioId}`,
          {
            valor: valorNum,
            vencimento: editVencimento,
            status: editStatus,
            dataPagamento: dataPag,
            observacao: String(editObs || "").trim(),
            editada: true,
            ...(f.usuarioEmail ? { userEmail: f.usuarioEmail } : {}),
          },
          { headers: { "x-user-email": f.usuarioEmail || "" } }
        );
      }

      if (f.contaAdminId) {
        await api
          .put(
            `/contas/${f.contaAdminId}`,
            {
              valor: valorNum,
              vencimento: editVencimento,
              status: editStatus,
              dataPagamento: dataPag,
              observacao: `Cobrança de ${f.usuarioNome} (${f.usuarioEmail || "ID #" + f.usuarioId}) • ${String(editObs || "").trim()}`,
              editada: true,
              userEmail: "jsa@jsa.com",
            },
            { headers: { "x-user-email": "jsa@jsa.com" } }
          )
          .catch(() => {});
      }

      toast.success(`✅ Fatura #${f.codigo || f.id} de ${f.usuarioNome} atualizada!`);
      setEditandoId(null);
      await carregarDados();
      onAtualizado?.();
    } catch (err) {
      console.error("Erro ao editar fatura:", err);
      toast.error("Erro ao salvar alterações da fatura.");
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const handleMarcarPago = async (f) => {
    setPagandoId(f.id);
    try {
      const hojeIso = new Date().toISOString().slice(0, 10);
      if (f.contaUsuarioId) {
        await api.put(
          `/contas/${f.contaUsuarioId}`,
          {
            status: "Pago",
            dataPagamento: hojeIso,
            editada: true,
            ...(f.usuarioEmail ? { userEmail: f.usuarioEmail } : {}),
          },
          { headers: { "x-user-email": f.usuarioEmail || "" } }
        );
      }
      if (f.contaAdminId) {
        await api
          .put(
            `/contas/${f.contaAdminId}`,
            {
              status: "Pago",
              dataPagamento: hojeIso,
              editada: true,
              userEmail: "jsa@jsa.com",
            },
            { headers: { "x-user-email": "jsa@jsa.com" } }
          )
          .catch(() => {});
      }

      toast.success(`✅ Fatura #${f.codigo || f.id} de ${f.usuarioNome} marcada como PAGA!`);
      await carregarDados();
      onAtualizado?.();

      sendTelegramEvent({
        title: "Fatura Marcada como PAGA (Admin)",
        emoji: "✅",
        screen: "Central de Faturas",
        lines: [
          `Usuário: ${f.usuarioNome} (${f.usuarioEmail || "-"})`,
          `Fatura: #${f.codigo || f.id}`,
          `Valor: ${formatCurrencyBRL(Number(f.valor || 0))}`,
          `Status: PAGO`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao marcar fatura como paga:", err);
      toast.error("Erro ao atualizar status para Pago.");
    } finally {
      setPagandoId(null);
    }
  };

  const abrirInvalidacao = (f) => {
    setEditandoId(null);
    setConfirmandoCancelId(null);
    setInvalidandoId(f.id);
    setNovoValorCorrigido(Number(f.valor || 0).toFixed(2));
    setNovaDataCorrigida(String(f.vencimento || new Date().toISOString().slice(0, 10)).slice(0, 10));
    setBloquearNaInvalidacao(true);
  };

  const handleConfirmarInvalidarENova = async (f) => {
    const valorNum = parseValorBR(novoValorCorrigido);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      toast.warn("Informe um valor corrigido válido maior que zero.");
      return;
    }
    if (!novaDataCorrigida) {
      toast.warn("Informe a nova data de vencimento.");
      return;
    }

    setProcessandoInvalidar(true);
    try {
      // 1. Apaga a fatura atual (Usuário A Pagar + Admin A Receber)
      if (f.contaUsuarioId) {
        registerDeletedContaId(f.contaUsuarioId);
        await api
          .delete(`/contas/${f.contaUsuarioId}`, {
            headers: { "x-user-email": f.usuarioEmail || "" },
          })
          .catch(() => {});
      }
      if (f.contaAdminId) {
        registerDeletedContaId(f.contaAdminId);
        await api
          .delete(`/contas/${f.contaAdminId}`, {
            headers: { "x-user-email": "jsa@jsa.com" },
          })
          .catch(() => {});
      }

      // 2. Gera nova fatura espelhada com valor corrigido e nova data
      const curLogado = getUser() || {};
      const idLogado = String(curLogado.id || "").trim();
      const idUsuarioNova = Date.now();
      const idAdminNova = idUsuarioNova + 1;
      const codU = String(idUsuarioNova).slice(-6);
      const codA = String(idAdminNova).slice(-6);
      const mesAno = String(novaDataCorrigida).slice(0, 7);
      const obsBase = `Fatura reemitida após pagamento não confirmado (${mesAno})`;

      await api.post(
        "/contas",
        {
          id: idUsuarioNova,
          codigo: codU,
          codigoConta: codU,
          descricao: NOME_CONTA_SYS,
          tipo: "Pagar",
          valor: valorNum,
          vencimento: novaDataCorrigida,
          status: "Pendente",
          observacao: `${obsBase} • Chave PIX (CNPJ): ${CHAVE_PIX_FIXA}`,
          chavePix: CHAVE_PIX_FIXA,
          cliente: f.usuarioNome,
          userEmail: f.usuarioEmail,
          userId: f.usuarioId,
          filial: f.usuarioFilial,
          referenciaTipo: "FATURA_USUARIO_ESPELHO",
          referenciaId: String(idAdminNova),
          editada: true,
        },
        {
          headers: {
            ...(f.usuarioEmail ? { "x-user-email": f.usuarioEmail } : {}),
            ...(f.usuarioId ? { "x-user-id": String(f.usuarioId) } : {}),
          },
        }
      );

      await api.post(
        "/contas",
        {
          id: idAdminNova,
          codigo: codA,
          codigoConta: codA,
          descricao: `${NOME_CONTA_SYS} — ${f.usuarioNome}`,
          tipo: "Receber",
          valor: valorNum,
          vencimento: novaDataCorrigida,
          status: "Pendente",
          observacao: `Cobrança de ${f.usuarioNome} (${f.usuarioEmail || "ID #" + f.usuarioId}) • ${obsBase} • Chave PIX: ${CHAVE_PIX_FIXA}`,
          chavePix: CHAVE_PIX_FIXA,
          cliente: f.usuarioNome,
          userEmail: "jsa@jsa.com",
          userId: idLogado || null,
          filial: f.usuarioFilial,
          referenciaTipo: "FATURA_ADMIN_RECEBER",
          referenciaId: String(idUsuarioNova),
          editada: true,
        },
        {
          headers: {
            "x-user-email": "jsa@jsa.com",
            ...(idLogado ? { "x-user-id": idLogado } : {}),
          },
        }
      );

      // 3. Bloqueia telas do usuário (se marcado)
      if (bloquearNaInvalidacao) {
        await aplicarBloqueioPagamentoUsuario({
          userId: f.usuarioId,
          userEmail: f.usuarioEmail,
        });
      }

      toast.warning(
        `🚫 Pagamento invalidado! Fatura anterior apagada e nova fatura de ${formatCurrencyBRL(valorNum)} gerada para ${f.usuarioNome}.`
      );
      setInvalidandoId(null);
      await carregarDados();
      onAtualizado?.();
    } catch (err) {
      console.error("Erro ao invalidar e gerar nova fatura:", err);
      toast.error("Erro ao invalidar pagamento e gerar nova fatura.");
    } finally {
      setProcessandoInvalidar(false);
    }
  };

  const handleCancelarFatura = async (f) => {
    setCancelandoId(f.id);
    try {
      if (f.contaUsuarioId) {
        registerDeletedContaId(f.contaUsuarioId);
        await api
          .delete(`/contas/${f.contaUsuarioId}`, {
            headers: { "x-user-email": f.usuarioEmail || "" },
          })
          .catch(() => {});
      }
      if (f.contaAdminId) {
        registerDeletedContaId(f.contaAdminId);
        await api
          .delete(`/contas/${f.contaAdminId}`, {
            headers: { "x-user-email": "jsa@jsa.com" },
          })
          .catch(() => {});
      }

      // Remove a restrição de pagamento e desconecta o usuário para atualizar a sessão
      await removerRestricaoPagamentoEDesconectar({
        userId: f.usuarioId,
        userEmail: f.usuarioEmail,
        motivo: "Fatura cancelada pelo Administrador. Restrição de pagamento removida. Conecte-se novamente.",
      });

      toast.success(`🚫 Fatura #${f.codigo || f.id} de ${f.usuarioNome} cancelada! Restrição removida e usuário desconectado.`);
      setConfirmandoCancelId(null);
      if (editandoId === f.id) setEditandoId(null);
      await carregarDados();
      onAtualizado?.();
    } catch (err) {
      console.error("Erro ao cancelar fatura:", err);
      toast.error("Erro ao cancelar fatura.");
    } finally {
      setCancelandoId(null);
    }
  };

  if (!isOpen) return null;

  const inputStyle = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid rgba(148, 163, 184, 0.28)",
    background: "#0f172a",
    color: "#f8fafc",
    fontSize: "13px",
    boxSizing: "border-box",
  };

  const labelStyle = {
    display: "block",
    fontSize: "11.5px",
    fontWeight: 600,
    color: "#94a3b8",
    marginBottom: "4px",
  };

  return (
    <ModalPortal>
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(2, 6, 23, 0.82)",
          backdropFilter: "blur(6px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10060,
          padding: "16px",
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "980px",
            maxHeight: "92vh",
            background: "linear-gradient(180deg, #0f172a 0%, #0b1120 100%)",
            border: "1px solid rgba(16, 185, 129, 0.4)",
            borderRadius: "16px",
            boxShadow: "0 25px 70px rgba(0, 0, 0, 0.72)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            color: "#e2e8f0",
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              padding: "16px 22px",
              borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              background: "rgba(15, 23, 42, 0.95)",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 800, color: "#f8fafc", display: "flex", alignItems: "center", gap: "8px" }}>
                <span>💳</span> Central de Faturas dos Usuários (ADMIN)
              </h3>
              <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "#94a3b8" }}>
                Visualize, gere, edite valores/datas, marque como pago ou cancele faturas de todos os usuários com sincronização automática.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: "rgba(148, 163, 184, 0.12)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                color: "#e2e8f0",
                borderRadius: "8px",
                width: "34px",
                height: "34px",
                cursor: "pointer",
                fontSize: "16px",
                fontWeight: 700,
              }}
              title="Fechar"
            >
              ✕
            </button>
          </div>

          {/* Cards de Resumo */}
          <div
            style={{
              padding: "12px 22px",
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: "10px",
              background: "rgba(15, 23, 42, 0.6)",
              borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
            }}
          >
            <div style={{ padding: "10px 12px", borderRadius: "10px", background: "rgba(56, 189, 248, 0.1)", border: "1px solid rgba(56, 189, 248, 0.28)" }}>
              <div style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>TOTAL DE FATURAS</div>
              <div style={{ fontSize: "18px", fontWeight: 800, color: "#7dd3fc", marginTop: "2px" }}>{resumo.total}</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: "10px", background: "rgba(245, 158, 11, 0.1)", border: "1px solid rgba(245, 158, 11, 0.28)" }}>
              <div style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>PENDENTES ({resumo.pendentes})</div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "#fbbf24", marginTop: "2px" }}>{formatCurrencyBRL(resumo.valorPendente)}</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: "10px", background: "rgba(16, 185, 129, 0.1)", border: "1px solid rgba(16, 185, 129, 0.28)" }}>
              <div style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>PAGAS ({resumo.pagas})</div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "#34d399", marginTop: "2px" }}>{formatCurrencyBRL(resumo.valorPago)}</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: "10px", background: "rgba(16, 185, 129, 0.08)", border: "1px solid rgba(52, 211, 153, 0.28)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>CHAVE PIX FIXA (CNPJ)</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", marginTop: "2px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#34d399", fontFamily: "monospace" }}>{CHAVE_PIX_FIXA}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(CHAVE_PIX_FIXA).then(() => toast.success(`Chave PIX ${CHAVE_PIX_FIXA} copiada!`)).catch(() => {});
                  }}
                  style={{ padding: "2px 7px", borderRadius: "5px", border: "1px solid rgba(52, 211, 153, 0.4)", background: "rgba(16, 185, 129, 0.2)", color: "#34d399", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
                >
                  📋
                </button>
              </div>
            </div>
          </div>

          {/* Barra de Filtros e Ações */}
          <div
            style={{
              padding: "12px 22px",
              borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              alignItems: "center",
              justifyContent: "space-between",
              background: "rgba(30, 41, 59, 0.3)",
            }}
          >
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", flex: 1, minWidth: "280px" }}>
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="🔍 Buscar por usuário, e-mail, código ou filial..."
                style={{ ...inputStyle, maxWidth: "280px" }}
              />
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                style={{ ...inputStyle, width: "auto", minWidth: "130px" }}
              >
                <option value="Todos">Status: Todos</option>
                <option value="Pendente">Pendente</option>
                <option value="Em Análise">⏳ Em Análise</option>
                <option value="Pago">Pago</option>
              </select>
              <select
                value={filtroUsuarioKey}
                onChange={(e) => setFiltroUsuarioKey(e.target.value)}
                style={{ ...inputStyle, width: "auto", minWidth: "170px", maxWidth: "230px" }}
              >
                <option value="Todos">Todos os Usuários</option>
                {usuariosUnicosComFatura.map((u) => (
                  <option key={u.key} value={u.key}>
                    {u.nome}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={carregarDados}
                disabled={carregando}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  border: "1px solid rgba(148, 163, 184, 0.25)",
                  background: "rgba(30, 41, 59, 0.85)",
                  color: "#cbd5e1",
                }}
              >
                🔄 Atualizar
              </button>
              <button
                type="button"
                onClick={() => setMostrarFormNova((v) => !v)}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "1px solid rgba(16, 185, 129, 0.5)",
                  background: mostrarFormNova
                    ? "rgba(148, 163, 184, 0.2)"
                    : "linear-gradient(135deg, #10b981, #059669)",
                  color: "#ffffff",
                }}
              >
                {mostrarFormNova ? "✕ Fechar Formulário" : "➕ Gerar Nova Fatura"}
              </button>
            </div>
          </div>

          {/* Conteúdo rolável */}
          <div style={{ padding: "16px 22px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "12px" }}>
            {/* Formulário de Nova Fatura */}
            {mostrarFormNova && (
              <form
                onSubmit={handleGerarNovaFatura}
                style={{
                  padding: "14px",
                  borderRadius: "12px",
                  background: "rgba(16, 185, 129, 0.08)",
                  border: "1px solid rgba(16, 185, 129, 0.35)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#34d399" }}>
                  💳 Gerar Nova Fatura (A Pagar para o Usuário • A Receber para o ADMIN)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={labelStyle}>Usuário *</label>
                    <select
                      value={novoUsuarioId}
                      onChange={(e) => setNovoUsuarioId(e.target.value)}
                      style={inputStyle}
                      required
                    >
                      <option value="">-- Selecione o usuário --</option>
                      {usuarios.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name || u.nome || u.username} ({u.filial || "Filial Particular"})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Valor a ser Cobrado (R$) *</label>
                    <input
                      type="text"
                      value={novaValor}
                      onChange={(e) => setNovaValor(e.target.value)}
                      placeholder="Ex: 50,00"
                      style={{ ...inputStyle, borderColor: "rgba(16, 185, 129, 0.55)", fontWeight: 700 }}
                      required
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Data de Vencimento *</label>
                    <input
                      type="date"
                      value={novaVencimento}
                      onChange={(e) => setNovaVencimento(e.target.value)}
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={labelStyle}>Chave PIX Fixa (CNPJ)</label>
                    <input
                      type="text"
                      value={CHAVE_PIX_FIXA}
                      readOnly
                      style={{ ...inputStyle, color: "#34d399", fontWeight: 700, fontFamily: "monospace" }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Descrição</label>
                    <input
                      type="text"
                      value={novaDescricao}
                      onChange={(e) => setNovaDescricao(e.target.value)}
                      style={inputStyle}
                      required
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Observação</label>
                    <input
                      type="text"
                      value={novaObs}
                      onChange={(e) => setNovaObs(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setMostrarFormNova(false)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: "8px",
                      border: "1px solid rgba(148, 163, 184, 0.3)",
                      background: "transparent",
                      color: "#cbd5e1",
                      cursor: "pointer",
                      fontSize: "12.5px",
                      fontWeight: 600,
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={gerando}
                    style={{
                      padding: "7px 16px",
                      borderRadius: "8px",
                      border: "none",
                      background: "linear-gradient(135deg, #10b981, #059669)",
                      color: "#fff",
                      cursor: "pointer",
                      fontSize: "12.5px",
                      fontWeight: 700,
                    }}
                  >
                    {gerando ? "Gerando..." : "💳 Gerar Fatura"}
                  </button>
                </div>
              </form>
            )}

            {/* Lista consolidada */}
            {carregando ? (
              <div style={{ textAlign: "center", padding: "40px 16px", color: "#94a3b8" }}>
                Carregando todas as faturas geradas...
              </div>
            ) : faturasFiltradas.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "40px 20px",
                  borderRadius: "12px",
                  background: "rgba(30, 41, 59, 0.35)",
                  border: "1px dashed rgba(148, 163, 184, 0.25)",
                  color: "#94a3b8",
                }}
              >
                <div style={{ fontSize: "30px", marginBottom: "8px" }}>💳</div>
                <div style={{ fontSize: "14.5px", fontWeight: 600, color: "#cbd5e1" }}>
                  Nenhuma fatura gerada encontrada com os filtros selecionados.
                </div>
                <div style={{ fontSize: "12.5px", marginTop: "4px" }}>
                  Clique em <strong>➕ Gerar Nova Fatura</strong> acima para criar uma fatura para qualquer usuário.
                </div>
              </div>
            ) : (
              faturasFiltradas.map((f) => {
                const estaEditando = editandoId === f.id;
                const estaConfirmandoCancel = confirmandoCancelId === f.id;
                const isPago = String(f.status || "").toLowerCase() === "pago";
                const isEmAnalise = String(f.status || "").toLowerCase() === "em análise";

                return (
                  <div
                    key={f.id}
                    className={isEmAnalise ? "fatura-em-analise-admin" : undefined}
                    style={{
                      padding: "14px 16px",
                      borderRadius: "12px",
                      background: estaEditando
                        ? "rgba(56, 189, 248, 0.08)"
                        : "rgba(30, 41, 59, 0.55)",
                      border: estaEditando
                        ? "1px solid rgba(56, 189, 248, 0.45)"
                        : estaConfirmandoCancel
                        ? "1px solid rgba(239, 68, 68, 0.5)"
                        : "1px solid rgba(148, 163, 184, 0.16)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span
                            style={{
                              fontFamily: "monospace",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "5px",
                              background: "rgba(52, 211, 153, 0.15)",
                              color: "#34d399",
                              border: "1px solid rgba(52, 211, 153, 0.3)",
                            }}
                          >
                            #{f.codigo || f.id}
                          </span>
                          <span
                            style={{
                              fontSize: "12.5px",
                              fontWeight: 700,
                              padding: "2px 9px",
                              borderRadius: "6px",
                              background: "rgba(56, 189, 248, 0.16)",
                              border: "1px solid rgba(56, 189, 248, 0.35)",
                              color: "#7dd3fc",
                            }}
                          >
                            👤 {f.usuarioNome}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "2px 8px",
                              borderRadius: "6px",
                              background: "rgba(148, 163, 184, 0.14)",
                              color: "#cbd5e1",
                            }}
                          >
                            🏢 {f.usuarioFilial}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: isPago ? "rgba(16, 185, 129, 0.2)" : "rgba(245, 158, 11, 0.2)",
                              color: isPago ? "#34d399" : "#fbbf24",
                              border: `1px solid ${isPago ? "rgba(16, 185, 129, 0.4)" : "rgba(245, 158, 11, 0.4)"}`,
                            }}
                          >
                            {f.status || "Pendente"}
                          </span>
                        </div>
                        <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#f8fafc", marginTop: "6px" }}>
                          {f.descricao}
                        </div>
                        {f.usuarioEmail && (
                          <div style={{ fontSize: "11.5px", color: "#94a3b8", marginTop: "2px" }}>
                            E-mail: {f.usuarioEmail}
                          </div>
                        )}
                        {f.observacao && (
                          <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "3px" }}>
                            {f.observacao}
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "17px", fontWeight: 800, color: "#f8fafc" }}>
                          {formatCurrencyBRL(Number(f.valor || 0))}
                        </div>
                        <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                          Vencimento: <strong style={{ color: "#cbd5e1" }}>{formatDateBR(f.vencimento)}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Edição Inline */}
                    {estaEditando && (
                      <div
                        style={{
                          paddingTop: "10px",
                          borderTop: "1px solid rgba(148, 163, 184, 0.16)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                          <div>
                            <label style={labelStyle}>Novo Valor (R$)</label>
                            <input type="text" value={editValor} onChange={(e) => setEditValor(e.target.value)} style={inputStyle} />
                          </div>
                          <div>
                            <label style={labelStyle}>Nova Data de Vencimento</label>
                            <input type="date" value={editVencimento} onChange={(e) => setEditVencimento(e.target.value)} style={inputStyle} />
                          </div>
                          <div>
                            <label style={labelStyle}>Status</label>
                            <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={inputStyle}>
                              <option value="Pendente">Pendente</option>
                              <option value="Pago">Pago</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label style={labelStyle}>Observação</label>
                          <input type="text" value={editObs} onChange={(e) => setEditObs(e.target.value)} style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setEditandoId(null)}
                            style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid rgba(148, 163, 184, 0.3)", background: "transparent", color: "#cbd5e1", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={salvandoEdicao}
                            onClick={() => handleSalvarEdicao(f)}
                            style={{ padding: "6px 14px", borderRadius: "8px", border: "none", background: "linear-gradient(135deg, #0ea5e9, #2563eb)", color: "#fff", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
                          >
                            {salvandoEdicao ? "Salvando..." : "💾 Salvar Alterações"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Confirmação de Cancelamento Inline */}
                    {estaConfirmandoCancel && (
                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          background: "rgba(239, 68, 68, 0.12)",
                          border: "1px solid rgba(239, 68, 68, 0.4)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "10px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontSize: "12.5px", color: "#fca5a5", fontWeight: 600 }}>
                          Confirmar cancelamento desta fatura? Ela será removida do A Pagar do usuário e do A Receber do ADMIN.
                        </span>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setConfirmandoCancelId(null)}
                            style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid rgba(148, 163, 184, 0.35)", background: "transparent", color: "#e2e8f0", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={cancelandoId === f.id}
                            onClick={() => handleCancelarFatura(f)}
                            style={{ padding: "5px 12px", borderRadius: "7px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
                          >
                            {cancelandoId === f.id ? "Cancelando..." : "🚫 Sim, Cancelar Fatura"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Painel Inline: Invalidar Pagamento & Gerar Nova Fatura Corrigida */}
                    {invalidandoId === f.id && (
                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          background: "rgba(239, 68, 68, 0.12)",
                          border: "1px solid rgba(239, 68, 68, 0.45)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#fca5a5" }}>
                          🚫 Invalidar pagamento, apagar fatura atual e gerar nova fatura corrigida:
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                          <div>
                            <label style={labelStyle}>Novo Valor Corrigido (R$)</label>
                            <input type="text" value={novoValorCorrigido} onChange={(e) => setNovoValorCorrigido(e.target.value)} style={inputStyle} />
                          </div>
                          <div>
                            <label style={labelStyle}>Nova Data de Vencimento</label>
                            <input type="date" value={novaDataCorrigida} onChange={(e) => setNovaDataCorrigida(e.target.value)} style={inputStyle} />
                          </div>
                        </div>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#fecaca", cursor: "pointer" }}>
                          <input type="checkbox" checked={bloquearNaInvalidacao} onChange={(e) => setBloquearNaInvalidacao(e.target.checked)} />
                          🔒 Bloquear demais telas do usuário (somente Contas com a nova fatura e Chamados leitura)
                        </label>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setInvalidandoId(null)}
                            style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid rgba(148, 163, 184, 0.35)", background: "transparent", color: "#e2e8f0", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={processandoInvalidar}
                            onClick={() => handleConfirmarInvalidarENova(f)}
                            style={{ padding: "6px 14px", borderRadius: "7px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
                          >
                            {processandoInvalidar ? "Processando..." : "🚫 Invalidar & Gerar Nova"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Ações do Card */}
                    {!estaEditando && !estaConfirmandoCancel && invalidandoId !== f.id && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          gap: "8px",
                          flexWrap: "wrap",
                          paddingTop: "8px",
                          borderTop: "1px solid rgba(148, 163, 184, 0.1)",
                        }}
                      >
                        {!isPago && (
                          <button
                            type="button"
                            disabled={pagandoId === f.id}
                            onClick={() => handleMarcarPago(f)}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "1px solid #10b981",
                              background: "linear-gradient(135deg, #10b981, #059669)",
                              color: "#ffffff",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                          >
                            {pagandoId === f.id ? "Atualizando..." : isEmAnalise ? "✅ Confirmar Pagamento" : "✅ Marcar como Pago"}
                          </button>
                        )}
                        {isEmAnalise && (
                          <button
                            type="button"
                            onClick={() => abrirInvalidacao(f)}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "1px solid #ef4444",
                              background: "linear-gradient(135deg, #dc2626, #991b1b)",
                              color: "#ffffff",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                            title="Invalidar pagamento, apagar fatura atual, gerar nova fatura corrigida e bloquear telas"
                          >
                            🚫 Invalidar / Nova Fatura
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(f)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "1px solid rgba(56, 189, 248, 0.4)",
                            background: "rgba(56, 189, 248, 0.14)",
                            color: "#7dd3fc",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          ✏️ Editar Valor / Data
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditandoId(null);
                            setConfirmandoCancelId(f.id);
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "1px solid rgba(239, 68, 68, 0.4)",
                            background: "rgba(239, 68, 68, 0.14)",
                            color: "#fca5a5",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          🚫 Cancelar Fatura
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Rodapé */}
          <div
            style={{
              padding: "12px 22px",
              borderTop: "1px solid rgba(148, 163, 184, 0.16)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "rgba(15, 23, 42, 0.95)",
            }}
          >
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>
              Mostrando <strong>{faturasFiltradas.length}</strong> de <strong>{faturas.length}</strong> fatura(s) gerada(s)
            </span>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "7px 16px",
                borderRadius: "8px",
                border: "1px solid rgba(148, 163, 184, 0.3)",
                background: "rgba(30, 41, 59, 0.85)",
                color: "#e2e8f0",
                cursor: "pointer",
                fontSize: "12.5px",
                fontWeight: 600,
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
