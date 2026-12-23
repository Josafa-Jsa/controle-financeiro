// src/components/QRCode/ModalLeitorQRCode.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { toast } from 'react-toastify';
import { decodificarQRCode, buscarInformacoesCompletasDocumento, solicitarPermissaoUniversalCamera } from '../../utils/qrCodeService';
import { useNavigate } from 'react-router-dom';
import '../Visual Geral do Sistema/modal.css';

// Emite um bipe sonoro de leitor profissional ao ler o QR Code
function tocarBipeLeitor() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1050, ctx.currentTime); // 1050Hz - tom agudo e limpo
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (_) {}
}

export default function ModalLeitorQRCode({
  isOpen = false,
  onClose = () => {},
  onDocumentoIdentificado = null,
  filtroModulo = null, // 'prevencao', 'uniformes' ou null (todos)
}) {
  const navigate = useNavigate();
  const [abaScanner, setAbaScanner] = useState('camera'); // 'camera', 'arquivo', 'manual'
  const [camerasDisponiveis, setCamerasDisponiveis] = useState([]);
  const [cameraSelecionada, setCameraSelecionada] = useState('');
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [codigoManual, setCodigoManual] = useState('');
  const [resultadoDocumento, setResultadoDocumento] = useState(null);
  const [erroCamera, setErroCamera] = useState('');
  const [processandoLeitura, setProcessandoLeitura] = useState(false);
  const [permissaoCameraConcedida, setPermissaoCameraConcedida] = useState(() => {
    return sessionStorage.getItem('jsa_camera_consent_geral') === 'true';
  });

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraDirectInputRef = useRef(null);

  const listarCameras = async () => {
    try {
      setErroCamera('');
      const dispositivos = await Html5Qrcode.getCameras().catch(() => []);
      if (dispositivos && dispositivos.length > 0) {
        setCamerasDisponiveis(dispositivos);
        const traseira = dispositivos.find((c) =>
          c.label.toLowerCase().includes('back') || c.label.toLowerCase().includes('traseira') || c.label.toLowerCase().includes('environment')
        );
        const alvoId = traseira ? traseira.id : dispositivos[0].id;
        setCameraSelecionada(alvoId);
        iniciarCamera(alvoId);
      } else {
        // Força abertura imediata via fallback universal (iPhone / Celular / Notebook)
        iniciarCamera();
      }
    } catch (_) {
      iniciarCamera();
    }
  };

  const handleConcordarPermissao = async () => {
    setErroCamera('');
    sessionStorage.setItem('jsa_camera_consent_geral', 'true');
    setPermissaoCameraConcedida(true);
    toast.success('Câmera autorizada! Abrindo leitor...');
    try {
      const videoDevices = await solicitarPermissaoUniversalCamera().catch(() => []);
      if (videoDevices && videoDevices.length > 0) {
        setCamerasDisponiveis(videoDevices);
        const traseira = videoDevices.find((c) =>
          c.label.toLowerCase().includes('back') || c.label.toLowerCase().includes('traseira') || c.label.toLowerCase().includes('environment')
        );
        const alvoId = traseira ? traseira.deviceId : videoDevices[0].deviceId;
        setCameraSelecionada(alvoId);
      }
    } catch (_) {}

    setTimeout(() => {
      iniciarCamera();
    }, 100);
  };

  // Inicialização ao abrir o modal
  useEffect(() => {
    if (!isOpen) {
      encerrarCamera();
      setResultadoDocumento(null);
      setCodigoManual('');
      setErroCamera('');
      setProcessandoLeitura(false);
      return;
    }

    setAbaScanner('camera');
    setResultadoDocumento(null);
    setErroCamera('');

    // Se o modal foi aberto e a URL atual já possui parâmetros de consulta de QR Code
    try {
      const urlParams = new URLSearchParams(window.location.search);
      let hashParams = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hashParams = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }

      const docParam = hashParams.get('consultaDoc') || urlParams.get('consultaDoc') || hashParams.get('abrirOc') || urlParams.get('abrirOc');
      if (docParam) {
        const decodificado = decodificarQRCode(window.location.href);
        const resultado = buscarInformacoesCompletasDocumento(decodificado);
        if (resultado.encontrado) {
          setResultadoDocumento(resultado);
          return;
        }
      }
    } catch (_) {}

    if (permissaoCameraConcedida) {
      listarCameras();
    }

    return () => {
      encerrarCamera();
    };
  }, [isOpen, permissaoCameraConcedida]);

  // Inicia ou para câmera conforme aba selecionada
  useEffect(() => {
    if (!isOpen) return;

    if (abaScanner === 'camera' && cameraSelecionada && !resultadoDocumento) {
      iniciarCamera(cameraSelecionada);
    } else {
      encerrarCamera();
    }

    return () => {
      encerrarCamera();
    };
  }, [abaScanner, cameraSelecionada, isOpen, resultadoDocumento]);

  // Fecha no ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const iniciarCamera = async (cameraIdAlvo) => {
    try {
      await encerrarCamera();
      setErroCamera('');

      const html5QrCode = new Html5Qrcode('qr-reader-container');
      scannerRef.current = html5QrCode;

      const config = {
        fps: 20,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
      };

      const onSuccess = (decodedText) => {
        handleLeituraSucesso(decodedText);
      };
      const onFrame = () => {};

      // Estratégias em cascata para forçar a abertura da câmera (iPhone, Android, Notebook, Webcam USB)
      const tentativas = [];
      const idParaTentar = cameraIdAlvo || cameraSelecionada;
      if (idParaTentar && typeof idParaTentar === 'string' && idParaTentar.trim()) {
        tentativas.push(idParaTentar.trim());
      }
      tentativas.push({ facingMode: { ideal: 'environment' } });
      tentativas.push({ facingMode: 'environment' });
      tentativas.push({ facingMode: 'user' });
      tentativas.push(true);

      let sucesso = false;
      let ultimoErro = null;

      for (const targetConfig of tentativas) {
        try {
          await html5QrCode.start(targetConfig, config, onSuccess, onFrame);
          sucesso = true;
          break;
        } catch (err) {
          ultimoErro = err;
          console.warn('Tentativa com configuração de câmera falhou:', targetConfig, err);
        }
      }

      if (!sucesso) {
        throw ultimoErro || new Error('Não foi possível iniciar a câmera.');
      }

      setCameraAtiva(true);
      setErroCamera('');

      // Após sucesso, atualiza seletor de câmeras se disponível
      try {
        const dispositivos = await Html5Qrcode.getCameras();
        if (dispositivos && dispositivos.length > 0) {
          setCamerasDisponiveis(dispositivos);
        }
      } catch (_) {}

    } catch (err) {
      console.warn('Vídeo ao vivo não suportado diretamente (HTTP ou restrição):', err);
      setCameraAtiva(false);
      setErroCamera('clique_para_abrir');
      setTimeout(() => {
        cameraDirectInputRef.current?.click();
      }, 150);
    }
  };

  const encerrarCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch (_) {}
      scannerRef.current = null;
    }
    setCameraAtiva(false);
  };

  const handleLeituraSucesso = (textoLido) => {
    if (processandoLeitura) return;
    setProcessandoLeitura(true);
    tocarBipeLeitor();

    encerrarCamera();

    const decodificado = decodificarQRCode(textoLido);
    const resultado = buscarInformacoesCompletasDocumento(decodificado);

    setResultadoDocumento(resultado);
    setProcessandoLeitura(false);

    if (resultado.encontrado) {
      toast.success(`QR Code lido com sucesso! ${resultado.titulo}`);
      if (onDocumentoIdentificado) {
        onDocumentoIdentificado({
          ...resultado,
          protocolo: decodificado?.protocolo || resultado?.protocolo || resultado?.id,
          modoEmBranco: Boolean(decodificado?.modoEmBranco),
          tipo: decodificado?.tipo || resultado?.tipo,
          urlOriginal: decodificado?.urlOriginal || textoLido,
        });
      }
      // Se for produto de estoque, direciona imediatamente para a tela do produto scaneado
      if (resultado.modulo === 'estoque' || resultado.tipo === 'produto') {
        const prodId = resultado.registro?.id || resultado.id || '';
        onClose();
        navigate(`/estoque?produtoId=${encodeURIComponent(prodId)}`);
        return;
      }
    } else if (
      filtroModulo === 'uniformes' &&
      onDocumentoIdentificado &&
      (decodificado?.valido || String(textoLido || '').trim().length >= 3)
    ) {
      // Permite que a tela de Uniformes consulte fichas impressas no MySQL via Protocolo (FU-...) ou Registro (Unifi-...)
      onDocumentoIdentificado({
        ...resultado,
        ...decodificado,
        id: decodificado?.id || String(textoLido || '').trim(),
        numero: decodificado?.numero || String(textoLido || '').trim(),
        protocolo: decodificado?.protocolo || String(textoLido || '').trim(),
        modoEmBranco: Boolean(decodificado?.modoEmBranco),
        modulo: decodificado?.modulo || 'uniformes',
        textoOriginal: String(textoLido || '').trim(),
      });
    } else {
      toast.warn(resultado.mensagem || 'Documento lido, mas nenhum registro completo correspondente encontrado.');
    }
  };

  const handleUploadFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setProcessandoLeitura(true);
      const html5QrCode = new Html5Qrcode('qr-reader-file-temp');
      const decodedText = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();

      handleLeituraSucesso(decodedText);
    } catch (err) {
      console.warn('Erro ao escanear imagem de arquivo:', err);
      toast.error('Nenhum QR Code legível foi detectado nesta imagem. Tente uma foto mais nítida ou aproxime o código.');
    } finally {
      setProcessandoLeitura(false);
      e.target.value = '';
    }
  };

  const handleBuscarManual = (e) => {
    if (e) e.preventDefault();
    if (!codigoManual.trim()) {
      toast.warn('Por favor, informe o código do documento ou ocorrência.');
      return;
    }
    handleLeituraSucesso(codigoManual.trim());
  };

  const handleResetLeitura = () => {
    setResultadoDocumento(null);
    setCodigoManual('');
    setProcessandoLeitura(false);
    if (abaScanner === 'camera' && cameraSelecionada) {
      iniciarCamera(cameraSelecionada);
    }
  };

  const handleNavegarParaModulo = () => {
    if (!resultadoDocumento || !resultadoDocumento.registro) return;
    onClose();

    if (resultadoDocumento.modulo === 'prevencao') {
      const docId = resultadoDocumento.registro.numero || resultadoDocumento.registro.id || resultadoDocumento.id || '';
      navigate(`/prevencao?abrirOc=${encodeURIComponent(docId)}`);
      // Emite evento imediato para que PrevencaoPage abra o modal de relatório/ocorrência
      window.dispatchEvent(
        new CustomEvent('abrir-ocorrencia-detalhe', {
          detail: { ocorrencia: resultadoDocumento.registro },
        })
      );
    } else if (resultadoDocumento.modulo === 'uniformes') {
      const docId = resultadoDocumento.registro?.numero || resultadoDocumento.registro?.id || resultadoDocumento.id || '';
      navigate(`/uniformes?consultaDoc=${encodeURIComponent(docId)}`);
    } else if (resultadoDocumento.modulo === 'estoque' || resultadoDocumento.tipo === 'produto') {
      const prodId = resultadoDocumento.registro.id || resultadoDocumento.id || '';
      navigate(`/estoque?produtoId=${encodeURIComponent(prodId)}`);
    } else if (resultadoDocumento.modulo === 'rh') {
      navigate('/rh');
    } else if (resultadoDocumento.modulo === 'vendas') {
      navigate('/vendas');
    } else if (resultadoDocumento.modulo === 'ordem-servico') {
      const osId = resultadoDocumento.registro.numeroOS || resultadoDocumento.registro.numero_os || resultadoDocumento.registro.id || '';
      navigate(`/ordem-servico?numeroOS=${encodeURIComponent(osId)}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{ zIndex: 999999 }}
    >
      <div
        className="modal-box modal-lg"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '95%',
          maxWidth: '820px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '18px 22px',
        }}
      >
        {/* Cabeçalho */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>📷</span>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', fontWeight: 700 }}>
                Leitor & Consulta de QR Code do Sistema
              </h2>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Aponte a câmera para o relatório impresso, carregue uma foto ou bipe o código com leitor ótico.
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

        {/* SE NÃO LEU AINDA: MOSTRA ABAS DO SCANNER */}
        {!resultadoDocumento ? (
          <div>
            {/* Abas */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                borderBottom: '1px solid #334155',
                paddingBottom: '10px',
                marginBottom: '14px',
              }}
            >
              <button
                type="button"
                onClick={() => setAbaScanner('camera')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: abaScanner === 'camera' ? 700 : 500,
                  background: abaScanner === 'camera' ? '#3b82f6' : '#1e293b',
                  color: abaScanner === 'camera' ? '#fff' : '#cbd5e1',
                  border: '1px solid',
                  borderColor: abaScanner === 'camera' ? '#3b82f6' : '#334155',
                  cursor: 'pointer',
                }}
              >
                📹 Câmera ao Vivo
              </button>
              <button
                type="button"
                onClick={() => setAbaScanner('arquivo')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: abaScanner === 'arquivo' ? 700 : 500,
                  background: abaScanner === 'arquivo' ? '#3b82f6' : '#1e293b',
                  color: abaScanner === 'arquivo' ? '#fff' : '#cbd5e1',
                  border: '1px solid',
                  borderColor: abaScanner === 'arquivo' ? '#3b82f6' : '#334155',
                  cursor: 'pointer',
                }}
              >
                🖼️ Foto / Arquivo de Imagem
              </button>
              <button
                type="button"
                onClick={() => setAbaScanner('manual')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: abaScanner === 'manual' ? 700 : 500,
                  background: abaScanner === 'manual' ? '#3b82f6' : '#1e293b',
                  color: abaScanner === 'manual' ? '#fff' : '#cbd5e1',
                  border: '1px solid',
                  borderColor: abaScanner === 'manual' ? '#3b82f6' : '#334155',
                  cursor: 'pointer',
                }}
              >
                ⌨️ Leitor USB / Código Manual
              </button>
            </div>

            {/* ABA 1: CÂMERA AO VIVO */}
            {abaScanner === 'camera' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {!permissaoCameraConcedida ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '30px 20px',
                      background: 'rgba(15, 23, 42, 0.95)',
                      borderRadius: '14px',
                      border: '1.5px solid rgba(56, 189, 248, 0.4)',
                      maxWidth: '460px',
                      margin: '15px auto',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                    }}
                  >
                    <div
                      style={{
                        width: '64px',
                        height: '64px',
                        margin: '0 auto 14px',
                        borderRadius: '50%',
                        background: 'rgba(56, 189, 248, 0.15)',
                        border: '2px dashed #38bdf8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '30px',
                      }}
                    >
                      📸
                    </div>
                    <h3 style={{ margin: '0 0 8px', color: '#f8fafc', fontSize: '17px', fontWeight: 800 }}>
                      Permissão de Acesso à Câmera
                    </h3>
                    <p style={{ margin: '0 0 20px', color: '#cbd5e1', fontSize: '13px', lineHeight: 1.5 }}>
                      Para escanear QR Codes e códigos de barras em tempo real, precisamos de sua autorização para utilizar a câmera deste dispositivo.
                    </p>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleConcordarPermissao}
                        style={{
                          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          color: '#ffffff',
                          border: '1px solid #38bdf8',
                          padding: '10px 18px',
                          borderRadius: '8px',
                          fontWeight: 700,
                          fontSize: '13px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>📸</span> Concordar e Ativar Câmera
                      </button>
                      <button
                        type="button"
                        onClick={() => setAbaScanner('manual')}
                        style={{
                          background: '#1e293b',
                          color: '#94a3b8',
                          border: '1px solid #475569',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          fontWeight: 600,
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        <span>⌨️</span> Digitar Código
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {camerasDisponiveis.length > 1 && (
                      <div style={{ marginBottom: '10px', width: '100%', maxWidth: '380px' }}>
                        <label style={{ fontSize: '11.5px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>
                          Selecionar Dispositivo de Câmera:
                        </label>
                        <select
                          value={cameraSelecionada}
                          onChange={(e) => setCameraSelecionada(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '12.5px',
                          }}
                        >
                          {camerasDisponiveis.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label || `Câmera ${c.id}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                {/* Input nativo de câmera para captura forçada via hardware móvel */}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  ref={cameraDirectInputRef}
                  onChange={handleUploadFoto}
                  style={{ display: 'none' }}
                />

                {!cameraAtiva && erroCamera ? (
                  <div
                    style={{
                      background: 'radial-gradient(circle at center, rgba(15, 23, 42, 0.95) 0%, rgba(3, 7, 18, 0.98) 100%)',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      color: '#f8fafc',
                      padding: '24px 16px',
                      borderRadius: '12px',
                      textAlign: 'center',
                      maxWidth: '380px',
                      width: '100%',
                      margin: '10px 0',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ fontSize: '42px', display: 'block', marginBottom: '10px' }}>📸</span>
                    <h4 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
                      Câmera Pronta para Escanear
                    </h4>
                    <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#94a3b8', lineHeight: 1.45 }}>
                      Clique no botão abaixo para abrir a câmera do seu aparelho e apontar para o QR Code:
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '280px', margin: '0 auto' }}>
                      <button
                        type="button"
                        onClick={() => cameraDirectInputRef.current?.click()}
                        style={{
                          fontSize: '13.5px',
                          padding: '11px 20px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          boxShadow: '0 0 16px rgba(2, 132, 199, 0.4)',
                          color: '#fff',
                          border: 'none',
                          fontWeight: 700,
                        }}
                      >
                        <span>📸</span> Abrir Câmera do Aparelho
                      </button>

                      <button
                        type="button"
                        onClick={() => iniciarCamera()}
                        style={{
                          background: 'rgba(51, 65, 85, 0.6)',
                          border: '1px solid #475569',
                          color: '#cbd5e1',
                          fontSize: '12px',
                          padding: '8px 14px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>🔄</span> Tentar Conexão ao Vivo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ position: 'relative', width: '100%', maxWidth: '380px', borderRadius: '12px', overflow: 'hidden', border: '2px solid #3b82f6', background: '#000' }}>
                    <div id="qr-reader-container" style={{ width: '100%' }} />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: 'rgba(0,0,0,0.7)',
                        color: '#38bdf8',
                        padding: '4px 12px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Posicione o QR Code dentro do quadro
                    </div>
                  </div>
                )}
                  </>
                )}
              </div>
            )}

            {/* ABA 2: UPLOAD DE FOTO */}
            {abaScanner === 'arquivo' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '30px 20px',
                  background: '#121214',
                  border: '2px dashed #334155',
                  borderRadius: '10px',
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <span style={{ fontSize: '42px', marginBottom: '8px' }}>📁</span>
                <strong style={{ fontSize: '15px', color: '#f8fafc', marginBottom: '4px' }}>
                  Clique para carregar uma imagem ou foto com QR Code
                </strong>
                <span style={{ fontSize: '12px', color: '#94a3b8', maxWidth: '420px' }}>
                  Aceita fotos tiradas com o celular, imagens escaneadas (JPG, PNG, WEBP) ou capturas de tela.
                </span>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleUploadFoto}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="quick-action-btn"
                  style={{ marginTop: '14px', padding: '6px 16px', background: '#3b82f6', color: '#fff' }}
                >
                  Selecionar Arquivo de Imagem
                </button>
                <div id="qr-reader-file-temp" style={{ display: 'none' }} />
              </div>
            )}

            {/* ABA 3: ENTRADA MANUAL / LEITOR DE MÃO USB */}
            {abaScanner === 'manual' && (
              <form onSubmit={handleBuscarManual} style={{ padding: '10px 0' }}>
                <div style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '12.5px', color: '#fed7aa', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                    🏷️ Digite o Código do Documento ou Bipe com Leitor USB:
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Ex: OC-2026-0005, ROM-2026-001, matrícula ou cole a URL"
                    value={codigoManual}
                    onChange={(e) => setCodigoManual(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      fontSize: '14px',
                      fontFamily: 'monospace',
                      borderRadius: '8px',
                      border: '1.5px solid #3b82f6',
                      background: '#0f172a',
                      color: '#00d2ff',
                      fontWeight: 700,
                      boxSizing: 'border-box',
                    }}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    Pistolas leitoras USB preenchem e acionam a busca automaticamente.
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="submit"
                    className="salve"
                    style={{ padding: '8px 20px', fontSize: '13px' }}
                  >
                    🔍 Buscar e Puxar Informações
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* QUANDO LEU E TEM DADOS IDENTIFICADOS: EXIBE PAINEL COMPLETO */
          <div style={{ overflowY: 'auto', maxHeight: '72vh', paddingRight: '4px' }}>
            {/* Banner de Identificação */}
            <div
              style={{
                background:
                  resultadoDocumento.modulo === 'prevencao'
                    ? 'rgba(59, 130, 246, 0.12)'
                    : resultadoDocumento.modulo === 'uniformes'
                    ? 'rgba(16, 185, 129, 0.12)'
                    : resultadoDocumento.modulo === 'vendas'
                    ? 'rgba(2, 132, 199, 0.12)'
                    : resultadoDocumento.modulo === 'ordem-servico'
                    ? 'rgba(245, 158, 11, 0.12)'
                    : 'rgba(99, 102, 241, 0.12)',
                border: `1.5px solid ${
                  resultadoDocumento.modulo === 'prevencao'
                    ? '#3b82f6'
                    : resultadoDocumento.modulo === 'uniformes'
                    ? '#10b981'
                    : resultadoDocumento.modulo === 'vendas'
                    ? '#0284c7'
                    : resultadoDocumento.modulo === 'ordem-servico'
                    ? '#f59e0b'
                    : '#6366f1'
                }`,
                borderRadius: '10px',
                padding: '14px 18px',
                marginBottom: '14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background:
                      resultadoDocumento.modulo === 'prevencao'
                        ? '#1d4ed8'
                        : resultadoDocumento.modulo === 'uniformes'
                        ? '#047857'
                        : resultadoDocumento.modulo === 'vendas'
                        ? '#0284c7'
                        : resultadoDocumento.modulo === 'ordem-servico'
                        ? '#d97706'
                        : '#4f46e5',
                    color: '#fff',
                  }}
                >
                  {resultadoDocumento.modulo === 'prevencao'
                    ? '🛡️ PREVENÇÃO DE PERDAS'
                    : resultadoDocumento.modulo === 'uniformes'
                    ? '👔 CONTROLE DE UNIFORMES'
                    : resultadoDocumento.modulo === 'vendas'
                    ? '🛍️ VENDAS (PDV)'
                    : resultadoDocumento.modulo === 'ordem-servico'
                    ? '🔧 ORDEM DE SERVIÇO'
                    : '📄 DOCUMENTO DO SISTEMA'}
                </span>
                <h3 style={{ margin: '6px 0 2px 0', fontSize: '17px', color: '#fff', fontWeight: 800 }}>
                  {resultadoDocumento.titulo}
                </h3>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {resultadoDocumento.subtitulo}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleResetLeitura}
                  className="quick-action-btn"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  title="Ler outro QR Code"
                >
                  🔄 Ler Outro
                </button>
              </div>
            </div>

            {/* SE FOR OCORRÊNCIA DE PREVENÇÃO */}
            {resultadoDocumento.modulo === 'prevencao' && resultadoDocumento.registro && (
              <div>
                {/* Metadados Gerais */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Registro Oficial:</span>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#00d2ff', fontFamily: 'monospace' }}>
                      {resultadoDocumento.registro.numero || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Data e Horário:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.data || '-'} às {resultadoDocumento.registro.horaInicio || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Local / Setor:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.local || 'Salão'} {resultadoDocumento.registro.setor ? `(${resultadoDocumento.registro.setor})` : ''}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Valor Envolvido:</span>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#4ade80' }}>
                      {Number(resultadoDocumento.registro.valorTotalEnvolvido || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </strong>
                  </div>
                </div>

                {/* Relato Factual */}
                {resultadoDocumento.registro.relatoFatos && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <strong style={{ fontSize: '12px', color: '#60a5fa', display: 'block', marginBottom: '4px' }}>
                      📋 Descrição Factual dos Fatos:
                    </strong>
                    <p style={{ margin: 0, fontSize: '12.5px', color: '#cbd5e1', whiteSpace: 'pre-line', lineHeight: '1.4' }}>
                      {resultadoDocumento.registro.relatoFatos}
                    </p>
                  </div>
                )}

                {/* Pessoas Envolvidas */}
                {Array.isArray(resultadoDocumento.registro.pessoasEnvolvidas) && resultadoDocumento.registro.pessoasEnvolvidas.length > 0 && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <strong style={{ fontSize: '12px', color: '#c084fc', display: 'block', marginBottom: '6px' }}>
                      👥 Pessoas Envolvidas Qualificadas ({resultadoDocumento.registro.pessoasEnvolvidas.length}):
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {resultadoDocumento.registro.pessoasEnvolvidas.map((p, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#1b1b22', padding: '6px 10px', borderRadius: '6px', border: '1px solid #334155' }}>
                          <div>
                            <strong style={{ fontSize: '12.5px', color: '#fff' }}>👤 {p.nome || 'Não identificado'}</strong>
                            <span style={{ fontSize: '11.5px', color: '#94a3b8', marginLeft: '6px' }}>
                              ({p.vinculo || p.tipoEnvolvido || 'Suspeito'})
                            </span>
                            {p.vestimenta && <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>👕 {p.vestimenta}</span>}
                          </div>
                          {p.documento && (
                            <span style={{ fontSize: '11.5px', color: '#38bdf8', fontFamily: 'monospace' }}>
                              Doc: {p.documento}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Produtos Envolvidos */}
                {Array.isArray(resultadoDocumento.registro.produtosEnvolvidos) && resultadoDocumento.registro.produtosEnvolvidos.length > 0 && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <strong style={{ fontSize: '12px', color: '#4ade80', display: 'block', marginBottom: '6px' }}>
                      📦 Produtos Envolvidos ({resultadoDocumento.registro.produtosEnvolvidos.length} itens):
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {resultadoDocumento.registro.produtosEnvolvidos.map((item, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '4px 8px', background: '#121417', borderRadius: '4px' }}>
                          <span style={{ color: '#f1f5f9' }}>
                            <strong style={{ color: '#00d2ff' }}>
                              {item.quantidade} {item.unidadeMedida === 'KG' ? 'KG' : 'UN'}
                            </strong> • {item.produto}
                          </span>
                          <span style={{ fontWeight: 700, color: '#4ade80' }}>
                            {Number(item.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidências */}
                {Array.isArray(resultadoDocumento.registro.evidencias) && resultadoDocumento.registro.evidencias.length > 0 && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <strong style={{ fontSize: '12px', color: '#38bdf8', display: 'block', marginBottom: '6px' }}>
                      📹 Acervo de Evidências ({resultadoDocumento.registro.evidencias.length} arquivos):
                    </strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {resultadoDocumento.registro.evidencias.map((ev, i) => (
                        <span key={i} style={{ fontSize: '11.5px', background: '#1e293b', padding: '3px 8px', borderRadius: '4px', border: '1px solid #334155', color: '#cbd5e1' }}>
                          {ev.tipo === 'Imagem' ? '📷' : '📹'} {ev.tipo} • {ev.local || 'Loja'} ({ev.arquivoNome || 'Arquivo'})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SE FOR DOCUMENTO DE UNIFORMES */}
            {resultadoDocumento.modulo === 'uniformes' && resultadoDocumento.registro && (
              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Colaborador / Destino:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.colaborador || resultadoDocumento.registro.nome || resultadoDocumento.registro.filial || '-'}
                    </strong>
                  </div>
                  {resultadoDocumento.registro.matricula && (
                    <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>Matrícula:</span>
                      <strong style={{ display: 'block', fontSize: '13px', color: '#00d2ff', fontFamily: 'monospace' }}>
                        #{resultadoDocumento.registro.matricula}
                      </strong>
                    </div>
                  )}
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Departamento / Setor:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.departamento || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Quantidade & Tamanho:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#4ade80' }}>
                      {resultadoDocumento.registro.quantidade ? `${resultadoDocumento.registro.quantidade} un` : '-'} {resultadoDocumento.registro.tamanho ? `(Tam: ${resultadoDocumento.registro.tamanho})` : ''}
                    </strong>
                  </div>
                </div>

                {/* Itens se for transferência em massa */}
                {Array.isArray(resultadoDocumento.registro.itens) && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <strong style={{ fontSize: '12px', color: '#38bdf8', display: 'block', marginBottom: '6px' }}>
                      📦 Relação de Itens da Remessa / Romaneio ({resultadoDocumento.registro.itens.length}):
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {resultadoDocumento.registro.itens.map((it, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '4px 8px', background: '#121417', borderRadius: '4px' }}>
                          <span>{it.departamento} (Tam: {it.tamanho})</span>
                          <strong style={{ color: '#4ade80' }}>{it.quantidade} un</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {resultadoDocumento.registro.observacoes && (
                  <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '2px' }}>Observações:</span>
                    <p style={{ margin: 0, fontSize: '12.5px', color: '#cbd5e1' }}>{resultadoDocumento.registro.observacoes}</p>
                  </div>
                )}
              </div>
            )}

            {/* SE FOR VENDA / PDV */}
            {resultadoDocumento.modulo === 'vendas' && resultadoDocumento.registro && (
              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Código de Registro:</span>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#00d2ff', fontFamily: 'monospace' }}>
                      {resultadoDocumento.registro.numero || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Data & Horário:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.data || '-'} {resultadoDocumento.registro.hora ? `às ${resultadoDocumento.registro.hora}` : ''}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Cliente:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.clienteNome || resultadoDocumento.registro.cliente?.nome || 'Consumidor Final'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Total da Venda:</span>
                    <strong style={{ display: 'block', fontSize: '15px', color: '#4ade80' }}>
                      {Number(resultadoDocumento.registro.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </strong>
                  </div>
                </div>

                <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                      Forma de Pagamento: <strong style={{ color: '#f8fafc' }}>{resultadoDocumento.registro.formaPagamento || 'PIX'}</strong>
                    </span>
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                      Operador: <strong style={{ color: '#f8fafc' }}>{resultadoDocumento.registro.usuario || 'Operador PDV'}</strong>
                    </span>
                  </div>

                  {Array.isArray(resultadoDocumento.registro.itens) && resultadoDocumento.registro.itens.length > 0 && (
                    <div style={{ marginTop: '8px' }}>
                      <strong style={{ fontSize: '12px', color: '#38bdf8', display: 'block', marginBottom: '6px' }}>
                        🛒 Itens da Venda ({resultadoDocumento.registro.itens.length}):
                      </strong>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {resultadoDocumento.registro.itens.map((it, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '4px 8px', background: '#121417', borderRadius: '4px' }}>
                            <span>{it.descricao || it.nome} <span style={{ color: '#64748b' }}>({it.quantidade}x {Number(it.valorUnitario || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})</span></span>
                            <strong style={{ color: '#4ade80' }}>{Number(it.subtotal || (it.quantidade * (it.valorUnitario || 0))).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SE FOR ORDEM DE SERVIÇO */}
            {resultadoDocumento.modulo === 'ordem-servico' && resultadoDocumento.registro && (
              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Código de Registro (OS):</span>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#f59e0b', fontFamily: 'monospace' }}>
                      {resultadoDocumento.registro.numeroOS || resultadoDocumento.registro.numero_os || resultadoDocumento.registro.id || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Status Atual:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#38bdf8' }}>
                      {resultadoDocumento.registro.status || 'Aberta'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Cliente:</span>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.cliente?.nome || resultadoDocumento.registro.cliente || '-'}
                    </strong>
                  </div>
                  <div style={{ background: '#181d24', padding: '8px 12px', borderRadius: '6px', border: '1px solid #283340' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Valor Total:</span>
                    <strong style={{ display: 'block', fontSize: '15px', color: '#4ade80' }}>
                      {Number(resultadoDocumento.registro.valorTotal || resultadoDocumento.registro.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </strong>
                  </div>
                </div>

                <div style={{ background: '#15171b', border: '1px solid #283340', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                  <div style={{ marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Equipamento / Aparelho:</span>
                    <strong style={{ fontSize: '13px', color: '#f8fafc' }}>
                      {resultadoDocumento.registro.equipamento || resultadoDocumento.registro.item || '-'} {resultadoDocumento.registro.marca ? `(${resultadoDocumento.registro.marca})` : ''}
                    </strong>
                  </div>
                  {resultadoDocumento.registro.defeito && (
                    <div style={{ marginTop: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Defeito Relatado / Problema:</span>
                      <p style={{ margin: 0, fontSize: '12.5px', color: '#cbd5e1' }}>{resultadoDocumento.registro.defeito || resultadoDocumento.registro.problema}</p>
                    </div>
                  )}
                  {resultadoDocumento.registro.tecnico && (
                    <div style={{ marginTop: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>Técnico Responsável: </span>
                      <strong style={{ fontSize: '12px', color: '#fed7aa' }}>{resultadoDocumento.registro.tecnico}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Rodapé de Ações com o Documento Identificado */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px', borderTop: '1px solid #334155', paddingTop: '12px' }}>
              <button
                type="button"
                className="cancela"
                onClick={onClose}
              >
                Fechar
              </button>
              <button
                type="button"
                className="salve"
                onClick={handleNavegarParaModulo}
                style={{
                  background:
                    resultadoDocumento.modulo === 'prevencao'
                      ? 'linear-gradient(135deg, #1d4ed8, #2563eb)'
                      : resultadoDocumento.modulo === 'uniformes'
                      ? 'linear-gradient(135deg, #059669, #10b981)'
                      : resultadoDocumento.modulo === 'vendas'
                      ? 'linear-gradient(135deg, #0284c7, #0369a1)'
                      : resultadoDocumento.modulo === 'ordem-servico'
                      ? 'linear-gradient(135deg, #d97706, #b45309)'
                      : '#3b82f6',
                  color: '#fff',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              >
                {resultadoDocumento.modulo === 'prevencao'
                  ? '🛡️ Abrir Ocorrência em Prevenção de Perdas'
                  : resultadoDocumento.modulo === 'uniformes'
                  ? '👔 Abrir no Módulo de Uniformes'
                  : resultadoDocumento.modulo === 'vendas'
                  ? '🛍️ Abrir em Vendas / PDV'
                  : resultadoDocumento.modulo === 'ordem-servico'
                  ? '🔧 Abrir Ordem de Serviço'
                  : '🚀 Abrir Registro no Módulo'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

