// src/pages/Combustivel/ModalExcluirMovimentacaoCombustivel.jsx
import React, { useEffect } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalExcluirMovimentacaoCombustivel({
  isOpen,
  item,
  onClose,
  onConfirmar,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !item) return null;

  const tipo = item.tipoOperacao || 'abastecimento';
  const ehEntrada = tipo === 'entrada';
  const ehBaixa = tipo === 'baixa';
  const ehHerbicida = tipo === 'herbicida';

  const litrosFormatado = Number(item.litros || 0).toLocaleString('pt-BR');
  const tanqueNome = item.tanqueNome || item.tipoCombustivel || item.produto || 'Tanque / Reservatório';
  const rotuloTipo = ehEntrada
    ? '📥 ENTRADA (+)'
    : ehBaixa
      ? '🔻 BAIXA (-)'
      : ehHerbicida
        ? '🧪 HERBICIDA (-)'
        : '🚚 ABASTECIMENTO (-)';

  const detalheDestino = item.placa
    ? `Veículo: ${item.placa}`
    : ehHerbicida
      ? `Local: ${item.setorTalhao || 'Talhão Geral'}`
      : ehEntrada
        ? `Fornecedor: ${item.fornecedor || 'Fornecedor Externo'}`
        : item.destino || item.motivo || 'Movimentação de Tanque';

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-excluir-comb-titulo"
      >
        <div
          className="modal-box modal-sm"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '560px',
            width: '94vw',
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '14px',
            padding: '20px 22px',
            color: '#f8fafc',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '12px',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(248, 113, 113, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                  flexShrink: 0,
                }}
              >
                🗑️
              </div>
              <div>
                <h2
                  id="modal-excluir-comb-titulo"
                  style={{ margin: 0, fontSize: '16.5px', color: '#f8fafc', fontWeight: 800 }}
                >
                  Excluir Registro do Relatório
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Escolha como deseja tratar o saldo do tanque ao excluir esta movimentação.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: '20px',
                cursor: 'pointer',
                lineHeight: 1,
              }}
              title="Cancelar"
            >
              ✕
            </button>
          </div>

          {/* Resumo do Item */}
          <div
            style={{
              background: '#111827',
              border: '1px solid #1e293b',
              borderRadius: '10px',
              padding: '12px 14px',
              marginBottom: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              fontSize: '12.5px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: ehEntrada ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  color: ehEntrada ? '#34d399' : '#f87171',
                  border: `1px solid ${ehEntrada ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '11px',
                }}
              >
                {rotuloTipo}
              </span>
              <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>
                📅 {item.data || '-'} {item.hora ? `às ${item.hora}` : ''}
              </span>
            </div>

            <div style={{ color: '#38bdf8', fontWeight: 700, fontSize: '13.5px' }}>
              🛢️ {tanqueNome}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', color: '#cbd5e1' }}>
              <span>{detalheDestino}</span>
              <strong
                style={{
                  color: ehEntrada ? '#34d399' : '#fbbf24',
                  fontSize: '13.5px',
                }}
              >
                {ehEntrada ? '+' : '-'} {litrosFormatado} L
              </strong>
            </div>
          </div>

          {/* Pergunta Principal */}
          <div
            style={{
              background: ehEntrada
                ? 'rgba(56, 189, 248, 0.1)'
                : 'rgba(245, 158, 11, 0.1)',
              border: `1px solid ${ehEntrada ? 'rgba(56, 189, 248, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
              borderRadius: '10px',
              padding: '12px 14px',
              marginBottom: '18px',
              fontSize: '13px',
              lineHeight: 1.5,
              color: '#f1f5f9',
            }}
          >
            {ehEntrada ? (
              <>
                Deseja <strong>estornar (abater)</strong> os{' '}
                <strong style={{ color: '#38bdf8' }}>{litrosFormatado} L</strong> desta entrada do saldo ativo do tanque?
                <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '4px' }}>
                  • <strong>Sim:</strong> remove o registro e desconta {litrosFormatado} L do tanque.<br />
                  • <strong>Não:</strong> apenas exclui o registro do relatório, mantendo o saldo atual do tanque.
                </div>
              </>
            ) : (
              <>
                Deseja <strong>voltar o saldo em baixa ({litrosFormatado} L)</strong> para o{' '}
                <strong style={{ color: '#34d399' }}>saldo ativo do tanque</strong> novamente?
                <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '4px' }}>
                  • <strong>Sim:</strong> devolve +{litrosFormatado} L ao tanque e exclui o registro.<br />
                  • <strong>Não:</strong> apenas exclui o registro do relatório, sem alterar o saldo do tanque.
                </div>
              </>
            )}
          </div>

          {/* Botões de Ação */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                onClick={() => onConfirmar(true)}
                style={{
                  background: ehEntrada
                    ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: ehEntrada ? '1px solid #38bdf8' : '1px solid #34d399',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: ehEntrada
                    ? '0 4px 12px rgba(2, 132, 199, 0.35)'
                    : '0 4px 12px rgba(16, 185, 129, 0.35)',
                }}
              >
                <span>↩️</span>
                <span>{ehEntrada ? 'Sim, Estornar e Excluir' : 'Sim, Voltar Saldo ao Tanque'}</span>
              </button>

              <button
                type="button"
                onClick={() => onConfirmar(false)}
                style={{
                  background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                  color: '#ffffff',
                  border: '1px solid #f87171',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(220, 38, 38, 0.35)',
                }}
              >
                <span>🗑️</span>
                <span>Não, Apenas Excluir</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                width: '100%',
                background: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
