// src/components/Modais/ModalPortalWhatsAppWeb.jsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { getUser, isAdmin } from '../../auth/auth';
import { obterSessaoWhatsApp, sincronizarStatusBackend } from '../../services/whatsappWebService';
import { formatarTelefoneExibicao } from '../../services/whatsappNotificationService';

const WHATSAPP_WEB_LOGIN_URL = 'https://web.whatsapp.com/login/';

export function podeAcessarWhatsApp(customUser) {
  const u = customUser || getUser();
  if (!u) return false;
  if (isAdmin(u)) return true;

  const email = String(u.email || '').toLowerCase().trim();
  if (
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com' ||
    email.includes('admin')
  ) {
    return true;
  }

  const perms = Array.isArray(u.permissions) ? u.permissions : [];
  return (
    perms.includes('*') ||
    perms.includes('whatsapp') ||
    perms.includes('whatsapp-central') ||
    perms.includes('recursos-humanos') ||
    perms.includes('rh') ||
    perms.includes('agendamento') ||
    perms.includes('agendamentos') ||
    perms.includes('agenda')
  );
}

export function abrirJanelaPortalWhatsAppWeb() {
  const largura = 1180;
  const altura = 840;
  const esquerda = window.screen.width ? (window.screen.width - largura) / 2 : 100;
  const topo = window.screen.height ? (window.screen.height - altura) / 2 : 50;

  const win = window.open(
    WHATSAPP_WEB_LOGIN_URL,
    'WhatsAppWebPortalDirect',
    `width=${largura},height=${altura},top=${topo},left=${esquerda},menubar=no,toolbar=no,location=yes,status=no,scrollbars=yes,resizable=yes`
  );

  if (win) {
    win.focus();
    toast.success('🌐 Janela Oficial do WhatsApp Web aberta com sucesso!');
  } else {
    // Caso o bloqueador de pop-up bloqueie a janela
    window.open(WHATSAPP_WEB_LOGIN_URL, '_blank');
    toast.info('Abrindo WhatsApp Web em nova aba...');
  }
}

export default function ModalPortalWhatsAppWeb({ isOpen, onClose, onAbrirPareamentoInterno = null }) {
  const [user, setUser] = useState(getUser());
  const [temAcesso, setTemAcesso] = useState(false);
  const [sessao, setSessao] = useState(obterSessaoWhatsApp());

  useEffect(() => {
    if (isOpen) {
      const u = getUser();
      setUser(u);
      const acesso = podeAcessarWhatsApp(u);
      setTemAcesso(acesso);
      setSessao(obterSessaoWhatsApp());

      // Sincroniza status em tempo real com o backend
      sincronizarStatusBackend().then((st) => {
        if (st) setSessao(st);
      }).catch(() => {});
    }
  }, [isOpen]);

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
        className="wpp-portal-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '920px',
          maxHeight: '94vh',
          background: '#0b1120',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 35px rgba(37, 211, 102, 0.25)',
          padding: 0,
          margin: 'auto',
          boxSizing: 'border-box',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #075e54 0%, #128c7e 100%)',
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '50%',
                background: '#25d366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                color: '#fff',
                boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
              }}
            >
              🌐
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                  Portal Oficial WhatsApp Web • Conexão Direta
                </h3>
                <span
                  style={{
                    background: 'rgba(0, 0, 0, 0.35)',
                    color: '#a7f3d0',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: '1px solid rgba(255,255,255,0.15)',
                  }}
                >
                  🔒 web.whatsapp.com/login
                </span>
              </div>
              <p style={{ margin: '3px 0 0', color: 'rgba(255, 255, 255, 0.85)', fontSize: '12.5px' }}>
                Conecte seu WhatsApp de forma oficial, segura e sem erros de leitura de QR Code
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(0, 0, 0, 0.25)',
                border: 'none',
                color: '#ffffff',
                fontSize: '18px',
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* CORPO DO MODAL */}
        <div style={{ flex: 1, padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {!temAcesso ? (
            /* BLOQUEIO DE ACESSO */
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '40px 20px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '56px', marginBottom: '16px' }}>🚫</div>
              <h3 style={{ margin: '0 0 10px', color: '#f87171', fontSize: '20px', fontWeight: 800 }}>
                Acesso Restrito ao Portal do WhatsApp
              </h3>
              <p style={{ margin: 0, maxWidth: '520px', color: '#94a3b8', fontSize: '14px', lineHeight: '1.6' }}>
                Esta função é restrita a <strong>Administradores</strong> e colaboradores com permissão explícita de acesso aos Recursos Humanos e comunicação de WhatsApp.
              </p>
              <div style={{ marginTop: '20px', background: '#1e293b', padding: '12px 18px', borderRadius: '8px', fontSize: '13px', color: '#cbd5e1' }}>
                Usuário atual: <strong>{user?.name || user?.nome || 'Usuário'}</strong> ({user?.email || 'Sem email'})
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{
                  marginTop: '20px',
                  background: '#334155',
                  border: 'none',
                  color: '#fff',
                  padding: '9px 24px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Voltar
              </button>
            </div>
          ) : (
            /* CONTEÚDO PARA QUEM TEM ACESSO */
            <>
              {/* CARD DE STATUS DA SESSÃO */}
              <div
                style={{
                  background: sessao?.conectada
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.08) 100%)'
                    : 'linear-gradient(135deg, rgba(30, 41, 59, 0.8) 0%, rgba(15, 23, 42, 0.9) 100%)',
                  border: `1.5px solid ${sessao?.conectada ? '#10b981' : '#334155'}`,
                  borderRadius: '14px',
                  padding: '20px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '50%',
                      background: sessao?.conectada ? '#10b981' : '#334155',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '26px',
                      boxShadow: sessao?.conectada ? '0 0 16px rgba(16, 185, 129, 0.5)' : 'none',
                    }}
                  >
                    {sessao?.conectada ? '🟢' : '📲'}
                  </div>
                  <div>
                    <span
                      style={{
                        fontSize: '11px',
                        background: sessao?.conectada ? '#059669' : '#475569',
                        color: '#fff',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontWeight: 800,
                      }}
                    >
                      {sessao?.conectada ? 'WHATSAPP CONECTADO NO SISTEMA' : 'AGUARDANDO CONEXÃO DO WHATSAPP'}
                    </span>
                    <h4 style={{ margin: '6px 0 2px', fontSize: '18px', color: '#f8fafc', fontWeight: 800 }}>
                      {sessao?.conectada ? formatarTelefoneExibicao(sessao.numero) : 'Nenhum WhatsApp Conectado'}
                    </h4>
                    <p style={{ margin: 0, fontSize: '12.5px', color: '#94a3b8' }}>
                      {sessao?.conectada
                        ? `${sessao.nomeUsuario || 'Operador'} • Disparos emitidos pelo seu número oficial`
                        : 'Abra a janela oficial abaixo para sincronizar seu WhatsApp'}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={abrirJanelaPortalWhatsAppWeb}
                    style={{
                      background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '12px 22px',
                      borderRadius: '10px',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 16px rgba(37, 211, 102, 0.4)',
                    }}
                  >
                    <span>🚀</span> Abrir Janela do Portal Oficial
                  </button>
                </div>
              </div>

              {/* CARD DE INFORMAÇÃO TÉCNICA E SEGURANÇA */}
              <div
                style={{
                  background: '#070b14',
                  border: '1px solid #1e293b',
                  borderRadius: '14px',
                  padding: '22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '22px' }}>🛡️</span>
                  <h4 style={{ margin: 0, fontSize: '15px', color: '#e2e8f0', fontWeight: 800 }}>
                    Conexão Oficial Autêntica (web.whatsapp.com/login)
                  </h4>
                </div>

                <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', lineHeight: '1.7' }}>
                  Por políticas rígidas de segurança internacional da <strong>Meta / WhatsApp</strong> (cabeçalhos de proteção <code>Content-Security-Policy</code> e <code>X-Frame-Options</code>), a página oficial de login do WhatsApp <strong>não permite ser embutida dentro de quadros (iframes)</strong> de outros sites.
                </p>

                <div
                  style={{
                    background: 'rgba(37, 211, 102, 0.08)',
                    border: '1px solid rgba(37, 211, 102, 0.3)',
                    borderRadius: '10px',
                    padding: '16px',
                  }}
                >
                  <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#25d366', fontWeight: 800 }}>
                    📲 Como conectar em 3 passos simples:
                  </p>
                  <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.8' }}>
                    <li>
                      Clique no botão verde <strong>"Abrir Janela do Portal Oficial"</strong> acima.
                    </li>
                    <li>
                      Uma janela limpa do WhatsApp Web oficial se abrirá na sua tela.
                    </li>
                    <li>
                      No seu celular, vá em <strong>Aparelhos conectados &gt; Conectar um aparelho</strong> e aponte a câmera para o QR Code oficial da janela aberta.
                    </li>
                  </ol>
                </div>
              </div>

              {/* AÇÕES COMPLEMENTARES */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  background: '#111827',
                  border: '1px solid #1e293b',
                  borderRadius: '12px',
                  padding: '16px 20px',
                }}
              >
                <div style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                  💡 <em>Você também pode manter a janela do WhatsApp Web aberta lado a lado enquanto trabalha no sistema.</em>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={abrirJanelaPortalWhatsAppWeb}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '12.5px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>⚡</span> Abrir WhatsApp Web em Nova Janela
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#cbd5e1',
                      padding: '10px 18px',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '12.5px',
                      cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

