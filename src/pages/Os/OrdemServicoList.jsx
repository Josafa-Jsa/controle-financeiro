import React, { useState, useMemo, useEffect, useRef } from 'react';
import gerarPDF from './OrdemServicoPDF';
import termosCondicoes from '../../data/termosCondicoes';
import { toast } from 'react-toastify';
import ModalSecao from './ModalSecao';
import ModalFiltroOS from './ModalFiltroOS';
import { buscarClientesEOrdens, formatarCPFouCNPJ, formatarTelefone } from '../../services/clientesService';
import { getCurrentUser, isAdmin } from '../../auth/auth';
import { logEvent } from '../../utils/logger';
import { sendTelegramEvent } from '../../utils/telegram';
import './OrdemServicoList.css';

const OrdemServicoList = ({ ordens = [], onExcluir }) => {
  // ===== estado do modal de motivo =====
  const [modalAberto, setModalAberto] = useState(false);
  const [dadosModal, setDadosModal] = useState({ motivo: '' });
  const [osParaExcluir, setOsParaExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);

  const isUserAdmin = isAdmin();
  const curUser = getCurrentUser() || {};
  const filialUsuario = String(curUser.filial || localStorage.getItem('usuario_filial') || 'Filial 1').trim();

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);

  // Estados DRAFT (alterados no formulário)
  const [buscaInput, setBuscaInput] = useState('');
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou Enter)
  const [appliedBusca, setAppliedBusca] = useState('');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');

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
    setAppliedBusca(buscaInput);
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

  useEffect(() => {
    const aplicarContexto = (termo) => {
      if (!termo) return;
      const t = String(termo).trim();
      setBuscaInput(t);
      setAppliedBusca(t);
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const urlTerm = params.get('consultaDoc') || params.get('numeroOS') || params.get('os') || params.get('busca');
      if (urlTerm) {
        aplicarContexto(urlTerm);
      }
    } catch (e) {
      console.warn("Erro ao ler params de busca:", e);
    }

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

  // ===== estado do modal de busca e filtros =====
  const [modalFiltroAberto, setModalFiltroAberto] = useState(false);
  const [filtrosAvancados, setFiltrosAvancados] = useState({
    termoGeral: '',
    nome: '',
    cpf: '',
    telefone: '',
    numeroOS: '',
  });

  const totalFiltrosAvancados = useMemo(() => {
    return Object.values(filtrosAvancados).filter((v) => String(v).trim().length > 0).length;
  }, [filtrosAvancados]);

  const temFiltroAtivo = Boolean(
    appliedBusca ||
    (isUserAdmin ? Boolean(appliedFilial) : false) ||
    appliedDataInicio ||
    appliedDataFim ||
    totalFiltrosAvancados > 0
  );

  const limparTodosFiltros = () => {
    const fPadrao = isUserAdmin ? '' : filialUsuario;
    setBuscaInput('');
    setFiltroFilial(fPadrao);
    setFiltroDataInicio('');
    setFiltroDataFim('');

    setAppliedBusca('');
    setAppliedFilial(fPadrao);
    setAppliedDataInicio('');
    setAppliedDataFim('');

    setFiltrosAvancados({
      termoGeral: '',
      nome: '',
      cpf: '',
      telefone: '',
      numeroOS: '',
    });

    dispararAnimacaoAmpulheta();
    toast.info('Filtros limpos.');
  };

  const abrirModalExcluir = (os) => {
    setOsParaExcluir(os);
    setDadosModal({ motivo: '' });
    setModalAberto(true);

    // log: abriu modal de exclusão
    logEvent({
      type: 'os',
      title: 'Abrir modal de exclusão de OS',
      details: { numeroOS: os?.numeroOS || '' },
    });
  };

  const fecharModal = () => {
    if (excluindo) return;
    setModalAberto(false);
    setOsParaExcluir(null);
    setDadosModal({ motivo: '' });
  };

  // ===== Telegram (alerta de exclusão) via helper padronizado =====
  const notificarTelegramExclusao = async (os, motivoTexto) => {
    const linhas = [
      `Número: ${os?.numeroOS || '-'}`,
      `Cliente: ${os?.cliente?.nome || '-'}`,
      `Equipamento: ${[os?.equipamento?.marca, os?.equipamento?.modelo]
        .filter(Boolean)
        .join(' ') || '-'
      }`,
      `Motivo: ${motivoTexto || '-'}`,
      `Data: ${new Date().toLocaleString('pt-BR')}`,
    ];

    await sendTelegramEvent({
      title: 'OS excluída',
      emoji: '🗑️',
      lines: linhas,
    });
  };

  // ===== ações =====
  const handleVisualizar = (os) => {
    gerarPDF(os, os?.termoCondicoes || termosCondicoes);
    toast.info(`Visualizando PDF da OS ${os.numeroOS}`);

    // log: PDF visualizado
    logEvent({
      modulo: 'Ordem de Serviço',
      tela: 'Visualização de O.S',
      acao: 'Visualização',
      type: 'os',
      title: `Visualização de PDF da OS #${os.numeroOS}`,
      descricao: `Visualização do documento PDF da Ordem de Serviço #${os.numeroOS} (${os?.cliente?.nome || 'Cliente'}).`,
      details: {
        numeroOS: os?.numeroOS || '',
        cliente: os?.cliente?.nome || '',
        equipamento: `${os?.equipamento?.marca || ''} ${os?.equipamento?.modelo || ''}`.trim(),
      },
    });
  };

  // Acionado pelo "Salvar" do ModalSecao
  const confirmarExcluir = async () => {
    if (!osParaExcluir) return;
    const motivoTrim = String(dadosModal.motivo || '').trim();
    if (!motivoTrim) {
      toast.warn('Motivo é obrigatório para excluir a OS.');
      return;
    }

    try {
      setExcluindo(true);

      // executa exclusão
      onExcluir(osParaExcluir.numeroOS);

      // log: OS excluída
      logEvent({
        modulo: 'Ordem de Serviço',
        tela: 'Lista de O.S',
        acao: 'Exclusão',
        type: 'os',
        title: `OS #${osParaExcluir?.numeroOS} excluída`,
        descricao: `Ordem de Serviço #${osParaExcluir?.numeroOS} excluída do sistema. Motivo: "${motivoTrim}".`,
        details: {
          numeroOS: osParaExcluir?.numeroOS || '',
          cliente: osParaExcluir?.cliente?.nome || '',
          equipamento: `${osParaExcluir?.equipamento?.marca || ''} ${osParaExcluir?.equipamento?.modelo || ''}`.trim(),
          motivo: motivoTrim,
        },
      });

      toast.warn(`OS ${osParaExcluir.numeroOS} excluída com sucesso.`);

      // notifica no Telegram
      await notificarTelegramExclusao(osParaExcluir, motivoTrim);

      fecharModal();
    } catch (e) {
      console.error('Erro ao excluir OS:', e);
      toast.error('Falha ao excluir OS.');
    } finally {
      setExcluindo(false);
    }
  };

  const listaFiliais = useMemo(() => {
    const padrao = ["Filial 1", "Filial 2", "Filial 3", "Filial 4", "Filial 5", "Filial 6", "Filial 7", "Filial Particular"];
    const setFil = new Set(padrao);
    ordens.forEach((o) => {
      if (o.filial && String(o.filial).trim()) setFil.add(String(o.filial).trim());
    });
    return Array.from(setFil);
  }, [ordens]);

  const ordensFiltradas = useMemo(() => {
    let res = ordens;

    // 1. Busca textual aplicada
    if (appliedBusca.trim()) {
      res = buscarClientesEOrdens({ termo: appliedBusca }, res).ordens;
    } else if (totalFiltrosAvancados > 0) {
      res = buscarClientesEOrdens(
        {
          termo: filtrosAvancados.termoGeral,
          nome: filtrosAvancados.nome,
          cpf: filtrosAvancados.cpf,
          telefone: filtrosAvancados.telefone,
          numeroOS: filtrosAvancados.numeroOS,
        },
        res
      ).ordens;
    }

    // 2. Filtro de Filial
    if (!isUserAdmin) {
      res = res.filter((item) => {
        if (!item.filial) return true;
        return String(item.filial).toLowerCase().trim() === filialUsuario.toLowerCase().trim();
      });
    } else if (appliedFilial) {
      res = res.filter((item) => {
        if (!item.filial) return true;
        return String(item.filial).toLowerCase().trim() === appliedFilial.toLowerCase().trim();
      });
    }

    // 3. Filtro por Data
    if (appliedDataInicio || appliedDataFim) {
      res = res.filter((item) => {
        const dRaw = item.dataAbertura || item.data || item.createdAt;
        if (!dRaw) return true;
        const dIso = String(dRaw).slice(0, 10);
        if (appliedDataInicio && dIso < appliedDataInicio) return false;
        if (appliedDataFim && dIso > appliedDataFim) return false;
        return true;
      });
    }

    return res;
  }, [ordens, appliedBusca, appliedFilial, appliedDataInicio, appliedDataFim, filtrosAvancados, totalFiltrosAvancados, isUserAdmin, filialUsuario]);

  return (
    <div className="os-list-container">
      {/* Barra de Ações: Botão Buscar, Limpar Filtros e Contador */}
      <div className="prevencao-filter-toolbar" style={{ marginTop: '6px', marginBottom: '14px' }}>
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

          <button
            type="button"
            className="prevencao-btn-buscar-toggle"
            onClick={() => setModalFiltroAberto(true)}
            style={{
              borderColor: totalFiltrosAvancados > 0 ? '#ff5252' : '#475569',
              color: totalFiltrosAvancados > 0 ? '#ff5252' : '#94a3b8',
            }}
            title="Abrir modal de busca avançada detalhada por campos específicos"
          >
            <span>📋</span>
            <span>{totalFiltrosAvancados > 0 ? `Campos (${totalFiltrosAvancados})` : 'Campos Específicos'}</span>
          </button>

          {temFiltroAtivo && (
            <button
              type="button"
              className="prevencao-filter-clear-btn"
              onClick={limparTodosFiltros}
              title="Limpar todos os filtros aplicados"
            >
              🧹 Limpar Filtros
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="prevencao-filter-badge-info">
            📊 <strong>{ordensFiltradas.length}</strong> de <strong>{ordens.length}</strong> Ordens de Serviço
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
                placeholder="Busca por Nome, CPF, Telefone, Nº OS, Equipamento..."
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
              title="Pesquisar ordens de serviço e aplicar os filtros (ou pressione Enter)"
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
          </div>

          {/* Linha 2: Filtros por Data / Período e Ações */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                📅 Emissão:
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
                title="Emitidas hoje"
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
                  onClick={limparTodosFiltros}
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
              Filtrando Ordens de Serviço...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando protocolos, clientes e documentos de OS...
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

          {ordens.length === 0 ? (
            <div className="os-list-empty">
              <div className="os-list-empty-icon">📝</div>
              <p style={{ margin: 0, fontSize: '1rem', color: '#e4e4e7', fontWeight: 600 }}>Nenhuma Ordem de Serviço cadastrada</p>
              <p style={{ margin: '6px 0 0 0', fontSize: '0.85rem', color: '#71717a' }}>Preencha as seções acima e clique em "Salvar Ordem de Serviço".</p>
            </div>
          ) : ordensFiltradas.length === 0 ? (
            <div className="os-list-empty">
              <p style={{ margin: 0, color: '#e4e4e7' }}>Nenhuma OS encontrada para "{busca}"</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="os-table">
                <thead>
                  <tr>
                    <th>Número OS</th>
                    <th>Cliente</th>
                    <th>Equipamento</th>
                    <th>Custo / Pagamento</th>
                    <th style={{ textAlign: 'center' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {ordensFiltradas.map((os) => (
                    <tr key={os.numeroOS}>
                      <td className="os-numero">
                        <div>{os.numeroOS}</div>
                        {os.tituloTermo && (
                          <div
                            style={{
                              fontSize: '0.72rem',
                              color: '#38bdf8',
                              marginTop: '4px',
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden',
                              maxWidth: '160px',
                            }}
                            title={os.tituloTermo}
                          >
                            📜 {os.tituloTermo}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#fff' }}>{os.cliente?.nome || '-'}</div>
                        {os.cliente?.telefone && (
                          <div style={{ fontSize: '0.8rem', color: '#71717a' }}>{os.cliente.telefone}</div>
                        )}
                      </td>
                      <td>
                        <div>
                          {[os.equipamento?.marca, os.equipamento?.modelo]
                            .filter(Boolean)
                            .join(' ') || '-'}
                        </div>
                        {os.equipamento?.serie && (
                          <div style={{ fontSize: '0.8rem', color: '#71717a' }}>S/N: {os.equipamento.serie}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ color: '#4ade80', fontWeight: 600 }}>
                          {os.valorPagamento || os.custos || '-'}
                        </div>
                        {os.formaPagamento && (
                          <div style={{ fontSize: '0.8rem', color: '#a1a1aa' }}>{os.formaPagamento}</div>
                        )}
                      </td>
                      <td>
                        <div className="tb-acoes">
                          <button
                            type="button"
                            className="btn-tb btn-tb-pdf"
                            onClick={() => handleVisualizar(os)}
                            title="Visualizar ou Imprimir PDF"
                          >
                            <span>📄</span> PDF
                          </button>
                          <button
                            type="button"
                            className="btn-tb btn-tb-delete"
                            onClick={() => abrirModalExcluir(os)}
                            title="Excluir Ordem de Serviço"
                          >
                            <span>🗑️</span> Excluir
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

      {/* ===== ModalSecao para coletar motivo ===== */}
      {modalAberto && (
        <ModalSecao
          titulo={`Excluir ${osParaExcluir?.numeroOS || 'OS'}`}
          campos={[
            {
              nome: 'motivo',
              label: 'Motivo da exclusão (obrigatório)',
              type: 'textarea',
            },
          ]}
          dados={dadosModal}
          onChange={(campo, valor) =>
            setDadosModal((prev) => ({ ...prev, [campo]: valor }))
          }
          onClose={fecharModal}
          onSalvar={confirmarExcluir}
        />
      )}

      {/* ===== ModalFiltroOS para busca avançada ===== */}
      {modalFiltroAberto && (
        <ModalFiltroOS
          isOpen={true}
          onClose={() => setModalFiltroAberto(false)}
          ordens={ordens}
          filtrosIniciais={filtrosAvancados}
          onAplicarFiltro={(novosFiltros) => {
            setFiltrosAvancados(novosFiltros);
            setBusca('');
            setModalFiltroAberto(false);
          }}
        />
      )}
    </div>
  );
};

export default OrdemServicoList;