// src/pages/Uniformes/ModalImprimirFichaUniforme.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import ModalVisualizadorDocumento from './ModalVisualizadorDocumento';
import {
  consultarProximoProtocoloUniforme,
  reservarProximoProtocoloUniforme,
  registrarFichaImpressaUniforme,
  listarFichasImpressasUniforme,
} from '../../services/uniformesService';
import { gerarFichaEntradaUniformeBlob } from '../../utils/gerarFichaEntradaUniformePDF';
import { gerarComprovanteUniformeBlob } from '../../utils/gerarComprovanteUniformePDF';
import { gerarGuiaTransferenciaUniformeBlob } from '../../utils/gerarGuiaTransferenciaUniformePDF';
import { gerarRelatorioBaixasUniformeBlob } from '../../utils/gerarRelatorioBaixasUniformePDF';
import '../../components/Visual Geral do Sistema/modal.css';

const OPCOES_FICHAS = [
  {
    id: 'ENTRADA',
    titulo: 'Cadastrar Uniforme',
    subtitulo: 'Ficha limpa de entrada e conferência de lote no estoque para preencher à caneta',
    icone: '➕',
    cor: '#38bdf8',
    bg: 'linear-gradient(135deg, rgba(2, 132, 199, 0.22) 0%, rgba(3, 105, 161, 0.12) 100%)',
    borda: 'rgba(56, 189, 248, 0.45)',
    tituloDoc: 'Ficha em Branco • Cadastro / Entrada de Uniforme',
    prefixoArquivo: 'Ficha_Cadastro_Uniforme',
  },
  {
    id: 'ENTREGA',
    titulo: 'Ficha de Entrega',
    subtitulo: 'Termo oficial de retirada de uniforme e compromisso com campos limpos para caneta',
    icone: '📦',
    cor: '#34d399',
    bg: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.12) 100%)',
    borda: 'rgba(52, 211, 153, 0.45)',
    tituloDoc: 'Ficha em Branco • Entrega de Uniforme ao Colaborador',
    prefixoArquivo: 'Ficha_Entrega_Uniforme',
  },
  {
    id: 'ENVIO',
    titulo: 'Ficha de Envio',
    subtitulo: 'Guia e romaneio de transferência em massa entre filiais com tabela limpa para caneta',
    icone: '🚚',
    cor: '#a78bfa',
    bg: 'linear-gradient(135deg, rgba(139, 92, 246, 0.22) 0%, rgba(109, 40, 217, 0.12) 100%)',
    borda: 'rgba(167, 139, 250, 0.45)',
    tituloDoc: 'Ficha em Branco • Guia de Envio de Uniformes',
    prefixoArquivo: 'Ficha_Envio_Uniforme',
  },
  {
    id: 'BAIXA',
    titulo: 'Ficha de Saída/Descarte',
    subtitulo: 'Laudo de baixa por avaria ou descarte com opções de marcação manual à caneta',
    icone: '🗑️',
    cor: '#f87171',
    bg: 'linear-gradient(135deg, rgba(220, 38, 38, 0.22) 0%, rgba(185, 28, 28, 0.12) 100%)',
    borda: 'rgba(248, 113, 113, 0.45)',
    tituloDoc: 'Ficha em Branco • Saída / Descarte de Uniforme',
    prefixoArquivo: 'Ficha_Saida_Descarte_Uniforme',
  },
];

export default function ModalImprimirFichaUniforme({
  isOpen,
  onClose,
  onLancarPorProtocolo,
  onAbrirLeitorQRCode,
}) {
  const [proximoProto, setProximoProto] = useState(null);
  const [gerandoId, setGerandoId] = useState(null);
  const [protocoloBusca, setProtocoloBusca] = useState('');
  const [fichasPendentes, setFichasPendentes] = useState([]);
  const [buscandoProtocolo, setBuscandoProtocolo] = useState(false);
  const [docVisualizacao, setDocVisualizacao] = useState({
    isOpen: false,
    titulo: '',
    subtitulo: '',
    blob: null,
    nomeArquivo: '',
  });

  const atualizarPreviewProtocolo = async () => {
    try {
      const [info, pendentes] = await Promise.all([
        consultarProximoProtocoloUniforme(),
        listarFichasImpressasUniforme('PENDENTE'),
      ]);
      setProximoProto(info);
      setFichasPendentes(Array.isArray(pendentes) ? pendentes.slice(0, 6) : []);
    } catch (_) {}
  };

  useEffect(() => {
    if (isOpen) {
      setProtocoloBusca('');
      atualizarPreviewProtocolo();
    }
  }, [isOpen]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape' && isOpen && !docVisualizacao.isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, docVisualizacao.isOpen, onClose]);

  if (!isOpen) return null;

  const handleGerarFichaEmBranco = async (opcao) => {
    setGerandoId(opcao.id);
    try {
      // Reserva o próximo protocolo oficial na sequência (MySQL + localStorage)
      const seq = await reservarProximoProtocoloUniforme(`IMPRESSAO_${opcao.id}`);
      // Registra a ficha impressa em branco como PENDENTE para posterior lançamento via Protocolo ou QR Code
      await registrarFichaImpressaUniforme({
        protocolo: seq.protocoloFicha,
        codigoRegistro: seq.codigoRegistro,
        tipo: opcao.id,
      });
      const payloadBase = {
        modoEmBranco: true,
        empresa: 'BIG MASTER',
        protocoloFicha: seq.protocoloFicha,
        protocolo: seq.protocoloFicha,
        numero: seq.codigoRegistro,
        numeroEnvio: seq.codigoRegistro,
        id: seq.codigoRegistro,
      };

      let blob = null;
      if (opcao.id === 'ENTRADA') {
        blob = await gerarFichaEntradaUniformeBlob(payloadBase);
      } else if (opcao.id === 'ENTREGA') {
        blob = await gerarComprovanteUniformeBlob(payloadBase);
      } else if (opcao.id === 'ENVIO') {
        blob = await gerarGuiaTransferenciaUniformeBlob(payloadBase);
      } else if (opcao.id === 'BAIXA') {
        blob = await gerarRelatorioBaixasUniformeBlob(payloadBase);
      }

      if (!blob) {
        throw new Error('Não foi possível gerar o documento PDF.');
      }

      setDocVisualizacao({
        isOpen: true,
        titulo: opcao.tituloDoc,
        subtitulo: `Protocolo: ${seq.protocoloFicha} • Registro: ${seq.codigoRegistro} • Campos limpos para preenchimento à caneta`,
        blob,
        nomeArquivo: `${opcao.prefixoArquivo}_${seq.protocoloFicha}.pdf`,
      });

      toast.success(`Ficha gerada com protocolo sequencial ${seq.protocoloFicha}!`);
      await atualizarPreviewProtocolo();
    } catch (err) {
      console.error('Erro ao gerar ficha em branco:', err);
      toast.error('Erro ao gerar a ficha para impressão.');
    } finally {
      setGerandoId(null);
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
        <div
          className="modal-box modal-lg"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '680px',
            width: '94%',
            background: 'linear-gradient(155deg, #0b1329 0%, #111827 100%)',
            border: '1.5px solid rgba(56, 189, 248, 0.35)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.78)',
            padding: '22px',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '14px',
              marginBottom: '16px',
              gap: '12px',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '18.5px',
                  color: '#f8fafc',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>🖨️</span> Imprimir Ficha em Branco (Preenchimento à Caneta)
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#94a3b8' }}>
                Escolha qual ficha deseja abrir com todos os campos limpos para imprimir e preencher manualmente à caneta.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: '22px',
                cursor: 'pointer',
                lineHeight: 1,
              }}
              title="Fechar"
            >
              ✕
            </button>
          </div>

          {/* Faixa informativa de sequência oficial de protocolo */}
          <div
            style={{
              background: 'rgba(14, 165, 233, 0.1)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#e2e8f0' }}>
              <span>🔢</span>
              <span>
                <strong>Numeração Sequencial Oficial:</strong> cada ficha impressa segue automaticamente a sequência existente.
              </span>
            </div>
            {proximoProto && (
              <span
                style={{
                  background: '#0f172a',
                  border: '1px solid #38bdf8',
                  color: '#38bdf8',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                }}
              >
                Próximo: {proximoProto.proximoProtocoloFicha} • {proximoProto.proximoCodigoRegistro}
              </span>
            )}
          </div>

          {/* Grade 2x2 com os 4 botões de ficha */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            {OPCOES_FICHAS.map((op) => {
              const carregando = gerandoId === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  disabled={Boolean(gerandoId)}
                  onClick={() => handleGerarFichaEmBranco(op)}
                  style={{
                    background: op.bg,
                    border: `1.5px solid ${op.borda}`,
                    borderRadius: '10px',
                    padding: '16px',
                    textAlign: 'left',
                    cursor: gerandoId ? 'wait' : 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    opacity: gerandoId && !carregando ? 0.65 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '24px' }}>{op.icone}</span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        color: op.cor,
                        background: 'rgba(15, 23, 42, 0.75)',
                        border: `1px solid ${op.borda}`,
                        padding: '3px 9px',
                        borderRadius: '999px',
                      }}
                    >
                      {carregando ? '⏳ Gerando...' : '🖨️ Abrir Ficha'}
                    </span>
                  </div>

                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#f8fafc' }}>
                    {op.titulo}
                  </div>

                  <div style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.4 }}>
                    {op.subtitulo}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Seção: Lançar Ficha Preenchida Manualmente via Protocolo ou QR Code */}
          {onLancarPorProtocolo && (
            <div
              style={{
                marginTop: '16px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#f8fafc' }}>
                  🔎 Já preencheu uma ficha impressa à caneta? Lance pelo Protocolo ou QR Code:
                </span>
                {onAbrirLeitorQRCode && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onAbrirLeitorQRCode();
                    }}
                    style={{
                      background: '#1e293b',
                      border: '1px solid #38bdf8',
                      color: '#38bdf8',
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    📷 Ler QR Code da Ficha
                  </button>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cod = protocoloBusca.trim();
                  if (!cod) {
                    toast.warn('Informe o número do protocolo (ex: FU-2026-00001 ou Unifi-2026-0001).');
                    return;
                  }
                  setBuscandoProtocolo(true);
                  try {
                    const abriu = await onLancarPorProtocolo(cod);
                    if (abriu) onClose();
                  } finally {
                    setBuscandoProtocolo(false);
                  }
                }}
                style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
              >
                <input
                  type="text"
                  value={protocoloBusca}
                  onChange={(e) => setProtocoloBusca(e.target.value)}
                  placeholder="Digite o protocolo (Ex: FU-2026-00001 ou Unifi-2026-0001)..."
                  style={{
                    flex: '1 1 240px',
                    height: '36px',
                    padding: '0 10px',
                    borderRadius: '6px',
                    border: '1px solid #334155',
                    background: '#0b0f19',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                  }}
                />
                <button
                  type="submit"
                  disabled={buscandoProtocolo}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0 16px',
                    height: '36px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {buscandoProtocolo ? 'Buscando...' : '⚡ Abrir Ficha p/ Lançar'}
                </button>
              </form>

              {fichasPendentes.length > 0 && (
                <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>
                    Impressas aguardando lançamento:
                  </span>
                  {fichasPendentes.map((fp) => (
                    <button
                      key={fp.protocolo}
                      type="button"
                      onClick={async () => {
                        const abriu = await onLancarPorProtocolo(fp);
                        if (abriu) onClose();
                      }}
                      style={{
                        background: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: '#38bdf8',
                        borderRadius: '999px',
                        padding: '3px 9px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                      title={`Clique para lançar a ficha ${fp.tipo} (${fp.protocolo})`}
                    >
                      {fp.tipo} • {fp.protocolo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Rodapé */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: '16px',
              paddingTop: '12px',
              borderTop: '1px solid #1e293b',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#242b35',
                border: '1px solid #334155',
                color: '#cbd5e1',
                borderRadius: '6px',
                padding: '8px 16px',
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

      {/* Visualizador Nativo com Impressão e Download */}
      <ModalVisualizadorDocumento
        isOpen={docVisualizacao.isOpen}
        onClose={() => setDocVisualizacao((prev) => ({ ...prev, isOpen: false }))}
        titulo={docVisualizacao.titulo}
        subtitulo={docVisualizacao.subtitulo}
        blob={docVisualizacao.blob}
        nomeArquivo={docVisualizacao.nomeArquivo}
      />
    </ModalPortal>
  );
}
