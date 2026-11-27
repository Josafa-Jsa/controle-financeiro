// src/components/Modais/ModalEnviarWhatsApp.jsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
  formatarTelefoneExibicao,
  gerarLinkWhatsApp,
  dispararEnvioWhatsApp,
  templateConfirmacaoEntrevista,
  templateCandidatoApto,
  templateLembreteEntrevista,
  templateSolicitacaoDocumentos,
  templateComprovanteTecnico,
} from '../../services/whatsappNotificationService';
import {
  registrarMensagemEnviadaBot,
  enviarMensagemWhatsAppReal,
} from '../../services/whatsappWebService';

export default function ModalEnviarWhatsApp({
  isOpen,
  onClose,
  destinatario,
  tipoInicial = 'entrevista',
}) {
  const [tipoMensagem, setTipoMensagem] = useState(tipoInicial);
  const [telefone, setTelefone] = useState('');
  const [mensagemTexto, setMensagemTexto] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (isOpen && destinatario) {
      const tel = destinatario.clienteTelefone || destinatario.telefone || destinatario.telefoneCandidato || '';
      setTelefone(tel);

      // Define tipo inicial adequado (prioriza o tipo solicitado, padrão 'entrevista')
      const tipo = tipoInicial || 'entrevista';
      setTipoMensagem(tipo);
      gerarTextoPorTipo(tipo, destinatario);
    }
  }, [isOpen, destinatario, tipoInicial]);

  if (!isOpen || !destinatario) return null;

  const nomeExibicao = destinatario.nomeCandidato || destinatario.clienteNome || destinatario.nome || 'Candidato(a)';
  const cargoExibicao = destinatario.cargoPretendido || destinatario.cargo || destinatario.servicoTipo || 'Entrevista';
  const filialExibicao = destinatario.filial || 'Matriz';

  function gerarTextoPorTipo(tipo, objDestinatario = destinatario) {
    let msg = '';
    switch (tipo) {
      case 'apto':
        msg = templateCandidatoApto(objDestinatario);
        break;
      case 'lembrete':
        msg = templateLembreteEntrevista(objDestinatario);
        break;
      case 'documentos':
        msg = templateSolicitacaoDocumentos(objDestinatario);
        break;
      case 'comprovante':
        msg = templateComprovanteTecnico(objDestinatario);
        break;
      case 'entrevista':
      default:
        msg = templateConfirmacaoEntrevista(objDestinatario);
        break;
    }
    setMensagemTexto(msg);
  }

  const handleTrocarTipo = (novoTipo) => {
    setTipoMensagem(novoTipo);
    gerarTextoPorTipo(novoTipo);
  };

  const handleEnviar = () => {
    if (!telefone.trim()) {
      toast.warn('Por favor, informe o número de telefone/WhatsApp do destinatário.');
      return;
    }
    // 1. Registra no histórico de conversas do sistema sem disparo duplicado
    registrarMensagemEnviadaBot(
      telefone,
      mensagemTexto,
      {
        nome: nomeExibicao,
        cargo: cargoExibicao,
        filial: filialExibicao,
        candidatoApto: destinatario?.candidatoApto,
        dispararReal: false,
      },
      false
    );

    // 2. Dispara envio real pelo WhatsApp conectado (com deduplicação nativa)
    enviarMensagemWhatsAppReal(telefone, mensagemTexto);

    // 3. Dispara abertura e feedback
    const sucesso = dispararEnvioWhatsApp(telefone, mensagemTexto, nomeExibicao);
    if (sucesso) {
      onClose();
    }
  };

  const handleCopiar = () => {
    navigator.clipboard.writeText(mensagemTexto);
    setCopiado(true);
    toast.info('Mensagem copiada para a área de transferência!');
    setTimeout(() => setCopiado(false), 2500);
  };

  const modalContent = (
    <div
      className="modal-backdrop modal-whatsapp-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999999,
        padding: '16px',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="modal-card modal-whatsapp-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '92vh',
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7), 0 0 30px rgba(37, 211, 102, 0.15)',
        }}
      >
        {/* CABEÇALHO COM TEMA WHATSAPP */}
        <div
          style={{
            background: 'linear-gradient(135deg, #075e54 0%, #128c7e 100%)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: '#25d366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                color: '#ffffff',
                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
              }}
            >
              💬
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '16px', fontWeight: 800 }}>
                Notificação WhatsApp • Assistente JSA
              </h3>
              <p style={{ margin: '2px 0 0', color: 'rgba(255, 255, 255, 0.85)', fontSize: '12px' }}>
                Envio direto e formatado para o candidato ou cliente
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
        <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
          {/* CARD DO DESTINATÁRIO */}
          <div
            style={{
              background: '#111827',
              border: '1px solid #1e293b',
              borderRadius: '12px',
              padding: '14px 16px',
              marginBottom: '18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '15px', fontWeight: 800, color: '#f8fafc' }}>
                  {nomeExibicao}
                </span>
                {destinatario.candidatoApto && (
                  <span
                    style={{
                      fontSize: '10px',
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#34d399',
                      border: '1px solid #10b981',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 800,
                    }}
                  >
                    APTO
                  </span>
                )}
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                Vaga/Serviço: <strong style={{ color: '#cbd5e1' }}>{cargoExibicao}</strong> • Filial: <strong style={{ color: '#cbd5e1' }}>{filialExibicao}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Número:</span>
              <input
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  padding: '6px 10px',
                  color: '#25d366',
                  fontWeight: 700,
                  fontSize: '13px',
                  width: '160px',
                }}
              />
            </div>
          </div>

          {/* SELETOR DE MODELOS DE MENSAGEM */}
          <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px' }}>
            Selecione o Modelo da Mensagem:
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
            <button
              type="button"
              onClick={() => handleTrocarTipo('entrevista')}
              style={{
                background: tipoMensagem === 'entrevista' ? '#0284c7' : '#1e293b',
                color: tipoMensagem === 'entrevista' ? '#ffffff' : '#cbd5e1',
                border: `1px solid ${tipoMensagem === 'entrevista' ? '#38bdf8' : '#334155'}`,
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📅 Confirmação de Entrevista
            </button>

            <button
              type="button"
              onClick={() => handleTrocarTipo('apto')}
              style={{
                background: tipoMensagem === 'apto' ? '#059669' : '#1e293b',
                color: tipoMensagem === 'apto' ? '#ffffff' : '#cbd5e1',
                border: `1px solid ${tipoMensagem === 'apto' ? '#34d399' : '#334155'}`,
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🌟 Candidato Apto (Contratação)
            </button>

            <button
              type="button"
              onClick={() => handleTrocarTipo('lembrete')}
              style={{
                background: tipoMensagem === 'lembrete' ? '#d97706' : '#1e293b',
                color: tipoMensagem === 'lembrete' ? '#ffffff' : '#cbd5e1',
                border: `1px solid ${tipoMensagem === 'lembrete' ? '#fbbf24' : '#334155'}`,
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ⏰ Lembrete de Entrevista
            </button>

            <button
              type="button"
              onClick={() => handleTrocarTipo('documentos')}
              style={{
                background: tipoMensagem === 'documentos' ? '#7c3aed' : '#1e293b',
                color: tipoMensagem === 'documentos' ? '#ffffff' : '#cbd5e1',
                border: `1px solid ${tipoMensagem === 'documentos' ? '#a78bfa' : '#334155'}`,
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📎 Solicitar Documentos
            </button>

            <button
              type="button"
              onClick={() => handleTrocarTipo('comprovante')}
              style={{
                background: tipoMensagem === 'comprovante' ? '#334155' : '#1e293b',
                color: tipoMensagem === 'comprovante' ? '#ffffff' : '#cbd5e1',
                border: '1px solid #475569',
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🔧 Comprovante Geral
            </button>
          </div>

          {/* ÁREA DE TEXTO DA MENSAGEM */}
          <div style={{ marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                Texto da Mensagem (Você pode editar antes de enviar):
              </label>
              <button
                type="button"
                onClick={handleCopiar}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: copiado ? '#34d399' : '#38bdf8',
                  fontSize: '12px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                {copiado ? '✔ Copiado!' : '📋 Copiar Texto'}
              </button>
            </div>

            <textarea
              rows={9}
              value={mensagemTexto}
              onChange={(e) => setMensagemTexto(e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                background: '#0a0f1d',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '12px 14px',
                color: '#f8fafc',
                fontSize: '13px',
                lineHeight: '1.5',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </div>
        </div>

        {/* RODAPÉ DE AÇÕES */}
        <div
          style={{
            background: '#0b1120',
            borderTop: '1px solid #1e293b',
            padding: '14px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#cbd5e1',
              padding: '9px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={handleCopiar}
              style={{
                background: '#1e293b',
                border: '1px solid #38bdf8',
                color: '#38bdf8',
                padding: '9px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📋 Copiar
            </button>

            <button
              type="button"
              onClick={handleEnviar}
              style={{
                background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)',
                border: '1px solid #25d366',
                color: '#ffffff',
                padding: '9px 20px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(37, 211, 102, 0.4)',
              }}
            >
              <span>📲</span> Enviar no WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

