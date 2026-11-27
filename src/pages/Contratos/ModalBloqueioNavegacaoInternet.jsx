// src/components/Modais/ModalBloqueioNavegacaoInternet.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalBloqueioNavegacaoInternet({
  isOpen,
  onClose,
  onConfirm,
  contrato,
}) {
  const [motivo, setMotivo] = useState('');

  const estaBloqueado = Boolean(contrato?.bloqueado || contrato?.statusNavegacao === 'Bloqueada');

  useEffect(() => {
    if (isOpen) {
      setMotivo(contrato?.motivoBloqueio || 'Inadimplência financeira');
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
    onConfirm?.({
      ...contrato,
      bloqueado: !estaBloqueado,
      statusNavegacao: estaBloqueado ? 'Ativa' : 'Bloqueada',
      motivoBloqueio: estaBloqueado ? '' : (motivo.trim() || 'Bloqueio de navegação'),
      dataBloqueio: estaBloqueado ? null : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: estaBloqueado ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: estaBloqueado ? '#fbbf24' : '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            {estaBloqueado ? '🔓' : '🔒'}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>
              {estaBloqueado ? 'Desbloquear Navegação' : 'Bloquear Navegação de Internet'}
            </h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Cliente: {contrato.nome} ({contrato.cpf || 'Sem CPF'})
            </span>
          </div>
        </div>

        <p style={{ fontSize: '13.5px', color: '#cbd5e1', lineHeight: '1.5', margin: '0 0 16px 0' }}>
          {estaBloqueado ? (
            <>
              O sinal de internet do cliente <strong>{contrato.nome}</strong> está suspenso. Deseja <strong>LIBERAR O ACESSO</strong> e reativar a navegação imediatamente?
            </>
          ) : (
            <>
              Ao bloquear a navegação, o sinal de internet de <strong>{contrato.velocidade || 0} Mbps</strong> do cliente <strong>{contrato.nome}</strong> será suspenso no concentrador.
            </>
          )}
        </p>

        {!estaBloqueado && (
          <form className="modal-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <label>📝 Motivo da Suspensão / Bloqueio:</label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              >
                <option value="Inadimplência financeira">Inadimplência financeira (Fatura em atraso)</option>
                <option value="Solicitação temporária do cliente">Solicitação temporária do cliente (Viagem/Pausa)</option>
                <option value="Manutenção na rota de fibra">Manutenção na rota de fibra óptica</option>
                <option value="Troca de equipamento / ONU">Troca de equipamento / ONU</option>
                <option value="Outro motivo operacional">Outro motivo operacional</option>
              </select>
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
                style={{ background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', borderColor: '#f87171' }}
              >
                🔒 Confirmar Bloqueio
              </button>
            </div>
          </form>
        )}

        {estaBloqueado && (
          <div className="modal-actions" style={{ marginTop: '20px' }}>
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-save"
              onClick={handleSubmit}
              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#34d399' }}
            >
              ✅ Liberar Navegação
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
