// src/pages/RecursosHumanos/RecursosHumanosPage.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarColaboradores,
  salvarColaborador,
  excluirColaborador,
  listarSetores,
  salvarSetor,
  excluirSetor,
  listarFuncoes,
  salvarFuncao,
  excluirFuncao,
  listarCargos,
  salvarCargo,
  excluirCargo,
} from '../../services/recursosHumanosService';
import ModalCadastrarColaborador from './ModalCadastrarColaborador';
import ModalCadastrarSetor from './ModalCadastrarSetor';
import ModalCadastrarFuncao from './ModalCadastrarFuncao';
import ModalCadastrarCargo from './ModalCadastrarCargo';
import ModalControlePresenca from './ModalControlePresenca';
import ModalFolhaPonto from './ModalFolhaPonto';
import ModalControleDiaria from './ModalControleDiaria';
import ModalReciboDiaria from './ModalReciboDiaria';
import ModalLancarAtestado from './ModalLancarAtestado';
import ModalInserirModalidade from './ModalInserirModalidade';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import PainelAdmissaoDigital from './PainelAdmissaoDigital';
import ModalGerarConviteAdmissao from './ModalGerarConviteAdmissao';
import ModalConectarWhatsAppQR from '../../components/Modais/ModalConectarWhatsAppQR';
import ModalWhatsAppCentral from '../../components/Modais/ModalWhatsAppCentral';
import ModalPortalWhatsAppWeb from '../../components/Modais/ModalPortalWhatsAppWeb';
import { obterSessaoWhatsApp } from '../../services/whatsappWebService';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './recursosHumanos.css';

export default function RecursosHumanosPage() {
  const [colaboradores, setColaboradores] = useState([]);
  const [setores, setSetores] = useState([]);
  const [funcoes, setFuncoes] = useState([]);
  const [cargos, setCargos] = useState([]);

  // Estados dos Modais de Cadastro / Edição
  const [modalColaboradorAberto, setModalColaboradorAberto] = useState(false);
  const [colaboradorEdicao, setColaboradorEdicao] = useState(null);

  const [modalSetorAberto, setModalSetorAberto] = useState(false);
  const [setorEdicao, setSetorEdicao] = useState(null);

  const [modalFuncaoAberto, setModalFuncaoAberto] = useState(false);
  const [funcaoEdicao, setFuncaoEdicao] = useState(null);

  const [modalCargoAberto, setModalCargoAberto] = useState(false);
  const [cargoEdicao, setCargoEdicao] = useState(null);

  // Estados de entidades recém criadas (para auto-seleção no formulário de colaborador sem perda de foco)
  const [ultimoSetorCriado, setUltimoSetorCriado] = useState(null);
  const [ultimaFuncaoCriada, setUltimaFuncaoCriada] = useState(null);
  const [ultimoCargoCriado, setUltimoCargoCriado] = useState(null);

  // Modal de Folha de Ponto e Controle de Presença
  const [modalControlePresencaAberto, setModalControlePresencaAberto] = useState(false);
  const [modalFolhaPontoAberto, setModalFolhaPontoAberto] = useState(false);
  const [colaboradorFolhaPonto, setColaboradorFolhaPonto] = useState(null);

  // Modal de Controle de Diária e Recibo
  const [modalDiariaAberto, setModalDiariaAberto] = useState(false);
  const [modalReciboAberto, setModalReciboAberto] = useState(false);
  const [diariaSelecionadaRecibo, setDiariaSelecionadaRecibo] = useState(null);

  // Modal de Lançar / Inserir Atestado
  const [modalAtestadoAberto, setModalAtestadoAberto] = useState(false);
  const [colaboradorAtestado, setColaboradorAtestado] = useState(null);

  // Modal de Inserir Modalidade (Advertência, Suspensão, Aviso Prévio, Desligamento)
  const [modalModalidadeAberto, setModalModalidadeAberto] = useState(false);
  const [colaboradorModalidade, setColaboradorModalidade] = useState(null);

  // Modal de Admissão Digital (Convite & Cadastro de Candidato)
  const [modalAdmissaoDigitalOpen, setModalAdmissaoDigitalOpen] = useState(false);
  const [admissaoRefreshKey, setAdmissaoRefreshKey] = useState(0);

  // Modal de Confirmação de Exclusão
  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    tipo: null, // 'colaborador', 'setor', 'funcao', 'cargo'
    item: null,
  });

  // Modal Conectar WhatsApp do Usuário (QR Code) e Central de Atendimento
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [modalWhatsAppCentralOpen, setModalWhatsAppCentralOpen] = useState(false);
  const [modalPortalOpen, setModalPortalOpen] = useState(false);
  const [sessaoWpp, setSessaoWpp] = useState(obterSessaoWhatsApp());

  useEffect(() => {
    const handleStatus = (e) => setSessaoWpp(e.detail || obterSessaoWhatsApp());
    window.addEventListener('jsa:whatsapp_status_alterado', handleStatus);
    return () => window.removeEventListener('jsa:whatsapp_status_alterado', handleStatus);
  }, []);

  // Filtros e Visualização
  const [abaAtiva, setAbaAtiva] = useState('colaboradores'); // 'colaboradores', 'setores', 'funcoes_cargos'
  const [modoVisual, setModoVisual] = useState('cards'); // 'cards' ou 'tabela'
  const [buscaInput, setBuscaInput] = useState('');
  const [appliedBusca, setAppliedBusca] = useState('');
  const [buscaSetor, setBuscaSetor] = useState('');
  const [filtroSetor, setFiltroSetor] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('');

  // Carregamento de dados
  const carregarDados = () => {
    setColaboradores(listarColaboradores());
    setSetores(listarSetores());
    setFuncoes(listarFuncoes());
    setCargos(listarCargos());
  };

  useEffect(() => {
    carregarDados();
  }, []);

  // Handlers para Abertura dos 4 Modais Principais
  const handleAbrirCadastrarColaborador = () => {
    setColaboradorEdicao(null);
    setModalColaboradorAberto(true);
  };

  const handleAbrirEditarColaborador = (c) => {
    setColaboradorEdicao(c);
    setModalColaboradorAberto(true);
  };

  const handleAbrirCadastrarSetor = () => {
    setSetorEdicao(null);
    setModalSetorAberto(true);
  };

  const handleAbrirEditarSetor = (s) => {
    setSetorEdicao(s);
    setModalSetorAberto(true);
  };

  const handleAbrirCadastrarFuncao = () => {
    setFuncaoEdicao(null);
    setModalFuncaoAberto(true);
  };

  const handleAbrirEditarFuncao = (f) => {
    setFuncaoEdicao(f);
    setModalFuncaoAberto(true);
  };

  const handleAbrirCadastrarCargo = () => {
    setCargoEdicao(null);
    setModalCargoAberto(true);
  };

  const handleAbrirEditarCargo = (cg) => {
    setCargoEdicao(cg);
    setModalCargoAberto(true);
  };

  const handleAbrirFolhaPonto = (colab = null) => {
    setColaboradorFolhaPonto(colab);
    setModalFolhaPontoAberto(true);
  };

  const handleAbrirLancarAtestado = (colab = null) => {
    setColaboradorAtestado(colab);
    setModalAtestadoAberto(true);
  };

  const handleAbrirInserirModalidade = (colab = null) => {
    setColaboradorModalidade(colab);
    setModalModalidadeAberto(true);
  };

  // Handlers de Salvamento
  const handleSalvarColaborador = (dados) => {
    salvarColaborador(dados);
    carregarDados();
  };

  const handleSalvarSetor = (dados) => {
    const salvo = salvarSetor(dados);
    carregarDados();
    if (salvo) setUltimoSetorCriado(salvo);
    return salvo;
  };

  const handleSalvarFuncao = (dados) => {
    const salvo = salvarFuncao(dados);
    carregarDados();
    if (salvo) setUltimaFuncaoCriada(salvo);
    return salvo;
  };

  const handleSalvarCargo = (dados) => {
    const salvo = salvarCargo(dados);
    carregarDados();
    if (salvo) setUltimoCargoCriado(salvo);
    return salvo;
  };

  // Handlers de Exclusão com Modal do Sistema
  const solicitarExclusao = (tipo, item) => {
    setModalConfirmacao({
      isOpen: true,
      tipo,
      item,
    });
  };

  const confirmarExclusao = () => {
    const { tipo, item } = modalConfirmacao;
    if (!item?.id) return;

    if (tipo === 'colaborador') {
      excluirColaborador(item.id);
      toast.info(`Colaborador "${item.nome}" removido.`);
    } else if (tipo === 'setor') {
      excluirSetor(item.id);
      toast.info(`Setor "${item.nome}" removido.`);
    } else if (tipo === 'funcao') {
      excluirFuncao(item.id);
      toast.info(`Função "${item.nome}" removida.`);
    } else if (tipo === 'cargo') {
      excluirCargo(item.id);
      toast.info(`Cargo "${item.nome}" removido.`);
    }

    carregarDados();
    setModalConfirmacao({ isOpen: false, tipo: null, item: null });
  };

  // Métricas
  const totalColaboradores = colaboradores.length;
  const totalAtivos = colaboradores.filter((c) => c.status === 'Ativo').length;
  const totalFerias = colaboradores.filter((c) => c.status === 'Em Férias').length;
  const totalSetores = setores.length;
  const totalFuncoes = funcoes.length;
  const totalCargos = cargos.length;

  // Filtragem de Colaboradores
  const colaboradoresFiltrados = useMemo(() => {
    return colaboradores.filter((c) => {
      const q = appliedBusca.toLowerCase().trim();
      const matchBusca =
        !appliedBusca ||
        (c.nome && c.nome.toLowerCase().includes(q)) ||
        (c.matricula && c.matricula.toLowerCase().includes(q)) ||
        (c.cpf && c.cpf.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q));

      const matchSetor = !filtroSetor || c.setor === filtroSetor;
      const matchStatus = !filtroStatus || c.status === filtroStatus;

      return matchBusca && matchSetor && matchStatus;
    });
  }, [colaboradores, appliedBusca, filtroSetor, filtroStatus]);

  // Contagem de colaboradores por setor
  const colaboradoresPorSetor = useMemo(() => {
    const mapa = {};
    colaboradores.forEach((c) => {
      if (c.setor) {
        mapa[c.setor] = (mapa[c.setor] || 0) + 1;
      }
    });
    return mapa;
  }, [colaboradores]);

  // Filtragem de Setores (com busca local)
  const setoresFiltrados = useMemo(() => {
    if (!buscaSetor.trim()) return setores;
    const q = buscaSetor.toLowerCase().trim();
    return setores.filter((s) => (
      (s.nome && s.nome.toLowerCase().includes(q)) ||
      (s.sigla && s.sigla.toLowerCase().includes(q)) ||
      (s.gestor && s.gestor.toLowerCase().includes(q)) ||
      (s.descricao && s.descricao.toLowerCase().includes(q)) ||
      (s.ramal && s.ramal.includes(q))
    ));
  }, [setores, buscaSetor]);

  return (
    <div className="rh-container">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* CABEÇALHO COM OS 4 BOTÕES PRINCIPAIS */}
      <div className="rh-header">
        <div className="rh-header-title">
          <span style={{ fontSize: '36px' }}>👥</span>
          <div>
            <h1>
              Recursos Humanos • Big Master{' '}
              <span
                style={{
                  display: 'inline-block',
                  marginLeft: '8px',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  background: 'rgba(16, 185, 129, 0.18)',
                  border: '1px solid rgba(52, 211, 153, 0.5)',
                  color: '#34d399',
                  verticalAlign: 'middle',
                }}
              >
                📅 Escala 5x2 • Seg a Sex (40h/sem • 200h/mês)
              </span>
            </h1>
            <p>Gestão completa de quadro de colaboradores, setores, cargos, funções e ponto na nova Escala 5x2.</p>
          </div>
        </div>

        {/* 3 BOTÕES PRINCIPAIS CONCENTRADOS E PROFISSIONAIS */}
        <div className="rh-actions-group">
          {/* 1. Cadastrar Colaborador (com criação direta de Setor, Cargo e Função embutida no modal) */}
          <button
            type="button"
            className="rh-action-btn colaborador"
            onClick={handleAbrirCadastrarColaborador}
            title="Cadastrar novo colaborador (com acesso direto para cadastrar Setor, Cargo e Função)"
          >
            <span>👤</span> Cadastrar Colaborador
          </button>

          {/* 2. Controle de Presença (com acesso direto a Folha Ponto e Controle de Diária no modal) */}
          <button
            type="button"
            className="rh-action-btn presenca"
            onClick={() => setModalControlePresencaAberto(true)}
            title="Controle de presença dos funcionários (inclui Folha Ponto e Controle de Diária)"
          >
            <span>📅</span> Controle de Presença
          </button>

          {/* 3. Inserir Modalidade (com acesso direto a Lançamento de Atestado no modal) */}
          <button
            type="button"
            className="rh-action-btn modalidade"
            onClick={() => handleAbrirInserirModalidade(null)}
            title="Inserir modalidade trabalhista e disciplinar (inclui Lançamento de Atestado)"
          >
            <span>⚖️</span> Inserir Modalidade
          </button>

          {/* 4. Admissão Digital (com link móvel seguro para candidatos) */}
          <button
            type="button"
            className="rh-action-btn admissao"
            onClick={() => {
              setAbaAtiva('admissao');
              setModalAdmissaoDigitalOpen(true);
            }}
            title="Módulo de Admissão Digital: gere links temporários e valide documentos de candidatos pelo celular"
          >
            <span>📲</span> Admissão Digital
          </button>

          {/* 5. Central WhatsApp Web & Bot de Automação para Candidatos */}
          <button
            type="button"
            className="rh-action-btn whatsapp-central"
            onClick={() => setModalWhatsAppCentralOpen(true)}
            title="Abrir a interface completa do WhatsApp Web no sistema para conversar e disparar mensagens aos candidatos"
            style={{
              background: 'linear-gradient(135deg, #00a884 0%, #128c7e 100%)',
              border: '1.5px solid #25d366',
              boxShadow: '0 4px 14px rgba(0, 168, 132, 0.4)',
              color: '#ffffff',
            }}
          >
            <span>💬</span> WhatsApp Central & Bot
          </button>

          {/* 6. Conectar WhatsApp (QR Code para envio com o próprio número do usuário) */}
          <button
            type="button"
            className={`rh-action-btn whatsapp-qr ${sessaoWpp?.conectada ? 'conectado' : ''}`}
            onClick={() => setModalConectarQROpen(true)}
            title={
              sessaoWpp?.conectada
                ? `WhatsApp conectado (${sessaoWpp.numero}) - Disparos saem pelo seu próprio número`
                : 'Conectar WhatsApp via QR Code para vincular seu próprio número aos disparos'
            }
          >
            <span>{sessaoWpp?.conectada ? '🟢' : '📲'}</span>{' '}
            {sessaoWpp?.conectada ? 'WhatsApp Conectado' : 'Conectar WhatsApp (QR)'}
          </button>

          {/* 7. Portal Oficial WhatsApp Web (web.whatsapp.com/login) */}
          <button
            type="button"
            className="rh-action-btn portal-wpp"
            onClick={() => setModalPortalOpen(true)}
            title="Abrir o Portal Oficial do WhatsApp Web (https://web.whatsapp.com/login/) direto no sistema"
            style={{
              background: 'linear-gradient(135deg, #075e54 0%, #128c7e 100%)',
              border: '1.5px solid #25d366',
              boxShadow: '0 4px 14px rgba(7, 94, 84, 0.4)',
              color: '#ffffff',
            }}
          >
            <span>🌐</span> Portal WhatsApp Web (Login)
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="rh-stats-grid">
        <div className="rh-stat-card">
          <div className="rh-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
            👥
          </div>
          <div className="rh-stat-info">
            <span className="rh-stat-title">Total de Colaboradores</span>
            <span className="rh-stat-value">{totalColaboradores}</span>
            <span className="rh-stat-sub">
              {totalAtivos} ativos • {totalFerias} em férias
            </span>
          </div>
        </div>

        <div className="rh-stat-card">
          <div className="rh-stat-icon" style={{ background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8' }}>
            🏢
          </div>
          <div className="rh-stat-info">
            <span className="rh-stat-title">Setores Ativos</span>
            <span className="rh-stat-value">{totalSetores}</span>
            <span className="rh-stat-sub">Departamentos cadastrados</span>
          </div>
        </div>

        <div className="rh-stat-card">
          <div className="rh-stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' }}>
            📋
          </div>
          <div className="rh-stat-info">
            <span className="rh-stat-title">Funções Registradas</span>
            <span className="rh-stat-value">{totalFuncoes}</span>
            <span className="rh-stat-sub">Atribuições & CBOs</span>
          </div>
        </div>

        <div className="rh-stat-card">
          <div className="rh-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
            💼
          </div>
          <div className="rh-stat-info">
            <span className="rh-stat-title">Cargos Mapeados</span>
            <span className="rh-stat-value">{totalCargos}</span>
            <span className="rh-stat-sub">Níveis hierárquicos</span>
          </div>
        </div>
      </div>

      {/* TOOLBAR: ABAS E FILTROS */}
      <div className="rh-toolbar">
        <div className="rh-tabs-nav">
          <button
            type="button"
            className={`rh-tab-btn ${abaAtiva === 'colaboradores' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('colaboradores')}
          >
            <span>👥</span> Colaboradores ({colaboradores.length})
          </button>
          <button
            type="button"
            className={`rh-tab-btn ${abaAtiva === 'setores' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('setores')}
          >
            <span>🏢</span> Setores ({setores.length})
          </button>
          <button
            type="button"
            className={`rh-tab-btn ${abaAtiva === 'funcoes_cargos' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('funcoes_cargos')}
          >
            <span>📑</span> Funções ({funcoes.length}) & Cargos ({cargos.length})
          </button>
          <button
            type="button"
            className={`rh-tab-btn ${abaAtiva === 'admissao' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('admissao')}
          >
            <span>📲</span> Admissão Digital
          </button>
        </div>

        {abaAtiva === 'colaboradores' && (
          <div className="rh-search-filters">
            <div className="rh-search-group">
              <div className="rh-search-box">
                <span className="rh-search-icon">🔍</span>
                <input
                  type="text"
                  className="rh-search-input-clean"
                  placeholder="Buscar por nome, matrícula, CPF..."
                  value={buscaInput}
                  onChange={(e) => setBuscaInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setAppliedBusca(buscaInput.trim());
                    }
                  }}
                />
                {buscaInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setBuscaInput('');
                      setAppliedBusca('');
                    }}
                    className="rh-search-clear-btn"
                    title="Limpar texto digitado"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAppliedBusca(buscaInput.trim())}
                className="rh-btn-pesquisar"
                title="Executar pesquisa de colaboradores (ou pressione Enter)"
              >
                <span>🔍</span>
                <span>PESQUISAR</span>
              </button>
            </div>

            <select
              className="rh-select-filter"
              value={filtroSetor}
              onChange={(e) => setFiltroSetor(e.target.value)}
            >
              <option value="">🏢 Todos os Setores</option>
              {setores.map((s) => (
                <option key={s.id || s.nome} value={s.nome}>
                  {s.nome}
                </option>
              ))}
            </select>

            <select
              className="rh-select-filter"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
            >
              <option value="">📋 Todos os Status</option>
              <option value="Ativo">🟢 Ativo</option>
              <option value="Em Férias">🏖️ Em Férias</option>
              <option value="Afastado">⚠️ Afastado</option>
              <option value="Desligado">🔴 Desligado</option>
            </select>

            {(appliedBusca || filtroSetor || filtroStatus) && (
              <button
                type="button"
                onClick={() => {
                  setBuscaInput('');
                  setAppliedBusca('');
                  setFiltroSetor('');
                  setFiltroStatus('');
                }}
                className="rh-btn-limpar-filtro"
                title="Limpar todos os filtros"
              >
                🧹 Limpar
              </button>
            )}

            <div className="rh-view-toggle">
              <button
                type="button"
                className={`rh-btn-action-card ${modoVisual === 'cards' ? 'active' : ''}`}
                onClick={() => setModoVisual('cards')}
                title="Visualização em Grade de Cards"
                style={{ background: modoVisual === 'cards' ? '#334155' : 'transparent' }}
              >
                🪟 Cards
              </button>
              <button
                type="button"
                className={`rh-btn-action-card ${modoVisual === 'tabela' ? 'active' : ''}`}
                onClick={() => setModoVisual('tabela')}
                title="Visualização em Tabela"
                style={{ background: modoVisual === 'tabela' ? '#334155' : 'transparent' }}
              >
                📑 Tabela
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CONTEÚDO DA ABA ATIVA */}
      {abaAtiva === 'colaboradores' && (
        <>
          {colaboradoresFiltrados.length === 0 ? (
            <div
              style={{
                background: '#0f172a',
                border: '1px dashed #334155',
                borderRadius: '12px',
                padding: '40px 20px',
                textAlign: 'center',
                color: '#94a3b8',
              }}
            >
              <span style={{ fontSize: '38px', display: 'block', marginBottom: '8px' }}>🔍</span>
              <h3 style={{ margin: 0, color: '#f8fafc' }}>Nenhum colaborador encontrado</h3>
              <p style={{ margin: '6px 0 16px 0', fontSize: '13px' }}>
                {appliedBusca || filtroSetor || filtroStatus
                  ? 'Tente ajustar os filtros de busca para encontrar o colaborador.'
                  : 'Nenhum colaborador cadastrado ainda.'}
              </p>
              <button
                type="button"
                className="rh-action-btn colaborador"
                onClick={handleAbrirCadastrarColaborador}
                style={{ margin: '0 auto' }}
              >
                <span>👤</span> Cadastrar Primeiro Colaborador
              </button>
            </div>
          ) : modoVisual === 'cards' ? (
            /* Visualização em Cards */
            <div className="rh-colaboradores-grid">
              {colaboradoresFiltrados.map((c) => {
                const statusClass =
                  c.status === 'Ativo'
                    ? 'ativo'
                    : c.status === 'Em Férias'
                      ? 'ferias'
                      : c.status === 'Afastado'
                        ? 'afastado'
                        : 'desligado';

                return (
                  <div key={c.id} className="rh-colaborador-card">
                    <div className="rh-colaborador-card-header">
                      <div className="rh-colaborador-avatar-wrap">
                        <div className="rh-colaborador-avatar">
                          👤
                        </div>
                        <div style={{ overflow: 'hidden' }}>
                          <span className="rh-colaborador-nome" title={c.nome}>
                            {c.nome}
                          </span>
                          <span className="rh-colaborador-matricula">
                            Matrícula: #{c.matricula || '---'}
                          </span>
                        </div>
                      </div>

                      <span className={`rh-status-badge ${statusClass}`}>
                        {c.status || 'Ativo'}
                      </span>
                    </div>

                    <div className="rh-colaborador-tags">
                      {c.setor && (
                        <span className="rh-colab-tag setor">
                          🏢 {c.setor}
                        </span>
                      )}
                      {c.cargo && (
                        <span className="rh-colab-tag cargo">
                          💼 {c.cargo}
                        </span>
                      )}
                      {c.funcao && (
                        <span className="rh-colab-tag funcao">
                          📋 {c.funcao}
                        </span>
                      )}
                    </div>

                    <div className="rh-colaborador-details">
                      {c.cpf && <div><strong>CPF:</strong> {c.cpf}</div>}
                      {c.telefone && <div><strong>WhatsApp:</strong> {c.telefone}</div>}
                      {c.turno && (
                        <div>
                          <strong>Turno:</strong> {c.turno}
                          {c.cargaHoraria ? ` (${c.cargaHoraria})` : ''}
                        </div>
                      )}
                      {c.dataAdmissao && (
                        <div>
                          <strong>Admissão:</strong>{' '}
                          {new Date(c.dataAdmissao).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                        </div>
                      )}
                      {c.salario && <div><strong>Salário:</strong> R$ {Number(c.salario).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>}
                    </div>

                    <div className="rh-colaborador-actions">
                      <div className="rh-actions-row-primary">
                        <button
                          type="button"
                          className="rh-btn-action-card ponto"
                          onClick={() => handleAbrirFolhaPonto(c)}
                          title="Abrir folha de ponto deste colaborador"
                        >
                          <span>⏱️</span> Ponto
                        </button>
                        <button
                          type="button"
                          className="rh-btn-action-card atestado"
                          onClick={() => handleAbrirLancarAtestado(c)}
                          title="Lançar atestado médico para este colaborador"
                        >
                          <span>🩺</span> Atestado
                        </button>
                        <button
                          type="button"
                          className="rh-btn-action-card modalidade"
                          onClick={() => handleAbrirInserirModalidade(c)}
                          title="Inserir modalidade (Advertência, Suspensão, Aviso Prévio, Desligamento)"
                        >
                          <span>⚖️</span> Modalidade
                        </button>
                      </div>

                      <div className="rh-actions-row-secondary">
                        <button
                          type="button"
                          className="rh-btn-action-card editar"
                          onClick={() => handleAbrirEditarColaborador(c)}
                          title="Editar cadastro do colaborador"
                        >
                          <span>✏️</span> Editar
                        </button>
                        <button
                          type="button"
                          className="rh-btn-action-card delete"
                          onClick={() => solicitarExclusao('colaborador', c)}
                          title="Remover colaborador"
                        >
                          <span>🗑️</span> Excluir
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Visualização em Tabela */
            <div className="rh-table-wrap">
              <table className="rh-table">
                <thead>
                  <tr>
                    <th>Matrícula</th>
                    <th>Colaborador</th>
                    <th>Setor</th>
                    <th>Cargo</th>
                    <th>Função</th>
                    <th>Turno</th>
                    <th>Admissão</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {colaboradoresFiltrados.map((c) => (
                    <tr key={c.id}>
                      <td>#{c.matricula}</td>
                      <td>
                        <strong>{c.nome}</strong>
                        {c.telefone && (
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{c.telefone}</div>
                        )}
                      </td>
                      <td>{c.setor}</td>
                      <td>{c.cargo}</td>
                      <td>{c.funcao}</td>
                      <td>
                        {c.turno}
                        {c.cargaHoraria ? (
                          <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 600 }}>
                            {c.cargaHoraria}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {c.dataAdmissao ? new Date(c.dataAdmissao).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-'}
                      </td>
                      <td>
                        <span
                          className={`rh-status-badge ${c.status === 'Ativo'
                              ? 'ativo'
                              : c.status === 'Em Férias'
                                ? 'ferias'
                                : c.status === 'Afastado'
                                  ? 'afastado'
                                  : 'desligado'
                            }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="rh-btn-action-card"
                            onClick={() => handleAbrirFolhaPonto(c)}
                            title="Abrir folha de ponto deste colaborador"
                            style={{ color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.4)' }}
                          >
                            ⏱️
                          </button>
                          <button
                            type="button"
                            className="rh-btn-action-card"
                            onClick={() => handleAbrirLancarAtestado(c)}
                            title="Lançar atestado para este colaborador"
                            style={{ color: '#c084fc', borderColor: 'rgba(192, 132, 252, 0.4)' }}
                          >
                            🩺
                          </button>
                          <button
                            type="button"
                            className="rh-btn-action-card"
                            onClick={() => handleAbrirInserirModalidade(c)}
                            title="Inserir modalidade para este colaborador"
                            style={{ color: '#fb7185', borderColor: 'rgba(251, 113, 133, 0.4)' }}
                          >
                            ⚖️
                          </button>
                          <button
                            type="button"
                            className="rh-btn-action-card"
                            onClick={() => handleAbrirEditarColaborador(c)}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="rh-btn-action-card delete"
                            onClick={() => solicitarExclusao('colaborador', c)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ABA: SETORES */}
      {abaAtiva === 'setores' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Top Bar da Aba Setores */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              background: 'rgba(15, 23, 42, 0.6)',
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#f8fafc', fontWeight: 800 }}>
                  🏢 Setores do RH ({setores.length})
                </h3>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    fontWeight: 700,
                  }}
                >
                  Adicionados Manualmente
                </span>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Setores cadastrados e gerenciados especificamente por usuários ou administradores.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {setores.length > 2 && (
                <input
                  type="text"
                  placeholder="Buscar setor..."
                  value={buscaSetor}
                  onChange={(e) => setBuscaSetor(e.target.value)}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                    padding: '7px 12px',
                    fontSize: '12.5px',
                    outline: 'none',
                    minWidth: '180px',
                  }}
                />
              )}

              <button
                type="button"
                className="rh-action-btn setor"
                onClick={handleAbrirCadastrarSetor}
                style={{ padding: '8px 16px', fontSize: '13px' }}
              >
                <span>🏢</span> + Adicionar Setor Manualmente
              </button>
            </div>
          </div>

          {/* Lista ou Empty State */}
          {setores.length === 0 ? (
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1.5px dashed rgba(56, 189, 248, 0.35)',
                borderRadius: '16px',
                padding: '48px 24px',
                textAlign: 'center',
                maxWidth: '620px',
                margin: '20px auto',
              }}
            >
              <span style={{ fontSize: '48px', display: 'block', marginBottom: '12px' }}>🏢</span>
              <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '20px', fontWeight: 800 }}>
                Nenhum setor cadastrado ainda
              </h3>
              <p style={{ margin: '0 auto 20px auto', fontSize: '13.5px', color: '#94a3b8', lineHeight: '1.5', maxWidth: '480px' }}>
                Os setores desta tela são adicionados <strong>manualmente</strong> pelo usuário ou ADMIN conforme as questões e necessidades específicas da empresa.
              </p>
              <button
                type="button"
                className="rh-action-btn setor"
                onClick={handleAbrirCadastrarSetor}
                style={{ margin: '0 auto', padding: '10px 22px', fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <span>🏢</span> + Cadastrar Primeiro Setor Manualmente
              </button>
            </div>
          ) : setoresFiltrados.length === 0 ? (
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '36px 20px',
                textAlign: 'center',
                color: '#94a3b8',
              }}
            >
              <span style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}>🔍</span>
              <h4 style={{ margin: 0, color: '#f8fafc' }}>Nenhum setor encontrado para "{buscaSetor}"</h4>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px' }}>Tente outros termos de busca.</p>
            </div>
          ) : (
            <div className="rh-setores-grid">
              {setoresFiltrados.map((s) => {
                const qtdColabs = colaboradoresPorSetor[s.nome] || 0;
                return (
                  <div
                    key={s.id}
                    className="rh-setor-card"
                    style={{ borderTop: `3.5px solid ${s.cor || '#0284c7'}` }}
                  >
                    <div className="rh-setor-card-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: `${s.cor || '#0284c7'}22`,
                            border: `1.5px solid ${s.cor || '#0284c7'}`,
                            color: s.cor || '#0284c7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '18px',
                          }}
                        >
                          🏢
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '15px', color: '#f8fafc', fontWeight: 700 }}>
                            {s.nome}
                          </h4>
                          {s.gestor && (
                            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                              Responsável: {s.gestor}
                            </span>
                          )}
                        </div>
                      </div>

                      {s.sigla && <span className="rh-setor-sigla">{s.sigla}</span>}
                    </div>

                    <div
                      style={{
                        background: '#1e293b',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>Colaboradores Alocados:</span>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: '#38bdf8' }}>
                        {qtdColabs} {qtdColabs === 1 ? 'colaborador' : 'colaboradores'}
                      </span>
                    </div>

                    {s.descricao && (
                      <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8', lineHeight: '1.4' }}>
                        <strong>Finalidade:</strong> {s.descricao}
                      </p>
                    )}

                    {s.criadoPor && (
                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        👤 Adicionado por: {s.criadoPor}
                      </span>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderTop: '1px solid #1e293b',
                        paddingTop: '10px',
                        marginTop: 'auto',
                      }}
                    >
                      {s.ramal ? (
                        <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                          📞 Ramal/Contato: {s.ramal}
                        </span>
                      ) : <div />}

                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="rh-btn-action-card"
                          onClick={() => handleAbrirEditarSetor(s)}
                          title="Editar setor"
                        >
                          ✏️ Editar
                        </button>
                        <button
                          type="button"
                          className="rh-btn-action-card delete"
                          onClick={() => solicitarExclusao('setor', s)}
                          title="Excluir setor"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA: FUNÇÕES E CARGOS */}
      {abaAtiva === 'funcoes_cargos' && (
        <div className="rh-funcoes-cargos-grid">
          {/* Seção Funções */}
          <div className="rh-box-section">
            <div className="rh-box-header">
              <h3><span>📋</span> Funções Operacionais ({funcoes.length})</h3>
              <button
                type="button"
                className="rh-action-btn funcao"
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={handleAbrirCadastrarFuncao}
              >
                + Nova Função
              </button>
            </div>

            <div className="rh-item-list">
              {funcoes.map((f) => (
                <div key={f.id} className="rh-item-row">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#f8fafc' }}>
                      {f.nome}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '2px' }}>
                      {f.setor && <span>🏢 {f.setor} • </span>}
                      {f.cbo && <span>CBO: {f.cbo}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="rh-btn-action-card"
                      onClick={() => handleAbrirEditarFuncao(f)}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="rh-btn-action-card delete"
                      onClick={() => solicitarExclusao('funcao', f)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Seção Cargos */}
          <div className="rh-box-section">
            <div className="rh-box-header">
              <h3><span>💼</span> Cargos & Níveis ({cargos.length})</h3>
              <button
                type="button"
                className="rh-action-btn cargo"
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={handleAbrirCadastrarCargo}
              >
                + Novo Cargo
              </button>
            </div>

            <div className="rh-item-list">
              {cargos.map((cg) => (
                <div key={cg.id} className="rh-item-row">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#f8fafc' }}>
                      {cg.nome}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#fbbf24', marginTop: '2px' }}>
                      Nível: {cg.nivel} • Carga: {cg.cargaHoraria || '40h Semanais (Escala 5x2)'}
                      {cg.salarioBase && ` • R$ ${Number(cg.salarioBase).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="rh-btn-action-card"
                      onClick={() => handleAbrirEditarCargo(cg)}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="rh-btn-action-card delete"
                      onClick={() => solicitarExclusao('cargo', cg)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: MÓDULO DE ADMISSÃO DIGITAL */}
      {abaAtiva === 'admissao' && (
        <PainelAdmissaoDigital key={admissaoRefreshKey} cargos={cargos} setores={setores} />
      )}

      {/* --- MODAIS DE CADASTRO E EDIÇÃO --- */}
      <ModalCadastrarColaborador
        isOpen={modalColaboradorAberto}
        onClose={() => setModalColaboradorAberto(false)}
        onSalvar={handleSalvarColaborador}
        colaboradorEdicao={colaboradorEdicao}
        setores={setores}
        cargos={cargos}
        funcoes={funcoes}
        onAbrirCadastrarSetor={handleAbrirCadastrarSetor}
        onAbrirCadastrarFuncao={handleAbrirCadastrarFuncao}
        onAbrirCadastrarCargo={handleAbrirCadastrarCargo}
        ultimoSetorCriado={ultimoSetorCriado}
        ultimaFuncaoCriada={ultimaFuncaoCriada}
        ultimoCargoCriado={ultimoCargoCriado}
      />

      <ModalCadastrarSetor
        isOpen={modalSetorAberto}
        onClose={() => setModalSetorAberto(false)}
        onSalvar={handleSalvarSetor}
        setorEdicao={setorEdicao}
      />

      <ModalCadastrarFuncao
        isOpen={modalFuncaoAberto}
        onClose={() => setModalFuncaoAberto(false)}
        onSalvar={handleSalvarFuncao}
        funcaoEdicao={funcaoEdicao}
        setores={setores}
      />

      <ModalCadastrarCargo
        isOpen={modalCargoAberto}
        onClose={() => setModalCargoAberto(false)}
        onSalvar={handleSalvarCargo}
        cargoEdicao={cargoEdicao}
      />

      {/* MODAL CONTROLE DE PRESENÇA (FAZENDA TRIUNFO VIII / BIG MASTER) */}
      <ModalControlePresenca
        isOpen={modalControlePresencaAberto}
        onClose={() => setModalControlePresencaAberto(false)}
        colaboradores={colaboradores}
        onAbrirFolhaPontoComColaborador={(c) => {
          setModalControlePresencaAberto(false);
          handleAbrirFolhaPonto(c);
        }}
        onAbrirFolhaPonto={() => {
          setModalControlePresencaAberto(false);
          handleAbrirFolhaPonto(null);
        }}
        onAbrirControleDiaria={() => {
          setModalControlePresencaAberto(false);
          setModalDiariaAberto(true);
        }}
      />

      {/* MODAL FOLHA DE PONTO */}
      <ModalFolhaPonto
        isOpen={modalFolhaPontoAberto}
        onClose={() => {
          setModalFolhaPontoAberto(false);
          setColaboradorFolhaPonto(null);
        }}
        colaboradores={colaboradores}
        colaboradorInicial={colaboradorFolhaPonto}
      />

      {/* MODAL CONTROLE DE DIÁRIA */}
      <ModalControleDiaria
        isOpen={modalDiariaAberto}
        onClose={() => setModalDiariaAberto(false)}
        colaboradores={colaboradores}
        setores={setores}
        cargos={cargos}
        funcoes={funcoes}
        onAbrirRecibo={(diariaCriada) => {
          setDiariaSelecionadaRecibo(diariaCriada);
          setModalReciboAberto(true);
        }}
      />

      {/* MODAL RECIBO DE DIÁRIA (COM CAMPO PARA ASSINATURA DO COLABORADOR) */}
      <ModalReciboDiaria
        isOpen={modalReciboAberto}
        onClose={() => {
          setModalReciboAberto(false);
          setDiariaSelecionadaRecibo(null);
        }}
        diaria={diariaSelecionadaRecibo}
      />

      {/* MODAL LANÇAR ATESTADO MÉDICO & SINCRONIZAÇÃO COM FOLHA PONTO */}
      <ModalLancarAtestado
        isOpen={modalAtestadoAberto}
        onClose={() => {
          setModalAtestadoAberto(false);
          setColaboradorAtestado(null);
        }}
        colaboradores={colaboradores}
        colaboradorInicial={colaboradorAtestado}
        onAtestadoSalvo={() => {
          carregarDados();
        }}
        onAbrirInserirModalidade={(colab) => {
          setModalAtestadoAberto(false);
          handleAbrirInserirModalidade(colab);
        }}
      />

      {/* MODAL INSERIR MODALIDADE TRABALHISTA (ADVERTÊNCIA, SUSPENSÃO, AVISO PRÉVIO, DESLIGAMENTO) */}
      <ModalInserirModalidade
        isOpen={modalModalidadeAberto}
        onClose={() => {
          setModalModalidadeAberto(false);
          setColaboradorModalidade(null);
        }}
        colaboradores={colaboradores}
        colaboradorInicial={colaboradorModalidade}
        onModalidadeSalva={() => {
          carregarDados();
        }}
        onAbrirLancarAtestado={(colab) => {
          setModalModalidadeAberto(false);
          handleAbrirLancarAtestado(colab);
        }}
      />

      {/* MODAL DE CONFIRMAÇÃO DO PRÓPRIO SISTEMA PARA EXCLUSÃO */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmacao.isOpen}
        onClose={() => setModalConfirmacao({ isOpen: false, tipo: null, item: null })}
        onConfirmar={confirmarExclusao}
        titulo={
          modalConfirmacao.tipo === 'colaborador'
            ? 'Remover Colaborador'
            : modalConfirmacao.tipo === 'setor'
              ? 'Remover Setor'
              : modalConfirmacao.tipo === 'funcao'
                ? 'Remover Função'
                : 'Remover Cargo'
        }
        mensagem={`Deseja realmente excluir "${modalConfirmacao.item?.nome || ''}"? Esta ação removerá o registro do sistema.`}
        textoConfirmar="Sim, Excluir"
        textoCancelar="Cancelar"
        tipo="perigo"
      />

      {/* MODAL CONECTAR WHATSAPP VIA QR CODE */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          setSessaoWpp(obterSessaoWhatsApp());
        }}
      />

      {/* MODAL DA INTERFACE COMPLETA DO WHATSAPP WEB NO SISTEMA */}
      <ModalWhatsAppCentral
        isOpen={modalWhatsAppCentralOpen}
        onClose={() => setModalWhatsAppCentralOpen(false)}
      />

      {/* MODAL DO PORTAL OFICIAL WHATSAPP WEB (LOGIN) */}
      <ModalPortalWhatsAppWeb
        isOpen={modalPortalOpen}
        onClose={() => setModalPortalOpen(false)}
      />

      {/* MODAL DE ADMISSÃO DIGITAL (GERAR CONVITE / NOVO CANDIDATO) */}
      <ModalGerarConviteAdmissao
        isOpen={modalAdmissaoDigitalOpen}
        onClose={() => setModalAdmissaoDigitalOpen(false)}
        onConviteCriado={() => {
          setModalAdmissaoDigitalOpen(false);
          setAbaAtiva('admissao');
          setAdmissaoRefreshKey((prev) => prev + 1);
        }}
        cargos={cargos}
        setores={setores}
      />
    </div>
  );
}
