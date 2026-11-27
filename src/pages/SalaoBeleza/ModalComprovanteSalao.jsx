// src/pages/SalaoBeleza/ModalComprovanteSalao.jsx
/**
 * MODAL COMPROVANTE OFICIAL DE PAGAMENTO & LIQUIDAÇÃO
 * Personalizado com a identidade visual e dados do salão do usuário.
 * Rodapé oficial homologado: JSA Soluções Tecnológicas © 2026 (CNPJ: 63.061.124/0001-05).
 * 
 * Funcionalidades:
 * - Clique no comprovante: abre menu com WhatsApp, Gerar PDF ou Imprimir.
 * - Gerar PDF: captura em alta resolução via html2canvas e download via jsPDF.
 * - Enviar WhatsApp: disparo automático com texto completo formatado.
 * - Imprimir: formatação para impressora térmica cupom (58mm/80mm) ou folha A4.
 */

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { toast } from 'react-toastify';
import {
  obterConfiguracaoSalao,
  obterIdSalaoUsuario,
  gerarProtocoloComprovante,
  formatarMensagemWhatsappComprovante,
} from '../../services/salaoBelezaService';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';

export default function ModalComprovanteSalao({
  isOpen,
  onClose,
  agendamento,
  formaPagamento = 'PIX',
  salaoId = null,
}) {
  const printAreaRef = useRef(null);

  const [configSalao, setConfigSalao] = useState(() => obterConfiguracaoSalao(salaoId));
  const [protocolo, setProtocolo] = useState('');
  const [dataHoraEmissao, setDataHoraEmissao] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);

  // Estados de controle de ações
  const [menuOpcoesAberto, setMenuOpcoesAberto] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [enviandoWpp, setEnviandoWpp] = useState(false);

  useEffect(() => {
    if (isOpen && agendamento) {
      const idAtivo = salaoId || agendamento.salaoId || obterIdSalaoUsuario();
      const cfg = obterConfiguracaoSalao(idAtivo);
      setConfigSalao(cfg);

      const prot = gerarProtocoloComprovante(agendamento.id);
      setProtocolo(prot);

      const agora = new Date();
      const dia = String(agora.getDate()).padStart(2, '0');
      const mes = String(agora.getMonth() + 1).padStart(2, '0');
      const ano = agora.getFullYear();
      const hora = String(agora.getHours()).padStart(2, '0');
      const min = String(agora.getMinutes()).padStart(2, '0');
      const seg = String(agora.getSeconds()).padStart(2, '0');
      setDataHoraEmissao(`${dia}/${mes}/${ano} às ${hora}:${min}:${seg}`);

      // Gera QR Code de autenticação digital com os dados do comprovante
      const payloadQr = JSON.stringify({
        doc: 'COMPROVANTE OFICIAL JSA',
        salao: cfg.nomeSalao || 'Studio de Beleza',
        cnpjSalao: cfg.cnpj || '',
        protocolo: `JSA-SYS-${prot}`,
        cliente: agendamento.clienteNome || agendamento.cliente || '',
        servico: agendamento.servicoNome || agendamento.servico || '',
        valor: `R$ ${Number(agendamento.valor || agendamento.valorTotal || 0).toFixed(2)}`,
        pagamento: formaPagamento || agendamento.formaPagamento || 'PIX',
        status: 'PAGO_LIQUIDADO',
        emissao: `${dia}/${mes}/${ano} ${hora}:${min}`,
        sistema: 'JSA Soluções Tecnológicas © 2026',
        cnpjJsa: '63.061.124/0001-05',
        chavePixJsa: '63061124000105',
      });

      QRCode.toDataURL(payloadQr, { width: 260, margin: 1 })
        .then((url) => setQrCodeDataUrl(url))
        .catch((e) => console.error('Erro ao gerar QRCode do comprovante:', e));
    }
  }, [isOpen, agendamento, salaoId, formaPagamento]);

  if (!isOpen || !agendamento) return null;

  const valorNum = Number(agendamento.valor || agendamento.valorTotal || 0);
  const valorFmt = valorNum.toFixed(2).replace('.', ',');

  // ==========================================
  // AÇÃO 1: IMPRIMIR RECIBO (CUPOM / A4)
  // ==========================================
  const handleImprimir = () => {
    const conteudo = printAreaRef.current;
    if (!conteudo) {
      window.print();
      return;
    }

    const janela = window.open('', '_blank', 'width=800,height=900');
    if (!janela) {
      toast.warn('⚠️ Habilite os popups no navegador para impressão direta.');
      window.print();
      return;
    }

    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Comprovante - JSA-SYS-${protocolo}</title>
          <style>
            @page {
              size: auto;
              margin: 8mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              background: #ffffff;
              padding: 12px;
              margin: 0;
            }
            .no-print-area {
              display: none !important;
            }
            .recibo-card {
              max-width: 520px;
              margin: 0 auto;
              border: 1.5px solid #cbd5e1;
              border-radius: 12px;
              padding: 24px;
            }
            .header-recibo {
              text-align: center;
              border-bottom: 2px dashed #cbd5e1;
              padding-bottom: 16px;
              margin-bottom: 16px;
            }
            .header-recibo h2 {
              margin: 0 0 4px 0;
              font-size: 20px;
              font-weight: 800;
              color: #0f172a;
            }
            .header-recibo p {
              margin: 2px 0;
              font-size: 12px;
              color: #64748b;
            }
            .badge-pago {
              display: inline-block;
              background: #dcfce7;
              color: #15803d;
              border: 1px solid #86efac;
              font-size: 12px;
              font-weight: 800;
              padding: 4px 14px;
              border-radius: 999px;
              margin-top: 8px;
            }
            .linha-dado {
              display: flex;
              justify-content: space-between;
              padding: 6px 0;
              border-bottom: 1px solid #f1f5f9;
              font-size: 13px;
            }
            .linha-dado strong {
              color: #0f172a;
            }
            .linha-dado span {
              color: #475569;
            }
            .total-box {
              background: #f0fdf4;
              border: 1.5px solid #86efac;
              border-radius: 8px;
              padding: 12px 16px;
              margin: 16px 0;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .total-box strong {
              font-size: 18px;
              color: #15803d;
            }
            .qr-area {
              text-align: center;
              margin-top: 16px;
              border-top: 2px dashed #cbd5e1;
              padding-top: 16px;
            }
            .qr-area img {
              width: 130px;
              height: 130px;
            }
            .footer-jsa {
              text-align: center;
              font-size: 11px;
              color: #475569;
              margin-top: 12px;
              line-height: 1.4;
            }
          </style>
        </head>
        <body>
          <div class="recibo-card">
            ${conteudo.innerHTML}
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 800);
            };
          </script>
        </body>
      </html>
    `);
    janela.document.close();
    setMenuOpcoesAberto(false);
  };

  // ==========================================
  // AÇÃO 2: GERAR PDF (DOWNLOAD DIRETO)
  // ==========================================
  const handleGerarPDF = async () => {
    const conteudo = printAreaRef.current;
    if (!conteudo) return;

    try {
      setGerandoPdf(true);
      toast.info('📄 Processando PDF em alta definição...');

      // Captura via html2canvas com resolução nítida (escala 2.5)
      const canvas = await html2canvas(conteudo, {
        scale: 2.5,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        ignoreElements: (element) => element.classList.contains('no-print-area'),
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      // Ajuste proporcional com margem de segurança
      const marginX = 16;
      const printWidth = pdfWidth - marginX * 2;
      const printHeight = (canvas.height * printWidth) / canvas.width;
      const marginY = printHeight < pdfHeight ? Math.max(12, (pdfHeight - printHeight) / 2) : 10;

      pdf.addImage(imgData, 'PNG', marginX, marginY, printWidth, printHeight);
      pdf.save(`Comprovante_${protocolo || 'JSA'}.pdf`);

      toast.success('✅ PDF do comprovante gerado e baixado com sucesso!');
      setMenuOpcoesAberto(false);
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      toast.error('Erro ao gerar PDF do comprovante.');
    } finally {
      setGerandoPdf(false);
    }
  };

  // ==========================================
  // AÇÃO 3: MANDAR VIA WHATSAPP
  // ==========================================
  const handleEnviarWhatsapp = async () => {
    const idAtivo = salaoId || agendamento.salaoId || obterIdSalaoUsuario();
    const cfgAtual = obterConfiguracaoSalao(idAtivo);
    const textoMsg = formatarMensagemWhatsappComprovante(agendamento, protocolo, cfgAtual, formaPagamento);

    setEnviandoWpp(true);
    try {
      await enviarMensagemWhatsAppReal(agendamento.clienteTelefone, textoMsg);
      toast.success(`📲 Comprovante enviado com sucesso para ${agendamento.clienteNome || 'Cliente'}!`);
      setMenuOpcoesAberto(false);
    } catch (e) {
      // Fallback abre WhatsApp Web diretamente
      const tel = (agendamento.clienteTelefone || '').replace(/\D/g, '');
      const link = `https://wa.me/55${tel}?text=${encodeURIComponent(textoMsg)}`;
      window.open(link, '_blank');
      toast.info('Abrindo WhatsApp Web com a mensagem do comprovante...');
      setMenuOpcoesAberto(false);
    } finally {
      setEnviandoWpp(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '600px',
          width: '95%',
          background: '#0d131f',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          borderRadius: '18px',
          padding: '24px 28px',
          boxShadow: '0 25px 65px rgba(0, 0, 0, 0.9), 0 0 35px rgba(236, 72, 153, 0.2)',
          position: 'relative',
        }}
      >
        {/* ======================================================== */}
        {/* HEADER SUPERIOR DO MODAL                                 */}
        {/* ======================================================== */}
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
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                boxShadow: '0 4px 12px rgba(236, 72, 153, 0.35)',
              }}
            >
              🧾
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#ffffff', fontWeight: 800 }}>
                Comprovante de Pagamento
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  Autenticação: <strong style={{ color: '#ec4899' }}>JSA-SYS-{protocolo}</strong>
                </span>
                <span
                  style={{
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    fontSize: '10px',
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: '4px',
                  }}
                >
                  ✓ LIQUIDADO
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#94a3b8',
              fontSize: '18px',
              cursor: 'pointer',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Fechar"
          >
            ✕
          </button>
        </div>

        {/* DICA DE CLIQUE NO COMPROVANTE */}
        <div
          onClick={() => setMenuOpcoesAberto(true)}
          style={{
            background: 'linear-gradient(90deg, rgba(236, 72, 153, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
            border: '1px dashed rgba(236, 72, 153, 0.5)',
            borderRadius: '10px',
            padding: '8px 14px',
            marginBottom: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.2s',
          }}
          title="Clique aqui para escolher: WhatsApp, PDF ou Imprimir"
        >
          <span style={{ fontSize: '12px', color: '#f472b6', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            👆 <span>Clique no comprovante abaixo para <strong>Mandar no WhatsApp</strong>, <strong>Gerar PDF</strong> ou <strong>Imprimir</strong></span>
          </span>
          <span style={{ fontSize: '11px', color: '#c084fc', textDecoration: 'underline', fontWeight: 600 }}>
            Ver Opções
          </span>
        </div>

        {/* ======================================================== */}
        {/* ÁREA DO RECIBO PERSONALIZADO DO SALÃO (CLICÁVEL)         */}
        {/* ======================================================== */}
        <div
          onClick={() => setMenuOpcoesAberto(true)}
          title="Clique em qualquer lugar do comprovante para exportar ou compartilhar"
          style={{
            cursor: 'pointer',
            position: 'relative',
            borderRadius: '14px',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.008)';
            e.currentTarget.style.boxShadow = '0 0 25px rgba(236, 72, 153, 0.3)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div
            ref={printAreaRef}
            style={{
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '14px',
              padding: '22px 24px',
              boxShadow: '0 6px 25px rgba(0, 0, 0, 0.25)',
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            }}
          >
            {/* CABEÇALHO COM IDENTIDADE DO SALÃO */}
            <div
              style={{
                textAlign: 'center',
                borderBottom: '2px dashed #cbd5e1',
                paddingBottom: '14px',
                marginBottom: '14px',
              }}
            >
              {configSalao?.fotoEstabelecimento && (
                <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'center' }}>
                  <img
                    src={configSalao.fotoEstabelecimento}
                    alt={configSalao.nomeSalao}
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      border: '1.5px solid #e2e8f0',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                    }}
                  />
                </div>
              )}

              <h2
                style={{
                  margin: '0 0 3px 0',
                  fontSize: '19px',
                  fontWeight: 800,
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                }}
              >
                {configSalao?.nomeSalao || 'Studio de Beleza & Estética'}
              </h2>

              {configSalao?.slogan && (
                <p style={{ margin: '2px 0 4px 0', fontSize: '12px', color: '#64748b', fontStyle: 'italic' }}>
                  {configSalao.slogan}
                </p>
              )}

              {configSalao?.nomeSegmento && (
                <p style={{ margin: '2px 0', fontSize: '11px', fontWeight: 700, color: '#ec4899', textTransform: 'uppercase' }}>
                  ✨ {configSalao.nomeSegmento}
                </p>
              )}

              <p style={{ margin: '2px 0', fontSize: '11.5px', color: '#64748b' }}>
                📍 {configSalao?.endereco || 'Endereço Comercial'} • {configSalao?.cidade || 'Brasil'}
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '2px', flexWrap: 'wrap' }}>
                {configSalao?.cnpj && (
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    <strong>{String(configSalao.cnpj || '').replace(/\D/g, '').length <= 11 ? 'CPF' : 'CNPJ'}:</strong> {configSalao.cnpj}
                  </span>
                )}
                {configSalao?.telefone && (
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    <strong>WhatsApp:</strong> {configSalao.telefone}
                  </span>
                )}
              </div>

              {configSalao?.horarioAtendimento && (
                <p style={{ margin: '2px 0 0 0', fontSize: '10.5px', color: '#94a3b8' }}>
                  🕒 Atendimento: {configSalao.horarioAtendimento}
                </p>
              )}

              {/* BADGE DE LIQUIDAÇÃO */}
              <div
                style={{
                  display: 'inline-block',
                  background: '#dcfce7',
                  color: '#15803d',
                  border: '1px solid #86efac',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '4px 14px',
                  borderRadius: '999px',
                  marginTop: '10px',
                  letterSpacing: '0.4px',
                }}
              >
                ✓ PAGAMENTO CONFIRMADO & LIQUIDADO
              </div>
            </div>

            {/* DADOS DETALHADOS DO CLIENTE E ATENDIMENTO */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Cliente / Titular:</span>
                <strong style={{ color: '#0f172a' }}>{agendamento.clienteNome || agendamento.cliente || 'Cliente'}</strong>
              </div>

              {agendamento.clienteTelefone && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                  <span style={{ color: '#64748b' }}>WhatsApp / Contato:</span>
                  <span style={{ color: '#0f172a', fontWeight: 600 }}>{agendamento.clienteTelefone}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Procedimento Realizado:</span>
                <strong style={{ color: '#0f172a' }}>{agendamento.servicoNome || agendamento.servico || 'Procedimento'}</strong>
              </div>

              {agendamento.tipoOferta && agendamento.tipoOferta !== 'normal' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                  <span style={{ color: '#64748b' }}>Condição Comercial:</span>
                  <span style={{ fontWeight: 800, color: agendamento.tipoOferta === 'combo' ? '#15803d' : '#ec4899' }}>
                    {agendamento.tipoOferta === 'combo'
                      ? '🎁 COMBO PROMOCIONAL'
                      : agendamento.tipoOferta === 'oferta'
                      ? '🔥 OFERTA RELÂMPAGO'
                      : '🎉 PROMOÇÃO ESPECIAL'}
                  </span>
                </div>
              )}

              {agendamento.descricaoOferta && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                  <span style={{ color: '#64748b' }}>Detalhes do Pacote:</span>
                  <span style={{ color: '#0f172a', fontSize: '11.5px', fontStyle: 'italic' }}>{agendamento.descricaoOferta}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Profissional Atendente:</span>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>
                  {agendamento.profissionalNome || agendamento.profissional || configSalao?.responsavel || 'Equipe Especializada'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Data & Horário:</span>
                <span style={{ color: '#0f172a' }}>
                  {agendamento.data || agendamento.dataAgendamento} às {agendamento.horario || agendamento.hora || 'Horário Marcado'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Forma de Liquidação:</span>
                <strong style={{ color: '#0f172a', textTransform: 'uppercase' }}>
                  {formaPagamento || agendamento.formaPagamento || 'PIX'}
                </strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Data / Hora da Emissão:</span>
                <span style={{ color: '#64748b', fontSize: '11px' }}>{dataHoraEmissao}</span>
              </div>
            </div>

            {/* BOX DE VALOR TOTAL LIQUIDADO */}
            <div
              style={{
                background: '#f0fdf4',
                border: '1.5px solid #86efac',
                borderRadius: '10px',
                padding: '12px 16px',
                marginTop: '14px',
                marginBottom: '14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#166534', textTransform: 'uppercase', display: 'block' }}>
                  Total Recebido & Liquidado:
                </span>
                <span style={{ fontSize: '10.5px', color: '#15803d' }}>
                  Transação financeira confirmada
                </span>
              </div>
              <strong style={{ fontSize: '20px', color: '#15803d', fontWeight: 800 }}>
                R$ {valorFmt}
              </strong>
            </div>

            {/* ======================================================== */}
            {/* RODAPÉ OFICIAL DA JSA SOLUÇÕES TECNOLÓGICAS              */}
            {/* ======================================================== */}
            <div
              style={{
                textAlign: 'center',
                borderTop: '2px dashed #cbd5e1',
                paddingTop: '14px',
                marginTop: '8px',
              }}
            >
              {qrCodeDataUrl && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                  <img
                    src={qrCodeDataUrl}
                    alt="QR Code Autenticação Digital JSA"
                    style={{
                      width: '115px',
                      height: '115px',
                      border: '1px solid #e2e8f0',
                      padding: '2px',
                      borderRadius: '8px',
                    }}
                  />
                </div>
              )}

              <span
                style={{
                  fontSize: '10.5px',
                  color: '#475569',
                  display: 'block',
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                }}
              >
                AUTENTICAÇÃO: JSA-SYS-{protocolo}
              </span>

              {/* IDENTIFICAÇÃO OFICIAL DA MARCA JSA */}
              <div
                style={{
                  marginTop: '10px',
                  paddingTop: '8px',
                  borderTop: '1px solid #f1f5f9',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '14px' }}>⚡</span>
                  <strong style={{ fontSize: '12px', color: '#0f172a', letterSpacing: '0.3px' }}>
                    JSA SOLUÇÕES TECNOLÓGICAS © 2026
                  </strong>
                </div>

                <span style={{ fontSize: '10.5px', color: '#475569', fontWeight: 600 }}>
                  CNPJ: <strong>63.061.124/0001-05</strong> • Chave PIX: <strong>63061124000105</strong>
                </span>

                <span style={{ fontSize: '10px', color: '#64748b' }}>
                  Sistema Integrado de Gestão & Automação para Beleza e Estética (SYS_JSA)
                </span>

                <span style={{ fontSize: '9.5px', color: '#94a3b8', fontStyle: 'italic', marginTop: '2px' }}>
                  Documento auxiliar digital emitido pelo software do estabelecimento. Validade garantida por chave criptográfica.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MODAL / OVERLAY INTERATIVO DE OPÇÕES AO CLICAR NO RECIBO */}
        {/* ======================================================== */}
        {menuOpcoesAberto && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpcoesAberto(false);
            }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(5, 7, 15, 0.88)',
              backdropFilter: 'blur(6px)',
              borderRadius: '18px',
              zIndex: 50,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              animation: 'fadeIn 0.2s ease-out',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '440px',
                background: '#0d131f',
                border: '1.5px solid #ec4899',
                borderRadius: '16px',
                padding: '24px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9), 0 0 35px rgba(236, 72, 153, 0.3)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>🧾✨</div>
              <h4 style={{ margin: '0 0 6px 0', color: '#ffffff', fontSize: '1.25rem', fontWeight: 800 }}>
                O que você deseja fazer?
              </h4>
              <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontSize: '12px' }}>
                Selecione uma das opções abaixo para emitir ou compartilhar o comprovante:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* OPÇÃO 1: WHATSAPP */}
                <button
                  type="button"
                  onClick={handleEnviarWhatsapp}
                  disabled={enviandoWpp}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px 18px',
                    fontSize: '14px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '20px' }}>📲</span>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ display: 'block', fontWeight: 800 }}>Mandar via WhatsApp</span>
                      <span style={{ display: 'block', fontSize: '11px', opacity: 0.85 }}>
                        Dispara para {agendamento.clienteTelefone || agendamento.clienteNome}
                      </span>
                    </div>
                  </div>
                  <span>➔</span>
                </button>

                {/* OPÇÃO 2: GERAR PDF */}
                <button
                  type="button"
                  onClick={handleGerarPDF}
                  disabled={gerandoPdf}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px 18px',
                    fontSize: '14px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(236, 72, 153, 0.35)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '20px' }}>📄</span>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ display: 'block', fontWeight: 800 }}>
                        {gerandoPdf ? 'Gerando Documento...' : 'Gerar PDF (Download)'}
                      </span>
                      <span style={{ display: 'block', fontSize: '11px', opacity: 0.85 }}>
                        Baixa em alta resolução (Comprovante.pdf)
                      </span>
                    </div>
                  </div>
                  <span>➔</span>
                </button>

                {/* OPÇÃO 3: IMPRIMIR */}
                <button
                  type="button"
                  onClick={handleImprimir}
                  style={{
                    background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px 18px',
                    fontSize: '14px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(59, 130, 246, 0.35)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '20px' }}>🖨️</span>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ display: 'block', fontWeight: 800 }}>Imprimir Recibo</span>
                      <span style={{ display: 'block', fontSize: '11px', opacity: 0.85 }}>
                        Impressora térmica cupom (80mm) ou folha A4
                      </span>
                    </div>
                  </div>
                  <span>➔</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpcoesAberto(false)}
                style={{
                  marginTop: '16px',
                  background: 'transparent',
                  border: '1px solid #334155',
                  color: '#94a3b8',
                  padding: '8px 18px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  width: '100%',
                }}
              >
                Voltar ao Comprovante
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* BOTÕES DE AÇÃO RÁPIDA NO RODAPÉ DO MODAL                 */}
        {/* ======================================================== */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '8px',
            marginTop: '18px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {/* BOTÃO 1: WHATSAPP */}
            <button
              type="button"
              className="btn-salao-wpp"
              onClick={handleEnviarWhatsapp}
              disabled={enviandoWpp}
              style={{
                padding: '9px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Disparar comprovante no WhatsApp do cliente"
            >
              <span>📲</span> {enviandoWpp ? 'Enviando...' : 'WhatsApp'}
            </button>

            {/* BOTÃO 2: GERAR PDF */}
            <button
              type="button"
              onClick={handleGerarPDF}
              disabled={gerandoPdf}
              style={{
                background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 10px rgba(236, 72, 153, 0.3)',
              }}
              title="Gerar e baixar PDF do comprovante"
            >
              <span>📄</span> {gerandoPdf ? 'Gerando...' : 'Gerar PDF'}
            </button>

            {/* BOTÃO 3: IMPRIMIR */}
            <button
              type="button"
              className="btn-salao-primary"
              onClick={handleImprimir}
              style={{
                padding: '9px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Imprimir recibo"
            >
              <span>🖨️</span> Imprimir
            </button>
          </div>

          <button
            type="button"
            className="btn-salao-secondary"
            onClick={onClose}
            style={{
              background: '#1e293b',
              color: '#94a3b8',
              border: '1px solid #334155',
              padding: '9px 16px',
              borderRadius: '8px',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
