// src/pages/FluxoCaixa/ModalPrestacaoContas.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  FaBolt,
  FaPlus,
  FaTrash,
  FaPrint,
  FaTimes,
  FaSearch,
  FaCheckSquare,
  FaSquare,
  FaCheck,
} from 'react-icons/fa';
import { formatFrontendCurrency, parseToBackendFloat } from '../../utils/numberUtils';
import { gerarPrestacaoContasBlob } from '../../utils/gerarPrestacaoContasPDF';
import ModalVisualizadorDocumento from '../../components/Visual Geral do Sistema/ModalVisualizadorDocumento';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { getUser } from '../../auth/auth';
import '../../components/Visual Geral do Sistema/modal.css';

// Extrai o nome do usuário/responsável associado à conta ou nota
function extrairUsuarioConta(c) {
  if (!c) return 'Sistema';

  if (c.usuarioNome && typeof c.usuarioNome === 'string' && c.usuarioNome.trim()) {
    return c.usuarioNome.trim();
  }
  if (c.usuarioCriacao && typeof c.usuarioCriacao === 'string' && c.usuarioCriacao.trim()) {
    return c.usuarioCriacao.trim();
  }
  if (c.criadoPor && typeof c.criadoPor === 'string' && c.criadoPor.trim()) {
    return c.criadoPor.trim();
  }
  if (c.userName && typeof c.userName === 'string' && c.userName.trim()) {
    return c.userName.trim();
  }
  if (c.user_name && typeof c.user_name === 'string' && c.user_name.trim()) {
    return c.user_name.trim();
  }
  if (c.responsavel && typeof c.responsavel === 'string' && c.responsavel.trim()) {
    return c.responsavel.trim();
  }
  if (c.operador && typeof c.operador === 'string' && c.operador.trim()) {
    return c.operador.trim();
  }
  if (c.colaborador && typeof c.colaborador === 'string' && c.colaborador.trim()) {
    return c.colaborador.trim();
  }

  if (c.usuario && typeof c.usuario === 'object') {
    const nomeU = c.usuario.name || c.usuario.nome || c.usuario.username;
    if (nomeU && typeof nomeU === 'string' && nomeU.trim()) return nomeU.trim();
  }
  if (c.user && typeof c.user === 'object') {
    const nomeU = c.user.name || c.user.nome || c.user.username;
    if (nomeU && typeof nomeU === 'string' && nomeU.trim()) return nomeU.trim();
  }

  // Extrai nome a partir de descrições como "NF 3098 - Josafá Santos"
  if (c.descricao && typeof c.descricao === 'string') {
    const match = c.descricao.match(/(?:NF\s*\d+\s*-\s*)([A-Za-zÀ-ÿ\s]+)/i);
    if (match && match[1]) {
      const possivel = match[1].trim();
      if (!possivel.toLowerCase().includes('auto posto') && !possivel.toLowerCase().includes('posto')) {
        return possivel;
      }
    }
  }

  // Se c.usuario for string não-email
  if (typeof c.usuario === 'string' && c.usuario.trim() && !c.usuario.includes('@')) {
    return c.usuario.trim();
  }

  // Se c.cliente for nome de pessoa física (não posto)
  if (c.cliente && typeof c.cliente === 'string' && c.cliente.trim() && !c.cliente.toLowerCase().includes('posto')) {
    return c.cliente.trim();
  }

  // Tenta resolver por e-mail no usuário atual ou cadastros locais
  const email = (c.userEmail || c.user_email || (typeof c.usuario === 'string' && c.usuario.includes('@') ? c.usuario : '')).trim().toLowerCase();
  if (email) {
    try {
      const uLogado = getUser();
      if (uLogado && (uLogado.email || '').toLowerCase() === email) {
        const n = uLogado.name || uLogado.nome;
        if (n) return n;
      }
      const rawUsers = localStorage.getItem('users') || localStorage.getItem('auth_users');
      if (rawUsers) {
        const parsed = JSON.parse(rawUsers);
        if (Array.isArray(parsed)) {
          const matchU = parsed.find((u) => u && (u.email || '').toLowerCase() === email);
          if (matchU && (matchU.name || matchU.nome)) {
            return matchU.name || matchU.nome;
          }
        }
      }
    } catch {}

    const semDominio = email.split('@')[0];
    return semDominio.charAt(0).toUpperCase() + semDominio.slice(1);
  }

  try {
    const uLogado = getUser();
    const nomePadrao = uLogado?.name || uLogado?.nome || uLogado?.username;
    if (nomePadrao) return nomePadrao;
  } catch {}

  return 'Usuário';
}

export default function ModalPrestacaoContas({
  isOpen = false,
  onClose = () => {},
  contas = [],
  contasExibicao = [],
  filtroMes = '',
}) {
  const hojeISO = new Date().toISOString().split('T')[0];

  // Lista da Prestação de Contas (apenas Data e Valor)
  const [itens, setItens] = useState([]);
  const [novoData, setNovoData] = useState(hojeISO);
  const [novoValor, setNovoValor] = useState('');

  // Modal Secundário: Seleção de Contas do Fluxo
  const [modalSelecaoAberto, setModalSelecaoAberto] = useState(false);
  const [buscaConta, setBuscaConta] = useState('');
  const [filtroTipoModal, setFiltroTipoModal] = useState('Todos'); // 'Todos' | 'Receber' | 'Pagar'
  const [chavesSelecionadas, setChavesSelecionadas] = useState([]);

  // Modal de Impressão do PDF
  const [modalVisualizadorAberto, setModalVisualizadorAberto] = useState(false);
  const [pdfBlob, setPdfBlob] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setItens([]);
      setNovoData(new Date().toISOString().split('T')[0]);
      setNovoValor('');
      setModalSelecaoAberto(false);
      setBuscaConta('');
      setFiltroTipoModal('Todos');
      setChavesSelecionadas([]);
      setModalVisualizadorAberto(false);
      setPdfBlob(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        if (modalVisualizadorAberto) {
          setModalVisualizadorAberto(false);
        } else if (modalSelecaoAberto) {
          setModalSelecaoAberto(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, modalSelecaoAberto, modalVisualizadorAberto, onClose]);

  // Lista completa de contas disponíveis para seleção (A Receber e A Pagar, deduplicada)
  const contasDisponiveis = useMemo(() => {
    const list = Array.isArray(contas) ? contas : [];
    const vistos = new Set();
    const resultado = [];

    for (const c of list) {
      if (!c) continue;
      const key = c.id != null ? `id_${c.id}` : (c.codigo ? `cod_${c.codigo}` : `${c.tipo}_${c.descricao}_${c.vencimento || c.data}_${c.valor}`);
      if (vistos.has(key)) continue;
      vistos.add(key);

      let dataFormatada = hojeISO;
      if (c.vencimento) {
        dataFormatada = String(c.vencimento).split('T')[0];
      } else if (c.data) {
        dataFormatada = String(c.data).split('T')[0];
      }

      resultado.push({
        idOriginal: c.id || c.codigo || Math.random(),
        key,
        data: dataFormatada,
        usuario: extrairUsuarioConta(c),
        nome: c.descricao || c.nome || c.cliente || c.fornecedor || `Conta #${c.codigo || c.id}`,
        tipo: c.tipo || 'Pagar',
        valor: Number(c.valor) || 0,
      });
    }

    return resultado;
  }, [contas, hojeISO]);

  // Contas filtradas para busca no modal de seleção
  const contasFiltradasNoModal = useMemo(() => {
    return contasDisponiveis.filter((c) => {
      const bateTipo = filtroTipoModal === 'Todos' || c.tipo === filtroTipoModal;
      const term = buscaConta.trim().toLowerCase();
      const bateBusca =
        !term ||
        c.nome.toLowerCase().includes(term) ||
        (c.usuario && c.usuario.toLowerCase().includes(term)) ||
        c.data.includes(term) ||
        String(c.valor).includes(term);

      return bateTipo && bateBusca;
    });
  }, [contasDisponiveis, filtroTipoModal, buscaConta]);

  // Cálculo do Total das contas inseridas na prestação
  const valorTotal = useMemo(() => {
    return itens.reduce((acc, it) => acc + (Number(it.valor) || 0), 0);
  }, [itens]);

  if (!isOpen) return null;

  // Abertura do Modal de Seleção
  const handleAbrirModalSelecao = () => {
    if (!contasDisponiveis || contasDisponiveis.length === 0) {
      toast.warn('Nenhuma conta encontrada no fluxo de caixa.');
      return;
    }
    // Inicializa marcados com as contas que já foram adicionadas
    const jaAdicionados = itens.map((it) => it.contaKey).filter(Boolean);
    setChavesSelecionadas(jaAdicionados);
    setBuscaConta('');
    setFiltroTipoModal('Todos');
    setModalSelecaoAberto(true);
  };

  // Toggle de seleção no modal
  const handleToggleSelecao = (key) => {
    setChavesSelecionadas((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelecionarTodasVisiveis = () => {
    const chavesVisiveis = contasFiltradasNoModal.map((c) => c.key);
    const todasMarcadas = chavesVisiveis.every((k) => chavesSelecionadas.includes(k));

    if (todasMarcadas) {
      setChavesSelecionadas((prev) => prev.filter((k) => !chavesVisiveis.includes(k)));
    } else {
      setChavesSelecionadas((prev) => Array.from(new Set([...prev, ...chavesVisiveis])));
    }
  };

  // Confirmação da Seleção: adiciona à lista de prestação de contas aparecendo apenas DATA e VALOR
  const handleConfirmarSelecao = () => {
    const contasMarcadas = contasDisponiveis.filter((c) => chavesSelecionadas.includes(c.key));

    if (contasMarcadas.length === 0) {
      toast.warn('Nenhuma conta foi selecionada.');
      return;
    }

    // Preserva itens manuais (sem contaKey) e atualiza os itens originados do fluxo
    const itensManuais = itens.filter((it) => !it.contaKey);
    const novosItensDoFluxo = contasMarcadas.map((c) => ({
      id: `fluxo_${c.key}`,
      contaKey: c.key,
      data: c.data,
      valor: c.valor,
    }));

    setItens([...itensManuais, ...novosItensDoFluxo]);
    setModalSelecaoAberto(false);
    toast.success(`${novosItensDoFluxo.length} conta(s) adicionada(s) à prestação de conta!`);
  };

  // Adicionar Linha Manualmente (Data + Valor)
  const handleAdicionarItemManual = (e) => {
    if (e) e.preventDefault();

    const v = parseToBackendFloat(novoValor);
    if (!v || v <= 0) {
      toast.warn('Informe um valor maior que zero.');
      return;
    }

    const novoItem = {
      id: `manual_${Date.now()}_${Math.random()}`,
      data: novoData || hojeISO,
      valor: v,
    };

    setItens((prev) => [...prev, novoItem]);
    setNovoValor('');
  };

  // Remover Linha
  const handleRemoverItem = (id) => {
    setItens((prev) => prev.filter((it) => it.id !== id));
  };

  // Limpar Linhas
  const handleLimpar = () => {
    if (itens.length === 0) return;
    setItens([]);
    toast.info('Relação limpa.');
  };

  // Imprimir de Forma Simplificada e Justa (DATA | VALOR | TOTAL)
  const handleImprimir = () => {
    if (itens.length === 0) {
      toast.warn('Adicione ao menos uma linha para imprimir a prestação de conta.');
      return;
    }

    try {
      const blob = gerarPrestacaoContasBlob({
        titulo: 'PRESTAÇÃO DE CONTA',
        itens,
      });
      setPdfBlob(blob);
      setModalVisualizadorAberto(true);
    } catch (err) {
      console.error('Erro ao gerar comprovante:', err);
      toast.error('Erro ao gerar impressão da prestação de conta.');
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 99990 }}>
        <div
          className="modal-box"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '520px',
            width: '94%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '10px',
            padding: '18px 20px',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155',
              paddingBottom: '10px',
              marginBottom: '12px',
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: '17px',
                color: '#f8fafc',
                fontWeight: 800,
                letterSpacing: '0.5px',
              }}
            >
              PRESTAÇÃO DE CONTA
            </h2>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '18px',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>

          {/* Botões de Ação */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '14px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn-fluxo-prestacao"
              onClick={handleAbrirModalSelecao}
              style={{
                padding: '8px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                flex: 1,
                justifyContent: 'center',
              }}
              title="Abrir lista de todas as contas a receber e a pagar do fluxo para selecionar"
            >
              <FaBolt /> Puxar Despesas do Fluxo
            </button>

            {itens.length > 0 && (
              <button
                type="button"
                onClick={handleLimpar}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#f87171',
                  borderRadius: '6px',
                  padding: '7px 12px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <FaTrash size={11} /> Limpar
              </button>
            )}
          </div>

          {/* Inserção Manual Rápida: Data + Valor */}
          <form
            onSubmit={handleAdicionarItemManual}
            style={{
              display: 'grid',
              gridTemplateColumns: '1.2fr 1.2fr auto',
              gap: '8px',
              marginBottom: '14px',
              alignItems: 'flex-end',
              background: '#1e293b',
              padding: '10px',
              borderRadius: '6px',
            }}
          >
            <div className="form-row" style={{ margin: 0 }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>Data:</label>
              <input
                type="date"
                value={novoData}
                onChange={(e) => setNovoData(e.target.value)}
                style={{ height: '34px', fontSize: '12.5px' }}
                required
              />
            </div>

            <div className="form-row" style={{ margin: 0 }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>Valor (R$):</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0,00"
                value={novoValor}
                onChange={(e) => setNovoValor(e.target.value)}
                style={{ height: '34px', fontSize: '12.5px', fontWeight: 700 }}
                required
              />
            </div>

            <button
              type="submit"
              className="btn-fluxo-action"
              style={{
                height: '34px',
                padding: '0 14px',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
            >
              <FaPlus /> Adicionar
            </button>
          </form>

          {/* Tabela Idêntica à Planilha Excel (DATA | VALOR | TOTAL) */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              border: '1.5px solid #000000',
              background: '#ffffff',
              borderRadius: '2px',
              marginBottom: '14px',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                color: '#000000',
                fontSize: '13px',
                fontFamily: 'system-ui, -apple-system, sans-serif',
              }}
            >
              <thead>
                <tr style={{ borderBottom: '1.5px solid #000000', background: '#f8fafc' }}>
                  <th
                    colSpan="3"
                    style={{
                      padding: '8px',
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '14px',
                      letterSpacing: '0.5px',
                      borderBottom: '1.5px solid #000000',
                    }}
                  >
                    PRESTAÇÃO DE CONTA
                  </th>
                </tr>
                <tr style={{ borderBottom: '1.5px solid #000000', background: '#f1f5f9' }}>
                  <th
                    style={{
                      padding: '6px 10px',
                      textAlign: 'center',
                      fontWeight: 700,
                      borderRight: '1px solid #000000',
                      width: '45%',
                    }}
                  >
                    DATA
                  </th>
                  <th
                    style={{
                      padding: '6px 10px',
                      textAlign: 'center',
                      fontWeight: 700,
                      borderRight: '1px solid #000000',
                      width: '45%',
                    }}
                  >
                    VALOR
                  </th>
                  <th
                    style={{
                      padding: '6px 4px',
                      textAlign: 'center',
                      fontWeight: 700,
                      width: '10%',
                      fontSize: '11px',
                      color: '#64748b',
                    }}
                  >
                    ✕
                  </th>
                </tr>
              </thead>
              <tbody>
                {itens.length === 0 ? (
                  <tr>
                    <td
                      colSpan="3"
                      style={{
                        padding: '24px 10px',
                        textAlign: 'center',
                        color: '#64748b',
                        fontStyle: 'italic',
                        fontSize: '12px',
                      }}
                    >
                      Nenhum valor inserido. Clique em "Puxar Despesas do Fluxo" para selecionar contas.
                    </td>
                  </tr>
                ) : (
                  itens.map((it) => {
                    let dataFormatada = it.data || '-';
                    if (dataFormatada.includes('-')) {
                      const p = dataFormatada.split('-');
                      if (p.length === 3) dataFormatada = `${p[2]}/${p[1]}/${p[0]}`;
                    }

                    return (
                      <tr
                        key={it.id}
                        style={{
                          borderBottom: '1px solid #cbd5e1',
                        }}
                      >
                        <td
                          style={{
                            padding: '6px 10px',
                            textAlign: 'center',
                            borderRight: '1px solid #000000',
                            fontWeight: 500,
                          }}
                        >
                          {dataFormatada}
                        </td>
                        <td
                          style={{
                            padding: '6px 10px',
                            textAlign: 'center',
                            borderRight: '1px solid #000000',
                            fontWeight: 600,
                          }}
                        >
                          {formatFrontendCurrency(it.valor)}
                        </td>
                        <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleRemoverItem(it.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#ef4444',
                              cursor: 'pointer',
                              padding: '2px',
                            }}
                            title="Remover linha"
                          >
                            <FaTrash size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr
                  style={{
                    borderTop: '1.5px solid #000000',
                    background: '#fef08a', // Amarelo suave idêntico ao Excel
                    color: '#000000',
                    fontWeight: 800,
                    fontSize: '13.5px',
                  }}
                >
                  <td
                    style={{
                      padding: '8px 10px',
                      textAlign: 'center',
                      borderRight: '1px solid #000000',
                      letterSpacing: '0.5px',
                    }}
                  >
                    TOTAL
                  </td>
                  <td
                    style={{
                      padding: '8px 10px',
                      textAlign: 'center',
                      borderRight: '1px solid #000000',
                    }}
                  >
                    {formatFrontendCurrency(valorTotal)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Rodapé: Fechar e Imprimir */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid #334155',
              paddingTop: '10px',
            }}
          >
            <button
              type="button"
              className="modal-btn modal-btn-close"
              onClick={onClose}
              style={{ padding: '7px 16px', fontSize: '13px' }}
            >
              Fechar
            </button>

            <button
              type="button"
              className="btn-fluxo-prestacao"
              onClick={handleImprimir}
              disabled={itens.length === 0}
              style={{
                padding: '9px 20px',
                fontSize: '13px',
                opacity: itens.length === 0 ? 0.5 : 1,
                cursor: itens.length === 0 ? 'not-allowed' : 'pointer',
              }}
              title="Imprimir prestação de conta simples e justa"
            >
              <FaPrint /> Imprimir
            </button>
          </div>
        </div>
      </div>

      {/* MODAL SECUNDÁRIO: SELEÇÃO DE CONTAS DO FLUXO (A RECEBER E A PAGAR) */}
      {modalSelecaoAberto && (
        <div
          className="modal-overlay"
          onClick={() => setModalSelecaoAberto(false)}
          role="dialog"
          aria-modal="true"
          style={{ zIndex: 100000 }}
        >
          <div
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '880px',
              width: '95%',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              background: '#0f172a',
              border: '1px solid #38bdf8',
              borderRadius: '10px',
              padding: '16px 20px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.7)',
            }}
          >
            {/* Cabeçalho do Modal de Seleção */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #1e293b',
                paddingBottom: '10px',
                marginBottom: '12px',
              }}
            >
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '16px',
                    color: '#f8fafc',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <FaBolt style={{ color: '#38bdf8' }} /> Selecionar Contas do Fluxo
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Escolha as contas a receber e a pagar. Na prestação de conta aparecerão apenas a data e o valor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalSelecaoAberto(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '18px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            {/* Barra de Filtros e Busca */}
            <div
              style={{
                display: 'flex',
                gap: '10px',
                marginBottom: '12px',
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
                <FaSearch
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#64748b',
                    fontSize: '12px',
                  }}
                />
                <input
                  type="text"
                  placeholder="Pesquisar por usuário, nome, valor ou data..."
                  value={buscaConta}
                  onChange={(e) => setBuscaConta(e.target.value)}
                  style={{
                    width: '100%',
                    paddingLeft: '30px',
                    height: '34px',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <select
                value={filtroTipoModal}
                onChange={(e) => setFiltroTipoModal(e.target.value)}
                style={{ height: '34px', fontSize: '12.5px', minWidth: '140px' }}
              >
                <option value="Todos">Todos os Tipos</option>
                <option value="Receber">🟢 A Receber</option>
                <option value="Pagar">🔴 A Pagar</option>
              </select>

              <button
                type="button"
                onClick={handleSelecionarTodasVisiveis}
                style={{
                  background: '#1e293b',
                  color: '#38bdf8',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  padding: '7px 12px',
                  fontSize: '11.5px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {contasFiltradasNoModal.every((c) => chavesSelecionadas.includes(c.key)) &&
                contasFiltradasNoModal.length > 0
                  ? 'Desmarcar Todas'
                  : 'Selecionar Todas'}
              </button>
            </div>

            {/* Tabela de Contas com Datas, Nomes e Valores */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                border: '1px solid #1e293b',
                borderRadius: '6px',
                background: '#0b0f19',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ background: '#111827', color: '#94a3b8', borderBottom: '1px solid #1e293b' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'center', width: '38px' }}>
                      <input
                        type="checkbox"
                        checked={
                          contasFiltradasNoModal.length > 0 &&
                          contasFiltradasNoModal.every((c) => chavesSelecionadas.includes(c.key))
                        }
                        onChange={handleSelecionarTodasVisiveis}
                        style={{ cursor: 'pointer' }}
                      />
                    </th>
                    <th style={{ padding: '8px 10px', textAlign: 'center', width: '90px' }}>Data</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left', width: '145px' }}>Usuário da Nota</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Nome / Descrição</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center', width: '85px' }}>Tipo</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right', width: '110px' }}>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {contasFiltradasNoModal.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        style={{
                          textAlign: 'center',
                          padding: '30px 10px',
                          color: '#64748b',
                          fontStyle: 'italic',
                        }}
                      >
                        Nenhuma conta encontrada para o filtro atual.
                      </td>
                    </tr>
                  ) : (
                    contasFiltradasNoModal.map((c) => {
                      const selecionado = chavesSelecionadas.includes(c.key);
                      let dataBR = c.data;
                      if (dataBR && dataBR.includes('-')) {
                        const p = dataBR.split('-');
                        if (p.length === 3) dataBR = `${p[2]}/${p[1]}/${p[0]}`;
                      }

                      return (
                        <tr
                          key={c.key}
                          onClick={() => handleToggleSelecao(c.key)}
                          style={{
                            borderBottom: '1px solid #1e293b',
                            cursor: 'pointer',
                            background: selecionado ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                            transition: 'background 0.15s ease',
                          }}
                        >
                          <td
                            style={{ padding: '8px 10px', textAlign: 'center' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={selecionado}
                              onChange={() => handleToggleSelecao(c.key)}
                              style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                            {dataBR}
                          </td>
                          <td style={{ padding: '8px 10px', color: '#93c5fd', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            👤 {c.usuario}
                          </td>
                          <td style={{ padding: '8px 10px', color: '#f8fafc', fontWeight: 600 }}>
                            {c.nome}
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                            <span
                              style={{
                                fontSize: '11px',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontWeight: 600,
                                background:
                                  c.tipo === 'Receber'
                                    ? 'rgba(16, 185, 129, 0.15)'
                                    : 'rgba(239, 68, 68, 0.15)',
                                color: c.tipo === 'Receber' ? '#34d399' : '#f87171',
                              }}
                            >
                              {c.tipo === 'Receber' ? 'Receber' : 'Pagar'}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: '8px 10px',
                              textAlign: 'right',
                              fontWeight: 700,
                              color: c.tipo === 'Receber' ? '#34d399' : '#f87171',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {formatFrontendCurrency(c.valor)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Rodapé do Modal de Seleção */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid #1e293b',
                paddingTop: '12px',
                marginTop: '12px',
              }}
            >
              <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                Selecionadas:{' '}
                <strong style={{ color: '#38bdf8' }}>{chavesSelecionadas.length}</strong> conta(s)
              </span>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="modal-btn modal-btn-close"
                  onClick={() => setModalSelecaoAberto(false)}
                  style={{ padding: '7px 16px', fontSize: '12.5px' }}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  className="btn-fluxo-prestacao"
                  onClick={handleConfirmarSelecao}
                  disabled={chavesSelecionadas.length === 0}
                  style={{
                    padding: '8px 18px',
                    fontSize: '12.5px',
                    opacity: chavesSelecionadas.length === 0 ? 0.5 : 1,
                    cursor: chavesSelecionadas.length === 0 ? 'not-allowed' : 'pointer',
                  }}
                >
                  <FaCheck /> Adicionar à Prestação ({chavesSelecionadas.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visualizador de Impressão Direta */}
      <ModalVisualizadorDocumento
        isOpen={modalVisualizadorAberto}
        onClose={() => setModalVisualizadorAberto(false)}
        titulo="PRESTAÇÃO DE CONTA"
        subtitulo={`Total: ${formatFrontendCurrency(valorTotal)} (${itens.length} lançamentos)`}
        blob={pdfBlob}
        nomeArquivo={`Prestacao_De_Conta_${Date.now()}.pdf`}
      />
    </ModalPortal>
  );
}
