// src/components/Modais/ModalChatWhatsAppCandidato.jsx
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
  obterConversaCandidato,
  enviarMensagemAtendente,
  receberMensagemCandidato,
  listarAtendentes,
  atribuirAtendenteConversa,
  marcarConversaComoLida,
  obterSessaoWhatsApp,
  obterNomeUsuarioAtual,
  normalizarTelefoneKey,
  sincronizarConversasBackend,
} from '../../services/whatsappWebService';
import { formatarTelefoneExibicao } from '../../services/whatsappNotificationService';
import ModalGestaoAtendentes from './ModalGestaoAtendentes';
import ModalConectarWhatsAppQR from './ModalConectarWhatsAppQR';

export default function ModalChatWhatsAppCandidato({
  isOpen,
  onClose,
  candidato,
}) {
  const [conversa, setConversa] = useState(null);
  const [inputTexto, setInputTexto] = useState('');
  const [atendentes, setAtendentes] = useState([]);
  const [atendenteSelecionado, setAtendenteSelecionado] = useState(null);
  const [modalAtendentesOpen, setModalAtendentesOpen] = useState(false);
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [sessao, setSessao] = useState(obterSessaoWhatsApp());

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const carregarConversa = () => {
    if (!candidato) return;
    const tel = candidato.clienteTelefone || candidato.telefone || candidato.telefoneCandidato || '';
    if (!tel) return;

    const conv = obterConversaCandidato(tel, {
      nome: candidato.clienteNome || candidato.nome || candidato.nomeCandidato,
      cargo: candidato.cargoPretendido || candidato.servicoTipo || 'Entrevista',
      filial: candidato.filial || 'Matriz',
      candidatoApto: candidato.candidatoApto,
    });
    setConversa({ ...conv });
    marcarConversaComoLida(tel);
  };

  useEffect(() => {
    if (isOpen && candidato) {
      carregarConversa();
      const listaAtd = listarAtendentes();
      setAtendentes(listaAtd);
      if (listaAtd.length > 0 && !atendenteSelecionado) {
        setAtendenteSelecionado(listaAtd[0]);
      }
      setSessao(obterSessaoWhatsApp());
    }
  }, [isOpen, candidato]);

  // Listener para atualizações em tempo real com auto-sync periódico enquanto aberto
  useEffect(() => {
    if (!isOpen || !candidato) return;

    const handleAtualizacao = (e) => {
      const telAtual = candidato?.clienteTelefone || candidato?.telefone || candidato?.telefoneCandidato || '';
      if (!telAtual) return;
      const keyModal = normalizarTelefoneKey(telAtual);
      const keyEvento = e?.detail?.telefone ? normalizarTelefoneKey(e.detail.telefone) : '';

      // Se for atualização global ou se coincidir com o candidato do modal (chave ou últimos 8 dígitos)
      if (!keyEvento || keyEvento === keyModal || keyEvento.slice(-8) === keyModal.slice(-8)) {
        carregarConversa();
      }
    };

    window.addEventListener('jsa:whatsapp_mensagem_enviada', handleAtualizacao);
    window.addEventListener('jsa:whatsapp_mensagem_recebida', handleAtualizacao);
    window.addEventListener('jsa:whatsapp_conversas_atualizadas', handleAtualizacao);

    // Polling ativo a cada 2.5s para sincronizar mensagens novas do WhatsApp e do celular
    const syncInterval = setInterval(() => {
      sincronizarConversasBackend().then(() => {
        carregarConversa();
      }).catch(() => {});
    }, 2500);

    return () => {
      clearInterval(syncInterval);
      window.removeEventListener('jsa:whatsapp_mensagem_enviada', handleAtualizacao);
      window.removeEventListener('jsa:whatsapp_mensagem_recebida', handleAtualizacao);
      window.removeEventListener('jsa:whatsapp_conversas_atualizadas', handleAtualizacao);
    };
  }, [isOpen, candidato]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversa?.mensagens]);

  if (!isOpen || !candidato) return null;

  const nomeCandidato =
    candidato.clienteNome || candidato.nome || candidato.nomeCandidato || 'Candidato(a)';
  const telCandidato =
    candidato.clienteTelefone || candidato.telefone || candidato.telefoneCandidato || '';
  const cargoCandidato =
    candidato.cargoPretendido || candidato.servicoTipo || 'Processo Seletivo';
  const filialCandidato = candidato.filial || 'Matriz';

  const handleEnviarMensagem = (e) => {
    e?.preventDefault();
    if (!inputTexto.trim()) return;

    enviarMensagemAtendente(telCandidato, inputTexto, atendenteSelecionado);
    setInputTexto('');
    carregarConversa();
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // Simular Resposta do Candidato para demonstração e teste do fluxo em tempo real
  const handleSimularRespostaCandidato = (textoPersonalizado = null) => {
    const respostasExemplo = [
      'Olá, recebi o agendamento! Que horas devo comparecer e com quais documentos?',
      'Bom dia, confirmo minha presença na entrevista!',
      'Tenho uma dúvida sobre a vaga e o horário de trabalho.',
      'Documentos anexados com sucesso no link seguro.',
    ];
    const textoMsg =
      textoPersonalizado ||
      respostasExemplo[Math.floor(Math.random() * respostasExemplo.length)];

    receberMensagemCandidato(telCandidato, textoMsg, {
      nome: nomeCandidato,
      cargo: cargoCandidato,
      filial: filialCandidato,
      candidatoApto: candidato.candidatoApto,
    });

    carregarConversa();
  };

  const handleMudarAtendente = (atdId) => {
    const atd = atendentes.find((a) => String(a.id) === String(atdId));
    if (atd) {
      setAtendenteSelecionado(atd);
      atribuirAtendenteConversa(telCandidato, atd);
      carregarConversa();
      toast.info(`Atendimento transferido para "${atd.nome}".`);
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
        className="wpp-chat-candidato-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '900px',
          height: 'min(780px, 94vh)',
          maxHeight: '94vh',
          background: '#0b141a',
          border: '1px solid #1f2c34',
          borderRadius: '16px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 40px rgba(37, 211, 102, 0.2)',
          padding: 0,
          margin: 'auto',
          boxSizing: 'border-box',
        }}
      >
        {/* BARRA SUPERIOR ESTILO WHATSAPP WEB */}
        <div
          style={{
            background: '#202c33',
            borderBottom: '1px solid #2a3942',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          {/* IDENTIFICAÇÃO DO CANDIDATO */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: '#128c7e',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '18px',
                position: 'relative',
              }}
            >
              {String(nomeCandidato || 'C').charAt(0).toUpperCase()}
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  background: '#25d366',
                  border: '2px solid #202c33',
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, color: '#e9edef', fontSize: '15px', fontWeight: 800 }}>
                  {nomeCandidato}
                </h3>
                {candidato.candidatoApto && (
                  <span
                    style={{
                      fontSize: '10px',
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#34d399',
                      border: '1px solid #10b981',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontWeight: 800,
                    }}
                  >
                    APTO
                  </span>
                )}
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '2px 7px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    background:
                      conversa?.status === 'aguardando_atendente'
                        ? 'rgba(251, 191, 36, 0.2)'
                        : 'rgba(56, 189, 248, 0.2)',
                    color:
                      conversa?.status === 'aguardando_atendente'
                        ? '#fbbf24'
                        : '#38bdf8',
                    border: `1px solid ${
                      conversa?.status === 'aguardando_atendente'
                        ? '#f59e0b'
                        : '#38bdf8'
                    }`,
                  }}
                >
                  {conversa?.status === 'aguardando_atendente'
                    ? '⚠️ Aguardando Atendente'
                    : '🟢 Em Atendimento'}
                </span>
              </div>

              <div style={{ fontSize: '12px', color: '#8696a0', marginTop: '2px' }}>
                {formatarTelefoneExibicao(telCandidato)} • {cargoCandidato} ({filialCandidato})
              </div>
            </div>
          </div>

          {/* CONTROLES DO ATENDENTE & FERRAMENTAS */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* Indicador de Sessão QR */}
            <button
              type="button"
              onClick={() => setModalConectarQROpen(true)}
              style={{
                background: sessao?.conectada ? 'rgba(37, 211, 102, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${sessao?.conectada ? '#25d366' : '#ef4444'}`,
                color: sessao?.conectada ? '#25d366' : '#f87171',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title="Status da conexão WhatsApp Web via QR Code"
            >
              {sessao?.conectada ? '🟢 Web Pareado' : '⚪ Conectar QR Code'}
            </button>

            {/* Seletor de Atendente Responsável */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11.5px', color: '#8696a0' }}>Atendente:</span>
              <select
                value={atendenteSelecionado?.id || ''}
                onChange={(e) => handleMudarAtendente(e.target.value)}
                style={{
                  background: '#111b21',
                  border: '1px solid #2a3942',
                  color: '#e9edef',
                  borderRadius: '6px',
                  padding: '5px 8px',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {atendentes.map((atd) => (
                  <option key={atd.id} value={atd.id}>
                    {atd.nome} ({atd.departamento})
                  </option>
                ))}
              </select>
            </div>

            {/* Gerenciar Atendentes */}
            <button
              type="button"
              onClick={() => setModalAtendentesOpen(true)}
              style={{
                background: '#111b21',
                border: '1px solid #2a3942',
                color: '#38bdf8',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title="Cadastrar e gerenciar atendentes"
            >
              👥 Atendentes
            </button>

            {/* Botão de Teste: Simular Resposta do Candidato */}
            <button
              type="button"
              onClick={() => handleSimularRespostaCandidato()}
              style={{
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.2) 100%)',
                border: '1px solid #f59e0b',
                color: '#fbbf24',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title="Simular candidato respondendo para acionar o bot auto-transfer"
            >
              🧪 Simular Resposta
            </button>

            {/* Fechar */}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#8696a0',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0 4px',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ÁREA DE MENSAGENS COM FUNDO WHATSAPP */}
        <div
          style={{
            flex: 1,
            padding: '16px 24px',
            overflowY: 'auto',
            background: '#0b141a',
            backgroundImage:
              'radial-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 0)',
            backgroundSize: '24px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          {/* AVISO DE CRIPTOGRAFIA / TRANSMISSÃO WEB */}
          <div style={{ textAlign: 'center', margin: '6px 0 10px' }}>
            <span
              style={{
                background: '#182229',
                color: '#8696a0',
                fontSize: '11px',
                padding: '5px 12px',
                borderRadius: '8px',
                border: '1px solid #222e35',
                display: 'inline-block',
              }}
            >
              🔒 As mensagens são sincronizadas em tempo real via Sessão Web • {sessao?.numero ? `Disparado por: ${formatarTelefoneExibicao(sessao.numero)}` : 'Dispositivo Pareado'}
            </span>
          </div>

          {/* LISTA DE MENSAGENS */}
          {conversa?.mensagens && conversa.mensagens.length > 0 ? (
            conversa.mensagens.map((msg) => {
              const isMe = msg.remetente === 'atendente';
              const isBot = msg.remetente === 'bot' || msg.tipo === 'bot_auto_transfer';
              const isCandidato = msg.remetente === 'candidato';

              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                    marginBottom: '4px',
                  }}
                >
                  <div
                    style={{
                      maxWidth: '75%',
                      minWidth: '160px',
                      background: isMe
                        ? '#005c4b'
                        : isBot
                        ? '#182229'
                        : '#202c33',
                      color: '#e9edef',
                      padding: '8px 12px',
                      borderRadius: isMe
                        ? '10px 10px 2px 10px'
                        : '10px 10px 10px 2px',
                      border: isBot && msg.tipo === 'bot_auto_transfer'
                        ? '1px solid #25d366'
                        : '1px solid rgba(255, 255, 255, 0.05)',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
                      position: 'relative',
                    }}
                  >
                    {/* CABEÇALHO DO BALÃO */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '4px',
                        fontSize: '11px',
                        fontWeight: 700,
                      }}
                    >
                      {isBot ? (
                        <span style={{ color: '#25d366', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span>🤖</span>
                          <span>{msg.tipo === 'bot_auto_transfer' ? 'Assistente JSA (Auto-Transferência)' : 'Assistente JSA (Bot)'}</span>
                        </span>
                      ) : isMe ? (
                        <span style={{ color: '#38bdf8' }}>
                          👤 {(msg.atendenteNome === 'Recursos Humanos Central' || msg.atendenteNome === 'Recursos Humanos' || msg.atendenteNome === 'Atendente RH') ? (obterNomeUsuarioAtual() || msg.atendenteNome) : (msg.atendenteNome || 'Atendente')}
                        </span>
                      ) : (
                        <span style={{ color: '#53bdeb' }}>
                          👤 {nomeCandidato}
                        </span>
                      )}
                    </div>

                    {/* TEXTO DA MENSAGEM */}
                    <div
                      style={{
                        fontSize: '13px',
                        lineHeight: '1.45',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {msg.texto}
                    </div>

                    {/* HORÁRIO E STATUS */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '4px',
                        fontSize: '10px',
                        color: '#8696a0',
                        marginTop: '4px',
                      }}
                    >
                      <span>{msg.horario}</span>
                      {isMe && (
                        msg.status === 'falha' ? (
                          <span title="Falha no envio" style={{ color: '#ef4444', fontSize: '11px' }}>⚠️</span>
                        ) : (
                          <span style={{ color: msg.status === 'lido' ? '#53bdeb' : '#8696a0' }}>✔✔</span>
                        )
                      )}
                      {isBot && <span style={{ color: '#25d366' }}>✔</span>}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div
              style={{
                textAlign: 'center',
                color: '#8696a0',
                marginTop: '40px',
                fontSize: '13px',
              }}
            >
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>💬</div>
              Nenhuma mensagem registrada nesta conversa ainda.
              <br />
              Digite abaixo para iniciar o atendimento diretamente com o candidato!
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* SUGESTÕES DE RESPOSTA RÁPIDA */}
        <div
          style={{
            background: '#111b21',
            borderTop: '1px solid #222e35',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
          }}
        >
          <span style={{ fontSize: '11px', color: '#8696a0', whiteSpace: 'nowrap' }}>
            ⚡ Respostas Rápidas:
          </span>

          {[
            { rotulo: '🤖 Mensagem de Transferência', texto: 'Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!' },
            { rotulo: 'Olá, como posso auxiliar?', texto: `Olá, ${nomeCandidato}! Sou ${atendenteSelecionado?.nome || 'do RH'}. Como posso te auxiliar?` },
            { rotulo: 'Confirmar entrevista', texto: 'Confirmamos o seu agendamento de entrevista! Aguardamos você no local.' },
            { rotulo: 'Aprovado / Apto', texto: 'Você foi avaliado e está APTO para contratação! Em breve daremos início à admissão.' },
            { rotulo: 'Solicitar documentos', texto: 'Por favor, nos envie fotos nítidas dos seus documentos pendentes.' },
          ].map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setInputTexto(item.texto)}
              style={{
                background: i === 0 ? 'rgba(37, 211, 102, 0.18)' : '#202c33',
                border: i === 0 ? '1px solid #25d366' : '1px solid #2a3942',
                color: i === 0 ? '#4ade80' : '#cbd5e1',
                fontWeight: i === 0 ? 600 : 400,
                padding: '4px 11px',
                borderRadius: '16px',
                fontSize: '11.5px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s',
              }}
              title={item.texto}
            >
              {item.rotulo}
            </button>
          ))}
        </div>

        {/* BARRA DE ENTRADA DE TEXTO (DIGITAÇÃO EM TEMPO REAL) */}
        <form
          onSubmit={handleEnviarMensagem}
          style={{
            background: '#202c33',
            borderTop: '1px solid #2a3942',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={inputTexto}
            onChange={(e) => setInputTexto(e.target.value)}
            placeholder={`Responder como ${atendenteSelecionado?.nome || 'Atendente'}...`}
            style={{
              flex: 1,
              background: '#2a3942',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 14px',
              color: '#e9edef',
              fontSize: '13.5px',
              outline: 'none',
            }}
          />

          <button
            type="submit"
            disabled={!inputTexto.trim()}
            style={{
              background: inputTexto.trim() ? '#00a884' : '#2a3942',
              border: 'none',
              color: '#ffffff',
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              cursor: inputTexto.trim() ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
              transition: 'all 0.2s',
            }}
            title="Enviar mensagem para o candidato via WhatsApp Web"
          >
            ➤
          </button>
        </form>
      </div>

      {/* MODAL SECUNDÁRIO: GESTÃO DE ATENDENTES */}
      <ModalGestaoAtendentes
        isOpen={modalAtendentesOpen}
        onClose={() => {
          setModalAtendentesOpen(false);
          setAtendentes(listarAtendentes());
        }}
      />

      {/* MODAL SECUNDÁRIO: CONECTAR WHATSAPP QR CODE */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          setSessao(obterSessaoWhatsApp());
        }}
      />
    </div>
  );

  return createPortal(modalContent, document.body);
}

