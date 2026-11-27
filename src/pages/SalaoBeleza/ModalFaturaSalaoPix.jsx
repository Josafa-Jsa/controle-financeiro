// src/pages/SalaoBeleza/ModalFaturaSalaoPix.jsx
import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  CHAVE_PIX_OFICIAL_JSA,
  gerarPixCopiaECola,
  gerarQRCodePixDataURL,
  enviarComprovanteFaturaSalao,
} from '../../services/salaoBelezaService';
import { listarContas, atualizarConta } from '../../services/contasService';
import { sendTelegramEvent } from '../../utils/telegram';

export default function ModalFaturaSalaoPix({ isOpen, onClose, fatura, salaoId, onComprovanteEnviado }) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [pixCopiaECola, setPixCopiaECola] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [gerandoQr, setGerandoQr] = useState(true);

  // Estados do Comprovante
  const [comprovanteArquivo, setComprovanteArquivo] = useState(null);
  const [comprovanteDataUrl, setComprovanteDataUrl] = useState('');
  const [comprovanteValidado, setComprovanteValidado] = useState(false);
  const [validandoArquivo, setValidandoArquivo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelado = false;
    async function carregarPix() {
      if (!isOpen || !fatura) return;
      setGerandoQr(true);
      setComprovanteArquivo(null);
      setComprovanteDataUrl('');
      setComprovanteValidado(false);

      try {
        const valFmt = Number(fatura.valor || 0);
        const copiaEColaStr = gerarPixCopiaECola({
          chave: CHAVE_PIX_OFICIAL_JSA,
          valor: valFmt,
          nomeRecebedor: 'JSA SOLUCOES TEC',
          cidade: 'TANGARA DA SERRA',
          txId: String(fatura.id || 'FATURA').replace(/[^a-zA-Z0-9]/g, '').slice(0, 20),
          descricao: `Manutencao ${fatura.salaoNome || 'Salao'}`,
        });

        if (!cancelado) {
          setPixCopiaECola(copiaEColaStr);
          const qrUrl = await gerarQRCodePixDataURL(copiaEColaStr);
          if (!cancelado) {
            setQrCodeDataUrl(qrUrl);
          }
        }
      } catch (err) {
        console.error('Erro ao gerar QRCode da fatura:', err);
      } finally {
        if (!cancelado) setGerandoQr(false);
      }
    }

    carregarPix();
    return () => { cancelado = true; };
  }, [isOpen, fatura]);

  if (!isOpen || !fatura) return null;

  const handleCopiarPix = () => {
    if (!pixCopiaECola) return;
    navigator.clipboard.writeText(pixCopiaECola);
    setCopiado(true);
    toast.success('📋 Código Pix Copia e Cola copiado com sucesso!');
    setTimeout(() => setCopiado(false), 3000);
  };

  const handleCopiarChave = () => {
    navigator.clipboard.writeText(CHAVE_PIX_OFICIAL_JSA);
    toast.success('📋 Chave CNPJ copiada: ' + CHAVE_PIX_OFICIAL_JSA);
  };

  const handleSelecionarArquivo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. Validação de formato (Imagem ou PDF)
    const ehImagem = file.type.startsWith('image/');
    const ehPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!ehImagem && !ehPdf) {
      toast.error('❌ Formato de arquivo não suportado. Por favor, envie uma imagem (JPG, PNG) ou documento PDF.');
      return;
    }

    // 2. Validação de tamanho (mínimo 1KB, máximo 15MB)
    if (file.size < 1024) {
      toast.error('❌ O arquivo anexado está vazio ou corrompido.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error('❌ O arquivo é muito grande (máximo 15MB).');
      return;
    }

    setValidandoArquivo(true);
    const reader = new FileReader();

    reader.onload = (event) => {
      const resultDataUrl = event.target.result;
      setComprovanteDataUrl(resultDataUrl);
      setComprovanteArquivo({
        nome: file.name,
        tamanho: file.size,
        tipo: file.type,
        ehImagem,
        ehPdf,
      });
      setComprovanteValidado(true);
      setValidandoArquivo(false);
      toast.success('✅ Comprovante de pagamento validado com sucesso! Clique em "Confirmar Envio" abaixo.');
    };

    reader.onerror = () => {
      setValidandoArquivo(false);
      toast.error('Erro ao ler arquivo do comprovante. Tente novamente.');
    };

    reader.readAsDataURL(file);
  };

  const handleEnviarComprovante = async () => {
    if (!comprovanteValidado || !comprovanteDataUrl) {
      toast.warn('⚠️ Por favor, anexe o comprovante de pagamento antes de enviar.');
      return;
    }

    setEnviando(true);
    try {
      // 1. Atualiza a Fatura no Salão de Beleza
      enviarComprovanteFaturaSalao(salaoId || fatura.salaoId, fatura.id, {
        dataUrl: comprovanteDataUrl,
        nome: comprovanteArquivo?.nome || 'comprovante_pagamento',
        tipo: comprovanteArquivo?.tipo || 'image/png',
      });

      // 2. Atualiza a Conta a Receber correspondente para "Aguardando Validação"
      try {
        const contas = listarContas() || [];
        const contaAlvo = contas.find(
          (c) =>
            (fatura.contaReceberId && String(c.id) === String(fatura.contaReceberId)) ||
            (c.faturaSalaoId && c.faturaSalaoId === fatura.id) ||
            (c.salaoId && c.salaoId === (salaoId || fatura.salaoId) && c.tipo === 'Receber' && c.status === 'Pendente')
        );

        if (contaAlvo) {
          contaAlvo.status = 'Aguardando Validação';
          contaAlvo.aguardandoValidacao = true;
          contaAlvo.comprovanteUrl = comprovanteDataUrl;
          contaAlvo.comprovanteNome = comprovanteArquivo?.nome || 'comprovante_pix';
          contaAlvo.dataPagamentoInformada = new Date().toISOString();
          await atualizarConta(contaAlvo.id, contaAlvo);
        }
      } catch (errContas) {
        console.warn('Aviso ao sincronizar conta com comprovante:', errContas);
      }

      // 3. Notifica o Telegram para o Administrador validar
      sendTelegramEvent({
        title: 'Comprovante de Fatura Enviado',
        emoji: '🟡',
        lines: [
          `Salão: ${fatura.salaoNome || 'Salão'}`,
          `Valor: R$ ${Number(fatura.valor || 0).toFixed(2).replace('.', ',')}`,
          `Arquivo: ${comprovanteArquivo?.nome || 'comprovante'}`,
          `Status: Aguardando validação do Administrador em Contas a Receber`,
        ],
      });

      toast.success(
        '🎉 Comprovante enviado com sucesso! O pagamento foi registrado e passará pela validação do Administrador.'
      );

      if (onComprovanteEnviado) onComprovanteEnviado();
      onClose();
    } catch (err) {
      console.error('Erro ao enviar comprovante:', err);
      toast.error('Erro ao registrar comprovante: ' + (err.message || 'Tente novamente.'));
    } finally {
      setEnviando(false);
    }
  };

  const valorFormatado = Number(fatura.valor || 0).toFixed(2).replace('.', ',');
  const vencimentoFmt = fatura.vencimento
    ? fatura.vencimento.split('-').reverse().join('/')
    : 'A combinar';

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(5, 8, 16, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#0f172a',
          border: '1.5px solid rgba(56, 189, 248, 0.45)',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '540px',
          maxHeight: '92vh',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(56, 189, 248, 0.25)',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeInModal 0.25s ease-out',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            padding: '18px 22px',
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>💳</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '16.5px', color: '#f8fafc', fontWeight: 800 }}>
                Fatura de Manutenção do Sistema JSA
              </h3>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Vencimento: <strong style={{ color: '#38bdf8' }}>{vencimentoFmt}</strong>
              </span>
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
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Corpo do Modal */}
        <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Card Resumo da Cobrança */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(56, 189, 248, 0.08) 100%)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              borderRadius: '12px',
              padding: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <span style={{ fontSize: '11.5px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Valor Total a Pagar
              </span>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#10b981', marginTop: '2px' }}>
                R$ {valorFormatado}
              </div>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>
                Ref: {fatura.mesReferencia || 'Mensalidade'} • {fatura.descricao}
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ background: 'rgba(234, 179, 8, 0.15)', color: '#fbbf24', border: '1px solid rgba(234, 179, 8, 0.35)', fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '6px' }}>
                Aguardando Pagamento
              </span>
            </div>
          </div>

          {/* QR Code PIX */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              background: '#090d16',
              border: '1px solid #1e293b',
              borderRadius: '12px',
              padding: '18px',
              gap: '12px',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
              Escaneie o QR Code no seu aplicativo bancário:
            </span>

            {gerandoQr ? (
              <div style={{ padding: '40px', color: '#94a3b8', fontSize: '13px' }}>
                ⏳ Gerando QR Code PIX...
              </div>
            ) : qrCodeDataUrl ? (
              <div
                style={{
                  background: '#ffffff',
                  padding: '10px',
                  borderRadius: '12px',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
                }}
              >
                <img
                  src={qrCodeDataUrl}
                  alt="QR Code Pix"
                  style={{ width: '180px', height: '180px', display: 'block' }}
                />
              </div>
            ) : null}

            {/* Chave PIX e Copia e Cola */}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#1e293b',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              >
                <span style={{ color: '#94a3b8' }}>Chave PIX (CNPJ):</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ color: '#38bdf8' }}>{CHAVE_PIX_OFICIAL_JSA}</strong>
                  <button
                    type="button"
                    onClick={handleCopiarChave}
                    style={{
                      background: 'rgba(56, 189, 248, 0.2)',
                      border: 'none',
                      color: '#38bdf8',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    Copiar
                  </button>
                </div>
              </div>

              {pixCopiaECola && (
                <button
                  type="button"
                  onClick={handleCopiarPix}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: copiado
                      ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                      : 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 12px rgba(56, 189, 248, 0.3)',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>{copiado ? '✅' : '📋'}</span>
                  {copiado ? 'Código Pix Copiado!' : 'Copiar Código Pix Copia e Cola'}
                </button>
              )}
            </div>
          </div>

          {/* Área de Inserção e Validação do Comprovante */}
          <div
            style={{
              background: '#090d16',
              border: comprovanteValidado
                ? '1.5px solid #10b981'
                : '1.5px dashed rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              transition: 'border 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🧾</span> Inserir Comprovante de Pagamento
              </span>
              {comprovanteValidado && (
                <span style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '4px', border: '1px solid rgba(16, 185, 129, 0.4)' }}>
                  ✓ Validado
                </span>
              )}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleSelecionarArquivo}
              accept="image/*,application/pdf"
              style={{ display: 'none' }}
            />

            {!comprovanteArquivo ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  textAlign: 'center',
                  padding: '24px 14px',
                  borderRadius: '8px',
                  background: 'rgba(56, 189, 248, 0.05)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  border: '1px dashed #334155',
                }}
              >
                <span style={{ fontSize: '32px' }}>📷</span>
                <strong style={{ color: '#38bdf8', fontSize: '13px' }}>
                  Clique aqui para anexar o Comprovante Pix
                </strong>
                <span style={{ color: '#94a3b8', fontSize: '11px' }}>
                  Aceita fotos ou capturas de tela (JPG, PNG) e documentos PDF
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#1e293b',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid #334155',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span style={{ fontSize: '24px' }}>
                    {comprovanteArquivo.ehPdf ? '📄' : '🖼️'}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ color: '#f8fafc', fontSize: '12.5px', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {comprovanteArquivo.nome}
                    </strong>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {(comprovanteArquivo.tamanho / 1024).toFixed(1)} KB • Arquivo validado
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setComprovanteArquivo(null);
                    setComprovanteDataUrl('');
                    setComprovanteValidado(false);
                  }}
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: '#f87171',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    fontSize: '11px',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  Trocar
                </button>
              </div>
            )}

            {/* Preview da imagem se for foto */}
            {comprovanteArquivo?.ehImagem && comprovanteDataUrl && (
              <div style={{ textAlign: 'center', marginTop: '4px' }}>
                <img
                  src={comprovanteDataUrl}
                  alt="Preview do Comprovante"
                  style={{
                    maxHeight: '140px',
                    maxWidth: '100%',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    objectFit: 'contain',
                  }}
                />
              </div>
            )}
          </div>

          {/* Botão de Enviar Comprovante */}
          <div style={{ display: 'flex', gap: '10px', borderTop: '1px solid #1e293b', paddingTop: '14px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={enviando}
              style={{
                flex: 1,
                padding: '11px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: '#1e293b',
                color: '#cbd5e1',
                fontWeight: 600,
                fontSize: '13px',
                cursor: enviando ? 'not-allowed' : 'pointer',
              }}
            >
              Fechar
            </button>

            <button
              type="button"
              onClick={handleEnviarComprovante}
              disabled={!comprovanteValidado || enviando}
              style={{
                flex: 2,
                padding: '11px',
                borderRadius: '8px',
                border: 'none',
                background: comprovanteValidado
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : '#334155',
                color: comprovanteValidado ? '#ffffff' : '#94a3b8',
                fontWeight: 800,
                fontSize: '13.5px',
                cursor: comprovanteValidado && !enviando ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: comprovanteValidado ? '0 4px 14px rgba(16, 185, 129, 0.4)' : 'none',
                transition: 'all 0.2s',
              }}
            >
              {enviando ? '⏳ Enviando...' : '📤 Confirmar Pagamento & Enviar Comprovante'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
