// src/components/Visual Geral do Sistema/OfflineSyncIndicator.jsx
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  assinarStatusOffline,
  obterStatusOffline,
  sincronizarFilaOffline,
  listarHistoricoOffline,
  verificarConectividadeServidor,
} from '../../services/offlineSyncService';
import { gerarRelatorioDadosOfflinePDF } from '../../utils/gerarRelatorioDadosOfflinePDF';
import { getUser } from '../../auth/auth';

export default function OfflineSyncIndicator() {
  const isCapacitor =
    typeof window !== 'undefined' &&
    (Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.location.protocol === 'capacitor:');

  const [status, setStatus] = useState(() => obterStatusOffline());
  const [modalAberto, setModalAberto] = useState(false);
  const [pendentesLista, setPendentesLista] = useState([]);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const prevPendentesRef = useRef(0);

  const atualizarListaPendentes = () => {
    const lista = listarHistoricoOffline().filter((x) => x.statusSync !== 'Sincronizado');
    setPendentesLista(lista);
  };

  useEffect(() => {
    if (!isCapacitor) return undefined;
    const unsub = assinarStatusOffline((st) => {
      setStatus(st);
      atualizarListaPendentes();
      // Se acabou de zerar pendências após sincronizar, fecha o modal automaticamente
      if (prevPendentesRef.current > 0 && st.online && st.servidorAcessivel && st.pendentes === 0 && !st.sincronizando) {
        setModalAberto(false);
      }
      prevPendentesRef.current = st.pendentes || 0;
    });
    atualizarListaPendentes();
    return unsub;
  }, [isCapacitor]);

  // Modo Online / Offline exclusivo para o APK (desativado na versão Web)
  if (!isCapacitor) {
    return null;
  }

  const isOffline = !status.online || !status.servidorAcessivel;
  const qtdPendentes = Math.max(status.pendentes || 0, pendentesLista.length);

  const handleAbrirPainel = async () => {
    atualizarListaPendentes();
    setModalAberto(true);
    const ok = await verificarConectividadeServidor();
    if (ok) {
      await sincronizarFilaOffline({ silencioso: true });
      atualizarListaPendentes();
    }
  };

  const handleEmitirRelatorioOffline = async () => {
    try {
      setGerandoPdf(true);
      const u = getUser() || {};
      const responsavel = u.name || u.nome || u.username || localStorage.getItem('usuario_nome') || 'Operador';
      const filial = u.filial || u.user_filial || localStorage.getItem('usuario_filial') || 'Filial 1';
      await gerarRelatorioDadosOfflinePDF({
        registros: pendentesLista,
        responsavel,
        filial,
      });
      toast.success('📄 Relatório PDF dos registros offline gerado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar relatório offline:', err);
      toast.error('Erro ao gerar relatório PDF offline.');
    } finally {
      setGerandoPdf(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAbrirPainel}
        title="Abrir Central de Registros Offline e Relatório"
        style={{
          position: 'fixed',
          bottom: '12px',
          left: '12px',
          maxWidth: 'calc(100vw - 24px)',
          zIndex: 999990,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          padding: '7px 12px',
          borderRadius: '999px',
          border: status.sincronizando
            ? '1px solid rgba(56, 189, 248, 0.6)'
            : isOffline
            ? '1px solid rgba(245, 158, 11, 0.65)'
            : '1px solid rgba(16, 185, 129, 0.6)',
          background: status.sincronizando
            ? 'rgba(15, 23, 42, 0.95)'
            : isOffline
            ? 'rgba(69, 26, 3, 0.95)'
            : 'rgba(6, 78, 59, 0.95)',
          color: '#f8fafc',
          fontSize: '0.75rem',
          fontWeight: 700,
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
          cursor: 'pointer',
          backdropFilter: 'blur(8px)',
        }}
      >
        <span>{status.sincronizando ? '🔄' : isOffline ? '🔴' : '🟢'}</span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {status.sincronizando
            ? `Sincronizando ${qtdPendentes}...`
            : isOffline
            ? qtdPendentes > 0
              ? `Offline • ${qtdPendentes} pendente(s)`
              : 'Offline'
            : qtdPendentes > 0
            ? `Online • Sincronizando (${qtdPendentes})`
            : 'Online'}
        </span>
      </button>

      {modalAberto && (
        <div
          onClick={() => setModalAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.82)',
            backdropFilter: 'blur(4px)',
            zIndex: 999995,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px',
            boxSizing: 'border-box',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '88vh',
              background: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '14px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              color: '#f8fafc',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7)',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: '0.98rem', color: isOffline ? '#fbbf24' : '#34d399', lineHeight: 1.25 }}>
                  {isOffline ? '🔴 Offline • Central de Sincronização' : '🟢 Online • Central de Sincronização'}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.73rem', color: '#94a3b8', lineHeight: 1.35 }}>
                  {isOffline
                    ? 'Sem conexão com o servidor — seus registros ficam salvos e sobem automaticamente ao reconectar.'
                    : 'Conectado ao servidor — registros sincronizados em tempo real, sem pendências na fila.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#cbd5e1',
                  fontSize: '1rem',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={handleEmitirRelatorioOffline}
                disabled={gerandoPdf || pendentesLista.length === 0}
                style={{
                  padding: '9px 10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.76rem',
                  cursor: gerandoPdf || pendentesLista.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: gerandoPdf || pendentesLista.length === 0 ? 0.55 : 1,
                }}
              >
                {gerandoPdf ? '⏳ Gerando...' : '📄 Relatório PDF'}
              </button>

              <button
                type="button"
                onClick={() => sincronizarFilaOffline({ silencioso: false })}
                disabled={status.sincronizando || qtdPendentes === 0}
                style={{
                  padding: '9px 10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.76rem',
                  cursor: status.sincronizando || qtdPendentes === 0 ? 'not-allowed' : 'pointer',
                  opacity: status.sincronizando || qtdPendentes === 0 ? 0.55 : 1,
                }}
              >
                {status.sincronizando ? '🔄 Enviando...' : `☁️ Sincronizar (${qtdPendentes})`}
              </button>
            </div>

            {/* Cards compactos 100% responsivos para smartphone/tablet (ZERO rolagem horizontal) */}
            <div
              style={{
                overflowY: 'auto',
                overflowX: 'hidden',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                paddingRight: '2px',
              }}
            >
              {pendentesLista.length === 0 ? (
                <div
                  style={{
                    padding: '22px 12px',
                    textAlign: 'center',
                    color: '#94a3b8',
                    fontSize: '0.82rem',
                    background: '#090d16',
                    borderRadius: '8px',
                    border: '1px solid #1e293b',
                  }}
                >
                  ✅ Nenhuma pendência na fila. Tudo sincronizado!
                </div>
              ) : (
                pendentesLista.map((item) => (
                  <div
                    key={item.queueId}
                    style={{
                      background: '#090d16',
                      border: '1px solid #1e293b',
                      borderLeft: '3px solid #f59e0b',
                      borderRadius: '8px',
                      padding: '9px 10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      boxSizing: 'border-box',
                      width: '100%',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.78rem' }}>
                        {item.modulo} • {item.acao}
                      </span>
                      <span
                        style={{
                          padding: '1px 7px',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          background: 'rgba(245, 158, 11, 0.18)',
                          color: '#fbbf24',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                        }}
                      >
                        ⏳ Pendente
                      </span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#e2e8f0', wordBreak: 'break-word' }}>
                      {item.resumo}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.69rem', color: '#94a3b8', flexWrap: 'wrap', gap: '4px' }}>
                      <span>👤 {item.userName} • 🏢 {item.userFilial}</span>
                      <span>🕒 {new Date(item.createdAt).toLocaleString('pt-BR')}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
