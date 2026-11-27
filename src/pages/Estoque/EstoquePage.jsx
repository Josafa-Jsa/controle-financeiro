// src/pages/Estoque/EstoquePage.jsx
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  listarProdutos,
  salvarProduto,
  atualizarProduto,
  excluirProduto,
  bloquearProduto,
  desbloquearProduto,
  adicionarEntradaProduto,
  registrarRetiradaProduto,
  sincronizarEstoqueDoServidor,
} from '../../services/estoqueService';
import ModalProduto from './ModalProduto';
import ModalEntradaEstoqueRapida from './ModalEntradaEstoqueRapida';
import ModalRetiradaEstoqueRapida from './ModalRetiradaEstoqueRapida';
import ModalBloqueioEstoque from './ModalBloqueioEstoque';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import ModalImportarNotaChave from './ModalImportarNotaChave';
import { toast } from 'react-toastify';
import { logEvent } from '../../utils/logger';
import { sendTelegramEvent, formatCurrencyBRL } from '../../utils/telegram';
import { getCurrentUser, isAdmin } from '../../auth/auth';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './estoque.css';

export default function EstoquePage() {
  const [produtos, setProdutos] = useState([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [modalRetiradaAberto, setModalRetiradaAberto] = useState(false);
  const [modalBloqueioAberto, setModalBloqueioAberto] = useState(false);
  const [modalImportarChaveAberto, setModalImportarChaveAberto] = useState(false);
  const [chaveNfeRapida, setChaveNfeRapida] = useState('');
  const [modalConfirmacaoExclusao, setModalConfirmacaoExclusao] = useState({ isOpen: false, id: null, nome: '' });

  const [produtoSelecionado, setProdutoSelecionado] = useState(null);

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
  const filialUsuario = String(curUser.filial || localStorage.getItem("usuario_filial") || "Filial 1").trim();

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  // Estados DRAFT (alterados no formulário de busca)
  const [searchTermInput, setSearchTermInput] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou pressionar Enter)
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedCategoria, setAppliedCategoria] = useState('');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? '' : filialUsuario);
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
    setAppliedSearch(searchTermInput);
    setAppliedCategoria(filtroCategoria);
    setAppliedFilial(isUserAdmin ? filtroFilial : filialUsuario);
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
    setSearchTermInput('');
    if (appliedSearch) {
      setAppliedSearch('');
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
    setSearchTermInput('');
    setFiltroCategoria('');
    setFiltroFilial(fPadrao);
    setFiltroDataInicio('');
    setFiltroDataFim('');

    setAppliedSearch('');
    setAppliedCategoria('');
    setAppliedFilial(fPadrao);
    setAppliedDataInicio('');
    setAppliedDataFim('');

    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedSearch ||
    appliedCategoria ||
    (isUserAdmin ? Boolean(appliedFilial) : false) ||
    appliedDataInicio ||
    appliedDataFim
  );

  const [abaAtiva, setAbaAtiva] = useState('todos'); // 'todos', 'em_estoque', 'alerta', 'bloqueados'
  const [modoVisual, setModoVisual] = useState('dashboard'); // 'dashboard' (grade de containers) ou 'tabela'

  useEffect(() => {
    carregarProdutos();
  }, []);

  // Detecção de produto via URL / QR Code (direcionamento automático para a tela do produto scaneado)
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      let hp = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hp = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }

      const prodId = sp.get('produtoId') || hp.get('produtoId') || sp.get('id') || hp.get('id');
      const codParam = sp.get('codigo') || hp.get('codigo') || sp.get('consultaDoc') || hp.get('consultaDoc');

      if ((prodId || codParam) && produtos.length > 0) {
        const prod = produtos.find((p) => {
          if (!p) return false;
          if (prodId && String(p.id) === String(prodId)) return true;
          if (codParam) {
            const cLower = String(codParam).trim().toLowerCase();
            if (String(p.codigo || '').toLowerCase().trim() === cLower) return true;
            if (String(p.id || '') === cLower) return true;
            if (cLower.startsWith('prod-') && String(p.id || '') === cLower.replace('prod-', '').replace(/^0+/, '')) return true;
          }
          return false;
        });

        if (prod) {
          setProdutoSelecionado(prod);
          setSearchTermInput(prod.nome || prod.codigo);
          setAppliedSearch(prod.nome || prod.codigo);
          setModalAberto(true);
          toast.info(`📦 Exibindo ficha do produto scaneado: ${prod.nome} (${prod.codigo})`);
        }
      }
    } catch (_) {}
  }, [produtos]);

  const carregarProdutos = async () => {
    try {
      await sincronizarEstoqueDoServidor();
      const dados = listarProdutos() || [];
      setProdutos(dados);
    } catch (e) {
      console.error('Erro ao listar produtos:', e);
      setProdutos([]);
    }
  };

  const formatarValor = (valor) => formatCurrencyBRL(valor);

  const emAlerta = (produto) =>
    Number(produto.quantidade || 0) < Number(produto.estoqueMinimo || 0);

  // Categorias dinâmicas
  const categoriasDisponiveis = useMemo(() => {
    const set = new Set(produtos.map((p) => p.categoria || 'Geral').filter(Boolean));
    return Array.from(set);
  }, [produtos]);

  // Ícone e cores para cada produto
  const getIconeProduto = (p) => {
    const nome = String(p.nome || '').toLowerCase();
    const cat = String(p.categoria || '').toLowerCase();
    if (nome.includes('cabo') || cat.includes('cabo') || nome.includes('fibra'))
      return { icon: '🔌', color: '#00d2ff', bg: 'rgba(0, 210, 255, 0.15)' };
    if (nome.includes('camera') || nome.includes('câmera') || nome.includes('dvr'))
      return { icon: '📹', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' };
    if (nome.includes('roteador') || nome.includes('switch') || nome.includes('onu') || nome.includes('modem'))
      return { icon: '📡', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)' };
    if (nome.includes('computador') || nome.includes('notebook') || nome.includes('pc') || nome.includes('teclado') || nome.includes('mouse'))
      return { icon: '💻', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)' };
    if (nome.includes('fonte') || nome.includes('nobreak') || nome.includes('bateria'))
      return { icon: '⚡', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.15)' };
    if (nome.includes('ferramenta') || nome.includes('alicate') || nome.includes('conector'))
      return { icon: '🛠️', color: '#f97316', bg: 'rgba(249, 115, 22, 0.15)' };
    return { icon: '📦', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' };
  };

  const linhasProduto = (p) =>
    [
      `Nome: ${p?.nome || '-'}`,
      p?.descricao ? `Descrição: ${p.descricao}` : '',
      `Qtd: ${p?.quantidade ?? '-'}`,
      `Est. mín.: ${p?.estoqueMinimo ?? '-'}`,
      `Vlr unit.: ${p?.valorUnitario != null ? formatarValor(p.valorUnitario) : '-'}`,
      p?.id ? `ID: #${p.id}` : '',
    ].filter(Boolean);

  const notificarCriacao = async (p) => {
    try {
      await sendTelegramEvent({
        title: 'Produto cadastrado no Estoque',
        emoji: '🟢',
        lines: linhasProduto(p),
      });
    } catch {}
  };

  const notificarEdicao = async (p) => {
    try {
      await sendTelegramEvent({
        title: 'Produto atualizado no Estoque',
        emoji: '✏️',
        lines: linhasProduto(p),
      });
    } catch {}
  };

  const notificarExclusao = async (p) => {
    try {
      await sendTelegramEvent({
        title: 'Produto excluído do Estoque',
        emoji: '🗑️',
        lines: linhasProduto(p),
      });
    } catch {}
  };

  // Salvar Produto Completo (Criar ou Editar)
  const handleSalvar = async (produto) => {
    try {
      if (produto.id) {
        const ant = produtos.find((p) => p.id === produto.id);
        const atualizado = atualizarProduto(produto);
        toast.success('Produto atualizado com sucesso!');

        logEvent({
          type: 'estoque',
          title: 'Produto atualizado',
          details: {
            id: atualizado?.id ?? produto.id,
            nome: atualizado?.nome ?? produto.nome,
            quantidadeAnterior: ant?.quantidade,
            quantidadeAtual: atualizado?.quantidade ?? produto.quantidade,
          },
        });

        await notificarEdicao(atualizado || produto);
      } else {
        const criado = salvarProduto(produto) || produto;
        toast.success('Novo produto cadastrado com sucesso!');

        logEvent({
          type: 'estoque',
          title: 'Produto cadastrado',
          details: {
            id: criado.id,
            nome: criado.nome,
            quantidade: criado.quantidade,
          },
        });

        await notificarCriacao(criado);
      }

      await carregarProdutos();
      setModalAberto(false);
      setProdutoSelecionado(null);
    } catch (e) {
      console.error('Erro ao salvar produto:', e);
      toast.error('Falha ao salvar produto.');
    }
  };

  // 1. INSERIR PRODUTO (Entrada rápida de estoque)
  const handleAbrirInserirProduto = (produto = null) => {
    setProdutoSelecionado(produto || null);
    setModalEntradaAberto(true);
  };

  const handleConfirmarEntrada = async ({ id, quantidade, observacao }) => {
    adicionarEntradaProduto(id, quantidade, observacao);
    await carregarProdutos();
  };

  // 2. RETIRADA DE PRODUTOS (Saída rápida de estoque)
  const handleAbrirRetiradaProduto = (produto = null) => {
    if (produto) {
      if (produto.bloqueado) {
        toast.error(`❌ O produto "${produto.nome}" está BLOQUEADO para retiradas.`);
        return;
      }
      if (Number(produto.quantidade || 0) <= 0) {
        toast.warn(`⚠️ O produto "${produto.nome}" está esgotado no momento.`);
        return;
      }
    }
    setProdutoSelecionado(produto || null);
    setModalRetiradaAberto(true);
  };

  const handleConfirmarRetirada = async ({ id, quantidade, destinatario, observacao }) => {
    registrarRetiradaProduto(id, quantidade, destinatario, observacao);
    await carregarProdutos();
  };

  // 3. BLOQUEAR / DESBLOQUEAR PRODUTO
  const handleAbrirBloquearProduto = (produto) => {
    setProdutoSelecionado(produto);
    setModalBloqueioAberto(true);
  };

  const handleConfirmarBloqueio = async ({ id, bloqueado, motivo }) => {
    if (bloqueado) {
      bloquearProduto(id, motivo);
    } else {
      desbloquearProduto(id);
    }
    await carregarProdutos();
  };

  // 4. EDITAR PRODUTO
  const handleEditar = (produto) => {
    setProdutoSelecionado(produto);
    setModalAberto(true);
  };

  // EXCLUIR PRODUTO
  const handleExcluir = (id) => {
    const alvo = produtos.find((p) => p.id === id);
    setModalConfirmacaoExclusao({
      isOpen: true,
      id,
      nome: alvo?.nome || 'Item',
    });
  };

  const handleConfirmarExclusao = async () => {
    const { id, nome } = modalConfirmacaoExclusao;
    setModalConfirmacaoExclusao({ isOpen: false, id: null, nome: '' });
    if (!id) return;

    try {
      const alvo = produtos.find((p) => p.id === id);
      excluirProduto(id);
      toast.success(`Produto "${nome}" excluído com sucesso.`);

      logEvent({
        type: 'estoque',
        title: 'Produto excluído',
        details: { id, nome },
      });

      if (alvo) await notificarExclusao(alvo);
      await carregarProdutos();
    } catch (e) {
      console.error('Erro ao excluir produto:', e);
      toast.error('Erro ao excluir produto.');
    }
  };

  // Métricas
  const totalProdutos = produtos.length;
  const produtosAlerta = useMemo(() => produtos.filter(emAlerta), [produtos]);
  const produtosBloqueados = useMemo(() => produtos.filter((p) => p.bloqueado), [produtos]);
  const totalUnidades = useMemo(() => produtos.reduce((acc, p) => acc + Number(p.quantidade || 0), 0), [produtos]);
  const valorTotalEstoque = useMemo(
    () => produtos.reduce((acc, p) => acc + Number(p.quantidade || 0) * Number(p.valorUnitario || 0), 0),
    [produtos]
  );

  const listaFiliais = useMemo(() => {
    const padrao = ["Filial 1", "Filial 2", "Filial 3", "Filial 4", "Filial 5", "Filial 6", "Filial 7", "Filial Particular"];
    const setFil = new Set(padrao);
    produtos.forEach((p) => {
      if (p.filial && String(p.filial).trim()) setFil.add(String(p.filial).trim());
    });
    return Array.from(setFil);
  }, [produtos]);

  // Filtragem
  const produtosFiltrados = useMemo(() => {
    return produtos.filter((p) => {
      // 1. Busca textual aplicada
      if (appliedSearch && appliedSearch.trim().length > 0) {
        const term = appliedSearch.toLowerCase().trim();
        const matchBusca =
          p.nome?.toLowerCase().includes(term) ||
          p.codigo?.toLowerCase().includes(term) ||
          p.categoria?.toLowerCase().includes(term) ||
          p.descricao?.toLowerCase().includes(term);
        if (!matchBusca) return false;
      }

      // 2. Categoria
      if (appliedCategoria && p.categoria !== appliedCategoria) return false;

      // 3. Filial
      if (!isUserAdmin) {
        if (p.filial) {
          const pFilial = String(p.filial).toLowerCase().trim();
          const uFilial = filialUsuario.toLowerCase().trim();
          if (pFilial !== uFilial) return false;
        }
      } else if (appliedFilial) {
        if (p.filial) {
          const pFilial = String(p.filial).toLowerCase().trim();
          const aFilial = appliedFilial.toLowerCase().trim();
          if (pFilial !== aFilial) return false;
        }
      }

      // 4. Período / Data
      if (appliedDataInicio || appliedDataFim) {
        const dRaw = p.createdAt || p.data || p.updatedAt;
        if (dRaw) {
          const dIso = String(dRaw).slice(0, 10);
          if (appliedDataInicio && dIso < appliedDataInicio) return false;
          if (appliedDataFim && dIso > appliedDataFim) return false;
        }
      }

      // 5. Abas
      if (abaAtiva === 'em_estoque') return Number(p.quantidade || 0) > 0 && !p.bloqueado;
      if (abaAtiva === 'alerta') return emAlerta(p);
      if (abaAtiva === 'bloqueados') return Boolean(p.bloqueado);

      return true;
    });
  }, [produtos, appliedSearch, appliedCategoria, appliedFilial, appliedDataInicio, appliedDataFim, abaAtiva, isUserAdmin, filialUsuario]);

  return (
    <div className="estoque-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header Superior */}
      <div className="estoque-header">
        <div className="estoque-header-title">
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
            📦
          </div>
          <div>
            <h1>Controle de Estoque & Produtos</h1>
            <p>Gerenciamento inteligente de produtos, controle de entradas/saídas, bloqueios e reposição.</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-cadastrar-estoque"
            onClick={() => {
              setProdutoSelecionado(null);
              setModalAberto(true);
            }}
          >
            <span>➕</span> Cadastrar Novo Produto
          </button>

          <button
            type="button"
            onClick={() => handleAbrirInserirProduto(null)}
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
            <span>📥</span> Entrada de Produtos
          </button>

          <button
            type="button"
            onClick={() => handleAbrirRetiradaProduto(null)}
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
            <span>📤</span> Saída de Produtos
          </button>

          <button
            type="button"
            onClick={() => setModalImportarChaveAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              color: '#ffffff',
              border: '1px solid #a855f7',
              padding: '10px 18px',
              borderRadius: '8px',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(124, 58, 237, 0.35)',
              transition: 'all 0.2s ease',
            }}
          >
            <span>📑</span> Entrada por Chave da Nota
          </button>
        </div>
      </div>

      {/* Cards de Métricas (Igual Uniformes) */}
      <div className="estoque-stats-grid">
        <div className="estoque-stat-card">
          <div className="estoque-stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
            📦
          </div>
          <div className="estoque-stat-info">
            <span className="estoque-stat-title">Total de Produtos</span>
            <span className="estoque-stat-value">{totalProdutos} itens</span>
          </div>
        </div>

        <div className="estoque-stat-card">
          <div className="estoque-stat-icon" style={{ background: produtosAlerta.length > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)', color: produtosAlerta.length > 0 ? '#ef4444' : '#34d399' }}>
            ⚠️
          </div>
          <div className="estoque-stat-info">
            <span className="estoque-stat-title">Estoque Baixo</span>
            <span className="estoque-stat-value" style={{ color: produtosAlerta.length > 0 ? '#f87171' : '#34d399' }}>
              {produtosAlerta.length} {produtosAlerta.length === 1 ? 'item' : 'itens'}
            </span>
          </div>
        </div>

        <div className="estoque-stat-card">
          <div className="estoque-stat-icon" style={{ background: 'rgba(220, 38, 38, 0.15)', color: '#f87171' }}>
            🚫
          </div>
          <div className="estoque-stat-info">
            <span className="estoque-stat-title">Produtos Bloqueados</span>
            <span className="estoque-stat-value" style={{ color: produtosBloqueados.length > 0 ? '#f87171' : '#94a3b8' }}>
              {produtosBloqueados.length}
            </span>
          </div>
        </div>

        <div className="estoque-stat-card">
          <div className="estoque-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
            💰
          </div>
          <div className="estoque-stat-info">
            <span className="estoque-stat-title">Patrimônio em Estoque</span>
            <span className="estoque-stat-value" style={{ color: '#34d399', fontSize: '20px' }}>
              {formatarValor(valorTotalEstoque)}
            </span>
          </div>
        </div>
      </div>

      {/* Box de Puxar Dados por Chave de Acesso (44 dígitos) */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: '1px solid rgba(168, 85, 247, 0.4)',
          borderRadius: '12px',
          padding: '14px 18px',
          marginBottom: '18px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.35), 0 0 15px rgba(168, 85, 247, 0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 320px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(168, 85, 247, 0.2)',
              border: '1px solid rgba(168, 85, 247, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              flexShrink: 0,
            }}
          >
            📑
          </div>
          <div>
            <div style={{ color: '#c084fc', fontWeight: 800, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Entrada Rápida por Chave da Nota Fiscal (44 Dígitos)</span>
              <span style={{ fontSize: '0.72rem', background: 'rgba(168, 85, 247, 0.2)', color: '#d8b4fe', padding: '2px 8px', borderRadius: '12px', border: '1px solid rgba(168, 85, 247, 0.35)' }}>
                SEFAZ / NF-e
              </span>
            </div>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '2px' }}>
              Insira ou cole a chave de 44 dígitos para puxar automaticamente remetente, CNPJ, produtos e quantidades.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 380px' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
            <input
              type="text"
              maxLength={44}
              placeholder="Digite ou cole os 44 dígitos da chave de acesso da NF-e..."
              value={chaveNfeRapida}
              onChange={(e) => setChaveNfeRapida(e.target.value.replace(/\D/g, '').slice(0, 44))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && chaveNfeRapida.trim().length === 44) {
                  setModalImportarChaveAberto(true);
                }
              }}
              style={{
                width: '100%',
                height: '42px',
                background: '#090d16',
                border: chaveNfeRapida.length === 44 ? '1px solid #10b981' : '1px solid #475569',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                letterSpacing: '0.5px',
                fontFamily: 'monospace',
                padding: '0 45px 0 12px',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
            <span
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: '11px',
                fontWeight: 700,
                color: chaveNfeRapida.length === 44 ? '#10b981' : '#64748b',
                pointerEvents: 'none',
              }}
            >
              {chaveNfeRapida.length}/44
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (chaveNfeRapida.trim().length > 0 && chaveNfeRapida.trim().length < 44) {
                toast.warning(`Chave incompleta: ${chaveNfeRapida.trim().length}/44 dígitos informados.`);
                return;
              }
              setModalImportarChaveAberto(true);
            }}
            style={{
              height: '42px',
              padding: '0 18px',
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              color: '#ffffff',
              border: '1px solid #a855f7',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '12.5px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(124, 58, 237, 0.35)',
              transition: 'all 0.15s ease',
            }}
          >
            <span>🔍</span>
            <span>PUXAR DADOS DA NOTA</span>
          </button>
        </div>
      </div>

      {/* Controles, Abas & Filtros */}
      <div className="estoque-controls">
        {/* Linha Superior com Abas e Alternador de Modo */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div className="estoque-tabs" style={{ borderBottom: 'none', paddingBottom: 0, margin: 0 }}>
            <button
              type="button"
              className={`estoque-tab-btn ${abaAtiva === 'todos' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('todos')}
            >
              📦 Todos os Produtos ({totalProdutos})
            </button>
            <button
              type="button"
              className={`estoque-tab-btn ${abaAtiva === 'em_estoque' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('em_estoque')}
            >
              ✨ Em Estoque ({totalUnidades} un)
            </button>
            <button
              type="button"
              className={`estoque-tab-btn ${abaAtiva === 'alerta' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('alerta')}
            >
              ⚠️ Reposição / Baixo ({produtosAlerta.length})
            </button>
            <button
              type="button"
              className={`estoque-tab-btn ${abaAtiva === 'bloqueados' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('bloqueados')}
            >
              🚫 Bloqueados ({produtosBloqueados.length})
            </button>
          </div>

          {/* Alternador de Visualização */}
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

        {/* Barra de Ações: Botão Buscar, Limpar Filtros e Contador */}
        <div className="prevencao-filter-toolbar" style={{ marginTop: '12px', marginBottom: 0 }}>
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
              📊 <strong>{produtosFiltrados.length}</strong> de <strong>{produtos.length}</strong> produtos
            </span>
          </div>
        </div>

        {/* Painel Expansível de Filtros & Busca Inteligente */}
        {mostrarFiltros && (
          <div className="prevencao-filter-panel" style={{ marginTop: '12px', marginBottom: 0 }}>
            {/* Linha 1: Input de Busca, Botão PESQUISAR e Seletores */}
            <div className="prevencao-filter-row-top">
              <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
                <span className="prevencao-search-icon">🔍</span>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Busca por código, nome, categoria ou descrição..."
                  value={searchTermInput}
                  onChange={(e) => setSearchTermInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="prevencao-search-input"
                  title="Digite termos de busca e clique em PESQUISAR (ou pressione Enter)"
                />
                {(searchTermInput || appliedSearch) && (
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
                title="Pesquisar produtos e aplicar os filtros selecionados (ou pressione Enter)"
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

              {/* Filtro por Categoria */}
              <select
                className="prevencao-filter-select"
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                title="Filtrar por Categoria"
              >
                <option value="">🏢 Todas as Categorias</option>
                {categoriasDisponiveis.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Linha 2: Filtros por Data / Período e Ações */}
            <div className="prevencao-filter-row-bottom">
              <div className="prevencao-date-group">
                <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  📅 Cadastro:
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
                  title="Cadastrados hoje"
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
              Filtrando Produtos...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando e atualizando estoque com base nos filtros...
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
      ) : modoVisual === 'dashboard' ? (
        /* GRADE DE CONTAINERS INDIVIDUAIS DE PRODUTOS (ESTILO UNIFORMES COM OS 4 BOTÕES) */
        <div className="estoque-dashboard-grid">
          {produtosFiltrados.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px', color: '#94a3b8', background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b' }}>
              <span style={{ fontSize: '32px' }}>🔍</span>
              <p style={{ marginTop: '8px', fontSize: '14px' }}>Nenhum produto encontrado para os filtros selecionados.</p>
            </div>
          ) : (
            produtosFiltrados.map((p) => {
              const info = getIconeProduto(p);
              const alerta = emAlerta(p);
              const zerado = Number(p.quantidade || 0) <= 0;
              const valorTotalItem = Number(p.quantidade || 0) * Number(p.valorUnitario || 0);

              let statusLabel = '● Normal';
              let statusClass = 'saudavel';
              let statusBg = 'rgba(16, 185, 129, 0.15)';
              let statusColor = '#34d399';
              let statusBorder = '#10b981';

              if (p.bloqueado) {
                statusLabel = '🚫 Bloqueado';
                statusBg = 'rgba(239, 68, 68, 0.15)';
                statusColor = '#f87171';
                statusBorder = '#ef4444';
              } else if (zerado) {
                statusLabel = '○ Esgotado';
                statusBg = 'rgba(239, 68, 68, 0.15)';
                statusColor = '#f87171';
                statusBorder = '#ef4444';
              } else if (alerta) {
                statusLabel = '⚠️ Estoque Baixo';
                statusBg = 'rgba(245, 158, 11, 0.15)';
                statusColor = '#fbbf24';
                statusBorder = '#f59e0b';
              }

              return (
                <div key={p.id} className={`prod-container-card ${p.bloqueado ? 'bloqueado' : ''}`}>
                  {/* Topo do Container */}
                  <div>
                    <div className="prod-container-header">
                      <div className="prod-container-title">
                        <div className="prod-container-icon" style={{ background: info.bg, color: info.color }}>
                          {info.icon}
                        </div>
                        <div>
                          <div className="prod-container-name">{p.nome || '-'}</div>
                          <span className="prod-container-code">
                            {p.codigo || `#${p.id}`} • {p.categoria || 'Geral'}
                          </span>
                        </div>
                      </div>

                      <span
                        className="prod-container-status"
                        style={{
                          background: statusBg,
                          color: statusColor,
                          border: `1px solid ${statusBorder}`,
                        }}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {/* Métricas do Container */}
                    <div className="prod-container-metrics">
                      <div className="prod-metric-item">
                        <span className="prod-metric-label">Qtd Atual</span>
                        <span className="prod-metric-val" style={{ color: p.bloqueado ? '#f87171' : (alerta ? '#fbbf24' : '#38bdf8') }}>
                          {p.quantidade ?? 0} un
                        </span>
                      </div>
                      <div className="prod-metric-item">
                        <span className="prod-metric-label">Estoque Mín.</span>
                        <span className="prod-metric-val" style={{ color: '#94a3b8' }}>
                          {p.estoqueMinimo ?? 0} un
                        </span>
                      </div>
                      <div className="prod-metric-item">
                        <span className="prod-metric-label">Vlr Unitário</span>
                        <span className="prod-metric-val" style={{ color: '#cbd5e1', fontSize: '14px' }}>
                          {formatarValor(p.valorUnitario)}
                        </span>
                      </div>
                      <div className="prod-metric-item">
                        <span className="prod-metric-label">Total Estoque</span>
                        <span className="prod-metric-val" style={{ color: '#34d399', fontSize: '14px' }}>
                          {formatarValor(valorTotalItem)}
                        </span>
                      </div>
                    </div>

                    {/* Detalhamento e Chips */}
                    <div className="prod-details-section">
                      {p.descricao && (
                        <p style={{ fontSize: '12px', color: '#94a3b8', margin: '0 0 8px 0', lineHeight: '1.4' }}>
                          {p.descricao}
                        </p>
                      )}

                      <div className="prod-chips-row">
                        {p.bloqueado && (
                          <div className="prod-chip" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444', color: '#f87171' }}>
                            <span>🚫 {p.motivoBloqueio || 'Bloqueado para saídas'}</span>
                          </div>
                        )}
                        <div className="prod-chip">
                          <span>Categoria:</span>
                          <span className="prod-chip-badge">{p.categoria || 'Geral'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* OS 4 BOTÕES SOLICITADOS NO CONTAINER */}
                  <div className="prod-container-actions">
                    {/* 1. Inserir Produto */}
                    <button
                      type="button"
                      className="prod-action-btn inserir"
                      onClick={() => handleAbrirInserirProduto(p)}
                      title="Inserir / Entrada de unidades no estoque"
                    >
                      <span>➕</span> Inserir Produto
                    </button>

                    {/* 2. Retirada de Produtos */}
                    <button
                      type="button"
                      className="prod-action-btn retirada"
                      onClick={() => handleAbrirRetiradaProduto(p)}
                      title="Retirada / Saída de produtos do estoque"
                    >
                      <span>📦</span> Retirada de Produtos
                    </button>

                    {/* 3. Bloquear / Desbloquear Produtos */}
                    <button
                      type="button"
                      className={`prod-action-btn ${p.bloqueado ? 'desbloquear' : 'bloquear'}`}
                      onClick={() => handleAbrirBloquearProduto(p)}
                      title={p.bloqueado ? 'Desbloquear produto no estoque' : 'Bloquear produto no estoque'}
                    >
                      <span>{p.bloqueado ? '🔓' : '🚫'}</span> {p.bloqueado ? 'Desbloquear' : 'Bloquear Produtos'}
                    </button>

                    {/* 4. Editar Produtos */}
                    <button
                      type="button"
                      className="prod-action-btn editar"
                      onClick={() => handleEditar(p)}
                      title="Editar informações do produto"
                    >
                      <span>✏️</span> Editar Produtos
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
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Código</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Produto</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Qtd Atual</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Estoque Mín.</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Vlr Unitário</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8' }}>Total</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Status</th>
                <th style={{ padding: '12px 16px', color: '#94a3b8', textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {produtosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Nenhum produto encontrado.
                  </td>
                </tr>
              ) : (
                produtosFiltrados.map((p) => {
                  const alerta = emAlerta(p);
                  const valorTotalItem = Number(p.quantidade || 0) * Number(p.valorUnitario || 0);

                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid rgba(51, 65, 85, 0.5)' }}>
                      <td style={{ padding: '12px 16px', color: '#94a3b8', fontFamily: 'monospace' }}>
                        {p.codigo || `#${p.id}`}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{p.nome || '-'}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>{p.categoria || 'Geral'}</div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 800, color: p.bloqueado ? '#f87171' : (alerta ? '#fbbf24' : '#38bdf8') }}>
                        {p.quantidade ?? 0} un
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center', color: '#94a3b8' }}>
                        {p.estoqueMinimo ?? 0} un
                      </td>
                      <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                        {formatarValor(p.valorUnitario)}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#34d399' }}>
                        {formatarValor(valorTotalItem)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: p.bloqueado ? 'rgba(239, 68, 68, 0.15)' : (alerta ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)'),
                            color: p.bloqueado ? '#f87171' : (alerta ? '#fbbf24' : '#34d399'),
                            border: `1px solid ${p.bloqueado ? '#ef4444' : (alerta ? '#f59e0b' : '#10b981')}`,
                          }}
                        >
                          {p.bloqueado ? '🚫 Bloqueado' : (alerta ? '⚠️ Estoque Baixo' : '● Normal')}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="prod-action-btn inserir"
                            onClick={() => handleAbrirInserirProduto(p)}
                            style={{ padding: '4px 8px' }}
                          >
                            ➕ Inserir
                          </button>
                          <button
                            type="button"
                            className="prod-action-btn retirada"
                            onClick={() => handleAbrirRetiradaProduto(p)}
                            style={{ padding: '4px 8px' }}
                          >
                            📦 Retirada
                          </button>
                          <button
                            type="button"
                            className={`prod-action-btn ${p.bloqueado ? 'desbloquear' : 'bloquear'}`}
                            onClick={() => handleAbrirBloquearProduto(p)}
                            style={{ padding: '4px 8px' }}
                          >
                            {p.bloqueado ? '🔓 Desbloq.' : '🚫 Bloquear'}
                          </button>
                          <button
                            type="button"
                            className="prod-action-btn editar"
                            onClick={() => handleEditar(p)}
                            style={{ padding: '4px 8px' }}
                          >
                            ✏️ Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExcluir(p.id)}
                            style={{ background: 'rgba(220, 38, 38, 0.15)', color: '#f87171', border: '1px solid rgba(220, 38, 38, 0.3)', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 700 }}
                            title="Excluir produto"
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

      {/* Modais Interativos */}
      <ModalProduto
        isOpen={modalAberto}
        onClose={() => {
          setModalAberto(false);
          setProdutoSelecionado(null);
        }}
        onSave={handleSalvar}
        produtoParaEditar={produtoSelecionado}
      />

      <ModalEntradaEstoqueRapida
        isOpen={modalEntradaAberto}
        onClose={() => {
          setModalEntradaAberto(false);
          setProdutoSelecionado(null);
        }}
        onSave={handleConfirmarEntrada}
        produto={produtoSelecionado}
        produtos={produtos}
      />

      <ModalRetiradaEstoqueRapida
        isOpen={modalRetiradaAberto}
        onClose={() => {
          setModalRetiradaAberto(false);
          setProdutoSelecionado(null);
        }}
        onSave={handleConfirmarRetirada}
        produto={produtoSelecionado}
        produtos={produtos}
      />

      <ModalBloqueioEstoque
        isOpen={modalBloqueioAberto}
        onClose={() => {
          setModalBloqueioAberto(false);
          setProdutoSelecionado(null);
        }}
        onConfirm={handleConfirmarBloqueio}
        produto={produtoSelecionado}
      />

      {/* MODAL DE CONFIRMAÇÃO DO PRÓPRIO SISTEMA PARA EXCLUSÃO DE PRODUTO */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmacaoExclusao.isOpen}
        onClose={() => setModalConfirmacaoExclusao({ isOpen: false, id: null, nome: '' })}
        onConfirmar={handleConfirmarExclusao}
        titulo="Excluir Produto do Estoque"
        mensagem={`Deseja realmente excluir o produto "${modalConfirmacaoExclusao.nome}"? Esta ação removerá o registro do estoque.`}
        textoConfirmar="Sim, Excluir"
        textoCancelar="Cancelar"
        tipo="perigo"
      />

      {/* Modal de Importação e Entrada de Estoque por Chave da Nota Fiscal */}
      <ModalImportarNotaChave
        isOpen={modalImportarChaveAberto}
        onClose={() => setModalImportarChaveAberto(false)}
        chaveInicial={chaveNfeRapida}
        produtosExistentes={produtos}
        onSucesso={() => {
          carregarProdutos();
          setChaveNfeRapida('');
        }}
      />
    </div>
  );
}
