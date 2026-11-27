// src/pages/Estoque/ModalRetiradaEstoqueRapida.jsx
import React, { useState, useEffect } from 'react';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalRetiradaEstoqueRapida({
  isOpen,
  onClose,
  onSave,
  produto,
  produtos = [],
}) {
  const [selectedProdutoId, setSelectedProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [destinatario, setDestinatario] = useState('');
  const [observacao, setObservacao] = useState('');

  useEffect(() => {
    if (isOpen) {
      setQuantidade('');
      setDestinatario('');
      setObservacao('');
      if (produto) {
        setSelectedProdutoId(produto.id);
      } else {
        // Selecionar por padrão o primeiro produto disponível não-bloqueado e com estoque
        const disponivel = produtos.find((p) => !p.bloqueado && Number(p.quantidade || 0) > 0);
        setSelectedProdutoId(disponivel ? disponivel.id : (produtos[0]?.id || ''));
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
  const estoqueDisponivel = Number(produtoAlvo?.quantidade || 0);
  const estaBloqueado = Boolean(produtoAlvo?.bloqueado);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!produtoAlvo) return;
    if (estaBloqueado) return;

    const qtdNum = Number(quantidade);
    if (!qtdNum || qtdNum <= 0) return;
    if (qtdNum > estoqueDisponivel) return;

    onSave?.({
      id: produtoAlvo.id,
      quantidade: qtdNum,
      destinatario: destinatario.trim() || 'Operação Interna',
      observacao: observacao.trim() || 'Retirada de estoque',
    });
    onClose?.();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
            📤
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f8fafc' }}>Retirada / Saída de Produto</h2>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {produtoAlvo ? `${produtoAlvo.nome} (${produtoAlvo.codigo || `#${produtoAlvo.id}`})` : 'Selecione o produto'}
            </span>
          </div>
        </div>

        {/* Seletor de produto se aberto pelo botão geral superior */}
        {!produto && (
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              📦 Selecione o Produto para Saída: *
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
              {produtos.map((p) => {
                const saldo = Number(p.quantidade || 0);
                const statusTexto = p.bloqueado ? '🚫 Bloqueado' : saldo <= 0 ? '⚠️ Esgotado' : `Disponível: ${saldo} un`;
                return (
                  <option key={p.id} value={p.id} disabled={p.bloqueado || saldo <= 0}>
                    {p.nome} — [{statusTexto}] ({p.categoria || 'Geral'})
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {produtoAlvo && (
          <div style={{ background: '#111827', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1e293b', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Disponível</span>
              <strong style={{ fontSize: '16px', color: estoqueDisponivel > 0 ? '#34d399' : '#f87171' }}>
                {estoqueDisponivel} un {estaBloqueado && '(Bloqueado)'}
              </strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Saldo Restante</span>
              <strong style={{ fontSize: '16px', color: (estoqueDisponivel - (Number(quantidade) || 0)) < 0 ? '#f87171' : '#38bdf8' }}>
                {Math.max(0, estoqueDisponivel - (Number(quantidade) || 0))} un
              </strong>
            </div>
          </div>
        )}

        {estaBloqueado && (
          <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '12.5px' }}>
            ⚠️ Este produto está bloqueado para retiradas no momento.
          </div>
        )}

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="required">📤 Quantidade a Retirar:</label>
            <input
              type="number"
              min="1"
              max={estoqueDisponivel > 0 ? estoqueDisponivel : 1}
              step="1"
              required
              autoFocus
              disabled={estaBloqueado || estoqueDisponivel <= 0}
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder={estoqueDisponivel > 0 ? `Máximo: ${estoqueDisponivel} un` : 'Sem estoque disponível'}
            />
          </div>

          <div className="form-row">
            <label className="required">👤 Destinatário / Solicitante / Cliente:</label>
            <input
              type="text"
              required
              disabled={estaBloqueado || estoqueDisponivel <= 0}
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              placeholder="Ex: Carlos Santos (Técnico), O.S #105, Filial 2..."
            />
          </div>

          <div className="form-row">
            <label>📝 Motivo / Observação da Saída:</label>
            <input
              type="text"
              disabled={estaBloqueado || estoqueDisponivel <= 0}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Instalação no cliente, Reparo interno..."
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
              disabled={estaBloqueado || estoqueDisponivel <= 0 || Number(quantidade) > estoqueDisponivel || !Number(quantidade)}
              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#34d399' }}
            >
              📤 Confirmar Saída
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
