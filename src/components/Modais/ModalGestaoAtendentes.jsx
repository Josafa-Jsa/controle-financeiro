// src/components/Modais/ModalGestaoAtendentes.jsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
  listarAtendentes,
  salvarAtendente,
  excluirAtendente,
} from '../../services/whatsappWebService';
import { formatarTelefoneExibicao } from '../../services/whatsappNotificationService';

export default function ModalGestaoAtendentes({ isOpen, onClose }) {
  const [atendentes, setAtendentes] = useState([]);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [atendenteId, setAtendenteId] = useState(null);

  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [departamento, setDepartamento] = useState('Recrutamento & Seleção');
  const [status, setStatus] = useState('Disponível');
  const [email, setEmail] = useState('');

  const carregar = () => {
    setAtendentes(listarAtendentes());
  };

  useEffect(() => {
    if (isOpen) {
      carregar();
      resetForm();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setModoEdicao(false);
    setAtendenteId(null);
    setNome('');
    setTelefone('');
    setDepartamento('Recrutamento & Seleção');
    setStatus('Disponível');
    setEmail('');
  };

  const handleEditar = (atd) => {
    setModoEdicao(true);
    setAtendenteId(atd.id);
    setNome(atd.nome || '');
    setTelefone(atd.telefone || '');
    setDepartamento(atd.departamento || 'Recrutamento & Seleção');
    setStatus(atd.status || 'Disponível');
    setEmail(atd.email || '');
  };

  const handleSalvar = (e) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.warn('Por favor, informe o nome do atendente.');
      return;
    }

    salvarAtendente({
      id: atendenteId,
      nome: nome.trim(),
      telefone: telefone.trim(),
      departamento: departamento.trim(),
      status,
      email: email.trim(),
    });

    carregar();
    resetForm();
  };

  const handleExcluir = (id) => {
    if (window.confirm('Deseja realmente remover este atendente?')) {
      excluirAtendente(id);
      carregar();
      if (atendenteId === id) resetForm();
    }
  };

  const modalContent = (
    <div
      className="modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999999,
        padding: '16px',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '780px',
          maxHeight: '92vh',
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8)',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            borderBottom: '1px solid #334155',
            padding: '16px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '24px' }}>👥</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '16.5px', color: '#f8fafc', fontWeight: 800 }}>
                Cadastro e Gestão de Atendentes • WhatsApp
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Defina a equipe autorizada a receber transferências e conversar com os candidatos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              color: '#ffffff',
              fontSize: '18px',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>

        {/* CORPO DO MODAL */}
        <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* FORMULÁRIO DE CADASTRO/EDIÇÃO */}
          <form
            onSubmit={handleSalvar}
            style={{
              background: '#111827',
              border: '1px solid #1e293b',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', color: '#38bdf8', fontWeight: 700 }}>
                {modoEdicao ? '✏️ Editar Atendente' : '➕ Cadastrar Novo Atendente'}
              </h4>
              {modoEdicao && (
                <button
                  type="button"
                  onClick={resetForm}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '12px', cursor: 'pointer' }}
                >
                  Cancelar Edição
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Nome do Atendente *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria Santos"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Telefone / WhatsApp
                </label>
                <input
                  type="tel"
                  placeholder="(65) 99999-9999"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Departamento / Setor
                </label>
                <select
                  value={departamento}
                  onChange={(e) => setDepartamento(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                >
                  <option value="Recrutamento & Seleção">Recrutamento & Seleção</option>
                  <option value="Coordenação e Contratos">Coordenação e Contratos</option>
                  <option value="Recepção / Triagem">Recepção / Triagem</option>
                  <option value="Gestão de Recursos Humanos">Gestão de Recursos Humanos</option>
                  <option value="Suporte Técnico">Suporte Técnico</option>
                  <option value="Geral">Geral</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Status Atual
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                >
                  <option value="Disponível">🟢 Disponível</option>
                  <option value="Em Atendimento">🟡 Em Atendimento</option>
                  <option value="Offline">⚪ Offline</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px', gap: '10px' }}>
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  border: '1px solid #38bdf8',
                  color: '#fff',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {modoEdicao ? 'Salvar Alterações' : 'Cadastrar Atendente'}
              </button>
            </div>
          </form>

          {/* LISTA DE ATENDENTES */}
          <div>
            <h4 style={{ margin: '0 0 12px', fontSize: '13.5px', color: '#cbd5e1', fontWeight: 700, textTransform: 'uppercase' }}>
              Equipe de Atendentes Registrados ({atendentes.length})
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
              {atendentes.map((atd) => (
                <div
                  key={atd.id}
                  style={{
                    background: '#111827',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{atd.nome}</strong>
                      <span
                        style={{
                          fontSize: '10.5px',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontWeight: 700,
                          background: atd.status === 'Disponível' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(251, 191, 36, 0.2)',
                          color: atd.status === 'Disponível' ? '#34d399' : '#fbbf24',
                          border: `1px solid ${atd.status === 'Disponível' ? '#10b981' : '#f59e0b'}`,
                        }}
                      >
                        {atd.status}
                      </span>
                    </div>

                    <div style={{ fontSize: '12px', color: '#38bdf8', marginTop: '4px' }}>
                      {atd.departamento}
                    </div>

                    {atd.telefone && (
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                        📞 {formatarTelefoneExibicao(atd.telefone)}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '10px', borderTop: '1px solid #1e293b', paddingTop: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleEditar(atd)}
                      style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', cursor: 'pointer' }}
                    >
                      ✏️ Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExcluir(atd.id)}
                      style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', cursor: 'pointer' }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

