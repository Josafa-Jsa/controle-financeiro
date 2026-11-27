// src/pages/Agendamento/GestaoAgendamentoPage.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import { getCurrentUser, isAdmin } from '../../auth/auth';
import {
  listarAgendamentos,
  salvarAgendamento,
  atualizarAgendamento,
  excluirAgendamento,
  sincronizarAgendamentosDoServidor,
  calcularMetricasAgendamentos,
  calcularStatusPrazo,
} from '../../services/agendamentoService';
import { FILIAIS } from './ModalAgendamentoForm';
import ModalAgendamentoForm from './ModalAgendamentoForm';
import ModalDetalhesAgendamento from './ModalDetalhesAgendamento';
import ModalConcluirAgendamento from './ModalConcluirAgendamento';
import ModalCadastroTecnico from './ModalCadastroTecnico';
import ModalRelatorioAgendamentos from './ModalRelatorioAgendamentos';
import ModalProcessoSeletivoAdmissao from './ModalProcessoSeletivoAdmissao';
import ModalEnviarWhatsApp from '../../components/Modais/ModalEnviarWhatsApp';
import ModalChatWhatsAppCandidato from '../../components/Modais/ModalChatWhatsAppCandidato';
import ModalConectarWhatsAppQR from '../../components/Modais/ModalConectarWhatsAppQR';
import ModalWhatsAppCentral from '../../components/Modais/ModalWhatsAppCentral';
import ModalGestaoAtendentes from '../../components/Modais/ModalGestaoAtendentes';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import CalendarioAgendamento from './CalendarioAgendamento';
import ContainerFeriadosPontosFacultativos from './ContainerFeriadosPontosFacultativos';
import { obterSessaoWhatsApp } from '../../services/whatsappWebService';
import { getTecnicos } from '../../services/tecnicoService';
import { buscarClimaTangara } from '../../services/climaService';
import './agendamento.css';

export default function GestaoAgendamentoPage() {
  const [agendamentos, setAgendamentos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('calendario'); // 'calendario' | 'tabela'

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
  const filialUsuario = String(curUser.filial || localStorage.getItem("usuario_filial") || "Filial 1").trim();

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  // Estados DRAFT (alterados no formulário)
  const [buscaInput, setBuscaInput] = useState('');
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? 'Todas' : filialUsuario);
  const [filtroStatus, setFiltroStatus] = useState('Todos');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou pressionar Enter)
  const [appliedBusca, setAppliedBusca] = useState('');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? 'Todas' : filialUsuario);
  const [appliedStatus, setAppliedStatus] = useState('Todos');
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');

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
    setAppliedBusca(buscaInput);
    setAppliedFilial(isUserAdmin ? filtroFilial : filialUsuario);
    setAppliedStatus(filtroStatus);
    setAppliedDataInicio(filtroDataInicio);
    setAppliedDataFim(filtroDataFim);
    dispararAnimacaoAmpulheta();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExecutarPesquisa();
    }
  };

  const handleSearchClear = () => {
    setBuscaInput('');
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
    const fPadrao = isUserAdmin ? 'Todas' : filialUsuario;
    setBuscaInput('');
    setFiltroFilial(fPadrao);
    setFiltroStatus('Todos');
    setFiltroDataInicio('');
    setFiltroDataFim('');

    setAppliedBusca('');
    setAppliedFilial(fPadrao);
    setAppliedStatus('Todos');
    setAppliedDataInicio('');
    setAppliedDataFim('');

    dispararAnimacaoAmpulheta();
  };

  const handleStatusPillClick = (st) => {
    setFiltroStatus(st);
    setAppliedStatus(st);
    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedBusca ||
    (isUserAdmin ? appliedFilial !== 'Todas' : false) ||
    appliedStatus !== 'Todos' ||
    appliedDataInicio ||
    appliedDataFim
  );

  // Modais
  const [modalFormOpen, setModalFormOpen] = useState(false);
  const [agendamentoParaEditar, setAgendamentoParaEditar] = useState(null);
  const [modalDetalhesOpen, setModalDetalhesOpen] = useState(false);
  const [agendamentoSelecionado, setAgendamentoSelecionado] = useState(null);
  const [modalConcluirOpen, setModalConcluirOpen] = useState(false);
  const [agendamentoParaConcluir, setAgendamentoParaConcluir] = useState(null);
  const [modalTecnicoOpen, setModalTecnicoOpen] = useState(false);
  const [modalRelatorioOpen, setModalRelatorioOpen] = useState(false);
  const [agendamentoParaProcessoSeletivo, setAgendamentoParaProcessoSeletivo] = useState(null);
  const [tecnicosCadastrados, setTecnicosCadastrados] = useState([]);
  const [itemParaExcluir, setItemParaExcluir] = useState(null);

  // Modal Enviar Notificação WhatsApp
  const [modalWppOpen, setModalWppOpen] = useState(false);
  const [agendamentoParaWpp, setAgendamentoParaWpp] = useState(null);

  // Modais de WhatsApp Web, Atendentes e Chat Ao Vivo do Candidato
  const [modalChatCandidatoOpen, setModalChatCandidatoOpen] = useState(false);
  const [candidatoParaChat, setCandidatoParaChat] = useState(null);
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [modalWhatsAppCentralOpen, setModalWhatsAppCentralOpen] = useState(false);
  const [modalAtendentesOpen, setModalAtendentesOpen] = useState(false);
  const [sessaoWpp, setSessaoWpp] = useState(obterSessaoWhatsApp());

  const handleAbrirWhatsApp = (item) => {
    setAgendamentoParaWpp({
      ...item,
      nomeCandidato: item.clienteNome || item.nomeCandidato || 'Candidato(a)',
      clienteNome: item.clienteNome || item.nomeCandidato || 'Candidato(a)',
      filial: 'BIG MASTER',
      endereco: 'Recursos Humanos - BIG MASTER DA RUA 1',
    });
    setModalWppOpen(true);
  };

  const handleAbrirChatCandidato = (item) => {
    setCandidatoParaChat(item);
    setModalChatCandidatoOpen(true);
  };

  const carregarDados = () => {
    const lista = listarAgendamentos();
    setAgendamentos(lista);
  };

  useEffect(() => {
    carregarDados();

    // Sincroniza com o servidor MySQL em segundo plano
    sincronizarAgendamentosDoServidor().then((res) => {
      if (Array.isArray(res)) setAgendamentos(res);
    });

    // Carrega técnicos para filtros e relatórios
    getTecnicos().then((tecs) => {
      if (Array.isArray(tecs)) setTecnicosCadastrados(tecs);
    });

    const handleAtualizacoes = (e) => {
      if (e.detail && Array.isArray(e.detail.agendamentos)) {
        setAgendamentos(e.detail.agendamentos);
      } else {
        carregarDados();
      }
    };

    const handleTecnicosAtualizados = (e) => {
      if (e.detail && Array.isArray(e.detail)) {
        setTecnicosCadastrados(e.detail);
      }
    };

    const handleStatusWpp = (e) => {
      setSessaoWpp(e.detail || obterSessaoWhatsApp());
    };

    window.addEventListener('agendamentos-atualizados', handleAtualizacoes);
    window.addEventListener('jsa_tecnicos_updated', handleTecnicosAtualizados);
    window.addEventListener('jsa:whatsapp_status_alterado', handleStatusWpp);
    return () => {
      window.removeEventListener('agendamentos-atualizados', handleAtualizacoes);
      window.removeEventListener('jsa_tecnicos_updated', handleTecnicosAtualizados);
      window.removeEventListener('jsa:whatsapp_status_alterado', handleStatusWpp);
    };
  }, []);

  // Relógio em tempo real a cada 10s para reavaliar alertas de prazo (amarelo/vermelho) instantaneamente
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setAgora(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // Relógio ao vivo segundo a segundo e Clima de Tangará da Serra - MT
  const [horaAoVivo, setHoraAoVivo] = useState(() => new Date());
  const [clima, setClima] = useState({
    cidade: 'Tangará da Serra - MT',
    temperatura: 31,
    sensacao: 34,
    umidade: 54,
    condicao: 'Céu Limpo',
    icone: '☀️',
  });

  useEffect(() => {
    // Relógio que atualiza a cada segundo
    const relogioTimer = setInterval(() => {
      setHoraAoVivo(new Date());
    }, 1000);

    // Consulta inicial do clima
    const carregarClima = async () => {
      const dadosClima = await buscarClimaTangara();
      if (dadosClima) setClima(dadosClima);
    };
    carregarClima();

    // Reconsulta o clima a cada 10 minutos
    const climaTimer = setInterval(carregarClima, 10 * 60 * 1000);

    return () => {
      clearInterval(relogioTimer);
      clearInterval(climaTimer);
    };
  }, []);

  const handleSincronizar = async () => {
    setLoading(true);
    toast.info('Sincronizando com o servidor...');
    try {
      const res = await sincronizarAgendamentosDoServidor();
      if (Array.isArray(res)) setAgendamentos(res);
      toast.success('Agendamentos sincronizados com sucesso!');
    } catch (e) {
      toast.error('Erro ao sincronizar com servidor.');
    } finally {
      setLoading(false);
    }
  };

  // Métricas para os KPIs
  const metricas = useMemo(() => {
    const base = calcularMetricasAgendamentos(agendamentos);
    let vencidos = 0;
    let emAlerta = 0;
    agendamentos.forEach((item) => {
      const sp = calcularStatusPrazo(item, agora);
      if (sp.isVencido) vencidos++;
      if (sp.isAlerta) emAlerta++;
    });
    return {
      ...base,
      vencidos,
      emAlerta,
    };
  }, [agendamentos, agora]);

  // Filtragem dos agendamentos
  const agendamentosFiltrados = useMemo(() => {
    return agendamentos.filter((item) => {
      // 1. Busca textual aplicada
      if (appliedBusca.trim()) {
        const b = appliedBusca.toLowerCase().trim();
        const bateu =
          (item.clienteNome && item.clienteNome.toLowerCase().includes(b)) ||
          (item.protocolo && item.protocolo.toLowerCase().includes(b)) ||
          (item.servicoTipo && item.servicoTipo.toLowerCase().includes(b)) ||
          (item.tecnicoResponsavel && item.tecnicoResponsavel.toLowerCase().includes(b)) ||
          (item.clienteTelefone && item.clienteTelefone.toLowerCase().includes(b)) ||
          (item.endereco && item.endereco.toLowerCase().includes(b));
        if (!bateu) return false;
      }

      // 2. Filtro de Filial
      if (!isUserAdmin) {
        if (item.filial && item.filial !== filialUsuario) return false;
      } else if (appliedFilial !== 'Todas' && item.filial !== appliedFilial) {
        return false;
      }

      // 3. Filtro de Status
      if (appliedStatus !== 'Todos') {
        if (appliedStatus === '🚨 Atrasados') {
          const sp = calcularStatusPrazo(item, agora);
          if (!sp.isVencido) return false;
        } else if (appliedStatus === '⚠️ Em Alerta') {
          const sp = calcularStatusPrazo(item, agora);
          if (!sp.isAlerta) return false;
        } else if (appliedStatus === 'Agendado' && !(item.status === 'Agendado' || item.status === 'Reagendado')) {
          return false;
        } else if (appliedStatus !== 'Agendado' && item.status !== appliedStatus) {
          return false;
        }
      }

      // 4. Filtro de Data / Período
      if (appliedDataInicio || appliedDataFim) {
        const dIso = item.dataAgendamento ? String(item.dataAgendamento).slice(0, 10) : '';
        if (appliedDataInicio && dIso && dIso < appliedDataInicio) return false;
        if (appliedDataFim && dIso && dIso > appliedDataFim) return false;
      }

      return true;
    });
  }, [agendamentos, appliedBusca, appliedFilial, appliedStatus, appliedDataInicio, appliedDataFim, isUserAdmin, filialUsuario, agora]);

  // Agrupamento por dia para visão de Calendário
  const agendamentosPorDia = useMemo(() => {
    const grupos = {};
    agendamentosFiltrados.forEach((item) => {
      const dia = item.dataAgendamento || 'Sem Data';
      if (!grupos[dia]) grupos[dia] = [];
      grupos[dia].push(item);
    });

    return Object.entries(grupos).sort(([a], [b]) => a.localeCompare(b));
  }, [agendamentosFiltrados]);

  // Ações de Salvar / Editar / Excluir
  const handleNovoAgendamento = () => {
    setAgendamentoParaEditar(null);
    setModalFormOpen(true);
  };

  const handleEditar = (item) => {
    setAgendamentoParaEditar(item);
    setModalFormOpen(true);
  };

  const handleSalvarAgendamento = async (dados) => {
    if (agendamentoParaEditar) {
      await atualizarAgendamento(dados);
      toast.success(`Agendamento ${dados.protocolo} atualizado com sucesso!`);
    } else {
      await salvarAgendamento(dados);
      toast.success('Novo agendamento registrado com sucesso!');
    }
    setModalFormOpen(false);
    setAgendamentoParaEditar(null);
    carregarDados();
  };

  const handleSalvarProcessoSeletivoDireto = async (agendamentoAtualizado) => {
    await atualizarAgendamento(agendamentoAtualizado);
    setAgendamentoParaProcessoSeletivo(null);
    carregarDados();
  };

  const handleAbrirDetalhes = (item) => {
    setAgendamentoSelecionado(item);
    setModalDetalhesOpen(true);
  };

  const handleMudarStatusRapido = async (item, novoStatus) => {
    if (novoStatus === 'Concluído') {
      setAgendamentoParaConcluir(item);
      setModalConcluirOpen(true);
      return;
    }
    const atualizado = { ...item, status: novoStatus };
    await atualizarAgendamento(atualizado);
    toast.success(`Status de ${item.protocolo} alterado para "${novoStatus}"!`);
    carregarDados();
  };

  const handleConfirmarConclusao = async (dadosConclusao) => {
    if (!agendamentoParaConcluir) return;
    const atualizado = {
      ...agendamentoParaConcluir,
      ...dadosConclusao,
      status: 'Concluído',
    };
    await atualizarAgendamento(atualizado);
    toast.success(`🎉 Atendimento ${agendamentoParaConcluir.protocolo} concluído com sucesso com registro fotográfico e relatório!`);
    setModalConcluirOpen(false);
    setAgendamentoParaConcluir(null);
    carregarDados();
  };

  const handleConfirmarExclusao = async () => {
    if (!itemParaExcluir) return;
    await excluirAgendamento(itemParaExcluir.id);
    toast.info(`Agendamento ${itemParaExcluir.protocolo} removido com sucesso.`);
    setItemParaExcluir(null);
    carregarDados();
  };

  const formatDateBR = (iso) => {
    if (!iso) return '-';
    try {
      const [ano, mes, dia] = iso.slice(0, 10).split('-');
      return `${dia}/${mes}/${ano}`;
    } catch {
      return iso;
    }
  };

  const formatDateTimeBR = (isoOrDate) => {
    if (!isoOrDate) return '-';
    try {
      const d = new Date(isoOrDate);
      if (isNaN(d.getTime())) return '-';
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const ano = d.getFullYear();
      const hora = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dia}/${mes}/${ano} às ${hora}:${min}`;
    } catch {
      return '-';
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Agendado': return 'status-agendado';
      case 'Em Andamento': return 'status-andamento';
      case 'Concluído': return 'status-concluido';
      case 'Cancelado': return 'status-cancelado';
      case 'Reagendado': return 'status-reagendado';
      default: return 'status-agendado';
    }
  };

  const hojeStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="agendamento-page-container">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* HEADER BAR */}
      <div className="agendamento-header">
        <div className="agendamento-title-group">
          <h1>
            <span>📅 Gestão de Agendamento</span>
          </h1>
          <p>Controle de visitas técnicas, manutenções preventivas, chamados e ordens de atendimento</p>
        </div>

        <div className="agendamento-header-actions">
          <button
            type="button"
            className="btn-agd-secondary"
            onClick={handleSincronizar}
            disabled={loading}
            title="Sincronizar dados com o banco de dados MySQL"
          >
            <span>🔄</span> {loading ? 'Sincronizando...' : 'Sincronizar'}
          </button>

          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalTecnicoOpen(true)}
            title="Cadastrar novo técnico na equipe"
          >
            <span>👨‍🔧</span> Cadastrar Técnico
          </button>

          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalRelatorioOpen(true)}
            title="Gerar relatório consolidado de todos os serviços (pendentes, em andamento, concluídos, cancelados)"
            style={{ color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' }}
          >
            <span>📊</span> Gerar Relatório
          </button>

          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalWhatsAppCentralOpen(true)}
            title="Abrir a interface completa do WhatsApp Web no sistema para conversar e disparar mensagens aos candidatos"
            style={{
              borderColor: 'rgba(37, 211, 102, 0.6)',
              color: '#ffffff',
              background: 'linear-gradient(135deg, #00a884 0%, #128c7e 100%)',
              fontWeight: 800,
              boxShadow: '0 4px 14px rgba(0, 168, 132, 0.4)',
            }}
          >
            <span>💬</span> WhatsApp Central & Bot
          </button>

          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalConectarQROpen(true)}
            title={sessaoWpp?.conectada ? `WhatsApp conectado (${sessaoWpp.numero || 'Seu Número'})` : 'Conectar seu WhatsApp via QR Code'}
            style={{
              borderColor: sessaoWpp?.conectada ? 'rgba(37, 211, 102, 0.5)' : 'rgba(56, 189, 248, 0.4)',
              color: sessaoWpp?.conectada ? '#25d366' : '#38bdf8',
              background: sessaoWpp?.conectada ? 'rgba(37, 211, 102, 0.12)' : 'rgba(56, 189, 248, 0.08)',
            }}
          >
            <span>{sessaoWpp?.conectada ? '🟢' : '📲'}</span>{' '}
            {sessaoWpp?.conectada ? 'WhatsApp Conectado' : 'Conectar WhatsApp (QR)'}
          </button>

          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalAtendentesOpen(true)}
            title="Cadastrar e gerenciar atendentes de WhatsApp autorizados"
          >
            <span>👥</span> Atendentes
          </button>

          <button
            type="button"
            className="btn-agd-primary"
            onClick={handleNovoAgendamento}
            title="Criar novo agendamento de visita ou atendimento"
          >
            <span>➕</span> Novo Agendamento
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="agendamento-kpi-grid">
        <div className="agd-kpi-card kpi-total">
          <div className="agd-kpi-icon">📊</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Total Geral</span>
            <span className="agd-kpi-val">{metricas.total}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-hoje">
          <div className="agd-kpi-icon">⚡</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Hoje</span>
            <span className="agd-kpi-val" style={{ color: '#818cf8' }}>{metricas.hoje}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-pendente">
          <div className="agd-kpi-icon">📅</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Agendados</span>
            <span className="agd-kpi-val" style={{ color: '#38bdf8' }}>{metricas.agendados}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-andamento">
          <div className="agd-kpi-icon">⏳</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Em Andamento</span>
            <span className="agd-kpi-val" style={{ color: '#fbbf24' }}>{metricas.emAndamento}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-andamento" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
          <div className="agd-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fde047' }}>⚠️</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label" style={{ color: '#fde047' }}>Em Alerta</span>
            <span className="agd-kpi-val" style={{ color: '#fde047' }}>{metricas.emAlerta}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-cancelado" style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}>
          <div className="agd-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5' }}>🚨</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label" style={{ color: '#fca5a5' }}>Prazo Vencido</span>
            <span className="agd-kpi-val" style={{ color: '#f87171' }}>{metricas.vencidos}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-concluido">
          <div className="agd-kpi-icon">✅</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Concluídos</span>
            <span className="agd-kpi-val" style={{ color: '#34d399' }}>{metricas.concluidos}</span>
          </div>
        </div>

        <div className="agd-kpi-card kpi-cancelado">
          <div className="agd-kpi-icon">❌</div>
          <div className="agd-kpi-info">
            <span className="agd-kpi-label">Cancelados</span>
            <span className="agd-kpi-val" style={{ color: '#f87171' }}>{metricas.cancelados}</span>
          </div>
        </div>

        {/* CONTAINER AO LADO DE CANCELADOS: DATA, HORA E TEMPERATURA DE TANGARÁ DA SERRA - MT */}
        <div className="agd-kpi-card kpi-clima" style={{ minWidth: '280px' }}>
          <div className="agd-kpi-icon" title={clima.condicao || 'Clima Atual'}>
            {clima.icone || '☀️'}
          </div>
          <div className="agd-kpi-info" style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <span className="agd-kpi-label" style={{ color: '#38bdf8', fontSize: '0.74rem', fontWeight: 800 }}>
                📍 Tangará da Serra - MT
              </span>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'capitalize' }}>
                {clima.condicao || 'Céu Limpo'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
              <span className="agd-kpi-val" style={{ color: '#f8fafc', fontSize: '1.5rem', fontWeight: 800 }}>
                {clima.temperatura !== undefined && clima.temperatura !== null ? `${clima.temperatura}°C` : '31°C'}
              </span>
              <span style={{ fontSize: '0.92rem', color: '#38bdf8', fontWeight: 700, fontFamily: 'monospace' }}>
                🕒 {horaAoVivo.toLocaleTimeString('pt-BR')}
              </span>
              <span style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                📅 {horaAoVivo.toLocaleDateString('pt-BR')}
              </span>
            </div>

            {clima.umidade !== undefined && (
              <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                Umidade: {clima.umidade}% {clima.sensacao ? `• Sensação: ${clima.sensacao}°C` : ''}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CONTAINER DE FERIADOS DECORRENTES E PONTOS FACULTATIVOS (CALCULADO PARA TODOS OS ANOS COM TEMAS FESTIVOS) */}
      <ContainerFeriadosPontosFacultativos
        onSelectData={(dataIso) => {
          setFiltroPeriodo('Todos');
          setBusca(dataIso);
        }}
      />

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

          {/* Alternância de Visualização */}
          <div className="agd-view-switch" style={{ marginLeft: '6px' }}>
            <button
              type="button"
              className={`agd-view-btn ${viewMode === 'tabela' ? 'active' : ''}`}
              onClick={() => setViewMode('tabela')}
              title="Visualizar em Tabela"
            >
              📋 Tabela
            </button>
            <button
              type="button"
              className={`agd-view-btn ${viewMode === 'calendario' ? 'active' : ''}`}
              onClick={() => setViewMode('calendario')}
              title="Visualizar em Agenda / Calendário"
            >
              📅 Agenda
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="prevencao-filter-badge-info">
            📊 <strong>{agendamentosFiltrados.length}</strong> de <strong>{agendamentos.length}</strong> agendamentos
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
                placeholder="Pesquisar por Cliente, Protocolo, Serviço, Técnico, Telefone..."
                value={buscaInput}
                onChange={(e) => setBuscaInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="prevencao-search-input"
                title="Digite termos de busca e clique em PESQUISAR (ou pressione Enter)"
              />
              {(buscaInput || appliedBusca) && (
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
              title="Pesquisar agendamentos e aplicar os filtros selecionados (ou pressione Enter)"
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
                <option value="Todas">🏢 Todas as Filiais</option>
                {FILIAIS.map((f) => (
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

            {/* Filtro por Status */}
            <select
              className="prevencao-filter-select"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              title="Filtrar por Status"
            >
              <option value="Todos">📋 Todos os Status</option>
              {['Agendado', 'Em Andamento', '⚠️ Em Alerta', '🚨 Atrasados', 'Concluído', 'Cancelado'].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Linha 2: Filtros por Data / Período e Ações */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                📅 Período:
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
                title="Agendamentos de hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('7dias')}
                title="Próximos 7 dias"
              >
                7 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('30dias')}
                title="Próximos 30 dias"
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

      {/* Status Pills de Acesso Rápido */}
      <div className="agd-status-pills" style={{ marginBottom: '16px' }}>
        <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Status:</span>
        {['Todos', 'Agendado', 'Em Andamento', '⚠️ Em Alerta', '🚨 Atrasados', 'Concluído', 'Cancelado'].map((st) => (
          <button
            key={st}
            type="button"
            className={`agd-pill ${appliedStatus === st ? 'active' : ''}`}
            onClick={() => handleStatusPillClick(st)}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Conteúdo Principal ou Animação da Ampulheta */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Agendamentos...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Sincronizando SLA, rotas e agendamentos com base nos filtros...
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
        <>

      {/* VIEW: TABELA */}
      {viewMode === 'tabela' && (
        <div className="agendamento-table-wrapper">
          {agendamentosFiltrados.length === 0 ? (
            <div className="agd-empty-state">
              <div className="agd-empty-icon">📅</div>
              <h3>Nenhum agendamento encontrado</h3>
              <p>Não há agendamentos que correspondam aos filtros selecionados.</p>
              <button type="button" className="btn-agd-primary" onClick={handleNovoAgendamento}>
                ➕ Criar Primeiro Agendamento
              </button>
            </div>
          ) : (
            <table className="agd-table">
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Cliente / Solicitante</th>
                  <th>Serviço</th>
                  <th>Filial</th>
                  <th>Data & Horário Início</th>
                  <th>Data & Horário Prazo (SLA)</th>
                  <th>Técnico</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Ações Rápidas</th>
                </tr>
              </thead>
              <tbody>
                {agendamentosFiltrados.map((item) => {
                  const isHoje = item.dataAgendamento === hojeStr;
                  const statusPrazo = calcularStatusPrazo(item, agora);
                  const rowClass = statusPrazo.classe === 'agd-container-vermelho'
                    ? 'agd-row-vermelho'
                    : statusPrazo.classe === 'agd-container-amarelo'
                    ? 'agd-row-amarelo'
                    : '';

                  // Prazo relatado atingido/ultrapassado
                  let prazoDate = null;
                  if (item.prazoEstimado) {
                    prazoDate = new Date(item.prazoEstimado);
                  } else if (item.dataAgendamento) {
                    const hora = item.horario || '18:00';
                    prazoDate = new Date(`${item.dataAgendamento}T${hora}:00`);
                  }
                  const prazoRelatadoAtingido = prazoDate ? agora.getTime() >= prazoDate.getTime() : false;
                  // O botão concluir SOMENTE após o prazo relatado (e não concluído/cancelado)
                  const podeConcluir = (item.status !== 'Concluído' && item.status !== 'Cancelado') && prazoRelatadoAtingido;

                  return (
                    <tr key={item.id} className={rowClass}>
                      {/* Protocolo */}
                      <td>
                        <span
                          style={{
                            fontFamily: 'monospace',
                            fontWeight: 700,
                            color: '#38bdf8',
                            cursor: 'pointer',
                          }}
                          onClick={() => handleAbrirDetalhes(item)}
                          title="Clique para ver ficha completa"
                        >
                          {item.protocolo}
                        </span>
                      </td>

                      {/* Cliente */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <strong style={{ color: '#f8fafc' }}>{item.clienteNome}</strong>
                          {item.clienteTelefone && (
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                              📞 {item.clienteTelefone}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Serviço */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{item.servicoTipo}</span>
                          {item.candidatoApto && (
                            <span style={{ fontSize: '10.5px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, width: 'fit-content' }}>
                              ✅ Apto (RH Admissão)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Filial */}
                      <td>
                        <span style={{ color: '#cbd5e1', fontSize: '0.84rem' }}>{item.filial}</span>
                      </td>

                      {/* Data & Horário Início */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontWeight: 600, color: isHoje ? '#818cf8' : '#e2e8f0', fontSize: '0.86rem' }}>
                            📅 {formatDateBR(item.dataAgendamento)} às {item.horario || '09:00'}
                          </span>
                          <span style={{ color: '#94a3b8', fontSize: '0.76rem' }}>
                            Turno: {item.turno || 'Manhã'} {isHoje && <span className="agd-day-tag-hoje" style={{ marginLeft: '4px' }}>Hoje</span>}
                          </span>
                        </div>
                      </td>

                      {/* Data & Horário Prazo / SLA */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.84rem', color: statusPrazo.isVencido ? '#f87171' : statusPrazo.isAlerta ? '#fbbf24' : '#38bdf8' }}>
                            ⏱️ {prazoDate ? formatDateTimeBR(prazoDate) : '-'}
                          </span>
                          <div>
                            {item.status === 'Concluído' ? (
                              <span style={{ color: '#34d399', fontSize: '0.78rem', fontWeight: 700 }}>
                                ✔️ Concluído
                              </span>
                            ) : statusPrazo.isVencido ? (
                              <span className="agd-badge-prazo-vermelho" title={statusPrazo.texto}>
                                {statusPrazo.badge}
                              </span>
                            ) : statusPrazo.isAlerta ? (
                              <span className="agd-badge-prazo-amarelo" title={statusPrazo.texto}>
                                {statusPrazo.badge}
                              </span>
                            ) : (
                              <span className="agd-badge-prazo-normal" style={{ fontSize: '0.74rem' }}>
                                {statusPrazo.texto}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Técnico */}
                      <td>
                        <span style={{ color: '#34d399', fontWeight: 600, fontSize: '0.84rem' }}>
                          👤 {item.tecnicoResponsavel || 'Técnico JSA'}
                        </span>
                      </td>

                      {/* Status */}
                      <td>
                        <span className={`agd-badge-status ${getStatusBadgeClass(item.status)}`}>
                          ● {item.status}
                        </span>
                      </td>

                      {/* Ações */}
                      <td>
                        <div className="agd-actions-cell" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '5px' }}>
                          {/* 1. Botão EDITAR */}
                          <button
                            type="button"
                            className="btn-agd-action-labeled btn-agd-edit"
                            onClick={() => handleEditar(item)}
                            title="Editar este agendamento"
                          >
                            ✏️ Editar
                          </button>

                          {/* 2. Botão CONCLUIR */}
                          {item.status !== 'Concluído' ? (
                            <button
                              type="button"
                              className="btn-agd-action-labeled btn-agd-complete"
                              onClick={() => {
                                setAgendamentoParaConcluir(item);
                                setModalConcluirOpen(true);
                              }}
                              title="Concluir Atendimento (Registrar fotos e relatório final)"
                            >
                              ✅ Concluir
                            </button>
                          ) : (
                            <span className="agd-completed-tag" title="Agendamento já concluído">
                              ✔️ Concluído
                            </span>
                          )}

                          {/* 3. Botão EXCLUIR */}
                          <button
                            type="button"
                            className="btn-agd-action-labeled btn-agd-delete"
                            onClick={() => setItemParaExcluir(item)}
                            title="Excluir este agendamento"
                          >
                            🗑️ Excluir
                          </button>

                          {/* Ações Secundárias / Detalhes */}
                          <button
                            type="button"
                            className="btn-agd-action"
                            onClick={() => handleAbrirDetalhes(item)}
                            title="Ver Detalhes / Ficha Completa"
                          >
                            👁️
                          </button>

                          {/* Processo Seletivo / Anexar Documentos */}
                          <button
                            type="button"
                            className="btn-agd-action"
                            onClick={() => setAgendamentoParaProcessoSeletivo(item)}
                            title="Abrir Processo Seletivo (Anexar Documentos do Candidato)"
                            style={{
                              color: item.candidatoApto ? '#34d399' : '#38bdf8',
                              background: item.candidatoApto ? 'rgba(16, 185, 129, 0.12)' : 'rgba(56, 189, 248, 0.12)',
                              border: `1px solid ${item.candidatoApto ? 'rgba(16, 185, 129, 0.35)' : 'rgba(56, 189, 248, 0.35)'}`,
                            }}
                          >
                            🎓
                          </button>

                          {/* Notificação WhatsApp */}
                          <button
                            type="button"
                            className="btn-agd-action btn-action-wpp"
                            onClick={() => handleAbrirWhatsApp(item)}
                            title="Enviar Confirmação Manual de Entrevista no WhatsApp"
                          >
                            📲
                          </button>

                          {/* Chat WhatsApp Web em Tempo Real */}
                          <button
                            type="button"
                            className="btn-agd-action"
                            onClick={() => handleAbrirChatCandidato(item)}
                            title="Abrir Chat WhatsApp Web em tempo real (conversa individual deste candidato)"
                            style={{
                              color: '#25d366',
                              background: 'rgba(37, 211, 102, 0.12)',
                              border: '1px solid rgba(37, 211, 102, 0.35)',
                            }}
                          >
                            💬
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* VIEW: CALENDÁRIO & AGENDA INTERATIVO */}
      {viewMode === 'calendario' && (
        <CalendarioAgendamento
          agendamentos={agendamentosFiltrados}
          agora={agora}
          onNovoAgendamento={(dataPreenchida, horaPreenchida) => {
            setAgendamentoParaEditar({
              dataAgendamento: dataPreenchida,
              horario: horaPreenchida || '09:00',
              status: 'Agendado',
              filial: filtroFilial !== 'Todas' ? filtroFilial : 'Filial 1',
            });
            setModalFormOpen(true);
          }}
          onEditarAgendamento={(item) => handleEditar(item)}
          onAbrirDetalhes={(item) => handleAbrirDetalhes(item)}
          onConcluirAgendamento={(item) => {
            setAgendamentoParaConcluir(item);
            setModalConcluirOpen(true);
          }}
          onAbrirWhatsApp={(item) => handleAbrirWhatsApp(item)}
          onProcessoSeletivo={(item) => setAgendamentoParaProcessoSeletivo(item)}
          onExcluir={(item) => setItemParaExcluir(item)}
        />
      )}
      </>
      )}

      {/* MODAL FORM (NOVO / EDITAR) */}
      <ModalAgendamentoForm
        isOpen={modalFormOpen}
        onClose={() => {
          setModalFormOpen(false);
          setAgendamentoParaEditar(null);
        }}
        onSave={handleSalvarAgendamento}
        agendamentoParaEditar={agendamentoParaEditar}
      />

      {/* MODAL DETALHES / FICHA */}
      <ModalDetalhesAgendamento
        isOpen={modalDetalhesOpen}
        onClose={() => {
          setModalDetalhesOpen(false);
          setAgendamentoSelecionado(null);
        }}
        agendamento={agendamentoSelecionado}
        onEdit={(item) => {
          setModalDetalhesOpen(false);
          handleEditar(item);
        }}
        onAbrirProcessoSeletivo={(item) => {
          setModalDetalhesOpen(false);
          setAgendamentoParaProcessoSeletivo(item);
        }}
      />

      {/* MODAL PROCESSO SELETIVO & ANEXO DE DOCUMENTOS DE ADMISSÃO */}
      <ModalProcessoSeletivoAdmissao
        isOpen={Boolean(agendamentoParaProcessoSeletivo)}
        onClose={() => setAgendamentoParaProcessoSeletivo(null)}
        agendamentoOriginal={agendamentoParaProcessoSeletivo}
        onSalvarCompleto={handleSalvarProcessoSeletivoDireto}
      />

      {/* MODAL CONCLUIR ATENDIMENTO (RELATO OBRIGATÓRIO + FOTOS ANTES E DEPOIS) */}
      <ModalConcluirAgendamento
        isOpen={modalConcluirOpen}
        onClose={() => {
          setModalConcluirOpen(false);
          setAgendamentoParaConcluir(null);
        }}
        agendamento={agendamentoParaConcluir}
        onConfirm={handleConfirmarConclusao}
      />

      {/* MODAL CONFIRMAÇÃO DE EXCLUSÃO */}
      {itemParaExcluir && (
        <div className="agd-modal-backdrop" onClick={() => setItemParaExcluir(null)}>
          <div className="agd-modal-container" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="agd-modal-header">
              <h2 style={{ color: '#f87171' }}>🗑️ Confirmar Exclusão</h2>
              <button
                type="button"
                className="agd-modal-close"
                onClick={() => setItemParaExcluir(null)}
              >
                ✕
              </button>
            </div>
            <div className="agd-modal-body">
              <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.95rem' }}>
                Tem certeza que deseja excluir o agendamento{' '}
                <strong style={{ color: '#38bdf8' }}>{itemParaExcluir.protocolo}</strong> de{' '}
                <strong>{itemParaExcluir.clienteNome}</strong>?
              </p>
              <p style={{ margin: '8px 0 0 0', color: '#94a3b8', fontSize: '0.84rem' }}>
                Esta ação removerá o agendamento permanentemente.
              </p>
            </div>
            <div className="agd-modal-footer">
              <button
                type="button"
                className="btn-agd-secondary"
                onClick={() => setItemParaExcluir(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-agd-primary"
                style={{ background: '#dc2626', borderColor: '#ef4444' }}
                onClick={handleConfirmarExclusao}
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CADASTRAR TÉCNICO */}
      <ModalCadastroTecnico
        isOpen={modalTecnicoOpen}
        onClose={() => setModalTecnicoOpen(false)}
      />

      {/* MODAL RELATÓRIO GERAL DE SERVIÇOS */}
      <ModalRelatorioAgendamentos
        isOpen={modalRelatorioOpen}
        onClose={() => setModalRelatorioOpen(false)}
        agendamentos={agendamentos}
        tecnicos={tecnicosCadastrados}
      />

      {/* MODAL GLOBAL PARA ENVIAR NOTIFICAÇÃO NO WHATSAPP */}
      <ModalEnviarWhatsApp
        isOpen={modalWppOpen}
        onClose={() => {
          setModalWppOpen(false);
          setAgendamentoParaWpp(null);
        }}
        destinatario={agendamentoParaWpp}
        tipoInicial="entrevista"
      />

      {/* MODAL CHAT WHATSAPP AO VIVO DO CANDIDATO (TEMPO REAL) */}
      <ModalChatWhatsAppCandidato
        isOpen={modalChatCandidatoOpen}
        onClose={() => {
          setModalChatCandidatoOpen(false);
          setCandidatoParaChat(null);
        }}
        candidato={candidatoParaChat}
      />

      {/* MODAL CONECTAR WHATSAPP PESSOAL VIA QR CODE */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          setSessaoWpp(obterSessaoWhatsApp());
        }}
      />

      {/* MODAL GESTÃO DE ATENDENTES DE WHATSAPP */}
      <ModalGestaoAtendentes
        isOpen={modalAtendentesOpen}
        onClose={() => setModalAtendentesOpen(false)}
      />

      {/* MODAL DA INTERFACE COMPLETA DO WHATSAPP WEB NO SISTEMA */}
      <ModalWhatsAppCentral
        isOpen={modalWhatsAppCentralOpen}
        onClose={() => setModalWhatsAppCentralOpen(false)}
      />
    </div>
  );
}
