// src/pages/FluxoCaixa/FluxoPage.jsx
import React, { useEffect, useMemo, useState, useRef } from 'react';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import { getCurrentUser, isAdmin } from '../../auth/auth';
import { listarContas } from '../../services/contasService';
import { listarNotas } from '../../services/notasService';
import { listarVendas } from '../../services/vendasService';
import { toast } from 'react-toastify';
import { api } from '../../api/client';
import {
  FaChartLine,
  FaArrowUp,
  FaArrowDown,
  FaCalendarDay,
  FaFileInvoiceDollar,
  FaSearch,
  FaThLarge,
  FaList,
  FaSync,
  FaTimes,
  FaUser,
  FaTag,
  FaBuilding,
  FaInfoCircle,
  FaPaperPlane,
  FaCalendarAlt,
  FaCheckCircle,
  FaClock
} from 'react-icons/fa';
import '../../components/Visual Geral do Sistema/styles.css';
import '../../components/Visual Geral do Sistema/modal.css';
import './fluxo.css';
import ModalPrestacaoContas from './ModalPrestacaoContas';

const LAST_SENT_KEY = 'fluxo_daily_telegram_last_sent';

export default function FluxoPage() {
  const [contas, setContas] = useState([]);
  const [notas, setNotas] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const [entradasPagas, setEntradasPagas] = useState(0);
  const [saidasPagas, setSaidasPagas] = useState(0);
  const [saldoRealizado, setSaldoRealizado] = useState(0);

  const [totalReceberPend, setTotalReceberPend] = useState(0);
  const [totalPagarPend, setTotalPagarPend] = useState(0);
  const [totalContasAll, setTotalContasAll] = useState(0);
  const [totalNotas, setTotalNotas] = useState(0);

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
  const filialUsuario = String(curUser.filial || localStorage.getItem('usuario_filial') || 'Filial 1').trim();

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  // Estados DRAFT (alterados no formulário)
  const [termoBuscaInput, setTermoBuscaInput] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos'); // 'Todos' | 'Receber' | 'Pagar'
  const [filtroStatus, setFiltroStatus] = useState('Todos'); // 'Todos' | 'Pago' | 'Pendente'
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [filtroMes, setFiltroMes] = useState('');
  const [filtroDia, setFiltroDia] = useState('');

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou Enter)
  const [appliedBusca, setAppliedBusca] = useState('');
  const [appliedTipo, setAppliedTipo] = useState('Todos');
  const [appliedStatus, setAppliedStatus] = useState('Todos');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');
  const [appliedMes, setAppliedMes] = useState('');

  // Animação da ampulheta de 0% a 100%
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
    setAppliedMes(filtroMes);
    dispararAnimacaoAmpulheta();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExecutarPesquisa();
    }
  };

  const handleSearchClear = () => {
    setTermoBuscaInput('');
    if (appliedBusca) {
      setAppliedBusca('');
      dispararAnimacaoAmpulheta();
    }
  };

  const handleDefinirPeriodo = (tipo) => {
    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const formatYMD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hojeStr = formatYMD(hoje);

    if (tipo === 'hoje') {
      setFiltroDataInicio(hojeStr);
      setFiltroDataFim(hojeStr);
    } else if (tipo === '7dias') {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      setFiltroDataInicio(formatYMD(d7));
      setFiltroDataFim(hojeStr);
    } else if (tipo === '30dias') {
      const d30 = new Date();
      d30.setDate(d30.getDate() - 30);
      setFiltroDataInicio(formatYMD(d30));
      setFiltroDataFim(hojeStr);
    } else if (tipo === 'mes') {
      const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      setFiltroDataInicio(formatYMD(primeiroDiaMes));
      setFiltroDataFim(hojeStr);
    } else if (tipo === 'limpar') {
      setFiltroDataInicio('');
      setFiltroDataFim('');
    }
  };

  const handleLimparTodosFiltros = () => {
    const fPadrao = isUserAdmin ? '' : filialUsuario;
    setTermoBuscaInput('');
    setFiltroTipo('Todos');
    setFiltroStatus('Todos');
    setFiltroFilial(fPadrao);
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setFiltroMes('');
    setFiltroDia('');

    setAppliedBusca('');
    setAppliedTipo('Todos');
    setAppliedStatus('Todos');
    setAppliedFilial(fPadrao);
    setAppliedDataInicio('');
    setAppliedDataFim('');
    setAppliedMes('');

    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedBusca ||
    appliedTipo !== 'Todos' ||
    appliedStatus !== 'Todos' ||
    (isUserAdmin ? Boolean(appliedFilial) : false) ||
    appliedDataInicio ||
    appliedDataFim ||
    appliedMes
  );

  const [modoVisualizacao, setModoVisualizacao] = useState('cards'); // 'cards' | 'tabela'

  // Modais
  const [modalAberto, setModalAberto] = useState(false);
  const [relatorioDia, setRelatorioDia] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const [modalDetalhesAberto, setModalDetalhesAberto] = useState(false);
  const [detalhesItem, setDetalhesItem] = useState(null);

  const [modalPrestacaoAberto, setModalPrestacaoAberto] = useState(false);

  const carregarDados = async () => {
    setIsLoading(true);
    let loadedContas = [];
    let loadedNotas = [];

    try {
      const respContas = await api.get('/contas');
      if (Array.isArray(respContas.data)) {
        loadedContas = respContas.data;
      }
    } catch {
      loadedContas = listarContas() || [];
    }

    try {
      const respNotas = await api.get('/notas');
      if (Array.isArray(respNotas.data)) {
        loadedNotas = respNotas.data;
      }
    } catch {
      loadedNotas = listarNotas() || [];
    }

    if (!loadedContas.length) {
      loadedContas = listarContas() || [];
    }
    if (!loadedNotas.length) {
      loadedNotas = listarNotas() || [];
    }

    // Puxa as vendas realizadas e finalizadas do PDV (exclui estritamente orçamentos)
    try {
      const todasVendas = listarVendas() || [];
      const vendasFinalizadas = todasVendas.filter(
        (v) => (v.tipo === 'VENDA' || String(v.numero || '').startsWith('VImp-')) && v.tipo !== 'ORCAMENTO'
      );

      vendasFinalizadas.forEach((v) => {
        const cod = v.numero;
        const idVenda = v.id;
        const jaExiste = loadedContas.some(
          (c) =>
            (c.codigo && cod && String(c.codigo).toLowerCase() === String(cod).toLowerCase()) ||
            (c.referenciaId && idVenda && String(c.referenciaId) === String(idVenda)) ||
            c.id === `venda_${cod}` ||
            c.id === `venda_${idVenda}`
        );

        if (!jaExiste) {
          const dataVenc = v.data || (v.dataEmissao ? String(v.dataEmissao).slice(0, 10) : new Date().toISOString().slice(0, 10));
          loadedContas.unshift({
            id: `venda_${idVenda || cod}`,
            codigo: cod,
            tipo: 'Receber',
            status: 'Pago',
            descricao: `Venda PDV ${cod} - ${v.itens?.length || 1} item(ns)`,
            cliente: v.clienteNome || v.cliente?.nome || 'Consumidor Final',
            vencimento: dataVenc,
            data: v.data || dataVenc,
            dataPagamento: v.data || dataVenc,
            valor: Number(v.total) || 0,
            categoria: 'Vendas (PDV)',
            origem: 'PDV',
            formaPagamento: v.formaPagamento || 'PIX',
            usuario: v.usuario || 'Operador PDV',
            observacao: `Venda finalizada no PDV. Pagamento via ${v.formaPagamento || 'PIX'}.`,
            referenciaTipo: 'venda_pdv',
            referenciaId: String(idVenda || cod),
            itens: v.itens || [],
          });
        }
      });
    } catch (errVendas) {
      console.warn('Aviso ao carregar vendas no fluxo de caixa:', errVendas);
    }

    // Deduplica e filtra contas: garante que nenhum orçamento/previsão apareça no fluxo
    const contasDeduplicadas = [];
    const idsVistos = new Set();
    for (const c of loadedContas) {
      // Exclui estritamente orçamentos (VOc- ou tipo/categoria Orçamento)
      const codStr = String(c.codigo || '').toLowerCase();
      const descStr = String(c.descricao || '').toLowerCase();
      const isOrcamento =
        codStr.startsWith('voc-') ||
        c.tipoVenda === 'ORCAMENTO' ||
        c.tipo === 'ORCAMENTO' ||
        descStr.startsWith('orçamento pdv');

      if (isOrcamento) {
        continue;
      }

      const key = c.id != null ? String(c.id) : (c.codigo ? String(c.codigo) : null);
      if (key) {
        if (!idsVistos.has(key)) {
          idsVistos.add(key);
          contasDeduplicadas.push(c);
        }
      } else {
        contasDeduplicadas.push(c);
      }
    }

    setContas(contasDeduplicadas);
    setNotas(loadedNotas);
    setIsLoading(false);
  };

  useEffect(() => {
    carregarDados();

    const handleAtualizacoes = () => {
      carregarDados();
    };

    window.addEventListener('vendas_atualizadas', handleAtualizacoes);
    window.addEventListener('storage', handleAtualizacoes);
    window.addEventListener('contas_atualizadas', handleAtualizacoes);

    return () => {
      window.removeEventListener('vendas_atualizadas', handleAtualizacoes);
      window.removeEventListener('storage', handleAtualizacoes);
      window.removeEventListener('contas_atualizadas', handleAtualizacoes);
    };
  }, []);

  useEffect(() => {
    calcularFluxo();
  }, [filtroMes, contas, notas]);

  useEffect(() => {
    if (filtroDia) gerarRelatorioDia(filtroDia);
  }, [filtroDia]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        if (modalAberto) setModalAberto(false);
        if (modalDetalhesAberto) setModalDetalhesAberto(false);
        if (modalPrestacaoAberto) setModalPrestacaoAberto(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [modalAberto, modalDetalhesAberto, modalPrestacaoAberto]);

  // ===== Helpers
  const formatarMoeda = (v) =>
    Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const formatarDataBR = (iso) => {
    if (!iso) return '-';
    try {
      const parts = String(iso).split('T')[0].split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return new Date(iso).toLocaleDateString('pt-BR');
    } catch {
      return '-';
    }
  };

  const yyyyMmDdLocal = (d) => {
    const dt = d instanceof Date ? d : new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const sameMonthOfCurrentYear = (iso, month) => {
    if (!month) return true;
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return (
      d.getMonth() + 1 === parseInt(month, 10) &&
      d.getFullYear() === now.getFullYear()
    );
  };

  // ===== Cálculos principais
  const calcularFluxo = () => {
    try {
      const contasFiltradas = contas.filter((c) =>
        sameMonthOfCurrentYear(c.vencimento, filtroMes)
      );
      const sum = (arr, prop = 'valor') =>
        arr.reduce((acc, c) => acc + Number(c[prop] || 0), 0);

      // Recebidos
      const recebidosPagos = sum(
        contasFiltradas.filter((c) => c.tipo === 'Receber' && c.status === 'Pago')
      );
      const baixasReceberPend = contasFiltradas
        .filter(
          (c) =>
            c.tipo === 'Receber' &&
            c.status !== 'Pago' &&
            Array.isArray(c.baixas) &&
            c.baixas.length
        )
        .flatMap((c) => c.baixas)
        .reduce((acc, b) => acc + Number(b.valor || 0), 0);
      const recPagas = recebidosPagos + baixasReceberPend;

      // Saídas pagas
      const pagPagas = sum(
        contasFiltradas.filter((c) => c.tipo === 'Pagar' && c.status === 'Pago')
      );

      // Pendências
      const recPend = sum(
        contasFiltradas.filter((c) => c.tipo === 'Receber' && c.status !== 'Pago')
      );
      const pagPend = sum(
        contasFiltradas.filter((c) => c.tipo === 'Pagar' && c.status !== 'Pago')
      );

      // Todas
      const totalAll = sum(contasFiltradas);

      // Notas (não canceladas)
      const notasFiltradas = (notas || [])
        .filter((n) => n.status !== 'Cancelada')
        .filter((n) => sameMonthOfCurrentYear(n.dataEmissao, filtroMes));
      const sumNotas = notasFiltradas.reduce(
        (acc, n) => acc + Number(n.valor || 0),
        0
      );

      setEntradasPagas(recPagas);
      setSaidasPagas(pagPagas);
      setSaldoRealizado(recPagas - pagPagas);

      setTotalReceberPend(recPend);
      setTotalPagarPend(pagPend);
      setTotalContasAll(totalAll);
      setTotalNotas(sumNotas);
    } catch (e) {
      console.error('Erro ao calcular fluxo:', e);
    }
  };

  const formatarLinha = (c) =>
    `${c.tipo}: ${c.descricao || '-'} | Valor: ${formatarMoeda(c.valor)} | Venc.: ${formatarDataBR(c.vencimento)} | Status: ${c.status || '-'}`;

  // === Monta relatório de um dia
  const montarRelatorioDia = (yyyyMMdd) => {
    const alvo = new Date(yyyyMMdd + 'T00:00:00');
    if (Number.isNaN(alvo.getTime())) return null;

    const itens = contas.filter((c) => {
      const d = new Date(c.vencimento);
      return (
        d.getFullYear() === alvo.getFullYear() &&
        d.getMonth() === alvo.getMonth() &&
        d.getDate() === alvo.getDate()
      );
    });

    const entradas = itens
      .filter((c) => c.tipo === 'Receber')
      .reduce((a, c) => a + Number(c.valor || 0), 0);
    const saidas = itens
      .filter((c) => c.tipo === 'Pagar')
      .reduce((a, c) => a + Number(c.valor || 0), 0);

    const notasDoDia = notas
      .filter((n) => n.status !== 'Cancelada')
      .filter((n) => yyyyMmDdLocal(n.dataEmissao) === yyyyMMdd);
    const totalNotasDia = notasDoDia.reduce(
      (acc, n) => acc + Number(n.valor || 0),
      0
    );

    return {
      dataISO: yyyyMMdd,
      dataBR: formatarDataBR(yyyyMMdd),
      entradas,
      saidas,
      saldo: entradas - saidas,
      itens,
      totalNotasDia,
    };
  };

  const gerarRelatorioDia = (yyyyMMdd) => {
    try {
      const dado = montarRelatorioDia(yyyyMMdd);
      if (!dado) return toast.warn('Data selecionada inválida.');
      setRelatorioDia(dado);
      setModalAberto(true);
    } catch (e) {
      console.error('Erro ao gerar relatório do dia:', e);
      toast.error('Falha ao gerar relatório do dia.');
    }
  };

  // ========= Envio Telegram (modal)
  const enviarRelatorioTelegram = async () => {
    if (!relatorioDia) return;
    try {
      setEnviando(true);
      await enviarRelatorioParaTelegram(relatorioDia);
      toast.success('Relatório enviado ao Telegram com sucesso!');
    } catch (e) {
      console.error('Falha ao enviar Telegram:', e);
      toast.error('Não foi possível enviar ao Telegram.');
    } finally {
      setEnviando(false);
    }
  };

  // ========= Funções do Telegram
  const enviarRelatorioParaTelegram = async (rel) => {
    const token = import.meta.env.VITE_TELEGRAM_BOT_TOKEN;
    const chatId = import.meta.env.VITE_TELEGRAM_CHAT_ID;
    if (!token || !chatId) {
      toast.warn('Configure as chaves do Telegram no arquivo de ambiente (.env).');
      return;
    }

    const header = `📅 <b>Relatório Diário de Fluxo — ${rel.dataBR}</b>\n`;
    const body = rel.itens.length
      ? rel.itens.map(formatarLinha).join('\n')
      : '— Sem movimentações neste dia —';
    const footer =
      `\n\n🟢 Entradas: <b>${formatarMoeda(rel.entradas)}</b>` +
      `\n🔴 Saídas: <b>${formatarMoeda(rel.saidas)}</b>` +
      `\n🔵 Saldo Líquido: <b>${formatarMoeda(rel.saldo)}</b>` +
      `\n📑 Notas emitidas: <b>${formatarMoeda(rel.totalNotasDia)}</b>`;

    const texto = header + body + footer;

    const bodyForm = new URLSearchParams({
      chat_id: String(chatId),
      text: texto,
      parse_mode: 'HTML',
      disable_web_page_preview: 'true',
    }).toString();

    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: bodyForm,
    });
    const data = await r.json();
    if (!data.ok) throw new Error(JSON.stringify(data));
  };

  // ========= Agendador diário às 17:00
  useEffect(() => {
    const checkAndSend = async () => {
      try {
        const now = new Date();
        const horas = now.getHours();
        const ymd = yyyyMmDdLocal(now);
        const lastSent = localStorage.getItem(LAST_SENT_KEY);

        if (horas >= 17 && lastSent !== ymd) {
          const rel = montarRelatorioDia(ymd);
          if (rel) {
            try {
              await enviarRelatorioParaTelegram(rel);
              localStorage.setItem(LAST_SENT_KEY, ymd);
            } catch (err) {
              console.error('[Fluxo] Falha ao enviar relatório diário:', err);
            }
          }
        }
      } catch (e) {
        console.error('[Fluxo] Agendador diário erro:', e);
      }
    };

    checkAndSend();
    const id = setInterval(checkAndSend, 60 * 1000);
    return () => clearInterval(id);
  }, [contas, notas]);

  const listaFiliais = useMemo(() => {
    const padrao = ["Filial 1", "Filial 2", "Filial 3", "Filial 4", "Filial 5", "Filial 6", "Filial 7", "Filial Particular"];
    const setFil = new Set(padrao);
    contas.forEach((c) => {
      if (c.filial && String(c.filial).trim()) setFil.add(String(c.filial).trim());
    });
    return Array.from(setFil);
  }, [contas]);

  // Lista Filtrada para Exibição
  const contasExibicao = useMemo(() => {
    return contas.filter((c) => {
      // Filtro de Mês
      const bateMes = sameMonthOfCurrentYear(c.vencimento, appliedMes);

      // Filtro de Texto
      const busca = appliedBusca.toLowerCase().trim();
      const desc = (c.descricao || '').toLowerCase();
      const cat = (c.categoria || '').toLowerCase();
      const cliente = (c.cliente || c.parceiro || c.fornecedor || '').toLowerCase();
      const cod = String(c.codigo || c.id || '').toLowerCase();
      const bateBusca = !busca || desc.includes(busca) || cat.includes(busca) || cliente.includes(busca) || cod.includes(busca);

      // Filtro de Tipo
      const bateTipo = appliedTipo === 'Todos' || c.tipo === appliedTipo;

      // Filtro de Status
      const bateStatus = appliedStatus === 'Todos' || c.status === appliedStatus;

      // Filtro de Filial
      if (!isUserAdmin) {
        if (c.filial) {
          const cFil = String(c.filial).toLowerCase().trim();
          const uFil = filialUsuario.toLowerCase().trim();
          if (cFil !== uFil) return false;
        }
      } else if (appliedFilial) {
        if (c.filial) {
          const cFil = String(c.filial).toLowerCase().trim();
          const aFil = appliedFilial.toLowerCase().trim();
          if (cFil !== aFil) return false;
        }
      }

      // Filtro de Período / Datas
      if (appliedDataInicio || appliedDataFim) {
        const dIso = c.vencimento ? String(c.vencimento).slice(0, 10) : '';
        if (appliedDataInicio && dIso && dIso < appliedDataInicio) return false;
        if (appliedDataFim && dIso && dIso > appliedDataFim) return false;
      }

      return bateMes && bateBusca && bateTipo && bateStatus;
    });
  }, [contas, appliedMes, appliedBusca, appliedTipo, appliedStatus, appliedFilial, appliedDataInicio, appliedDataFim, isUserAdmin, filialUsuario]);

  const abrirDetalhes = (item) => {
    setDetalhesItem(item);
    setModalDetalhesAberto(true);
  };

  return (
    <div className="fluxo-page-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header Padrão do Sistema */}
      <div className="fluxo-header">
        <div className="fluxo-header-title-wrap">
          <h1 className="fluxo-title">
            <FaChartLine style={{ color: '#00d2ff' }} /> Fluxo de Caixa & Projeções
          </h1>
          <p className="fluxo-subtitle">
            Acompanhamento em tempo real de entradas, saídas, saldo realizado e projeção financeira consolidada.
          </p>
        </div>

        <div className="fluxo-header-actions">
          <button
            className="btn-fluxo-prestacao"
            onClick={() => setModalPrestacaoAberto(true)}
            title="Abrir e emitir Prestação de Contas consolidada"
          >
            <FaFileInvoiceDollar /> Prestação de Contas
          </button>
          <button
            className="btn-fluxo-action"
            onClick={() => {
              const hoje = yyyyMmDdLocal(new Date());
              gerarRelatorioDia(hoje);
            }}
            title="Gerar e inspecionar relatório do dia de hoje"
          >
            <FaCalendarDay /> Relatório de Hoje
          </button>
          <button
            className="btn-fluxo-secondary"
            onClick={carregarDados}
            title="Atualizar dados de contas e notas"
          >
            <FaSync className={isLoading ? 'fa-spin' : ''} /> Atualizar
          </button>
        </div>
      </div>

      {/* Grid de Métricas / KPI Cards Padrão do Sistema */}
      <div className="fluxo-stats-grid">
        <div className="fluxo-stat-card stat-entradas">
          <div className="fluxo-stat-icon">
            <FaArrowUp />
          </div>
          <div className="fluxo-stat-info">
            <span className="fluxo-stat-label">Entradas Pagas (Recebidas)</span>
            <span className="fluxo-stat-value" style={{ color: '#10b981' }}>
              {formatarMoeda(entradasPagas)}
            </span>
          </div>
        </div>

        <div className="fluxo-stat-card stat-saidas">
          <div className="fluxo-stat-icon">
            <FaArrowDown />
          </div>
          <div className="fluxo-stat-info">
            <span className="fluxo-stat-label">Saídas Pagas (Despesas)</span>
            <span className="fluxo-stat-value" style={{ color: '#ef4444' }}>
              {formatarMoeda(saidasPagas)}
            </span>
          </div>
        </div>

        <div className="fluxo-stat-card stat-saldo">
          <div className="fluxo-stat-icon">
            <FaChartLine />
          </div>
          <div className="fluxo-stat-info">
            <span className="fluxo-stat-label">Saldo Líquido Realizado</span>
            <span className="fluxo-stat-value" style={{ color: saldoRealizado >= 0 ? '#38bdf8' : '#f87171' }}>
              {formatarMoeda(saldoRealizado)}
            </span>
          </div>
        </div>

        <div className="fluxo-stat-card stat-pendentes">
          <div className="fluxo-stat-icon">
            <FaClock />
          </div>
          <div className="fluxo-stat-info">
            <span className="fluxo-stat-label">Pendências (Rec / Pag)</span>
            <span className="fluxo-stat-value" style={{ color: '#fbbf24', fontSize: '1.05rem' }}>
              R: {formatarMoeda(totalReceberPend)} <span style={{ color: '#64748b' }}>|</span> P: {formatarMoeda(totalPagarPend)}
            </span>
          </div>
        </div>

        <div className="fluxo-stat-card stat-projetado">
          <div className="fluxo-stat-icon">
            <FaFileInvoiceDollar />
          </div>
          <div className="fluxo-stat-info">
            <span className="fluxo-stat-label">Notas Fiscais Emitidas</span>
            <span className="fluxo-stat-value" style={{ color: '#a855f7' }}>
              {formatarMoeda(totalNotas)}
            </span>
          </div>
        </div>
      </div>

      {/* Barra de Ações: Botão Buscar, Limpar Filtros, Alternador e Contador */}
      <div className="prevencao-filter-toolbar" style={{ marginTop: '12px', marginBottom: '14px' }}>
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

          {/* Alternador de Visualização Cards vs Tabela */}
          <div className="fluxo-view-toggle" style={{ marginLeft: '6px' }}>
            <button
              type="button"
              className={`fluxo-btn-toggle ${modoVisualizacao === 'cards' ? 'active' : ''}`}
              onClick={() => setModoVisualizacao('cards')}
              title="Visualização em Containers/Cards (Padrão do Sistema)"
            >
              <FaThLarge size={13} /> Cards
            </button>
            <button
              type="button"
              className={`fluxo-btn-toggle ${modoVisualizacao === 'tabela' ? 'active' : ''}`}
              onClick={() => setModoVisualizacao('tabela')}
              title="Visualização em Tabela"
            >
              <FaList size={13} /> Tabela
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="prevencao-filter-badge-info">
            📊 <strong>{contasExibicao.length}</strong> de <strong>{contas.length}</strong> lançamentos
          </span>
        </div>
      </div>

      {/* Painel Expansível de Filtros & Busca Inteligente */}
      {mostrarFiltros && (
        <div className="prevencao-filter-panel" style={{ marginTop: '0', marginBottom: '18px' }}>
          {/* Linha 1: Input de Busca, Botão PESQUISAR e Seletores */}
          <div className="prevencao-filter-row-top">
            <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
              <span className="prevencao-search-icon">🔍</span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Pesquisar por descrição, parceiro, categoria, código..."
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
              title="Pesquisar lançamentos e aplicar filtros selecionados (ou pressione Enter)"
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
              className="prevencao-filter-select"
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              title="Filtrar por Tipo"
            >
              <option value="Todos">🏷️ Todos os Tipos</option>
              <option value="Receber">🟢 Entradas (A Receber)</option>
              <option value="Pagar">🔴 Saídas (A Pagar)</option>
            </select>

            {/* Filtro por Status */}
            <select
              className="prevencao-filter-select"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              title="Filtrar por Status"
            >
              <option value="Todos">📋 Todos os Status</option>
              <option value="Pago">✅ Pago / Quitado</option>
              <option value="Pendente">⏳ Pendente</option>
            </select>

            {/* Filtro por Mês */}
            <select
              className="prevencao-filter-select"
              value={filtroMes}
              onChange={(e) => setFiltroMes(e.target.value)}
              title="Filtrar Mês"
            >
              <option value="">📆 Todos os Meses</option>
              {[...Array(12)].map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(0, i).toLocaleString('pt-BR', { month: 'long' })}
                </option>
              ))}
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

      {/* Conteúdo Principal ou Animação da Ampulheta */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Fluxo Financeiro...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Calculando projeções, saldo e conciliação financeira...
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
      ) : modoVisualizacao === 'cards' ? (
        <div className="fluxo-lista">
          {isLoading ? (
            <div className="fluxo-empty-box">
              <div className="fluxo-empty-icon">⏳</div>
              <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc' }}>Carregando fluxo financeiro...</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Sincronizando contas e lançamentos financeiros...</p>
            </div>
          ) : contasExibicao.length === 0 ? (
            <div className="fluxo-empty-box">
              <div className="fluxo-empty-icon">📂</div>
              <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc' }}>Nenhuma movimentação encontrada</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                {appliedBusca || appliedTipo !== 'Todos' || appliedStatus !== 'Todos' || appliedMes || appliedDataInicio || appliedDataFim
                  ? 'Nenhum lançamento corresponde aos filtros selecionados.'
                  : 'Nenhuma movimentação financeira registrada para este período.'}
              </p>
            </div>
          ) : (
            contasExibicao.map((c, index) => {
              const isReceber = c.tipo === 'Receber';
              const isPago = c.status === 'Pago';
              const parceiro = c.cliente || c.parceiro || c.fornecedor || '';

              return (
                <div
                  key={c.id || index}
                  className={`fluxo-card ${isReceber ? 'card-entrada' : 'card-saida'} card-slide-in`}
                  style={{ animationDelay: `${index * 0.03}s` }}
                >
                  {/* Topo do Card */}
                  <div className="fluxo-card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`fluxo-badge-tipo ${isReceber ? 'entrada' : 'saida'}`}>
                        {isReceber ? <FaArrowUp size={11} /> : <FaArrowDown size={11} />}
                        {isReceber ? 'Entrada' : 'Saída'}
                      </span>
                      <span className="fluxo-codigo-tag" title="Identificador da Conta">
                        #{c.codigo || c.id}
                      </span>
                    </div>

                    <span className={`fluxo-badge-status ${isPago ? 'pago' : 'pendente'}`}>
                      {isPago ? 'Pago' : 'Pendente'}
                    </span>
                  </div>

                  {/* Corpo do Card */}
                  <div className="fluxo-card-body">
                    <h3 className="fluxo-card-title" title={c.descricao}>
                      {c.descricao || 'Sem descrição'}
                    </h3>

                    {parceiro && (
                      <div className="fluxo-card-parceiro">
                        <FaUser size={12} style={{ color: '#00d2ff' }} />
                        <span>{parceiro}</span>
                      </div>
                    )}

                    {/* Caixa de Valor em Destaque */}
                    <div className="fluxo-valor-box">
                      <span className="fluxo-valor-label">
                        {isReceber ? 'Valor a Receber:' : 'Valor a Pagar:'}
                      </span>
                      <span className={`fluxo-valor-num ${isReceber ? 'entrada' : 'saida'}`}>
                        {formatarMoeda(c.valor)}
                      </span>
                    </div>

                    {/* Linhas de Informações */}
                    <div className="fluxo-info-row">
                      <strong>Vencimento:</strong>
                      <span style={{ color: '#f8fafc', fontWeight: 600 }}>
                        {formatarDataBR(c.vencimento)}
                      </span>
                    </div>

                    <div className="fluxo-info-row">
                      <strong>Categoria:</strong>
                      <span style={{ color: '#cbd5e1' }}>
                        {c.categoria || 'Geral'}
                      </span>
                    </div>

                    {c.observacao && (
                      <div className="fluxo-info-row" style={{ fontStyle: 'italic', fontSize: '0.8rem', color: '#94a3b8' }}>
                        <strong>Obs:</strong>
                        <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.observacao}
                        </span>
                      </div>
                    )}

                    {/* Pills de Detalhes Adicionais */}
                    <div className="fluxo-pills-row">
                      {c.filial && (
                        <span className="fluxo-pill">
                          <FaBuilding size={10} /> {c.filial}
                        </span>
                      )}
                      {c.formaPagamento && (
                        <span className="fluxo-pill">
                          💳 {c.formaPagamento}
                        </span>
                      )}
                      {Array.isArray(c.baixas) && c.baixas.length > 0 && (
                        <span className="fluxo-pill" style={{ color: '#34d399', borderColor: 'rgba(52, 211, 153, 0.3)' }}>
                          ✓ {c.baixas.length} baixa(s)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ações do Card */}
                  <div className="fluxo-card-actions">
                    <button
                      type="button"
                      className="btn-card-fluxo btn-detalhes"
                      onClick={() => abrirDetalhes(c)}
                      title="Ver todos os detalhes desta movimentação"
                    >
                      <FaInfoCircle size={13} /> Ver Detalhes
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* VISUALIZAÇÃO EM TABELA (OPÇÃO SECUNDÁRIA) */
        <div className="table-responsive" style={{ background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b', overflow: 'hidden' }}>
          <table className="contasTable" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#1e293b', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>#ID</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Tipo</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Descrição</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Parceiro / Cliente</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Categoria</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Vencimento</th>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Valor</th>
                <th style={{ padding: '12px 16px', textAlign: 'center' }}>Status</th>
                <th style={{ padding: '12px 16px', textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    ⏳ Carregando movimentações do fluxo de caixa...
                  </td>
                </tr>
              ) : contasExibicao.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Nenhuma movimentação financeira encontrada para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                contasExibicao.map((c) => {
                  const isReceber = c.tipo === 'Receber';
                  const isPago = c.status === 'Pago';
                  return (
                    <tr key={c.id || Math.random()} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '12px 16px', fontFamily: 'monospace', color: '#94a3b8' }}>
                        #{c.codigo || c.id}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: isReceber ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: isReceber ? '#4ade80' : '#f87171',
                            border: `1px solid ${isReceber ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          }}
                        >
                          {c.tipo || 'Lançamento'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#f8fafc' }}>
                        {c.descricao || '-'}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                        {c.cliente || c.parceiro || c.fornecedor || '-'}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                        {c.categoria || 'Geral'}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                        {formatarDataBR(c.vencimento)}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: isReceber ? '#4ade80' : '#f87171' }}>
                        {formatarMoeda(c.valor)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: '12px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            background: isPago ? 'rgba(34, 197, 94, 0.2)' : 'rgba(234, 179, 8, 0.2)',
                            color: isPago ? '#4ade80' : '#fde047',
                            border: `1px solid ${isPago ? 'rgba(34, 197, 94, 0.4)' : 'rgba(234, 179, 8, 0.4)'}`,
                          }}
                        >
                          {c.status || 'Pendente'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn-fluxo-secondary"
                          style={{ padding: '4px 10px', fontSize: '11.5px' }}
                          onClick={() => abrirDetalhes(c)}
                        >
                          <FaInfoCircle size={11} /> Detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Detalhes da Movimentação */}
      {modalDetalhesAberto && detalhesItem && (
        <div className="modal-overlay" onClick={() => setModalDetalhesAberto(false)}>
          <div className="modal-card" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FaInfoCircle style={{ color: '#00d2ff' }} /> Detalhes da Movimentação #{detalhesItem.codigo || detalhesItem.id}
              </h2>
            </div>

            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Tipo</span>
                  <strong style={{ color: detalhesItem.tipo === 'Receber' ? '#4ade80' : '#f87171' }}>
                    {detalhesItem.tipo === 'Receber' ? '🟢 A Receber (Entrada)' : '🔴 A Pagar (Saída)'}
                  </strong>
                </div>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Status</span>
                  <strong style={{ color: detalhesItem.status === 'Pago' ? '#4ade80' : '#fbbf24' }}>
                    {detalhesItem.status === 'Pago' ? '✓ Pago / Quitado' : '⏳ Pendente'}
                  </strong>
                </div>
              </div>

              <div style={{ background: '#1e293b', padding: '12px 14px', borderRadius: '8px' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Descrição</span>
                <strong style={{ fontSize: '15px', color: '#f8fafc' }}>{detalhesItem.descricao || '-'}</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Valor</span>
                  <strong style={{ fontSize: '16px', color: detalhesItem.tipo === 'Receber' ? '#4ade80' : '#f87171' }}>
                    {formatarMoeda(detalhesItem.valor)}
                  </strong>
                </div>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Vencimento</span>
                  <strong style={{ fontSize: '15px', color: '#f8fafc' }}>
                    {formatarDataBR(detalhesItem.vencimento)}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Parceiro / Cliente</span>
                  <span style={{ color: '#f8fafc' }}>{detalhesItem.cliente || detalhesItem.parceiro || detalhesItem.fornecedor || '-'}</span>
                </div>
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Categoria</span>
                  <span style={{ color: '#f8fafc' }}>{detalhesItem.categoria || 'Geral'}</span>
                </div>
              </div>

              {detalhesItem.filial && (
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Filial</span>
                  <span style={{ color: '#f8fafc' }}>{detalhesItem.filial}</span>
                </div>
              )}

              {detalhesItem.observacao && (
                <div style={{ background: '#1e293b', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Observações</span>
                  <span style={{ color: '#cbd5e1' }}>{detalhesItem.observacao}</span>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ marginTop: '18px' }}>
              <button
                type="button"
                className="modal-btn modal-btn-close"
                onClick={() => setModalDetalhesAberto(false)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Relatório do Dia */}
      {modalAberto && relatorioDia && (
        <div className="modal-overlay" onClick={() => setModalAberto(false)}>
          <div className="modal-card" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ margin: 0, fontSize: '20px' }}>📅 Relatório do Dia — {relatorioDia.dataBR}</h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', margin: '14px 0' }}>
              <div style={{ background: '#0f3b2a', border: '1px solid rgba(74, 222, 128, 0.3)', padding: '12px', borderRadius: '8px', color: '#d0f3e3' }}>
                <span style={{ fontSize: '11.5px', display: 'block', opacity: 0.8 }}>🟢 Entradas</span>
                <strong style={{ fontSize: '16px' }}>{formatarMoeda(relatorioDia.entradas)}</strong>
              </div>
              <div style={{ background: '#3b0f14', border: '1px solid rgba(248, 113, 113, 0.3)', padding: '12px', borderRadius: '8px', color: '#ffd7db' }}>
                <span style={{ fontSize: '11.5px', display: 'block', opacity: 0.8 }}>🔴 Saídas</span>
                <strong style={{ fontSize: '16px' }}>{formatarMoeda(relatorioDia.saidas)}</strong>
              </div>
              <div style={{ background: '#0f1b3b', border: '1px solid rgba(96, 165, 250, 0.3)', padding: '12px', borderRadius: '8px', color: '#d6e3ff' }}>
                <span style={{ fontSize: '11.5px', display: 'block', opacity: 0.8 }}>🔵 Saldo</span>
                <strong style={{ fontSize: '16px' }}>{formatarMoeda(relatorioDia.saldo)}</strong>
              </div>
            </div>

            <h3 style={{ fontSize: '14px', color: '#94a3b8', margin: '12px 0 8px' }}>Movimentações registradas no dia:</h3>
            <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #334155', borderRadius: '6px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#1e2632', borderBottom: '1px solid #334155' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Tipo</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Descrição</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Valor</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {relatorioDia.itens.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ textAlign: 'center', padding: '14px', color: '#64748b' }}>
                        Nenhuma movimentação neste dia.
                      </td>
                    </tr>
                  ) : (
                    relatorioDia.itens.map((c) => (
                      <tr key={c.id || Math.random()} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '8px 10px' }}>{c.tipo}</td>
                        <td style={{ padding: '8px 10px' }}>{c.descricao}</td>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{formatarMoeda(c.valor)}</td>
                        <td style={{ padding: '8px 10px' }}>{c.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="modal-footer" style={{ marginTop: '16px' }}>
              <button
                type="button"
                className="modal-btn modal-btn-save"
                onClick={enviarRelatorioTelegram}
                disabled={enviando}
              >
                {enviando ? '⏳ Enviando...' : '📲 Enviar ao Telegram'}
              </button>
              <button
                type="button"
                className="modal-btn modal-btn-close"
                onClick={() => setModalAberto(false)}
                disabled={enviando}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Prestação de Contas */}
      <ModalPrestacaoContas
        isOpen={modalPrestacaoAberto}
        onClose={() => setModalPrestacaoAberto(false)}
        contas={contas}
        contasExibicao={contasExibicao}
        filtroMes={filtroMes}
      />
    </div>
  );
}
