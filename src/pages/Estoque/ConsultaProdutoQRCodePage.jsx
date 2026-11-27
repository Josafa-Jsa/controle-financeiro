// src/pages/Estoque/ConsultaProdutoQRCodePage.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { toast } from 'react-toastify';
import {
  buscarProdutoPorCodigoOuQRCode,
  listarProdutos,
  sincronizarEstoqueDoServidor,
} from '../../services/estoqueService';
import {
  decodificarQRCode,
  buscarInformacoesCompletasDocumento,
  solicitarPermissaoUniversalCamera,
} from '../../utils/qrCodeService';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './consultaProdutos.css';

// Emite um bipe sonoro de alta definição característico de leitores industriais
function tocarBipeLeitor() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, ctx.currentTime);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch (_) {}
}

export default function ConsultaProdutoQRCodePage() {
  const navigate = useNavigate();

  // Fases: 'solicitar_permissao' -> 'scanner' -> 'resultado'
  const [fase, setFase] = useState(() => {
    return sessionStorage.getItem('jsa_camera_consent_produtos') === 'true'
      ? 'scanner'
      : 'solicitar_permissao';
  });

  const [camerasDisponiveis, setCamerasDisponiveis] = useState([]);
  const [cameraSelecionada, setCameraSelecionada] = useState('');
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [erroCamera, setErroCamera] = useState('');
  const [produtoEncontrado, setProdutoEncontrado] = useState(null);
  const [documentoEncontrado, setDocumentoEncontrado] = useState(null);
  const [codigoManual, setCodigoManual] = useState('');
  const [processando, setProcessando] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [autoRedirecionar, setAutoRedirecionar] = useState(true);

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraDirectInputRef = useRef(null);
  const timerRef = useRef(null);

  // Sincroniza produtos ao iniciar a página
  useEffect(() => {
    sincronizarEstoqueDoServidor().catch(() => {});
  }, []);

  // Inicializa câmeras caso a permissão já tenha sido concedida
  useEffect(() => {
    if (fase === 'scanner') {
      inicializarDispositivosCamera();
    } else {
      encerrarCamera();
    }

    return () => {
      encerrarCamera();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fase]);

  // Inicia ou reinicia o scanner quando a câmera selecionada mudar manualmente
  useEffect(() => {
    if (fase === 'scanner' && cameraSelecionada && !produtoEncontrado && cameraAtiva) {
      iniciarScanner(cameraSelecionada);
    }
  }, [cameraSelecionada]);

  // Contagem regressiva para redirecionamento automático para a tela do produto
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      if (produtoEncontrado && autoRedirecionar) {
        handleIrParaTelaProduto(produtoEncontrado.id);
      }
      return;
    }

    const t = setTimeout(() => {
      setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearTimeout(t);
  }, [countdown, produtoEncontrado, autoRedirecionar]);

  // Dispara a câmera nativa do aparelho (100% compatível com HTTP, iPhone, Android e Desktop)
  const handleDispararCameraNativa = () => {
    if (cameraDirectInputRef.current) {
      cameraDirectInputRef.current.click();
    }
  };

  // Solicitação explícita e forçada de permissão ao usuário (Ignora bloqueios de rede/HTTP)
  const handleConcordarPermissaoCamera = async () => {
    setErroCamera('');
    setProcessando(true);
    sessionStorage.setItem('jsa_camera_consent_produtos', 'true');
    setFase('scanner');

    try {
      const videoDevices = await solicitarPermissaoUniversalCamera().catch(() => []);
      if (videoDevices && videoDevices.length > 0) {
        setCamerasDisponiveis(videoDevices);
        const traseira = videoDevices.find((c) =>
          c.label.toLowerCase().includes('back') ||
          c.label.toLowerCase().includes('traseira') ||
          c.label.toLowerCase().includes('environment')
        );
        const alvoId = traseira ? traseira.deviceId : videoDevices[0].deviceId;
        setCameraSelecionada(alvoId);
      }
    } catch (_) {}

    toast.success('Câmera autorizada! Abrindo leitor...');
    setProcessando(false);
    setTimeout(() => {
      iniciarScanner();
    }, 100);
  };

  const inicializarDispositivosCamera = async () => {
    setErroCamera('');
    try {
      const dispositivos = await Html5Qrcode.getCameras().catch(() => []);
      if (dispositivos && dispositivos.length > 0) {
        setCamerasDisponiveis(dispositivos);
        const traseira = dispositivos.find((c) =>
          c.label.toLowerCase().includes('back') ||
          c.label.toLowerCase().includes('traseira') ||
          c.label.toLowerCase().includes('environment')
        );
        const alvoId = traseira ? traseira.id : dispositivos[0].id;
        setCameraSelecionada(alvoId);
        iniciarScanner(alvoId);
      } else {
        iniciarScanner();
      }
    } catch (_) {
      iniciarScanner();
    }
  };

  // Inicializador robusto de scanner (tenta stream ao vivo e se o navegador restringir abre a câmera nativa)
  const iniciarScanner = async (cameraIdAlvo) => {
    try {
      await encerrarCamera();
      setErroCamera('');

      const html5QrCode = new Html5Qrcode('qr-reader-produtos');
      scannerRef.current = html5QrCode;

      const config = {
        fps: 20,
        qrbox: { width: 260, height: 260 },
        aspectRatio: 1.0,
      };

      const onSuccess = (decodedText) => {
        handleLeituraSucesso(decodedText);
      };
      const onFrame = () => {};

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
        }
      }

      if (!sucesso) {
        throw ultimoErro || new Error('Transmissão ao vivo indisponível neste navegador.');
      }

      setCameraAtiva(true);
      setErroCamera('');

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
      // Força abertura direta da câmera nativa do aparelho
      setTimeout(() => {
        handleDispararCameraNativa();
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

  // Processa a leitura de QR Code ou código de barras
  const handleLeituraSucesso = (textoLido) => {
    if (processando) return;
    setProcessando(true);
    tocarBipeLeitor();

    try {
      if (navigator.vibrate) {
        navigator.vibrate([70, 40, 70]);
      }
    } catch (_) {}

    encerrarCamera();

    const decodificado = decodificarQRCode(textoLido);
    const termoBusca = decodificado?.id || textoLido;

    // 1. Tenta buscar produto no estoque
    const produto = buscarProdutoPorCodigoOuQRCode(termoBusca);

    if (produto) {
      setDocumentoEncontrado(null);
      setProdutoEncontrado(produto);
      toast.success(`🎉 Produto Localizado: ${produto.nome}!`);
      // Inicia contagem regressiva para ir à tela do produto
      if (autoRedirecionar) {
        setCountdown(3);
      }
      setProcessando(false);
      return;
    }

    // 2. Se não for produto, verifica se é um documento oficial emitido pelo sistema
    // (Uniformes: Unifi-2026-0001, Prevenção: OC-2026-0001, OS: OS-2026-000001, Vendas: VD-2026-0000000001, etc.)
    const docInfo = buscarInformacoesCompletasDocumento(decodificado || textoLido);
    if (docInfo && docInfo.encontrado) {
      setProdutoEncontrado(null);
      setDocumentoEncontrado(docInfo);
      toast.success(`📄 Documento Identificado: ${docInfo.titulo}!`);
      setProcessando(false);
      return;
    }

    // 3. Nem produto nem documento encontrado
    toast.warn(`Nenhum produto cadastrado ou documento encontrado com o código "${textoLido}".`);
    setDocumentoEncontrado(null);
    setProdutoEncontrado({
      naoEncontrado: true,
      codigoLido: textoLido,
    });

    setProcessando(false);
  };

  // Upload de arquivo de imagem para escanear QR Code
  const handleUploadFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setProcessando(true);
      const html5QrCode = new Html5Qrcode('qr-reader-file-temp');
      const decodedText = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();

      handleLeituraSucesso(decodedText);
    } catch (err) {
      console.warn('Erro ao escanear imagem de arquivo:', err);
      toast.error('Nenhum código legível detectado nesta foto. Tente uma imagem mais aproximada e nítida.');
    } finally {
      setProcessando(false);
      e.target.value = '';
    }
  };

  // Busca manual por texto ou leitor ótico USB
  const handleBuscaManualSubmit = (e) => {
    if (e) e.preventDefault();
    if (!codigoManual.trim()) {
      toast.warn('Por favor, digite o código do produto ou documento.');
      return;
    }
    handleLeituraSucesso(codigoManual.trim());
  };

  // Direcionamento para a tela do produto scaneado
  const handleIrParaTelaProduto = (id) => {
    encerrarCamera();
    navigate(`/estoque?produtoId=${encodeURIComponent(id)}`);
  };

  const handleEscanearOutro = () => {
    setProdutoEncontrado(null);
    setDocumentoEncontrado(null);
    setCountdown(null);
    setCodigoManual('');
    if (cameraSelecionada) {
      iniciarScanner(cameraSelecionada);
    }
  };

  return (
    <div className="consulta-produtos-container">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Cabeçalho da Página */}
      <div className="consulta-produtos-header">
        <div className="consulta-produtos-title">
          <span style={{ fontSize: '32px' }}>📷</span>
          <div>
            <h1>Consulta de Produtos • Leitor de QR Code</h1>
            <p>Escaneamento óptico com câmera em tempo real para identificação instantânea de itens do estoque.</p>
          </div>
        </div>

        <button
          type="button"
          className="btn-voltar-estoque"
          onClick={() => {
            encerrarCamera();
            navigate('/estoque');
          }}
        >
          <span>📦</span> Ir para Controle de Estoque
        </button>
      </div>

      {/* DIV TEMPORÁRIA INVISÍVEL PARA LEITURA DE ARQUIVOS */}
      <div id="qr-reader-file-temp" style={{ display: 'none' }} />

      {/* INPUT NATIVO DE CÂMERA (FORÇA ABERTURA DA CÂMERA EM QUALQUER DISPOSITIVO / HTTP) */}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={cameraDirectInputRef}
        onChange={handleUploadFoto}
        style={{ display: 'none' }}
      />

      {/* =================================================== */}
      {/* TELA 1: SOLICITAÇÃO EXPLÍCITA DE PERMISSÃO DA CÂMERA */}
      {/* =================================================== */}
      {fase === 'solicitar_permissao' && (
        <div className="permissao-camera-card">
          <div className="permissao-camera-icon-wrapper">
            <span>📸</span>
          </div>

          <h2>Permissão para Utilizar a Câmera</h2>
          <p className="permissao-desc">
            Para realizar a consulta e identificação rápida de produtos através do QR Code ou Código de Barras,
            o sistema necessita da sua autorização para ativar a câmera deste aparelho.
          </p>

          <div className="permissao-vantagens-lista">
            <div className="permissao-vantagem-item">
              <span className="icon">⚡</span>
              <span><strong>Detecção instantânea:</strong> Aponte a câmera e o produto é reconhecido imediatamente.</span>
            </div>
            <div className="permissao-vantagem-item">
              <span className="icon">🔒</span>
              <span><strong>100% Seguro & Privado:</strong> O vídeo é processado localmente no seu navegador e não é gravado.</span>
            </div>
            <div className="permissao-vantagem-item">
              <span className="icon">📱</span>
              <span><strong>Compatibilidade Total:</strong> Suporte a câmeras traseiras e frontais em celulares, tablets e computadores.</span>
            </div>
          </div>

          {erroCamera && (
            <div style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)', padding: '10px 14px', borderRadius: '8px', marginBottom: '18px', fontSize: '13px', textAlign: 'left' }}>
              ⚠️ {erroCamera}
            </div>
          )}

          <div className="permissao-acoes">
            <button
              type="button"
              className="btn-concordar-camera"
              onClick={handleConcordarPermissaoCamera}
              disabled={processando}
            >
              <span>📸</span> Concordar e Ativar Câmera
            </button>

            <button
              type="button"
              className="btn-manual-alternativa"
              onClick={() => {
                setFase('scanner');
              }}
            >
              <span>⌨️</span> Digitar Código Manualmente
            </button>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* TELA 2 & 3: SCANNER AO VIVO OU FICHA DO PRODUTO     */}
      {/* =================================================== */}
      {fase === 'scanner' && (
        <div className="scanner-view-container">
          {/* COLUNA ESQUERDA: CÂMERA OU FICHA DO PRODUTO / DOCUMENTO */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {!produtoEncontrado && !documentoEncontrado ? (
              <div className="scanner-camera-box">
                <div className="scanner-camera-header">
                  <div className="scanner-status-badge">
                    <span style={{ fontSize: '10px' }}>🟢</span>
                    <span>{cameraAtiva ? 'Câmera Ativa • Aguardando Código' : 'Inicializando Câmera...'}</span>
                  </div>

                  <div className="scanner-controls-top">
                    {camerasDisponiveis.length > 1 && (
                      <select
                        className="scanner-select-camera"
                        value={cameraSelecionada}
                        onChange={(e) => setCameraSelecionada(e.target.value)}
                        title="Alternar entre câmeras do dispositivo"
                      >
                        {camerasDisponiveis.map((cam, idx) => (
                          <option key={cam.id || idx} value={cam.id}>
                            📷 {cam.label || `Câmera ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Viewport do Leitor */}
                <div className="scanner-viewport-relative">
                  <div
                    id="qr-reader-produtos"
                    style={{
                      width: '100%',
                      height: '100%',
                      display: cameraAtiva && !erroCamera ? 'block' : 'none',
                    }}
                  />

                  {/* Mira Holográfica HUD com cantos iluminados e laser */}
                  {cameraAtiva && !erroCamera && (
                    <div className="scanner-hud-overlay">
                      <div className="scanner-hud-corner tl" />
                      <div className="scanner-hud-corner tr" />
                      <div className="scanner-hud-corner bl" />
                      <div className="scanner-hud-corner br" />
                      <div className="scanner-laser-line" />
                    </div>
                  )}

                  {!cameraAtiva && !erroCamera && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        color: '#94a3b8',
                        padding: '30px',
                        zIndex: 5,
                      }}
                    >
                      <span style={{ fontSize: '38px', display: 'block', marginBottom: '10px' }}>⏳</span>
                      <span style={{ fontSize: '14px', fontWeight: 500 }}>Conectando à câmera...</span>
                    </div>
                  )}

                  {!cameraAtiva && erroCamera && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '24px',
                        zIndex: 5,
                        width: '100%',
                        height: '100%',
                        boxSizing: 'border-box',
                        background: 'radial-gradient(circle at center, rgba(15, 23, 42, 0.95) 0%, rgba(3, 7, 18, 0.98) 100%)',
                      }}
                    >
                      <span style={{ fontSize: '42px', display: 'block', marginBottom: '10px' }}>📸</span>
                      <h4 style={{ margin: '0 0 6px', color: '#f8fafc', fontSize: '16px', fontWeight: 700 }}>
                        Câmera Pronta para Escanear
                      </h4>
                      <p style={{ margin: '0 0 16px', fontSize: '13px', maxWidth: '320px', lineHeight: 1.45, color: '#94a3b8' }}>
                        Clique no botão abaixo para abrir a câmera do aparelho e apontar para o código do produto ou documento:
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '280px' }}>
                        <button
                          type="button"
                          className="btn-concordar-camera"
                          onClick={handleDispararCameraNativa}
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
                            fontWeight: 700,
                          }}
                        >
                          <span>📸</span> Abrir Câmera do Aparelho
                        </button>

                        <button
                          type="button"
                          onClick={() => iniciarScanner()}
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
                  )}
                </div>

                <div className="scanner-dicas-footer">
                  💡 Aponte a lente para o QR Code ou código de barras do relatório, guia de remessa ou produto.
                </div>
              </div>
            ) : documentoEncontrado ? (
              /* DOCUMENTO OFICIAL IDENTIFICADO (UNIFORMES, PREVENÇÃO, OS, VENDAS, RH) */
              <div className="produto-scaneado-card" style={{ borderLeft: '4px solid #38bdf8' }}>
                <div className="produto-scaneado-header">
                  <div className="produto-scaneado-info-topo">
                    <div
                      className="produto-scaneado-avatar"
                      style={{ background: 'rgba(56, 189, 248, 0.15)', borderColor: '#38bdf8' }}
                    >
                      {documentoEncontrado.modulo === 'uniformes'
                        ? '👕'
                        : documentoEncontrado.modulo === 'prevencao'
                        ? '🛡️'
                        : documentoEncontrado.modulo === 'ordem-servico'
                        ? '📝'
                        : documentoEncontrado.modulo === 'vendas'
                        ? '🛒'
                        : '📄'}
                    </div>
                    <div>
                      <h2 className="produto-scaneado-nome">{documentoEncontrado.titulo}</h2>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '4px' }}>
                        <span
                          className="produto-scaneado-codigo"
                          style={{ color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' }}
                        >
                          Cód. Registro: {documentoEncontrado.registro?.numero || documentoEncontrado.registro?.id || documentoEncontrado.id}
                        </span>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          Módulo:{' '}
                          <strong style={{ color: '#e2e8f0', textTransform: 'uppercase' }}>
                            {documentoEncontrado.modulo}
                          </strong>
                        </span>
                        <span
                          style={{
                            background: '#059669',
                            color: '#fff',
                            fontSize: '11px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: 800,
                          }}
                        >
                          ✓ AUTENTICADO
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p style={{ margin: '12px 0 16px', color: '#cbd5e1', fontSize: '13.5px', lineHeight: 1.5 }}>
                  {documentoEncontrado.subtitulo}
                </p>

                {/* Grade de Detalhes Oficiais do Documento */}
                <div className="produto-scaneado-grid">
                  <div className="produto-metric-box destaque-verde">
                    <div className="label">Código Oficial</div>
                    <div className="valor" style={{ fontSize: '15px' }}>
                      {documentoEncontrado.registro?.numero || documentoEncontrado.id}
                    </div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Unidade / Filial</div>
                    <div className="valor" style={{ fontSize: '14px' }}>
                      {documentoEncontrado.registro?.filial ||
                        documentoEncontrado.registro?.filialOrigem ||
                        'Todas as Unidades'}
                    </div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Tipo de Registro</div>
                    <div className="valor" style={{ fontSize: '14px', textTransform: 'capitalize' }}>
                      {String(documentoEncontrado.tipo || 'Relatório').replace('_', ' ')}
                    </div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Data de Registro</div>
                    <div className="valor" style={{ fontSize: '13px' }}>
                      {documentoEncontrado.registro?.criadoEm
                        ? new Date(documentoEncontrado.registro.criadoEm).toLocaleDateString('pt-BR')
                        : new Date().toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                </div>

                {/* Ações para o Documento Localizado */}
                <div className="produto-scaneado-acoes">
                  <button
                    type="button"
                    className="btn-ir-tela-produto"
                    onClick={() => {
                      encerrarCamera();
                      const docId = documentoEncontrado.registro?.numero || documentoEncontrado.id;
                      if (documentoEncontrado.modulo === 'uniformes') {
                        navigate(`/uniformes?consultaDoc=${encodeURIComponent(docId)}`);
                      } else if (documentoEncontrado.modulo === 'prevencao') {
                        navigate(`/prevencao?abrirOc=${encodeURIComponent(docId)}`);
                      } else if (documentoEncontrado.modulo === 'ordem-servico') {
                        navigate(`/ordem-servico?numeroOS=${encodeURIComponent(docId)}`);
                      } else if (documentoEncontrado.modulo === 'vendas') {
                        navigate(`/vendas?vendaId=${encodeURIComponent(docId)}`);
                      } else if (documentoEncontrado.modulo === 'rh') {
                        navigate('/rh');
                      } else {
                        navigate('/estoque');
                      }
                    }}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                      borderColor: '#38bdf8',
                    }}
                  >
                    <span>➔</span> Abrir no Módulo de{' '}
                    {documentoEncontrado.modulo === 'uniformes'
                      ? 'Uniformes'
                      : documentoEncontrado.modulo === 'prevencao'
                      ? 'Prevenção de Perdas'
                      : documentoEncontrado.modulo === 'ordem-servico'
                      ? 'Ordem de Serviço'
                      : String(documentoEncontrado.modulo || 'Documento').toUpperCase()}
                  </button>

                  <button
                    type="button"
                    className="btn-escanear-outro"
                    onClick={handleEscanearOutro}
                  >
                    <span>📷</span> Escanear Outro Código
                  </button>
                </div>
              </div>
            ) : produtoEncontrado.naoEncontrado ? (
              /* CÓDIGO NÃO LOCALIZADO (PRODUTO OU DOCUMENTO) */
              <div className="produto-scaneado-card" style={{ borderColor: '#ef4444' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                  <span style={{ fontSize: '36px' }}>❌</span>
                  <div>
                    <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '18px' }}>
                      Código Não Localizado
                    </h3>
                    <p style={{ margin: '4px 0 0', color: '#cbd5e1', fontSize: '13px' }}>
                      Nenhum produto cadastrado no estoque ou documento oficial corresponde ao código{' '}
                      <strong style={{ color: '#38bdf8' }}>"{produtoEncontrado.codigoLido}"</strong>.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
                  <button
                    type="button"
                    className="btn-ir-tela-produto"
                    onClick={() => {
                      encerrarCamera();
                      navigate(`/estoque?novoCodigo=${encodeURIComponent(produtoEncontrado.codigoLido)}`);
                    }}
                    style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', borderColor: '#60a5fa' }}
                  >
                    <span>➕</span> Cadastrar Este Produto Agora
                  </button>

                  <button
                    type="button"
                    className="btn-escanear-outro"
                    onClick={handleEscanearOutro}
                  >
                    <span>📷</span> Tentar Outro Código
                  </button>
                </div>
              </div>
            ) : (
              /* PRODUTO SCANEADO COM SUCESSO (DIRECIONAMENTO PARA A TELA DO PRODUTO) */
              <div className="produto-scaneado-card">
                <div className="produto-scaneado-header">
                  <div className="produto-scaneado-info-topo">
                    <div className="produto-scaneado-avatar">
                      {produtoEncontrado.tipoItem === 'servico' ? '🛠️' : '📦'}
                    </div>
                    <div>
                      <h2 className="produto-scaneado-nome">{produtoEncontrado.nome}</h2>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="produto-scaneado-codigo">
                          Cód: {produtoEncontrado.codigo || `PROD-${produtoEncontrado.id}`}
                        </span>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          Categoria: <strong style={{ color: '#e2e8f0' }}>{produtoEncontrado.categoria || 'Geral'}</strong>
                        </span>
                        {produtoEncontrado.bloqueado && (
                          <span style={{ background: '#ef4444', color: '#fff', fontSize: '11px', padding: '2px 8px', borderRadius: '4px', fontWeight: 800 }}>
                            🚫 BLOQUEADO
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Banner de Direcionamento Automático */}
                  {countdown !== null && (
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '12px', color: '#34d399', fontWeight: 700 }}>
                        🚀 Redirecionando para a tela do produto em {countdown}s...
                      </span>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setCountdown(null);
                            setAutoRedirecionar(false);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94a3b8',
                            fontSize: '11px',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          Cancelar redirecionamento automático
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Métricas e Ficha Técnica Resumida */}
                <div className="produto-scaneado-grid">
                  <div className={`produto-metric-box ${Number(produtoEncontrado.quantidade || 0) < Number(produtoEncontrado.estoqueMinimo || 0) ? 'destaque-alerta' : 'destaque-verde'}`}>
                    <div className="label">Quantidade em Estoque</div>
                    <div className="valor">{produtoEncontrado.quantidade || 0} un</div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Estoque Mínimo</div>
                    <div className="valor">{produtoEncontrado.estoqueMinimo || 0} un</div>
                  </div>

                  <div className="produto-metric-box destaque-verde">
                    <div className="label">Preço de Venda</div>
                    <div className="valor">
                      R$ {Number(produtoEncontrado.valorVenda || produtoEncontrado.valorUnitario || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Preço de Custo</div>
                    <div className="valor">
                      R$ {Number(produtoEncontrado.valorCusto || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div className="produto-metric-box">
                    <div className="label">Margem de Lucro</div>
                    <div className="valor">{produtoEncontrado.porcentagemLucro || 0}%</div>
                  </div>
                </div>

                {/* Ações: Direcionar para a Tela do Produto Scaneado */}
                <div className="produto-scaneado-acoes">
                  <button
                    type="button"
                    className="btn-ir-tela-produto"
                    onClick={() => handleIrParaTelaProduto(produtoEncontrado.id)}
                  >
                    <span>➔</span> Direcionar para a Tela do Produto no Estoque
                  </button>

                  <button
                    type="button"
                    className="btn-escanear-outro"
                    onClick={handleEscanearOutro}
                  >
                    <span>📷</span> Escanear Outro Produto
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* COLUNA DIREITA: BUSCA MANUAL E ATALHOS */}
          <div className="scanner-sidebar-box">
            <h3 className="scanner-sidebar-title">
              <span>⌨️</span> Consulta Manual ou Leitor USB
            </h3>

            <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>
              Digite o código de um produto ou código de registro de documento oficial (ex: Unifi-2026-0001, OC-2026-0001, OS-2026-000001, VD) ou use leitor USB:
            </p>

            <form className="busca-manual-form" onSubmit={handleBuscaManualSubmit}>
              <input
                type="text"
                className="busca-manual-input"
                placeholder="Ex: Unifi-2026-0001, OC-2026-0001, PROD-001..."
                value={codigoManual}
                onChange={(e) => setCodigoManual(e.target.value)}
                autoFocus
              />

              <button type="submit" className="btn-buscar-manual">
                <span>🔍</span> Consultar Código / Documento
              </button>
            </form>

            <hr style={{ borderColor: '#334155', margin: '4px 0' }} />

            <h3 className="scanner-sidebar-title">
              <span>📁</span> Carregar Foto com QR Code
            </h3>

            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleUploadFoto}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              className="btn-upload-foto"
              onClick={() => fileInputRef.current?.click()}
            >
              <span>📷</span> Selecionar Imagem da Galeria
            </button>

            <div style={{ marginTop: 'auto', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '10px', padding: '14px', fontSize: '12px', color: '#cbd5e1' }}>
              <strong style={{ color: '#38bdf8', display: 'block', marginBottom: '4px' }}>
                🔒 Controle de Acesso Ativo
              </strong>
              Este módulo de leitura e consulta está vinculado ao gerenciador de permissões no AdminPage. Somente operadores autorizados têm acesso à tela.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

