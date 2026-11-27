// src/pages/SalaoBeleza/GestaoFinanceiraSalao.jsx
/**
 * MÓDULO DE GESTÃO FINANCEIRA INTEGRADA - SALÃO DE BELEZA & ESTÉTICA
 * Centraliza receitas de procedimentos realizados, contas a pagar (despesas),
 * contas a receber (vendas/outros), comissões da equipe e apuração de lucros reais.
 * Desenvolvido por JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  calcularResumoFinanceiroCompletoSalao,
  listarLancamentosFinanceirosSalao,
  excluirLancamentoFinanceiroSalao,
  CATEGORIAS_DESPESAS_SALAO,
  CATEGORIAS_RECEITAS_SALAO,
  listarProfissionais,
  listarFaturasSalao,
} from '../../services/salaoBelezaService';
import ModalLancamentoSalao from './ModalLancamentoSalao';
import ModalBaixarLancamentoSalao from './ModalBaixarLancamentoSalao';
import ModalExtratoFinanceiroSalao from './ModalExtratoFinanceiroSalao';
import ModalConfirmacaoSalao from './ModalConfirmacaoSalao';
import ModalFaturaSalaoPix from './ModalFaturaSalaoPix';

export default function GestaoFinanceiraSalao({ salaoId, salao, configSalao }) {
  // Controle de Período
  const [periodo, setPeriodo] = useState('mes'); // 'hoje' | 'semana' | 'mes' | 'mes_anterior' | 'todos'
  const [dataInicioPersonalizada, setDataInicioPersonalizada] = useState('');
  const [dataFimPersonalizada, setDataFimPersonalizada] = useState('');

  // Sub-abas internas da Gestão Financeira
  const [abaInterna, setAbaInterna] = useState('resumo'); // 'resumo' | 'pagar' | 'receber' | 'servicos' | 'comissoes'

  // Dados consolidados
  const [resumo, setResumo] = useState(() => {
    try {
      return calcularResumoFinanceiroCompletoSalao(salaoId, 'mes');
    } catch {
      return null;
    }
  });
  const [todosLancamentos, setTodosLancamentos] = useState([]);
  const [profissionais, setProfissionais] = useState([]);

  // Filtros internos
  const [filtroStatusPagar, setFiltroStatusPagar] = useState('todos'); // 'todos' | 'pendentes' | 'pagos'
  const [filtroCategoriaPagar, setFiltroCategoriaPagar] = useState('todas');
  const [filtroStatusReceber, setFiltroStatusReceber] = useState('todos');
  const [filtroCategoriaReceber, setFiltroCategoriaReceber] = useState('todas');
  const [termoBusca, setTermoBusca] = useState('');

  // Modais
  const [modalLancamentoAberto, setModalLancamentoAberto] = useState(false);
  const [tipoLancamentoModal, setTipoLancamentoModal] = useState('Pagar');
  const [lancamentoEdicao, setLancamentoEdicao] = useState(null);

  const [modalBaixaAberto, setModalBaixaAberto] = useState(false);
  const [lancamentoParaBaixar, setLancamentoParaBaixar] = useState(null);

  const [modalExtratoAberto, setModalExtratoAberto] = useState(false);

  // Modal PIX Fatura SYS_JSA
  const [faturaParaPix, setFaturaParaPix] = useState(null);
  const [modalFaturaPixAberto, setModalFaturaPixAberto] = useState(false);

  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    titulo: '',
    mensagem: '',
    onConfirmar: null,
  });

  // Função central para recarregar dados do salão
  const carregarDadosFinanceiros = () => {
    try {
      const res = calcularResumoFinanceiroCompletoSalao(
        salaoId,
        periodo,
        dataInicioPersonalizada || null,
        dataFimPersonalizada || null
      );
      setResumo(res);

      const listLanc = listarLancamentosFinanceirosSalao(salaoId);
      setTodosLancamentos(listLanc);

      const listProf = listarProfissionais(salaoId);
      setProfissionais(listProf);
    } catch (err) {
      console.error('Erro ao carregar dados financeiros do salão:', err);
    }
  };

  useEffect(() => {
    carregarDadosFinanceiros();
  }, [salaoId, periodo, dataInicioPersonalizada, dataFimPersonalizada]);

  // Listener para eventos de atualização financeira ou agendamentos
  useEffect(() => {
    const handleAtualizacao = (e) => {
      if (!e.detail?.salaoId || e.detail.salaoId === salaoId) {
        carregarDadosFinanceiros();
      }
    };
    window.addEventListener('salao_financeiro_alterado', handleAtualizacao);
    window.addEventListener('salao_fatura_alterada', handleAtualizacao);
    window.addEventListener('salao_agendamentos_alterado', handleAtualizacao);
    return () => {
      window.removeEventListener('salao_financeiro_alterado', handleAtualizacao);
      window.removeEventListener('salao_fatura_alterada', handleAtualizacao);
      window.removeEventListener('salao_agendamentos_alterado', handleAtualizacao);
    };
  }, [salaoId]);

  // Nome amigável do período
  const getPeriodoNome = () => {
    if (periodo === 'hoje') return 'Hoje';
    if (periodo === 'semana') return 'Esta Semana';
    if (periodo === 'mes') return 'Este Mês';
    if (periodo === 'mes_anterior') return 'Mês Anterior';
    if (dataInicioPersonalizada || dataFimPersonalizada) {
      return `${dataInicioPersonalizada || 'Início'} até ${dataFimPersonalizada || 'Atual'}`;
    }
    return 'Geral / Todo o Histórico';
  };

  // Contas a Pagar filtradas
  const contasPagarFiltradas = useMemo(() => {
    if (!resumo?.lancamentosPeriodo) return [];
    return resumo.lancamentosPeriodo
      .filter((l) => l.tipo === 'Pagar')
      .filter((l) => {
        if (filtroStatusPagar === 'pendentes') return (l.status === 'Pendente' || l.status === 'Aguardando Aprovação') && !l.dataPagamento;
        if (filtroStatusPagar === 'pagos') return l.status === 'Pago' || Boolean(l.dataPagamento);
        return true;
      })
      .filter((l) => {
        if (filtroCategoriaPagar !== 'todas') return l.categoria === filtroCategoriaPagar;
        return true;
      })
      .filter((l) => {
        if (!termoBusca) return true;
        const q = termoBusca.toLowerCase();
        return (
          l.descricao?.toLowerCase().includes(q) ||
          l.categoria?.toLowerCase().includes(q) ||
          l.fornecedorOuCliente?.toLowerCase().includes(q)
        );
      });
  }, [resumo, filtroStatusPagar, filtroCategoriaPagar, termoBusca]);

  // Contas a Receber filtradas
  const contasReceberFiltradas = useMemo(() => {
    if (!resumo?.lancamentosPeriodo) return [];
    return resumo.lancamentosPeriodo
      .filter((l) => l.tipo === 'Receber')
      .filter((l) => {
        if (filtroStatusReceber === 'pendentes') return l.status === 'Pendente' && !l.dataPagamento;
        if (filtroStatusReceber === 'pagos') return l.status === 'Recebido' || l.status === 'Pago' || Boolean(l.dataPagamento);
        return true;
      })
      .filter((l) => {
        if (filtroCategoriaReceber !== 'todas') return l.categoria === filtroCategoriaReceber;
        return true;
      })
      .filter((l) => {
        if (!termoBusca) return true;
        const q = termoBusca.toLowerCase();
        return (
          l.descricao?.toLowerCase().includes(q) ||
          l.categoria?.toLowerCase().includes(q) ||
          l.fornecedorOuCliente?.toLowerCase().includes(q)
        );
      });
  }, [resumo, filtroStatusReceber, filtroCategoriaReceber, termoBusca]);

  // Serviços Prestados (Agendamentos Concluídos e Realizados)
  const servicosPrestados = useMemo(() => {
    if (!resumo?.agendamentosPeriodo) return [];
    return resumo.agendamentosPeriodo.filter(
      (a) => a.status === 'concluido' || a.status === 'confirmado'
    );
  }, [resumo]);

  // Comissões por Profissional
  const resumoComissoes = useMemo(() => {
    const mapa = {};
    profissionais.forEach((p) => {
      mapa[p.nome] = {
        profissional: p,
        totalAtendimentos: 0,
        faturamentoTotal: 0,
        comissaoCalculada: 0,
      };
    });

    servicosPrestados.forEach((a) => {
      const nomeProf = a.profissional || 'Sem Profissional';
      if (!mapa[nomeProf]) {
        mapa[nomeProf] = {
          profissional: { nome: nomeProf, comissao: 50 },
          totalAtendimentos: 0,
          faturamentoTotal: 0,
          comissaoCalculada: 0,
        };
      }
      const val = Number(a.valor || 0);
      mapa[nomeProf].totalAtendimentos += 1;
      mapa[nomeProf].faturamentoTotal += val;
      const pct = Number(mapa[nomeProf].profissional.comissao || 50) / 100;
      mapa[nomeProf].comissaoCalculada += val * pct;
    });

    return Object.values(mapa);
  }, [profissionais, servicosPrestados]);

  // Ações de Lançamentos
  const abrirNovoLancamento = (tipo) => {
    setTipoLancamentoModal(tipo);
    setLancamentoEdicao(null);
    setModalLancamentoAberto(true);
  };

  const abrirEdicaoLancamento = (item) => {
    setTipoLancamentoModal(item.tipo);
    setLancamentoEdicao(item);
    setModalLancamentoAberto(true);
  };

  const abrirBaixa = (item) => {
    setLancamentoParaBaixar(item);
    setModalBaixaAberto(true);
  };

  const abrirModalPixFatura = (item) => {
    let faturaObj = item.faturaOriginal;
    if (!faturaObj) {
      const faturas = listarFaturasSalao(salaoId);
      faturaObj = faturas.find((f) => f.id === item.faturaId) || {
        id: item.faturaId || `FAT-${Date.now()}`,
        valor: item.valor,
        descricao: item.descricao,
        vencimento: item.dataVencimento,
        status: item.status === 'Pago' ? 'pago' : (item.status === 'Aguardando Aprovação' ? 'aguardando_aprovacao' : 'pendente'),
        salaoNome: salao?.nome || configSalao?.nomeSalao || 'Salão de Beleza',
        mesReferencia: item.detalheDescricao || '',
      };
    }
    setFaturaParaPix(faturaObj);
    setModalFaturaPixAberto(true);
  };

  const confirmarExclusao = (item) => {
    if (item.isFaturaSysJsa) {
      toast.warn('🛡️ A Fatura SYS_JSA é oficial do sistema JSA e não pode ser excluída.');
      return;
    }
    setModalConfirmacao({
      isOpen: true,
      titulo: 'Excluir Lançamento Financeiro',
      mensagem: `Deseja realmente excluir o lançamento "${item.descricao}" no valor de R$ ${Number(item.valor || 0).toFixed(2)}? Esta ação não pode ser desfeita.`,
      onConfirmar: () => {
        try {
          excluirLancamentoFinanceiroSalao(salaoId, item.id);
          toast.info(`Lançamento "${item.descricao}" removido.`);
          carregarDadosFinanceiros();
        } catch (err) {
          toast.error(err.message || 'Erro ao excluir lançamento.');
        }
      },
    });
  };

  return (
    <div className="gestao-financeira-salao-container" style={{ animation: 'fadeIn 0.3s ease' }}>
      {/* Barra de Ações Superiores & Seletor de Período */}
      <div
        className="fin-top-bar"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          padding: '16px 20px',
          background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(30, 41, 59, 0.8) 100%)',
          borderRadius: '16px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          marginBottom: '20px',
        }}
      >
        {/* Filtros de Período Rápidos */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: 600 }}>
            📅 Período:
          </span>
          {[
            { id: 'hoje', label: 'Hoje' },
            { id: 'semana', label: 'Esta Semana' },
            { id: 'mes', label: 'Este Mês' },
            { id: 'mes_anterior', label: 'Mês Anterior' },
            { id: 'todos', label: 'Geral' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPeriodo(p.id);
                setDataInicioPersonalizada('');
                setDataFimPersonalizada('');
              }}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: periodo === p.id ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                background: periodo === p.id ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                color: periodo === p.id ? '#38bdf8' : '#cbd5e1',
                fontSize: '0.82rem',
                fontWeight: periodo === p.id ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Botões de Ação Financeira */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => abrirNovoLancamento('Pagar')}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(225, 29, 72, 0.35)',
            }}
          >
            <span>+</span> Nova Despesa (A Pagar)
          </button>

          <button
            type="button"
            onClick={() => abrirNovoLancamento('Receber')}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
            }}
          >
            <span>+</span> Nova Receita (A Receber)
          </button>

          <button
            type="button"
            onClick={() => setModalExtratoAberto(true)}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              background: 'rgba(56, 189, 248, 0.12)',
              color: '#38bdf8',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>📊</span> Extrato & DRE
          </button>
        </div>
      </div>

      {/* Cards de Métricas e KPIs Financeiros */}
      {resumo && (
        <div
          className="kpis-financeiro-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '16px',
            marginBottom: '24px',
          }}
        >
          {/* 1. Faturamento Total Realizado */}
          <div
            style={{
              background: 'linear-gradient(145deg, #0f1f1d 0%, #0d281e 100%)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              borderRadius: '16px',
              padding: '18px 20px',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.3), 0 0 15px rgba(16, 185, 129, 0.1)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: '#10b981', fontWeight: 800, letterSpacing: '0.5px' }}>
                Entradas Realizadas
              </span>
              <span style={{ fontSize: '20px' }}>💵</span>
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#34d399', letterSpacing: '-0.5px' }}>
              R$ {Number(resumo?.totalReceitasRealizadas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Atendimentos: <strong>R$ {Number(resumo?.faturamentoServicosRealizado || 0).toFixed(2)}</strong></span>
              <span>Extras: <strong>R$ {Number(resumo?.totalReceitasExtrasRecebidas || 0).toFixed(2)}</strong></span>
            </div>
          </div>

          {/* 2. Total Despesas Pagas */}
          <div
            style={{
              background: 'linear-gradient(145deg, #241219 0%, #30141f 100%)',
              border: '1px solid rgba(244, 63, 94, 0.35)',
              borderRadius: '16px',
              padding: '18px 20px',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.3), 0 0 15px rgba(244, 63, 94, 0.1)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: '#f43f5e', fontWeight: 800, letterSpacing: '0.5px' }}>
                Despesas Pagas
              </span>
              <span style={{ fontSize: '20px' }}>🔴</span>
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fb7185', letterSpacing: '-0.5px' }}>
              R$ {Number(resumo?.totalDespesasPagas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '6px' }}>
              <span>{Number(resumo?.qtdDespesasPagas || 0)} contas quitadas no período</span>
            </div>
          </div>

          {/* 3. Lucro Líquido Real */}
          <div
            style={{
              background: Number(resumo?.lucroLiquidoReal || 0) >= 0
                ? 'linear-gradient(145deg, #0d2137 0%, #0a334c 100%)'
                : 'linear-gradient(145deg, #2a1012 0%, #3d1519 100%)',
              border: `1px solid ${Number(resumo?.lucroLiquidoReal || 0) >= 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.45)'}`,
              borderRadius: '16px',
              padding: '18px 20px',
              boxShadow: `0 8px 20px rgba(0, 0, 0, 0.3), 0 0 15px ${Number(resumo?.lucroLiquidoReal || 0) >= 0 ? 'rgba(56, 189, 248, 0.15)' : 'rgba(239, 68, 68, 0.15)'}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: Number(resumo?.lucroLiquidoReal || 0) >= 0 ? '#38bdf8' : '#f87171', fontWeight: 800, letterSpacing: '0.5px' }}>
                Lucro Líquido Real ({Number(resumo?.margemLucroPercentual || 0)}%)
              </span>
              <span style={{ fontSize: '20px' }}>💎</span>
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: Number(resumo?.lucroLiquidoReal || 0) >= 0 ? '#67e8f9' : '#f87171', letterSpacing: '-0.5px' }}>
              R$ {Number(resumo?.lucroLiquidoReal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '6px' }}>
              <span>Margem líquida de lucro: <strong>{Number(resumo?.margemLucroPercentual || 0)}%</strong></span>
            </div>
          </div>

          {/* 4. Previsão Pendente (A Receber - A Pagar) */}
          <div
            style={{
              background: 'linear-gradient(145deg, #1d1830 0%, #261f43 100%)',
              border: '1px solid rgba(168, 85, 247, 0.35)',
              borderRadius: '16px',
              padding: '18px 20px',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.3), 0 0 15px rgba(168, 85, 247, 0.1)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: '#c084fc', fontWeight: 800, letterSpacing: '0.5px' }}>
                Saldo Previsto Pendente
              </span>
              <span style={{ fontSize: '20px' }}>⏳</span>
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#d8b4fe', letterSpacing: '-0.5px' }}>
              R$ {(Number(resumo?.totalPrevisaoReceber || 0) - Number(resumo?.totalPrevisaoPagar || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>A Receber: <strong>R$ {Number(resumo?.totalPrevisaoReceber || 0).toFixed(2)}</strong></span>
              <span>A Pagar: <strong>R$ {Number(resumo?.totalPrevisaoPagar || 0).toFixed(2)}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* Navegação de Sub-Abas Financeiras */}
      <div
        className="fin-subtabs-bar"
        style={{
          display: 'flex',
          gap: '10px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          marginBottom: '20px',
          overflowX: 'auto',
          paddingBottom: '8px',
        }}
      >
        {[
          { id: 'resumo', label: '📊 Visão Geral', count: null },
          { id: 'pagar', label: '🔴 Contas a Pagar', count: contasPagarFiltradas.length },
          { id: 'receber', label: '🟢 Contas a Receber', count: contasReceberFiltradas.length },
          { id: 'servicos', label: '✂️ Atendimentos / Serviços', count: servicosPrestados.length },
          { id: 'comissoes', label: '👥 Comissões da Equipe', count: resumoComissoes.length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setAbaInterna(tab.id)}
            style={{
              padding: '10px 18px',
              borderRadius: '12px 12px 0 0',
              border: 'none',
              background: abaInterna === tab.id ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
              borderBottom: abaInterna === tab.id ? '2px solid #38bdf8' : '2px solid transparent',
              color: abaInterna === tab.id ? '#38bdf8' : '#94a3b8',
              fontWeight: abaInterna === tab.id ? 700 : 500,
              fontSize: '0.9rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s',
            }}
          >
            {tab.label}
            {tab.count !== null && (
              <span
                style={{
                  fontSize: '0.72rem',
                  padding: '2px 7px',
                  borderRadius: '10px',
                  background: abaInterna === tab.id ? 'rgba(56, 189, 248, 0.3)' : 'rgba(255, 255, 255, 0.08)',
                  color: abaInterna === tab.id ? '#fff' : '#94a3b8',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* CONTEÚDO DA ABA 1: VISÃO GERAL / RESUMO */}
      {abaInterna === 'resumo' && resumo && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
          {/* Card: Próximas Despesas a Pagar */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              borderRadius: '16px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h4 style={{ margin: 0, color: '#f43f5e', fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🔴</span> Próximas Contas a Pagar (Pendentes)
              </h4>
              <button
                type="button"
                onClick={() => setAbaInterna('pagar')}
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600 }}
              >
                Ver todas →
              </button>
            </div>

            {contasPagarFiltradas.filter((l) => (l.status === 'Pendente' || l.status === 'Aguardando Aprovação') && !l.dataPagamento).length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                🎉 Nenhuma conta a pagar pendente no período!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {contasPagarFiltradas
                  .filter((l) => (l.status === 'Pendente' || l.status === 'Aguardando Aprovação') && !l.dataPagamento)
                  .slice(0, 5)
                  .map((l) => {
                    const isFatura = l.isFaturaSysJsa || l.categoria?.includes('SYS_JSA');
                    const isAguardando = l.status === 'Aguardando Aprovação';
                    return (
                      <div
                        key={l.id}
                        style={{
                          padding: '12px 14px',
                          background: isFatura
                            ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.12) 0%, rgba(30, 41, 59, 0.75) 100%)'
                            : 'rgba(30, 41, 59, 0.5)',
                          borderRadius: '10px',
                          border: isFatura
                            ? '1.5px solid rgba(56, 189, 248, 0.45)'
                            : '1px solid rgba(244, 63, 94, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '0.9rem' }}>
                              {l.descricao}
                            </span>
                            {isFatura && (
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, rgba(139, 92, 246, 0.25) 100%)',
                                  color: '#38bdf8',
                                  border: '1px solid rgba(56, 189, 248, 0.5)',
                                }}
                              >
                                🛡️ SYS_JSA OFICIAL
                              </span>
                            )}
                            {isAguardando && (
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  background: 'rgba(234, 179, 8, 0.2)',
                                  color: '#facc15',
                                  border: '1px solid rgba(234, 179, 8, 0.4)',
                                }}
                              >
                                ⏳ Em Aprovação
                              </span>
                            )}
                          </div>
                          <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '2px' }}>
                            Vencimento: {l.dataVencimento ? l.dataVencimento.split('-').reverse().join('/') : '-'} • {l.categoria}
                            {l.detalheDescricao && (
                              <span style={{ marginLeft: '6px', color: '#cbd5e1' }}>({l.detalheDescricao})</span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ color: isFatura ? '#38bdf8' : '#f43f5e', fontWeight: 800, fontSize: '1rem' }}>
                            R$ {Number(l.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                          {isFatura ? (
                            <button
                              type="button"
                              onClick={() => abrirModalPixFatura(l)}
                              style={{
                                padding: '6px 14px',
                                borderRadius: '8px',
                                background: isAguardando
                                  ? 'rgba(234, 179, 8, 0.2)'
                                  : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                                border: isAguardando
                                  ? '1px solid rgba(234, 179, 8, 0.4)'
                                  : '1px solid #38bdf8',
                                color: isAguardando ? '#facc15' : '#fff',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                                boxShadow: isAguardando ? 'none' : '0 2px 8px rgba(2, 132, 199, 0.35)',
                              }}
                            >
                              <span>💳</span> {isAguardando ? 'Ver Comprovante' : 'Pagar PIX'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => abrirBaixa(l)}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '8px',
                                background: '#f43f5e',
                                border: 'none',
                                color: '#fff',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Pagar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Card: Últimos Atendimentos Realizados */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              borderRadius: '16px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h4 style={{ margin: 0, color: '#10b981', fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>✂️</span> Faturamento de Procedimentos Concluídos
              </h4>
              <button
                type="button"
                onClick={() => setAbaInterna('servicos')}
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600 }}
              >
                Ver todos →
              </button>
            </div>

            {servicosPrestados.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                Nenhum procedimento concluído no período.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {servicosPrestados.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: '12px 14px',
                      background: 'rgba(30, 41, 59, 0.5)',
                      borderRadius: '10px',
                      border: '1px solid rgba(16, 185, 129, 0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ color: '#f1f5f9', fontWeight: 600, fontSize: '0.9rem' }}>
                        {a.servico || 'Procedimento'}
                      </div>
                      <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
                        Cliente: <strong>{a.clienteNome || 'Cliente'}</strong> • Profissional: {a.profissional || 'Equipe'}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ color: '#10b981', fontWeight: 800, fontSize: '1rem' }}>
                        + R$ {Number(a.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {a.data ? a.data.split('-').reverse().join('/') : '-'} às {a.horario || ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTEÚDO DA ABA 2: CONTAS A PAGAR */}
      {abaInterna === 'pagar' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          {/* Filtros da Tabela */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Buscar por descrição, fornecedor..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  width: '240px',
                }}
              />
              <select
                value={filtroStatusPagar}
                onChange={(e) => setFiltroStatusPagar(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                }}
              >
                <option value="todos">Status: Todos</option>
                <option value="pendentes">Apenas Pendentes</option>
                <option value="pagos">Apenas Pagos</option>
              </select>

              <select
                value={filtroCategoriaPagar}
                onChange={(e) => setFiltroCategoriaPagar(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                }}
              >
                <option value="todas">Categoria: Todas</option>
                {CATEGORIAS_DESPESAS_SALAO.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => abrirNovoLancamento('Pagar')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                background: '#f43f5e',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Adicionar Conta a Pagar
            </button>
          </div>

          {/* Tabela de Contas a Pagar */}
          {contasPagarFiltradas.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhuma conta a pagar encontrada para os filtros selecionados.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'rgba(30, 41, 59, 0.8)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Vencimento</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Descrição</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Categoria</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Fornecedor / Favorecido</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Status</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'right' }}>Valor</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {contasPagarFiltradas.map((l, idx) => {
                    const isPago = l.status === 'Pago' || Boolean(l.dataPagamento);
                    const isFatura = l.isFaturaSysJsa || l.categoria?.includes('SYS_JSA');
                    const isAguardando = l.status === 'Aguardando Aprovação' || l.faturaOriginal?.status === 'aguardando_aprovacao';
                    return (
                      <tr
                        key={l.id || idx}
                        style={{
                          background: isFatura
                            ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.08) 0%, rgba(30, 41, 59, 0.4) 100%)'
                            : (idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent'),
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        }}
                      >
                        <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                          {l.dataVencimento ? l.dataVencimento.split('-').reverse().join('/') : '-'}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#f1f5f9', fontWeight: 600 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span>{l.descricao}</span>
                            {isFatura && (
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, rgba(139, 92, 246, 0.25) 100%)',
                                  color: '#38bdf8',
                                  border: '1px solid rgba(56, 189, 248, 0.5)',
                                  letterSpacing: '0.5px',
                                }}
                              >
                                🛡️ SYS_JSA OFICIAL
                              </span>
                            )}
                          </div>
                          {l.detalheDescricao && (
                            <div style={{ color: '#94a3b8', fontSize: '0.72rem', marginTop: '2px' }}>
                              {l.detalheDescricao}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#94a3b8' }}>
                          {l.categoria}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                          {l.fornecedorOuCliente || '-'}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          {isAguardando ? (
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: 'rgba(234, 179, 8, 0.2)',
                                color: '#facc15',
                                border: '1px solid rgba(234, 179, 8, 0.4)',
                              }}
                            >
                              ⏳ Aguardando Aprovação
                            </span>
                          ) : (
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: isPago ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
                                color: isPago ? '#34d399' : '#fb7185',
                                border: `1px solid ${isPago ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)'}`,
                              }}
                            >
                              {isPago ? 'Pago' : 'Pendente'}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: isFatura ? '#38bdf8' : '#f43f5e' }}>
                          R$ {Number(l.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            {isFatura ? (
                              <button
                                type="button"
                                onClick={() => abrirModalPixFatura(l)}
                                title="Visualizar Fatura SYS_JSA, QR Code PIX e Comprovante"
                                style={{
                                  padding: '5px 12px',
                                  borderRadius: '8px',
                                  background: isPago
                                    ? 'rgba(56, 189, 248, 0.2)'
                                    : (isAguardando ? 'rgba(234, 179, 8, 0.2)' : 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.35) 100%)'),
                                  border: isPago
                                    ? '1px solid rgba(56, 189, 248, 0.5)'
                                    : (isAguardando ? '1px solid rgba(234, 179, 8, 0.4)' : '1px solid #10b981'),
                                  color: isPago ? '#38bdf8' : (isAguardando ? '#facc15' : '#34d399'),
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  boxShadow: isPago || isAguardando ? 'none' : '0 2px 8px rgba(16, 185, 129, 0.25)',
                                }}
                              >
                                <span>💳</span> {isPago ? 'Ver Fatura PIX' : (isAguardando ? 'Ver Comprovante' : 'Pagar / Ver PIX')}
                              </button>
                            ) : (
                              <>
                                {!isPago && (
                                  <button
                                    type="button"
                                    onClick={() => abrirBaixa(l)}
                                    title="Liquidar / Pagar Despesa"
                                    style={{
                                      padding: '4px 10px',
                                      borderRadius: '6px',
                                      background: 'rgba(16, 185, 129, 0.2)',
                                      border: '1px solid rgba(16, 185, 129, 0.4)',
                                      color: '#34d399',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    Pagar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => abrirEdicaoLancamento(l)}
                                  title="Editar Lançamento"
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    background: 'rgba(56, 189, 248, 0.15)',
                                    border: '1px solid rgba(56, 189, 248, 0.3)',
                                    color: '#38bdf8',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                  }}
                                >
                                  ✏️
                                </button>
                                <button
                                  type="button"
                                  onClick={() => confirmarExclusao(l)}
                                  title="Excluir Lançamento"
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    background: 'rgba(239, 68, 68, 0.15)',
                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                    color: '#f87171',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                  }}
                                >
                                  🗑️
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CONTEÚDO DA ABA 3: CONTAS A RECEBER */}
      {abaInterna === 'receber' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          {/* Filtros da Tabela */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Buscar por descrição, cliente..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  width: '240px',
                }}
              />
              <select
                value={filtroStatusReceber}
                onChange={(e) => setFiltroStatusReceber(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                }}
              >
                <option value="todos">Status: Todos</option>
                <option value="pendentes">Apenas Pendentes</option>
                <option value="pagos">Apenas Recebidos</option>
              </select>

              <select
                value={filtroCategoriaReceber}
                onChange={(e) => setFiltroCategoriaReceber(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(30, 41, 59, 0.7)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  fontSize: '0.85rem',
                }}
              >
                <option value="todas">Categoria: Todas</option>
                {CATEGORIAS_RECEITAS_SALAO.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => abrirNovoLancamento('Receber')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                background: '#059669',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Adicionar Conta a Receber
            </button>
          </div>

          {/* Tabela de Contas a Receber */}
          {contasReceberFiltradas.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhuma conta a receber encontrada para os filtros selecionados.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'rgba(30, 41, 59, 0.8)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Vencimento</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Descrição</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Categoria</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Cliente / Pagador</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Status</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'right' }}>Valor</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {contasReceberFiltradas.map((l, idx) => {
                    const isRecebido = l.status === 'Recebido' || l.status === 'Pago' || Boolean(l.dataPagamento);
                    return (
                      <tr
                        key={l.id || idx}
                        style={{
                          background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        }}
                      >
                        <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                          {l.dataVencimento ? l.dataVencimento.split('-').reverse().join('/') : '-'}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#f1f5f9', fontWeight: 600 }}>
                          {l.descricao}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#94a3b8' }}>
                          {l.categoria}
                        </td>
                        <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                          {l.fornecedorOuCliente || '-'}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: isRecebido ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                              color: isRecebido ? '#34d399' : '#fbbf24',
                              border: `1px solid ${isRecebido ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                            }}
                          >
                            {isRecebido ? 'Recebido' : 'Pendente'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#10b981' }}>
                          + R$ {Number(l.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            {!isRecebido && (
                              <button
                                type="button"
                                onClick={() => abrirBaixa(l)}
                                title="Confirmar Recebimento"
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '6px',
                                  background: 'rgba(16, 185, 129, 0.2)',
                                  border: '1px solid rgba(16, 185, 129, 0.4)',
                                  color: '#34d399',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Receber
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => abrirEdicaoLancamento(l)}
                              title="Editar Lançamento"
                              style={{
                                padding: '4px 8px',
                                borderRadius: '6px',
                                background: 'rgba(56, 189, 248, 0.15)',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                color: '#38bdf8',
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                              }}
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              onClick={() => confirmarExclusao(l)}
                              title="Excluir Lançamento"
                              style={{
                                padding: '4px 8px',
                                borderRadius: '6px',
                                background: 'rgba(239, 68, 68, 0.15)',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                color: '#f87171',
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                              }}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CONTEÚDO DA ABA 4: ATENDIMENTOS / SERVIÇOS PRESTADOS */}
      {abaInterna === 'servicos' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h4 style={{ margin: 0, color: '#f8fafc', fontSize: '1rem', fontWeight: 700 }}>
              Procedimentos e Atendimentos Realizados no Período ({servicosPrestados.length})
            </h4>
            <div style={{ fontSize: '0.9rem', color: '#10b981', fontWeight: 800 }}>
              Total Faturado: R$ {Number(resumo?.faturamentoServicosRealizado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          {servicosPrestados.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              Nenhum agendamento com status concluído ou confirmado no período selecionado.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'rgba(30, 41, 59, 0.8)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Data & Horário</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Procedimento / Serviço</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Cliente</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Profissional</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Forma Pagamento</th>
                    <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'right' }}>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {servicosPrestados.map((a, idx) => (
                    <tr
                      key={a.id || idx}
                      style={{
                        background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                      }}
                    >
                      <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                        {a.data ? a.data.split('-').reverse().join('/') : '-'} às {a.horario || ''}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#f1f5f9', fontWeight: 600 }}>
                        {a.servico || 'Serviço'}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#cbd5e1' }}>
                        {a.clienteNome || 'Cliente'} {a.clienteTelefone ? `(${a.clienteTelefone})` : ''}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#38bdf8' }}>
                        {a.profissional || 'Equipe'}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#94a3b8' }}>
                        {a.formaPagamento || 'PIX'}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800, color: '#10b981' }}>
                        + R$ {Number(a.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CONTEÚDO DA ABA 5: COMISSÕES DA EQUIPE */}
      {abaInterna === 'comissoes' && (
        <div style={{ background: 'rgba(15, 23, 42, 0.6)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '20px' }}>
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 4px 0', color: '#f8fafc', fontSize: '1rem', fontWeight: 700 }}>
              Apuração de Comissões e Repasses a Profissionais
            </h4>
            <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
              Baseado nos atendimentos finalizados de cada profissional no período ({getPeriodoNome()})
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(30, 41, 59, 0.8)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                  <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Profissional</th>
                  <th style={{ padding: '10px 12px', color: '#94a3b8' }}>Especialidade</th>
                  <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'center' }}>% Comissão</th>
                  <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'center' }}>Atendimentos</th>
                  <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'right' }}>Total Produzido</th>
                  <th style={{ padding: '10px 12px', color: '#94a3b8', textAlign: 'right' }}>Comissão a Pagar</th>
                </tr>
              </thead>
              <tbody>
                {resumoComissoes.map((c, idx) => (
                  <tr
                    key={c.profissional.id || idx}
                    style={{
                      background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                    }}
                  >
                    <td style={{ padding: '10px 12px', color: '#f1f5f9', fontWeight: 700 }}>
                      {c.profissional.nome}
                    </td>
                    <td style={{ padding: '10px 12px', color: '#94a3b8' }}>
                      {c.profissional.especialidade || 'Estética & Beleza'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#38bdf8', fontWeight: 600 }}>
                      {c.profissional.comissao || 50}%
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#cbd5e1' }}>
                      {c.totalAtendimentos}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: '#cbd5e1', fontWeight: 600 }}>
                      R$ {c.faturamentoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: '#f43f5e', fontWeight: 800 }}>
                      R$ {c.comissaoCalculada.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Adicionar / Editar Lançamento */}
      <ModalLancamentoSalao
        isOpen={modalLancamentoAberto}
        onClose={() => setModalLancamentoAberto(false)}
        onSalvo={() => {
          carregarDadosFinanceiros();
          setModalLancamentoAberto(false);
        }}
        tipoInicial={tipoLancamentoModal}
        lancamentoParaEditar={lancamentoEdicao}
        salaoId={salaoId}
        salaoNome={salao?.nome || configSalao?.nomeSalao}
      />

      {/* Modal de Baixa Rápida */}
      <ModalBaixarLancamentoSalao
        isOpen={modalBaixaAberto}
        onClose={() => setModalBaixaAberto(false)}
        onSucesso={() => {
          carregarDadosFinanceiros();
          setModalBaixaAberto(false);
        }}
        lancamento={lancamentoParaBaixar}
        salaoId={salaoId}
      />

      {/* Modal de Extrato Financeiro & DRE */}
      <ModalExtratoFinanceiroSalao
        isOpen={modalExtratoAberto}
        onClose={() => setModalExtratoAberto(false)}
        dadosFinanceiros={resumo}
        salaoNome={salao?.nome || configSalao?.nomeSalao}
        configSalao={configSalao}
        periodoNome={getPeriodoNome()}
      />

      {/* Modal de Confirmação customizado */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmacao.isOpen}
        onClose={() => setModalConfirmacao((prev) => ({ ...prev, isOpen: false }))}
        onConfirmar={() => {
          if (modalConfirmacao.onConfirmar) modalConfirmacao.onConfirmar();
          setModalConfirmacao((prev) => ({ ...prev, isOpen: false }));
        }}
        titulo={modalConfirmacao.titulo}
        mensagem={modalConfirmacao.mensagem}
        tipo="perigo"
      />

      {/* Modal de Pagamento da Fatura SYS_JSA via PIX e Envio de Comprovante */}
      <ModalFaturaSalaoPix
        isOpen={modalFaturaPixAberto}
        onClose={() => setModalFaturaPixAberto(false)}
        fatura={faturaParaPix}
        salaoId={salaoId}
        onComprovanteEnviado={() => {
          carregarDadosFinanceiros();
          toast.success('Comprovante enviado com sucesso! Aguarde a aprovação do Administrador.');
        }}
      />
    </div>
  );
}
