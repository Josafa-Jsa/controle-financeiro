// src/pages/SalaoBeleza/ModalConfirmacaoSalao.jsx
import React, { useEffect } from 'react';

/**
 * MODAL DE CONFIRMAÇÃO & ALERTA NATIVO DO SISTEMA
 * Substitui os alertas e confirms arcaicos do navegador (window.confirm / window.alert)
 * por diálogos elegantes, dark glamour e responsivos dentro do próprio sistema.
 * JSA Soluções Tecnológicas © 2026
 */
export default function ModalConfirmacaoSalao({
  isOpen,
  onClose,
  onConfirmar,
  titulo = 'Confirmação',
  mensagem = 'Deseja prosseguir com esta ação?',
  textoConfirmar = 'Sim, Confirmar',
  textoCancelar = 'Cancelar',
  tipo = 'alerta', // 'perigo' | 'alerta' | 'info' | 'sucesso'
  icone = null,
}) {
  // Atalho de teclado ESC para fechar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Definições visuais por tipo
  const configuracoesTipo = {
    perigo: {
      cor: '#ef4444',
      bgIcone: 'rgba(239, 68, 68, 0.15)',
      bordaIcone: 'rgba(239, 68, 68, 0.35)',
      gradienteBotao: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
      sombraBotao: '0 4px 16px rgba(239, 68, 68, 0.35)',
      iconePadrao: '🗑️',
    },
    alerta: {
      cor: '#f59e0b',
      bgIcone: 'rgba(245, 158, 11, 0.15)',
      bordaIcone: 'rgba(245, 158, 11, 0.35)',
      gradienteBotao: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
      sombraBotao: '0 4px 16px rgba(245, 158, 11, 0.35)',
      iconePadrao: '⚠️',
    },
    info: {
      cor: '#38bdf8',
      bgIcone: 'rgba(56, 189, 248, 0.15)',
      bordaIcone: 'rgba(56, 189, 248, 0.35)',
      gradienteBotao: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
      sombraBotao: '0 4px 16px rgba(56, 189, 248, 0.35)',
      iconePadrao: 'ℹ️',
    },
    sucesso: {
      cor: '#10b981',
      bgIcone: 'rgba(16, 185, 129, 0.15)',
      bordaIcone: 'rgba(16, 185, 129, 0.35)',
      gradienteBotao: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      sombraBotao: '0 4px 16px rgba(16, 185, 129, 0.35)',
      iconePadrao: '✅',
    },
  };

  const configAtual = configuracoesTipo[tipo] || configuracoesTipo.alerta;
  const iconeFinal = icone || configAtual.iconePadrao;

  const handleConfirmar = () => {
    if (onConfirmar) onConfirmar();
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.85)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '16px',
        animation: 'fadeInDialog 0.2s ease-out',
      }}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '480px',
          width: '100%',
          background: '#0d131f',
          border: `1.5px solid ${configAtual.cor}45`,
          borderRadius: '18px',
          padding: '24px 28px',
          boxShadow: `0 25px 60px rgba(0, 0, 0, 0.9), 0 0 30px ${configAtual.cor}18`,
          animation: 'slideUpDialog 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Cabeçalho com Ícone e Título */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', marginBottom: '16px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: configAtual.bgIcone,
              border: `1.5px solid ${configAtual.bordaIcone}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              flexShrink: 0,
            }}
          >
            {iconeFinal}
          </div>

          <div style={{ flex: 1 }}>
            <h3
              style={{
                margin: 0,
                fontSize: '1.2rem',
                fontWeight: 800,
                color: '#ffffff',
                lineHeight: 1.3,
              }}
            >
              {titulo}
            </h3>
            <span
              style={{
                display: 'inline-block',
                marginTop: '4px',
                fontSize: '11px',
                fontWeight: 700,
                color: configAtual.cor,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              Alerta do Sistema
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
              padding: '4px 6px',
              borderRadius: '6px',
              lineHeight: 1,
            }}
            title="Fechar"
          >
            ✕
          </button>
        </div>

        {/* Mensagem explicativa */}
        <div
          style={{
            background: '#131c2e',
            border: '1px solid #1e293b',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '20px',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: '13.5px',
              color: '#cbd5e1',
              lineHeight: 1.55,
              fontWeight: 500,
            }}
          >
            {mensagem}
          </p>
        </div>

        {/* Botões de Ação */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          {textoCancelar && (
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
                borderRadius: '10px',
                padding: '10px 18px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {textoCancelar}
            </button>
          )}

          <button
            type="button"
            onClick={handleConfirmar}
            style={{
              background: configAtual.gradienteBotao,
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              padding: '10px 22px',
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: configAtual.sombraBotao,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease',
            }}
          >
            <span>{iconeFinal}</span>
            {textoConfirmar}
          </button>
        </div>

        {/* Assinatura discreta */}
        <div
          style={{
            borderTop: '1px solid #1e293b',
            marginTop: '16px',
            paddingTop: '10px',
            textAlign: 'center',
            fontSize: '10.5px',
            color: '#64748b',
          }}
        >
          Tecnologia Segura • <strong>JSA Soluções Tecnológicas © 2026</strong>
        </div>
      </div>
    </div>
  );
}
