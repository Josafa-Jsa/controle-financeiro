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
import { aprovarFaturaSalao, verificarEGerarFaturasMensaisSaloes } from '../../services/salaoBelezaService';
import qrCodeImg from '../../assets/QrCode.png';

import {
  listarContas,
  sincronizarContasDoServidor,
  salvarConta,
  atualizarConta,
  excluirConta,
  registrarBaixaParcialPorId,
  aplicarPagamentoConta,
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
import { getCurrentUser, isAdmin } from '../../auth/auth';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';

import './contas.css';
import '../../components/Visual Geral do Sistema/styles.css';
import '../../components/Visual Geral do Sistema/modal.css';

const NOME_CONTA_SYS = "SYS_Liberação e Manutenção";
const VALOR_PADRAO_SYS = 10.00;
const POLL_INTERVAL_MS = 4000;
const POLL_MAX_ATTEMPTS = 45;

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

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

  const [faturaSysSelecionada, setFaturaSysSelecionada] = useState(null);
  const [verificandoPagamento, setVerificandoPagamento] = useState(false);

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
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


      // Oculta/pausa faturas de SYS_Liberação e Manutenção enquanto a cobrança estiver pausada:
      lista = lista.filter((c) => c.descricao !== NOME_CONTA_SYS);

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
      await fetchContas();
      toast.success("Conta excluída com sucesso!");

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

  const contasFiltradas = useMemo(() => {
    const curUser = getCurrentUser() || {};
    const userFilial = String(curUser.filial || localStorage.getItem("usuario_filial") || "").trim();
    const isAdminUser = isUserAdmin || curUser.role === 'ADMIN' || curUser.role === 'admin';
    const isFilialParticular = userFilial === "Filial Particular";

    return contas.filter((c) => {
      // Bloqueia exibição da cobrança SYS para usuários das filiais 1 a 7
      if (!isAdminUser && !isFilialParticular && c.descricao === NOME_CONTA_SYS) {
        return false;
      }
      if (appliedTipo !== "Todos" && c.tipo !== appliedTipo) return false;
      if (appliedStatus !== "Todos" && c.status !== appliedStatus) return false;

      // Filtro de filial (travado para não-admin)
      if (!isAdminUser) {
        const cFilial = String(c.filial || "").toLowerCase().trim();
        const uFilial = filialUsuario.toLowerCase().trim();
        if (cFilial && uFilial && cFilial !== uFilial) return false;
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
  }, [contas, appliedTipo, appliedStatus, appliedBusca, appliedFilial, appliedDataInicio, appliedDataFim, isUserAdmin, filialUsuario]);

  const resumoFinanceiro = useMemo(() => {
    let totalPagar = 0;
    let totalReceber = 0;
    let totalBaixas = 0;

    const curUser = getCurrentUser() || {};
    const userFilial = String(curUser.filial || localStorage.getItem("usuario_filial") || "").trim();
    const isAdminUser = isUserAdmin || curUser.role === 'ADMIN' || curUser.role === 'admin';
    const isFilialParticular = userFilial === "Filial Particular";

    contas.forEach((c) => {
      if (!isAdminUser && !isFilialParticular && c.descricao === NOME_CONTA_SYS) {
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
    setFaturaSysSelecionada(conta);
    setModalPixOpen(true);
  };

  const handleCopiarChavePix = () => {
    const bankCfg = getBankConfig();
    const chave = bankCfg.pixKey || "jsa.tech.jsa@gmail.com";
    navigator.clipboard.writeText(chave);
    toast.success("Chave Pix copiada com sucesso!");
  };

  const handleConfirmarPagamentoBanco = async () => {
    if (!faturaSysSelecionada) return;

    try {
      setVerificandoPagamento(true);
      toast.info("Consultando API do banco para validação do pagamento...");

      const resStatus = await consultarStatusPagamentoBanco({
        fatura: faturaSysSelecionada,
        transacaoId: faturaSysSelecionada.transacaoId,
      });

      if (resStatus.pago) {
        const userObj = getCurrentUser() || {
          name: usuarioLogado,
          email: localStorage.getItem("usuario_email") || "",
        };

        await processarConfirmacaoPagamentoFaturaSys({
          fatura: faturaSysSelecionada,
          usuario: userObj,
          txId: resStatus.transacaoId,
        });

        fetchContas();
        setModalPixOpen(false);
        setModalBoletoOpen(false);
        setFaturaSysSelecionada(null);
      } else {
        toast.warn("Pagamento ainda pendente no banco. Aguarde a compensação.");
      }
    } catch (e) {
      console.error("Erro ao confirmar pagamento com o banco:", e);
      toast.error("Erro ao processar confirmação bancária.");
    } finally {
      setVerificandoPagamento(false);
    }
  };

  const handleEmitirBoleto = async (contaAlvo) => {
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
        </div>
      </header>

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

            const isSysManutencao = conta.descricao === NOME_CONTA_SYS && conta.tipo === "Pagar";
            const temComprovanteParaValidar = conta.tipo === "Receber" && (conta.comprovanteUrl || conta.aguardandoValidacao || conta.status === "Aguardando Validação") && conta.status !== "Pago";
            const jaEditada = conta.editada === true;

            return (
              <div
                key={conta.id}
                className={`conta-card card-slide-in ${conta.tipo?.toLowerCase()} ${conta.status?.toLowerCase()} ${temComprovanteParaValidar ? 'alerta-validacao-comprovante' : ''}`}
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
                    <span className={`badge-status ${conta.status?.toLowerCase()}`}>
                      {conta.status}
                    </span>
                  )}
                </div>

                <div className="conta-card-body">
                  <h3>{conta.descricao}</h3>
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
                  {!isSysManutencao && conta.status !== "Pago" && (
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

                  {(!isSysManutencao || !jaEditada) && (
                    <button
                      className="btn-editar"
                      onClick={() => handleEditarConta(conta)}
                      title="Editar Conta"
                    >
                      <FaEdit /> Editar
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
                    ) : (
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          className="btn-pagar-pix"
                          onClick={() => abrirModalPix(conta)}
                          title="Pagar via Pix / Banco"
                        >
                          <AiOutlineQrcode size={18} /> Pagar via Pix
                        </button>

                        <button
                          className="btn-emitir-boleto"
                          onClick={() => handleEmitirBoleto(conta)}
                          disabled={emitindoBoleto}
                          title="Emitir Boleto Bancário"
                        >
                          <FaFileAlt size={14} /> {emitindoBoleto ? "Emitindo..." : "Emitir Boleto"}
                        </button>
                      </div>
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
                {faturaSysSelecionada && (
                  <div className="pix-valor-badge">
                    {formatCurrencyBRL(faturaSysSelecionada.valor || 10)}
                  </div>
                )}
              </div>

              <div className="modal-pix-body-grid">
                <div className="modal-pix-qr-col">
                  <div className="qrcode-container">
                    <img src={qrCodeImg} alt="QR Code Pix" className="qrcode-img" />
                  </div>
                  <span className="qrcode-instruction">Aponte a câmera do seu banco</span>
                </div>

                <div className="modal-pix-info-col">
                  <div className="chave-pix-container">
                    <span>Chave Pix (E-mail):</span>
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
    </div>
  );
};

export default ContasPage;