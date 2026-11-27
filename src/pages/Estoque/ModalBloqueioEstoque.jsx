// src/components/Modais/ModalBloqueioEstoque.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalBloqueioEstoque({
  isOpen,
  onClose,
  onConfirm,
  produto,
}) {
  const [motivo, setMotivo] = useState('');

  const estaBloqueado = Boolean(produto?.bloqueado);

  useEffect(() => {
    if (isOpen) {
      setMotivo(produto?.motivoBloqueio || '');
    }
  }, [isOpen, produto]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !produto) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm?.({
      id: produto.id,
      bloqueado: !estaBloqueado,
      motivo: estaBloqueado ? '' : (motivo.trim() || 'Bloqueado para análise/inventário'),
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: estaBloqueado ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: estaBloqueado ? '#fbbf24' : '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            {estaBloqueado ? '🔓' : '🚫'}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>
              {estaBloqueado ? 'Desbloquear Produto' : 'Bloquear Produto no Estoque'}
            </h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {produto.nome} ({produto.codigo || `#${produto.id}`})
            </span>
          </div>
        </div>

        <p style={{ fontSize: '13.5px', color: '#cbd5e1', lineHeight: '1.5', margin: '0 0 16px 0' }}>
          {estaBloqueado ? (
            <>
              Este produto está atualmente <strong>BLOQUEADO</strong> para saídas e retiradas. Deseja liberar e reativar a movimentação normal?
            </>
          ) : (
            <>
              Ao bloquear este produto, nenhuma saída ou baixa poderá ser realizada pelos operadores até que ele seja desbloqueado.
            </>
          )}
        </p>

        {!estaBloqueado && (
          <form className="modal-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <label>📝 Motivo do Bloqueio:</label>
              <input
                type="text"
                autoFocus
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex: Em inventário, Avaria em lote, Suspeita de divergência..."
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
                style={{ background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', borderColor: '#f87171' }}
              >
                🚫 Confirmar Bloqueio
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
              ✅ Confirmar Desbloqueio
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
