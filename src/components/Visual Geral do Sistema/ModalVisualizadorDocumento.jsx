// src/components/Modais/ModalVisualizadorDocumento.jsx
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from './ModalPortal';
import AmpulhetaProgressoRelatorio from './AmpulhetaProgressoRelatorio';
import './modal.css';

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
  const [carregandoAmpulheta, setCarregandoAmpulheta] = useState(true);
  const iframeRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setCarregandoAmpulheta(true);
      if (dataUrl) {
        setPdfUrl(dataUrl);
      } else if (blob) {
        try {
          const url = URL.createObjectURL(blob);
          setPdfUrl(url);

          return () => {
            if (url) URL.revokeObjectURL(url);
          };
        } catch (err) {
          console.error('Erro ao gerar visualização do documento:', err);
          toast.error('Erro ao gerar visualização do documento.');
        }
      } else {
        setPdfUrl('');
      }
    } else {
      setPdfUrl('');
      setCarregandoAmpulheta(false);
    }
  }, [isOpen, blob, dataUrl]);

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
      a.download = nomeArquivo;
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
            ) : (
              <iframe
                ref={iframeRef}
                src={pdfUrl}
                title="Visualizador de Documento"
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
