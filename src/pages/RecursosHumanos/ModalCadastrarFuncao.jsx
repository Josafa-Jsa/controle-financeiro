// src/pages/RecursosHumanos/ModalCadastrarFuncao.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import ModalSelecionarCBO from './ModalSelecionarCBO.jsx';
import { detectarCboSugerido, getTodosCbos } from '../../data/cboData.js';
import '../../components/Visual Geral do Sistema/modal.css';

const ESCOLARIDADE_MINIMA = [
  'Ensino Fundamental Incompleto',
  'Ensino Fundamental Completo',
  'Ensino Médio Incompleto',
  'Ensino Médio Completo',
  'Ensino Técnico / Profissionalizante',
  'Ensino Superior Incompleto',
  'Ensino Superior Completo',
];

export default function ModalCadastrarFuncao({
  isOpen,
  onClose,
  onSalvar,
  funcaoEdicao = null,
  setores = [],
}) {
  const [formData, setFormData] = useState({
    nome: '',
    cbo: '',
    setor: '',
    escolaridade: 'Ensino Médio Completo',
    status: 'Ativo',
    descricao: '',
  });

  const [cboEditadoManualmente, setCboEditadoManualmente] = useState(false);
  const [modalCboAberto, setModalCboAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (funcaoEdicao) {
      setFormData({
        nome: funcaoEdicao.nome || '',
        cbo: funcaoEdicao.cbo || '',
        setor: funcaoEdicao.setor || (setores[0]?.nome || ''),
        escolaridade: funcaoEdicao.escolaridade || 'Ensino Médio Completo',
        status: funcaoEdicao.status || 'Ativo',
        descricao: funcaoEdicao.descricao || '',
      });
      setCboEditadoManualmente(!!funcaoEdicao.cbo);
    } else {
      const setorInicial = setores[0]?.nome || 'Frente de Caixa';
      setFormData({
        nome: '',
        cbo: '',
        setor: setorInicial,
        escolaridade: 'Ensino Médio Completo',
        status: 'Ativo',
        descricao: '',
      });
      setCboEditadoManualmente(false);
    }
  }, [funcaoEdicao, isOpen, setores]);

  // Informações detalhadas do CBO atual (se encontrado no catálogo)
  const cboDetalhe = useMemo(() => {
    if (!formData.cbo) return null;
    const todos = getTodosCbos();
    const codigoLimpo = formData.cbo.trim().toLowerCase();
    return todos.find((c) => c.codigo.toLowerCase() === codigoLimpo || codigoLimpo.startsWith(c.codigo.toLowerCase())) || null;
  }, [formData.cbo]);

  if (!isOpen) return null;

  // Atualização inteligente do nome da função e preenchimento de CBO
  const handleNomeChange = (e) => {
    const novoNome = e.target.value;
    setFormData((prev) => {
      const atualizado = { ...prev, nome: novoNome };
      // Se o usuário ainda não fixou uma CBO manualmente ou se o campo CBO estiver vazio
      if (!cboEditadoManualmente || !prev.cbo) {
        const sugerido = detectarCboSugerido(novoNome, prev.setor);
        if (sugerido) {
          atualizado.cbo = sugerido.codigo;
        }
      }
      return atualizado;
    });
  };

  // Atualização inteligente do setor vinculado e preenchimento de CBO
  const handleSetorChange = (e) => {
    const novoSetor = e.target.value;
    setFormData((prev) => {
      const atualizado = { ...prev, setor: novoSetor };
      if (!cboEditadoManualmente || !prev.cbo) {
        const sugerido = detectarCboSugerido(prev.nome, novoSetor);
        if (sugerido) {
          atualizado.cbo = sugerido.codigo;
        }
      }
      return atualizado;
    });
  };

  // Alteração manual do código CBO
  const handleCboChange = (e) => {
    setCboEditadoManualmente(true);
    setFormData((prev) => ({ ...prev, cbo: e.target.value }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Seleção de CBO a partir do modal de catálogo
  const handleSelectCbo = (cboSelecionado) => {
    setFormData((prev) => ({
      ...prev,
      cbo: cboSelecionado.codigo,
      // Se o título da função estiver vazio, sugere o título oficial da CBO
      nome: prev.nome.trim() ? prev.nome : cboSelecionado.titulo,
      // Se a descrição estiver vazia, preenche com a descrição da CBO
      descricao: prev.descricao.trim() ? prev.descricao : (cboSelecionado.descricao || ''),
    }));
    setCboEditadoManualmente(true);
    toast.info(`CBO ${cboSelecionado.codigo} - "${cboSelecionado.titulo}" vinculada à função!`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.warn('Por favor, informe o título da função.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        ...(funcaoEdicao ? { id: funcaoEdicao.id } : {}),
        ...formData,
      });
      toast.success(funcaoEdicao ? 'Função atualizada com sucesso!' : 'Função cadastrada com sucesso!');
      onClose();
    } catch (err) {
      toast.error('Erro ao salvar função: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <ModalPortal>
        <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
          <div
            className="modal-box modal-md rh-modal-fit"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '660px',
              width: '94vw',
              background: '#0f172a',
              border: '1px solid #1e293b',
              boxShadow: '0 10px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(139, 92, 246, 0.25)',
              borderRadius: '14px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* CABEÇALHO */}
            <div
              style={{
                background: 'linear-gradient(135deg, #2e1065 0%, #0f172a 100%)',
                padding: '16px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid #7c3aed',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(139, 92, 246, 0.2)',
                    border: '1px solid #7c3aed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                  }}
                >
                  📋
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                    {funcaoEdicao ? 'Editar Função' : 'Cadastrar Nova Função'}
                  </h2>
                  <span style={{ color: '#ddd6fe', fontSize: '12px' }}>
                    Atribuições & CBO • Big Master Supermercados
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'rgba(0, 0, 0, 0.25)',
                  border: 'none',
                  color: '#ffffff',
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '16px',
                  fontWeight: 'bold',
                }}
              >
                ✕
              </button>
            </div>

            {/* FORMULÁRIO */}
            <form onSubmit={handleSubmit} style={{ padding: '20px 24px' }}>
              {/* LINHA 1: TÍTULO DA FUNÇÃO & CBO */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '16px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                    Título da Função *
                  </label>
                  <input
                    type="text"
                    name="nome"
                    value={formData.nome}
                    onChange={handleNomeChange}
                    placeholder="Ex: Operador(a) de Caixa, Padeiro, Repositor..."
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
                  <span style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px', display: 'block' }}>
                    💡 A CBO será preenchida automaticamente ao digitar
                  </span>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                    <label style={{ fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, margin: 0 }}>
                      Código CBO
                    </label>
                    <button
                      type="button"
                      onClick={() => setModalCboAberto(true)}
                      style={{
                        background: 'linear-gradient(135deg, #7c3aed 0%, #6366f1 100%)',
                        border: '1px solid #a855f7',
                        color: '#ffffff',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        boxShadow: '0 2px 6px rgba(124, 58, 237, 0.35)',
                      }}
                      title="Abrir catálogo completo de CBO ou cadastrar uma nova"
                    >
                      <span>🏷️</span> Cadastrar CBO
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      name="cbo"
                      value={formData.cbo}
                      onChange={handleCboChange}
                      placeholder="Ex: 4211-25"
                      style={{
                        flex: 1,
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#f8fafc',
                        fontSize: '13px',
                        fontFamily: 'monospace',
                        fontWeight: 'bold',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setModalCboAberto(true)}
                      style={{
                        background: '#334155',
                        border: '1px solid #475569',
                        color: '#cbd5e1',
                        padding: '0 10px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'nowrap',
                      }}
                      title="Ver todas as CBOs disponíveis"
                    >
                      <span>🔍</span> Ver CBOs
                    </button>
                  </div>

                  {/* FEEDBACK INTELIGENTE DO CBO */}
                  {cboDetalhe ? (
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#a78bfa',
                        marginTop: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={`${cboDetalhe.titulo} (${cboDetalhe.categoria || 'Geral'})`}
                    >
                      <span style={{ color: '#10b981' }}>✓</span>
                      <span>{cboDetalhe.titulo}</span>
                    </div>
                  ) : formData.nome && !formData.cbo ? (
                    <div style={{ fontSize: '11px', color: '#f59e0b', marginTop: '4px' }}>
                      ⚠️ CBO não detectada. Clique em <strong>Cadastrar CBO</strong> para escolher.
                    </div>
                  ) : null}
                </div>
              </div>

              {/* LINHA 2: SETOR VINCULADO & STATUS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                    Setor Vinculado (Ramo de Trabalho)
                  </label>
                  <select
                    name="setor"
                    value={formData.setor}
                    onChange={handleSetorChange}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  >
                    {setores.map((s) => (
                      <option key={s.id || s.nome} value={s.nome}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                    Status
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              </div>

              {/* LINHA 3: ESCOLARIDADE MÍNIMA */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Escolaridade Mínima Sugerida
                </label>
                <select
                  name="escolaridade"
                  value={formData.escolaridade}
                  onChange={handleChange}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                >
                  {ESCOLARIDADE_MINIMA.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
              </div>

              {/* LINHA 4: DESCRIÇÃO DAS ATRIBUIÇÕES */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '5px', fontWeight: 600 }}>
                  Descrição das Atribuições & Atividades
                </label>
                <textarea
                  name="descricao"
                  value={formData.descricao}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Descreva as tarefas e responsabilidades rotineiras desta função..."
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

              {/* RODAPÉ */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  marginTop: '18px',
                  paddingTop: '16px',
                  borderTop: '1px solid #1e293b',
                }}
              >
                <button
                  type="button"
                  onClick={onClose}
                  disabled={salvando}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #475569',
                    color: '#cbd5e1',
                    padding: '9px 18px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  style={{
                    background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                    border: '1px solid #7c3aed',
                    color: '#ffffff',
                    padding: '9px 22px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 14px rgba(139, 92, 246, 0.4)',
                  }}
                >
                  <span>💾</span>
                  {salvando ? 'Salvando...' : funcaoEdicao ? 'Atualizar Função' : 'Cadastrar Função'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </ModalPortal>

      {/* SUBMODAL COM TODAS AS CBOS DISPONÍVEIS E CADASTRO */}
      <ModalSelecionarCBO
        isOpen={modalCboAberto}
        onClose={() => setModalCboAberto(false)}
        onSelectCbo={handleSelectCbo}
        cboAtual={formData.cbo}
        funcaoNome={formData.nome}
      />
    </>
  );
}
