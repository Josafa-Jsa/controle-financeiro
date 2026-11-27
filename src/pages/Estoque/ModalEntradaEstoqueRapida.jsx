// src/pages/Estoque/ModalEntradaEstoqueRapida.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalEntradaEstoqueRapida({
  isOpen,
  onClose,
  onSave,
  produto,
  produtos = [],
}) {
  const [selectedProdutoId, setSelectedProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [observacao, setObservacao] = useState('');

  useEffect(() => {
    if (isOpen) {
      setQuantidade('');
      setObservacao('');
      if (produto) {
        setSelectedProdutoId(produto.id);
      } else if (produtos.length > 0) {
        setSelectedProdutoId(produtos[0]?.id || '');
      } else {
        setSelectedProdutoId('');
      }
    }
  }, [isOpen, produto, produtos]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const produtoAlvo = produto || produtos.find((p) => String(p.id) === String(selectedProdutoId)) || null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!produtoAlvo) return;
    const qtdNum = Number(quantidade);
    if (!qtdNum || qtdNum <= 0) return;

    onSave?.({
      id: produtoAlvo.id,
      quantidade: qtdNum,
      observacao: observacao.trim() || 'Entrada manual rápida',
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.2)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            📥
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>Entrada de Produtos no Estoque</h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {produtoAlvo ? `${produtoAlvo.nome} (${produtoAlvo.codigo || `#${produtoAlvo.id}`})` : 'Selecione o produto'}
            </span>
          </div>
        </div>

        {/* Seletor de produto se aberto pelo botão geral superior */}
        {!produto && (
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📦 Selecione o Produto para Entrada: *
            </label>
            <select
              value={selectedProdutoId}
              onChange={(e) => setSelectedProdutoId(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                boxSizing: 'border-box',
              }}
            >
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} — Atual: {p.quantidade || 0} un ({p.categoria || 'Geral'})
                </option>
              ))}
            </select>
          </div>
        )}

        {produtoAlvo && (
          <div style={{ background: '#111827', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1e293b', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Estoque Atual</span>
              <strong style={{ fontSize: '16px', color: '#38bdf8' }}>{produtoAlvo.quantidade || 0} un</strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Novo Total Previsto</span>
              <strong style={{ fontSize: '16px', color: '#34d399' }}>
                {(Number(produtoAlvo.quantidade || 0) + (Number(quantidade) || 0))} un
              </strong>
            </div>
          </div>
        )}

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="required">📦 Quantidade a Inserir (unidades):</label>
            <input
              type="number"
              min="1"
              step="1"
              required
              autoFocus
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder="Ex: 5, 10, 50..."
            />
          </div>

          <div className="form-row">
            <label>📝 Motivo / Observação da Entrada:</label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Compra NF 1234, Reposição de estoque..."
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
              disabled={!produtoAlvo}
              style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', borderColor: '#38bdf8' }}
            >
              📥 Confirmar Entrada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
