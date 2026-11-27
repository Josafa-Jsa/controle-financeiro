// src/components/Modais/ModalVisualizarContrato.jsx
import React, { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { gerarContratoServicosPDF } from '../../utils/gerarContratoServicosPDF';
import { DADOS_JSA_PADRAO, montarTextoContrato } from '../../utils/contratoModeloTexto';
import { FaPrint, FaFilePdf, FaCopy, FaTimes } from 'react-icons/fa';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalVisualizarContrato({
  isOpen,
  onClose,
  contrato,
}) {
  const printContentRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !contrato) return null;

  const textoContrato = contrato.texto || montarTextoContrato(contrato);
  const nomeCliente = contrato.parceiro || contrato.dadosContratante?.razaoSocial || contrato.dadosContratante?.nome || 'Cliente';

  // 1. Ação de Impressão Direta (com folha A4 e rodapé de copyright)
  const handleImprimir = () => {
    try {
      const conteudoHtml = printContentRef.current?.innerHTML;
      if (!conteudoHtml) {
        window.print();
        return;
      }

      const janelaImpressao = window.open('', '_blank', 'width=900,height=800');
      if (!janelaImpressao) {
        toast.warn('Por favor, permita popups para abrir a folha de impressão.');
        return;
      }

      janelaImpressao.document.write(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <title>Contrato - ${nomeCliente}</title>
          <style>
            @page {
              size: A4;
              margin: 15mm 15mm 20mm 15mm;
            }
            body {
              font-family: 'Helvetica Neue', Arial, sans-serif;
              color: #111827;
              background: #fff;
              margin: 0;
              padding: 0;
              font-size: 11pt;
              line-height: 1.6;
            }
            .contrato-print-container {
              max-width: 100%;
              margin: 0 auto;
            }
            .contrato-header-doc {
              text-align: center;
              border-bottom: 2px solid #0f172a;
              padding-bottom: 12px;
              margin-bottom: 20px;
            }
            .contrato-header-doc h1 {
              font-size: 14pt;
              font-weight: bold;
              text-transform: uppercase;
              margin: 0 0 6px 0;
              color: #0f172a;
            }
            .contrato-header-doc p {
              font-size: 9pt;
              color: #475569;
              margin: 2px 0;
            }
            .contrato-body-text {
              white-space: pre-wrap;
              text-align: justify;
              font-size: 10pt;
              line-height: 1.6;
            }
            .contrato-footer-copyright {
              margin-top: 35px;
              padding-top: 12px;
              border-top: 1px solid #cbd5e1;
              text-align: center;
              font-size: 9pt;
              color: #64748b;
              font-weight: 500;
            }
            @media print {
              .no-print { display: none !important; }
              body { -webkit-print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="contrato-print-container">
            ${conteudoHtml}
          </div>
          <script>
            window.onload = function() {
              window.focus();
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
        </html>
      `);
      janelaImpressao.document.close();
    } catch (e) {
      console.error('Erro na impressão:', e);
      toast.error('Erro ao abrir tela de impressão.');
    }
  };

  // 2. Ação de Salvar como PDF Oficial
  const handleBaixarPDF = () => {
    try {
      gerarContratoServicosPDF(contrato);
      toast.success('PDF do contrato gerado e baixado com sucesso!');
    } catch (e) {
      console.error('Erro ao gerar PDF:', e);
      toast.error('Falha ao exportar PDF do contrato.');
    }
  };

  // 3. Copiar texto formatado
  const handleCopiarTexto = () => {
    try {
      navigator.clipboard.writeText(textoContrato);
      toast.info('Texto integral do contrato copiado para a área de transferência!');
    } catch {
      toast.error('Não foi possível copiar o texto.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 10000 }}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '920px',
          width: '95%',
          height: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '0',
          borderRadius: '16px',
          background: '#0b111c',
          border: '1px solid #1e293b',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)',
          overflow: 'hidden',
        }}
      >
        {/* Barra Superior com Controles Rápidos */}
        <div style={{
          padding: '14px 22px',
          background: 'linear-gradient(135deg, #131d2e 0%, #0f172a 100%)',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
              📄 Contrato de Prestação de Serviços: <span style={{ color: '#38bdf8' }}>{nomeCliente}</span>
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Documento oficial pronto para visualização, impressão em papel A4 ou download em PDF
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleImprimir}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#fff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
              }}
              title="Imprimir contrato em folha A4"
            >
              <FaPrint size={13} /> Imprimir
            </button>

            <button
              type="button"
              onClick={handleBaixarPDF}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.35)',
              }}
              title="Salvar contrato como arquivo PDF"
            >
              <FaFilePdf size={13} /> Salvar como PDF
            </button>

            <button
              type="button"
              onClick={handleCopiarTexto}
              style={{
                background: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Copiar texto do contrato"
            >
              <FaCopy size={13} /> Copiar
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#1e293b',
                color: '#94a3b8',
                border: '1px solid #334155',
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                marginLeft: '4px',
              }}
              title="Fechar (Esc)"
            >
              <FaTimes size={14} />
            </button>
          </div>
        </div>

        {/* Visualizador da Folha de Contrato (Padrão Folha A4 Real) */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px',
          background: '#060a12',
          display: 'flex',
          justifyContent: 'center',
        }}>
          <div
            ref={printContentRef}
            style={{
              width: '100%',
              maxWidth: '800px',
              background: '#ffffff',
              color: '#111827',
              padding: '40px 48px',
              borderRadius: '6px',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
              fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
              fontSize: '13.5px',
              lineHeight: '1.7',
              boxSizing: 'border-box',
            }}
          >
            {/* Cabeçalho do Documento */}
            <div className="contrato-header-doc" style={{
              textAlign: 'center',
              borderBottom: '2px solid #0f172a',
              paddingBottom: '16px',
              marginBottom: '26px',
            }}>
              <h1 style={{
                fontSize: '16px',
                fontWeight: 'bold',
                textTransform: 'uppercase',
                margin: '0 0 6px 0',
                color: '#0f172a',
                letterSpacing: '0.5px',
              }}>
                CONTRATO DE PRESTAÇÃO DE SERVIÇOS
              </h1>
              <p style={{ fontSize: '11.5px', color: '#475569', margin: '2px 0', fontWeight: 600 }}>
                {DADOS_JSA_PADRAO.razaoSocial} • CNPJ: {DADOS_JSA_PADRAO.cnpj}
              </p>
              <p style={{ fontSize: '10.5px', color: '#64748b', margin: '2px 0' }}>
                {DADOS_JSA_PADRAO.endereco} • Tel: {DADOS_JSA_PADRAO.telefone} • E-mail: {DADOS_JSA_PADRAO.email}
              </p>
            </div>

            {/* Texto Integral do Contrato */}
            <div className="contrato-body-text" style={{
              whiteSpace: 'pre-wrap',
              textAlign: 'justify',
              color: '#1f2937',
              fontSize: '13px',
            }}>
              {textoContrato}
            </div>

            {/* Rodapé Oficial da Folha com Copyright Padrão do Sistema */}
            <div className="contrato-footer-copyright" style={{
              marginTop: '45px',
              paddingTop: '16px',
              borderTop: '1px solid #e2e8f0',
              textAlign: 'center',
              fontSize: '11px',
              color: '#64748b',
              fontWeight: 600,
              letterSpacing: '0.3px',
            }}>
              Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.
            </div>
          </div>
        </div>

        {/* Barra Inferior */}
        <div style={{
          padding: '12px 22px',
          background: '#0f172a',
          borderTop: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: '#cbd5e1',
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
