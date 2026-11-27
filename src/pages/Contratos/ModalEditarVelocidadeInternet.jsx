// src/components/Modais/ModalEditarVelocidadeInternet.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

const PLANOS_SUGERIDOS = [
  { velocidade: '100', label: '100 Mbps (Básico)', icone: '⚡' },
  { velocidade: '200', label: '200 Mbps (Plus)', icone: '🚀' },
  { velocidade: '300', label: '300 Mbps (Ultra)', icone: '🚀' },
  { velocidade: '500', label: '500 Mbps (Fibra Turbo)', icone: '🔥' },
  { velocidade: '600', label: '600 Mbps (Gamer / Pro)', icone: '🏆' },
  { velocidade: '1000', label: '1 Gbps (Empresarial 1000M)', icone: '👑' },
];

export default function ModalEditarVelocidadeInternet({
  isOpen,
  onClose,
  onSave,
  contrato,
}) {
  const [velocidade, setVelocidade] = useState('');
  const [fidelidade, setFidelidade] = useState('Sim');
  const [observacao, setObservacao] = useState('');

  useEffect(() => {
    if (isOpen && contrato) {
      setVelocidade(String(contrato.velocidade || ''));
      setFidelidade(contrato.fidelidade || 'Sim');
      setObservacao('');
    }
  }, [isOpen, contrato]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !contrato) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const velNum = Number(velocidade);
    if (!velNum || velNum <= 0) return;

    onSave?.({
      ...contrato,
      velocidade: velNum,
      fidelidade,
      observacaoVelocidade: observacao.trim(),
      updatedAt: new Date().toISOString(),
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.2)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            ⚡
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>Editar Velocidade de Conexão</h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Cliente: {contrato.nome} ({contrato.cpf || 'Sem CPF'})
            </span>
          </div>
        </div>

        <div style={{ background: '#111827', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1e293b', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Velocidade Atual</span>
            <strong style={{ fontSize: '16px', color: '#38bdf8' }}>{contrato.velocidade || 0} Mbps</strong>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Nova Velocidade</span>
            <strong style={{ fontSize: '16px', color: '#34d399' }}>{velocidade || 0} Mbps</strong>
          </div>
        </div>

        {/* Sugestões Rápidas de Planos */}
        <div style={{ marginBottom: '14px' }}>
          <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
            Escolha rápida de plano / velocidade:
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {PLANOS_SUGERIDOS.map((p) => (
              <button
                key={p.velocidade}
                type="button"
                onClick={() => setVelocidade(p.velocidade)}
                style={{
                  background: String(velocidade) === p.velocidade ? 'rgba(56, 189, 248, 0.2)' : '#1e293b',
                  border: `1px solid ${String(velocidade) === p.velocidade ? '#38bdf8' : '#334155'}`,
                  color: String(velocidade) === p.velocidade ? '#38bdf8' : '#cbd5e1',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s ease',
                }}
              >
                {p.icone} {p.label}
              </button>
            ))}
          </div>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="required">🚀 Velocidade em Mbps (ou digite personalizado):</label>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={velocidade}
              onChange={(e) => setVelocidade(e.target.value)}
              placeholder="Ex: 500"
            />
          </div>

          <div className="form-row">
            <label className="required">⭐ Fidelidade Contratual:</label>
            <select
              value={fidelidade}
              onChange={(e) => setFidelidade(e.target.value)}
            >
              <option value="Sim">Sim (12 Meses)</option>
              <option value="Não">Não (Sem Fidelidade)</option>
            </select>
          </div>

          <div className="form-row">
            <label>📝 Observação / Motivo da Troca de Velocidade:</label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Upgrade solicitado pelo cliente no WhatsApp..."
            />
          </div>

          <div className="modal-actions" style={{ marginTop: '20px' }}>
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-save"
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', borderColor: '#38bdf8' }}
            >
              ⚡ Salvar Velocidade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
