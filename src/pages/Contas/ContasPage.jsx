import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaEdit, FaTrash, FaFileAlt, FaPrint, FaHistory } from 'react-icons/fa';
import { AiOutlineQrcode } from 'react-icons/ai';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import ModalConta from './ModalConta';
import ModalFiltroCobranca from './ModalFiltroCobranca';
import ModalBoleto from './ModalBoleto';
import ModalConfirmarPagamento from './ModalConfirmarPagamento';
import ModalExcluirConta from './ModalExcluirConta';
import ModalHistoricoTransacoesConta from './ModalHistoricoTransacoesConta';
import ModalVisualizadorDocumento from '../../components/Modais/ModalVisualizadorDocumento';
import ModalTodasFaturasAdmin from '../Admin/ModalTodasFaturasAdmin';
import { aprovarFaturaSalao, verificarEGerarFaturasMensaisSaloes } from '../../services/salaoBelezaService';
import qrCodeImg from '../../assets/QrCodePix.jpg';

import {
  listarContas,
  sincronizarContasDoServidor,
  salvarConta,
  atualizarConta,
  marcarComoPago,
  excluirConta,
  registrarBaixaParcialPorId,
  aplicarPagamentoConta,
  isFaturaSysLegadaNaoAutorizada,
} from '../../services/contasService';

import {
  processarConfirmacaoPagamentoFaturaSys,
  consultarStatusPagamentoBanco,
  getBankConfig,
  calcularVencimentoMesAtual,
  getDiaVencimentoSys,
} from '../../services/bankPaymentService';

import { emitirBoletoCora } from '../../services/coraBankService';

import { excluirNota } from '../../services/notasService';

import {
  sendTelegramEvent,
  formatCurrencyBRL,
  formatDateBR,
} from '../../utils/telegram';

import { logEvent } from '../../utils/logger';
import { getCurrentUser, isAdmin, listUsers, updateUserPermissions } from '../../auth/auth';
import { api } from '../../api/client';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';
import { BLOQUEIO_PAGAMENTO_KEY, isUsuarioBloqueadoPorPagamento } from '../../services/permissionService';
import {
  aplicarBloqueioPagamentoUsuario,
  removerRestricaoPagamentoEDesconectar,
} from '../../services/bloqueioPagamentoService';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';

import './contas.css';
import '../../components/Visual Geral do Sistema/styles.css';
import '../../components/Visual Geral do Sistema/modal.css';

const NOME_CONTA_SYS = "SYS_Liberação e Manutenção";
const VALOR_PADRAO_SYS = 10.00;
const POLL_INTERVAL_MS = 4000;
const POLL_MAX_ATTEMPTS = 45;

const MESES_REFERENCIA = [
  { num: 1, sigla: "Jan", nome: "Janeiro" },
  { num: 2, sigla: "Fev", nome: "Fevereiro" },
  { num: 3, sigla: "Mar", nome: "Março" },
  { num: 4, sigla: "Abr", nome: "Abril" },
  { num: 5, sigla: "Mai", nome: "Maio" },
  { num: 6, sigla: "Jun", nome: "Junho" },
  { num: 7, sigla: "Jul", nome: "Julho" },
  { num: 8, sigla: "Ago", nome: "Agosto" },
  { num: 9, sigla: "Set", nome: "Setembro" },
  { num: 10, sigla: "Out", nome: "Outubro" },
  { num: 11, sigla: "Nov", nome: "Novembro" },
  { num: 12, sigla: "Dez", nome: "Dezembro" },
];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Extrai chave YYYY-MM de qualquer formato de data (YYYY-MM-DD, DD/MM/YYYY, ISO)
function extrairAnoMesConta(conta) {
  const raw = String(conta?.vencimento || conta?.dataPagamento || conta?.createdAt || "").trim();
  if (!raw) return "";
  const isoMatch = raw.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;
  const brMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}`;
  const d = new Date(raw);
  if (!isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  return "";
}

const ContasPage = () => {
  const [contas, setContas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalFiltroOpen, setModalFiltroOpen] = useState(false);
  const [modalPixOpen, setModalPixOpen] = useState(false);
  const [modalBoletoOpen, setModalBoletoOpen] = useState(false);
  const [boletoGerado, setBoletoGerado] = useState(null);
  const [emitindoBoleto, setEmitindoBoleto] = useState(false);
  const [modalRelatorioOpen, setModalRelatorioOpen] = useState(false);
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false);
  const [contaParaPagamento, setContaParaPagamento] = useState(null);
  const [contaParaEditar, setContaParaEditar] = useState(null);
  const [modalExcluirOpen, setModalExcluirOpen] = useState(false);
  const [contaParaExcluir, setContaParaExcluir] = useState(null);
  const [modalHistoricoOpen, setModalHistoricoOpen] = useState(false);
  const [contaParaHistorico, setContaParaHistorico] = useState(null);
  const [comprovanteVisualizar, setComprovanteVisualizar] = useState(null);
  const [aprovandoFaturaId, setAprovandoFaturaId] = useState(null);
  const [usuariosMapa, setUsuariosMapa] = useState({});
  const [modalTodasFaturasOpen, setModalTodasFaturasOpen] = useState(false);

  // Filtro por Mês de Referência (0 = Todos os Meses por padrão para exibir todas as contas; 1..12 = mês específico)
  const [anoReferencia, setAnoReferencia] = useState(() => new Date().getFullYear());
  const [mesReferencia, setMesReferencia] = useState(0); // 0 = Todos, 1..12 = Janeiro..Dezembro
  const [modalPagosOpen, setModalPagosOpen] = useState(false);
  const [abaModalPagos, setAbaModalPagos] = useState("mes"); // "mes" | "todos"
  const [buscaModalPagos, setBuscaModalPagos] = useState("");

  const [faturaSysSelecionada, setFaturaSysSelecionada] = useState(null);
  const [verificandoPagamento, setVerificandoPagamento] = useState(false);
  const [gerandoQrPix, setGerandoQrPix] = useState(false);
  const [progressoQrPix, setProgressoQrPix] = useState(0);
  const qrPixIntervalRef = useRef(null);
  const [enviandoAnalisePix, setEnviandoAnalisePix] = useState(false);
  const [progressoAnalisePix, setProgressoAnalisePix] = useState(0);
  const analisePixIntervalRef = useRef(null);
  const [contaParaInvalidar, setContaParaInvalidar] = useState(null);
  const [novoValorInvalidar, setNovoValorInvalidar] = useState("");
  const [novaDataInvalidar, setNovaDataInvalidar] = useState("");
  const [bloquearAoInvalidar, setBloquearAoInvalidar] = useState(true);
  const [processandoInvalidacao, setProcessandoInvalidacao] = useState(false);

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
  const bloqueadoPorPagamento = !isUserAdmin && isUsuarioBloqueadoPorPagamento(curUser);
  const filialUsuario = String(curUser.filial || localStorage.getItem("usuario_filial") || "Filial 1").trim();
  const usuarioLogado = curUser?.nome || curUser?.name || "Usuário do Sistema";

  // Estados DRAFT (alterados no formulário)
  const [termoBuscaInput, setTermoBuscaInput] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [filtroStatus, setFiltroStatus] = useState("Todos");
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? "" : filialUsuario);
  const [filtroDataInicio, setFiltroDataInicio] = useState("");
  const [filtroDataFim, setFiltroDataFim] = useState("");

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou pressionar Enter)
  const [appliedBusca, setAppliedBusca] = useState("");
  const [appliedTipo, setAppliedTipo] = useState("Todos");
  const [appliedStatus, setAppliedStatus] = useState("Todos");
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? "" : filialUsuario);
  const [appliedDataInicio, setAppliedDataInicio] = useState("");
  const [appliedDataFim, setAppliedDataFim] = useState("");

  // Animação da ampulheta com progresso síncrono de 0% a 100%
  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const timerFiltroRef = useRef(null);
  const intervalFiltroRef = useRef(null);

  const dispararAnimacaoAmpulheta = () => {
    if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
    if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);

    setFiltrando(true);
    setProgressoFiltro(0);

    const duracaoMs = 1500;
    const inicioTs = Date.now();

    intervalFiltroRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const porcentagem = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(porcentagem);

      if (decorrido >= duracaoMs) {
        clearInterval(intervalFiltroRef.current);
        intervalFiltroRef.current = null;
        setFiltrando(false);
      }
    }, 30);
  };

  useEffect(() => {
    return () => {
      if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
      if (qrPixIntervalRef.current) clearInterval(qrPixIntervalRef.current);
      if (analisePixIntervalRef.current) clearInterval(analisePixIntervalRef.current);
    };
  }, []);

  const handleExecutarPesquisa = () => {
    setAppliedBusca(termoBuscaInput);
    setAppliedTipo(filtroTipo);
    setAppliedStatus(filtroStatus);
    setAppliedFilial(isUserAdmin ? filtroFilial : filialUsuario);
    setAppliedDataInicio(filtroDataInicio);
    setAppliedDataFim(filtroDataFim);
    dispararAnimacaoAmpulheta();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleExecutarPesquisa();
    }
  };

  const handleSearchClear = () => {
    setTermoBuscaInput("");
    if (appliedBusca) {
      setAppliedBusca("");
      dispararAnimacaoAmpulheta();
    }
  };

  const handleDefinirPeriodo = (tipo) => {
    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const formatYMD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hojeStr = formatYMD(hoje);

    if (tipo === "hoje") {
      setFiltroDataInicio(hojeStr);
      setFiltroDataFim(hojeStr);
    } else if (tipo === "7dias") {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      setFiltroDataInicio(formatYMD(d7));
      setFiltroDataFim(hojeStr);
    } else if (tipo === "30dias") {
      const d30 = new Date();
      d30.setDate(d30.getDate() - 30);
      setFiltroDataInicio(formatYMD(d30));
      setFiltroDataFim(hojeStr);
    } else if (tipo === "mes") {
      const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      setFiltroDataInicio(formatYMD(primeiroDiaMes));
      setFiltroDataFim(hojeStr);
    } else if (tipo === "limpar") {
      setFiltroDataInicio("");
      setFiltroDataFim("");
    }
  };

  const handleLimparTodosFiltros = () => {
    const fPadrao = isUserAdmin ? "" : filialUsuario;
    setTermoBuscaInput("");
    setFiltroTipo("Todos");
    setFiltroStatus("Todos");
    setFiltroFilial(fPadrao);
    setFiltroDataInicio("");
    setFiltroDataFim("");

    setAppliedBusca("");
    setAppliedTipo("Todos");
    setAppliedStatus("Todos");
    setAppliedFilial(fPadrao);
    setAppliedDataInicio("");
    setAppliedDataFim("");

    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedBusca ||
    appliedTipo !== "Todos" ||
    appliedStatus !== "Todos" ||
    (isUserAdmin ? Boolean(appliedFilial) : false) ||
    appliedDataInicio ||
    appliedDataFim
  );

  const lastUpdateIdRef = useRef(0);

  const getVencimentoPadraoSys = (dataBase = new Date()) => {
    return calcularVencimentoMesAtual(dataBase);
  };

  const fetchContas = async () => {
    try {
      setLoading(true);
      const data = await sincronizarContasDoServidor();
      let lista = Array.isArray(data) ? data : [];

      // GERAÇÃO DE FATURA PARA PAGAMENTOS MENSAIS DA MANUTENÇÃO DO SISTEMA JSA
      // =========================================================================
      // [PAUSADO TEMPORARIAMENTE] Cobrança / Geração de fatura SYS_Liberação e Manutenção
      // Não apagar: mantido comentado para permitir reativação futura.
      // Para reativar: remova os marcadores de comentário /* e */ e a linha de filtro.
      // =========================================================================
      /*
      // Geração e cobrança de fatura SYS_Liberação e Manutenção automática
      // aplicada EXCLUSIVAMENTE aos usuários cadastrados na "Filial Particular" e ao ADMIN.
      // Usuários das filiais de 1 a 7 (atuais e futuros) não geram nem visualizam essa cobrança.
      const curUser = getCurrentUser() || {};
      const userFilial = String(
        curUser.filial ||
        localStorage.getItem("usuario_filial") ||
        ""
      ).trim();
      const isAdminUser = isUserAdmin || curUser.role === 'ADMIN' || curUser.role === 'admin';
      const isFilialParticular = userFilial === "Filial Particular";

      if (!isAdminUser && !isFilialParticular) {
        // Remove ativamente qualquer fatura SYS das filiais 1 a 7
        lista = lista.filter((c) => c.descricao !== NOME_CONTA_SYS);
      } else {
        const hoje = new Date();
        const mesAnoAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
        const userEmailLogado = String(curUser.email || localStorage.getItem("usuario_email") || "").toLowerCase().trim();
        const userIdLogado = String(curUser.id || localStorage.getItem("usuario_id") || "").trim();

        // 1. Busca todas as faturas SYS cadastradas para este usuário
        const faturasSys = lista.filter((c) => {
          if (c.descricao !== NOME_CONTA_SYS || c.tipo !== "Pagar") return false;
          const cEmail = String(c.userEmail || "").toLowerCase().trim();
          const cId = String(c.userId || "").trim();
          if (userEmailLogado && cEmail && cEmail === userEmailLogado) return true;
          if (userIdLogado && cId && cId === userIdLogado) return true;
          if (!cEmail && !cId) return true;
          return false;
        });

        // Fatura do mês atual (YYYY-MM)
        const faturaMesAtual = faturasSys.find(
          (c) => c.vencimento && c.vencimento.slice(0, 7) === mesAnoAtual
        );

        // 2. Se a fatura do mês atual já existir:
        if (faturaMesAtual) {
          if (
            faturaMesAtual.status === "Pendente" &&
            !faturaMesAtual.editada &&
            Number(faturaMesAtual.valor) !== VALOR_PADRAO_SYS
          ) {
            faturaMesAtual.valor = VALOR_PADRAO_SYS;
            await atualizarConta(faturaMesAtual.id, faturaMesAtual);
          }
        } else {
          const novaContaSys = {
            id: Date.now(),
            descricao: NOME_CONTA_SYS,
            tipo: "Pagar",
            valor: VALOR_PADRAO_SYS,
            vencimento: getVencimentoPadraoSys(hoje),
            status: "Pendente",
            observacao: "Fatura de Liberação e Manutenção Mensal do Sistema",
            cliente: usuarioLogado,
            userEmail: userEmailLogado,
            userId: userIdLogado,
            filial: isFilialParticular ? "Filial Particular" : (userFilial || "Filial 1"),
            editada: false,
          };

          await salvarConta(novaContaSys, { silencioso: true });
          lista = [...lista, novaContaSys];
        }
      }

      */


      // Remove qualquer fatura SYS_Liberação e Manutenção antiga/automática que não tenha sido gerada explicitamente pelo ADMIN
      lista = lista.filter((c) => !isFaturaSysLegadaNaoAutorizada(c));

      try { await verificarEGerarFaturasMensaisSaloes(); } catch (eF) { console.warn("Aviso faturas salao:", eF); }
      setContas(lista);
    } catch (error) {
      toast.error("Erro ao carregar a lista de contas.");
      logEvent("ERRO_CARREGAR_CONTAS", { error: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContas();

    if (isUserAdmin) {
      Promise.resolve(listUsers())
        .then((lista) => {
          if (!Array.isArray(lista)) return;
          const mapa = {};
          lista.forEach((u) => {
            const nome = String(u?.name || u?.nome || u?.username || "").trim();
            if (!nome) return;
            const em = String(u?.email || "").trim().toLowerCase();
            const uid = String(u?.id || "").trim();
            if (em) mapa[`email:${em}`] = nome;
            if (uid) mapa[`id:${uid}`] = nome;
          });
          setUsuariosMapa(mapa);
        })
        .catch(() => {});
    }

    const aplicarContexto = (termo) => {
      if (!termo) return;
      const t = String(termo).trim();
      if (t.toLowerCase() === "pagar" || t.toLowerCase() === "a pagar") {
        setFiltroTipo("Pagar");
        setAppliedTipo("Pagar");
      } else if (t.toLowerCase() === "receber" || t.toLowerCase() === "a receber") {
        setFiltroTipo("Receber");
        setAppliedTipo("Receber");
      } else if (t.toLowerCase() === "pendente" || t.toLowerCase() === "pendentes") {
        setFiltroStatus("Pendente");
        setAppliedStatus("Pendente");
      } else if (t.toLowerCase() === "pago" || t.toLowerCase() === "pagas" || t.toLowerCase() === "pagos") {
        setFiltroStatus("Pago");
        setAppliedStatus("Pago");
      } else {
        setTermoBuscaInput(t);
        setAppliedBusca(t);
      }
    };

    const ctxSalvo = sessionStorage.getItem("jsa_busca_contexto");
    if (ctxSalvo) {
      aplicarContexto(ctxSalvo);
      sessionStorage.removeItem("jsa_busca_contexto");
    }

    const handleContexto = (e) => {
      if (e?.detail?.termo) {
        aplicarContexto(e.detail.termo);
      }
    };

    window.addEventListener("jsa_navegacao_contexto", handleContexto);
    return () => {
      window.removeEventListener("jsa_navegacao_contexto", handleContexto);
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        if (modalPixOpen && !verificandoPagamento) setModalPixOpen(false);
        if (modalRelatorioOpen) setModalRelatorioOpen(false);
        if (modalBoletoOpen) setModalBoletoOpen(false);
        if (modalPagamentoOpen) setModalPagamentoOpen(false);
        if (modalOpen) setModalOpen(false);
        if (modalFiltroOpen) setModalFiltroOpen(false);
        if (modalExcluirOpen) setModalExcluirOpen(false);
        if (modalHistoricoOpen) setModalHistoricoOpen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [modalPixOpen, verificandoPagamento, modalRelatorioOpen, modalBoletoOpen, modalPagamentoOpen, modalOpen, modalFiltroOpen, modalExcluirOpen, modalHistoricoOpen]);

  const tgBase = () => {
    const token = import.meta.env.VITE_TELEGRAM_BOT_TOKEN;
    return token ? `https://api.telegram.org/bot${token}` : '';
  };

  const tgSendRaw = async (texto, replyMarkupObj) => {
    const chatId = import.meta.env.VITE_TELEGRAM_CHAT_ID;
    const base = tgBase();
    if (!base || !chatId) return;
    const url = `${base}/sendMessage`;
    const params = {
      chat_id: String(chatId),
      text: texto,
      parse_mode: 'HTML',
      disable_web_page_preview: 'true'
    };
    if (replyMarkupObj) params.reply_markup = JSON.stringify(replyMarkupObj);
    const body = new URLSearchParams(params).toString();
    try {
      const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      const data = await resp.json();
      if (!data.ok) throw new Error('Telegram erro: ' + JSON.stringify(data));
      return data;
    } catch (e) {
      console.error('[TG] sendMessage falhou:', e);
    }
  };

  const obterNomeUsuarioFatura = (conta) => {
    if (!conta) return "";
    // 1. Se vier de cobrança espelhada do Admin: "Cobrança de Nome (email) • ..."
    const obsStr = String(conta.observacao || "");
    const matchCob = obsStr.match(/Cobrança de\s+([^•(]+?)(?:\s*\(([^)]+)\))?(?:\s*•|$)/i);
    if (matchCob && matchCob[1] && matchCob[1].trim()) {
      const nomeCob = matchCob[1].trim();
      const emailCob = matchCob[2] ? matchCob[2].trim() : "";
      return emailCob ? `${nomeCob} (${emailCob})` : nomeCob;
    }

    // 2. Se a descrição já contém " — Nome" (ex: "SYS_Liberação e Manutenção — user teste")
    const descStr = String(conta.descricao || "");
    if (descStr.includes(" — ")) {
      const parteNome = descStr.split(" — ").slice(1).join(" — ").trim();
      if (parteNome) return parteNome;
    }

    // 3. Campo cliente explícito
    if (conta.cliente && String(conta.cliente).trim()) {
      return String(conta.cliente).trim();
    }

    // 4. Consulta no mapa de usuários cadastrados (por email ou id)
    const cEmail = String(conta.userEmail || conta.user_email || "").trim().toLowerCase();
    const cId = String(conta.userId || conta.user_id || "").trim();
    if (cEmail && usuariosMapa[`email:${cEmail}`]) {
      return `${usuariosMapa[`email:${cEmail}`]} (${cEmail})`;
    }
    if (cId && usuariosMapa[`id:${cId}`]) {
      return cEmail ? `${usuariosMapa[`id:${cId}`]} (${cEmail})` : usuariosMapa[`id:${cId}`];
    }

    // 5. Fallback para e-mail ou nome do usuário logado
    if (cEmail) return cEmail;
    return "";
  };

  const handleMarcarFaturaComoPagaAdmin = async (conta) => {
    if (!conta || conta.status === "Pago") return;
    const atualizada = marcarComoPago(conta.id);
    if (atualizada) {
      setContas((prev) =>
        prev.map((c) => (String(c.id) === String(conta.id) ? { ...c, ...atualizada } : c))
      );
      const nomeAlvo = obterNomeUsuarioFatura(conta) || conta.descricao;
      sendTelegramEvent({
        title: "Fatura Marcada como PAGA pelo Admin",
        emoji: "✅",
        screen: "Gestão de Contas",
        lines: [
          `Usuário: ${nomeAlvo}`,
          `Fatura: #${conta.codigo || conta.id} (${conta.descricao})`,
          `Valor: ${formatCurrencyBRL(Number(conta.valor || 0))}`,
          `Status: PAGO`,
        ],
      }).catch(() => {});
    }
  };

  const abrirModalInvalidarFatura = (conta) => {
    setContaParaInvalidar(conta);
    setNovoValorInvalidar(Number(conta?.valor || 0).toFixed(2));
    setNovaDataInvalidar(String(conta?.vencimento || new Date().toISOString().slice(0, 10)).slice(0, 10));
    setBloquearAoInvalidar(true);
  };

  const handleConfirmarInvalidacaoENovaFatura = async (e) => {
    e.preventDefault();
    const conta = contaParaInvalidar;
    if (!conta) return;

    const rawVal = String(novoValorInvalidar || "").trim();
    const limpo = rawVal.includes(",")
      ? rawVal.replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")
      : rawVal.replace(/[^\d.-]/g, "");
    const valorCorrigido = Math.round(Number(limpo) * 100) / 100;
    if (!Number.isFinite(valorCorrigido) || valorCorrigido <= 0) {
      toast.warn("Informe um valor corrigido válido maior que zero.");
      return;
    }
    if (!novaDataInvalidar) {
      toast.warn("Informe a nova data de vencimento.");
      return;
    }

    setProcessandoInvalidacao(true);
    try {
      const isFaturaAdmin =
        String(conta.referenciaTipo || conta.referencia_tipo || "").trim() === "FATURA_ADMIN_RECEBER";
      const refIdEspelho = String(conta.referenciaId || conta.referencia_id || "").trim();

      // 1. Localiza o usuário REAL dono da fatura (NUNCA usa o userId/userEmail do Admin quando a conta for FATURA_ADMIN_RECEBER)
      const obsStr = String(conta.observacao || "");
      const mEmail = obsStr.match(/\(([^()@\s]+@[^()@\s]+)\)/);
      const emailExtraidoObs = mEmail && mEmail[1] ? mEmail[1].trim().toLowerCase() : "";

      let contaUsuarioOriginal = null;
      if (isFaturaAdmin && refIdEspelho) {
        try {
          const respTodas = await api.get("/contas", {
            params: { verTodas: "true", isAdmin: "true" },
          });
          if (Array.isArray(respTodas.data)) {
            contaUsuarioOriginal =
              respTodas.data.find((c) => String(c.id) === refIdEspelho) || null;
          }
        } catch {}
      }

      const emailAlvo = String(
        contaUsuarioOriginal?.userEmail ||
          contaUsuarioOriginal?.user_email ||
          emailExtraidoObs ||
          (!isFaturaAdmin ? conta.userEmail || conta.user_email : "") ||
          ""
      )
        .trim()
        .toLowerCase();

      const userIdOriginal = String(
        contaUsuarioOriginal?.userId ||
          contaUsuarioOriginal?.user_id ||
          (!isFaturaAdmin ? conta.userId || conta.user_id : "") ||
          ""
      ).trim();

      let listaU = await Promise.resolve(listUsers()).catch(() => []);
      if (!Array.isArray(listaU) || listaU.length === 0) {
        try {
          const rU = await api.get("/users");
          listaU = Array.isArray(rU.data) ? rU.data : [];
        } catch {
          listaU = [];
        }
      }

      // Prioriza busca por e-mail do cliente; só busca por ID se for o ID real do cliente (não do Admin)
      const userAlvo =
        (emailAlvo &&
          listaU.find((u) => String(u.email || "").trim().toLowerCase() === emailAlvo)) ||
        (userIdOriginal && listaU.find((u) => String(u.id || "").trim() === userIdOriginal)) ||
        null;

      const targetId = String(userAlvo?.id || userIdOriginal || "").trim();
      const targetEmail = String(userAlvo?.email || emailAlvo || "").trim().toLowerCase();
      const nomeAlvo =
        userAlvo?.name ||
        userAlvo?.nome ||
        obterNomeUsuarioFatura(conta).replace(/\s*\([^)]+\)/, "").trim() ||
        targetEmail ||
        "Usuário";
      const filialAlvo = userAlvo?.filial || conta.filial || "Filial Particular";

      if (!targetEmail && !targetId) {
        toast.error("Não foi possível identificar o usuário dono desta fatura.");
        setProcessandoInvalidacao(false);
        return;
      }

      // 2. Exclui/apaga explicitamente AMBAS as faturas atuais (Admin A Receber + Usuário A Pagar)
      await excluirConta(conta.id);
      if (refIdEspelho && refIdEspelho !== String(conta.id)) {
        await api
          .delete(`/contas/${refIdEspelho}`, {
            headers: { "x-user-email": targetEmail || "" },
          })
          .catch(() => {});
      }

      // 3. Gera nova fatura espelhada com o valor corrigido e nova data
      const curLogado = getCurrentUser() || {};
      const idAdminLogado = String(curLogado.id || "").trim();
      const idUsuarioNova = Date.now();
      const idAdminNova = idUsuarioNova + 1;
      const codU = String(idUsuarioNova).slice(-6);
      const codA = String(idAdminNova).slice(-6);
      const mesAno = String(novaDataInvalidar).slice(0, 7);
      const pixFixo = getBankConfig().pixKey;
      const obsBase = `Fatura reemitida após pagamento não confirmado (${mesAno})`;

      const novaFaturaUsuario = {
        id: idUsuarioNova,
        codigo: codU,
        codigoConta: codU,
        descricao: NOME_CONTA_SYS,
        tipo: "Pagar",
        valor: valorCorrigido,
        vencimento: novaDataInvalidar,
        status: "Pendente",
        observacao: `${obsBase} • Chave PIX (CNPJ): ${pixFixo}`,
        chavePix: pixFixo,
        cliente: nomeAlvo,
        userEmail: targetEmail,
        userId: targetId,
        filial: filialAlvo,
        referenciaTipo: "FATURA_USUARIO_ESPELHO",
        referenciaId: String(idAdminNova),
        editada: true,
      };

      await api.post("/contas", novaFaturaUsuario, {
        headers: {
          ...(targetEmail ? { "x-user-email": targetEmail } : {}),
          ...(targetId ? { "x-user-id": targetId } : {}),
        },
      });

      const novaFaturaAdmin = {
        id: idAdminNova,
        codigo: codA,
        codigoConta: codA,
        descricao: `${NOME_CONTA_SYS} — ${nomeAlvo}`,
        tipo: "Receber",
        valor: valorCorrigido,
        vencimento: novaDataInvalidar,
        status: "Pendente",
        observacao: `Cobrança de ${nomeAlvo} (${targetEmail || "ID #" + targetId}) • ${obsBase} • Chave PIX: ${pixFixo}`,
        chavePix: pixFixo,
        cliente: nomeAlvo,
        userEmail: "jsa@jsa.com",
        userId: idAdminLogado || null,
        filial: filialAlvo,
        referenciaTipo: "FATURA_ADMIN_RECEBER",
        referenciaId: String(idUsuarioNova),
        editada: true,
      };

      await api.post("/contas", novaFaturaAdmin, {
        headers: {
          "x-user-email": "jsa@jsa.com",
          ...(idAdminLogado ? { "x-user-id": idAdminLogado } : {}),
        },
      });

      // 4. Bloqueia os acessos do usuário (se marcado) até liberação do ADMIN
      if (bloquearAoInvalidar && (targetId || targetEmail)) {
        await aplicarBloqueioPagamentoUsuario({
          userId: targetId,
          userEmail: targetEmail,
          username: userAlvo?.username,
        });
      }

      toast.warning(
        `🚫 Pagamento invalidado! Fatura anterior apagada e nova fatura de ${formatCurrencyBRL(valorCorrigido)} gerada para ${nomeAlvo}.${bloquearAoInvalidar ? " Acessos do usuário bloqueados." : ""}`
      );

      setContaParaInvalidar(null);
      await fetchContas();

      sendTelegramEvent({
        title: "Pagamento Invalidado & Nova Fatura Gerada",
        emoji: "🚫",
        screen: "Gestão de Contas (Admin)",
        lines: [
          `Usuário: ${nomeAlvo} (${targetEmail || "-"})`,
          `Fatura Anterior: #${conta.codigo || conta.id} (Apagada)`,
          `Nova Fatura: #${codU} — ${formatCurrencyBRL(valorCorrigido)} (Venc. ${formatDateBR(novaDataInvalidar)})`,
          `Acessos Bloqueados: ${bloquearAoInvalidar ? "Sim (Contas + Chamados leitura)" : "Não"}`,
        ],
      }).catch(() => {});
    } catch (err) {
      console.error("Erro ao invalidar pagamento e gerar nova fatura:", err);
      toast.error("Erro ao invalidar pagamento e gerar nova fatura.");
    } finally {
      setProcessandoInvalidacao(false);
    }
  };

  const podeExcluirConta = (conta) => {
    if (!conta) return false;
    if (isUserAdmin) return true;

    const curUser = getCurrentUser();
    if (!curUser) return false;

    const emailLogado = String(curUser.email || "").trim().toLowerCase();
    const idLogado = String(curUser.id || "").trim();
    const nomeLogado = String(curUser.nome || curUser.name || "").trim().toLowerCase();

    // Se o usuário inseriu a conta (compatível com email, id ou nome gravado)
    const isOwner = Boolean(
      (conta.userEmail && emailLogado && String(conta.userEmail).trim().toLowerCase() === emailLogado) ||
      (conta.userId && idLogado && String(conta.userId).trim() === idLogado) ||
      (conta.criadoPor && nomeLogado && String(conta.criadoPor).trim().toLowerCase() === nomeLogado) ||
      (conta.usuarioCriacao && nomeLogado && String(conta.usuarioCriacao).trim().toLowerCase() === nomeLogado)
    );

    return isOwner;
  };

  const handleExcluirConta = async (conta) => {
    if (!podeExcluirConta(conta)) {
      toast.error("Você só pode excluir contas inseridas por você.");
      return;
    }

    const contaId = conta.id;
    // 1. Atualização otimista imediata na interface
    setContas((prev) => prev.filter((c) => String(c.id) !== String(contaId)));

    try {
      const isOrigemNotaFiscal =
        conta.origem === 'Nota Fiscal' ||
        conta.notaFiscalId ||
        conta.descricao?.toLowerCase().includes('nota fiscal') ||
        conta.observacao?.toLowerCase().includes('nota fiscal');

      const idNota = conta.notaFiscalId || conta.id;
      if (isOrigemNotaFiscal && typeof excluirNota === 'function') {
        try { await excluirNota(idNota); } catch (err) { console.error(err); }
      }

      await excluirConta(contaId);

      // Se o ADMIN cancelou/excluiu uma fatura de usuário, remove restrição de pagamento e desconecta o usuário
      const refTipoDel = String(conta.referenciaTipo || conta.referencia_tipo || "").trim();
      const ehFaturaCanceladaAdmin =
        isUserAdmin &&
        (refTipoDel === "FATURA_ADMIN_RECEBER" ||
          refTipoDel === "FATURA_USUARIO_ESPELHO" ||
          String(conta.descricao || "").startsWith(NOME_CONTA_SYS));

      if (ehFaturaCanceladaAdmin) {
        const obsDel = String(conta.observacao || "");
        const mEmailDel = obsDel.match(/\(([^()@\s]+@[^()@\s]+)\)/);
        const emailAlvoDel =
          (mEmailDel && mEmailDel[1] ? mEmailDel[1] : refTipoDel !== "FATURA_ADMIN_RECEBER" ? conta.userEmail || conta.user_email : "")
            .trim()
            .toLowerCase();
        const idAlvoDel = refTipoDel !== "FATURA_ADMIN_RECEBER" ? conta.userId || conta.user_id : "";

        if (emailAlvoDel || idAlvoDel) {
          await removerRestricaoPagamentoEDesconectar({
            userId: idAlvoDel,
            userEmail: emailAlvoDel,
            motivo: "Fatura cancelada pelo Administrador. Restrição de pagamento removida. Conecte-se novamente.",
          });
        }
      }

      await fetchContas();
      toast.success(
        ehFaturaCanceladaAdmin
          ? "Fatura cancelada! Restrição de pagamento removida e usuário desconectado."
          : "Conta excluída com sucesso!"
      );

      await sendTelegramEvent({
        title: "Conta Excluída",
        emoji: "🗑️",
        screen: "Gestão de Contas",
        lines: [
          `Conta #${conta.codigo || conta.id} (${conta.descricao || "Sem descrição"}) foi excluída por ${usuarioLogado}.`,
        ],
      });

      logEvent("CONTA_EXCLUIDA", { idConta: conta.id, idNota });
    } catch (error) {
      console.error("Erro ao excluir conta:", error);
      toast.error("Erro ao excluir a conta.");
    }
  };

  const abrirModalExcluir = (conta) => {
    setContaParaExcluir(conta);
    setModalExcluirOpen(true);
  };

  const handleConfirmarExclusaoConta = async (conta) => {
    const alvo = conta || contaParaExcluir;
    setModalExcluirOpen(false);
    setContaParaExcluir(null);
    if (alvo) {
      await handleExcluirConta(alvo);
    }
  };

  const calcularTotalBaixado = (conta) => {
    return (conta.baixas || []).reduce(
      (acc, b) => acc + (Number(b.valor) || 0),
      0
    );
  };

  const listaFiliais = useMemo(() => {
    const padrao = ["Filial 1", "Filial 2", "Filial 3", "Filial 4", "Filial 5", "Filial 6", "Filial 7", "Filial Particular"];
    const setFil = new Set(padrao);
    contas.forEach((c) => {
      if (c.filial && String(c.filial).trim()) setFil.add(String(c.filial).trim());
    });
    return Array.from(setFil);
  }, [contas]);

  const contasBaseFiltradas = useMemo(() => {
    const curUser = getCurrentUser() || {};
    const userFilial = String(curUser.filial || localStorage.getItem("usuario_filial") || "").trim().toLowerCase();
    const isAdminUser = isUserAdmin || curUser.role === 'ADMIN' || curUser.role === 'admin';

    return contas.filter((c) => {
      // Exibe faturas SYS_Liberação e Manutenção SOMENTE se geradas explicitamente pelo ADMIN
      if (isFaturaSysLegadaNaoAutorizada(c)) {
        return false;
      }
      // Se o usuário estiver bloqueado por pendência de pagamento, exibe SOMENTE a fatura na tela Contas
      if (bloqueadoPorPagamento) {
        const ehFatura =
          c.descricao === NOME_CONTA_SYS ||
          c.referenciaTipo === "FATURA_USUARIO_ESPELHO" ||
          String(c.descricao || "").startsWith(NOME_CONTA_SYS);
        return ehFatura;
      }
      if (appliedTipo !== "Todos" && c.tipo !== appliedTipo) return false;
      if (appliedStatus !== "Todos" && c.status !== appliedStatus) return false;

      // Filtro de filial (nunca oculta contas pertencentes ao próprio usuário logado)
      const uEmailLogado = String(curUser.email || localStorage.getItem("usuario_email") || "").trim().toLowerCase();
      const uIdLogado = String(curUser.id || localStorage.getItem("usuario_id") || "").trim();
      const cEmailConta = String(c.userEmail || c.user_email || "").trim().toLowerCase();
      const cIdConta = String(c.userId || c.user_id || "").trim();
      const ehContaPropria =
        (uEmailLogado && cEmailConta === uEmailLogado) ||
        (uIdLogado && cIdConta === uIdLogado);

      if (!isAdminUser) {
        if (!ehContaPropria) {
          const cFilial = String(c.filial || "").toLowerCase().trim();
          const uFilial = filialUsuario.toLowerCase().trim();
          if (cFilial && uFilial && cFilial !== uFilial) return false;
        }
      } else if (appliedFilial) {
        const cFilial = String(c.filial || "").toLowerCase().trim();
        const aFilial = appliedFilial.toLowerCase().trim();
        if (cFilial && aFilial && cFilial !== aFilial) return false;
      }

      // Filtro por Data de Vencimento
      if (appliedDataInicio || appliedDataFim) {
        const vRaw = c.vencimento ? String(c.vencimento).slice(0, 10) : "";
        if (appliedDataInicio && vRaw && vRaw < appliedDataInicio) return false;
        if (appliedDataFim && vRaw && vRaw > appliedDataFim) return false;
      }

      if (appliedBusca && appliedBusca.trim().length > 0) {
        const tb = appliedBusca.toLowerCase().trim();
        const match =
          (c.descricao && c.descricao.toLowerCase().includes(tb)) ||
          (c.fornecedor && c.fornecedor.toLowerCase().includes(tb)) ||
          (c.cliente && c.cliente.toLowerCase().includes(tb)) ||
          (c.categoria && c.categoria.toLowerCase().includes(tb)) ||
          (c.codigo && String(c.codigo).toLowerCase().includes(tb)) ||
          String(c.id).includes(tb) ||
          String(c.valor).includes(tb);
        if (!match) return false;
      }

      return true;
    });
  }, [contas, appliedTipo, appliedStatus, appliedBusca, appliedFilial, appliedDataInicio, appliedDataFim, isUserAdmin, filialUsuario, bloqueadoPorPagamento]);

  const mesAnoSelecionadoKey = useMemo(() => {
    if (!mesReferencia) return "";
    return `${anoReferencia}-${String(mesReferencia).padStart(2, "0")}`;
  }, [anoReferencia, mesReferencia]);

  // Contagem de contas pendentes por mês no ano selecionado (para badges nas pills de Janeiro..Dezembro)
  const contagemPendentesPorMes = useMemo(() => {
    const mapa = {};
    for (let m = 1; m <= 12; m++) mapa[m] = 0;
    contasBaseFiltradas.forEach((c) => {
      if (String(c.status || "").toLowerCase() === "pago") return;
      const v = extrairAnoMesConta(c);
      if (v.startsWith(`${anoReferencia}-`)) {
        const mNum = parseInt(v.slice(5, 7), 10);
        if (mNum >= 1 && mNum <= 12) mapa[mNum] = (mapa[mNum] || 0) + 1;
      }
    });
    return mapa;
  }, [contasBaseFiltradas, anoReferencia]);

  // Contas visíveis na grade principal: somente do mês de referência (ou todos) e NÃO pagas (Pendente / Em Análise)
  const contasFiltradas = useMemo(() => {
    return contasBaseFiltradas.filter((c) => {
      if (String(c.status || "").toLowerCase() === "pago") return false;
      if (!bloqueadoPorPagamento && mesAnoSelecionadoKey) {
        const v = extrairAnoMesConta(c);
        if (v !== mesAnoSelecionadoKey) return false;
      }
      return true;
    });
  }, [contasBaseFiltradas, mesAnoSelecionadoKey, bloqueadoPorPagamento]);

  // Todas as contas PAGAS (para o Container PAGOS e o Modal de Pagos)
  const todasContasPagas = useMemo(() => {
    return contasBaseFiltradas.filter((c) => String(c.status || "").toLowerCase() === "pago");
  }, [contasBaseFiltradas]);

  const contasPagasDoMes = useMemo(() => {
    if (!mesAnoSelecionadoKey) return todasContasPagas;
    return todasContasPagas.filter((c) => extrairAnoMesConta(c) === mesAnoSelecionadoKey);
  }, [todasContasPagas, mesAnoSelecionadoKey]);

  const totalValorPagasMes = useMemo(
    () => contasPagasDoMes.reduce((acc, c) => acc + (Number(c.valorOriginal ?? c.valor) || 0), 0),
    [contasPagasDoMes]
  );

  const contasPagasNoModal = useMemo(() => {
    const base = abaModalPagos === "mes" && mesAnoSelecionadoKey ? contasPagasDoMes : todasContasPagas;
    const q = buscaModalPagos.trim().toLowerCase();
    if (!q) return base;
    return base.filter((c) =>
      String(c.descricao || "").toLowerCase().includes(q) ||
      String(c.codigo || c.id || "").toLowerCase().includes(q) ||
      String(c.cliente || "").toLowerCase().includes(q) ||
      String(c.observacao || "").toLowerCase().includes(q)
    );
  }, [abaModalPagos, mesAnoSelecionadoKey, contasPagasDoMes, todasContasPagas, buscaModalPagos]);

  const nomeMesReferenciaAtual = useMemo(() => {
    if (!mesReferencia) return "Todos os Meses";
    const found = MESES_REFERENCIA.find((m) => m.num === mesReferencia);
    return found ? `${found.nome} / ${anoReferencia}` : `${mesReferencia}/${anoReferencia}`;
  }, [mesReferencia, anoReferencia]);

  const resumoFinanceiro = useMemo(() => {
    let totalPagar = 0;
    let totalReceber = 0;
    let totalBaixas = 0;

    const curUser = getCurrentUser() || {};
    const userFilial = String(curUser.filial || localStorage.getItem("usuario_filial") || "").trim().toLowerCase();
    const isAdminUser = isUserAdmin || curUser.role === 'ADMIN' || curUser.role === 'admin';
    const isFilialParticular = userFilial === "filial particular" || userFilial === "particular";

    contas.forEach((c) => {
      if (isFaturaSysLegadaNaoAutorizada(c)) {
        return;
      }
      const val = Number(c.valorOriginal ?? c.valor) || 0;
      if (c.tipo === "Pagar") {
        totalPagar += val;
      } else if (c.tipo === "Receber") {
        totalReceber += val;
        totalBaixas += calcularTotalBaixado(c);
      }
    });

    return {
      totalPagar,
      totalReceber,
      totalBaixas,
      saldoPreviso: totalReceber - totalPagar,
    };
  }, [contas, isUserAdmin]);

  const handleSelectTipo = (tipo) => {
    setFiltroTipo(tipo);
    if (tipo === "Todos") setFiltroStatus("Todos");
  };

  const handleSelectStatus = (status) => setFiltroStatus(status);

  const handleNovaConta = () => {
    setContaParaEditar(null);
    setModalOpen(true);
  };

  const handleEditarConta = (conta) => {
    setContaParaEditar(conta);
    setModalOpen(true);
  };

  const handleVisualizarTransacoes = (conta) => {
    setContaParaHistorico(conta);
    setModalHistoricoOpen(true);
  };

  const abrirModalPix = (conta) => {
    if (qrPixIntervalRef.current) {
      clearInterval(qrPixIntervalRef.current);
      qrPixIntervalRef.current = null;
    }
    setFaturaSysSelecionada(conta);
    setModalPixOpen(true);
    setGerandoQrPix(true);
    setProgressoQrPix(0);

    const duracaoMs = 2000;
    const inicioTs = Date.now();
    qrPixIntervalRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoQrPix(pct);
      if (decorrido >= duracaoMs) {
        clearInterval(qrPixIntervalRef.current);
        qrPixIntervalRef.current = null;
        setGerandoQrPix(false);
      }
    }, 30);
  };

  const handleCopiarChavePix = () => {
    const bankCfg = getBankConfig();
    const chave = bankCfg.pixKey || "jsa.tech.jsa@gmail.com";
    navigator.clipboard.writeText(chave);
    toast.success("Chave Pix copiada com sucesso!");
  };

  const handleConfirmarPagamentoBanco = async () => {
    if (!faturaSysSelecionada || enviandoAnalisePix) return;

    try {
      setVerificandoPagamento(true);
      setEnviandoAnalisePix(true);
      setProgressoAnalisePix(0);

      const faturaAlvo = faturaSysSelecionada;
      const userObj = getCurrentUser() || {};
      const nomeUsuario = userObj?.name || userObj?.nome || usuarioLogado || "Usuário";
      const emailUsuario = userObj?.email || localStorage.getItem("usuario_email") || "";
      const whatsappUsuario = userObj?.whatsapp || userObj?.telefone || "";
      const valorFmt = formatCurrencyBRL(Number(faturaAlvo.valor || 0));
      const vencFmt = formatDateBR(faturaAlvo.vencimento);

      // 1. Atualiza status da fatura para "Em Análise" (sincroniza automaticamente com a conta A Receber do ADMIN)
      const atualizada = atualizarConta(faturaAlvo.id, {
        ...faturaAlvo,
        status: "Em Análise",
        editada: true,
      });
      if (atualizada) {
        setContas((prev) =>
          prev.map((c) => (String(c.id) === String(faturaAlvo.id) ? { ...c, ...atualizada } : c))
        );
      }

      // 2. Dispara mensagem pelo Bot WhatsApp confirmando envio do pagamento da fatura para análise
      const msgAdmin =
        `💳 *CONFIRMAÇÃO DE PAGAMENTO DE FATURA — JSA*\n` +
        `----------------------------------------\n` +
        `👤 *Usuário:* ${nomeUsuario}\n` +
        `📧 *E-mail:* ${emailUsuario || "Não informado"}\n` +
        `🧾 *Fatura:* #${faturaAlvo.codigo || faturaAlvo.id} — ${faturaAlvo.descricao}\n` +
        `💰 *Valor:* ${valorFmt}\n` +
        `📅 *Vencimento:* ${vencFmt}\n` +
        `📌 *Status:* Pagamento realizado e enviado para Análise.\n\n` +
        `Verifique o recebimento no banco e acesse *Gestão de Contas* para confirmar ou bloquear os acessos.`;

      enviarMensagemWhatsAppReal("65920040409", msgAdmin, {
        origem: "confirmacao_pagamento_fatura",
      }).catch(() => {});

      if (whatsappUsuario) {
        const msgUsuario =
          `✅ *PAGAMENTO ENVIADO PARA ANÁLISE — JSA*\n\n` +
          `Olá, *${nomeUsuario}*!\n` +
          `Recebemos a sua confirmação de pagamento da fatura *#${faturaAlvo.codigo || faturaAlvo.id}* (${valorFmt}).\n` +
          `O pagamento foi enviado para análise do Administrador.`;
        enviarMensagemWhatsAppReal(whatsappUsuario, msgUsuario, {
          origem: "confirmacao_pagamento_fatura_usuario",
        }).catch(() => {});
      }

      sendTelegramEvent({
        title: "Pagamento de Fatura Enviado para Análise",
        emoji: "⏳",
        screen: "Gestão de Contas",
        lines: [
          `Usuário: ${nomeUsuario} (${emailUsuario || "-"})`,
          `Fatura: #${faturaAlvo.codigo || faturaAlvo.id} — ${faturaAlvo.descricao}`,
          `Valor: ${valorFmt}`,
          `Status: Em Análise (piscando em amarelo na tela do Admin)`,
        ],
      }).catch(() => {});

      // 3. Mantém a animação da ampulheta por 5 segundos com a mensagem solicitada
      const duracaoMs = 5000;
      const inicioTs = Date.now();
      await new Promise((resolve) => {
        if (analisePixIntervalRef.current) clearInterval(analisePixIntervalRef.current);
        analisePixIntervalRef.current = setInterval(() => {
          const decorrido = Date.now() - inicioTs;
          const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
          setProgressoAnalisePix(pct);
          if (decorrido >= duracaoMs) {
            clearInterval(analisePixIntervalRef.current);
            analisePixIntervalRef.current = null;
            resolve();
          }
        }, 50);
      });

      toast.info("⏳ Pagamento realizado, e enviado para Análise.");
      await fetchContas();
      setModalPixOpen(false);
      setModalBoletoOpen(false);
      setFaturaSysSelecionada(null);
    } catch (e) {
      console.error("Erro ao confirmar pagamento:", e);
      toast.error("Erro ao enviar confirmação de pagamento.");
    } finally {
      setEnviandoAnalisePix(false);
      setVerificandoPagamento(false);
    }
  };

  const handleEmitirBoleto = async (contaAlvo) => {
    // [PAUSADO TEMPORARIAMENTE] Geração de boleto bancário
    const BOLETO_PAUSADO = true;
    if (BOLETO_PAUSADO) {
      toast.warning("Cliente não cadastrado a essa forma de pagamento.");
      return;
    }

    const conta = contaAlvo || faturaSysSelecionada;
    if (!conta) return;

    try {
      setEmitindoBoleto(true);
      toast.info("Emitindo boleto bancário via Banco Cora API v2...");

      const currentUser = getCurrentUser();
      const rawUser = localStorage.getItem("user") || localStorage.getItem("currentUser");
      const parsedUser = rawUser ? JSON.parse(rawUser) : null;

      const userObj = {
        name:
          currentUser?.nomeCompleto ||
          currentUser?.name ||
          currentUser?.nome ||
          parsedUser?.name ||
          parsedUser?.nome ||
          localStorage.getItem("usuario_nome") ||
          usuarioLogado ||
          "Cliente JSA",
        email:
          currentUser?.email ||
          parsedUser?.email ||
          localStorage.getItem("usuario_email") ||
          "financeiro@jsasolucoes.com.br",
        cpf:
          currentUser?.cpf ||
          parsedUser?.cpf ||
          localStorage.getItem("usuario_cpf") ||
          "34052649000178",
        dataNascimento:
          currentUser?.dataNascimento ||
          parsedUser?.dataNascimento ||
          localStorage.getItem("usuario_nascimento") ||
          "",
        whatsapp:
          currentUser?.whatsapp ||
          parsedUser?.whatsapp ||
          localStorage.getItem("usuario_whatsapp") ||
          "",
      };

      const boleto = await emitirBoletoCora({
        fatura: conta,
        usuario: userObj,
      });

      setBoletoGerado(boleto);
      setFaturaSysSelecionada(conta);
      setModalPixOpen(false);
      setModalBoletoOpen(true);
      toast.success(`Boleto emitido em nome de ${userObj.name} pelo Banco Cora!`);
    } catch (e) {
      console.error("Erro ao emitir boleto Cora:", e);
      toast.error("Erro ao emitir boleto via Banco Cora.");
    } finally {
      setEmitindoBoleto(false);
    }
  };

  const handleSaveConta = async (payload) => {
    try {
      const isEdicao = Boolean(payload.id);

      if (isEdicao) {
        if (payload.descricao === NOME_CONTA_SYS && payload.tipo === "Pagar") {
          payload.editada = true;
        }

        await atualizarConta(payload.id, payload);

        toast.success(
          `Conta ${payload.tipo === "Pagar" ? "A PAGAR" : "A RECEBER"} atualizada com sucesso!`
        );

        const emoji = payload.tipo === "Pagar" ? "🔴" : "🟢";
        await sendTelegramEvent({
          title: `Conta a ${payload.tipo} Alterada`,
          emoji,
          screen: "Gestão de Contas",
          lines: [
            `🏷️ Tipo: ${payload.tipo === "Pagar" ? "A PAGAR" : "A RECEBER"}`,
            `📄 Origem/Descrição: ${payload.descricao}`,
            payload.observacao ? `📝 Obs: ${payload.observacao}` : null,
            `💰 Valor: ${formatCurrencyBRL(payload.valor)}`,
            `📅 Vencimento: ${formatDateBR(payload.vencimento)}`,
            `📌 Status: ${payload.status}`,
            `🆔 ID da Conta: #${payload.id}`,
          ].filter(Boolean),
        });

      } else {
        // Se for uma aplicação de baixa em uma conta existente, aplica o abatimento direto na conta alvo sem criar um card duplicado
        if (payload.applyBaixa && payload.baixaTargetId) {
          const resBaixa = await registrarBaixaParcialPorId(payload.baixaTargetId, {
            valor: payload.valor,
            observacao: payload.baixaObs || payload.observacao || payload.descricao || "Baixa / Pagamento Parcial",
          });

          if (resBaixa?.aplicado) {
            await sendTelegramEvent({
              title: resBaixa.zerado ? "Conta Totalmente Baixada / Quitada" : "Baixa Parcial / Pagamento Registrado",
              emoji: "🔵",
              screen: "Gestão de Contas",
              lines: [
                `📄 Conta Destino ID: #${payload.baixaTargetId}`,
                payload.descricao ? `📝 Descrição: ${payload.descricao}` : null,
                payload.observacao ? `📝 Obs: ${payload.observacao}` : null,
                `💰 Valor da Baixa: ${formatCurrencyBRL(payload.valor)}`,
                `📊 Saldo Restante: ${formatCurrencyBRL(resBaixa.saldoAtual)}`,
                `📅 Vencimento: ${formatDateBR(payload.vencimento)}`,
                `📌 Status: ${resBaixa.zerado ? "Pago" : "Pendente"}`,
              ].filter(Boolean),
            });
          }

          setModalOpen(false);
          setContaParaEditar(null);
          await fetchContas();
          return;
        }

        const curUser = getCurrentUser() || {};
        const activeEmail = String(curUser.email || localStorage.getItem("usuario_email") || "").toLowerCase().trim();
        const activeId = String(curUser.id || localStorage.getItem("usuario_id") || "").trim();
        const activeFilial = curUser.filial || localStorage.getItem("usuario_filial") || "Filial 1";

        const payloadFinal = {
          ...payload,
          userEmail: payload.userEmail || activeEmail,
          userId: payload.userId || activeId,
          filial: payload.filial || activeFilial,
          criadoPor: payload.criadoPor || usuarioLogado,
          usuarioCriacao: payload.usuarioCriacao || usuarioLogado,
        };

        const novaConta = await salvarConta(payloadFinal);
        const novoId = novaConta?.id || Date.now();

        if (payload.tipo === "Pagar") {
          toast.warning(
            `Conta A PAGAR registrada com sucesso! Valor: ${formatCurrencyBRL(payload.valor)}`
          );

          await sendTelegramEvent({
            title: "Nova Conta A PAGAR Cadastrada",
            emoji: "🔴",
            screen: "Gestão de Contas",
            lines: [
              `🏷️ Tipo: A PAGAR`,
              `📄 Origem/Descrição: ${payload.descricao}`,
              payload.observacao ? `📝 Obs: ${payload.observacao}` : null,
              `💰 Valor Total: ${formatCurrencyBRL(payload.valor)}`,
              `📅 Vencimento: ${formatDateBR(payload.vencimento)}`,
              `📌 Status: ${payload.status}`,
              `🆔 ID da Conta: #${novoId}`,
            ].filter(Boolean),
          });
        } else {
          toast.success(
            `Conta A RECEBER registrada com sucesso! Valor: ${formatCurrencyBRL(payload.valor)}`
          );

          await sendTelegramEvent({
            title: "Nova Conta A RECEBER Cadastrada",
            emoji: "🟢",
            screen: "Gestão de Contas",
            lines: [
              `🏷️ Tipo: A RECEBER`,
              `📄 Origem/Descrição: ${payload.descricao}`,
              payload.observacao ? `📝 Obs: ${payload.observacao}` : null,
              `💰 Valor Total: ${formatCurrencyBRL(payload.valor)}`,
              `📅 Vencimento: ${formatDateBR(payload.vencimento)}`,
              `📌 Status: ${payload.status}`,
              `🆔 ID da Conta: #${novoId}`,
            ].filter(Boolean),
          });
        }
      }

      setModalOpen(false);
      setContaParaEditar(null);
      fetchContas();
    } catch (error) {
      toast.error("Erro ao salvar a conta. Verifique os dados prestados.");
      logEvent("ERRO_SALVAR_CONTA", { payload, error: error.message });
    }
  };

  const handleImprimirRelatorio = () => {
    window.print();
  };

  const handleAplicarPagamento = async ({
    identificador,
    tipoPagamento,
    valorPago,
    observacao,
    dataPagamento,
  }) => {
    try {
      const res = await aplicarPagamentoConta({
        identificador,
        tipoPagamento,
        valorPago,
        observacao,
        dataPagamento,
      });

      if (res.sucesso) {
        fetchContas();

        const emoji = res.estaQuitada ? "🟢" : "🟡";
        await sendTelegramEvent({
          title: res.estaQuitada
            ? "Pagamento Total Confirmado"
            : "Pagamento Parcial Confirmado",
          emoji,
          screen: "Gestão de Contas",
          lines: [
            `📄 Origem/Descrição: ${res.conta.descricao}`,
            `🔢 Código da Conta: #${res.conta.codigo || res.conta.id}`,
            `🏷️ Tipo: ${res.conta.tipo === "Pagar" ? "A PAGAR" : "A RECEBER"}`,
            `💰 Valor Aplicado: ${formatCurrencyBRL(res.valorAplicado)}`,
            `📊 Saldo Restante: ${formatCurrencyBRL(res.saldoRestante)}`,
            `📌 Status Atual: ${res.conta.status}`,
            observacao ? `📝 Obs: ${observacao}` : null,
          ].filter(Boolean),
        });
      }
    } catch (err) {
      console.error("Erro no handleAplicarPagamento:", err);
      toast.error("Erro ao processar confirmação de pagamento.");
    }
  };

  return (
    <div className="contas-page-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      <header className="contas-header no-print">
        <h1>Gestão de Contas</h1>
        {!bloqueadoPorPagamento && (
        <div className="header-actions">
          <button className="btn-nova-conta" onClick={handleNovaConta}>
            + Nova Conta
          </button>

          <button
            type="button"
            className="btn-confirmar-pagamento"
            onClick={() => {
              setContaParaPagamento(null);
              setModalPagamentoOpen(true);
            }}
            style={{
              background: '#10b981',
              color: '#fff',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>💳</span> Confirmar Pagamento
          </button>

          <button
            className="btn-relatorio"
            onClick={() => setModalRelatorioOpen(true)}
            style={{
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <FaFileAlt /> Gerar Relatório
          </button>

          {isUserAdmin && (
            <button
              type="button"
              onClick={() => setModalTodasFaturasOpen(true)}
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
                color: '#fff',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                padding: '10px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 2px 10px rgba(16, 185, 129, 0.35)',
              }}
              title="Gerenciar todas as faturas geradas de cada usuário (somente ADMIN)"
            >
              <span>💳</span> FATURAS
            </button>
          )}
        </div>
        )}
      </header>

      {bloqueadoPorPagamento && (
        <div
          className="no-print"
          style={{
            marginBottom: '16px',
            padding: '14px 18px',
            borderRadius: '10px',
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1.5px solid rgba(239, 68, 68, 0.55)',
            color: '#fecaca',
            fontSize: '0.92rem',
            fontWeight: 600,
          }}
        >
          🔒 <strong>Acesso Restrito por Pendência de Pagamento:</strong> Suas demais telas foram bloqueadas porque o pagamento não foi confirmado. Realize o pagamento da fatura abaixo e aguarde a liberação pelo Administrador.
        </div>
      )}

      {/* Barra de Ações: Botão Buscar, Limpar Filtros e Contador */}
      <div className="prevencao-filter-toolbar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`prevencao-btn-buscar-toggle ${mostrarFiltros ? 'aberto' : ''} ${temFiltroAtivo ? 'filtro-ativo' : ''}`}
            onClick={() => setMostrarFiltros((prev) => !prev)}
            title="Clique para abrir ou fechar o painel de filtros e pesquisa inteligente"
          >
            <span style={{ fontSize: '15px' }}>🔍</span>
            <span>Buscar</span>
            <span className="prevencao-btn-toggle-arrow">{mostrarFiltros ? '▲' : '▼'}</span>
            {temFiltroAtivo && (
              <span className="prevencao-active-filter-pill" title="Filtros ativos no momento">
                ● Ativo
              </span>
            )}
          </button>

          {temFiltroAtivo && (
            <button
              type="button"
              className="prevencao-filter-clear-btn"
              onClick={handleLimparTodosFiltros}
              title="Limpar todos os filtros aplicados"
            >
              🧹 Limpar Filtros
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="prevencao-filter-badge-info">
            📊 <strong>{contasFiltradas.length}</strong> de <strong>{contas.length}</strong> contas
          </span>
        </div>
      </div>

      {/* Painel Expansível de Filtros & Busca Inteligente */}
      {mostrarFiltros && (
        <div className="prevencao-filter-panel no-print">
          {/* Linha 1: Input de Busca, Botão PESQUISAR e Seletores */}
          <div className="prevencao-filter-row-top">
            <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
              <span className="prevencao-search-icon">🔍</span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Busca por descrição, fornecedor, cliente, código..."
                value={termoBuscaInput}
                onChange={(e) => setTermoBuscaInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="prevencao-search-input"
                title="Digite termos de busca e clique em PESQUISAR (ou pressione Enter)"
              />
              {(termoBuscaInput || appliedBusca) && (
                <button
                  type="button"
                  className="prevencao-search-clear"
                  onClick={handleSearchClear}
                  title="Limpar busca"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Botão PESQUISAR à frente da caixa de busca */}
            <button
              type="button"
              className="prevencao-btn-pesquisar"
              onClick={handleExecutarPesquisa}
              title="Pesquisar contas e aplicar os filtros selecionados (ou pressione Enter)"
            >
              <span>🔍</span>
              <span>PESQUISAR</span>
            </button>

            {/* Filtro por Filial (Exclusivo ADMIN para alternar; travado na filial para usuário comum) */}
            {isUserAdmin ? (
              <select
                value={filtroFilial}
                onChange={(e) => setFiltroFilial(e.target.value)}
                className="prevencao-filter-select"
                title="Filtrar por Filial (Privilégio ADMIN)"
              >
                <option value="">🏢 Todas as Filiais</option>
                {listaFiliais.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={filialUsuario}
                disabled
                className="prevencao-filter-select prevencao-select-locked"
                title={`🔒 Filtro fixado na sua filial de cadastro (${filialUsuario}). Somente Administradores têm privilégio para alternar filiais.`}
              >
                <option value={filialUsuario}>
                  🔒 {filialUsuario} (Sua Filial)
                </option>
              </select>
            )}

            {/* Filtro por Tipo */}
            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Tipo"
            >
              <option value="Todos">🏷️ Todos os Tipos</option>
              <option value="Pagar">🔴 A Pagar</option>
              <option value="Receber">🟢 A Receber</option>
            </select>

            {/* Filtro por Status */}
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Status"
            >
              <option value="Todos">📋 Todos os Status</option>
              <option value="Pendente">⏳ Pendente</option>
              <option value="Pago">✅ Pago</option>
            </select>
          </div>

          {/* Linha 2: Filtros por Data / Período e Ações */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                📅 Vencimento:
              </span>
              <input
                type="date"
                value={filtroDataInicio}
                onChange={(e) => setFiltroDataInicio(e.target.value)}
                className="prevencao-date-input"
                title="Data Início"
              />
              <span style={{ color: '#64748b', fontSize: '12px' }}>até</span>
              <input
                type="date"
                value={filtroDataFim}
                onChange={(e) => setFiltroDataFim(e.target.value)}
                className="prevencao-date-input"
                title="Data Fim"
              />

              <button
                type="button"
                className={`prevencao-quick-date-btn ${filtroDataInicio && filtroDataInicio === filtroDataFim && filtroDataInicio === new Date().toISOString().slice(0, 10) ? 'active' : ''}`}
                onClick={() => handleDefinirPeriodo('hoje')}
                title="Vencimento hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('7dias')}
                title="Últimos 7 dias"
              >
                7 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('30dias')}
                title="Últimos 30 dias"
              >
                30 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('mes')}
                title="Mês atual"
              >
                Este Mês
              </button>

              {(filtroDataInicio || filtroDataFim) && (
                <button
                  type="button"
                  className="prevencao-quick-date-btn"
                  style={{ color: '#f87171' }}
                  onClick={() => handleDefinirPeriodo('limpar')}
                  title="Limpar datas selecionadas"
                >
                  ✕ Limpar Datas
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="prevencao-btn-pesquisar"
                onClick={handleExecutarPesquisa}
                style={{ height: '34px', fontSize: '12px', padding: '0 14px' }}
                title="Executar pesquisa e aplicar filtros selecionados"
              >
                🔍 PESQUISAR
              </button>

              {temFiltroAtivo && (
                <button
                  type="button"
                  className="prevencao-filter-clear-btn"
                  onClick={handleLimparTodosFiltros}
                  title="Limpar todos os filtros aplicados"
                >
                  🧹 Limpar Filtros
                </button>
              )}

              <button
                type="button"
                className="prevencao-fechar-painel-btn"
                onClick={() => setMostrarFiltros(false)}
                title="Fechar painel de busca"
              >
                ✕ Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra de Mês de Referência (Jan..Dez) + Container PAGOS */}
      {!bloqueadoPorPagamento && (
        <div
          className="no-print"
          style={{
            marginBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          {/* Seletor de Ano e Meses de Referência */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.72)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              borderRadius: '12px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', marginRight: '4px' }}>
                📅 Referência:
              </span>
              <button
                type="button"
                onClick={() => setAnoReferencia((y) => y - 1)}
                style={{
                  background: 'rgba(30, 41, 59, 0.9)',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  color: '#e2e8f0',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
                title="Ano anterior"
              >
                ◀
              </button>
              <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#38bdf8', minWidth: '46px', textAlign: 'center' }}>
                {anoReferencia}
              </span>
              <button
                type="button"
                onClick={() => setAnoReferencia((y) => y + 1)}
                style={{
                  background: 'rgba(30, 41, 59, 0.9)',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  color: '#e2e8f0',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
                title="Próximo ano"
              >
                ▶
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', flex: 1, justifyContent: 'center' }}>
              {MESES_REFERENCIA.map((m) => {
                const ativo = mesReferencia === m.num;
                const qtdPend = contagemPendentesPorMes[m.num] || 0;
                return (
                  <button
                    key={m.num}
                    type="button"
                    onClick={() => setMesReferencia(m.num)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.2s',
                      border: ativo ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                      background: ativo
                        ? 'linear-gradient(135deg, #0284c7, #0369a1)'
                        : qtdPend > 0
                        ? 'rgba(245, 158, 11, 0.12)'
                        : 'rgba(15, 23, 42, 0.7)',
                      color: ativo ? '#ffffff' : qtdPend > 0 ? '#fde68a' : '#94a3b8',
                    }}
                    title={`Exibir contas pendentes de ${m.nome} de ${anoReferencia}`}
                  >
                    <span>{m.sigla}</span>
                    {qtdPend > 0 && (
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 800,
                          padding: '1px 5px',
                          borderRadius: '999px',
                          background: ativo ? 'rgba(0,0,0,0.35)' : 'rgba(245, 158, 11, 0.28)',
                          color: ativo ? '#fff' : '#fbbf24',
                        }}
                      >
                        {qtdPend}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMesReferencia(0)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: mesReferencia === 0 ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.22)',
                  background: mesReferencia === 0 ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'rgba(30, 41, 59, 0.7)',
                  color: mesReferencia === 0 ? '#ffffff' : '#cbd5e1',
                }}
                title="Mostrar contas pendentes de todos os meses"
              >
                Todos
              </button>
            </div>
          </div>

          {/* Container PAGOS clicável — abre modal com todas as contas/faturas pagas */}
          <div
            onClick={() => {
              setAbaModalPagos(mesReferencia ? "mes" : "todos");
              setBuscaModalPagos("");
              setModalPagosOpen(true);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setAbaModalPagos(mesReferencia ? "mes" : "todos");
                setBuscaModalPagos("");
                setModalPagosOpen(true);
              }
            }}
            style={{
              background: 'linear-gradient(135deg, rgba(6, 78, 59, 0.45) 0%, rgba(15, 23, 42, 0.92) 100%)',
              border: '1.5px solid rgba(16, 185, 129, 0.45)',
              borderRadius: '12px',
              padding: '12px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              cursor: 'pointer',
              boxShadow: '0 4px 18px rgba(16, 185, 129, 0.12)',
              transition: 'all 0.2s',
            }}
            title="Clique para abrir o modal com todas as contas e faturas pagas"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(16, 185, 129, 0.22)',
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                ✅
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#34d399', letterSpacing: '0.4px' }}>
                  CONTAINER PAGOS — {nomeMesReferenciaAtual}
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
                  <strong>{contasPagasDoMes.length}</strong> paga(s) neste período ({formatCurrencyBRL(totalValorPagasMes)}) •{' '}
                  <strong>{todasContasPagas.length}</strong> paga(s) no total
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAbaModalPagos(mesReferencia ? "mes" : "todos");
                setBuscaModalPagos("");
                setModalPagosOpen(true);
              }}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✅ Ver Pagos ({todasContasPagas.length}) ➔
            </button>
          </div>
        </div>
      )}

      {/* Animação da Ampulheta de 0% a 100% durante a filtragem */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container no-print">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Contas...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando e atualizando registros financeiros com base nos filtros...
            </p>
            <div className="prevencao-hourglass-progress-track">
              <div
                className="prevencao-hourglass-progress-bar"
                style={{
                  width: `${progressoFiltro}%`,
                  transition: 'width 0.03s linear',
                }}
              />
            </div>
            <span className="prevencao-hourglass-timer">Carregando resultado ({progressoFiltro}%)</span>
          </div>
        </div>
      ) : (
        /* Lista */
        <div className="contas-lista no-print">
          {loading ? (
            <p className="no-data">Carregando contas...</p>
          ) : contasFiltradas.length === 0 ? (
            <p className="no-data">Nenhuma conta encontrada com os filtros selecionados.</p>
        ) : (
          contasFiltradas.map((conta, index) => {
            const totalBaixado = calcularTotalBaixado(conta);
            const valorOriginalCalculado = round2(
              Number(conta.valorOriginal) > Number(conta.valor)
                ? Number(conta.valorOriginal)
                : Number(conta.valor || 0) + totalBaixado
            );
            const saldoPendente = Math.max(0, valorOriginalCalculado - totalBaixado);

            const isSysManutencao =
              (conta.descricao === NOME_CONTA_SYS || conta.referenciaTipo === "FATURA_USUARIO_ESPELHO") &&
              conta.tipo === "Pagar";
            const isFaturaEspelhoAdmin = conta.referenciaTipo === "FATURA_ADMIN_RECEBER";
            const isFaturaUsuario =
              isSysManutencao ||
              isFaturaEspelhoAdmin ||
              conta.referenciaTipo === "FATURA_USUARIO_ESPELHO" ||
              String(conta.descricao || "").startsWith(NOME_CONTA_SYS);
            const nomeUsuarioFatura = isUserAdmin ? obterNomeUsuarioFatura(conta) : "";
            const temComprovanteParaValidar = conta.tipo === "Receber" && (conta.comprovanteUrl || conta.aguardandoValidacao || conta.status === "Aguardando Validação") && conta.status !== "Pago";
            const jaEditada = conta.editada === true;

            const isEmAnalise = String(conta.status || "").toLowerCase() === "em análise";
            const statusClass = isEmAnalise ? "em-analise" : String(conta.status || "").toLowerCase();

            return (
              <div
                key={conta.id}
                className={`conta-card card-slide-in ${conta.tipo?.toLowerCase()} ${statusClass} ${temComprovanteParaValidar ? 'alerta-validacao-comprovante' : ''} ${isUserAdmin && isEmAnalise ? 'fatura-em-analise-admin' : ''}`}
                style={{ animationDelay: `${index * 0.04}s`, ...(temComprovanteParaValidar ? { border: '2px solid #eab308', boxShadow: '0 0 25px rgba(234, 179, 8, 0.45)' } : {}) }}
              >
                <div className="conta-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`badge-tipo ${conta.tipo?.toLowerCase()}`}>
                      {conta.tipo === "Receber" ? "A Receber" : "A Pagar"}
                    </span>
                    <span
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#34d399',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        fontFamily: 'monospace',
                        letterSpacing: '1px',
                      }}
                      title="Código único de 6 dígitos da Conta"
                    >
                      #{conta.codigo || conta.id}
                    </span>
                  </div>
                  {temComprovanteParaValidar ? (
                    <span
                      style={{
                        background: 'rgba(234, 179, 8, 0.2)',
                        border: '1px solid #eab308',
                        color: '#facc15',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      ⚠️ Aguardando Validação
                    </span>
                  ) : (
                    <span className={`badge-status ${statusClass}`}>
                      {isEmAnalise ? "⏳ Em Análise" : conta.status}
                    </span>
                  )}
                </div>

                <div className="conta-card-body">
                  <h3>{conta.descricao}</h3>
                  {isUserAdmin && nomeUsuarioFatura && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        margin: '4px 0 8px 0',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: '#7dd3fc',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>👤</span>
                      <span>Usuário: {nomeUsuarioFatura}</span>
                    </div>
                  )}
                  {conta.observacao && (
                    <p className="conta-obs">
                      <strong>Obs:</strong> {conta.observacao}
                    </p>
                  )}
                  <p>
                    <strong>Vencimento:</strong> {formatDateBR(conta.vencimento)}
                  </p>

                  {totalBaixado > 0 ? (
                    <div
                      className="conta-baixas-info"
                      style={{
                        marginTop: '8px',
                        padding: '10px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        borderRadius: '8px',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <p
                        style={{
                          margin: '0 0 6px 0',
                          fontSize: '1.05rem',
                          fontWeight: 700,
                          color: conta.tipo === 'Pagar' ? '#f87171' : '#34d399',
                        }}
                      >
                        <strong>{conta.tipo === 'Pagar' ? 'Saldo a Pagar:' : 'Saldo a Receber:'}</strong>{' '}
                        {formatCurrencyBRL(saldoPendente)}
                      </p>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.8rem',
                          color: '#a1a1aa',
                        }}
                      >
                        <span>
                          Total Inicial: <strong>{formatCurrencyBRL(valorOriginalCalculado)}</strong>
                        </span>
                        <span style={{ color: '#38bdf8' }}>
                          {conta.tipo === 'Pagar' ? 'Já Pago:' : 'Já Recebido:'}{' '}
                          <strong>{formatCurrencyBRL(totalBaixado)}</strong>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p>
                      <strong>Valor Total:</strong> {formatCurrencyBRL(Number(conta.valor) || valorOriginalCalculado)}
                    </p>
                  )}

                  {temComprovanteParaValidar && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.15) 0%, rgba(245, 158, 11, 0.22) 100%)',
                        border: '1.5px solid #eab308',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '18px' }}>🟡</span>
                          <strong style={{ color: '#fef08a', fontSize: '0.88rem' }}>
                            Comprovante Anexado pelo Salão!
                          </strong>
                        </div>
                        <small style={{ color: '#fef9c3', display: 'block', marginTop: '3px', fontSize: '0.78rem' }}>
                          O pagamento foi informado via PIX. Analise o documento anexado e aprove para liberar o sistema.
                        </small>
                      </div>
                      {conta.comprovanteUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setComprovanteVisualizar({
                              url: conta.comprovanteUrl,
                              nome: conta.comprovanteNome || 'comprovante_pagamento.png',
                              descricao: `${conta.descricao} • R$ ${Number(conta.valor || 0).toFixed(2).replace('.', ',')}`,
                            });
                          }}
                          style={{
                            background: 'rgba(56, 189, 248, 0.2)',
                            border: '1px solid #38bdf8',
                            color: '#38bdf8',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 2px 8px rgba(56, 189, 248, 0.25)',
                          }}
                        >
                          👁️ Ver Comprovante
                        </button>
                      )}
                    </div>
                  )}

                  {isUserAdmin && conta.exclusaoPendente && (
                    <div className="conta-alert-box danger" style={{ marginTop: '10px', color: '#ff4d4d' }}>
                      <small>🚨 Exclusão aguardando aprovação do financeiro...</small>
                    </div>
                  )}
                </div>

                <div className="conta-card-actions">
                  {/* Botão Baixar / Confirmar Pagamento para contas pendentes */}
                  {!isSysManutencao && conta.status !== "Pago" && !(!isUserAdmin && isEmAnalise) && (
                    <button
                      type="button"
                      className="btn-pagar-card"
                      onClick={() => {
                        setContaParaPagamento(conta);
                        setModalPagamentoOpen(true);
                      }}
                      style={{
                        background: conta.tipo === "Pagar" ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        color: conta.tipo === "Pagar" ? '#f87171' : '#34d399',
                        border: `1px solid ${conta.tipo === "Pagar" ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`,
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontWeight: '700',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        transition: 'all 0.2s',
                      }}
                      title={conta.tipo === "Pagar" ? "Registrar pagamento parcial ou quitação" : "Registrar recebimento parcial ou quitação"}
                    >
                      <span>{conta.tipo === "Pagar" ? "💳" : "💰"}</span> {conta.tipo === "Pagar" ? "Baixar / Pagar" : "Baixar / Receber"}
                    </button>
                  )}

                  {/* Botão Visualizar Transações e Baixas */}
                  <button
                    type="button"
                    className="btn-transacoes-card"
                    onClick={() => handleVisualizarTransacoes(conta)}
                    title="Visualizar histórico de baixas e pagamentos realizados nesta conta"
                  >
                    <FaHistory /> Transações
                  </button>

                  {temComprovanteParaValidar && isUserAdmin && (
                    <button
                      type="button"
                      className="btn-aprovar-pagamento-admin"
                      disabled={aprovandoFaturaId === conta.id}
                      onClick={async (e) => {
                        e.stopPropagation();
                        setAprovandoFaturaId(conta.id);
                        try {
                          if (conta.salaoId && conta.faturaSalaoId) {
                            aprovarFaturaSalao(conta.salaoId, conta.faturaSalaoId);
                          } else if (conta.salaoId) {
                            aprovarFaturaSalao(conta.salaoId, null);
                          }

                          const contaAtualizada = {
                            ...conta,
                            status: 'Pago',
                            aguardandoValidacao: false,
                            dataPagamento: new Date().toISOString(),
                          };
                          await atualizarConta(conta.id, contaAtualizada);
                          setContas((prev) => prev.map((c) => (c.id === conta.id ? contaAtualizada : c)));

                          toast.success(
                            `✅ Pagamento de R$ ${Number(conta.valor || 0).toFixed(2).replace('.', ',')} aprovado! O sistema foi 100% liberado para o salão.`
                          );

                          sendTelegramEvent({
                            title: 'Pagamento de Fatura Aprovado pelo Admin',
                            emoji: '✅',
                            lines: [
                              `Salão / Cliente: ${conta.cliente || conta.descricao}`,
                              `Valor: R$ ${Number(conta.valor || 0).toFixed(2).replace('.', ',')}`,
                              `Status: Quitado e Sistema Liberado`,
                            ],
                          });
                        } catch (errAprov) {
                          console.error('Erro ao aprovar fatura:', errAprov);
                          toast.error('Erro ao aprovar pagamento: ' + (errAprov.message || 'Tente novamente.'));
                        } finally {
                          setAprovandoFaturaId(null);
                        }
                      }}
                      style={{
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        border: '1px solid #10b981',
                        color: '#ffffff',
                        padding: '6px 14px',
                        borderRadius: '6px',
                        fontWeight: '800',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 10px rgba(16, 185, 129, 0.45)',
                      }}
                      title="Validar comprovante, quitar conta a receber e liberar o sistema"
                    >
                      <span>✅</span> {aprovandoFaturaId === conta.id ? 'Liberando...' : 'Validar & Liberar Sistema'}
                    </button>
                  )}

                  {(!isSysManutencao || !jaEditada || isUserAdmin) && !(!isUserAdmin && isEmAnalise) && (
                    <button
                      className="btn-editar"
                      onClick={() => handleEditarConta(conta)}
                      title="Editar Conta"
                    >
                      <FaEdit /> Editar
                    </button>
                  )}

                  {isUserAdmin && isFaturaUsuario && conta.status !== "Pago" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarcarFaturaComoPagaAdmin(conta);
                      }}
                      style={{
                        background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                        border: "1px solid #10b981",
                        color: "#ffffff",
                        padding: "6px 12px",
                        borderRadius: "6px",
                        fontWeight: "700",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                      title="Confirmar pagamento do usuário e mudar status para PAGO"
                    >
                      ✅ {isEmAnalise ? "Confirmar Pagamento" : "Marcar como Pago"}
                    </button>
                  )}

                  {isUserAdmin && isEmAnalise && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        abrirModalInvalidarFatura(conta);
                      }}
                      style={{
                        background: "linear-gradient(135deg, #dc2626 0%, #991b1b 100%)",
                        border: "1px solid #ef4444",
                        color: "#ffffff",
                        padding: "6px 12px",
                        borderRadius: "6px",
                        fontWeight: "700",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                      title="Invalidar pagamento, apagar fatura atual, gerar nova fatura corrigida e bloquear acessos"
                    >
                      🚫 Invalidar / Nova Fatura
                    </button>
                  )}

                  {isSysManutencao ? (
                    conta.status === "Pago" ? (
                      <div
                        style={{
                          background: "rgba(16, 185, 129, 0.15)",
                          border: "1px solid #10b981",
                          color: "#34d399",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          fontWeight: "700",
                          fontSize: "0.85rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        ✅ Quitado / Liberado
                      </div>
                    ) : !isUserAdmin && isEmAnalise ? (
                      <div
                        style={{
                          background: "rgba(250, 204, 21, 0.16)",
                          border: "1px solid rgba(250, 204, 21, 0.5)",
                          color: "#fde047",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          fontWeight: "700",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                        }}
                      >
                        ⏳ Em Análise (Aguardando Admin)
                      </div>
                    ) : (
                      <>
                        <button
                          className="btn-pagar-pix"
                          onClick={() => abrirModalPix(conta)}
                          title="Pagar via Pix / Banco"
                        >
                          <AiOutlineQrcode size={16} /> Pagar via Pix
                        </button>

                        <button
                          className="btn-emitir-boleto"
                          onClick={() => handleEmitirBoleto(conta)}
                          disabled={emitindoBoleto}
                          title="Emitir Boleto Bancário"
                        >
                          <FaFileAlt size={13} /> {emitindoBoleto ? "Emitindo..." : "Emitir Boleto"}
                        </button>

                        {isUserAdmin && podeExcluirConta(conta) && (
                          <button
                            type="button"
                            className="btn-excluir"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirModalExcluir(conta);
                            }}
                            title="Cancelar / Excluir Fatura"
                          >
                            <FaTrash /> Cancelar
                          </button>
                        )}
                      </>
                    )
                  ) : podeExcluirConta(conta) ? (
                    <button
                      type="button"
                      className="btn-excluir"
                      onClick={(e) => {
                        e.stopPropagation();
                        abrirModalExcluir(conta);
                      }}
                      title="Excluir Conta"
                    >
                      <FaTrash /> Excluir
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Modal Pix */}
      {modalPixOpen && (
        <ModalPortal>
          <div className="modal-overlay" onClick={() => !verificandoPagamento && setModalPixOpen(false)}>
            <div className="modal-content modal-pix-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-pix-header">
                <h2>Pagamento via Pix / Banco</h2>
                <p className="modal-pix-subtitle">{NOME_CONTA_SYS}</p>
              </div>

              {enviandoAnalisePix ? (
                <div
                  style={{
                    padding: '36px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '14px',
                    textAlign: 'center',
                  }}
                >
                  <div className="prevencao-hourglass-icon-wrapper" style={{ width: '74px', height: '74px', margin: 0 }}>
                    <div className="prevencao-hourglass-glow" />
                    <div className="prevencao-hourglass-icon" style={{ fontSize: '40px' }}>⏳</div>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#fde047' }}>
                    Pagamento realizado, e enviado para Análise.
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: '#94a3b8' }}>
                    Notificando o Administrador via WhatsApp para validação do recebimento...
                  </p>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '380px',
                      height: '8px',
                      borderRadius: '999px',
                      background: 'rgba(148, 163, 184, 0.2)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${progressoAnalisePix}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #eab308, #fde047)',
                        transition: 'width 60ms linear',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fde047' }}>
                    {progressoAnalisePix}%
                  </span>
                </div>
              ) : (
              <div className="modal-pix-body-grid">
                <div className="modal-pix-qr-col">
                  {gerandoQrPix ? (
                    <div
                      style={{
                        width: '239px',
                        height: '239px',
                        borderRadius: '12px',
                        background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.9))',
                        border: '1px solid rgba(56, 189, 248, 0.4)',
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.5)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        boxSizing: 'border-box',
                        marginBottom: '6px',
                        gap: '10px',
                      }}
                    >
                      <div className="prevencao-hourglass-icon-wrapper" style={{ width: '56px', height: '56px', margin: 0 }}>
                        <div className="prevencao-hourglass-glow" />
                        <div className="prevencao-hourglass-icon" style={{ fontSize: '30px' }}>⏳</div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: '#38bdf8',
                          textAlign: 'center',
                          lineHeight: 1.35,
                        }}
                      >
                        Gerando QrCode Banco Cora...
                      </span>
                      <div
                        style={{
                          width: '100%',
                          height: '6px',
                          borderRadius: '999px',
                          background: 'rgba(148, 163, 184, 0.2)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${progressoQrPix}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #00a3be, #38bdf8)',
                            transition: 'width 40ms linear',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>
                        {progressoQrPix}%
                      </span>
                    </div>
                  ) : (
                    <div className="qrcode-container">
                      <img src={qrCodeImg} alt="QR Code Pix" className="qrcode-img" />
                    </div>
                  )}
                  <span className="qrcode-instruction">
                    {gerandoQrPix ? "Conectando ao Banco Cora..." : "Aponte a câmera do seu banco"}
                  </span>
                </div>

                <div className="modal-pix-info-col">
                  {faturaSysSelecionada && (
                    <div className="pix-valor-badge">
                      {formatCurrencyBRL(faturaSysSelecionada.valor || 10)}
                    </div>
                  )}

                  <div className="chave-pix-container">
                    <span>Chave Pix (CNPJ):</span>
                    <div className="chave-pix-row">
                      <strong className="chave-pix-code">{getBankConfig().pixKey}</strong>
                      <button
                        type="button"
                        className="btn-copiar-pix"
                        onClick={handleCopiarChavePix}
                        title="Copiar Chave Pix"
                      >
                        📋 Copiar
                      </button>
                    </div>
                  </div>

                  <div className="pix-acoes-container">
                    <button
                      type="button"
                      className="btn-opcao-boleto"
                      onClick={() => handleEmitirBoleto(faturaSysSelecionada)}
                      disabled={emitindoBoleto}
                      title="Emitir Boleto Bancário pelo Banco Cora"
                    >
                      📄 {emitindoBoleto ? "Emitindo..." : "Preferir Boleto Bancário"}
                    </button>

                    <button
                      type="button"
                      className="btn-confirmar-banco"
                      onClick={handleConfirmarPagamentoBanco}
                      disabled={verificandoPagamento}
                    >
                      {verificandoPagamento ? "⏳ Verificando..." : "✅ Confirmar Pagamento"}
                    </button>

                    <button
                      type="button"
                      className="btn-fechar-modal"
                      onClick={() => setModalPixOpen(false)}
                      disabled={verificandoPagamento}
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal de Boleto Bancário Cora */}
      <ModalBoleto
        isOpen={modalBoletoOpen}
        onClose={() => setModalBoletoOpen(false)}
        boleto={boletoGerado}
        onConfirmarPagamento={handleConfirmarPagamentoBanco}
        processando={verificandoPagamento}
      />

      {/* Modal de Relatório Financeiro */}
      {modalRelatorioOpen && (
        <ModalPortal>
          <div className="modal-overlay modal-relatorio-overlay" onClick={() => setModalRelatorioOpen(false)}>
            <div
              className="modal-box modal-relatorio-box relatorio-print-area"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relatorio-header">
                <div>
                  <h2>Relatório de Gestão Financeira</h2>
                  <p>
                    Usuário: <strong>{usuarioLogado}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-imprimir no-print"
                  onClick={handleImprimirRelatorio}
                >
                  <FaPrint /> Imprimir
                </button>
              </div>

              <div className="relatorio-tabela-container">
                <table className="relatorio-tabela">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Tipo</th>
                      <th>Origem/Descrição</th>
                      <th>Vencimento</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Valor Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contas.map((c) => (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 700, color: '#ff5252' }}>#{c.id}</td>
                        <td>{c.tipo}</td>
                        <td style={{ fontWeight: 600 }}>{c.descricao}</td>
                        <td>{formatDateBR(c.vencimento)}</td>
                        <td>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            backgroundColor: c.status === 'Pago' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: c.status === 'Pago' ? '#4ade80' : '#fbbf24',
                            border: `1px solid ${c.status === 'Pago' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
                          }}>
                            {c.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: c.tipo === 'Pagar' ? '#ef4444' : '#22c55e' }}>
                          {formatCurrencyBRL(c.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="relatorio-resumo">
                <h3>Resumo de Cálculos</h3>
                <div className="relatorio-resumo-grid">
                  <div className="kpi-box kpi-pagar">
                    <small>Total A Pagar:</small>
                    <p className="txt-pagar">{formatCurrencyBRL(resumoFinanceiro.totalPagar)}</p>
                  </div>
                  <div className="kpi-box kpi-receber">
                    <small>Total A Receber:</small>
                    <p className="txt-receber">{formatCurrencyBRL(resumoFinanceiro.totalReceber)}</p>
                  </div>
                  <div className="kpi-box kpi-baixas">
                    <small>Total de Baixas (Recebido):</small>
                    <p className="txt-baixas">{formatCurrencyBRL(resumoFinanceiro.totalBaixas)}</p>
                  </div>
                  <div className="kpi-box kpi-saldo">
                    <small>Saldo Previsto:</small>
                    <p className={resumoFinanceiro.saldoPreviso >= 0 ? "txt-receber" : "txt-pagar"}>
                      {formatCurrencyBRL(resumoFinanceiro.saldoPreviso)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relatorio-footer">
                Copyright © 2026 <b>JSA Soluções Tecnológicas</b>. All rights reserved.
              </div>

              <div className="relatorio-acoes-bottom no-print">
                <button
                  className="cancela"
                  type="button"
                  onClick={() => setModalRelatorioOpen(false)}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal Conta */}

      <ModalConta
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setContaParaEditar(null);
        }}
        onSave={handleSaveConta}
        contaParaEditar={contaParaEditar}
        conta={contaParaEditar}
        contasParaBaixa={contas}
      />

      <ModalFiltroCobranca
        isOpen={modalFiltroOpen}
        onClose={() => setModalFiltroOpen(false)}
      />

      {/* Modal de Confirmação de Pagamento Parcial / Total */}
      <ModalConfirmarPagamento
        isOpen={modalPagamentoOpen}
        onClose={() => {
          setModalPagamentoOpen(false);
          setContaParaPagamento(null);
        }}
        contas={contas}
        contaSelecionadaInicial={contaParaPagamento}
        onAplicarPagamento={handleAplicarPagamento}
      />

      {/* Modal de Confirmação de Exclusão de Conta */}
      <ModalExcluirConta
        isOpen={modalExcluirOpen}
        onClose={() => {
          setModalExcluirOpen(false);
          setContaParaExcluir(null);
        }}
        onConfirm={handleConfirmarExclusaoConta}
        conta={contaParaExcluir}
      />

      {/* Modal de Histórico de Transações e Baixas da Conta */}
      <ModalHistoricoTransacoesConta
        isOpen={modalHistoricoOpen}
        onClose={() => {
          setModalHistoricoOpen(false);
          setContaParaHistorico(null);
        }}
        conta={contaParaHistorico}
        onAbrirBaixa={(c) => {
          setContaParaPagamento(c);
          setModalPagamentoOpen(true);
        }}
      />

      {/* Modal de Visualização do Comprovante de Pagamento */}
      <ModalVisualizadorDocumento
        isOpen={Boolean(comprovanteVisualizar)}
        onClose={() => setComprovanteVisualizar(null)}
        titulo="Comprovante de Pagamento do Salão"
        subtitulo={comprovanteVisualizar?.descricao || "Análise do Administrador"}
        dataUrl={comprovanteVisualizar?.url || ""}
        nomeArquivo={comprovanteVisualizar?.nome || "comprovante_pagamento.png"}
      />
      {/* Modal Invalidar Pagamento & Gerar Nova Fatura Corrigida (Exclusivo ADMIN) */}
      {isUserAdmin && contaParaInvalidar && (
        <ModalPortal>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.82)',
              backdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10070,
              padding: '16px',
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !processandoInvalidacao) setContaParaInvalidar(null);
            }}
          >
            <form
              onSubmit={handleConfirmarInvalidacaoENovaFatura}
              style={{
                width: '100%',
                maxWidth: '480px',
                background: '#0f172a',
                border: '1.5px solid rgba(239, 68, 68, 0.55)',
                borderRadius: '14px',
                padding: '22px',
                color: '#e2e8f0',
                boxShadow: '0 25px 60px rgba(0,0,0,0.7)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#fca5a5' }}>
                  🚫 Invalidar Pagamento &amp; Gerar Nova Fatura
                </h3>
                <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
                  A fatura atual <strong>#{contaParaInvalidar.codigo || contaParaInvalidar.id}</strong> será apagada e substituída por uma nova fatura com o valor corrigido.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px', fontWeight: 600 }}>
                    Novo Valor Corrigido (R$) *
                  </label>
                  <input
                    type="text"
                    value={novoValorInvalidar}
                    onChange={(e) => setNovoValorInvalidar(e.target.value)}
                    placeholder="Ex: 15,00"
                    required
                    style={{
                      width: '100%',
                      padding: '9px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(239, 68, 68, 0.45)',
                      background: '#020617',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '14px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px', fontWeight: 600 }}>
                    Nova Data de Vencimento *
                  </label>
                  <input
                    type="date"
                    value={novaDataInvalidar}
                    onChange={(e) => setNovaDataInvalidar(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '9px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.3)',
                      background: '#020617',
                      color: '#fff',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: '#fecaca', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={bloquearAoInvalidar}
                  onChange={(e) => setBloquearAoInvalidar(e.target.checked)}
                />
                🔒 Bloquear telas do usuário (deixar apenas Contas com a nova fatura e Chamados sem abrir chamado)
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  disabled={processandoInvalidacao}
                  onClick={() => setContaParaInvalidar(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    background: 'transparent',
                    color: '#cbd5e1',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processandoInvalidacao}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #dc2626, #991b1b)',
                    color: '#fff',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  {processandoInvalidacao ? 'Processando...' : '🚫 Invalidar & Gerar Nova'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {/* Modal Container PAGOS (Todas as faturas e contas quitadas) */}
      {modalPagosOpen && (
        <ModalPortal>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.82)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10065,
              padding: '16px',
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalPagosOpen(false);
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '880px',
                maxHeight: '90vh',
                background: 'linear-gradient(180deg, #0f172a 0%, #0b1120 100%)',
                border: '1.5px solid rgba(16, 185, 129, 0.45)',
                borderRadius: '16px',
                boxShadow: '0 25px 70px rgba(0,0,0,0.7)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                color: '#e2e8f0',
              }}
            >
              <div
                style={{
                  padding: '16px 22px',
                  borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  background: 'rgba(6, 78, 59, 0.25)',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#34d399' }}>
                    ✅ Contas &amp; Faturas Pagas
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#94a3b8' }}>
                    Histórico de todas as faturas e contas já quitadas. As pendentes permanecem visíveis na tela principal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalPagosOpen(false)}
                  style={{
                    background: 'rgba(148, 163, 184, 0.12)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    color: '#e2e8f0',
                    borderRadius: '8px',
                    width: '34px',
                    height: '34px',
                    cursor: 'pointer',
                    fontSize: '16px',
                    fontWeight: 700,
                  }}
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  padding: '12px 22px',
                  borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'rgba(15, 23, 42, 0.7)',
                }}
              >
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {mesReferencia > 0 && (
                    <button
                      type="button"
                      onClick={() => setAbaModalPagos("mes")}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: abaModalPagos === "mes" ? '1px solid #34d399' : '1px solid rgba(148, 163, 184, 0.25)',
                        background: abaModalPagos === "mes" ? 'rgba(16, 185, 129, 0.2)' : 'rgba(15, 23, 42, 0.7)',
                        color: abaModalPagos === "mes" ? '#34d399' : '#94a3b8',
                      }}
                    >
                      📅 {nomeMesReferenciaAtual} ({contasPagasDoMes.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAbaModalPagos("todos")}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: abaModalPagos === "todos" || !mesReferencia ? '1px solid #34d399' : '1px solid rgba(148, 163, 184, 0.25)',
                      background: abaModalPagos === "todos" || !mesReferencia ? 'rgba(16, 185, 129, 0.2)' : 'rgba(15, 23, 42, 0.7)',
                      color: abaModalPagos === "todos" || !mesReferencia ? '#34d399' : '#94a3b8',
                    }}
                  >
                    📋 Todas as Pagas ({todasContasPagas.length})
                  </button>
                </div>

                <input
                  type="text"
                  value={buscaModalPagos}
                  onChange={(e) => setBuscaModalPagos(e.target.value)}
                  placeholder="🔍 Buscar nas contas pagas..."
                  style={{
                    padding: '7px 12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.28)',
                    background: '#020617',
                    color: '#f8fafc',
                    fontSize: '13px',
                    minWidth: '230px',
                  }}
                />
              </div>

              <div style={{ padding: '16px 22px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {contasPagasNoModal.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '38px 16px',
                      borderRadius: '12px',
                      background: 'rgba(30, 41, 59, 0.35)',
                      border: '1px dashed rgba(148, 163, 184, 0.25)',
                      color: '#94a3b8',
                    }}
                  >
                    <div style={{ fontSize: '28px', marginBottom: '6px' }}>✅</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#cbd5e1' }}>
                      Nenhuma conta ou fatura paga encontrada neste filtro.
                    </div>
                  </div>
                ) : (
                  contasPagasNoModal.map((c) => {
                    const nomeU = isUserAdmin ? obterNomeUsuarioFatura(c) : "";
                    const valTotal = Number(c.valorOriginal ?? c.valor) || 0;
                    return (
                      <div
                        key={c.id}
                        style={{
                          padding: '13px 16px',
                          borderRadius: '12px',
                          background: 'rgba(30, 41, 59, 0.5)',
                          border: '1px solid rgba(16, 185, 129, 0.28)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: '240px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                            <span className={`badge-tipo ${c.tipo?.toLowerCase()}`}>
                              {c.tipo === "Receber" ? "A Receber" : "A Pagar"}
                            </span>
                            <span style={{ fontFamily: 'monospace', fontSize: '11.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '5px', background: 'rgba(52, 211, 153, 0.14)', color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.3)' }}>
                              #{c.codigo || c.id}
                            </span>
                            <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.4)' }}>
                              ✅ PAGO
                            </span>
                            {nomeU && (
                              <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.14)', color: '#7dd3fc', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                                👤 {nomeU}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginTop: '6px' }}>
                            {c.descricao}
                          </div>
                          {c.observacao && (
                            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                              {c.observacao}
                            </div>
                          )}
                          <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                            <span>Vencimento: <strong style={{ color: '#cbd5e1' }}>{formatDateBR(c.vencimento)}</strong></span>
                            {c.dataPagamento && (
                              <span>Pago em: <strong style={{ color: '#34d399' }}>{formatDateBR(c.dataPagamento)}</strong></span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                          <div style={{ fontSize: '16px', fontWeight: 800, color: '#34d399' }}>
                            {formatCurrencyBRL(valTotal)}
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => handleVisualizarTransacoes(c)}
                              style={{
                                padding: '5px 10px',
                                borderRadius: '7px',
                                border: '1px solid rgba(56, 189, 248, 0.4)',
                                background: 'rgba(56, 189, 248, 0.14)',
                                color: '#7dd3fc',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: 700,
                              }}
                            >
                              <FaHistory /> Transações
                            </button>
                            {podeExcluirConta(c) && (
                              <button
                                type="button"
                                onClick={() => abrirModalExcluir(c)}
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: '7px',
                                  border: '1px solid rgba(239, 68, 68, 0.4)',
                                  background: 'rgba(239, 68, 68, 0.14)',
                                  color: '#fca5a5',
                                  cursor: 'pointer',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                }}
                              >
                                <FaTrash /> Excluir
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div
                style={{
                  padding: '12px 22px',
                  borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'rgba(15, 23, 42, 0.95)',
                }}
              >
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Exibindo <strong>{contasPagasNoModal.length}</strong> conta(s) paga(s)
                </span>
                <button
                  type="button"
                  onClick={() => setModalPagosOpen(false)}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    background: 'rgba(30, 41, 59, 0.85)',
                    color: '#e2e8f0',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                    fontWeight: 600,
                  }}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal Central de Faturas de Todos os Usuários (Exclusivo ADMIN) */}
      {isUserAdmin && (
        <ModalTodasFaturasAdmin
          isOpen={modalTodasFaturasOpen}
          onClose={() => setModalTodasFaturasOpen(false)}
          onAtualizado={() => fetchContas()}
        />
      )}
    </div>
  );
};

export default ContasPage;