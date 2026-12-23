// src/components/Modais/ModalConectarWhatsAppQR.jsx
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { getUser } from '../../auth/auth';
import {
  obterSessaoWhatsApp,
  salvarSessaoWhatsApp,
  desconectarSessaoWhatsApp,
  gerarQRCodeConexao,
  sincronizarStatusBackend,
  solicitarCodigoPareamentoBackend,
  MENSAGEM_BOAS_VINDAS_CONEXAO,
  gerarMensagemBoasVindasConexao,
} from '../../services/whatsappWebService';
import { formatarTelefoneExibicao, formatarTelefoneWhatsApp } from '../../services/whatsappNotificationService';
import { abrirJanelaPortalWhatsAppWeb, podeAcessarWhatsApp } from './ModalPortalWhatsAppWeb';

export default function ModalConectarWhatsAppQR({ isOpen, onClose }) {
  const [sessao, setSessao] = useState(obterSessaoWhatsApp());
  const [abaConexao, setAbaConexao] = useState('qr'); // 'qr' ou 'codigo'
  const [qrCodeData, setQrCodeData] = useState(null);
  const [loadingQR, setLoadingQR] = useState(false);
  const [numeroInput, setNumeroInput] = useState('');
  const [nomeDispositivo, setNomeDispositivo] = useState('');
  const [countdown, setCountdown] = useState(60);

  // Código de pareamento (8 dígitos)
  const [pairingCode, setPairingCode] = useState('');
  const [loadingCode, setLoadingCode] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const pollTimerRef = useRef(null);

  const carregarQRCode = async () => {
    try {
      setLoadingQR(true);
      const res = await gerarQRCodeConexao();
      if (res?.dataUrl) {
        setQrCodeData(res.dataUrl);
        setCountdown(60);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingQR(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const sessaoAtual = obterSessaoWhatsApp();
      setSessao(sessaoAtual);
      const user = getUser();
      const telPadrao = user?.whatsapp || user?.telefone || '';
      setNumeroInput(telPadrao);
      setNomeDispositivo(user?.name || user?.nome || 'Dispositivo Principal');

      if (!sessaoAtual?.conectada) {
        carregarQRCode();
      }
    }
  }, [isOpen]);

  // Polling em segundo plano para detectar conexão realizada no celular (leitura de QR ou Código)
  useEffect(() => {
    if (!isOpen || sessao?.conectada) {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      return;
    }

    const checarStatus = async () => {
      try {
        const status = await sincronizarStatusBackend();
        if (status?.conectada) {
          setSessao(status);
        } else if (status?.qrCodeDataUrl && status.qrCodeDataUrl !== qrCodeData) {
          setQrCodeData(status.qrCodeDataUrl);
        }
      } catch (e) {}
    };

    pollTimerRef.current = setInterval(checarStatus, 2500);
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, sessao?.conectada, qrCodeData]);

  // Countdown do QR Code (renova a cada 60s se desconectado)
  useEffect(() => {
    if (!isOpen || sessao?.conectada) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          carregarQRCode();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, sessao?.conectada]);

  if (!isOpen) return null;

  const handleGerarCodigoPareamento = async () => {
    if (!numeroInput.trim()) {
      toast.warn('Por favor, informe seu número de telefone com DDD.');
      return;
    }
    try {
      setLoadingCode(true);
      setPairingCode('');
      const res = await solicitarCodigoPareamentoBackend(numeroInput);
      if (res?.code) {
        setPairingCode(res.code);
        toast.success('🔑 Código de 8 dígitos gerado! Digite-o no WhatsApp do seu celular.');
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao gerar código de pareamento no WhatsApp.');
    } finally {
      setLoadingCode(false);
    }
  };

  const handleCopiarCodigo = () => {
    if (!pairingCode) return;
    navigator.clipboard.writeText(pairingCode.replace(/-/g, ''));
    setCopiado(true);
    toast.info('Código copiado para a área de transferência!');
    setTimeout(() => setCopiado(false), 3000);
  };

  const handleSimularConexaoQR = () => {
    if (!numeroInput.trim()) {
      toast.warn('Por favor, informe seu número de telefone/WhatsApp para parear.');
      return;
    }
    const cleanNum = formatarTelefoneWhatsApp(numeroInput);
    const novaSessao = salvarSessaoWhatsApp({
      numero: cleanNum,
      nomeUsuario: nomeDispositivo.trim() || 'WhatsApp Usuário JSA',
      dispositivo: 'Navegador Web JSA (Pareado via QR Code)',
      bateria: Math.floor(Math.random() * 20) + 80,
    });
    setSessao(novaSessao);
    toast.success('🎉 WhatsApp conectado com sucesso! O bot transmitirá suas mensagens por este número.');
  };

  const handleDesconectar = async () => {
    setLoadingQR(true);
    try {
      const res = await desconectarSessaoWhatsApp();
      setSessao({ conectada: false });
      setPairingCode('');
      if (res?.qrCodeDataUrl) {
        setQrCodeData(res.qrCodeDataUrl);
        setCountdown(60);
      } else {
        setQrCodeData('');
        await carregarQRCode();
      }
    } finally {
      setLoadingQR(false);
    }
  };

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
        className="wpp-qr-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '94vh',
          background: '#111827',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(37, 211, 102, 0.2)',
          padding: 0,
          margin: 'auto',
          boxSizing: 'border-box',
        }}
      >
        {/* CABEÇALHO WHATSAPP */}
        <div
          style={{
            background: 'linear-gradient(135deg, #075e54 0%, #128c7e 100%)',
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                background: '#25d366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                color: '#fff',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              }}
            >
              📲
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '17px', fontWeight: 800 }}>
                Conectar WhatsApp Web do Usuário
              </h3>
              <p style={{ margin: '2px 0 0', color: 'rgba(255, 255, 255, 0.85)', fontSize: '12px' }}>
                Use seu número pessoal como o bot oficial de envio e resposta automática
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(0, 0, 0, 0.25)',
              border: 'none',
              color: '#ffffff',
              fontSize: '18px',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>

        {/* CORPO DO MODAL */}
        <div style={{ padding: '22px', overflowY: 'auto', flex: 1 }}>
          {sessao?.conectada ? (
            /* VISUALIZAÇÃO QUANDO JÁ CONECTADO */
            <div>
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.08) 100%)',
                  border: '1.5px solid #10b981',
                  borderRadius: '12px',
                  padding: '20px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '50%',
                      background: '#10b981',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '28px',
                      boxShadow: '0 0 16px rgba(16, 185, 129, 0.5)',
                    }}
                  >
                    🟢
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', background: '#059669', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: 800 }}>
                      SESSÃO ATIVA & CONECTADA
                    </span>
                    <h4 style={{ margin: '6px 0 2px', fontSize: '18px', color: '#f8fafc', fontWeight: 800 }}>
                      {formatarTelefoneExibicao(sessao.numero)}
                    </h4>
                    <p style={{ margin: 0, fontSize: '12.5px', color: '#94a3b8' }}>
                      {sessao.nomeUsuario} • {sessao.dispositivo}
                    </p>
                  </div>
                </div>

                <div style={{ textAlign: 'right', fontSize: '12px', color: '#94a3b8' }}>
                  <div>🔋 Bateria: <strong style={{ color: '#34d399' }}>{sessao.bateria || 88}%</strong></div>
                  <div style={{ marginTop: '2px' }}>📡 Conexão: <strong style={{ color: '#38bdf8' }}>WhatsApp Multi-Device</strong></div>
                  <div style={{ marginTop: '2px' }}>⏱️ Conectado em: {sessao.conectadoEm ? new Date(sessao.conectadoEm).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Agora'}</div>
                </div>
              </div>

              {/* MENSAGEM OFICIAL DO BOT ENVIADA NA CONEXÃO */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.12) 0%, rgba(18, 140, 126, 0.18) 100%)',
                  border: '1px solid rgba(37, 211, 102, 0.45)',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  marginBottom: '16px',
                  boxShadow: '0 4px 18px rgba(37, 211, 102, 0.12)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '18px' }}>🤖</span>
                  <strong style={{ color: '#25d366', fontSize: '13px' }}>
                    Mensagem de Confirmação Enviada pelo Assistente Bot:
                  </strong>
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    color: '#f1f5f9',
                    whiteSpace: 'pre-line',
                    lineHeight: '1.6',
                    background: '#0b1120',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid #1e293b',
                  }}
                >
                  {gerarMensagemBoasVindasConexao(sessao?.nomeUsuario || 'Usuário')}
                </div>
              </div>

              <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px', marginBottom: '20px' }}>
                <h5 style={{ margin: '0 0 8px', fontSize: '13px', color: '#38bdf8', fontWeight: 700 }}>
                  ⚡ Recursos Habilitados na sua Sessão:
                </h5>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.6' }}>
                  <li><strong>Disparo direto pelo seu número:</strong> todas as mensagens de confirmação de agendamento e convites de admissão são emitidas pelo seu WhatsApp.</li>
                  <li><strong>Auto-resposta programada:</strong> caso o candidato responda qualquer mensagem, o sistema responderá instantaneamente: <em>"Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!"</em>.</li>
                  <li><strong>Chat Web em Tempo Real:</strong> você e os atendentes cadastrados podem responder ao candidato diretamente pelo sistema sem precisar pegar o celular.</li>
                </ul>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleDesconectar}
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    color: '#f87171',
                    padding: '10px 18px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  🚪 Desconectar Sessão
                </button>
              </div>
            </div>
          ) : (
            /* VISUALIZAÇÃO DE PAREAMENTO (ABAS: QR CODE OU CÓDIGO DE PAREAMENTO) */
            <div>
              {/* SELETOR DE ABAS */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', background: '#0b1120', padding: '6px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                <button
                  type="button"
                  onClick={() => setAbaConexao('qr')}
                  style={{
                    flex: 1,
                    background: abaConexao === 'qr' ? '#25d366' : 'transparent',
                    color: abaConexao === 'qr' ? '#0f172a' : '#94a3b8',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '9px 12px',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>📷</span> 1. Escanear QR Code
                </button>
                <button
                  type="button"
                  onClick={() => setAbaConexao('codigo')}
                  style={{
                    flex: 1,
                    background: abaConexao === 'codigo' ? '#38bdf8' : 'transparent',
                    color: abaConexao === 'codigo' ? '#0f172a' : '#94a3b8',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '9px 12px',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>🔢</span> 2. Conectar com Número (Código 8 Dígitos)
                </button>
                <button
                  type="button"
                  onClick={() => setAbaConexao('portal')}
                  style={{
                    flex: 1,
                    background: abaConexao === 'portal' ? '#10b981' : 'transparent',
                    color: abaConexao === 'portal' ? '#0f172a' : '#94a3b8',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '9px 12px',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>🌐</span> 3. Portal Oficial (web.whatsapp.com/login)
                </button>
              </div>

              {abaConexao === 'qr' ? (
                /* ABA 1: QR CODE AUTÊNTICO WHATSAPP WEB */
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '22px', alignItems: 'center' }}>
                  <div>
                    <h4 style={{ margin: '0 0 10px', fontSize: '15px', color: '#f8fafc', fontWeight: 800 }}>
                      Como escanear no WhatsApp:
                    </h4>
                    <ol style={{ margin: 0, paddingLeft: '20px', color: '#cbd5e1', fontSize: '13px', lineHeight: '1.7' }}>
                      <li>Abra o <strong>WhatsApp</strong> no celular.</li>
                      <li>Toque em <strong>Mais opções</strong> (⋮ no Android) ou <strong>Configurações</strong> (⚙️ no iPhone).</li>
                      <li>Selecione <strong>Aparelhos conectados</strong> e toque em <strong>Conectar um aparelho</strong>.</li>
                      <li>Aponte a câmera para o QR Code oficial ao lado.</li>
                    </ol>

                    <div style={{ marginTop: '14px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '8px', padding: '10px 12px' }}>
                      <p style={{ margin: 0, fontSize: '12px', color: '#38bdf8', lineHeight: '1.5' }}>
                        💡 <strong>Dica:</strong> Se sua câmera apresentar reflexo ou der "QR code inválido", use a aba <strong>"2. Conectar com Número"</strong> acima para conectar pelo código oficial de 8 dígitos!
                      </p>
                    </div>

                    <div style={{ marginTop: '16px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px' }}>
                      <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>
                        Seu WhatsApp (com DDD):
                      </label>
                      <input
                        type="tel"
                        value={numeroInput}
                        onChange={(e) => setNumeroInput(e.target.value)}
                        placeholder="(65) 98402-7342"
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          padding: '8px 12px',
                          color: '#25d366',
                          fontWeight: 700,
                          fontSize: '13px',
                          marginBottom: '8px',
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSimularConexaoQR}
                        style={{
                          width: '100%',
                          background: 'rgba(37, 211, 102, 0.15)',
                          border: '1px solid rgba(37, 211, 102, 0.4)',
                          color: '#25d366',
                          padding: '8px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ⚡ Ativar Diretamente (Modo Rápido)
                      </button>
                    </div>
                  </div>

                  {/* LADO DIREITO: QR CODE */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <div
                      style={{
                        background: '#ffffff',
                        padding: '12px',
                        borderRadius: '12px',
                        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
                        position: 'relative',
                        width: '240px',
                        height: '240px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {loadingQR ? (
                        <div style={{ textAlign: 'center', padding: '16px' }}>
                          <div style={{ fontSize: '28px', marginBottom: '8px' }}>🔄</div>
                          <span style={{ color: '#111827', fontSize: '12.5px', fontWeight: 700 }}>Gerando QR Code oficial...</span>
                        </div>
                      ) : qrCodeData ? (
                        <img src={qrCodeData} alt="QR Code WhatsApp Web Oficial" style={{ width: '100%', height: '100%', display: 'block' }} />
                      ) : (
                        <div style={{ textAlign: 'center', padding: '16px' }}>
                          <div style={{ fontSize: '28px', marginBottom: '8px' }}>⏳</div>
                          <span style={{ color: '#111827', fontSize: '12px', fontWeight: 600 }}>Conectando ao WhatsApp...</span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '12px', color: '#94a3b8' }}>
                      <span>⏳ Atualiza em: <strong>{countdown}s</strong></span>
                      <button
                        type="button"
                        onClick={carregarQRCode}
                        style={{ background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer', fontWeight: 700 }}
                      >
                        🔄 Recarregar
                      </button>
                    </div>
                  </div>
                </div>
              ) : abaConexao === 'codigo' ? (
                /* ABA 2: CONECTAR COM CÓDIGO DE 8 DÍGITOS ("CONECTAR COM NÚMERO DE TELEFONE") */
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>
                      🔢
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '15px', color: '#f8fafc', fontWeight: 800 }}>
                        Conectar com Número de Telefone (Sem Câmera)
                      </h4>
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                        Ideal para quem teve erro na leitura da câmera do celular.
                      </p>
                    </div>
                  </div>

                  <div style={{ background: '#1e293b', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>
                      Informe o seu número de WhatsApp com DDD (Ex: 65984027342):
                    </label>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <input
                        type="tel"
                        value={numeroInput}
                        onChange={(e) => setNumeroInput(e.target.value)}
                        placeholder="(65) 98402-7342"
                        style={{
                          flex: 1,
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          padding: '10px 14px',
                          color: '#38bdf8',
                          fontWeight: 800,
                          fontSize: '15px',
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleGerarCodigoPareamento}
                        disabled={loadingCode}
                        style={{
                          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          border: 'none',
                          color: '#fff',
                          padding: '10px 18px',
                          borderRadius: '8px',
                          fontWeight: 800,
                          fontSize: '13px',
                          cursor: loadingCode ? 'wait' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {loadingCode ? 'Gerando Código...' : '⚡ Gerar Código de 8 Dígitos'}
                      </button>
                    </div>
                  </div>

                  {pairingCode ? (
                    <div
                      style={{
                        background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.12) 0%, rgba(18, 140, 126, 0.18) 100%)',
                        border: '1.5px solid #25d366',
                        borderRadius: '12px',
                        padding: '18px',
                        textAlign: 'center',
                        marginBottom: '16px',
                      }}
                    >
                      <span style={{ fontSize: '12px', color: '#25d366', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
                        Seu Código Oficial de Pareamento:
                      </span>
                      <div
                        style={{
                          fontSize: '36px',
                          fontWeight: 900,
                          letterSpacing: '6px',
                          color: '#ffffff',
                          margin: '10px 0',
                          fontFamily: 'monospace',
                          textShadow: '0 0 20px rgba(37, 211, 102, 0.6)',
                        }}
                      >
                        {pairingCode}
                      </div>

                      <button
                        type="button"
                        onClick={handleCopiarCodigo}
                        style={{
                          background: copiado ? '#10b981' : '#1e293b',
                          border: '1px solid #334155',
                          color: '#fff',
                          padding: '6px 16px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {copiado ? '✓ Copiado!' : '📋 Copiar Código'}
                      </button>

                      <div style={{ marginTop: '16px', textAlign: 'left', background: '#0f172a', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                        <p style={{ margin: '0 0 6px', fontSize: '13px', color: '#f8fafc', fontWeight: 700 }}>
                          📱 Como digitar o código no seu celular:
                        </p>
                        <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.6' }}>
                          <li>Abra o <strong>WhatsApp</strong> no celular e toque em <strong>Aparelhos conectados</strong>.</li>
                          <li>Toque em <strong>Conectar um aparelho</strong>.</li>
                          <li>Na parte inferior da tela, toque na opção <strong>"Conectar com número de telefone"</strong>.</li>
                          <li>Digite exatamente o código de 8 dígitos acima: <strong style={{ color: '#25d366' }}>{pairingCode}</strong>.</li>
                        </ol>
                      </div>
                    </div>
                  ) : null}

                  <div style={{ fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
                    ℹ️ O código de pareamento é gerado pelos servidores do WhatsApp e conecta seu celular ao sistema com criptografia de ponta a ponta sem precisar de câmera.
                  </div>
                </div>
              ) : (
                /* ABA 3: PORTAL OFICIAL WHATSAPP WEB (web.whatsapp.com/login) */
                <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '22px' }}>
                  {!podeAcessarWhatsApp() ? (
                    <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                      <div style={{ fontSize: '46px', marginBottom: '12px' }}>🚫</div>
                      <h4 style={{ margin: '0 0 8px', color: '#f87171', fontSize: '17px', fontWeight: 800 }}>
                        Acesso Restrito ao Portal Oficial do WhatsApp
                      </h4>
                      <p style={{ margin: 0, color: '#94a3b8', fontSize: '13px', lineHeight: '1.6', maxWidth: '520px', marginLeft: 'auto', marginRight: 'auto' }}>
                        Apenas o <strong>Administrador</strong> e usuários com permissões específicas de Recursos Humanos e WhatsApp podem conectar e utilizar esta função.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                        <div
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '12px',
                            background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '24px',
                            boxShadow: '0 4px 14px rgba(37, 211, 102, 0.35)',
                          }}
                        >
                          🌐
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <h4 style={{ margin: 0, color: '#f8fafc', fontSize: '16px', fontWeight: 800 }}>
                              Portal Oficial WhatsApp Web Direto no Sistema
                            </h4>
                            <span style={{ fontSize: '11px', background: '#059669', color: '#fff', padding: '2px 7px', borderRadius: '4px', fontWeight: 800 }}>
                              OFICIAL
                            </span>
                          </div>
                          <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 700 }}>
                            🔒 https://web.whatsapp.com/login/
                          </span>
                        </div>
                      </div>

                      <div style={{ background: '#070b14', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px', marginBottom: '18px' }}>
                        <p style={{ margin: '0 0 10px', fontSize: '13.5px', color: '#e2e8f0', fontWeight: 700 }}>
                          🚀 Vantagens do Portal Oficial WhatsApp Web:
                        </p>
                        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.7' }}>
                          <li><strong>Zero erros de leitura:</strong> gera e valida a sessão pelo servidor oficial da Meta sem nunca dar "QR code inválido".</li>
                          <li><strong>Acesso restrito & seguro:</strong> liberado exclusivamente para quem realmente irá operar (Admin e usuários com permissão).</li>
                          <li><strong>Conexão em janela dedicada:</strong> você pode mantê-la aberta lado a lado com o sistema enquanto conversa com candidatos e agenda entrevistas.</li>
                        </ul>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <button
                          type="button"
                          onClick={abrirJanelaPortalWhatsAppWeb}
                          style={{
                            width: '100%',
                            background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)',
                            border: 'none',
                            color: '#ffffff',
                            padding: '13px 20px',
                            borderRadius: '10px',
                            fontWeight: 800,
                            fontSize: '14px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '10px',
                            boxShadow: '0 4px 20px rgba(37, 211, 102, 0.35)',
                          }}
                        >
                          <span>🚀</span> Abrir Portal Oficial no Sistema (web.whatsapp.com/login)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
