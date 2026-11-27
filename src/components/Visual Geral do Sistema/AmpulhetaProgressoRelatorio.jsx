// src/components/Visual Geral do Sistema/AmpulhetaProgressoRelatorio.jsx
import React, { useState, useEffect, useRef } from 'react';

/**
 * Componente oficial de ampulheta animada durante 1.5 segundos (1500ms)
 * com barra de progresso sincronizada de 0% a 100% e transição suave.
 */
export default function AmpulhetaProgressoRelatorio({
  duracaoMs = 1500,
  titulo = 'Gerando Visualização do Relatório...',
  subtitulo = 'Compilando dados, formatação oficial e autenticação digital...',
  onConcluido = () => {},
  isOverlay = false,
}) {
  const [progresso, setProgresso] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    setProgresso(0);
    const inicioTs = Date.now();

    timerRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgresso(pct);

      if (decorrido >= duracaoMs) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        onConcluido();
      }
    }, 25);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [duracaoMs, onConcluido]);

  const cardContent = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '36px 32px',
        background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.95) 0%, rgba(8, 12, 20, 0.98) 100%)',
        border: '1.5px solid rgba(56, 189, 248, 0.35)',
        borderRadius: '16px',
        boxShadow: '0 20px 45px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)',
        maxWidth: '440px',
        width: '90%',
        textAlign: 'center',
        animation: 'fadeInPdf 0.3s ease-out',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          fontSize: '54px',
          display: 'inline-block',
          animation: 'ampulhetaGirar 1.5s infinite ease-in-out',
          filter: 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.6))',
          marginBottom: '16px',
          lineHeight: 1,
        }}
      >
        ⏳
      </div>
      <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800 }}>
        {titulo}
      </h3>
      <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontSize: '12.5px', lineHeight: 1.45 }}>
        {subtitulo}
      </p>

      {/* Barra de Progresso */}
      <div
        style={{
          width: '100%',
          height: '8px',
          background: '#1e293b',
          borderRadius: '999px',
          overflow: 'hidden',
          marginBottom: '10px',
          boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progresso}%`,
            background: 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
            borderRadius: '999px',
            transition: 'width 0.04s linear',
            boxShadow: '0 0 10px rgba(56, 189, 248, 0.6)',
          }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '11px', color: '#64748b', fontWeight: 600 }}>
        <span>Aguarde um instante</span>
        <span style={{ color: '#38bdf8' }}>{progresso}%</span>
      </div>
    </div>
  );

  if (isOverlay) {
    return (
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 9999,
          background: 'rgba(5, 10, 20, 0.88)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        {cardContent}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        minHeight: '380px',
        padding: '16px',
      }}
    >
      {cardContent}
    </div>
  );
}
