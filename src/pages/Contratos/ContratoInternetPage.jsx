// src/pages/Contratos/ContratoInternetPage.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import ModalContratoInternet from './ModalContratoInternet';
import ModalCadastrarClienteInternet from './ModalCadastrarClienteInternet';
import ModalEquipamentosInternet from './ModalEquipamentosInternet';
import ModalEditarVelocidadeInternet from './ModalEditarVelocidadeInternet';
import ModalEditarEnderecoInternet from './ModalEditarEnderecoInternet';
import ModalBloqueioNavegacaoInternet from './ModalBloqueioNavegacaoInternet';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import { sendTelegramEvent } from '../../utils/telegram';
import { logEvent } from '../../utils/logger';
import './contratosInternet.css';

const STORAGE_KEY = 'contratosInternet';

export default function ContratoInternetPage() {
  const [contratos, setContratos] = useState([]);

  // Modais Principais (3 Botões do Cabeçalho)
  const [modalContratoAberto, setModalContratoAberto] = useState(false);
  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [modalEquipamentoAberto, setModalEquipamentoAberto] = useState(false);

  // Modais de Ações Rápidas por Cliente
  const [modalVelocidadeAberto, setModalVelocidadeAberto] = useState(false);
  const [modalEnderecoAberto, setModalEnderecoAberto] = useState(false);
  const [modalBloqueioAberto, setModalBloqueioAberto] = useState(false);
  const [modalConfirmacaoExclusao, setModalConfirmacaoExclusao] = useState({ isOpen: false, id: null, nome: '' });

  const [contratoSelecionado, setContratoSelecionado] = useState(null);
  const [clienteParaEditar, setClienteParaEditar] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [abaAtiva, setAbaAtiva] = useState('todos'); // 'todos', 'ativos', 'bloqueados', 'fidelidade'
  const [modoVisual, setModoVisual] = useState('dashboard'); // 'dashboard' (grade de containers) ou 'tabela'

  useEffect(() => {
    carregarContratos();

    const aplicarContexto = (termo) => {
      if (!termo) return;
      const t = String(termo).trim();
      if (t.toLowerCase() === "bloqueado" || t.toLowerCase() === "bloqueados") {
        setAbaAtiva("bloqueados");
      } else if (t.toLowerCase() === "ativo" || t.toLowerCase() === "ativos") {
        setAbaAtiva("ativos");
      } else {
        setSearchTerm(t);
      }
    };

    const ctxSalvo = sessionStorage.getItem("jsa_busca_contexto");
    if (ctxSalvo) {
      aplicarContexto(ctxSalvo);
      sessionStorage.removeItem("jsa_busca_contexto");
    }

    const handleAtualizacao = () => carregarContratos();
    const handleContexto = (e) => {
      if (e?.detail?.termo) {
        aplicarContexto(e.detail.termo);
      }
    };

    window.addEventListener('contratos-internet-atualizados', handleAtualizacao);
    window.addEventListener('storage', handleAtualizacao);
    window.addEventListener('jsa_navegacao_contexto', handleContexto);
    return () => {
      window.removeEventListener('contratos-internet-atualizados', handleAtualizacao);
      window.removeEventListener('storage', handleAtualizacao);
      window.removeEventListener('jsa_navegacao_contexto', handleContexto);
    };
  }, []);

  const carregarContratos = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setContratos(Array.isArray(parsed) ? parsed : []);
      }
    } catch (e) {
      console.error('Erro ao carregar contratos de internet:', e);
    }
  };

  const salvarListaNoStorage = (novaLista) => {
    setContratos(novaLista);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(novaLista));
    } catch (e) {
      console.warn('Falha ao salvar contratos no storage:', e);
    }
  };

  // 1. SALVAR CONTRATO / VELOCIDADE
  const handleSalvarContrato = async (dadosContrato) => {
    try {
      const idAlvo = Number(dadosContrato.id || dadosContrato.clienteId);
      const existe = contratos.some((c) => c.id === idAlvo);

      let novaLista;
      if (existe) {
        novaLista = contratos.map((c) =>
          c.id === idAlvo
            ? {
                ...c,
                ...dadosContrato,
                velocidade: Number(dadosContrato.velocidade || c.velocidade || 0),
                valorPlano: Number(dadosContrato.valorPlano || dadosContrato.valor || c.valorPlano || 0),
                valor: Number(dadosContrato.valorPlano || dadosContrato.valor || c.valor || 0),
                updatedAt: new Date().toISOString(),
              }
            : c
        );
      } else {
        const novo = {
          id: idAlvo || Date.now(),
          statusNavegacao: 'Ativa',
          bloqueado: false,
          createdAt: new Date().toISOString(),
          ...dadosContrato,
          velocidade: Number(dadosContrato.velocidade || 300),
          valorPlano: Number(dadosContrato.valorPlano || dadosContrato.valor || 99.9),
          valor: Number(dadosContrato.valorPlano || dadosContrato.valor || 99.9),
        };
        novaLista = [novo, ...contratos];
      }

      salvarListaNoStorage(novaLista);

      logEvent({
        type: 'internet',
        title: 'Contrato de internet salvo',
        details: { id: idAlvo, velocidade: dadosContrato.velocidade, valor: dadosContrato.valorPlano },
      });

      try {
        await sendTelegramEvent({
          title: 'Contrato de Internet Atualizado ⚡',
          emoji: '⚡',
          screen: 'Contratos de Internet',
          lines: [
            `👤 Cliente: ${dadosContrato.nome || 'Cliente'}`,
            `🚀 Velocidade: ${dadosContrato.velocidade} Mbps`,
            `💵 Valor: R$ ${dadosContrato.valorPlano || dadosContrato.valor || 0}/mês`,
            `⭐ Fidelidade: ${dadosContrato.fidelidade || 'Sim'}`,
          ],
        });
      } catch {}

      setModalContratoAberto(false);
    } catch (e) {
      console.error('Erro ao salvar contrato de internet:', e);
      toast.error('Erro ao salvar contrato de internet.');
    }
  };

  // 2. CADASTRAR / EDITAR CLIENTE COM GOOGLE MAPS
  const handleSalvarCliente = async (dadosCliente) => {
    try {
      const idAlvo = dadosCliente.id ? Number(dadosCliente.id) : null;
      const existe = idAlvo && contratos.some((c) => c.id === idAlvo);

      let novaLista;
      if (existe) {
        novaLista = contratos.map((c) =>
          c.id === idAlvo ? { ...c, ...dadosCliente, updatedAt: new Date().toISOString() } : c
        );
        toast.success(`Dados de "${dadosCliente.nome}" atualizados com sucesso!`);
      } else {
        const novoCliente = {
          id: Date.now(),
          statusNavegacao: 'Ativa',
          bloqueado: false,
          velocidade: Number(dadosCliente.velocidade || 300),
          valorPlano: Number(dadosCliente.valorPlano || 99.9),
          fidelidade: dadosCliente.fidelidade || 'Sim',
          createdAt: new Date().toISOString(),
          ...dadosCliente,
        };
        novaLista = [novoCliente, ...contratos];
        toast.success(`Cliente "${dadosCliente.nome}" cadastrado com sucesso!`);
      }

      salvarListaNoStorage(novaLista);

      logEvent({
        type: 'internet',
        title: 'Cliente de internet cadastrado/atualizado',
        details: { nome: dadosCliente.nome, cpf: dadosCliente.cpf, endereco: dadosCliente.endereco },
      });

      setModalClienteAberto(false);
      setClienteParaEditar(null);
    } catch (e) {
      console.error('Erro ao salvar cliente de internet:', e);
      toast.error('Erro ao cadastrar cliente.');
    }
  };

  // 3. SALVAR EQUIPAMENTOS VINCULADOS
  const handleSalvarEquipamentos = async ({ clienteId, equipamentos }) => {
    try {
      const novaLista = contratos.map((c) =>
        c.id === Number(clienteId) ? { ...c, equipamentos, updatedAt: new Date().toISOString() } : c
      );
      salvarListaNoStorage(novaLista);

      logEvent({
        type: 'internet',
        title: 'Equipamentos vinculados ao cliente',
        details: { clienteId, total: equipamentos.valorTotalEquipamentos },
      });

      setModalEquipamentoAberto(false);
      setContratoSelecionado(null);
    } catch (e) {
      console.error('Erro ao vincular equipamentos:', e);
      toast.error('Erro ao salvar equipamentos.');
    }
  };

  // 4. EDIÇÃO RÁPIDA DE VELOCIDADE
  const handleAbrirEditarVelocidade = (contrato) => {
    setContratoSelecionado(contrato);
    setModalVelocidadeAberto(true);
  };

  const handleConfirmarVelocidade = async (contratoAtualizado) => {
    const novaLista = contratos.map((c) => (c.id === contratoAtualizado.id ? contratoAtualizado : c));
    salvarListaNoStorage(novaLista);
    toast.success(`⚡ Velocidade de ${contratoAtualizado.nome} atualizada para ${contratoAtualizado.velocidade} Mbps!`);

    logEvent({
      type: 'internet',
      title: 'Velocidade de internet alterada',
      details: { id: contratoAtualizado.id, nome: contratoAtualizado.nome, novaVelocidade: contratoAtualizado.velocidade },
    });
  };

  // 5. EDIÇÃO RÁPIDA DE ENDEREÇO / GPS
  const handleAbrirEditarEndereco = (contrato) => {
    setClienteParaEditar(contrato);
    setModalClienteAberto(true);
  };

  // 6. BLOQUEAR / DESBLOQUEAR NAVEGAÇÃO
  const handleAbrirBloquearNavegacao = (contrato) => {
    setContratoSelecionado(contrato);
    setModalBloqueioAberto(true);
  };

  const handleConfirmarBloqueio = async (contratoAtualizado) => {
    const novaLista = contratos.map((c) => (c.id === contratoAtualizado.id ? contratoAtualizado : c));
    salvarListaNoStorage(novaLista);

    const bloqueado = contratoAtualizado.bloqueado || contratoAtualizado.statusNavegacao === 'Bloqueada';

    if (bloqueado) {
      toast.warn(`🔒 Navegação de "${contratoAtualizado.nome}" BLOQUEADA!`);
    } else {
      toast.success(`✅ Navegação de "${contratoAtualizado.nome}" LIBERADA com sucesso!`);
    }

    logEvent({
      type: 'internet',
      title: bloqueado ? 'Navegação bloqueada' : 'Navegação liberada',
      details: { id: contratoAtualizado.id, nome: contratoAtualizado.nome, motivo: contratoAtualizado.motivoBloqueio },
    });
  };

  // 7. ABRIR EQUIPAMENTOS DE UM CLIENTE ESPECÍFICO
  const handleAbrirEquipamentos = (contrato) => {
    setContratoSelecionado(contrato);
    setModalEquipamentoAberto(true);
  };

  // 8. EXCLUIR CLIENTE / CONTRATO
  const handleExcluir = (id, nome) => {
    setModalConfirmacaoExclusao({
      isOpen: true,
      id,
      nome: nome || 'Cliente',
    });
  };

  const handleConfirmarExclusao = () => {
    const { id, nome } = modalConfirmacaoExclusao;
    setModalConfirmacaoExclusao({ isOpen: false, id: null, nome: '' });
    if (!id) return;

    const novaLista = contratos.filter((c) => c.id !== id);
    salvarListaNoStorage(novaLista);
    toast.success(`Contrato de "${nome}" removido com sucesso!`);

    logEvent({
      type: 'internet',
      title: 'Contrato de internet excluído',
      details: { id, nome },
    });
  };

  // Métricas
  const totalAssinantes = contratos.length;
  const totalBloqueados = useMemo(
    () => contratos.filter((c) => c.bloqueado || c.statusNavegacao === 'Bloqueada').length,
    [contratos]
  );
  const totalAtivos = totalAssinantes - totalBloqueados;
  const totalFidelidade = useMemo(
    () => contratos.filter((c) => c.fidelidade === 'Sim' || c.fidelidade === 'sim').length,
    [contratos]
  );
  const totalVelocidadeUso = useMemo(() => {
    return contratos.reduce((acc, c) => acc + Number(c.velocidade || 0), 0);
  }, [contratos]);

  // Filtragem
  const contratosFiltrados = useMemo(() => {
    return contratos.filter((c) => {
      const term = searchTerm.toLowerCase();
      const matchBusca =
        !term ||
        c.nome?.toLowerCase().includes(term) ||
        c.cpf?.toLowerCase().includes(term) ||
        c.telefone?.toLowerCase().includes(term) ||
        c.endereco?.toLowerCase().includes(term) ||
        String(c.velocidade || '').includes(term);

      if (!matchBusca) return false;

      const isBloq = Boolean(c.bloqueado || c.statusNavegacao === 'Bloqueada');
      if (abaAtiva === 'ativos') return !isBloq;
      if (abaAtiva === 'bloqueados') return isBloq;
      if (abaAtiva === 'fidelidade') return c.fidelidade === 'Sim' || c.fidelidade === 'sim';

      return true;
    });
  }, [contratos, searchTerm, abaAtiva]);

  const formatBRL = (val) => {
    const n = parseFloat(String(val || 0).replace(',', '.'));
    return isNaN(n) ? 'R$ 0,00' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  return (
    <div className="internet-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header Superior com os 3 Botões de Ação */}
      <div className="internet-header">
        <div className="internet-header-title">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
            🌐
          </div>
          <div>
            <h1>Contratos de Internet & Planos</h1>
            <p>Gerenciamento de assinantes, velocidades contratadas, endereços com Google Maps e equipamentos de instalação.</p>
          </div>
        </div>

        {/* OS 3 BOTÕES PRINCIPAIS: NOVO CONTRATO INTERNET, CADASTRAR CLIENTE, INSERIR EQUIPAMENTO */}
        <div className="internet-header-actions">
          {/* Botão 1: Novo Contrato de Internet */}
          <button
            type="button"
            className="btn-action-header btn-novo-contrato"
            onClick={() => {
              setContratoSelecionado(null);
              setModalContratoAberto(true);
            }}
          >
            <span>⚡</span> Novo Contrato Internet
          </button>

          {/* Botão 2: Cadastrar Cliente */}
          <button
            type="button"
            className="btn-action-header btn-cadastrar-cliente"
            onClick={() => {
              setClienteParaEditar(null);
              setModalClienteAberto(true);
            }}
          >
            <span>👤</span> Cadastrar Cliente
          </button>

          {/* Botão 3: Inserir Equipamento */}
          <button
            type="button"
            className="btn-action-header btn-inserir-equipamento"
            onClick={() => {
              setContratoSelecionado(null);
              setModalEquipamentoAberto(true);
            }}
          >
            <span>📡</span> Inserir Equipamento
          </button>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="internet-stats-grid">
        <div className="internet-stat-card">
          <div className="internet-stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
            👥
          </div>
          <div className="internet-stat-info">
            <span className="internet-stat-title">Total de Assinantes</span>
            <span className="internet-stat-value">{totalAssinantes} clientes</span>
          </div>
        </div>

        <div className="internet-stat-card">
          <div className="internet-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
            📶
          </div>
          <div className="internet-stat-info">
            <span className="internet-stat-title">Navegação Ativa</span>
            <span className="internet-stat-value" style={{ color: '#34d399' }}>
              {totalAtivos} online
            </span>
          </div>
        </div>

        <div className="internet-stat-card">
          <div className="internet-stat-icon" style={{ background: 'rgba(220, 38, 38, 0.15)', color: '#f87171' }}>
            🔒
          </div>
          <div className="internet-stat-info">
            <span className="internet-stat-title">Sinal Bloqueado</span>
            <span className="internet-stat-value" style={{ color: totalBloqueados > 0 ? '#f87171' : '#94a3b8' }}>
              {totalBloqueados}
            </span>
          </div>
        </div>

        <div className="internet-stat-card">
          <div className="internet-stat-icon" style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7' }}>
            🚀
          </div>
          <div className="internet-stat-info">
            <span className="internet-stat-title">Total de Internet em uso</span>
            <span className="internet-stat-value" style={{ color: '#c084fc' }}>
              {totalVelocidadeUso} Mbps
            </span>
          </div>
        </div>
      </div>

      {/* Controles, Abas & Filtros */}
      <div className="internet-controls">
        {/* Linha Superior com Abas e Alternador de Modo */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div className="internet-tabs" style={{ borderBottom: 'none', paddingBottom: 0, margin: 0 }}>
            <button
              type="button"
              className={`internet-tab-btn ${abaAtiva === 'todos' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('todos')}
            >
              🌐 Todos os Assinantes ({totalAssinantes})
            </button>
            <button
              type="button"
              className={`internet-tab-btn ${abaAtiva === 'ativos' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('ativos')}
            >
              ✨ Navegação Ativa ({totalAtivos})
            </button>
            <button
              type="button"
              className={`internet-tab-btn ${abaAtiva === 'bloqueados' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('bloqueados')}
            >
              🔒 Navegação Bloqueada ({totalBloqueados})
            </button>
            <button
              type="button"
              className={`internet-tab-btn ${abaAtiva === 'fidelidade' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('fidelidade')}
            >
              ⭐ Com Fidelidade ({totalFidelidade})
            </button>
          </div>

          {/* Alternador de Modo de Exibição */}
          <div style={{ display: 'flex', gap: '8px', background: '#111827', padding: '4px', borderRadius: '8px', border: '1px solid #1e293b' }}>
            <button
              type="button"
              onClick={() => setModoVisual('dashboard')}
              style={{
                background: modoVisual === 'dashboard' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'transparent',
                color: modoVisual === 'dashboard' ? '#ffffff' : '#94a3b8',
                border: modoVisual === 'dashboard' ? '1px solid #38bdf8' : '1px solid transparent',
                padding: '7px 14px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s ease',
                boxShadow: modoVisual === 'dashboard' ? '0 2px 10px rgba(56, 189, 248, 0.4)' : 'none',
              }}
            >
              <span>📊</span> Containers Dashboard
            </button>
            <button
              type="button"
              onClick={() => setModoVisual('tabela')}
              style={{
                background: modoVisual === 'tabela' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'transparent',
                color: modoVisual === 'tabela' ? '#ffffff' : '#94a3b8',
                border: modoVisual === 'tabela' ? '1px solid #38bdf8' : '1px solid transparent',
                padding: '7px 14px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s ease',
                boxShadow: modoVisual === 'tabela' ? '0 2px 10px rgba(56, 189, 248, 0.4)' : 'none',
              }}
            >
              <span>📋</span> Tabela Detalhada
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="internet-filters-row">
          <input
            type="text"
            className="internet-input"
            placeholder="🔍 Buscar por cliente, CPF, telefone, endereço ou velocidade..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <div style={{ display: 'flex', alignItems: 'center', color: '#94a3b8', fontSize: '13px' }}>
            <span>Total disponibilizado: <strong style={{ color: '#38bdf8' }}>{totalVelocidadeUso} Mbps</strong></span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', color: '#94a3b8', fontSize: '13px', fontWeight: 600 }}>
            <span>{contratosFiltrados.length} cliente(s) listado(s)</span>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      {modoVisual === 'dashboard' ? (
        /* GRADE DE CONTAINERS INDIVIDUAIS DE CLIENTES DE INTERNET */
        <div className="internet-dashboard-grid">
          {contratosFiltrados.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px', color: '#94a3b8', background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b' }}>
              <span style={{ fontSize: '32px' }}>🔍</span>
              <p style={{ marginTop: '8px', fontSize: '14px' }}>Nenhum contrato ou cliente de internet encontrado para os filtros selecionados.</p>
            </div>
          ) : (
            contratosFiltrados.map((c) => {
              const estaBloqueado = Boolean(c.bloqueado || c.statusNavegacao === 'Bloqueada');
              const eq = c.equipamentos;
              const totalEqValor = eq?.valorTotalEquipamentos || 0;

              return (
                <div key={c.id} className={`cliente-container-card ${estaBloqueado ? 'bloqueado' : ''}`}>
                  {/* Topo do Container */}
                  <div>
                    <div className="cliente-container-header">
                      <div className="cliente-container-title">
                        <div
                          className="cliente-container-avatar"
                          style={{
                            background: estaBloqueado ? 'rgba(239, 68, 68, 0.2)' : 'rgba(56, 189, 248, 0.15)',
                            color: estaBloqueado ? '#f87171' : '#38bdf8',
                          }}
                        >
                          {estaBloqueado ? '🔒' : '🌐'}
                        </div>
                        <div>
                          <div className="cliente-container-name">{c.nome || 'Cliente sem nome'}</div>
                          <span className="cliente-container-cpf">
                            CPF: {c.cpf || 'Não cadastrado'}
                          </span>
                        </div>
                      </div>

                      <span
                        className="cliente-container-status"
                        style={{
                          background: estaBloqueado ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                          color: estaBloqueado ? '#f87171' : '#34d399',
                          border: `1px solid ${estaBloqueado ? '#ef4444' : '#10b981'}`,
                        }}
                      >
                        {estaBloqueado ? '🔒 Bloqueado' : '● Ativo'}
                      </span>
                    </div>

                    {/* Métricas do Cliente: Velocidade, Mensalidade e Equipamentos */}
                    <div className="cliente-container-metrics" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                      <div className="cliente-metric-item">
                        <span className="cliente-metric-label">Velocidade</span>
                        <span className="cliente-metric-val" style={{ color: estaBloqueado ? '#f87171' : '#38bdf8', fontSize: '14px' }}>
                          ⚡ {c.velocidade || 0}M
                        </span>
                      </div>
                      <div className="cliente-metric-item">
                        <span className="cliente-metric-label">Plano Mensal</span>
                        <span className="cliente-metric-val" style={{ color: '#34d399', fontSize: '14px' }}>
                          {formatBRL(c.valorPlano || c.valor || 99.9)}
                        </span>
                      </div>
                      <div className="cliente-metric-item">
                        <span className="cliente-metric-label">Equipamentos</span>
                        <span
                          className="cliente-metric-val"
                          style={{ color: totalEqValor > 0 || (eq?.modalidade === 'comodato' && (eq?.valorFixoAnual || 0) > 0) ? '#c084fc' : '#94a3b8', fontSize: '13px' }}
                          title={
                            eq?.modalidade === 'aquisicao'
                              ? `Aquisição: ${eq?.parcelasAquisicao || 1}x de ${formatBRL(eq?.valorParcelaAquisicao || totalEqValor)} (Total: ${formatBRL(eq?.valorTotalFinal || totalEqValor)})`
                              : eq?.modalidade === 'comodato'
                              ? `Comodato: Taxa Anual ${eq?.parcelasAnual || 6}x de ${formatBRL(eq?.valorParcelaAnual || (eq?.valorFixoAnual ? eq.valorFixoAnual / (eq?.parcelasAnual || 6) : 50))}`
                              : totalEqValor > 0 ? formatBRL(totalEqValor) : 'R$ 0,00'
                          }
                        >
                          {eq?.modalidade === 'aquisicao'
                            ? `Compra ${eq?.parcelasAquisicao || 1}x ${formatBRL(eq?.valorParcelaAquisicao || (eq?.parcelasAquisicao ? (eq?.valorTotalFinal || totalEqValor) / eq.parcelasAquisicao : totalEqValor))}`
                            : eq?.modalidade === 'comodato'
                            ? `Anual ${eq?.parcelasAnual || 6}x ${formatBRL(eq?.valorParcelaAnual || (eq?.valorFixoAnual ? eq.valorFixoAnual / (eq?.parcelasAnual || 6) : 50))}`
                            : totalEqValor > 0
                            ? formatBRL(totalEqValor)
                            : 'R$ 0,00'}
                        </span>
                      </div>
                    </div>

                    {/* Detalhes, Endereço & Maps */}
                    <div className="cliente-details-section">
                      <div className="cliente-chips-row">
                        {/* Endereço com Link Direto para o Google Maps */}
                        <div className="cliente-chip" style={{ justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                            <span>📍</span>
                            <span className="cliente-chip-text" title={c.endereco || 'Endereço não informado'}>
                              {c.endereco || 'Endereço não informado'}
                            </span>
                          </div>

                          {(c.googleMapsLink || (c.latitude && c.longitude) || c.endereco) && (
                            <a
                              href={
                                c.googleMapsLink ||
                                (c.latitude && c.longitude
                                  ? `https://www.google.com/maps?q=${c.latitude},${c.longitude}`
                                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}`)
                              }
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                color: '#38bdf8',
                                fontSize: '11px',
                                textDecoration: 'none',
                                fontWeight: 700,
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '3px',
                                background: 'rgba(56, 189, 248, 0.1)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                              }}
                              title="Abrir no Google Maps"
                            >
                              <span>🗺️</span> Maps ↗
                            </a>
                          )}
                        </div>

                        {c.telefone && (
                          <div className="cliente-chip">
                            <span>📞</span>
                            <span className="cliente-chip-text">
                              <strong>Contato:</strong> {c.telefone}
                            </span>
                          </div>
                        )}

                        {/* Bloco de Resumo dos Equipamentos Instalados */}
                        {eq && (eq.modeloRadio || eq.modeloRoteador || eq.metrosCabo) ? (
                          <div
                            className="cliente-equipamentos-badge"
                            onClick={() => handleAbrirEquipamentos(c)}
                            title="Clique para editar equipamentos vinculados"
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                              <span>📡</span>
                              <span style={{ fontSize: '11px', color: '#c084fc', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {eq.modeloRadio ? `Rádio: ${eq.modeloRadio}` : ''}
                                {eq.metrosCabo ? ` • ${eq.metrosCabo}m Cabo` : ''}
                                {eq.modeloRoteador ? ` • ${eq.modeloRoteador}` : ''}
                              </span>
                            </div>
                            <span style={{ fontSize: '10.5px', color: '#34d399', fontWeight: 800, flexShrink: 0 }}>
                              {eq.modalidade === 'aquisicao'
                                ? `Compra: ${eq.parcelasAquisicao || 1}x ${formatBRL(eq.valorParcelaAquisicao || (eq.parcelasAquisicao ? (eq.valorTotalFinal || totalEqValor) / eq.parcelasAquisicao : totalEqValor))}`
                                : eq.modalidade === 'comodato'
                                ? `Comodato: Anual ${eq.parcelasAnual || 6}x ${formatBRL(eq.valorParcelaAnual || (eq.valorFixoAnual ? eq.valorFixoAnual / (eq.parcelasAnual || 6) : 50))}`
                                : totalEqValor > 0 ? formatBRL(totalEqValor) : 'R$ 0,00'}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-adicionar-equipamento-mini"
                            onClick={() => handleAbrirEquipamentos(c)}
                          >
                            <span>📡</span> Vincular Equipamentos / Antena
                          </button>
                        )}

                        {estaBloqueado && (
                          <div className="cliente-chip" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444', color: '#f87171' }}>
                            <span>⚠️</span>
                            <span className="cliente-chip-text">
                              <strong>Motivo:</strong> {c.motivoBloqueio || 'Inadimplência financeira'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* AÇÕES DO CONTAINER: VELOCIDADE, ENDEREÇO/GPS, EQUIPAMENTOS, BLOQUEIO, EXCLUIR */}
                  <div className="cliente-container-actions" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
                    {/* 1. Editar Velocidade */}
                    <button
                      type="button"
                      className="cliente-action-btn velocidade"
                      onClick={() => handleAbrirEditarVelocidade(c)}
                      title="Editar plano ou velocidade contratada"
                    >
                      <span>⚡</span> Velocidade
                    </button>

                    {/* 2. Editar Endereço & Maps */}
                    <button
                      type="button"
                      className="cliente-action-btn endereco"
                      onClick={() => handleAbrirEditarEndereco(c)}
                      title="Atualizar endereço e geolocalização no Google Maps"
                    >
                      <span>📍</span> GPS & Mapa
                    </button>

                    {/* 3. Equipamentos */}
                    <button
                      type="button"
                      className="cliente-action-btn equipamento"
                      onClick={() => handleAbrirEquipamentos(c)}
                      title="Inserir e gerenciar equipamentos instalados"
                    >
                      <span>📡</span> Equipamentos
                    </button>

                    {/* 4. Bloquear / Desbloquear Navegação */}
                    <button
                      type="button"
                      className={`cliente-action-btn ${estaBloqueado ? 'desbloquear' : 'bloquear'}`}
                      onClick={() => handleAbrirBloquearNavegacao(c)}
                      title={estaBloqueado ? 'Liberar acesso à internet' : 'Bloquear navegação do cliente'}
                    >
                      <span>{estaBloqueado ? '🔓' : '🔒'}</span> {estaBloqueado ? 'Liberar' : 'Bloquear'}
                    </button>

                    {/* 5. Excluir */}
                    <button
                      type="button"
                      className="cliente-action-btn excluir"
                      onClick={() => handleExcluir(c.id, c.nome)}
                      title="Excluir contrato de internet"
                    >
                      <span>🗑️</span> Excluir
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* TABELA DETALHADA */
        <div style={{ background: '#0f172a', borderRadius: '10px', border: '1px solid #1e293b', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#1e293b', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Cliente / Titular</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>CPF</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Endereço & Maps</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Velocidade & Plano</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Equipamentos (Total)</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Status</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {contratosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Nenhum cliente de internet encontrado.
                  </td>
                </tr>
              ) : (
                contratosFiltrados.map((c) => {
                  const estaBloqueado = Boolean(c.bloqueado || c.statusNavegacao === 'Bloqueada');
                  const eqTotal = c.equipamentos?.valorTotalEquipamentos || 0;

                  return (
                    <tr key={c.id} style={{ borderBottom: '1px solid rgba(51, 65, 85, 0.5)' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#f8fafc' }}>
                        {c.nome || '-'}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8', fontFamily: 'monospace' }}>
                        {c.cpf || '-'}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#cbd5e1', maxWidth: '240px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.endereco || '-'}
                          </span>
                          {(c.googleMapsLink || (c.latitude && c.longitude) || c.endereco) && (
                            <a
                              href={
                                c.googleMapsLink ||
                                (c.latitude && c.longitude
                                  ? `https://www.google.com/maps?q=${c.latitude},${c.longitude}`
                                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}`)
                              }
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#38bdf8', textDecoration: 'none', fontSize: '11px', fontWeight: 700 }}
                              title="Ver no Google Maps"
                            >
                              🗺️
                            </a>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <div>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '10px',
                              fontSize: '11.5px',
                              fontWeight: 800,
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                            }}
                          >
                            ⚡ {c.velocidade || 0} Mbps
                          </span>
                          <span style={{ display: 'block', fontSize: '11px', color: '#34d399', fontWeight: 700, marginTop: '2px' }}>
                            {formatBRL(c.valorPlano || c.valor || 99.9)}/mês
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            background: eqTotal > 0 || (c.equipamentos?.modalidade === 'comodato' && (c.equipamentos?.valorFixoAnual || 0) > 0) ? 'rgba(168, 85, 247, 0.15)' : 'rgba(51, 65, 85, 0.3)',
                            color: eqTotal > 0 || (c.equipamentos?.modalidade === 'comodato' && (c.equipamentos?.valorFixoAnual || 0) > 0) ? '#c084fc' : '#94a3b8',
                            border: `1px solid ${eqTotal > 0 ? 'rgba(168, 85, 247, 0.35)' : '#334155'}`,
                          }}
                          title={
                            c.equipamentos?.modalidade === 'aquisicao'
                              ? `Compra: ${c.equipamentos?.parcelasAquisicao || 1}x de ${formatBRL(c.equipamentos?.valorParcelaAquisicao || eqTotal)}`
                              : c.equipamentos?.modalidade === 'comodato'
                              ? `Comodato: Anual ${c.equipamentos?.parcelasAnual || 6}x de ${formatBRL(c.equipamentos?.valorParcelaAnual || 50)}`
                              : 'Equipamentos'
                          }
                        >
                          🛠️ {c.equipamentos?.modalidade === 'aquisicao'
                            ? `Compra ${c.equipamentos?.parcelasAquisicao || 1}x`
                            : c.equipamentos?.modalidade === 'comodato'
                            ? `Comodato (${c.equipamentos?.parcelasAnual || 6}x)`
                            : eqTotal > 0 ? formatBRL(eqTotal) : 'R$ 0,00'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: estaBloqueado ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                            color: estaBloqueado ? '#f87171' : '#34d399',
                            border: `1px solid ${estaBloqueado ? '#ef4444' : '#10b981'}`,
                          }}
                        >
                          {estaBloqueado ? '🔒 Bloqueado' : '● Ativo'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="cliente-action-btn velocidade"
                            onClick={() => handleAbrirEditarVelocidade(c)}
                            style={{ padding: '4px 6px' }}
                            title="Editar Velocidade"
                          >
                            ⚡
                          </button>
                          <button
                            type="button"
                            className="cliente-action-btn endereco"
                            onClick={() => handleAbrirEditarEndereco(c)}
                            style={{ padding: '4px 6px' }}
                            title="Editar GPS & Maps"
                          >
                            📍
                          </button>
                          <button
                            type="button"
                            className="cliente-action-btn equipamento"
                            onClick={() => handleAbrirEquipamentos(c)}
                            style={{ padding: '4px 6px' }}
                            title="Equipamentos"
                          >
                            📡
                          </button>
                          <button
                            type="button"
                            className={`cliente-action-btn ${estaBloqueado ? 'desbloquear' : 'bloquear'}`}
                            onClick={() => handleAbrirBloquearNavegacao(c)}
                            style={{ padding: '4px 6px' }}
                            title={estaBloqueado ? 'Liberar' : 'Bloquear'}
                          >
                            {estaBloqueado ? '🔓' : '🔒'}
                          </button>
                          <button
                            type="button"
                            className="cliente-action-btn excluir"
                            onClick={() => handleExcluir(c.id, c.nome)}
                            style={{ padding: '4px 6px' }}
                            title="Excluir"
                          >
                            🗑️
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

      {/* 1. MODAL: NOVO CONTRATO DE INTERNET (VELOCIDADE + VALOR + TERMINAL) */}
      <ModalContratoInternet
        isOpen={modalContratoAberto}
        onClose={() => {
          setModalContratoAberto(false);
          setContratoSelecionado(null);
        }}
        onSave={handleSalvarContrato}
        clientes={contratos}
        contratoParaEditar={contratoSelecionado}
      />

      {/* 2. MODAL: CADASTRAR CLIENTE (DADOS + GOOGLE MAPS + GPS) */}
      <ModalCadastrarClienteInternet
        isOpen={modalClienteAberto}
        onClose={() => {
          setModalClienteAberto(false);
          setClienteParaEditar(null);
        }}
        onSave={handleSalvarCliente}
        clienteParaEditar={clienteParaEditar}
      />

      {/* 3. MODAL: INSERIR EQUIPAMENTOS (RÁDIO, CABO, BARRA, ROTEADOR + TERMINAL DE TOTALIZAÇÃO) */}
      <ModalEquipamentosInternet
        isOpen={modalEquipamentoAberto}
        onClose={() => {
          setModalEquipamentoAberto(false);
          setContratoSelecionado(null);
        }}
        onSave={handleSalvarEquipamentos}
        clientes={contratos}
        contratoSelecionado={contratoSelecionado}
      />

      {/* 4. MODAL: EDITAR VELOCIDADE RÁPIDA */}
      <ModalEditarVelocidadeInternet
        isOpen={modalVelocidadeAberto}
        onClose={() => {
          setModalVelocidadeAberto(false);
          setContratoSelecionado(null);
        }}
        onSave={handleConfirmarVelocidade}
        contrato={contratoSelecionado}
      />

      {/* 5. MODAL: BLOQUEIO / LIBERAÇÃO DE NAVEGAÇÃO */}
      <ModalBloqueioNavegacaoInternet
        isOpen={modalBloqueioAberto}
        onClose={() => {
          setModalBloqueioAberto(false);
          setContratoSelecionado(null);
        }}
        onConfirm={handleConfirmarBloqueio}
        contrato={contratoSelecionado}
      />

      {/* MODAL DE CONFIRMAÇÃO DO PRÓPRIO SISTEMA PARA EXCLUSÃO DE CONTRATO */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmacaoExclusao.isOpen}
        onClose={() => setModalConfirmacaoExclusao({ isOpen: false, id: null, nome: '' })}
        onConfirmar={handleConfirmarExclusao}
        titulo="Remover Contrato de Internet"
        mensagem={`Deseja realmente remover o cadastro e contrato de internet de "${modalConfirmacaoExclusao.nome}"? Esta ação não poderá ser desfeita.`}
        textoConfirmar="Sim, Remover"
        textoCancelar="Cancelar"
        tipo="perigo"
      />
    </div>
  );
}