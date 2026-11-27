// src/pages/Prevencao/ModalAvisoDownloadMP4.jsx
import React, { useEffect } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalAvisoDownloadMP4({ isOpen, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(5, 10, 18, 0.85)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000030,
          padding: '16px',
        }}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-aviso-mp4-title"
      >
        <div
          className="modal-box"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '560px',
            width: '100%',
            background: '#0d131d',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '14px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.75), 0 0 35px rgba(56, 189, 248, 0.15)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            color: '#f8fafc',
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
          }}
        >
          {/* Header Superior com Destaque Institucional */}
          <div
            style={{
              padding: '18px 22px',
              background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.15) 0%, rgba(15, 23, 42, 0.6) 100%)',
              borderBottom: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)',
                  flexShrink: 0,
                }}
              >
                📹
              </div>
              <div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#38bdf8',
                    textTransform: 'uppercase',
                    letterSpacing: '0.8px',
                    display: 'block',
                    marginBottom: '2px',
                  }}
                >
                  Novo Recurso de Prevenção & Custódia
                </span>
                <h3
                  id="modal-aviso-mp4-title"
                  style={{
                    margin: 0,
                    fontSize: '16.5px',
                    fontWeight: 800,
                    color: '#ffffff',
                    lineHeight: 1.25,
                  }}
                >
                  Download de Vídeos em Formato MP4
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#94a3b8',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
              title="Fechar Aviso (ESC)"
            >
              ✕
            </button>
          </div>

          {/* Corpo Informativo */}
          <div
            style={{
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              lineHeight: 1.55,
              fontSize: '13.5px',
              color: '#cbd5e1',
            }}
          >
            {/* Mensagem Principal Solicitada */}
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <span style={{ fontSize: '20px', flexShrink: 0, marginTop: '2px' }}>⚖️</span>
              <div>
                <p style={{ margin: 0, color: '#f0f9ff', fontWeight: 600, fontSize: '13.5px' }}>
                  Agora é possível baixar os vídeos do sistema já convertidos para o formato MP4, caso seja preciso o envio para as autoridades policiais ou judiciais.
                </p>
              </div>
            </div>

            {/* Itens Explicativos e Destaques */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ color: '#10b981', fontSize: '16px', flexShrink: 0 }}>✓</span>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>Compatibilidade Universal:</strong>
                  <span style={{ color: '#94a3b8' }}> Os vídeos são baixados em formato universal H.264/MP4, reproduzíveis em qualquer computador, celular, tablet ou WhatsApp sem necessidade de softwares especiais.</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ color: '#38bdf8', fontSize: '16px', flexShrink: 0 }}>🛡️</span>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>Autenticação e Legenda Oficial:</strong>
                  <span style={{ color: '#94a3b8' }}> O arquivo baixado estampa automaticamente no canto direito a identificação oficial <code style={{ color: '#38bdf8', background: '#1e293b', padding: '1px 5px', borderRadius: '4px', fontSize: '12px' }}>Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas</code> para salvaguarda da prova.</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ color: '#fbbf24', fontSize: '16px', flexShrink: 0 }}>⬇️</span>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>Como Baixar:</strong>
                  <span style={{ color: '#94a3b8' }}> Basta clicar no botão <span style={{ color: '#34d399', fontWeight: 700 }}>[⬇️ Baixar (.MP4)]</span> disponível na listagem de evidências ou no painel de reprodução.</span>
                </div>
              </div>
            </div>

            {/* Aviso de Não Repetição */}
            <div
              style={{
                fontSize: '11.5px',
                color: '#64748b',
                background: '#080c13',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #1e293b',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span>🔒</span>
              <span>Esta notificação informativa foi exibida e não aparecerá novamente neste usuário.</span>
            </div>
          </div>

          {/* Rodapé de Ação */}
          <div
            style={{
              padding: '14px 22px',
              background: '#090e16',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 24px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
                transition: 'all 0.2s',
              }}
            >
              <span>✓</span> Entendido, Continuar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
