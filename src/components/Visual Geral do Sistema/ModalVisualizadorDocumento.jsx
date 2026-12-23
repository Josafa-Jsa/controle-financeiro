// src/components/Modais/ModalVisualizadorDocumento.jsx
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from './ModalPortal';
import AmpulhetaProgressoRelatorio from './AmpulhetaProgressoRelatorio';
import { gerarDanfePdfBlobDeXml } from '../../utils/gerarDanfePDF';
import { api } from '../../api/client';
import './modal.css';

const danfePdfCache = new Map();

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  if (parts.length < 2) return null;
  const header = parts[0];
  const body = parts.slice(1).join(',');
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const isBase64 = /;base64/i.test(header);

  if (isBase64) {
    const binaryStr = atob(body.replace(/\s/g, ''));
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return { blob: new Blob([bytes], { type: mime }), mime, bytes };
  }

  const decoded = decodeURIComponent(body);
  return { blob: new Blob([decoded], { type: mime }), mime, text: decoded };
}

export default function ModalVisualizadorDocumento({
  isOpen = false,
  onClose = () => {},
  titulo = 'Visualização do Documento Oficial',
  subtitulo = 'Documento emitido pelo sistema Big Master',
  blob = null,
  dataUrl = '',
  nomeArquivo = 'Documento_Oficial.pdf',
}) {
  const [pdfUrl, setPdfUrl] = useState('');
  const [ehImagemUrl, setEhImagemUrl] = useState(false);
  const [nomeDownloadFinal, setNomeDownloadFinal] = useState(nomeArquivo);
  const [carregandoAmpulheta, setCarregandoAmpulheta] = useState(true);
  const iframeRef = useRef(null);

  useEffect(() => {
    let createdObjectUrl = '';
    let cancelado = false;

    if (isOpen) {
      setCarregandoAmpulheta(true);
      setEhImagemUrl(false);
      setNomeDownloadFinal(nomeArquivo);

      if (dataUrl) {
        try {
          if (String(dataUrl).startsWith('data:')) {
            const parsed = dataUrlToBlob(dataUrl);
            if (parsed) {
              const mimeLower = String(parsed.mime || '').toLowerCase();
              const nomeLower = String(nomeArquivo || '').toLowerCase();

              // 1. Detecta se o anexo é XML de NF-e (por MIME, extensão ou conteúdo) e converte para PDF DANFE paginado
              let xmlTexto = '';
              let ehXml =
                mimeLower.includes('xml') ||
                nomeLower.endsWith('.xml');

              if (!ehXml && parsed.bytes && parsed.bytes.length > 0 && !mimeLower.includes('pdf') && !mimeLower.startsWith('image/')) {
                const sample = new TextDecoder('utf-8').decode(parsed.bytes.slice(0, 200)).trim();
                if (sample.startsWith('<?xml') || sample.startsWith('<nfeProc') || sample.startsWith('<NFe')) {
                  ehXml = true;
                }
              }

              if (ehXml) {
                xmlTexto = parsed.text || new TextDecoder('utf-8').decode(parsed.bytes || new Uint8Array());
                setNomeDownloadFinal(
                  nomeLower.endsWith('.xml')
                    ? nomeArquivo.replace(/\.xml$/i, '.pdf')
                    : nomeArquivo
                );

                // Emite o Espelho DANFE oficial no padrão completo FSIST 2026 (com IBS/CBS/IS, cClassTrib, ICMS ST, cabeçalho repetido e paginação idêntica)
                try {
                  const espelhoBlob = gerarDanfePdfBlobDeXml(xmlTexto);
                  createdObjectUrl = URL.createObjectURL(espelhoBlob);
                  setPdfUrl(createdObjectUrl);
                } catch (errXml) {
                  console.error('Erro ao gerar espelho DANFE a partir do XML:', errXml);
                }
              } else if (mimeLower.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(nomeLower)) {
                createdObjectUrl = URL.createObjectURL(parsed.blob);
                setEhImagemUrl(true);
                setPdfUrl(createdObjectUrl);
              } else {
                // PDF (1 ou múltiplas páginas): Blob URL evita o limite de tamanho de data: URL no Chrome
                const pdfBlob =
                  mimeLower === 'application/pdf'
                    ? parsed.blob
                    : new Blob([parsed.blob], { type: 'application/pdf' });
                createdObjectUrl = URL.createObjectURL(pdfBlob);
                setPdfUrl(createdObjectUrl);
              }
            } else {
              setPdfUrl(dataUrl);
            }
          } else {
            const nomeLower = String(nomeArquivo || '').toLowerCase();
            if (/\.(png|jpe?g|webp|gif)$/i.test(nomeLower)) {
              setEhImagemUrl(true);
            }
            setPdfUrl(dataUrl);
          }
        } catch (err) {
          console.error('Erro ao preparar documento para visualização:', err);
          setPdfUrl(dataUrl);
        }
      } else if (blob) {
        try {
          createdObjectUrl = URL.createObjectURL(blob);
          setPdfUrl(createdObjectUrl);
        } catch (err) {
          console.error('Erro ao gerar visualização do documento:', err);
          toast.error('Erro ao gerar visualização do documento.');
        }
      } else {
        setPdfUrl('');
      }
    } else {
      setPdfUrl('');
      setEhImagemUrl(false);
      setCarregandoAmpulheta(false);
    }

    return () => {
      cancelado = true;
      if (createdObjectUrl) {
        try {
          URL.revokeObjectURL(createdObjectUrl);
        } catch {}
      }
    };
  }, [isOpen, blob, dataUrl, nomeArquivo]);

  const handleConcluirAmpulheta = useCallback(() => {
    setCarregandoAmpulheta(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || (!blob && !dataUrl && !pdfUrl)) return null;

  const handleImprimir = () => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
      } else {
        handleSalvarPDF();
      }
    } catch (e) {
      console.warn('Fallback de impressão para download:', e);
      handleSalvarPDF();
    }
  };

  const handleSalvarPDF = () => {
    try {
      const href = pdfUrl || dataUrl || (blob ? URL.createObjectURL(blob) : '');
      if (!href) return;
      const a = document.createElement('a');
      a.href = href;
      a.download = nomeDownloadFinal || nomeArquivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success('Documento salvo com sucesso!');
    } catch (e) {
      console.error('Erro ao salvar arquivo PDF:', e);
      toast.error('Erro ao baixar o arquivo PDF.');
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay submodal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        style={{ zIndex: 1000005 }}
      >
        <div
          className="modal-box modal-xl"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '95%',
            maxWidth: '1000px',
            height: '92vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '16px',
          }}
        >
          {/* Cabeçalho do Modal */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '10px',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '10px',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '17px',
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontWeight: 700,
                }}
              >
                <span>📄</span> {titulo}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {subtitulo}
              </p>
            </div>

            {/* Botões de Ação */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleImprimir}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>🖨️</span> Imprimir
              </button>

              <button
                type="button"
                onClick={handleSalvarPDF}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>💾</span> Baixar PDF
              </button>

              <button
                type="button"
                onClick={onClose}
                style={{
                  background: '#334155',
                  color: '#cbd5e1',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Fechar ✕
              </button>
            </div>
          </div>

          {/* Iframe ou Animação da Ampulheta de 1.5 Segundos */}
          <div
            style={{
              flex: 1,
              background: '#0a0f1d',
              borderRadius: '8px',
              border: '1px solid #1e293b',
              overflow: 'hidden',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {carregandoAmpulheta || !pdfUrl ? (
              <AmpulhetaProgressoRelatorio
                duracaoMs={1500}
                titulo={`Gerando ${titulo}...`}
                subtitulo={subtitulo || 'Compilando dados, formatação oficial e autenticação digital...'}
                onConcluido={handleConcluirAmpulheta}
              />
            ) : ehImagemUrl ? (
              <div style={{ width: '100%', height: '100%', overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '16px', boxSizing: 'border-box' }}>
                <img
                  src={pdfUrl}
                  alt={titulo}
                  style={{ maxWidth: '100%', height: 'auto', borderRadius: '6px', boxShadow: '0 6px 24px rgba(0,0,0,0.5)' }}
                />
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                src={pdfUrl}
                title="Visualizador de Documento"
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  background: '#ffffff',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
