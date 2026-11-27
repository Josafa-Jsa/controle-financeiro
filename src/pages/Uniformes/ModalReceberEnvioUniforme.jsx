// src/pages/Uniformes/ModalReceberEnvioUniforme.jsx
import React, { useState, useEffect } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import { receberEnvioEmMassaUniforme } from '../../services/uniformesService';
import { toast } from 'react-toastify';
import ModalLeitorQRCode from '../../components/QRCode/ModalLeitorQRCode';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalReceberEnvioUniforme({
  isOpen = false,
  onClose = () => {},
  envio = null,
  usuario = null,
  onSucesso = () => {},
}) {
  const [numeroDigitado, setNumeroDigitado] = useState('');
  const [erroValidacao, setErroValidacao] = useState('');
  const [processando, setProcessando] = useState(false);
  const [modalScannerAberto, setModalScannerAberto] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNumeroDigitado('');
      setErroValidacao('');
      setProcessando(false);
      setModalScannerAberto(false);
    }
  }, [isOpen, envio]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape' && isOpen && !modalScannerAberto) {
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, modalScannerAberto, onClose]);

  if (!isOpen || !envio) return null;

  const numeroEsperado = String(envio.numeroEnvio || '').trim().toUpperCase();

  const handleConfirmarRecebimento = async (e) => {
    if (e) e.preventDefault();
    setErroValidacao('');

    const digitado = String(numeroDigitado || '').trim().toUpperCase();
    if (!digitado) {
      setErroValidacao('Por favor, informe o número do envio impresso na nota / guia de remessa.');
      return;
    }

    // Validação estrita: só prossegue se o número for idêntico ao da nota
    if (digitado !== numeroEsperado) {
      setErroValidacao(
        `❌ Número inválido! O número informado ("${digitado}") não confere com a nota deste envio em massa. Verifique o cabeçalho da Guia física entregue pelo motorista.`
      );
      toast.error('Número de envio incorreto. Carga não integrada!');
      return;
    }

    setProcessando(true);
    try {
      const resultado = await receberEnvioEmMassaUniforme({
        envioId: envio.id || envio.numeroEnvio,
        numeroDigitado: digitado,
        usuarioRecebedor: usuario,
      });

      if (resultado.success) {
        toast.success(
          `🎉 Remessa #${numeroEsperado} validada e integrada ao estoque com sucesso! Cada item foi distribuído para sua respectiva categoria e setor.`
        );
        onSucesso();
        onClose();
      } else {
        setErroValidacao(resultado.erro || 'Erro ao processar recebimento.');
        toast.error(resultado.erro || 'Erro ao processar recebimento.');
      }
    } catch (err) {
      console.error('Erro ao receber envio:', err);
      setErroValidacao('Ocorreu um erro no servidor ao registrar o recebimento.');
      toast.error('Erro ao integrar itens ao estoque.');
    } finally {
      setProcessando(false);
    }
  };

  const handleLeituraQRCode = (doc) => {
    setModalScannerAberto(false);
    const codIdentificado = doc?.id || doc?.numero || doc?.payload?.numero || doc?.payload?.id || '';
    if (codIdentificado) {
      setNumeroDigitado(String(codIdentificado).trim().toUpperCase());
      toast.info(`Código capturado via QR Code: ${codIdentificado}`);
    }
  };

  const formatarData = (iso) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const totalItens = (envio.itens || []).length;
  const totalPecas = envio.totalPecas || (envio.itens || []).reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 1000000 }}>
        <div
          className="modal-box modal-lg"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '780px',
            width: '95%',
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '20px 24px',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155',
              paddingBottom: '12px',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '28px' }}>📦</span>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', fontWeight: 800 }}>
                  Recebimento & Integração de Envio em Massa
                </h2>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Filial de Destino: <strong style={{ color: '#38bdf8' }}>{envio.filialDestino || 'Esta Filial'}</strong> •
                  Origem: <strong style={{ color: '#fed7aa' }}>{envio.filialOrigem || 'Matriz'}</strong>
                </span>
              </div>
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

          <div style={{ overflowY: 'auto', maxHeight: '70vh', paddingRight: '4px' }}>
            {/* Card de Informações da Carga em Trânsito */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '10px',
                marginBottom: '14px',
              }}
            >
              <div style={{ background: '#0f172a', padding: '8px 12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Remetente (Enviado por):</span>
                <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                  {envio.enviadoPor || 'Operador'}
                </strong>
              </div>
              <div style={{ background: '#0f172a', padding: '8px 12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Motorista / Transporte:</span>
                <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                  {envio.motorista || 'Logística Própria'}
                </strong>
              </div>
              <div style={{ background: '#0f172a', padding: '8px 12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Data do Despacho:</span>
                <strong style={{ display: 'block', fontSize: '12.5px', color: '#f8fafc' }}>
                  {formatarData(envio.dataEnvio || envio.created_at)}
                </strong>
              </div>
              <div style={{ background: '#0f172a', padding: '8px 12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Total de Peças:</span>
                <strong style={{ display: 'block', fontSize: '14px', color: '#4ade80' }}>
                  {totalPecas} un ({totalItens} categorias/tamanhos)
                </strong>
              </div>
            </div>

            {/* Relação de Itens da Carga */}
            <div style={{ background: '#12161f', borderRadius: '8px', border: '1px solid #1e293b', padding: '12px', marginBottom: '14px' }}>
              <strong style={{ fontSize: '12.5px', color: '#38bdf8', display: 'block', marginBottom: '8px' }}>
                📋 Relação de Peças a Serem Integradas ao Estoque:
              </strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                {(envio.itens || []).map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: '#090d16',
                      padding: '6px 12px',
                      borderRadius: '5px',
                      border: '1px solid #1e293b',
                      fontSize: '12.5px',
                    }}
                  >
                    <span>
                      🏢 <strong style={{ color: '#fed7aa' }}>{it.departamento}</strong>
                      <span style={{ color: '#94a3b8', marginLeft: '6px' }}>(Tam: {it.tamanho} • {it.estado || 'Novo'})</span>
                    </span>
                    <strong style={{ color: '#4ade80', fontSize: '13px' }}>
                      +{it.quantidade} un
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Seção de Validação Estrita do Número */}
            <form onSubmit={handleConfirmarRecebimento}>
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.25) 0%, rgba(15, 23, 42, 0.95) 100%)',
                  border: '2px solid #3b82f6',
                  borderRadius: '10px',
                  padding: '16px',
                  marginBottom: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '20px' }}>🔐</span>
                  <strong style={{ fontSize: '13.5px', color: '#93c5fd' }}>
                    Validação de Segurança Patrimonial & Conferência Cega:
                  </strong>
                </div>
                <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                  Para garantir a exatidão física e contábil, os uniformes só serão incorporados ao sistema após a inserção
                  do <strong>Número Oficial do Envio</strong> constante no cabeçalho do Romaneio / Guia de Transferência impresso.
                </p>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 240px' }}>
                    <label style={{ display: 'block', fontSize: '11.5px', color: '#fed7aa', fontWeight: 700, marginBottom: '4px' }}>
                      Digite o Número do Envio (impresso na Guia):
                    </label>
                    <input
                      type="text"
                      autoFocus
                      placeholder="Ex: ENV-2026-0001 ou ROM-..."
                      value={numeroDigitado}
                      onChange={(e) => {
                        setNumeroDigitado(e.target.value.toUpperCase());
                        setErroValidacao('');
                      }}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        fontSize: '15px',
                        fontFamily: 'monospace',
                        fontWeight: 800,
                        color: '#00d2ff',
                        background: '#090d16',
                        border: '1.5px solid #38bdf8',
                        borderRadius: '6px',
                        letterSpacing: '1px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalScannerAberto(true)}
                    className="quick-action-btn"
                    style={{
                      height: '42px',
                      padding: '0 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12.5px',
                      marginTop: '18px',
                      background: '#1e293b',
                      color: '#38bdf8',
                      border: '1px solid #38bdf8',
                    }}
                    title="Bipar ou escanear o QR Code impresso na Guia"
                  >
                    <span>📷</span> Ler QR Code da Guia
                  </button>
                </div>

                {/* Mensagem de Erro na Validação */}
                {erroValidacao && (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '10px 14px',
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      borderRadius: '6px',
                      color: '#fca5a5',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    {erroValidacao}
                  </div>
                )}
              </div>

              {/* Rodapé de Ações */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
                <button type="button" className="cancela" onClick={onClose} disabled={processando}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="salve"
                  disabled={processando || !numeroDigitado.trim()}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    fontWeight: 700,
                    padding: '10px 22px',
                    fontSize: '13.5px',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
                  }}
                >
                  {processando ? 'Integrando Estoque...' : '📦 Validar e Integrar ao Estoque'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Modal Scanner Auxiliar para Bipar o QR Code da Guia */}
      <ModalLeitorQRCode
        isOpen={modalScannerAberto}
        onClose={() => setModalScannerAberto(false)}
        filtroModulo="uniformes"
        onDocumentoIdentificado={handleLeituraQRCode}
      />
    </ModalPortal>
  );
}

