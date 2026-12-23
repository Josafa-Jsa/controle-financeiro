// src/pages/Combustivel/CombustivelHerbicidasPage.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  listarTanques,
  listarEntradas,
  listarAbastecimentosCaminhoes,
  listarAplicacoesHerbicidas,
  registrarAbastecimentoVeiculo,
  excluirEntradaTanque,
  excluirAbastecimentoVeiculo,
  excluirAplicacaoHerbicida,
  listarRequisicoesFrota,
  excluirRequisicaoFrota,
} from '../../services/combustivelHerbicidasService';
import ModalEntradaCombustivel from './ModalEntradaCombustivel';
import ModalAplicacaoHerbicida from './ModalAplicacaoHerbicida';
import ModalControleAbastecimento from '../Estoque/ModalControleAbastecimento';
import ModalExcluirMovimentacaoCombustivel from './ModalExcluirMovimentacaoCombustivel';
import ModalConfirmacaoSistema from '../Estoque/ModalConfirmacaoSistema';
import ModalVisualizadorDocumento from '../Uniformes/ModalVisualizadorDocumento';
import ModalAcaoTanque from './ModalAcaoTanque';
import ModalComprovanteOperacao from './ModalComprovanteOperacao';
import ModalRelatorioAbastecimento from './ModalRelatorioAbastecimento';
import ModalGerarRequisicao from './ModalGerarRequisicao';
import { gerarRequisicaoFrotaBlob } from '../../utils/gerarRequisicaoFrotaPDF';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import { getUser, isAdmin } from '../../auth/auth';
import { LISTA_FILIAIS_SISTEMA, normalizarNomeFilial } from '../../utils/filialUtils';
import { toast } from 'react-toastify';
import './combustivel.css';

export default function CombustivelHerbicidasPage({
  embeddedInAgro = false,
  onDadosAlterados = null,
} = {}) {
  const [tanques, setTanques] = useState([]);
  const [entradas, setEntradas] = useState([]);
  const [abastecimentos, setAbastecimentos] = useState([]);
  const [aplicacoes, setAplicacoes] = useState([]);
  const [requisicoes, setRequisicoes] = useState([]);
  const [filtroTipoRequisicao, setFiltroTipoRequisicao] = useState('todos');
  const [modalExcluirReq, setModalExcluirReq] = useState({ isOpen: false, req: null });
  const [docRequisicaoPreview, setDocRequisicaoPreview] = useState({
    isOpen: false,
    titulo: '',
    subtitulo: '',
    blob: null,
    nomeArquivo: '',
  });

  // Aba Padrão: 'todas' (relaciona todas as entradas, saídas, baixas e defensivos)
  const [abaAtiva, setAbaAtiva] = useState('todas'); // 'todas', 'abastecimentos', 'herbicidas', 'entradas'

  // Modais
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [modalAbastecerAberto, setModalAbastecerAberto] = useState(false);
  const [modalAplicacaoAberto, setModalAplicacaoAberto] = useState(false);
  const [modalExcluirMov, setModalExcluirMov] = useState({ isOpen: false, item: null });

  // Ação Rápida de Clique no Tanque & Comprovante Oficial
  const [tanqueSelecionado, setTanqueSelecionado] = useState(null);
  const [modalAcaoTanqueAberto, setModalAcaoTanqueAberto] = useState(false);
  const [dadosComprovante, setDadosComprovante] = useState(null);
  const [modalComprovanteAberto, setModalComprovanteAberto] = useState(false);
  const [modalRelatorioAberto, setModalRelatorioAberto] = useState(false);
  const [modalRequisicaoAberto, setModalRequisicaoAberto] = useState(false);

  // Estados de Filtro DRAFT & APLICADO
  const [buscaInput, setBuscaInput] = useState('');
  const [filtroTipoOperacao, setFiltroTipoOperacao] = useState('todos');
  const [filtroTanqueId, setFiltroTanqueId] = useState('todos');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  const [appliedBusca, setAppliedBusca] = useState('');
  const [appliedTipoOperacao, setAppliedTipoOperacao] = useState('todos');
  const [appliedTanqueId, setAppliedTanqueId] = useState('todos');
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');

  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const intervalFiltroRef = useRef(null);

  // Efeito Físico de Balanço Amortecido dos Líquidos ao passar o cursor do mouse
  const [balancoTanques, setBalancoTanques] = useState({}); // { [tanqueId]: { direcao: 'direita' | 'esquerda', key: number } }
  const lastMousePosRef = useRef({}); // { [tanqueId]: { x: number, time: number } }
  const timersBalancoRef = useRef({}); // { [tanqueId]: timeoutId }

  const dispararBalancoTanque = (tanqueId, direcao = 'direita') => {
    if (timersBalancoRef.current[tanqueId]) {
      clearTimeout(timersBalancoRef.current[tanqueId]);
    }

    setBalancoTanques((prev) => ({
      ...prev,
      [tanqueId]: {
        direcao,
        key: (prev[tanqueId]?.key || 0) + 1,
      },
    }));

    // Duração do balanço amortecido: 2400ms (2.4s) até parar aos poucos por completo
    timersBalancoRef.current[tanqueId] = setTimeout(() => {
      setBalancoTanques((prev) => {
        const novo = { ...prev };
        delete novo[tanqueId];
        return novo;
      });
      delete timersBalancoRef.current[tanqueId];
    }, 2400);
  };

  const handleMouseEnterTanque = (tanqueId, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const centroX = rect.left + rect.width / 2;
    // Se o cursor entrou mais pela esquerda, o impulso inicial leva o líquido para a direita, e vice-versa
    const direcao = e.clientX < centroX ? 'direita' : 'esquerda';
    lastMousePosRef.current[tanqueId] = { x: e.clientX, time: Date.now() };
    dispararBalancoTanque(tanqueId, direcao);
  };

  const handleMouseMoveTanque = (tanqueId, e) => {
    const last = lastMousePosRef.current[tanqueId];
    const now = Date.now();
    const currentX = e.clientX;

    if (!last) {
      lastMousePosRef.current[tanqueId] = { x: currentX, time: now };
      return;
    }

    const deltaX = currentX - last.x;
    const deltaTime = now - last.time;

    // Se o usuário movimentou o cursor pelo card (> 10px) e com intervalo de pelo menos 300ms
    if (Math.abs(deltaX) > 10 && deltaTime > 300) {
      const direcao = deltaX > 0 ? 'direita' : 'esquerda';
      dispararBalancoTanque(tanqueId, direcao);
      lastMousePosRef.current[tanqueId] = { x: currentX, time: now };
    } else if (deltaTime > 200) {
      lastMousePosRef.current[tanqueId] = { x: currentX, time: now };
    }
  };

  useEffect(() => {
    return () => {
      Object.values(timersBalancoRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  const curUser = getUser() || {};
  const isUserAdmin = isAdmin(curUser);
  const filialUsuario = normalizarNomeFilial(
    curUser.filial ||
    curUser.user_filial ||
    (typeof window !== 'undefined' ? localStorage.getItem('usuario_filial') : null) ||
    'Filial 1'
  );

  // Unidade/Filial Ativa: fixada para usuários comuns; configurável para administradores
  const [filialAtiva, setFilialAtiva] = useState(filialUsuario);

  const carregarDados = (filial = filialAtiva) => {
    setTanques(listarTanques(filial));
    setEntradas(listarEntradas(filial));
    setAbastecimentos(listarAbastecimentosCaminhoes(filial));
    setAplicacoes(listarAplicacoesHerbicidas(filial));
    setRequisicoes(listarRequisicoesFrota(filial));
  };

  useEffect(() => {
    carregarDados(filialAtiva);
  }, [filialAtiva]);

  useEffect(() => {
    const handleAtualizacao = () => carregarDados(filialAtiva);
    window.addEventListener('jsa:combustivel_atualizado', handleAtualizacao);
    window.addEventListener('jsa:abastecimentos_atualizados', handleAtualizacao);
    window.addEventListener('jsa:requisicoes_combustivel_atualizadas', handleAtualizacao);
    return () => {
      window.removeEventListener('jsa:combustivel_atualizado', handleAtualizacao);
      window.removeEventListener('jsa:abastecimentos_atualizados', handleAtualizacao);
      window.removeEventListener('jsa:requisicoes_combustivel_atualizadas', handleAtualizacao);
    };
  }, [filialAtiva]);

  const dispararAnimacaoAmpulheta = () => {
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
    }, 25);
  };

  const handleExecutarPesquisa = () => {
    setAppliedBusca(buscaInput);
    setAppliedTipoOperacao(filtroTipoOperacao);
    setAppliedTanqueId(filtroTanqueId);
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

  const handleLimparFiltros = () => {
    setBuscaInput('');
    setFiltroTipoOperacao('todos');
    setFiltroTanqueId('todos');
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setAppliedBusca('');
    setAppliedTipoOperacao('todos');
    setAppliedTanqueId('todos');
    setAppliedDataInicio('');
    setAppliedDataFim('');
    dispararAnimacaoAmpulheta();
  };

  // Consolidação de Todas as Movimentações (Entradas, Saídas, Abastecimentos e Herbicidas)
  const todasMovimentacoes = useMemo(() => {
    const lista = [];

    // Abastecimentos e saídas
    (abastecimentos || []).forEach((item) => {
      lista.push({
        ...item,
        tipoOperacao: item.tipoOperacao || 'abastecimento',
        tanqueNome: item.tanqueNome || item.tipoCombustivel || 'Diesel S10',
      });
    });

    // Entradas e reabastecimentos nos tanques
    (entradas || []).forEach((item) => {
      const tAlvo = tanques.find((t) => t.id === item.tanqueId);
      lista.push({
        ...item,
        tipoOperacao: 'entrada',
        tanqueNome: item.tanqueNome || tAlvo?.nome || item.tanqueId || 'Tanque Central',
      });
    });

    // Aplicações de defensivos e herbicidas
    (aplicacoes || []).forEach((item) => {
      lista.push({
        ...item,
        tipoOperacao: 'herbicida',
        tanqueNome: item.tanqueNome || 'Reservatório de Herbicidas & Defensivos',
      });
    });

    return lista.sort((a, b) => {
      const dtA = new Date(`${a.data || '1970-01-01'}T${a.hora || '00:00'}:00`).getTime();
      const dtB = new Date(`${b.data || '1970-01-01'}T${b.hora || '00:00'}:00`).getTime();
      return dtB - dtA;
    });
  }, [abastecimentos, entradas, aplicacoes, tanques]);

  // Filtragem Consolidada de Todas as Movimentações
  const todasMovimentacoesFiltradas = useMemo(() => {
    return todasMovimentacoes.filter((item) => {
      if (appliedTipoOperacao !== 'todos') {
        if (appliedTipoOperacao === 'abastecimento' && item.tipoOperacao !== 'abastecimento') return false;
        if (appliedTipoOperacao === 'entrada' && item.tipoOperacao !== 'entrada') return false;
        if (appliedTipoOperacao === 'baixa' && item.tipoOperacao !== 'baixa') return false;
        if (appliedTipoOperacao === 'herbicida' && item.tipoOperacao !== 'herbicida') return false;
      }
      if (appliedTanqueId !== 'todos') {
        if (item.tanqueId && item.tanqueId !== appliedTanqueId) return false;
      }
      if (appliedDataInicio && String(item.data) < appliedDataInicio) return false;
      if (appliedDataFim && String(item.data) > appliedDataFim) return false;
      if (appliedBusca.trim()) {
        const t = appliedBusca.toLowerCase().trim();
        const match =
          String(item.placa || '').toLowerCase().includes(t) ||
          String(item.motorista || '').toLowerCase().includes(t) ||
          String(item.colaborador || '').toLowerCase().includes(t) ||
          String(item.responsavel || '').toLowerCase().includes(t) ||
          String(item.fornecedor || '').toLowerCase().includes(t) ||
          String(item.notaFiscal || '').toLowerCase().includes(t) ||
          String(item.tanqueNome || '').toLowerCase().includes(t) ||
          String(item.tipoCombustivel || '').toLowerCase().includes(t) ||
          String(item.produto || '').toLowerCase().includes(t) ||
          String(item.setorTalhao || '').toLowerCase().includes(t) ||
          String(item.alvoPraga || '').toLowerCase().includes(t) ||
          String(item.aplicador || '').toLowerCase().includes(t) ||
          String(item.motivo || '').toLowerCase().includes(t) ||
          String(item.destino || '').toLowerCase().includes(t) ||
          String(item.observacao || '').toLowerCase().includes(t);
        if (!match) return false;
      }
      return true;
    });
  }, [todasMovimentacoes, appliedBusca, appliedTipoOperacao, appliedTanqueId, appliedDataInicio, appliedDataFim]);

  // Filtragem dos Abastecimentos
  const abastecimentosFiltrados = useMemo(() => {
    return abastecimentos.filter((item) => {
      if (appliedTanqueId !== 'todos') {
        if (item.tanqueId && item.tanqueId !== appliedTanqueId) return false;
      }
      if (appliedBusca.trim()) {
        const t = appliedBusca.toLowerCase().trim();
        const match =
          String(item.placa || '').toLowerCase().includes(t) ||
          String(item.motorista || '').toLowerCase().includes(t) ||
          String(item.colaborador || '').toLowerCase().includes(t) ||
          String(item.tipoCombustivel || '').toLowerCase().includes(t) ||
          String(item.observacao || '').toLowerCase().includes(t);
        if (!match) return false;
      }
      if (appliedDataInicio && String(item.data) < appliedDataInicio) return false;
      if (appliedDataFim && String(item.data) > appliedDataFim) return false;
      return true;
    });
  }, [abastecimentos, appliedBusca, appliedTanqueId, appliedDataInicio, appliedDataFim]);

  // Filtragem das Aplicações de Herbicidas
  const aplicacoesFiltradas = useMemo(() => {
    return aplicacoes.filter((item) => {
      if (appliedBusca.trim()) {
        const t = appliedBusca.toLowerCase().trim();
        const match =
          String(item.produto || '').toLowerCase().includes(t) ||
          String(item.setorTalhao || '').toLowerCase().includes(t) ||
          String(item.alvoPraga || '').toLowerCase().includes(t) ||
          String(item.aplicador || '').toLowerCase().includes(t) ||
          String(item.observacao || '').toLowerCase().includes(t);
        if (!match) return false;
      }
      if (appliedDataInicio && String(item.data) < appliedDataInicio) return false;
      if (appliedDataFim && String(item.data) > appliedDataFim) return false;
      return true;
    });
  }, [aplicacoes, appliedBusca, appliedDataInicio, appliedDataFim]);

  // Filtragem das Entradas
  const entradasFiltradas = useMemo(() => {
    return entradas.filter((item) => {
      if (appliedTanqueId !== 'todos') {
        if (item.tanqueId && item.tanqueId !== appliedTanqueId) return false;
      }
      if (appliedBusca.trim()) {
        const t = appliedBusca.toLowerCase().trim();
        const match =
          String(item.fornecedor || '').toLowerCase().includes(t) ||
          String(item.notaFiscal || '').toLowerCase().includes(t) ||
          String(item.tanqueId || '').toLowerCase().includes(t) ||
          String(item.responsavel || '').toLowerCase().includes(t) ||
          String(item.observacao || '').toLowerCase().includes(t);
        if (!match) return false;
      }
      if (appliedDataInicio && String(item.data) < appliedDataInicio) return false;
      if (appliedDataFim && String(item.data) > appliedDataFim) return false;
      return true;
    });
  }, [entradas, appliedBusca, appliedTanqueId, appliedDataInicio, appliedDataFim]);

  const requisicoesFiltradas = useMemo(() => {
    return (requisicoes || []).filter((r) => {
      if (filtroTipoRequisicao !== 'todos' && r.tipo !== filtroTipoRequisicao) return false;
      if (appliedBusca.trim()) {
        const t = appliedBusca.toLowerCase().trim();
        const match =
          String(r.numero || '').toLowerCase().includes(t) ||
          String(r.placa || '').toLowerCase().includes(t) ||
          String(r.modeloVeiculo || '').toLowerCase().includes(t) ||
          String(r.motorista || '').toLowerCase().includes(t) ||
          String(r.fornecedor || '').toLowerCase().includes(t) ||
          String(r.descricaoServico || '').toLowerCase().includes(t) ||
          String(r.tipoCombustivel || '').toLowerCase().includes(t) ||
          String(r.tipoOleo || '').toLowerCase().includes(t);
        if (!match) return false;
      }
      return true;
    });
  }, [requisicoes, filtroTipoRequisicao, appliedBusca]);

  const handleImprimirRequisicaoSalva = async (req) => {
    try {
      const blob = await gerarRequisicaoFrotaBlob(req);
      const tipoLabel =
        req.tipo === 'manutencao'
          ? 'Manutenção'
          : req.tipo === 'troca_oleo'
            ? 'Troca de Óleo'
            : 'Abastecimento';
      setDocRequisicaoPreview({
        isOpen: true,
        titulo: `Requisição ${req.numero} • ${tipoLabel}`,
        subtitulo: `Placa: ${req.placa || '---'} • Motorista: ${req.motorista || '---'} • ${req.filial || filialAtiva}`,
        blob,
        nomeArquivo: `Requisicao_${tipoLabel.replace(/\s+/g, '_')}_${req.numero}.pdf`,
      });
    } catch (err) {
      console.error('[Combustivel] Erro ao reimprimir requisição:', err);
      toast.error('Erro ao gerar o PDF da requisição.');
    }
  };

  const handleConfirmarExcluirRequisicao = () => {
    if (!modalExcluirReq.req?.id) return;
    excluirRequisicaoFrota(modalExcluirReq.req.id);
    toast.info(`🗑️ Requisição ${modalExcluirReq.req.numero} excluída com sucesso.`);
    setModalExcluirReq({ isOpen: false, req: null });
    carregarDados(filialAtiva);
  };

  const handleOperacaoSucesso = (dadosResultado) => {
    carregarDados(filialAtiva);
    onDadosAlterados?.();
    if (dadosResultado) {
      setDadosComprovante(dadosResultado);
      setModalComprovanteAberto(true);
    }
  };

  const abrirModalExclusao = (item, tipoForcado = null) => {
    if (!item) return;
    const tAlvo = tanques.find((t) => t.id === item.tanqueId);
    setModalExcluirMov({
      isOpen: true,
      item: {
        ...item,
        tipoOperacao: tipoForcado || item.tipoOperacao || 'abastecimento',
        tanqueNome: item.tanqueNome || tAlvo?.nome || item.tipoCombustivel || item.produto || item.tanqueId || 'Tanque',
      },
    });
  };

  const handleExcluirConfirmado = (ajustarSaldoTanque) => {
    const item = modalExcluirMov.item;
    if (!item?.id) return;

    const tipo = item.tipoOperacao || 'abastecimento';
    const litrosStr = Number(item.litros || 0).toLocaleString('pt-BR');

    if (tipo === 'entrada') {
      excluirEntradaTanque(item.id, { estornarSaldo: Boolean(ajustarSaldoTanque) });
      toast.info(
        ajustarSaldoTanque
          ? `🗑️ Entrada excluída e ${litrosStr} L estornados do tanque.`
          : '🗑️ Registro de entrada excluído sem alterar o saldo do tanque.'
      );
    } else if (tipo === 'herbicida') {
      excluirAplicacaoHerbicida(item.id, { devolverSaldo: Boolean(ajustarSaldoTanque) });
      toast.info(
        ajustarSaldoTanque
          ? `🗑️ Registro excluído e +${litrosStr} L devolvidos ao reservatório.`
          : '🗑️ Registro de aplicação excluído sem alterar o saldo do reservatório.'
      );
    } else {
      // 'abastecimento' ou 'baixa'
      excluirAbastecimentoVeiculo(item.id, { devolverSaldo: Boolean(ajustarSaldoTanque) });
      toast.info(
        ajustarSaldoTanque
          ? `🗑️ Registro excluído e +${litrosStr} L devolvidos ao tanque.`
          : '🗑️ Registro excluído sem alterar o saldo do tanque.'
      );
    }

    carregarDados(filialAtiva);
    onDadosAlterados?.();
    setModalExcluirMov({ isOpen: false, item: null });
  };

  return (
    <div
      className="combustivel-container fade-in-page"
      style={embeddedInAgro ? { padding: '4px 2px', minHeight: 'auto' } : undefined}
    >
      {!embeddedInAgro && <BannerPlantonistaTI />}

      {/* Header Superior */}
      <div className="combustivel-header">
        <div className="combustivel-header-title">
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(217, 119, 6, 0.15) 100%)',
              color: '#fbbf24',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              border: '1px solid rgba(245, 158, 11, 0.4)',
            }}
          >
            ⛽
          </div>
          <div>
            <h1>Controle de Combustível & Herbicidas (Venenos)</h1>
            <p>
              Gestão visual de tanques, reservatórios em pilha, abastecimento de frotas e defensivos agrícolas.
            </p>
          </div>
        </div>

        {/* Botões de Ação no Header */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Identificador & Seletor de Unidade / Filial */}
          {isUserAdmin ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(15, 23, 42, 0.95)',
                border: '1.5px solid #38bdf8',
                borderRadius: '8px',
                padding: '5px 12px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
              }}
              title="Administrador: Selecione a filial para gerenciar e visualizar estoque e comprovantes específicos"
            >
              <span style={{ fontSize: '18px' }}>🏢</span>
              <div>
                <div style={{ fontSize: '9px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 800 }}>
                  Unidade / Filial
                </div>
                <select
                  value={filialAtiva}
                  onChange={(e) => setFilialAtiva(e.target.value)}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '5px',
                    color: '#38bdf8',
                    fontWeight: 800,
                    fontSize: '12.5px',
                    padding: '2px 6px',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {LISTA_FILIAIS_SISTEMA.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <span
                style={{
                  fontSize: '9px',
                  background: 'rgba(56, 189, 248, 0.15)',
                  color: '#38bdf8',
                  padding: '2px 5px',
                  borderRadius: '4px',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                }}
              >
                Admin
              </span>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(15, 23, 42, 0.9) 100%)',
                border: '1.5px solid rgba(56, 189, 248, 0.35)',
                borderRadius: '8px',
                padding: '7px 14px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
              }}
              title="Acesso restrito: Você está visualizando as quantidades e comprovantes da sua unidade"
            >
              <span style={{ fontSize: '20px' }}>🏢</span>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 900, color: '#38bdf8' }}>
                  {filialAtiva}
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 600 }}>
                  🔒 Estoque & Comprovantes Exclusivos da Unidade
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setModalEntradaAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              border: '1px solid #38bdf8',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>📥</span> Entrada no Tanque
          </button>

          <button
            type="button"
            onClick={() => setModalAbastecerAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#ffffff',
              border: '1px solid #fbbf24',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>⛽</span> Realizar Abastecimento
          </button>

          <button
            type="button"
            onClick={() => setModalAplicacaoAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              border: '1px solid #34d399',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>🧪</span> Aplicar Herbicida / Veneno
          </button>

          <button
            type="button"
            onClick={() => setModalRequisicaoAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
              color: '#ffffff',
              border: '1px solid #2dd4bf',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(13, 148, 136, 0.35)',
              transition: 'all 0.2s ease',
            }}
            title="Emitir requisição de abastecimento, manutenção ou troca de óleo"
          >
            <span>📝</span> Gerar Requisição
          </button>

          <button
            type="button"
            onClick={() => setModalRelatorioAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
              color: '#ffffff',
              border: '1px solid #818cf8',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(79, 70, 229, 0.4)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>📊</span> Gerar Relatório
          </button>
        </div>
      </div>

      {/* ========================================================
          GRADE COM AS MINIATURAS EM FORMA DE PILHA (GAUGE)
          O NÍVEL SOBE NA ENTRADA E BAIXA NA SAÍDA / ABASTECIMENTO
      ======================================================== */}
      <div className="combustivel-tanques-grid">
        {tanques.map((t) => {
          const cap = Number(t.capacidade) || 1;
          const saldo = Number(t.saldoAtual) || 0;
          const percentual = Math.min(100, Math.max(0, Math.round((saldo / cap) * 100)));

          // Cor do gradiente do líquido dinâmico
          let liquidoGradient = `linear-gradient(180deg, ${t.corSecundaria || '#fbbf24'} 0%, ${t.cor || '#f59e0b'} 100%)`;
          if (percentual <= 15) {
            liquidoGradient = 'linear-gradient(180deg, #f87171 0%, #dc2626 100%)';
          }

          const statusTexto =
            percentual <= 15
              ? '🔴 Crítico'
              : percentual <= 30
                ? '🟡 Atenção'
                : '🟢 Normal';

          const balancoInfo = balancoTanques[t.id];
          const classeBalanco = balancoInfo ? `balancando-${balancoInfo.direcao}` : '';
          const alertaNivelBaixo = percentual <= 25;

          return (
            <div
              key={t.id}
              className={`combustivel-tanque-card${alertaNivelBaixo ? ' alerta-nivel-baixo' : ''}`}
              onClick={() => {
                setTanqueSelecionado(t);
                setModalAcaoTanqueAberto(true);
              }}
              onMouseEnter={(e) => handleMouseEnterTanque(t.id, e)}
              onMouseMove={(e) => handleMouseMoveTanque(t.id, e)}
              title={`Clique para dar Entrada (+) ou Baixa (-) no ${t.nome}`}
            >
              {/* Miniatura em Formato de Pilha / Reservatório Cilíndrico */}
              <div className="combustivel-pilha-wrapper">
                {/* Cabeçote / Terminal Positivo da Pilha */}
                <div className="combustivel-pilha-terminal" />

                {/* Corpo da Pilha com Medições e Nível Fluido */}
                <div className="combustivel-pilha-corpo">
                  {/* Linhas de Marcação 100%, 75%, 50%, 25% */}
                  <div className="combustivel-pilha-marcas">
                    <div className="combustivel-pilha-marca-linha">
                      <span className="combustivel-pilha-marca-traco" />
                      <span className="combustivel-pilha-marca-texto">100%</span>
                      <span className="combustivel-pilha-marca-traco" />
                    </div>
                    <div className="combustivel-pilha-marca-linha">
                      <span className="combustivel-pilha-marca-traco" />
                      <span className="combustivel-pilha-marca-texto">75%</span>
                      <span className="combustivel-pilha-marca-traco" />
                    </div>
                    <div className="combustivel-pilha-marca-linha">
                      <span className="combustivel-pilha-marca-traco" />
                      <span className="combustivel-pilha-marca-texto">50%</span>
                      <span className="combustivel-pilha-marca-traco" />
                    </div>
                    <div className="combustivel-pilha-marca-linha">
                      <span className="combustivel-pilha-marca-traco" />
                      <span className="combustivel-pilha-marca-texto">25%</span>
                      <span className="combustivel-pilha-marca-traco" />
                    </div>
                  </div>

                  {/* Reflexo de Vidro */}
                  <div className="combustivel-pilha-reflexo" />

                  {/* Líquido Interno que Sobe, Baixa e Balança ao Passar o Cursor */}
                  <div
                    key={balancoInfo ? `balanco-${t.id}-${balancoInfo.key}` : `static-${t.id}`}
                    className={`combustivel-pilha-liquido ${classeBalanco}`}
                    style={{
                      height: `${percentual}%`,
                      background: liquidoGradient,
                    }}
                  >
                    <div className="combustivel-pilha-liquido-topo" />
                    <div className="combustivel-pilha-liquido-onda-interna" />
                  </div>
                </div>

                {/* Badge de Porcentagem sob a Pilha */}
                <span
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: t.cor || '#fbbf24',
                    marginTop: '8px',
                    display: 'block',
                  }}
                >
                  {percentual}% Carga
                </span>
              </div>

              {/* Informações e Métricas do Tanque */}
              <div className="combustivel-tanque-info">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 className="combustivel-tanque-nome">
                    <span>{t.icone}</span> {t.nome}
                  </h3>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      background: percentual <= 15 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                      color: percentual <= 15 ? '#f87171' : '#34d399',
                      border: `1px solid ${percentual <= 15 ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                    }}
                  >
                    {statusTexto}
                  </span>
                </div>

                <p className="combustivel-tanque-desc">{t.descricao}</p>

                <div>
                  <div className="combustivel-saldo-destaque" style={{ color: t.cor || '#fbbf24' }}>
                    {saldo.toLocaleString('pt-BR')} <span style={{ fontSize: '16px', fontWeight: 600 }}>L</span>
                  </div>
                  <div className="combustivel-capacidade-texto">
                    Capacidade Máxima: <strong>{cap.toLocaleString('pt-BR')} L</strong>
                  </div>
                </div>

                <div className="combustivel-progresso-barra">
                  <div
                    className="combustivel-progresso-fill"
                    style={{
                      width: `${percentual}%`,
                      background: t.cor || '#fbbf24',
                    }}
                  />
                </div>

                <div className="combustivel-tanque-click-hint">
                  <span>⚡</span> Clique para Entrada / Baixa
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Abas de Navegação */}
      <div className="combustivel-tabs">
        <button
          type="button"
          className={`combustivel-tab-btn ${abaAtiva === 'todas' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('todas')}
        >
          <span>⚡</span> Todas as Movimentações ({todasMovimentacoes.length})
        </button>

        <button
          type="button"
          className={`combustivel-tab-btn ${abaAtiva === 'abastecimentos' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('abastecimentos')}
        >
          <span>🚚</span> Abastecimento de Frotas ({abastecimentos.length})
        </button>

        <button
          type="button"
          className={`combustivel-tab-btn ${abaAtiva === 'entradas' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('entradas')}
        >
          <span>📥</span> Entradas / Cargas nos Tanques ({entradas.length})
        </button>

        <button
          type="button"
          className={`combustivel-tab-btn ${abaAtiva === 'herbicidas' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('herbicidas')}
        >
          <span>🧪</span> Aplicações de Herbicidas / Venenos ({aplicacoes.length})
        </button>
      </div>

      {/* Barra Padronizada de Pesquisa & Filtros do Sistema */}
      <div
        style={{
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="prevencao-search-wrapper" style={{ flex: '1 1 260px', display: 'flex', alignItems: 'center', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '0 10px' }}>
            <span style={{ color: '#94a3b8', marginRight: '6px' }}>🔍</span>
            <input
              type="text"
              placeholder="Pesquisar por Placa, Motorista, Fornecedor, NF, Tanque..."
              value={buscaInput}
              onChange={(e) => setBuscaInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: '#f8fafc',
                padding: '10px 0',
                outline: 'none',
                fontSize: '13.5px',
              }}
            />
            {buscaInput && (
              <button
                type="button"
                onClick={() => setBuscaInput('')}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                ✕
              </button>
            )}
          </div>

          {/* Filtro de Tipo de Operação */}
          <select
            value={filtroTipoOperacao}
            onChange={(e) => setFiltroTipoOperacao(e.target.value)}
            style={{
              padding: '9px 12px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="todos">⚡ Todas as Operações</option>
            <option value="entrada">📥 Entradas / Cargas (+)</option>
            <option value="abastecimento">🚚 Abastecimento de Frotas (-)</option>
            <option value="baixa">🔻 Baixas Diretas (-)</option>
            <option value="herbicida">🧪 Herbicidas / Defensivos (-)</option>
          </select>

          {/* Filtro de Tanque / Reservatório */}
          <select
            value={filtroTanqueId}
            onChange={(e) => setFiltroTanqueId(e.target.value)}
            style={{
              padding: '9px 12px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="todos">🛢️ Todos os Tanques</option>
            {tanques.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filtroDataInicio}
            onChange={(e) => setFiltroDataInicio(e.target.value)}
            style={{ padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', fontSize: '13px' }}
            title="Data Inicial"
          />
          <span style={{ color: '#64748b', fontSize: '12px' }}>até</span>
          <input
            type="date"
            value={filtroDataFim}
            onChange={(e) => setFiltroDataFim(e.target.value)}
            style={{ padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', fontSize: '13px' }}
            title="Data Final"
          />

          <button
            type="button"
            className="prevencao-btn-pesquisar"
            onClick={handleExecutarPesquisa}
            disabled={filtrando}
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              border: '1px solid #38bdf8',
              padding: '10px 20px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 800,
              cursor: filtrando ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
              opacity: filtrando ? 0.8 : 1,
            }}
          >
            <span style={{ display: 'inline-block', animation: filtrando ? 'ampulhetaGirar 1.5s infinite ease-in-out' : 'none' }}>
              {filtrando ? '⏳' : '🔍'}
            </span>
            {filtrando ? 'PESQUISANDO...' : 'PESQUISAR'}
          </button>

          {(appliedBusca || appliedTipoOperacao !== 'todos' || appliedTanqueId !== 'todos' || appliedDataInicio || appliedDataFim) && (
            <button
              type="button"
              onClick={handleLimparFiltros}
              disabled={filtrando}
              style={{
                background: '#334155',
                color: '#cbd5e1',
                border: 'none',
                padding: '9px 16px',
                borderRadius: '8px',
                cursor: filtrando ? 'not-allowed' : 'pointer',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              🧹 Limpar Filtros
            </button>
          )}
        </div>
      </div>

      {/* ========================================================
          ANIMAÇÃO DA AMPULHETA (1.5s) OU TABELAS DO EXTRATO
      ======================================================== */}
      {filtrando ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '50px 24px',
            background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.95) 0%, rgba(8, 12, 20, 0.98) 100%)',
            border: '1.5px solid rgba(56, 189, 248, 0.35)',
            borderRadius: '16px',
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)',
            textAlign: 'center',
            minHeight: '320px',
            userSelect: 'none',
            animation: 'fadeInPdf 0.3s ease-out',
          }}
        >
          <div
            style={{
              fontSize: '52px',
              display: 'inline-block',
              animation: 'ampulhetaGirar 1.5s infinite ease-in-out',
              filter: 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.6))',
              marginBottom: '16px',
              lineHeight: 1,
            }}
          >
            ⏳
          </div>
          <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '1.2rem', fontWeight: 800 }}>
            Filtrando Movimentações de Combustível & Insumos...
          </h3>
          <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontSize: '13px', lineHeight: 1.45, maxWidth: '420px' }}>
            Pesquisando e atualizando histórico de abastecimentos, entradas e defensivos...
          </p>

          {/* Barra de Progresso Sincronizada 0% a 100% */}
          <div
            style={{
              width: 'min(380px, 90%)',
              height: '8px',
              background: '#1e293b',
              borderRadius: '999px',
              overflow: 'hidden',
              marginBottom: '10px',
              boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progressoFiltro}%`,
                background: 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
                borderRadius: '999px',
                transition: 'width 0.04s linear',
                boxShadow: '0 0 10px rgba(56, 189, 248, 0.6)',
              }}
            />
          </div>
          <span style={{ fontSize: '11.5px', color: '#38bdf8', fontWeight: 800, fontFamily: 'monospace' }}>
            Atualizando visualização ({progressoFiltro}%)
          </span>
        </div>
      ) : (
        <>
      {abaAtiva === 'todas' && (
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Data / Hora</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Tipo de Operação</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Tanque / Insumo</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Volume (Litros)</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Veículo / Local / Destino</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>KM / NF / Alvo</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Motorista / Condutor / Fornec.</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Operador</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {todasMovimentacoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>📊</div>
                    Nenhuma movimentação (entrada ou saída) encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                todasMovimentacoesFiltradas.map((item) => {
                  const ehEntrada = item.tipoOperacao === 'entrada';
                  const ehBaixa = item.tipoOperacao === 'baixa';
                  const ehHerb = item.tipoOperacao === 'herbicida';

                  return (
                    <tr
                      key={item.id}
                      style={{ borderBottom: '1px solid #1e293b', transition: 'background 0.15s ease' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <td style={{ padding: '12px 14px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                        <strong>{item.data}</strong> <span style={{ color: '#64748b', fontSize: '11.5px' }}>{item.hora}</span>
                      </td>

                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            background: ehEntrada
                              ? 'rgba(16, 185, 129, 0.15)'
                              : ehBaixa
                              ? 'rgba(239, 68, 68, 0.15)'
                              : ehHerb
                              ? 'rgba(16, 185, 129, 0.12)'
                              : 'rgba(245, 158, 11, 0.15)',
                            color: ehEntrada
                              ? '#34d399'
                              : ehBaixa
                              ? '#f87171'
                              : ehHerb
                              ? '#10b981'
                              : '#fbbf24',
                            border: `1px solid ${
                              ehEntrada
                                ? 'rgba(16, 185, 129, 0.3)'
                                : ehBaixa
                                ? 'rgba(239, 68, 68, 0.3)'
                                : ehHerb
                                ? 'rgba(16, 185, 129, 0.25)'
                                : 'rgba(245, 158, 11, 0.3)'
                            }`,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 800,
                            fontSize: '11.5px',
                          }}
                        >
                          {ehEntrada
                            ? '📥 ENTRADA (+)'
                            : ehBaixa
                            ? '🔻 BAIXA (-)'
                            : ehHerb
                            ? '🧪 HERBICIDA (-)'
                            : '🚚 ABASTECIMENTO (-)'}
                        </span>
                      </td>

                      <td style={{ padding: '12px 14px', color: '#38bdf8', fontWeight: 700 }}>
                        🛢️ {item.tanqueNome || item.tipoCombustivel || item.produto || 'Tanque'}
                      </td>

                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            background: ehEntrada ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: ehEntrada ? '#34d399' : '#fbbf24',
                            border: `1px solid ${ehEntrada ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 800,
                          }}
                        >
                          {ehEntrada ? '+' : '-'} {Number(item.litros || 0).toLocaleString('pt-BR')} L
                        </span>
                      </td>

                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        {item.placa ? (
                          <span
                            style={{
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontWeight: 800,
                              letterSpacing: '0.8px',
                            }}
                          >
                            {item.placa}
                          </span>
                        ) : ehHerb ? (
                          <span style={{ color: '#34d399', fontWeight: 600 }}>📍 {item.setorTalhao || 'Talhão Geral'}</span>
                        ) : ehEntrada ? (
                          <span style={{ color: '#e2e8f0', fontWeight: 600 }}>🏢 {item.fornecedor || 'Fornecedor Externo'}</span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>{item.destino || '-'}</span>
                        )}
                      </td>

                      <td style={{ padding: '12px 14px', color: '#cbd5e1', fontSize: '12px' }}>
                        {item.km
                          ? `${Number(item.km).toLocaleString('pt-BR')} km`
                          : item.notaFiscal
                          ? `NF: ${item.notaFiscal}`
                          : item.alvoPraga
                          ? `Alvo: ${item.alvoPraga}`
                          : item.motivo || '-'}
                      </td>

                      <td style={{ padding: '12px 14px', color: '#e2e8f0' }}>
                        {item.motorista || item.fornecedor || item.aplicador || '-'}
                      </td>

                      <td style={{ padding: '12px 14px', color: '#94a3b8' }}>
                        {item.colaborador || item.responsavel || item.usuarioRegistro || 'Operador JSA'}
                      </td>

                      <td style={{ padding: '12px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setDadosComprovante(item);
                              setModalComprovanteAberto(true);
                            }}
                            style={{
                              background: 'rgba(56, 189, 248, 0.12)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              padding: '4px 8px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Visualizar ou Imprimir Comprovante Oficial"
                          >
                            <span>📄</span> Comprovante
                          </button>

                          <button
                            type="button"
                            onClick={() => abrirModalExclusao(item)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              padding: '4px 8px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Excluir este registro"
                          >
                            🗑️ Excluir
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

      {/* ========================================================
          ABA 1: ABASTECIMENTOS DE CAMINHÕES & FROTAS
      ======================================================== */}
      {abaAtiva === 'abastecimentos' && (
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Data / Hora</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Placa do Caminhão</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>KM Atual</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Motorista</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Abastecido Por</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Litros</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Combustível</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Observação</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {abastecimentosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>🚚</div>
                    Nenhum abastecimento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                abastecimentosFiltrados.map((item) => (
                  <tr
                    key={item.id}
                    style={{ borderBottom: '1px solid #1e293b', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ padding: '12px 14px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                      <strong>{item.data}</strong> <span style={{ color: '#64748b', fontSize: '11.5px' }}>{item.hora}</span>
                    </td>
                    <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontWeight: 800,
                          letterSpacing: '0.8px',
                        }}
                      >
                        {item.placa}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#f8fafc', fontWeight: 600 }}>
                      {Number(item.km || 0).toLocaleString('pt-BR')} km
                    </td>
                    <td style={{ padding: '12px 14px', color: '#e2e8f0' }}>{item.motorista}</td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8' }}>{item.colaborador}</td>
                    <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          background: 'rgba(245, 158, 11, 0.15)',
                          color: '#fbbf24',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontWeight: 800,
                        }}
                      >
                        {item.litros} L
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#38bdf8', fontSize: '12.5px' }}>
                      {item.tipoCombustivel || 'Diesel S10'}
                    </td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8', fontSize: '12px', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.observacao}>
                      {item.observacao || '-'}
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setDadosComprovante(item);
                            setModalComprovanteAberto(true);
                          }}
                          style={{
                            background: 'rgba(56, 189, 248, 0.12)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Visualizar ou Imprimir Comprovante"
                        >
                          <span>📄</span> Comprovante
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirModalExclusao(item, item.tipoOperacao || 'abastecimento')}
                          style={{
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                          }}
                          title="Excluir este registro"
                        >
                          🗑️ Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ========================================================
          ABA 2: APLICAÇÕES DE HERBICIDAS (VENENOS)
      ======================================================== */}
      {abaAtiva === 'herbicidas' && (
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Data / Hora</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Produto / Defensivo</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Quantidade</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Setor / Talhão</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Alvo / Praga</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Aplicador Responsável</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Observações</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {aplicacoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>🧪</div>
                    Nenhuma aplicação de herbicida registrada para os filtros.
                  </td>
                </tr>
              ) : (
                aplicacoesFiltradas.map((item) => (
                  <tr
                    key={item.id}
                    style={{ borderBottom: '1px solid #1e293b', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ padding: '12px 14px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                      <strong>{item.data}</strong> <span style={{ color: '#64748b', fontSize: '11.5px' }}>{item.hora}</span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#34d399', fontWeight: 700 }}>
                      🌿 {item.produto}
                    </td>
                    <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          background: 'rgba(16, 185, 129, 0.15)',
                          color: '#34d399',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontWeight: 800,
                        }}
                      >
                        {item.litros} L
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#f8fafc', fontWeight: 600 }}>
                      📍 {item.setorTalhao || 'Geral'}
                    </td>
                    <td style={{ padding: '12px 14px', color: '#cbd5e1' }}>{item.alvoPraga || '-'}</td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8' }}>{item.aplicador}</td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8', fontSize: '12px' }}>{item.observacao || '-'}</td>
                    <td style={{ padding: '12px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setDadosComprovante(item);
                            setModalComprovanteAberto(true);
                          }}
                          style={{
                            background: 'rgba(56, 189, 248, 0.12)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Visualizar ou Imprimir Comprovante"
                        >
                          <span>📄</span> Comprovante
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirModalExclusao(item, 'herbicida')}
                          style={{
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                          }}
                          title="Excluir este registro"
                        >
                          🗑️ Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ========================================================
          ABA 3: ENTRADAS / CARGAS NOS TANQUES
      ======================================================== */}
      {abaAtiva === 'entradas' && (
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Data / Hora</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Tanque de Destino</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Litros Recebidos</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Fornecedor</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Nota Fiscal (NF)</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Valor do Litro</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Valor Total</th>
                <th style={{ padding: '12px 14px', fontWeight: 700 }}>Responsável</th>
                <th style={{ padding: '12px 14px', fontWeight: 700, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {entradasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>📥</div>
                    Nenhuma entrada nos tanques registrada até o momento.
                  </td>
                </tr>
              ) : (
                entradasFiltradas.map((item) => (
                  <tr
                    key={item.id}
                    style={{ borderBottom: '1px solid #1e293b', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ padding: '12px 14px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                      <strong>{item.data}</strong> <span style={{ color: '#64748b', fontSize: '11.5px' }}>{item.hora}</span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#38bdf8', fontWeight: 700 }}>
                      🛢️ {tanques.find((t) => t.id === item.tanqueId)?.nome || item.tanqueId}
                    </td>
                    <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          background: 'rgba(2, 132, 199, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(2, 132, 199, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontWeight: 800,
                        }}
                      >
                        +{item.litros} L
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#e2e8f0' }}>{item.fornecedor || '-'}</td>
                    <td style={{ padding: '12px 14px', color: '#fbbf24', fontWeight: 600 }}>{item.notaFiscal || '-'}</td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8' }}>
                      {item.valorLitro > 0 ? `R$ ${Number(item.valorLitro).toFixed(2)}` : '-'}
                    </td>
                    <td style={{ padding: '12px 14px', color: '#34d399', fontWeight: 700 }}>
                      {item.valorTotal > 0
                        ? `R$ ${Number(item.valorTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        : '-'}
                    </td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8' }}>{item.responsavel}</td>
                    <td style={{ padding: '12px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setDadosComprovante(item);
                            setModalComprovanteAberto(true);
                          }}
                          style={{
                            background: 'rgba(56, 189, 248, 0.12)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Visualizar ou Imprimir Comprovante"
                        >
                          <span>📄</span> Comprovante
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirModalExclusao(item, 'entrada')}
                          style={{
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Excluir este registro"
                        >
                          🗑️ Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}

      {/* ========================================================
          CAMPO DEDICADO: REQUISIÇÕES GERADAS SALVAS (IMPRIMIR / EXCLUIR)
      ======================================================== */}
      <div
        style={{
          marginTop: '24px',
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            background: 'linear-gradient(135deg, rgba(15, 118, 110, 0.16) 0%, rgba(15, 23, 42, 0.95) 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '20px' }}>📝</span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#f8fafc' }}>
                  Requisições Geradas Salvas
                </h2>
                <span
                  style={{
                    background: 'rgba(20, 184, 166, 0.18)',
                    border: '1px solid rgba(45, 212, 191, 0.4)',
                    color: '#2dd4bf',
                    padding: '2px 9px',
                    borderRadius: '999px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                  }}
                >
                  {requisicoesFiltradas.length} {requisicoesFiltradas.length === 1 ? 'salva' : 'salvas'} • {filialAtiva}
                </span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                Histórico de requisições emitidas para abastecimento, manutenção e troca de óleo com reimpressão em PDF.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'todos', label: 'Todas' },
              { id: 'abastecimento', label: '⛽ Abastecimento' },
              { id: 'manutencao', label: '🔧 Manutenção' },
              { id: 'troca_oleo', label: '🛢️ Troca de Óleo' },
            ].map((f) => {
              const ativo = filtroTipoRequisicao === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroTipoRequisicao(f.id)}
                  style={{
                    background: ativo ? 'rgba(20, 184, 166, 0.22)' : '#1e293b',
                    color: ativo ? '#5eead4' : '#94a3b8',
                    border: ativo ? '1px solid #14b8a6' : '1px solid #334155',
                    padding: '5px 10px',
                    borderRadius: '7px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {f.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setModalRequisicaoAberto(true)}
              style={{
                background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                color: '#ffffff',
                border: '1px solid #2dd4bf',
                padding: '5px 12px',
                borderRadius: '7px',
                fontSize: '11.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>➕</span> Nova Requisição
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Protocolo</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Data / Hora</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Finalidade</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Veículo / Placa</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Motorista / Local</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Detalhes da Requisição</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>Autorizado Por</th>
                <th style={{ padding: '10px 14px', fontWeight: 700, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {requisicoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '28px 16px', color: '#64748b' }}>
                    <div style={{ fontSize: '26px', marginBottom: '6px' }}>📝</div>
                    Nenhuma requisição salva para <strong>{filialAtiva}</strong>. Clique em <strong>"Gerar Requisição"</strong> para emitir e salvar a primeira.
                  </td>
                </tr>
              ) : (
                requisicoesFiltradas.map((req) => {
                  const ehManut = req.tipo === 'manutencao';
                  const ehOleo = req.tipo === 'troca_oleo';
                  const detalheResumo = ehManut
                    ? `${req.categoriaManutencao || 'Manutenção'}${req.descricaoServico ? ` — ${req.descricaoServico}` : ''}`
                    : ehOleo
                      ? `${req.tipoOleo || 'Óleo'} (${req.litrosOleo || 0} L)${
                          Array.isArray(req.filtrosSelecionados) && req.filtrosSelecionados.length > 0
                            ? ` • ${req.filtrosSelecionados.join(', ')}`
                            : ''
                        }`
                      : `${req.tipoCombustivel || 'Combustível'} • ${
                          req.completarTanque ? 'Completar Tanque' : `${Number(req.litros || 0).toLocaleString('pt-BR')} L`
                        }`;

                  return (
                    <tr
                      key={req.id}
                      style={{ borderBottom: '1px solid #1e293b', transition: 'background 0.15s ease' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <td style={{ padding: '10px 14px', fontWeight: 800, color: '#38bdf8', whiteSpace: 'nowrap' }}>
                        {req.numero}
                      </td>
                      <td style={{ padding: '10px 14px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                        <strong>{req.data}</strong>{' '}
                        <span style={{ color: '#64748b', fontSize: '11px' }}>{req.hora}</span>
                      </td>
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            background: ehManut
                              ? 'rgba(37, 99, 235, 0.16)'
                              : ehOleo
                                ? 'rgba(13, 148, 136, 0.16)'
                                : 'rgba(245, 158, 11, 0.16)',
                            color: ehManut ? '#60a5fa' : ehOleo ? '#2dd4bf' : '#fbbf24',
                            border: `1px solid ${
                              ehManut
                                ? 'rgba(59, 130, 246, 0.35)'
                                : ehOleo
                                  ? 'rgba(20, 184, 166, 0.35)'
                                  : 'rgba(245, 158, 11, 0.35)'
                            }`,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 800,
                            fontSize: '11px',
                          }}
                        >
                          {ehManut ? '🔧 MANUTENÇÃO' : ehOleo ? '🛢️ TROCA DE ÓLEO' : '⛽ ABASTECIMENTO'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                        <strong style={{ color: '#f8fafc' }}>{req.placa || '-'}</strong>
                        {req.modeloVeiculo ? (
                          <span style={{ color: '#94a3b8', fontSize: '11.5px', display: 'block' }}>
                            {req.modeloVeiculo}
                            {req.km ? ` • ${Number(req.km).toLocaleString('pt-BR')} km` : ''}
                          </span>
                        ) : req.km ? (
                          <span style={{ color: '#94a3b8', fontSize: '11.5px', display: 'block' }}>
                            {Number(req.km).toLocaleString('pt-BR')} km
                          </span>
                        ) : null}
                      </td>
                      <td style={{ padding: '10px 14px', color: '#e2e8f0' }}>
                        <div>{req.motorista || '-'}</div>
                        {req.fornecedor && (
                          <span style={{ color: '#94a3b8', fontSize: '11px' }}>🏢 {req.fornecedor}</span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: '10px 14px',
                          color: '#cbd5e1',
                          maxWidth: '280px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={detalheResumo}
                      >
                        {detalheResumo}
                        {Number(req.valorEstimado) > 0 && (
                          <span style={{ color: '#34d399', fontWeight: 700, display: 'block', fontSize: '11px' }}>
                            Limite/Est.: R$ {Number(req.valorEstimado).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                        {req.autorizadoPor || '-'}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleImprimirRequisicaoSalva(req)}
                            style={{
                              background: 'rgba(56, 189, 248, 0.14)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              padding: '4px 9px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Visualizar e imprimir requisição novamente"
                          >
                            <span>🖨️</span> Imprimir
                          </button>

                          <button
                            type="button"
                            onClick={() => setModalExcluirReq({ isOpen: true, req })}
                            style={{
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              padding: '4px 9px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Excluir requisição salva"
                          >
                            <span>🗑️</span> Excluir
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
      </div>

      {/* Modais do Sistema */}
      <ModalAcaoTanque
        isOpen={modalAcaoTanqueAberto}
        tanque={tanqueSelecionado}
        filial={filialAtiva}
        onClose={() => {
          setModalAcaoTanqueAberto(false);
          setTanqueSelecionado(null);
        }}
        onSucesso={handleOperacaoSucesso}
      />

      <ModalComprovanteOperacao
        isOpen={modalComprovanteAberto}
        onClose={() => {
          setModalComprovanteAberto(false);
          setDadosComprovante(null);
        }}
        dados={dadosComprovante}
      />

      <ModalEntradaCombustivel
        isOpen={modalEntradaAberto}
        filial={filialAtiva}
        onClose={() => setModalEntradaAberto(false)}
        onSucesso={handleOperacaoSucesso}
      />

      <ModalControleAbastecimento
        isOpen={modalAbastecerAberto}
        filial={filialAtiva}
        onClose={() => {
          setModalAbastecerAberto(false);
          carregarDados(filialAtiva);
        }}
        onSucesso={handleOperacaoSucesso}
      />

      <ModalAplicacaoHerbicida
        isOpen={modalAplicacaoAberto}
        filial={filialAtiva}
        onClose={() => setModalAplicacaoAberto(false)}
        onSucesso={handleOperacaoSucesso}
      />

      <ModalExcluirMovimentacaoCombustivel
        isOpen={modalExcluirMov.isOpen}
        item={modalExcluirMov.item}
        onClose={() => setModalExcluirMov({ isOpen: false, item: null })}
        onConfirmar={handleExcluirConfirmado}
      />

      <ModalRelatorioAbastecimento
        isOpen={modalRelatorioAberto}
        filial={filialAtiva}
        onClose={() => setModalRelatorioAberto(false)}
        tanques={tanques}
        abastecimentos={abastecimentos}
        entradas={entradas}
        aplicacoes={aplicacoes}
      />

      <ModalGerarRequisicao
        isOpen={modalRequisicaoAberto}
        filial={filialAtiva}
        onClose={() => setModalRequisicaoAberto(false)}
      />

      <ModalConfirmacaoSistema
        isOpen={modalExcluirReq.isOpen}
        onClose={() => setModalExcluirReq({ isOpen: false, req: null })}
        onConfirmar={handleConfirmarExcluirRequisicao}
        titulo="Excluir Requisição Salva"
        mensagem={
          modalExcluirReq.req
            ? `Deseja realmente excluir a requisição ${modalExcluirReq.req.numero} (Veículo ${modalExcluirReq.req.placa || '---'})? Esta ação remove o registro salvo.`
            : ''
        }
        textoConfirmar="Sim, Excluir"
        textoCancelar="Cancelar"
        tipo="perigo"
      />

      <ModalVisualizadorDocumento
        isOpen={docRequisicaoPreview.isOpen}
        onClose={() => setDocRequisicaoPreview((prev) => ({ ...prev, isOpen: false }))}
        titulo={docRequisicaoPreview.titulo}
        subtitulo={docRequisicaoPreview.subtitulo}
        blob={docRequisicaoPreview.blob}
        nomeArquivo={docRequisicaoPreview.nomeArquivo}
      />
    </div>
  );
}
