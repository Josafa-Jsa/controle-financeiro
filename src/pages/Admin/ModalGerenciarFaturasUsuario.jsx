// src/pages/Admin/ModalGerenciarFaturasUsuario.jsx
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import ModalPortal from "../../components/Visual Geral do Sistema/ModalPortal.jsx";
import { api } from "../../api/client";
import { getUser } from "../../auth/auth";
import { salvarConta, listarContas, registerDeletedContaId } from "../../services/contasService";
import { calcularVencimentoMesAtual, CHAVE_PIX_FIXA } from "../../services/bankPaymentService";
import { sendTelegramEvent, formatCurrencyBRL, formatDateBR } from "../../utils/telegram";
import { removerRestricaoPagamentoEDesconectar } from "../../services/bloqueioPagamentoService";

const NOME_CONTA_SYS = "SYS_Liberação e Manutenção";

function parseValorBR(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  const str = String(raw || "").trim();
  if (!str) return NaN;
  // Suporta "1.250,50" e "1250.50" e "10,00"
  const limpo = str.includes(",")
    ? str.replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")
    : str.replace(/[^\d.-]/g, "");
  const num = Number(limpo);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : NaN;
}

export default function ModalGerenciarFaturasUsuario({ isOpen, user, onClose }) {
  const [faturas, setFaturas] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [abaFiltro, setAbaFiltro] = useState("sys"); // "sys" | "todas"

  // Formulário de nova fatura (aberto por padrão ao clicar em Gerar Fatura)
  const [mostrarFormNova, setMostrarFormNova] = useState(true);
  const [novaValor, setNovaValor] = useState("");
  const [novaVencimento, setNovaVencimento] = useState(() => calcularVencimentoMesAtual(new Date()));
  const [novaDescricao, setNovaDescricao] = useState(NOME_CONTA_SYS);
  const [novaObs, setNovaObs] = useState(() => {
    const hoje = new Date();
    const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
    return `Fatura de Liberação e Manutenção Mensal (${mesAno})`;
  });
  const [gerando, setGerando] = useState(false);

  // Estado de edição inline
  const [editandoId, setEditandoId] = useState(null);
  const [editValor, setEditValor] = useState("");
  const [editVencimento, setEditVencimento] = useState("");
  const [editStatus, setEditStatus] = useState("Pendente");
  const [editObs, setEditObs] = useState("");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Estado de confirmação de cancelamento
  const [confirmandoCancelId, setConfirmandoCancelId] = useState(null);
  const [cancelandoId, setCancelandoId] = useState(null);

  const userEmail = String(user?.email || "").trim().toLowerCase();
  const userId = String(user?.id || "").trim();
  const userName = user?.name || user?.nome || user?.username || "Usuário";
  const filialUser = String(user?.filial || "Filial Particular").trim();

  const carregarFaturas = async () => {
    if (!user) return;
    setCarregando(true);
    try {
      const resp = await api.get("/contas", {
        params: {
          ...(userEmail ? { userEmail, user_email: userEmail } : {}),
          ...(userId ? { userId, user_id: userId } : {}),
        },
        headers: {
          ...(userEmail ? { "x-user-email": userEmail } : {}),
          ...(userId ? { "x-user-id": userId } : {}),
        },
      });
      const lista = Array.isArray(resp.data) ? resp.data : [];
      lista.sort((a, b) => String(b.vencimento || "").localeCompare(String(a.vencimento || "")) || Number(b.id || 0) - Number(a.id || 0));
      setFaturas(lista);
    } catch (err) {
      console.warn("Erro ao carregar faturas do usuário:", err);
      const fallback = listarContas({ email: userEmail, id: userId }) || [];
      setFaturas(fallback);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (isOpen && user) {
      const hoje = new Date();
      const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
      setNovaValor("");
      setNovaVencimento(calcularVencimentoMesAtual(hoje));
      setNovaDescricao(NOME_CONTA_SYS);
      setNovaObs(`Fatura de Liberação e Manutenção Mensal (${mesAno})`);
      setEditandoId(null);
      setConfirmandoCancelId(null);
      setMostrarFormNova(true);
      setAbaFiltro("sys");
      carregarFaturas();
    }
  }, [isOpen, user?.id, user?.email]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const faturasSys = useMemo(
    () => faturas.filter((f) => f.descricao === NOME_CONTA_SYS || String(f.descricao || "").toLowerCase().includes("sys_libera")),
    [faturas]
  );

  const listaExibida = abaFiltro === "sys" ? faturasSys : faturas;

  const handleGerarNovaFatura = async (e) => {
    e.preventDefault();
    const valorNum = parseValorBR(novaValor);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      toast.warn("Informe um valor válido maior que zero.");
      return;
    }
    if (!novaVencimento) {
      toast.warn("Informe a data de vencimento.");
      return;
    }

    const mesAno = String(novaVencimento).slice(0, 7);
    const descFinal = String(novaDescricao || NOME_CONTA_SYS).trim() || NOME_CONTA_SYS;

    // Verifica duplicidade no mesmo mês apenas para SYS_Liberação e Manutenção
    if (descFinal === NOME_CONTA_SYS) {
      const jaExisteMes = faturasSys.some(
        (c) => String(c.vencimento || "").slice(0, 7) === mesAno
      );
      if (jaExisteMes) {
        toast.info(`Já existe uma fatura SYS em ${mesAno} para ${userName}. Você pode editá-la ou cancelá-la abaixo.`);
        return;
      }
    }

    setGerando(true);
    try {
      const curLogado = getUser() || {};
      const emailLogado = String(curLogado.email || "").toLowerCase().trim();
      const idLogado = String(curLogado.id || "").trim();
      const isSameUser =
        (userEmail && emailLogado === userEmail) ||
        (userId && idLogado === userId);

      const idUsuario = Date.now();
      const idAdmin = idUsuario + 1;
      const codigoFaturaUsuario = String(idUsuario).slice(-6);
      const codigoFaturaAdmin = String(idAdmin).slice(-6);
      const obsFinal =
        String(novaObs || "").trim() ||
        `Fatura de Liberação e Manutenção Mensal (${mesAno})`;

      // 1. Conta A Pagar vinculada ao usuário
      const novaFaturaUsuario = {
        id: idUsuario,
        codigo: codigoFaturaUsuario,
        codigoConta: codigoFaturaUsuario,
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

      await api.post("/contas", novaFaturaUsuario, {
        headers: {
          ...(userEmail ? { "x-user-email": userEmail } : {}),
          ...(userId ? { "x-user-id": userId } : {}),
        },
      });

      // 2. Conta A Receber espelhada na tela Gestão de Contas do ADMIN
      if (!isSameUser) {
        const faturaAdminReceber = {
          id: idAdmin,
          codigo: codigoFaturaAdmin,
          codigoConta: codigoFaturaAdmin,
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

        await api.post("/contas", faturaAdminReceber, {
          headers: {
            "x-user-email": "jsa@jsa.com",
            ...(idLogado ? { "x-user-id": idLogado } : {}),
          },
        });
      } else {
        await salvarConta(novaFaturaUsuario, { silencioso: true });
      }

      toast.success(
        `💳 Fatura de ${formatCurrencyBRL(valorNum)} (venc. ${formatDateBR(novaVencimento)}) gerada! Criada como A Pagar para ${userName} e A Receber na Gestão de Contas do ADMIN.`
      );
      setNovaValor("");
      setMostrarFormNova(false);
      await carregarFaturas();

      sendTelegramEvent({
        title: "Fatura Gerada pelo Admin",
        emoji: "💳",
        screen: "Admin / Gerenciar Faturas",
        lines: [
          `Usuário: ${userName}`,
          `E-mail: ${userEmail || "Não informado"}`,
          `Filial: ${filialUser}`,
          `Descrição: ${descFinal}`,
          `Valor: ${formatCurrencyBRL(valorNum)}`,
          `Vencimento: ${formatDateBR(novaVencimento)}`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao gerar fatura:", err);
      toast.error("Não foi possível gerar a fatura.");
    } finally {
      setGerando(false);
    }
  };

  const iniciarEdicao = (fatura) => {
    setConfirmandoCancelId(null);
    setEditandoId(fatura.id);
    setEditValor(Number(fatura.valor || 0).toFixed(2));
    setEditVencimento(String(fatura.vencimento || "").slice(0, 10));
    setEditStatus(fatura.status || "Pendente");
    setEditObs(fatura.observacao || "");
  };

  const handleSalvarEdicao = async (fatura) => {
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
      const payload = {
        tipo: fatura.tipo || "Pagar",
        descricao: fatura.descricao,
        valor: valorNum,
        vencimento: editVencimento,
        status: editStatus,
        observacao: String(editObs || "").trim(),
        dataPagamento: editStatus === "Pago" ? (fatura.dataPagamento || new Date().toISOString().slice(0, 10)) : null,
        editada: true,
        userEmail: fatura.userEmail || userEmail,
        userId: fatura.userId || userId,
      };

      await api.put(`/contas/${fatura.id}`, payload, {
        headers: {
          ...(payload.userEmail ? { "x-user-email": payload.userEmail } : {}),
          ...(payload.userId ? { "x-user-id": String(payload.userId) } : {}),
        },
      });

      // Se possui fatura espelho A Receber na tela do ADMIN, sincroniza valor, data e status
      if (fatura.referenciaTipo === "FATURA_USUARIO_ESPELHO" && fatura.referenciaId) {
        await api
          .put(
            `/contas/${fatura.referenciaId}`,
            {
              valor: valorNum,
              vencimento: editVencimento,
              status: editStatus,
              dataPagamento: payload.dataPagamento,
              observacao: `Cobrança de ${userName} (${userEmail || "ID #" + userId}) • ${payload.observacao}`,
              editada: true,
              userEmail: "jsa@jsa.com",
            },
            { headers: { "x-user-email": "jsa@jsa.com" } }
          )
          .catch(() => {});
      }

      toast.success(`✅ Fatura #${fatura.codigo || fatura.id} atualizada (usuário e conta A Receber do ADMIN)!`);
      setEditandoId(null);
      await carregarFaturas();

      sendTelegramEvent({
        title: "Fatura Editada pelo Admin",
        emoji: "✏️",
        screen: "Admin / Gerenciar Faturas",
        lines: [
          `Usuário: ${userName}`,
          `Fatura: #${fatura.codigo || fatura.id} (${fatura.descricao})`,
          `Novo Valor: ${formatCurrencyBRL(valorNum)}`,
          `Novo Vencimento: ${formatDateBR(editVencimento)}`,
          `Status: ${editStatus}`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao editar fatura:", err);
      toast.error("Erro ao salvar alterações da fatura.");
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const handleCancelarFatura = async (fatura) => {
    setCancelandoId(fatura.id);
    try {
      await api.delete(`/contas/${fatura.id}`, {
        headers: {
          ...(fatura.userEmail || userEmail ? { "x-user-email": fatura.userEmail || userEmail } : {}),
          ...(fatura.userId || userId ? { "x-user-id": String(fatura.userId || userId) } : {}),
        },
      });

      // Se possui fatura espelho A Receber na tela do ADMIN, cancela/remove também
      if (fatura.referenciaTipo === "FATURA_USUARIO_ESPELHO" && fatura.referenciaId) {
        registerDeletedContaId(fatura.referenciaId);
        await api
          .delete(`/contas/${fatura.referenciaId}`, {
            headers: { "x-user-email": "jsa@jsa.com" },
          })
          .catch(() => {});
      }

      // Remove a restrição de pagamento e desconecta o usuário
      await removerRestricaoPagamentoEDesconectar({
        userId,
        userEmail,
        username: user?.username,
        motivo: "Fatura cancelada pelo Administrador. Restrição de pagamento removida. Conecte-se novamente.",
      });

      toast.success(`🚫 Fatura #${fatura.codigo || fatura.id} cancelada para ${userName}! Restrição removida e usuário desconectado.`);
      setConfirmandoCancelId(null);
      if (editandoId === fatura.id) setEditandoId(null);
      await carregarFaturas();

      sendTelegramEvent({
        title: "Fatura Cancelada pelo Admin",
        emoji: "🚫",
        screen: "Admin / Gerenciar Faturas",
        lines: [
          `Usuário: ${userName}`,
          `E-mail: ${userEmail || "Não informado"}`,
          `Fatura: #${fatura.codigo || fatura.id} (${fatura.descricao})`,
          `Valor: ${formatCurrencyBRL(Number(fatura.valor || 0))}`,
          `Vencimento: ${formatDateBR(fatura.vencimento)}`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao cancelar fatura:", err);
      toast.error("Erro ao cancelar a fatura.");
    } finally {
      setCancelandoId(null);
    }
  };

  if (!isOpen || !user) return null;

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
          background: "rgba(2, 6, 23, 0.78)",
          backdropFilter: "blur(5px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10050,
          padding: "16px",
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "780px",
            maxHeight: "90vh",
            background: "linear-gradient(180deg, #0f172a 0%, #0b1120 100%)",
            border: "1px solid rgba(56, 189, 248, 0.3)",
            borderRadius: "16px",
            boxShadow: "0 25px 60px rgba(0, 0, 0, 0.65)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            color: "#e2e8f0",
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              background: "rgba(15, 23, 42, 0.9)",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#f8fafc", display: "flex", alignItems: "center", gap: "8px" }}>
                <span>💳</span> Gerenciar Faturas — {userName}
              </h3>
              <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "3px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <span>E-mail: <strong style={{ color: "#cbd5e1" }}>{userEmail || "Não informado"}</strong></span>
                <span>•</span>
                <span>Filial: <strong style={{ color: "#38bdf8" }}>{filialUser}</strong></span>
                <span>•</span>
                <span>ID: <strong style={{ color: "#cbd5e1" }}>#{userId}</strong></span>
              </div>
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

          {/* Barra de ações / abas */}
          <div
            style={{
              padding: "12px 20px",
              borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              background: "rgba(30, 41, 59, 0.35)",
            }}
          >
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setAbaFiltro("sys")}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  border: abaFiltro === "sys" ? "1px solid #38bdf8" : "1px solid rgba(148, 163, 184, 0.25)",
                  background: abaFiltro === "sys" ? "rgba(56, 189, 248, 0.18)" : "rgba(15, 23, 42, 0.6)",
                  color: abaFiltro === "sys" ? "#7dd3fc" : "#94a3b8",
                }}
              >
                💳 Faturas SYS ({faturasSys.length})
              </button>
              <button
                type="button"
                onClick={() => setAbaFiltro("todas")}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  border: abaFiltro === "todas" ? "1px solid #38bdf8" : "1px solid rgba(148, 163, 184, 0.25)",
                  background: abaFiltro === "todas" ? "rgba(56, 189, 248, 0.18)" : "rgba(15, 23, 42, 0.6)",
                  color: abaFiltro === "todas" ? "#7dd3fc" : "#94a3b8",
                }}
              >
                📋 Todas as Contas ({faturas.length})
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={carregarFaturas}
                disabled={carregando}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  border: "1px solid rgba(148, 163, 184, 0.25)",
                  background: "rgba(30, 41, 59, 0.8)",
                  color: "#cbd5e1",
                }}
              >
                🔄 Atualizar
              </button>
              <button
                type="button"
                onClick={() => setMostrarFormNova((v) => !v)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "1px solid rgba(16, 185, 129, 0.5)",
                  background: mostrarFormNova
                    ? "rgba(148, 163, 184, 0.18)"
                    : "linear-gradient(135deg, #10b981, #059669)",
                  color: "#ffffff",
                }}
              >
                {mostrarFormNova ? "✕ Fechar Nova Fatura" : "➕ Nova Fatura"}
              </button>
            </div>
          </div>

          {/* Conteúdo rolável */}
          <div style={{ padding: "16px 20px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "14px" }}>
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
                  gap: "12px",
                }}
              >
                <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#34d399" }}>
                  💳 Gerar Nova Fatura para {userName} (A Pagar para o Usuário • A Receber para o ADMIN)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={labelStyle}>Valor a ser Cobrado (R$) *</label>
                    <input
                      type="text"
                      value={novaValor}
                      onChange={(e) => setNovaValor(e.target.value)}
                      placeholder="Ex: 50,00"
                      autoFocus
                      style={{
                        ...inputStyle,
                        borderColor: "rgba(16, 185, 129, 0.55)",
                        fontWeight: 700,
                        fontSize: "14px",
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Chave PIX Fixa (CNPJ)</label>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        type="text"
                        value={CHAVE_PIX_FIXA}
                        readOnly
                        style={{
                          ...inputStyle,
                          background: "rgba(15, 23, 42, 0.95)",
                          color: "#34d399",
                          fontWeight: 700,
                          fontFamily: "monospace",
                          cursor: "default",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(CHAVE_PIX_FIXA).then(() => {
                            toast.success(`Chave PIX ${CHAVE_PIX_FIXA} copiada!`);
                          }).catch(() => {});
                        }}
                        title="Copiar Chave PIX"
                        style={{
                          padding: "0 10px",
                          borderRadius: "8px",
                          border: "1px solid rgba(52, 211, 153, 0.4)",
                          background: "rgba(16, 185, 129, 0.16)",
                          color: "#34d399",
                          cursor: "pointer",
                          fontSize: "12px",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        📋 Copiar
                      </button>
                    </div>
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
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "10px" }}>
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
                      placeholder="Ex: Fatura de Liberação e Manutenção Mensal"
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

            {/* Lista de Faturas */}
            {carregando ? (
              <div style={{ textAlign: "center", padding: "36px 16px", color: "#94a3b8", fontSize: "13.5px" }}>
                Carregando faturas de {userName}...
              </div>
            ) : listaExibida.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "36px 20px",
                  borderRadius: "12px",
                  background: "rgba(30, 41, 59, 0.35)",
                  border: "1px dashed rgba(148, 163, 184, 0.25)",
                  color: "#94a3b8",
                }}
              >
                <div style={{ fontSize: "28px", marginBottom: "8px" }}>💳</div>
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#cbd5e1" }}>
                  {abaFiltro === "sys"
                    ? "Nenhuma fatura SYS encontrada para este usuário."
                    : "Nenhuma conta cadastrada para este usuário."}
                </div>
                <div style={{ fontSize: "12.5px", marginTop: "4px" }}>
                  Clique em <strong>➕ Nova Fatura</strong> acima para gerar uma fatura personalizada.
                </div>
              </div>
            ) : (
              listaExibida.map((fatura) => {
                const estaEditando = editandoId === fatura.id;
                const estaConfirmandoCancel = confirmandoCancelId === fatura.id;
                const isPago = String(fatura.status || "").toLowerCase() === "pago";

                return (
                  <div
                    key={fatura.id}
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
                            #{fatura.codigo || fatura.id}
                          </span>
                          <span style={{ fontSize: "14px", fontWeight: 700, color: "#f8fafc" }}>
                            {fatura.descricao}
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
                            {fatura.status || "Pendente"}
                          </span>
                        </div>
                        {fatura.observacao && (
                          <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px" }}>
                            {fatura.observacao}
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "16px", fontWeight: 800, color: "#f8fafc" }}>
                          {formatCurrencyBRL(Number(fatura.valor || 0))}
                        </div>
                        <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                          Vencimento: <strong style={{ color: "#cbd5e1" }}>{formatDateBR(fatura.vencimento)}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Formulário de Edição Inline */}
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
                            <input
                              type="text"
                              value={editValor}
                              onChange={(e) => setEditValor(e.target.value)}
                              style={inputStyle}
                            />
                          </div>
                          <div>
                            <label style={labelStyle}>Nova Data de Vencimento</label>
                            <input
                              type="date"
                              value={editVencimento}
                              onChange={(e) => setEditVencimento(e.target.value)}
                              style={inputStyle}
                            />
                          </div>
                          <div>
                            <label style={labelStyle}>Status</label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value)}
                              style={inputStyle}
                            >
                              <option value="Pendente">Pendente</option>
                              <option value="Pago">Pago</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label style={labelStyle}>Observação</label>
                          <input
                            type="text"
                            value={editObs}
                            onChange={(e) => setEditObs(e.target.value)}
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setEditandoId(null)}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "8px",
                              border: "1px solid rgba(148, 163, 184, 0.3)",
                              background: "transparent",
                              color: "#cbd5e1",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 600,
                            }}
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={salvandoEdicao}
                            onClick={() => handleSalvarEdicao(fatura)}
                            style={{
                              padding: "6px 14px",
                              borderRadius: "8px",
                              border: "none",
                              background: "linear-gradient(135deg, #0ea5e9, #2563eb)",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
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
                          Confirmar cancelamento desta fatura? Ela será removida da tela Gestão de Contas do usuário.
                        </span>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setConfirmandoCancelId(null)}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid rgba(148, 163, 184, 0.35)",
                              background: "transparent",
                              color: "#e2e8f0",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 600,
                            }}
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={cancelandoId === fatura.id}
                            onClick={() => handleCancelarFatura(fatura)}
                            style={{
                              padding: "5px 12px",
                              borderRadius: "7px",
                              border: "none",
                              background: "#dc2626",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                          >
                            {cancelandoId === fatura.id ? "Cancelando..." : "🚫 Sim, Cancelar Fatura"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Botões de Ação do Card */}
                    {!estaEditando && !estaConfirmandoCancel && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          gap: "8px",
                          paddingTop: "8px",
                          borderTop: "1px solid rgba(148, 163, 184, 0.1)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(fatura)}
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
                            setConfirmandoCancelId(fatura.id);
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
              padding: "12px 20px",
              borderTop: "1px solid rgba(148, 163, 184, 0.16)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "rgba(15, 23, 42, 0.9)",
            }}
          >
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>
              As alterações feitas aqui refletem automaticamente na tela <strong>Gestão de Contas</strong> do usuário.
            </span>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "7px 16px",
                borderRadius: "8px",
                border: "1px solid rgba(148, 163, 184, 0.3)",
                background: "rgba(30, 41, 59, 0.8)",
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
