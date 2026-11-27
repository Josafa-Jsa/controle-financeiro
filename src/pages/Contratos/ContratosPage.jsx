// src/pages/Contratos/ContratosPage.jsx
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ModalContrato from './ModalContrato';
import ModalExcluirContrato from './ModalExcluirContrato';
import ModalCadastrarCliente from './ModalCadastrarCliente';
import ModalVisualizarContrato from './ModalVisualizarContrato';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import {
  listarContratos,
  sincronizarContratosDoServidor,
  salvarContrato,
  atualizarContrato,
  excluirContrato,
} from '../../services/contratosService';
import { toast } from 'react-toastify';
import { logEvent } from '../../utils/logger';
import { sendTelegramEvent, formatCurrencyBRL, formatDateBR } from '../../utils/telegram';
import { gerarContratoServicosPDF } from '../../utils/gerarContratoServicosPDF';
import {
  FaEdit,
  FaTrash,
  FaFileAlt,
  FaThLarge,
  FaList,
  FaFileContract,
  FaPlus,
  FaUserPlus,
  FaSearch,
  FaWhatsapp,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaCheckCircle,
  FaExclamationTriangle,
  FaSync
} from 'react-icons/fa';
import './contratos.css';

const POLL_INTERVAL = 4000;

export default function ContratosPage() {
  const [contratos, setContratos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalAberto, setModalAberto] = useState(false);
  const [contratoSelecionado, setContratoSelecionado] = useState(null);
  const [modalExcluirAberto, setModalExcluirAberto] = useState(false);
  const [contratoParaExcluir, setContratoParaExcluir] = useState(null);
  const [modalCadastrarClienteAberto, setModalCadastrarClienteAberto] = useState(false);
  const [modalVisualizarAberto, setModalVisualizarAberto] = useState(false);
  const [contratoParaVisualizar, setContratoParaVisualizar] = useState(null);
  const [searchTermInput, setSearchTermInput] = useState('');
  const [appliedSearchTerm, setAppliedSearchTerm] = useState('');
  const [filtroTipoDraft, setFiltroTipoDraft] = useState('Todos'); // 'Todos' | 'mensal' | 'parcelado'
  const [appliedFiltroTipo, setAppliedFiltroTipo] = useState('Todos');
  const [filtroStatusDraft, setFiltroStatusDraft] = useState('Todos'); // 'Todos' | 'Vigente' | 'Vencido'
  const [appliedFiltroStatus, setAppliedFiltroStatus] = useState('Todos');
  const [modoVisualizacao, setModoVisualizacao] = useState('cards'); // 'cards' | 'tabela'

  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const timerFiltroRef = useRef(null);
  const intervalFiltroRef = useRef(null);

  const dispararAnimacaoAmpulheta = (callback) => {
    if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
    if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    setFiltrando(true);
    setProgressoFiltro(0);
    const startTime = Date.now();
    const duration = 1200;
    intervalFiltroRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgressoFiltro(pct);
      if (elapsed >= duration) {
        clearInterval(intervalFiltroRef.current);
      }
    }, 40);
    timerFiltroRef.current = setTimeout(() => {
      setFiltrando(false);
      setProgressoFiltro(100);
      if (callback) callback();
    }, duration);
  };

  const handleAplicarFiltros = (e) => {
    if (e) e.preventDefault();
    dispararAnimacaoAmpulheta(() => {
      setAppliedSearchTerm(searchTermInput.trim());
      setAppliedFiltroTipo(filtroTipoDraft);
      setAppliedFiltroStatus(filtroStatusDraft);
    });
  };

  const handleLimparFiltros = () => {
    setSearchTermInput('');
    setFiltroTipoDraft('Todos');
    setFiltroStatusDraft('Todos');
    dispararAnimacaoAmpulheta(() => {
      setAppliedSearchTerm('');
      setAppliedFiltroTipo('Todos');
      setAppliedFiltroStatus('Todos');
    });
  };

  const pendentesRef = useRef({});
  const lastUpdateIdRef = useRef(0);

  useEffect(() => {
    carregarContratos();
    const handleAtualizacao = () => carregarContratos();
    window.addEventListener('contratos-atualizados', handleAtualizacao);
    window.addEventListener('storage', handleAtualizacao);
    return () => {
      window.removeEventListener('contratos-atualizados', handleAtualizacao);
      window.removeEventListener('storage', handleAtualizacao);
      if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    };
  }, []);

  const carregarContratos = async () => {
    try {
      setLoading(true);
      const dadosServidor = await sincronizarContratosDoServidor();
      if (Array.isArray(dadosServidor) && dadosServidor.length > 0) {
        setContratos(dadosServidor);
      } else {
        const dadosLocais = listarContratos() || [];
        setContratos(dadosLocais);
      }
    } catch (e) {
      console.error('Erro ao carregar contratos:', e);
      const dadosLocais = listarContratos() || [];
      setContratos(dadosLocais);
    } finally {
      setLoading(false);
    }
  };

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
    };

    if (replyMarkupObj) {
      params.reply_markup = JSON.stringify(replyMarkupObj);
    }

    const body = new URLSearchParams(params).toString();
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  };

  const checarRespostaTelegram = async (requestId) => {
    const base = tgBase();
    if (!base) return null;

    try {
      const url = `${base}/getUpdates?offset=${lastUpdateIdRef.current + 1}`;
      const resp = await fetch(url);
      const json = await resp.json();

      if (!json.ok) return null;

      for (const upd of json.result) {
        if (upd.update_id > lastUpdateIdRef.current) {
          lastUpdateIdRef.current = upd.update_id;
        }

        const data = upd?.callback_query?.data;
        if (data === `contrato:aprovar:${requestId}`) return 'aprovado';
        if (data === `contrato:negar:${requestId}`) return 'negado';
      }
    } catch {
      return null;
    }

    return null;
  };

  const iniciarPolling = (requestId, contratoId) => {
    const loop = async () => {
      const r = await checarRespostaTelegram(requestId);

      if (r === 'aprovado') {
        await excluirContrato(contratoId);
        toast.success('Exclusão do Contrato Aprovada!');

        logEvent({
          type: 'contratos',
          title: 'Contrato excluído com aprovação',
          details: { id: contratoId },
        });

        await carregarContratos();
        return;
      }

      if (r === 'negado') {
        toast.warn('Exclusão do Contrato foi Recusada.');
        await carregarContratos();
        return;
      }

      pendentesRef.current[requestId] = setTimeout(loop, POLL_INTERVAL);
    };

    loop();
  };

  const abrirModalExclusao = (contrato) => {
    setContratoParaExcluir(contrato);
    setModalExcluirAberto(true);
  };

  const handleConfirmarExclusao = async (motivo) => {
    if (!contratoParaExcluir) return;

    try {
      await excluirContrato(contratoParaExcluir.id);
      toast.success('Contrato encerrado e removido com sucesso!');

      const c = contratoParaExcluir;
      const parceiro = c.parceiro || c.dadosContratante?.razaoSocial || c.dadosContratante?.nome || 'Não informado';
      const valorFormatado = formatCurrencyBRL(c.valor);
      const vencFormatado = formatDateBR(c.vencimento);

      const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const texto =
        `🗑️ <b>Notificação de Encerramento de Contrato</b>\n\n` +
        `👤 <b>Parceiro / Cliente:</b> ${parceiro}\n` +
        `📄 <b>Objeto:</b> ${c.descricao || c.objetoServico || '-'}\n` +
        `💰 <b>Valor:</b> ${valorFormatado}\n` +
        `📅 <b>Vencimento:</b> ${vencFormatado}\n` +
        `📝 <b>Motivo:</b> ${motivo || 'Encerramento solicitado pelo gestor'}\n\n` +
        `Contrato encerrado no sistema.`;

      await tgSendRaw(texto);

      logEvent({
        type: 'contratos',
        title: 'Contrato encerrado',
        details: { id: c.id, parceiro, motivo },
      });

      setModalExcluirAberto(false);
      setContratoParaExcluir(null);
      await carregarContratos();
    } catch (e) {
      console.error('Erro ao excluir contrato:', e);
      toast.error('Erro ao encerrar contrato.');
    }
  };

  const handleEditar = (contrato) => {
    setContratoSelecionado(contrato);
    setModalAberto(true);
  };

  const handleSalvar = async (dadosContrato) => {
    try {
      let salvo = null;
      if (contratoSelecionado?.id) {
        salvo = await atualizarContrato(contratoSelecionado.id, dadosContrato);
        toast.success('Contrato atualizado com sucesso!');

        await sendTelegramEvent({
          title: 'Contrato de Serviços Atualizado',
          emoji: '📝',
          screen: 'Gestão de Contratos',
          lines: [
            `👤 Parceiro: ${dadosContrato.parceiro || dadosContrato.dadosContratante?.razaoSocial || dadosContrato.dadosContratante?.nome}`,
            `📄 Objeto: ${dadosContrato.objetoServico || dadosContrato.descricao}`,
            `💰 Valor: ${formatCurrencyBRL(dadosContrato.valor)}`,
            `📅 Vencimento: ${formatDateBR(dadosContrato.vencimento)}`,
            `💳 Pagamento: ${dadosContrato.tipoPagamento === 'mensal' ? 'Mensalidade Recorrente' : 'Fixo / Parcelado'}`,
          ],
        });
      } else {
        salvo = await salvarContrato(dadosContrato);
        toast.success('Novo Contrato cadastrado com sucesso!');

        await sendTelegramEvent({
          title: 'Novo Contrato de Prestação de Serviços',
          emoji: '📜',
          screen: 'Gestão de Contratos',
          lines: [
            `👤 Parceiro: ${dadosContrato.parceiro || dadosContrato.dadosContratante?.razaoSocial || dadosContrato.dadosContratante?.nome}`,
            `📄 Objeto: ${dadosContrato.objetoServico || dadosContrato.descricao}`,
            `💰 Valor: ${formatCurrencyBRL(dadosContrato.valor)}`,
            `📅 Vencimento: ${formatDateBR(dadosContrato.vencimento)}`,
            `💳 Pagamento: ${dadosContrato.tipoPagamento === 'mensal' ? 'Mensalidade Recorrente' : 'Fixo / Parcelado'}`,
          ],
        });
      }

      setModalAberto(false);
      setContratoSelecionado(null);
      await carregarContratos();

      // REGRA: "NO TERMINO, ABRA UM MODAL COM O CONTRATO JA PREENCHIDO PARA VISUALIZAÇÃO E IMPRESSAO OU SALVAR COMO PDF."
      const contratoFinal = salvo || {
        ...dadosContrato,
        id: dadosContrato.id || Date.now(),
      };
      setContratoParaVisualizar(contratoFinal);
      setModalVisualizarAberto(true);
    } catch (e) {
      console.error('Erro ao salvar contrato:', e);
      toast.error('Erro ao salvar contrato.');
    }
  };

  const handleGerarPDF = (contrato) => {
    setContratoParaVisualizar(contrato);
    setModalVisualizarAberto(true);
  };

  // Cálculo real da situação do contrato considerando vigência e cancelamento
  const getStatusContrato = (contrato) => {
    if (!contrato) return { status: 'Vigente', vencido: false, aVencer30Dias: false };

    // Se já marcado como encerrado ou cancelado
    if (contrato.status === 'Encerrado' || contrato.status === 'Cancelado') {
      return { status: 'Encerrado', vencido: true, aVencer30Dias: false };
    }

    // Se vigência indeterminada, sempre vigente
    if (contrato.tipoVigencia === 'indeterminado') {
      return { status: 'Vigente', vencido: false, aVencer30Dias: false };
    }

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    // Se tiver data de término explícita
    if (contrato.dataTermino) {
      const dataTerm = new Date(contrato.dataTermino);
      if (dataTerm < hoje) {
        return { status: 'Vencido', vencido: true, aVencer30Dias: false };
      }
      const em30Dias = new Date(hoje);
      em30Dias.setDate(em30Dias.getDate() + 30);
      const aVencer = dataTerm >= hoje && dataTerm <= em30Dias;
      return { status: 'Vigente', vencido: false, aVencer30Dias: aVencer };
    }

    // Se tiver vigência em meses (padrão é 12 meses para serviços)
    const vigenciaMeses = Number(contrato.vigenciaMeses) || 12;
    const baseDateStr = contrato.vencimento || contrato.createdAt;
    if (baseDateStr) {
      const dataBase = new Date(baseDateStr);
      const dataTerminoVigencia = new Date(dataBase);
      dataTerminoVigencia.setMonth(dataTerminoVigencia.getMonth() + vigenciaMeses);

      if (dataTerminoVigencia < hoje) {
        return { status: 'Vencido', vencido: true, aVencer30Dias: false };
      }

      const em30Dias = new Date(hoje);
      em30Dias.setDate(em30Dias.getDate() + 30);
      const aVencer = dataTerminoVigencia >= hoje && dataTerminoVigencia <= em30Dias;
      return { status: 'Vigente', vencido: false, aVencer30Dias: aVencer };
    }

    return { status: 'Vigente', vencido: false, aVencer30Dias: false };
  };

  // Filtragem dos Contratos
  const contratosFiltrados = useMemo(() => {
    return contratos.filter((c) => {
      // Filtro de Texto
      const parceiro = (c.parceiro || c.dadosContratante?.razaoSocial || c.dadosContratante?.nome || '').toLowerCase();
      const desc = (c.descricao || c.objetoServico || '').toLowerCase();
      const cnpj = (c.dadosContratante?.cnpj || c.dadosContratante?.cpf || '').toLowerCase();
      const busca = appliedSearchTerm.toLowerCase().trim();
      const bateBusca = !busca || parceiro.includes(busca) || desc.includes(busca) || cnpj.includes(busca);

      // Filtro de Tipo
      const tipo = c.tipoPagamento || 'mensal';
      const bateTipo = appliedFiltroTipo === 'Todos' || tipo === appliedFiltroTipo;

      // Filtro de Status
      const { vencido } = getStatusContrato(c);
      const bateStatus =
        appliedFiltroStatus === 'Todos' ||
        (appliedFiltroStatus === 'Vencido' && vencido) ||
        (appliedFiltroStatus === 'Vigente' && !vencido);

      return bateBusca && bateTipo && bateStatus;
    });
  }, [contratos, appliedSearchTerm, appliedFiltroTipo, appliedFiltroStatus]);

  // Cálculos de Métricas
  const metricas = useMemo(() => {
    const totalContratos = contratos.length;
    const totalValor = contratos.reduce((acc, c) => acc + (Number(c.valor) || 0), 0);
    const recorrenciaMensal = contratos
      .filter((c) => c.tipoPagamento === 'mensal' || !c.tipoPagamento)
      .reduce((acc, c) => acc + (Number(c.valor) || 0), 0);

    let vigentes = 0;
    let vencendoBreve = 0;

    contratos.forEach((c) => {
      const { vencido, aVencer30Dias } = getStatusContrato(c);
      if (!vencido) vigentes += 1;
      if (aVencer30Dias) vencendoBreve += 1;
    });

    return {
      totalContratos,
      totalValor,
      recorrenciaMensal,
      vigentes,
      vencendoBreve,
    };
  }, [contratos]);

  return (
    <div className="contratos-page-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header Padrão do Sistema */}
      <div className="contratos-header-bar">
        <div className="contratos-header-title-wrap">
          <h1 className="contratos-header-title">
            <FaFileContract style={{ color: '#00d2ff' }} /> Gestão de Contratos de Serviços
          </h1>
          <p className="contratos-header-subtitle">
            Gerenciamento completo de contratos corporativos, termos de prestação de serviços, vigências e emissão de PDFs.
          </p>
        </div>

        <div className="contratos-header-actions">
          <button
            className="btn-cadastrar-cliente"
            onClick={() => setModalCadastrarClienteAberto(true)}
            title="Cadastrar Novo Cliente no Sistema"
          >
            <FaUserPlus size={13} /> Cadastrar Cliente
          </button>
          <button
            className="btn-novo-contrato"
            onClick={() => {
              setContratoSelecionado(null);
              setModalAberto(true);
            }}
            title="Cadastrar Novo Contrato Corporativo"
          >
            <FaPlus size={12} /> Novo Contrato
          </button>
          <button
            className="btn-atualizar-contratos"
            onClick={carregarContratos}
            title="Sincronizar com o banco de dados"
          >
            <FaSync size={12} className={loading ? 'fa-spin' : ''} /> Atualizar
          </button>
        </div>
      </div>

      {/* Grid de 5 Métricas Padrão do Sistema */}
      <div className="contratos-stats-grid">
        <div className="contratos-stat-card stat-total">
          <div className="contratos-stat-icon">
            <FaFileContract />
          </div>
          <div className="contratos-stat-info">
            <span className="contratos-stat-label">Total de Contratos</span>
            <span className="contratos-stat-value" style={{ color: '#00d2ff' }}>{metricas.totalContratos}</span>
          </div>
        </div>

        <div className="contratos-stat-card stat-vigentes">
          <div className="contratos-stat-icon">
            <FaCheckCircle />
          </div>
          <div className="contratos-stat-info">
            <span className="contratos-stat-label">Contratos Vigentes</span>
            <span className="contratos-stat-value" style={{ color: '#10b981' }}>{metricas.vigentes}</span>
          </div>
        </div>

        <div className="contratos-stat-card stat-recorrencia">
          <div className="contratos-stat-icon">
            <FaCalendarAlt />
          </div>
          <div className="contratos-stat-info">
            <span className="contratos-stat-label">Recorrência Mensal (MRR)</span>
            <span className="contratos-stat-value" style={{ color: '#c084fc' }}>
              {formatCurrencyBRL(metricas.recorrenciaMensal)}
            </span>
          </div>
        </div>

        <div className="contratos-stat-card stat-valor">
          <div className="contratos-stat-icon">
            <FaMoneyBillWave />
          </div>
          <div className="contratos-stat-info">
            <span className="contratos-stat-label">Valor Total Contratado</span>
            <span className="contratos-stat-value" style={{ color: '#60a5fa' }}>
              {formatCurrencyBRL(metricas.totalValor)}
            </span>
          </div>
        </div>

        <div className="contratos-stat-card stat-vencendo">
          <div className="contratos-stat-icon">
            <FaExclamationTriangle />
          </div>
          <div className="contratos-stat-info">
            <span className="contratos-stat-label">A Vencer em 30 Dias</span>
            <span className="contratos-stat-value" style={{ color: '#fbbf24' }}>
              {metricas.vencendoBreve}
            </span>
          </div>
        </div>
      </div>

      {/* Barra de Controles e Filtros Padronizada */}
      <div className="contratos-control-bar">
        <form onSubmit={handleAplicarFiltros} className="contratos-filters-group" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          {/* Campo de Busca Padronizado */}
          <div className="prevencao-search-wrapper" style={{ flex: '1 1 260px', minWidth: '220px' }}>
            <span className="prevencao-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Pesquisar por parceiro, documento ou objeto..."
              value={searchTermInput}
              onChange={(e) => setSearchTermInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAplicarFiltros();
                }
              }}
              className="prevencao-search-input"
            />
            {searchTermInput && (
              <button
                type="button"
                onClick={() => setSearchTermInput('')}
                className="prevencao-search-clear"
                title="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>

          {/* Botão PESQUISAR Padronizado */}
          <button
            type="submit"
            className="prevencao-btn-pesquisar"
            title="Executar pesquisa de contratos (ou pressione Enter)"
          >
            <span>🔍</span>
            <span>PESQUISAR</span>
          </button>

          {/* Filtro de Tipo de Pagamento */}
          <select
            value={filtroTipoDraft}
            onChange={(e) => setFiltroTipoDraft(e.target.value)}
            className="prevencao-filter-select"
          >
            <option value="Todos">📅 Todos os Tipos</option>
            <option value="mensal">📅 Mensalidade</option>
            <option value="parcelado">💼 Pagamento Fixo</option>
          </select>

          {/* Filtro de Status */}
          <select
            value={filtroStatusDraft}
            onChange={(e) => setFiltroStatusDraft(e.target.value)}
            className="prevencao-filter-select"
          >
            <option value="Todos">📋 Todos os Status</option>
            <option value="Vigente">🟢 Vigentes</option>
            <option value="Vencido">🔴 Vencidos</option>
          </select>

          {(appliedSearchTerm || appliedFiltroTipo !== 'Todos' || appliedFiltroStatus !== 'Todos') && (
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="prevencao-filter-clear-btn"
              title="Limpar todos os filtros"
            >
              🧹 Limpar Filtros
            </button>
          )}
        </form>

        {/* Alternador de Visualização Cards / Tabela */}
        <div className="contratos-view-toggle">
          <button
            type="button"
            className={`btn-toggle-view ${modoVisualizacao === 'cards' ? 'active' : ''}`}
            onClick={() => setModoVisualizacao('cards')}
            title="Visualização em Containers/Cards (Padrão do Sistema)"
          >
            <FaThLarge size={13} /> Cards
          </button>
          <button
            type="button"
            className={`btn-toggle-view ${modoVisualizacao === 'tabela' ? 'active' : ''}`}
            onClick={() => setModoVisualizacao('tabela')}
            title="Visualização em Tabela"
          >
            <FaList size={13} /> Tabela
          </button>
        </div>
      </div>

      {filtrando ? (
        <div className="prevencao-hourglass-loading-container" style={{ margin: '30px auto', padding: '30px 20px' }}>
          <div className="prevencao-hourglass-icon">⏳</div>
          <h3 className="prevencao-hourglass-title">Filtrando Contratos...</h3>
          <p className="prevencao-hourglass-subtitle">Pesquisando e correlacionando contratos cadastrados...</p>
          <div className="prevencao-hourglass-progress-track">
            <div className="prevencao-hourglass-progress-bar" style={{ width: `${progressoFiltro}%` }} />
          </div>
          <span className="prevencao-hourglass-pct-badge">
            CARREGANDO RESULTADO ({progressoFiltro}%)
          </span>
        </div>
      ) : modoVisualizacao === 'cards' ? (
        <div className="contratos-lista no-print">
          {loading ? (
            <div className="contratos-empty-state">
              <div className="contratos-empty-icon">⏳</div>
              <h3 style={{ margin: '0 0 8px 0', color: '#f1f5f9' }}>Carregando contratos...</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Sincronizando registros de contratos de serviços...</p>
            </div>
          ) : contratosFiltrados.length === 0 ? (
            <div className="contratos-empty-state">
              <div className="contratos-empty-icon">📂</div>
              <h3 style={{ margin: '0 0 8px 0', color: '#f1f5f9' }}>Nenhum contrato encontrado</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                {appliedSearchTerm || appliedFiltroTipo !== 'Todos' || appliedFiltroStatus !== 'Todos'
                  ? 'Nenhum contrato corresponde aos filtros aplicados.'
                  : 'Cadastre seu primeiro contrato corporativo clicando em "+ Novo Contrato".'}
              </p>
            </div>
          ) : (
            contratosFiltrados.map((c, index) => {
              const { status, vencido } = getStatusContrato(c);
              const parceiroNome = c.parceiro || c.dadosContratante?.razaoSocial || c.dadosContratante?.nome || 'Cliente / Parceiro';
              const docCliente = c.dadosContratante?.cnpj || c.dadosContratante?.cpf || '';
              const telefoneCliente = c.dadosContratante?.telefone || '';
              const cleanTel = telefoneCliente.replace(/\D/g, '');

              return (
                <div
                  key={c.id || index}
                  className={`contrato-card ${vencido ? 'card-vencido' : 'card-vigente'} card-slide-in`}
                  style={{ animationDelay: `${index * 0.04}s` }}
                >
                  {/* Cabeçalho do Card */}
                  <div className="contrato-card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="contrato-badge-tipo">
                        <FaFileContract size={11} /> {c.tipoPagamento === 'mensal' ? 'Contrato Recorrente' : 'Contrato de Serviço'}
                      </span>
                      <span className="contrato-codigo-tag" title="Identificador do Contrato">
                        #{String(c.id).padStart(4, '0')}
                      </span>
                    </div>
                    <span className={`contrato-badge-status ${vencido ? 'vencido' : 'vigente'}`}>
                      {status}
                    </span>
                  </div>

                  {/* Corpo do Card */}
                  <div className="contrato-card-body">
                    <h3>
                      <span>{parceiroNome}</span>
                    </h3>

                    {docCliente && (
                      <p className="contrato-doc-info">
                        <strong>Doc:</strong> {docCliente}
                      </p>
                    )}

                    <div className="contrato-desc-box" title={c.descricao || c.objetoServico}>
                      <strong>Objeto:</strong> {c.descricao || c.objetoServico || 'Prestação de Serviços Especializados em TI e Suporte Técnico.'}
                    </div>

                    <div className="contrato-metrics-box">
                      <div className="contrato-metric-col">
                        <span className="contrato-metric-label">Valor Contratual</span>
                        <span className="contrato-valor-destaque">
                          {formatCurrencyBRL(c.valor)}
                        </span>
                      </div>
                      <div className="contrato-metric-col">
                        <span className="contrato-metric-label">Modalidade</span>
                        <span className="contrato-modalidade-badge">
                          {c.tipoPagamento === 'mensal' ? '📅 Mensalidade' : '💼 Pagamento Fixo'}
                        </span>
                      </div>
                    </div>

                    <div className="contrato-info-row">
                      <strong>Início / Vencimento:</strong>
                      <span style={{ color: '#e2e8f0', fontWeight: 600 }}>
                        {formatDateBR(c.vencimento)}
                      </span>
                    </div>

                    {/* Pills com detalhes extras do contrato */}
                    <div className="contrato-pills-row">
                      <span className="contrato-pill">
                        ⏳ {c.vigenciaMeses ? `${c.vigenciaMeses} meses` : '12 meses'} vigência
                      </span>
                      {c.formaPagamento && (
                        <span className="contrato-pill">
                          💳 {String(c.formaPagamento).toUpperCase()}
                        </span>
                      )}
                      {(c.cidadeForo || c.estadoForo) && (
                        <span className="contrato-pill">
                          🏛️ {c.cidadeForo || 'Tangará da Serra'}-{c.estadoForo || 'MT'}
                        </span>
                      )}
                      {telefoneCliente && (
                        <a
                          href={`https://wa.me/55${cleanTel}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="contrato-pill"
                          style={{ color: '#25d366', borderColor: 'rgba(37, 211, 102, 0.3)', textDecoration: 'none' }}
                          title="Abrir WhatsApp do Contratante"
                        >
                          <FaWhatsapp size={12} /> {telefoneCliente}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Ações do Card: os 3 botões solicitados */}
                  <div className="contrato-card-actions">
                    <div className="contrato-actions-row">
                      <button
                        type="button"
                        className="btn-visualizar-contrato"
                        onClick={() => handleGerarPDF(c)}
                        title="Visualizar e Baixar PDF Oficial do Contrato"
                      >
                        <FaFileAlt size={13} /> Visualizar Contrato
                      </button>

                      <button
                        type="button"
                        className="btn-editar-contrato"
                        onClick={() => handleEditar(c)}
                        title="Editar Dados do Contrato"
                      >
                        <FaEdit size={13} /> Editar Contrato
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn-encerrar-contrato"
                      onClick={() => abrirModalExclusao(c)}
                      title="Encerrar Contrato e Excluir do Sistema"
                    >
                      <FaTrash size={12} /> Encerrar Contrato (excluir)
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Visualização em Tabela (opção secundária) */
        <div className="contratos-table-wrap table-responsive">
          <table className="contratos-table">
            <thead>
              <tr>
                <th style={{ width: '80px' }}>#ID</th>
                <th>Parceiro / Cliente</th>
                <th>Objeto / Descrição</th>
                <th>Valor</th>
                <th>Modalidade</th>
                <th>Início / Vencimento</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {contratosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Nenhum contrato cadastrado ou encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                contratosFiltrados.map((c) => {
                  const { status, vencido } = getStatusContrato(c);
                  return (
                    <tr key={c.id}>
                      <td style={{ fontFamily: 'monospace', color: '#94a3b8' }}>
                        #{String(c.id).padStart(4, '0')}
                      </td>
                      <td style={{ fontWeight: 700, color: '#f8fafc' }}>
                        {c.parceiro || c.dadosContratante?.razaoSocial || c.dadosContratante?.nome || '-'}
                      </td>
                      <td style={{ color: '#cbd5e1', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.descricao || c.objetoServico || '-'}
                      </td>
                      <td style={{ fontWeight: 800, color: '#10b981' }}>
                        {formatCurrencyBRL(c.valor)}
                      </td>
                      <td style={{ color: '#cbd5e1' }}>
                        {c.tipoPagamento === 'mensal' ? '📅 Mensal' : '💼 Fixo'}
                      </td>
                      <td style={{ color: '#94a3b8' }}>
                        {formatDateBR(c.vencimento)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`contrato-badge-status ${vencido ? 'vencido' : 'vigente'}`}>
                          {status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn-visualizar-contrato"
                            onClick={() => handleGerarPDF(c)}
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                            title="Visualizar Contrato em PDF"
                          >
                            <FaFileAlt size={12} /> PDF
                          </button>
                          <button
                            type="button"
                            className="btn-editar-contrato"
                            onClick={() => handleEditar(c)}
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                            title="Editar Dados do Contrato"
                          >
                            <FaEdit size={12} /> Editar
                          </button>
                          <button
                            type="button"
                            className="btn-encerrar-contrato"
                            onClick={() => abrirModalExclusao(c)}
                            style={{ padding: '6px 12px', fontSize: '12px', width: 'auto' }}
                            title="Encerrar Contrato (excluir)"
                          >
                            <FaTrash size={12} /> Encerrar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de Criação e Edição de Contrato */}
      <ModalContrato
        isOpen={modalAberto}
        onClose={() => {
          setModalAberto(false);
          setContratoSelecionado(null);
        }}
        onSave={handleSalvar}
        contratoParaEditar={contratoSelecionado}
      />

      {/* Modal Nativo do Sistema para Confirmação de Exclusão/Encerramento */}
      <ModalExcluirContrato
        isOpen={modalExcluirAberto}
        onClose={() => {
          setModalExcluirAberto(false);
          setContratoParaExcluir(null);
        }}
        onConfirm={handleConfirmarExclusao}
        contrato={contratoParaExcluir}
      />

      {/* Modal Próprio do Sistema para Cadastro de Cliente */}
      <ModalCadastrarCliente
        isOpen={modalCadastrarClienteAberto}
        onClose={() => setModalCadastrarClienteAberto(false)}
        onClienteSalvo={() => carregarContratos()}
      />

      {/* Modal Oficial de Visualização, Impressão e Download em PDF do Contrato Preenchido */}
      <ModalVisualizarContrato
        isOpen={modalVisualizarAberto}
        onClose={() => {
          setModalVisualizarAberto(false);
          setContratoParaVisualizar(null);
        }}
        contrato={contratoParaVisualizar}
      />
    </div>
  );
}