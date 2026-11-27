// src/components/Modais/ModalWhatsAppCentral.jsx
import React from 'react';
import { createPortal } from 'react-dom';
import WhatsAppCentralPage from '../../pages/WhatsApp/WhatsAppCentralPage';

export default function ModalWhatsAppCentral({ isOpen, onClose }) {
  if (!isOpen) return null;

  const modalContent = (
    <div
      className="wpp-modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999999,
        padding: '12px',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="wpp-central-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '96vw',
          maxWidth: '1440px',
          height: '92vh',
          maxHeight: '94vh',
          background: '#0c1317',
          border: '1px solid #222d34',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 40px rgba(0, 168, 132, 0.25)',
          padding: 0,
          margin: 'auto',
          boxSizing: 'border-box',
        }}
      >
        <WhatsAppCentralPage isModal={true} onClose={onClose} />
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

