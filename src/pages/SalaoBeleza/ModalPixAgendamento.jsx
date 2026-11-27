// src/pages/SalaoBeleza/ModalPixAgendamento.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  obterConfiguracaoSalao,
  salvarConfiguracaoSalao,
  gerarPixCopiaECola,
  gerarQRCodePixDataURL,
  formatarMensagemWhatsappCobrancaPix,
  atualizarStatusAgendamento,
} from '../../services/salaoBelezaService';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';

export default function ModalPixAgendamento({ isOpen, onClose, agendamento, onPagamentoConfirmado }) {
  const [configSalao, setConfigSalao] = useState(obterConfiguracaoSalao());
  const [chavePix, setChavePix] = useState(configSalao.chavePix || configSalao.telefone || '');
  const [titularPix, setTitularPix] = useState(configSalao.titularPix || configSalao.nomeSalao || '');
  const [pixCopiaECola, setPixCopiaECola] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [editandoChave, setEditandoChave] = useState(false);

  const valorNum = Number(agendamento?.valor || 0);
  const chaveAtual = (chavePix || configSalao.chavePix || configSalao.telefone || '').trim();

  // Recalcula o Pix e gera o QR Code com a chave cadastrada
  useEffect(() => {
    if (isOpen && agendamento) {
      const cfg = obterConfiguracaoSalao();
      setConfigSalao(cfg);
      const chaveParaUso = (chavePix || cfg.chavePix || cfg.telefone || '').trim();
      const titularAtual = titularPix || cfg.titularPix || cfg.nomeSalao || 'SALAO BELEZA';

      setGerando(true);

      // Gera também o código EMV caso necessário em segundo plano
      const codigoPix = gerarPixCopiaECola({
        chave: chaveParaUso,
        valor: valorNum,
        nomeRecebedor: titularAtual,
        cidade: cfg.cidadePix || 'RONDONOPOLIS',
        txId: agendamento.id ? agendamento.id.replace(/[^a-zA-Z0-9]/g, '').slice(-15) : '***',
        descricao: `${agendamento.servicoNome || 'Procedimento'} - ${agendamento.clienteNome || 'Cliente'}`.slice(0, 35),
      });
      setPixCopiaECola(codigoPix);

      // O QR Code codifica diretamente a chave PIX cadastrada para repassar a chave na leitura
      gerarQRCodePixDataURL(chaveParaUso).then((url) => {
        setQrCodeDataUrl(url);
        setGerando(false);
      });
    }
  }, [isOpen, agendamento, chavePix, titularPix]);

  if (!isOpen || !agendamento) return null;

  const handleSalvarChavePadrao = () => {
    salvarConfiguracaoSalao({ chavePix: chavePix.trim(), titularPix: titularPix.trim() });
    setEditandoChave(false);
    toast.success('🔑 Chave Pix do salão atualizada com sucesso!');
  };

  const handleCopiarPix = () => {
    if (!chaveAtual) return;
    navigator.clipboard.writeText(chaveAtual);
    setCopiado(true);
    toast.success(`📋 Chave PIX "${chaveAtual}" copiada com sucesso!`);
    setTimeout(() => setCopiado(false), 3000);
  };

  const handleEnviarWhatsappCobranca = async () => {
    const cfgAtual = obterConfiguracaoSalao();
    const textoMsg = formatarMensagemWhatsappCobrancaPix(agendamento, chaveAtual, cfgAtual);
    try {
      await enviarMensagemWhatsAppReal(agendamento.clienteTelefone, textoMsg);
      toast.success(`📲 Cobrança com chave Pix enviada no WhatsApp de ${agendamento.clienteNome}!`);
    } catch (e) {
      // Fallback abre WhatsApp Web
      const tel = (agendamento.clienteTelefone || '').replace(/\D/g, '');
      const link = `https://wa.me/55${tel}?text=${encodeURIComponent(textoMsg)}`;
      window.open(link, '_blank');
      toast.info('Abrindo WhatsApp Web para envio da cobrança Pix...');
    }
  };

  const handleConfirmarPagamento = () => {
    atualizarStatusAgendamento(agendamento.id, 'concluido');
    toast.success(`💰 Pagamento de R$ ${valorNum.toFixed(2).replace('.', ',')} confirmado com sucesso!`);
    if (onPagamentoConfirmado) {
      onPagamentoConfirmado(agendamento);
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '680px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(16, 185, 129, 0.4)',
          borderRadius: '16px',
          padding: '24px 28px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(16, 185, 129, 0.15)',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '14px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
              }}
            >
              💳
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
                Cobrança Instantânea via PIX
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {configSalao.nomeSalao} • QR Code oficial dinâmico e código Copia e Cola
              </p>
            </div>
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
              padding: '4px 8px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Resumo do Agendamento */}
        <div
          style={{
            background: '#111827',
            border: '1px solid #1e293b',
            borderRadius: '12px',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '14.5px', color: '#f8fafc' }}>
                {agendamento.clienteNome}
              </strong>
              {agendamento.tipoOferta === 'combo' && (
                <span style={{ background: '#10b981', color: '#0f172a', fontWeight: 800, fontSize: '10px', padding: '2px 7px', borderRadius: '4px' }}>
                  🎁 COMBO
                </span>
              )}
              {(agendamento.tipoOferta === 'promocao' || agendamento.tipoOferta === 'oferta') && (
                <span style={{ background: '#ec4899', color: '#ffffff', fontWeight: 800, fontSize: '10px', padding: '2px 7px', borderRadius: '4px' }}>
                  {agendamento.tipoOferta === 'oferta' ? '🔥 OFERTA' : '🎉 PROMOÇÃO'}
                </span>
              )}
            </div>
            <span style={{ fontSize: '12.5px', color: '#94a3b8', display: 'block', marginTop: '2px' }}>
              ✂️ {agendamento.servicoNome} • 👩‍🎨 {agendamento.profissionalNome}
            </span>
            {agendamento.descricaoOferta && (
              <span style={{ fontSize: '11px', color: '#6ee7b7', display: 'block', marginTop: '2px' }}>
                ↳ 🏷️ {agendamento.descricaoOferta}
              </span>
            )}
            <span style={{ fontSize: '11px', color: '#38bdf8', display: 'block', marginTop: '2px' }}>
              📅 {agendamento.data} às {agendamento.horario}
            </span>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>
              Valor a Receber
            </span>
            <strong style={{ fontSize: '1.7rem', color: '#34d399', fontWeight: 800 }}>
              R$ {valorNum.toFixed(2).replace('.', ',')}
            </strong>
          </div>
        </div>

        {/* Chave Pix do Salão (Visualização e Edição Rápida) */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '12px 16px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
              🔑 Chave PIX do Salão para Recebimento:
            </span>
            <button
              type="button"
              onClick={() => setEditandoChave(!editandoChave)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ec4899',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {editandoChave ? 'Cancelar Edição' : '✏️ Alterar Chave'}
            </button>
          </div>

          {editandoChave ? (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Insira a Chave Pix (CPF, Celular, E-mail ou Aleatória)..."
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '13px',
                }}
              />
              <input
                type="text"
                placeholder="Titular da Conta..."
                value={titularPix}
                onChange={(e) => setTitularPix(e.target.value)}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '13px',
                }}
              />
              <button
                type="button"
                onClick={handleSalvarChavePadrao}
                style={{
                  background: '#10b981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 14px',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Salvar Chave
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <strong style={{ color: '#38bdf8', fontSize: '13.5px' }}>{chavePix || 'Nenhuma chave cadastrada'}</strong>
                <span style={{ fontSize: '11.5px', color: '#94a3b8', display: 'block' }}>
                  Titular: {titularPix || configSalao.nomeSalao}
                </span>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  color: '#34d399',
                  background: 'rgba(16, 185, 129, 0.15)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  fontWeight: 700,
                }}
              >
                Ativa para Cobrança
              </span>
            </div>
          )}
        </div>

        {/* QR Code e Código Pix Copia e Cola */}
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '20px', alignItems: 'center', marginBottom: '18px' }}>
          {/* Card do QR Code */}
          <div
            style={{
              background: '#ffffff',
              padding: '12px',
              borderRadius: '12px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {gerando ? (
              <div style={{ width: '180px', height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155' }}>
                Gerando QR Code... ⏳
              </div>
            ) : qrCodeDataUrl ? (
              <img src={qrCodeDataUrl} alt="QR Code Pix" style={{ width: '180px', height: '180px', display: 'block' }} />
            ) : (
              <div style={{ width: '180px', height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                Chave não definida
              </div>
            )}
            <span style={{ fontSize: '10.5px', color: '#059669', marginTop: '6px', fontWeight: 800, textAlign: 'center' }}>
              LER QR CODE / CHAVE PIX
            </span>
            <small style={{ fontSize: '9px', color: '#64748b', marginTop: '1px', textAlign: 'center' }}>
              Ao ler repassa a chave PIX
            </small>
          </div>

          {/* Chave Oficial PIX & Instruções */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 700 }}>
                🔑 Chave Oficial PIX:
              </span>
              <span style={{ fontSize: '10.5px', color: '#10b981', fontWeight: 700 }}>
                ● Mesma chave cadastrada
              </span>
            </div>

            <div style={{ position: 'relative' }}>
              <input
                type="text"
                readOnly
                value={chaveAtual}
                style={{
                  width: '100%',
                  background: '#111827',
                  border: '1.5px solid #10b981',
                  borderRadius: '8px',
                  color: '#34d399',
                  padding: '12px 14px',
                  fontSize: '15px',
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  letterSpacing: '0.5px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
              Basta copiar a chave Pix acima ou apontar a câmera para o QR Code para realizar a transferência no seu banco.
            </p>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <button
                type="button"
                onClick={handleCopiarPix}
                style={{
                  background: copiado ? '#059669' : '#1e293b',
                  color: '#ffffff',
                  border: `1px solid ${copiado ? '#34d399' : '#334155'}`,
                  borderRadius: '8px',
                  padding: '9px 14px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                }}
              >
                <span>{copiado ? '✓' : '📋'}</span>
                {copiado ? 'Chave Pix Copiada!' : 'Copiar Chave Pix'}
              </button>

              <button
                type="button"
                onClick={handleEnviarWhatsappCobranca}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '8px',
                  padding: '9px 14px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                title="Envia a chave Pix no WhatsApp do cliente"
              >
                <span>📲</span> Enviar no WhatsApp do Cliente
              </button>
            </div>
          </div>
        </div>

        {/* Rodapé e Confirmação de Pagamento */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #1e293b',
            paddingTop: '16px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '11px', color: '#64748b' }}>
            Autenticação Digital: <strong>JSA Soluções Tecnológicas</strong>
          </span>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="btn-salao-secondary"
              onClick={onClose}
              style={{ background: '#334155' }}
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handleConfirmarPagamento}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 20px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>✅</span> Confirmar Pagamento & Emitir Recibo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
