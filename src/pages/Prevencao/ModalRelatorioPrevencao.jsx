// src/pages/Prevencao/ModalRelatorioPrevencao.jsx
import React, { useEffect, useRef, useState } from 'react';
import {
  gerarRelatorioOcorrenciaBlob,
  baixarRelatorioOcorrenciaPDF,
} from '../../utils/gerarRelatorioOcorrenciaPDF';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import AmpulhetaProgressoRelatorio from '../../components/Visual Geral do Sistema/AmpulhetaProgressoRelatorio';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalRelatorioPrevencao({
  isOpen = false,
  onClose = () => {},
  ocorrencia = null,
}) {
  const [pdfUrl, setPdfUrl] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [esperaAmpulheta, setEsperaAmpulheta] = useState(true);
  const iframeRef = useRef(null);

  useEffect(() => {
    let ativo = true;
    let urlCriada = null;

    async function carregarRelatorio() {
      if (isOpen && ocorrencia) {
        setCarregando(true);
        setEsperaAmpulheta(true);
        try {
          const blob = await gerarRelatorioOcorrenciaBlob(ocorrencia);
          if (!ativo) return;
          if (blob) {
            urlCriada = URL.createObjectURL(blob);
            setPdfUrl(urlCriada);
          } else {
            toast.error('Erro ao processar dados do relatório.');
          }
        } catch (err) {
          if (!ativo) return;
          console.error('Erro ao gerar relatório da ocorrência:', err);
          toast.error('Erro ao gerar visualização do relatório.');
        } finally {
          if (ativo) setCarregando(false);
        }
      } else {
        setPdfUrl('');
        setCarregando(false);
      }
    }

    carregarRelatorio();

    return () => {
      ativo = false;
      if (urlCriada) {
        URL.revokeObjectURL(urlCriada);
      }
    };
  }, [isOpen, ocorrencia]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !ocorrencia) return null;

  const handleImprimir = async () => {
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
      } else {
        await baixarRelatorioOcorrenciaPDF(ocorrencia);
      }
    } catch (e) {
      console.warn('Fallback de impressão para download:', e);
      try {
        await baixarRelatorioOcorrenciaPDF(ocorrencia);
      } catch (err) {
        toast.error('Erro ao imprimir relatório.');
      }
    }
  };

  const handleBaixar = async () => {
    try {
      await baixarRelatorioOcorrenciaPDF(ocorrencia);
      toast.success('Relatório baixado com sucesso!');
    } catch (e) {
      console.error('Erro ao baixar relatório:', e);
      toast.error('Erro ao baixar arquivo PDF.');
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay modal-relatorio-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="relatorio-title"
      >
        <div
          className="modal-box prevencao-modal-amplo modal-relatorio-box"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '97%',
            maxWidth: 'min(1440px, 97vw)',
            height: '92vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '20px 24px',
          }}
        >
          {/* Cabeçalho do Modal */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '12px',
              marginBottom: '12px',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div>
              <h2
                id="relatorio-title"
                style={{
                  margin: 0,
                  fontSize: '18px',
                  color: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>📄</span> Relatório Oficial de Ocorrência — {ocorrencia.numero}
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                Documento probatório gerado para arquivo, auditoria, RH e autoridades competentes.
              </p>
            </div>

            {/* Ações do Topo */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                className="quick-action-btn"
                onClick={handleImprimir}
                disabled={carregando || !pdfUrl}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#fff',
                  border: '1px solid #38bdf8',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: carregando || !pdfUrl ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
                  opacity: carregando || !pdfUrl ? 0.6 : 1,
                }}
              >
                <span>🖨️</span> Imprimir
              </button>

              <button
                type="button"
                className="quick-action-btn"
                onClick={handleBaixar}
                disabled={carregando || !pdfUrl}
                style={{
                  background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                  color: '#fff',
                  border: '1px solid #10b981',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: carregando || !pdfUrl ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 12px rgba(16, 185, 129, 0.35)',
                  opacity: carregando || !pdfUrl ? 0.6 : 1,
                }}
              >
                <span>💾</span> Salvar PDF
              </button>

              <button
                type="button"
                className="cancela"
                onClick={onClose}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#cbd5e1',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Fechar
              </button>
            </div>
          </div>

          {/* Visualizador de PDF */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              background: '#0f172a',
              borderRadius: '8px',
              overflow: 'hidden',
              minHeight: '400px',
            }}
          >
            {pdfUrl && !esperaAmpulheta ? (
              <iframe
                ref={iframeRef}
                src={pdfUrl}
                title={`Relatório ${ocorrencia.numero}`}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  animation: 'fadeInPdf 0.3s ease-out',
                }}
              />
            ) : (
              <AmpulhetaProgressoRelatorio
                duracaoMs={1500}
                titulo={`Gerando Relatório da Ocorrência ${ocorrencia?.numero || ''}...`}
                subtitulo="Compilando ocorrência, evidências e autenticação digital QR Code..."
                onConcluido={() => setEsperaAmpulheta(false)}
              />
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
