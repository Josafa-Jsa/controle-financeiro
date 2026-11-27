import ModalPortal from "../../components/Visual Geral do Sistema/ModalPortal.jsx";
// src/components/Modais/ModalHistoricoTransacoesConta.jsx
import React, { useEffect } from 'react';
import { FaHistory, FaTimes, FaCheckCircle, FaClock, FaCreditCard, FaMoneyBillWave, FaArrowDown, FaPlus } from 'react-icons/fa';
import { formatCurrencyBRL, formatDateBR } from '../../utils/telegram';
import '../../components/Visual Geral do Sistema/modal.css';

const formatarDataHora = (dataString) => {
  if (!dataString) return '--';
  try {
    const d = new Date(dataString);
    if (isNaN(d.getTime())) return String(dataString);
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const ano = d.getFullYear();
    const hora = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dia}/${mes}/${ano} às ${hora}:${min}`;
  } catch {
    return String(dataString);
  }
};

export default function ModalHistoricoTransacoesConta({
  isOpen,
  onClose,
  conta,
  onAbrirBaixa,
}) {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !conta) return null;

  const baixas = Array.isArray(conta.baixas) ? conta.baixas : [];
  const totalBaixado = baixas.reduce((acc, b) => acc + (Number(b.valor) || 0), 0);
  const valorOriginal = Number(conta.valorOriginal) > Number(conta.valor)
    ? Number(conta.valorOriginal)
    : Number(conta.valor || 0) + totalBaixado;
  const saldoRestante = Math.max(0, valorOriginal - totalBaixado);
  const isPagar = conta.tipo === 'Pagar';
  const isPago = conta.status === 'Pago' || saldoRestante <= 0.005;

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box modal-lg"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '860px',
          width: '95vw',
          background: 'linear-gradient(180deg, #111827 0%, #0b0f19 100%)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.1)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '16px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '1.3rem',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
              }}
            >
              <FaHistory />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.35rem',
                  fontWeight: 700,
                  color: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <span>{conta.descricao}</span>
                <span
                  style={{
                    background: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    color: '#38bdf8',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                  }}
                >
                  #{conta.codigo || conta.id}
                </span>
              </h2>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '6px',
                  fontSize: '0.85rem',
                  color: '#94a3b8',
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    background: isPagar ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                    color: isPagar ? '#f87171' : '#34d399',
                    border: `1px solid ${isPagar ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`,
                  }}
                >
                  {isPagar ? 'A PAGAR' : 'A RECEBER'}
                </span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    background: isPago ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                    color: isPago ? '#34d399' : '#fbbf24',
                    border: `1px solid ${isPago ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
                  }}
                >
                  {isPago ? 'QUITADA / PAGO' : 'PENDENTE'}
                </span>
                {conta.vencimento && (
                  <span>
                    • Vencimento: <strong>{formatDateBR(conta.vencimento)}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#94a3b8',
              borderRadius: '8px',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '1rem',
              transition: 'all 0.2s',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
              e.currentTarget.style.color = '#ef4444';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
              e.currentTarget.style.color = '#94a3b8';
            }}
            title="Fechar Modal"
          >
            <FaTimes />
          </button>
        </div>

        {/* Cards de Resumo Financeiro da Conta */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: '12px',
              padding: '14px 16px',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Valor Inicial Total
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', marginTop: '4px' }}>
              {formatCurrencyBRL(valorOriginal)}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(14, 165, 233, 0.06)',
              border: '1px solid rgba(14, 165, 233, 0.2)',
              borderRadius: '12px',
              padding: '14px 16px',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {isPagar ? 'Total Já Pago' : 'Total Já Recebido'}
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#38bdf8', marginTop: '4px' }}>
              {formatCurrencyBRL(totalBaixado)}
            </div>
          </div>

          <div
            style={{
              background: isPago
                ? 'rgba(16, 185, 129, 0.08)'
                : isPagar
                ? 'rgba(239, 68, 68, 0.08)'
                : 'rgba(16, 185, 129, 0.08)',
              border: `1px solid ${
                isPago
                  ? 'rgba(16, 185, 129, 0.3)'
                  : isPagar
                  ? 'rgba(239, 68, 68, 0.3)'
                  : 'rgba(16, 185, 129, 0.3)'
              }`,
              borderRadius: '12px',
              padding: '14px 16px',
            }}
          >
            <span
              style={{
                fontSize: '0.8rem',
                color: isPago ? '#34d399' : isPagar ? '#f87171' : '#34d399',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              {isPago ? 'Status' : isPagar ? 'Saldo Restante a Pagar' : 'Saldo Restante a Receber'}
            </span>
            <div
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: isPago ? '#34d399' : isPagar ? '#f87171' : '#34d399',
                marginTop: '4px',
              }}
            >
              {isPago ? 'QUITADA (R$ 0,00)' : formatCurrencyBRL(saldoRestante)}
            </div>
          </div>
        </div>

        {/* Lista de Transações / Baixas */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            paddingRight: '4px',
            marginBottom: '16px',
          }}
        >
          <h3
            style={{
              fontSize: '1rem',
              fontWeight: 600,
              color: '#e2e8f0',
              margin: '0 0 12px 0',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>📜 Registro de Baixas e Pagamentos ({baixas.length})</span>
          </h3>

          {baixas.length === 0 ? (
            <div
              style={{
                padding: '36px 20px',
                textAlign: 'center',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px dashed rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                color: '#94a3b8',
              }}
            >
              <FaCreditCard style={{ fontSize: '2.5rem', color: '#475569', marginBottom: '12px' }} />
              <p style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 600, color: '#cbd5e1' }}>
                {isPago ? 'Conta quitada sem baixas parciais registradas' : 'Nenhuma baixa registrada nesta conta ainda'}
              </p>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                {isPago
                  ? 'O valor total foi pago diretamente na criação ou quitação única.'
                  : 'Ao realizar pagamentos ou recebimentos parciais pelo botão "Baixar", todas as transações ficarão salvas aqui detalhadamente.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {baixas.map((baixa, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                    borderRadius: '12px',
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '10px',
                        background: isPagar ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        color: isPagar ? '#f87171' : '#34d399',
                        border: `1px solid ${isPagar ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                      }}
                    >
                      #{idx + 1}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.95rem' }}>
                        {baixa.obs || (isPagar ? 'Pagamento Aplicado' : 'Recebimento Aplicado')}
                      </div>
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: '#94a3b8',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          marginTop: '3px',
                        }}
                      >
                        <FaClock style={{ fontSize: '0.75rem' }} />
                        <span>{formatarDataHora(baixa.data)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase' }}>
                      Valor Aplicado
                    </span>
                    <div
                      style={{
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        color: isPagar ? '#f87171' : '#34d399',
                      }}
                    >
                      {formatCurrencyBRL(baixa.valor)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            paddingTop: '16px',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            {!isPago && onAbrirBaixa && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAbrirBaixa(conta);
                }}
                style={{
                  background: isPagar
                    ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                  transition: 'all 0.2s',
                }}
              >
                <FaPlus /> {isPagar ? 'Registrar Novo Pagamento' : 'Registrar Novo Recebimento'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#f8fafc',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              padding: '10px 22px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.14)')}
            onMouseOut={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)')}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
