// src/pages/SalaoBeleza/ModalBaixarLancamentoSalao.jsx
/**
 * MODAL DE BAIXA FINANCEIRA RÁPIDA - SALÃO DE BELEZA & ESTÉTICA
 * Permite liquidar/dar baixa em contas a pagar ou a receber com confirmação
 * de data, valor efetivo, forma de pagamento e observações.
 * Desenvolvido por JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  baixarLancamentoFinanceiroSalao,
  FORMAS_PAGAMENTO_SALAO,
} from '../../services/salaoBelezaService';

export default function ModalBaixarLancamentoSalao({
  isOpen,
  onClose,
  onSucesso,
  lancamento,
  salaoId,
}) {
  const [dataPagamento, setDataPagamento] = useState('');
  const [valorEfetivo, setValorEfetivo] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (isOpen && lancamento) {
      const hoje = new Date().toISOString().slice(0, 10);
      setDataPagamento(lancamento.dataPagamento || hoje);
      setValorEfetivo(lancamento.valor ? String(lancamento.valor) : '0');
      setFormaPagamento(lancamento.formaPagamento || 'PIX');
      setObservacoes('');
    }
  }, [isOpen, lancamento]);

  if (!isOpen || !lancamento) return null;

  const ehPagar = lancamento.tipo === 'Pagar';
  const corDestaque = ehPagar ? '#f43f5e' : '#10b981';
  const labelAcao = ehPagar ? 'Confirmar Pagamento' : 'Confirmar Recebimento';
  const iconeAcao = ehPagar ? '💳' : '💰';

  const handleConfirmarBaixa = (e) => {
    e.preventDefault();
    if (!dataPagamento) {
      toast.warning('Informe a data de liquidação/baixa');
      return;
    }
    const valorNum = parseFloat(valorEfetivo);
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.warning('Informe um valor válido maior que zero');
      return;
    }

    setSalvando(true);
    try {
      baixarLancamentoFinanceiroSalao(salaoId, lancamento.id, {
        dataPagamento,
        valor: valorNum,
        formaPagamento,
        observacoes,
      });

      toast.success(
        ehPagar
          ? `Despesa "${lancamento.descricao}" baixada com sucesso!`
          : `Receita "${lancamento.descricao}" recebida com sucesso!`
      );
      if (onSucesso) onSucesso();
      onClose();
    } catch (err) {
      console.error('Erro ao baixar lançamento:', err);
      toast.error('Erro ao registrar baixa financeira.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 7, 15, 0.85)',
        backdropFilter: 'blur(8px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="modal-container dark-neon-card"
        style={{
          width: '100%',
          maxWidth: '520px',
          background: 'linear-gradient(145deg, #0d1222 0%, #151d36 100%)',
          borderRadius: '20px',
          border: `1px solid ${corDestaque}55`,
          boxShadow: `0 20px 50px rgba(0, 0, 0, 0.6), 0 0 25px ${corDestaque}22`,
          overflow: 'hidden',
          animation: 'fadeInUp 0.25s ease-out',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: `linear-gradient(90deg, ${corDestaque}18 0%, transparent 100%)`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: `${corDestaque}22`,
                border: `1px solid ${corDestaque}66`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px',
              }}
            >
              {iconeAcao}
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.15rem', fontWeight: 700 }}>
                {labelAcao}
              </h3>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem' }}>
                {ehPagar ? 'Registrar saída/despesa paga' : 'Registrar entrada/receita realizada'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '10px',
              color: '#94a3b8',
              width: '34px',
              height: '34px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
              transition: 'all 0.2s',
            }}
          >
            ✕
          </button>
        </div>

        {/* Informações do Lançamento */}
        <div style={{ padding: '16px 24px', background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
            <div>
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: corDestaque, fontWeight: 700, letterSpacing: '0.5px' }}>
                {lancamento.categoria || (ehPagar ? 'Despesa' : 'Receita')}
              </span>
              <h4 style={{ margin: '2px 0 0 0', color: '#f1f5f9', fontSize: '1rem', fontWeight: 600 }}>
                {lancamento.descricao}
              </h4>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Valor Original</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>
                R$ {Number(lancamento.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>
          {lancamento.fornecedorOuCliente && (
            <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
              <strong>{ehPagar ? 'Favorecido/Fornecedor:' : 'Cliente/Pagador:'}</strong> {lancamento.fornecedorOuCliente}
            </div>
          )}
        </div>

        {/* Formulário de Baixa */}
        <form onSubmit={handleConfirmarBaixa} style={{ padding: '20px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            {/* Valor Efetivo */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                Valor Efetivo (R$): *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={valorEfetivo}
                onChange={(e) => setValorEfetivo(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: `1px solid ${corDestaque}88`,
                  color: '#f8fafc',
                  fontSize: '1rem',
                  fontWeight: 700,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Data da Baixa */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
                Data da Liquidação: *
              </label>
              <input
                type="date"
                required
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#f8fafc',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Forma de Pagamento */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
              Forma de Liquidação / Pagamento: *
            </label>
            <select
              value={formaPagamento}
              onChange={(e) => setFormaPagamento(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#f8fafc',
                fontSize: '0.9rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            >
              {FORMAS_PAGAMENTO_SALAO.map((f) => (
                <option key={f} value={f} style={{ background: '#0f172a', color: '#f8fafc' }}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Observações da Baixa */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '6px', fontWeight: 600 }}>
              Observações / Comprovante (Opcional):
            </label>
            <input
              type="text"
              placeholder="Ex: Pago via app Cora / Anexo comprovante nº..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#f8fafc',
                fontSize: '0.88rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Botões do Rodapé */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              style={{
                padding: '10px 18px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#cbd5e1',
                fontSize: '0.9rem',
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
                padding: '10px 22px',
                borderRadius: '10px',
                background: corDestaque,
                border: 'none',
                color: '#fff',
                fontSize: '0.95rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: `0 4px 15px ${corDestaque}66`,
              }}
            >
              {salvando ? 'Processando...' : `✓ ${labelAcao}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
