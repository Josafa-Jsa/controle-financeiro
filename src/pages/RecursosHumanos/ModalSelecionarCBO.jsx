// src/pages/RecursosHumanos/ModalSelecionarCBO.jsx
import React, { useState, useMemo } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import { getTodosCbos, salvarCustomCbo, normalizarTexto } from '../../data/cboData.js';
import { toast } from 'react-toastify';

export default function ModalSelecionarCBO({
  isOpen,
  onClose,
  onSelectCbo,
  cboAtual = '',
  funcaoNome = '',
}) {
  const [busca, setBusca] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState('Todas');
  const [abaAtiva, setAbaAtiva] = useState('catalogo'); // 'catalogo' | 'novo'

  // Formulário para cadastrar nova CBO personalizada
  const [novoCodigo, setNovoCodigo] = useState('');
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novaCategoria, setNovaCategoria] = useState('Geral');
  const [novaDescricao, setNovaDescricao] = useState('');

  // Lista atualizada de CBOs
  const [cbos, setCbos] = useState(() => getTodosCbos());

  // Categorias únicas
  const categorias = useMemo(() => {
    const set = new Set(cbos.map((c) => c.categoria).filter(Boolean));
    return ['Todas', ...Array.from(set)];
  }, [cbos]);

  // Filtro de CBOs
  const cbosFiltradas = useMemo(() => {
    const q = normalizarTexto(busca);
    return cbos.filter((c) => {
      // Filtro por categoria
      if (categoriaAtiva !== 'Todas' && c.categoria !== categoriaAtiva) {
        return false;
      }
      if (!q) return true;

      const codMatch = normalizarTexto(c.codigo).includes(q);
      const titMatch = normalizarTexto(c.titulo).includes(q);
      const catMatch = normalizarTexto(c.categoria || '').includes(q);
      const sinMatch = c.sinonimos?.some((s) => normalizarTexto(s).includes(q));

      return codMatch || titMatch || catMatch || sinMatch;
    });
  }, [cbos, busca, categoriaAtiva]);

  if (!isOpen) return null;

  const handleSalvarNovaCbo = (e) => {
    e.preventDefault();
    if (!novoCodigo.trim() || !novoTitulo.trim()) {
      toast.warn('Preencha ao menos o Código CBO e o Título da Ocupação.');
      return;
    }

    const novaCboObj = {
      codigo: novoCodigo.trim(),
      titulo: novoTitulo.trim(),
      categoria: novaCategoria.trim() || 'Personalizada',
      descricao: novaDescricao.trim() || 'CBO cadastrada manualmente pelo usuário.',
      sinonimos: [novoTitulo.trim()],
      custom: true,
    };

    const atualizada = salvarCustomCbo(novaCboObj);
    setCbos(atualizada);
    toast.success(`CBO ${novaCboObj.codigo} cadastrada e selecionada com sucesso!`);
    onSelectCbo(novaCboObj);
    onClose();
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        style={{ zIndex: 1000005 }}
      >
        <div
          className="modal-box"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '780px',
            width: '95vw',
            maxHeight: '90vh',
            background: '#0f172a',
            border: '1px solid #334155',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.8), 0 0 25px rgba(139, 92, 246, 0.3)',
            borderRadius: '16px',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* HEADER */}
          <div
            style={{
              background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
              padding: '16px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #4338ca',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'rgba(99, 102, 241, 0.15)',
                  border: '1px solid #6366f1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                }}
              >
                🏷️
              </div>
              <div>
                <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                  Catálogo de CBO (Classificação Brasileira de Ocupações)
                </h2>
                <span style={{ color: '#c7d2fe', fontSize: '12px' }}>
                  {funcaoNome ? `Associando à função: "${funcaoNome}"` : 'Pesquise, selecione ou cadastre uma nova CBO'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ✕
            </button>
          </div>

          {/* ABAS DO MODAL */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              padding: '10px 22px 0 22px',
              background: '#0b1120',
              borderBottom: '1px solid #1e293b',
            }}
          >
            <button
              type="button"
              onClick={() => setAbaAtiva('catalogo')}
              style={{
                padding: '8px 16px',
                background: abaAtiva === 'catalogo' ? '#1e293b' : 'transparent',
                border: 'none',
                borderBottom: abaAtiva === 'catalogo' ? '2px solid #818cf8' : '2px solid transparent',
                color: abaAtiva === 'catalogo' ? '#ffffff' : '#94a3b8',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span>📋</span> Lista de CBOs Disponíveis ({cbosFiltradas.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('novo')}
              style={{
                padding: '8px 16px',
                background: abaAtiva === 'novo' ? '#1e293b' : 'transparent',
                border: 'none',
                borderBottom: abaAtiva === 'novo' ? '2px solid #a855f7' : '2px solid transparent',
                color: abaAtiva === 'novo' ? '#ffffff' : '#94a3b8',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span>➕</span> Cadastrar Nova CBO
            </button>
          </div>

          {/* CONTEÚDO */}
          {abaAtiva === 'catalogo' ? (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              {/* BARRA DE PESQUISA E CATEGORIAS */}
              <div style={{ padding: '14px 22px', background: '#0b1120', borderBottom: '1px solid #1e293b' }}>
                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <span
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#64748b',
                        fontSize: '14px',
                      }}
                    >
                      🔍
                    </span>
                    <input
                      type="text"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Pesquisar por Código CBO (ex: 4211), Título (Caixa, Repositor) ou palavras-chave..."
                      autoFocus
                      style={{
                        width: '100%',
                        padding: '10px 14px 10px 36px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '13px',
                        outline: 'none',
                      }}
                    />
                  </div>
                  {busca && (
                    <button
                      type="button"
                      onClick={() => setBusca('')}
                      style={{
                        background: '#334155',
                        border: 'none',
                        color: '#cbd5e1',
                        padding: '0 14px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {/* FILTROS POR CATEGORIA (CHIPS) */}
                <div
                  style={{
                    display: 'flex',
                    gap: '6px',
                    overflowX: 'auto',
                    paddingBottom: '4px',
                  }}
                >
                  {categorias.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoriaAtiva(cat)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '11px',
                        fontWeight: 600,
                        border: categoriaAtiva === cat ? '1px solid #6366f1' : '1px solid #334155',
                        background: categoriaAtiva === cat ? 'rgba(99, 102, 241, 0.25)' : '#1e293b',
                        color: categoriaAtiva === cat ? '#e0e7ff' : '#94a3b8',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* LISTA ROLÁVEL */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '14px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  maxHeight: '440px',
                }}
              >
                {cbosFiltradas.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '40px 20px',
                      color: '#94a3b8',
                      background: 'rgba(30, 41, 59, 0.5)',
                      borderRadius: '12px',
                      border: '1px dashed #334155',
                    }}
                  >
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>🔍</div>
                    <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: '15px' }}>
                      Nenhuma CBO encontrada para "{busca}"
                    </div>
                    <p style={{ fontSize: '13px', margin: '8px 0 16px', color: '#cbd5e1' }}>
                      Não encontrou a ocupação desejada? Cadastre uma nova CBO personalizada agora mesmo.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAbaAtiva('novo');
                        if (/^\d/.test(busca)) setNovoCodigo(busca);
                        else setNovoTitulo(busca);
                      }}
                      style={{
                        padding: '8px 18px',
                        background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      ➕ Cadastrar Esta CBO Agora
                    </button>
                  </div>
                ) : (
                  cbosFiltradas.map((cbo) => {
                    const isSelected = cboAtual && (cboAtual === cbo.codigo || cboAtual.startsWith(cbo.codigo));
                    return (
                      <div
                        key={cbo.codigo + '-' + cbo.titulo}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                          background: isSelected ? 'rgba(99, 102, 241, 0.15)' : '#1e293b',
                          border: isSelected ? '1px solid #6366f1' : '1px solid #334155',
                          borderRadius: '10px',
                          transition: 'all 0.15s ease',
                          gap: '12px',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '3px' }}>
                            <span
                              style={{
                                padding: '3px 8px',
                                background: '#312e81',
                                border: '1px solid #4338ca',
                                color: '#a5b4fc',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 800,
                                fontFamily: 'monospace',
                                letterSpacing: '0.5px',
                              }}
                            >
                              CBO {cbo.codigo}
                            </span>
                            <span
                              style={{
                                color: '#f8fafc',
                                fontWeight: 700,
                                fontSize: '13.5px',
                              }}
                            >
                              {cbo.titulo}
                            </span>
                            {cbo.categoria && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  background: '#0f172a',
                                  color: '#94a3b8',
                                  border: '1px solid #334155',
                                }}
                              >
                                {cbo.categoria}
                              </span>
                            )}
                            {cbo.custom && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  background: '#3730a3',
                                  color: '#c7d2fe',
                                  fontWeight: 700,
                                }}
                              >
                                Personalizado
                              </span>
                            )}
                          </div>
                          {cbo.descricao && (
                            <div
                              style={{
                                fontSize: '12px',
                                color: '#94a3b8',
                                lineHeight: '1.3',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {cbo.descricao}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onSelectCbo(cbo);
                            onClose();
                          }}
                          style={{
                            padding: '7px 14px',
                            background: isSelected
                              ? '#10b981'
                              : 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                            border: 'none',
                            color: '#ffffff',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            whiteSpace: 'nowrap',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                          }}
                        >
                          {isSelected ? '✓ Selecionado' : 'Selecionar'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* ABA CADASTRAR NOVA CBO */
            <form onSubmit={handleSalvarNovaCbo} style={{ padding: '22px' }}>
              <div
                style={{
                  background: 'rgba(99, 102, 241, 0.1)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  color: '#c7d2fe',
                  fontSize: '12.5px',
                }}
              >
                💡 Se a ocupação desejada não estiver na lista padrão, informe o código CBO oficial do Ministério do Trabalho e o título para salvá-la em seu catálogo.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Código CBO *
                  </label>
                  <input
                    type="text"
                    value={novoCodigo}
                    onChange={(e) => setNovoCodigo(e.target.value)}
                    placeholder="Ex: 5143-25"
                    required
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                      fontFamily: 'monospace',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                    Título Oficial da Ocupação *
                  </label>
                  <input
                    type="text"
                    value={novoTitulo}
                    onChange={(e) => setNovoTitulo(e.target.value)}
                    placeholder="Ex: Conferente de Mercadorias..."
                    required
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Setor / Categoria
                </label>
                <input
                  type="text"
                  value={novaCategoria}
                  onChange={(e) => setNovaCategoria(e.target.value)}
                  placeholder="Ex: Frente de Caixa, Logística, Padaria..."
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                  Descrição / Atribuições da CBO
                </label>
                <textarea
                  value={novaDescricao}
                  onChange={(e) => setNovaDescricao(e.target.value)}
                  rows="3"
                  placeholder="Breve resumo das atividades previstas para esta CBO..."
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                    resize: 'vertical',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('catalogo')}
                  style={{
                    padding: '9px 16px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#cbd5e1',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Voltar à Lista
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '9px 20px',
                    background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
                    border: 'none',
                    color: '#ffffff',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(124, 58, 237, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>💾</span> Salvar e Selecionar
                </button>
              </div>
            </form>
          )}

          {/* RODAPÉ DO MODAL */}
          <div
            style={{
              padding: '12px 22px',
              background: '#0b1120',
              borderTop: '1px solid #1e293b',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Base oficial CBO • Ministério do Trabalho e Emprego
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '7px 16px',
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#cbd5e1',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
