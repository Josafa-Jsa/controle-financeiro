// src/components/Modais/ModalEvidencias.jsx
import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { getUser, setUser } from '../../auth/auth';
import { api } from '../../api/client';
import { logEvent } from '../../utils/logger';
import {
  enviarMensagemWhatsAppReal,
  normalizarTelefoneKey,
  registrarMensagemEnviadaBot,
} from '../../services/whatsappWebService';
import {
  uploadArquivoEvidencia,
  resolveMediaUrl,
  obterUrlsCandidatasVideo,
  reotimizarVideoEvidencia,
  obterUrlDownloadVideo,
  downloadVideoEvidenciaMP4,
} from '../../services/prevencaoService';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import ModalConfirmacaoSistema from '../../components/Visual Geral do Sistema/ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

export const TIPOS_EVIDENCIA = [
  { label: '📹 Vídeo', value: 'Vídeo' },
  { label: '📷 Imagem', value: 'Imagem' },
  { label: '📄 Documento', value: 'Documento' },
  { label: '📝 Relatório', value: 'Relatório' },
  { label: '🎙️ Áudio', value: 'Áudio' },
  { label: '📁 Outros', value: 'Outros' },
];

export default function ModalEvidencias({
  isOpen,
  onClose,
  ocorrencia,
  onSaveEvidencias,
  onAddEventoCustodia,
}) {
  const [abaAtiva, setAbaAtiva] = useState('evidencias'); // 'evidencias' ou 'custodia'
  const [listaEvidencias, setListaEvidencias] = useState([]);
  const [historicoCustodia, setHistoricoCustodia] = useState([]);

  // Form para Nova Evidência
  const [novaEvidencia, setNovaEvidencia] = useState({
    tipo: 'Vídeo',
    camera: '',
    local: '',
    data: '',
    horaInicio: '',
    horaFim: '',
    arquivoNome: '',
    arquivoUrl: '',
    caminhoOrigem: '',
    observacao: '',
  });

  const [isUploading, setIsUploading] = useState(false);

  // Reanexar arquivo em evidências existentes (ex: links locais ou blob expirado)
  const reanexarInputRef = React.useRef(null);
  const [evidenciaReanexandoId, setEvidenciaReanexandoId] = useState(null);

  const dispararReanexarArquivo = (evId) => {
    setEvidenciaReanexandoId(evId);
    if (reanexarInputRef.current) {
      reanexarInputRef.current.value = '';
      reanexarInputRef.current.click();
    }
  };

  const handleExecutarReanexarArquivo = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !evidenciaReanexandoId) return;

    setIsUploading(true);
    toast.info(`Processando e salvando vídeo "${file.name}" no servidor com conversão direta para web...`);

    try {
      const uploadRes = await uploadArquivoEvidencia(file);
      if (uploadRes && uploadRes.url) {
        const novaLista = listaEvidencias.map((item) => {
          if (item.id === evidenciaReanexandoId) {
            return {
              ...item,
              arquivoNome: uploadRes.originalName || file.name,
              arquivoUrl: uploadRes.url,
              caminhoOrigem: uploadRes.url,
              dataHoraUpload: new Date().toISOString(),
            };
          }
          return item;
        });

        setListaEvidencias(novaLista);
        onSaveEvidencias({
          id: ocorrencia.id,
          evidencias: novaLista,
          usuario: nomeOperador,
        });

        // Se o preview estiver aberto, atualiza imediatamente para reproduzir
        if (previewMedia) {
          const resolved = resolveMediaUrl(uploadRes.url);
          setVideoError(false);
          setPreviewMedia({
            ...previewMedia,
            url: resolved,
            rawUrl: uploadRes.url,
            caminho: uploadRes.url,
            nome: uploadRes.originalName || file.name,
          });
        }

        toast.success(`Vídeo salvo com sucesso no servidor e pronto para reprodução direta!`);
      }
    } catch (err) {
      console.error('Erro ao salvar arquivo no servidor:', err);
      toast.error(`Falha ao salvar arquivo: ${err.message}`);
    } finally {
      setIsUploading(false);
      setEvidenciaReanexandoId(null);
      e.target.value = '';
    }
  };

  // Evento Manual de Custódia
  const [novoEventoTexto, setNovoEventoTexto] = useState('');

  // Preview de Mídia
  const [previewMedia, setPreviewMedia] = useState(null);
  const [videoError, setVideoError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(true);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [candidataIndex, setCandidataIndex] = useState(0);
  const [isOtimizandoVideo, setIsOtimizandoVideo] = useState(false);
  const videoRef = useRef(null);
  const [modalConfirmarRemocao, setModalConfirmarRemocao] = useState({ isOpen: false, id: null, numeroSeq: null });

  const usuario = getUser();
  const nomeOperador = usuario?.name || usuario?.nome || usuario?.email || 'Operador';

  const candidataUrls = React.useMemo(() => {
    if (!previewMedia || previewMedia.tipo !== 'Vídeo') return [];
    return obterUrlsCandidatasVideo(previewMedia.rawUrl || previewMedia.url);
  }, [previewMedia]);

  const activeVideoUrl = candidataUrls[candidataIndex] || previewMedia?.url || '';

  const formatarTempo = (segundos = 0) => {
    if (isNaN(segundos) || segundos < 0) return '00:00';
    const min = Math.floor(segundos / 60);
    const seg = Math.floor(segundos % 60);
    return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
  };

  const handleSeek = (e) => {
    const novoTempo = parseFloat(e.target.value);
    setVideoCurrentTime(novoTempo);
    if (videoRef.current) {
      videoRef.current.currentTime = novoTempo;
    }
  };

  const handleVideoError = () => {
    console.warn(`[VideoPlayer] Erro na URL candidata ${candidataIndex}: ${activeVideoUrl}`);
    if (candidataIndex + 1 < candidataUrls.length) {
      console.log(`[VideoPlayer] Tentando próxima URL candidata: ${candidataUrls[candidataIndex + 1]}`);
      setCandidataIndex((prev) => prev + 1);
    } else {
      setVideoError(true);
    }
  };

  const handleReotimizarVideoAtual = async () => {
    if (!previewMedia) return;
    const alvo = previewMedia.nome || previewMedia.rawUrl || previewMedia.url;
    setIsOtimizandoVideo(true);
    toast.info(`Otimizando vídeo com codec web H.264 e FastStart no servidor...`);
    try {
      const res = await reotimizarVideoEvidencia(alvo);
      toast.success(res.message || 'Vídeo otimizado com sucesso!');
      setVideoError(false);
      setCandidataIndex(0);
      if (videoRef.current) {
        videoRef.current.load();
      }
    } catch (err) {
      toast.error(`Falha ao otimizar vídeo: ${err.message}`);
    } finally {
      setIsOtimizandoVideo(false);
    }
  };

  const [copiouCaminho, setCopiouCaminho] = useState(false);

  const handleCopiarCaminho = (texto) => {
    if (!texto) return;
    try {
      navigator.clipboard.writeText(texto);
      setCopiouCaminho(true);
      toast.success('Caminho do arquivo copiado para a área de transferência!');
      setTimeout(() => setCopiouCaminho(false), 2500);
    } catch (_) {
      toast.info('Selecione o caminho e use Ctrl+C para copiar.');
    }
  };

  const abrirPreviewVideo = (ev) => {
    setVideoError(false);
    setCandidataIndex(0);
    const resolved = resolveMediaUrl(ev.arquivoUrl);
    setPreviewMedia({
      ...ev,
      tipo: 'Vídeo',
      url: resolved,
      rawUrl: ev.arquivoUrl,
      nome: ev.arquivoNome,
      caminho: ev.caminhoOrigem || ev.arquivoUrl,
    });
  };

  const lastDownloadNotifyRef = useRef(new Map());

  const handleDownloadMP4ComNotificacao = async (rawUrl, nomeSugerido = '', evidenciaObj = null) => {
    try {
      toast.info('Iniciando download do vídeo em MP4 com legenda JSA...');
      downloadVideoEvidenciaMP4(rawUrl, nomeSugerido);

      // Proteção contra múltiplos cliques ou downloads repetidos da mesma evidência em < 8s
      const notifyKey = `${rawUrl}_${evidenciaObj?.id || evidenciaObj?.numeroSequencial || ''}`;
      const nowTs = Date.now();
      const lastNotify = lastDownloadNotifyRef.current.get(notifyKey) || 0;
      if (nowTs - lastNotify < 8000) {
        return;
      }
      lastDownloadNotifyRef.current.set(notifyKey, nowTs);

      const u = getUser() || {};
      const nomeUsuario = (u.name || u.nome || u.username || 'Usuário').trim();
      const numEvidencia =
        evidenciaObj?.numeroSequencial ||
        (evidenciaObj?.id ? `#${String(evidenciaObj.id).slice(-3)}` : '#001');
      const codOcorrencia =
        ocorrencia?.numero ||
        ocorrencia?.codigo ||
        (ocorrencia?.id ? `OC-${ocorrencia.id}` : 'Ocorrência');

      let rawPhone = u.whatsapp || u.telefone || u.whatsapp_numero || u.phone;
      if (!rawPhone) {
        try {
          const rawUsers = localStorage.getItem('users') || localStorage.getItem('auth_users');
          if (rawUsers) {
            const list = JSON.parse(rawUsers);
            if (Array.isArray(list)) {
              const found = list.find(
                (item) =>
                  (u.id && item.id === u.id) ||
                  (u.username && item.username === u.username) ||
                  (u.email && item.email === u.email)
              );
              if (found && (found.whatsapp || found.telefone)) {
                rawPhone = found.whatsapp || found.telefone;
                u.whatsapp = rawPhone;
                setUser(u);
              }
            }
          }
        } catch (_) {}
      }

      if (!rawPhone && (u.id || u.username || u.email)) {
        try {
          const res = await api.get(`/users/${u.id || u.username || u.email}`);
          if (res?.data?.whatsapp || res?.data?.telefone) {
            rawPhone = res.data.whatsapp || res.data.telefone;
            u.whatsapp = rawPhone;
            setUser(u);
          }
        } catch (_) {}
      }

      if (rawPhone) {
        const digits = String(rawPhone).replace(/\D/g, '');
        if (digits.length >= 10) {
          const numeroNormalizado = normalizarTelefoneKey(digits);
          const mensagemTexto =
`Olá ${nomeUsuario} tudo bem?
Notei que você realizou o download da evidencia ${numEvidencia}, da ocorrencia ${codOcorrencia}, fique tranquilo(a), essa mensagem é apenas um informativo.
A JSA Soluções Tecnológicas agradece a preferencia, tenha um excelente trabalho! 🚀`;

          try {
            await enviarMensagemWhatsAppReal(numeroNormalizado, mensagemTexto);
            try {
              registrarMensagemEnviadaBot(
                numeroNormalizado,
                mensagemTexto,
                {
                  nome: nomeUsuario,
                  origem: 'download_mp4_evidencia',
                  dispararReal: false,
                },
                false
              );
            } catch (_) {}
          } catch (errZap) {
            console.warn('[Prevencao] Falha ao enviar WhatsApp informativo do download MP4:', errZap.message);
          }
        }
      }

      try {
        logEvent({
          modulo: 'Prevenção de Perdas',
          tela: 'Download de Evidências',
          acao: 'Download',
          type: 'prevencao',
          title: `Download de evidência MP4: ${nomeSugerido || numEvidencia}`,
          descricao: `Download da evidência ${numEvidencia} (${nomeSugerido || 'vídeo MP4'}) vinculada à ocorrência ${codOcorrencia}.`,
          screen: 'Download de Evidências',
          details: {
            usuario: nomeUsuario,
            evidencia: numEvidencia,
            ocorrencia: codOcorrencia,
            arquivo: nomeSugerido,
            origem: 'ModalEvidencias',
            url: rawUrl,
          },
          user: u,
        });
      } catch (_) {}
    } catch (err) {
      console.error('[Prevencao] Erro no download com notificação:', err);
    }
  };

  useEffect(() => {
    if (!isOpen || !ocorrencia) return;

    setListaEvidencias(Array.isArray(ocorrencia.evidencias) ? ocorrencia.evidencias : []);
    setHistoricoCustodia(Array.isArray(ocorrencia.historicoCustodia) ? ocorrencia.historicoCustodia : []);

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');

    setNovaEvidencia({
      tipo: 'Vídeo',
      camera: 'CAM-023',
      local: ocorrencia.local || 'Área de Monitoramento',
      data: `${yyyy}-${mm}-${dd}`,
      horaInicio: `${hh}:${min}:00`,
      horaFim: '',
      arquivoNome: '',
      arquivoUrl: '',
      caminhoOrigem: '',
      observacao: '',
    });

    setNovoEventoTexto('');
    setPreviewMedia(null);
    setVideoError(false);
    setCandidataIndex(0);
    setIsPlaying(false);
    setPlaybackRate(1);
    setIsMuted(true);
  }, [ocorrencia, isOpen]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        if (previewMedia) {
          setPreviewMedia(null);
        } else if (isOpen) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose, previewMedia]);

  // Inicializa e sincroniza a reprodução direta do vídeo CFTV
  useEffect(() => {
    if (previewMedia?.tipo === 'Vídeo' && videoRef.current) {
      const vid = videoRef.current;
      vid.defaultMuted = true;
      vid.muted = true;
      setIsMuted(true);
      setPlaybackRate(1);
      setVideoCurrentTime(0);

      try {
        vid.load();
      } catch (_) { }

      const onCanPlay = () => {
        vid.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      };

      vid.addEventListener('canplay', onCanPlay, { once: true });
      return () => {
        vid.removeEventListener('canplay', onCanPlay);
      };
    }
  }, [previewMedia?.url, activeVideoUrl]);

  if (!isOpen || !ocorrencia) return null;

  const handleInputChange = (campo, valor) => {
    setNovaEvidencia((prev) => ({ ...prev, [campo]: valor }));
  };

  const compressImage = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 800;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height = Math.round((height * MAX_WIDTH) / width);
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width = Math.round((width * MAX_HEIGHT) / height);
              height = MAX_HEIGHT;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.72);
            resolve(compressed);
          } else {
            resolve(e.target.result);
          }
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  // Upload protegido contra estouro de memória e salvamento do caminho real no servidor
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formatSize = (bytes) => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const tamanhoStr = formatSize(file.size);
    const isVideo = file.type.startsWith('video/') || /\.(mp4|mkv|avi|mov|dav|webm)$/i.test(file.name);
    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
    const tipoDetectado = isVideo ? 'Vídeo' : isImage ? 'Imagem' : novaEvidencia.tipo;

    // Registra nome do arquivo e indica status de upload (sem gravar blob provisório no banco)
    setNovaEvidencia((prev) => ({
      ...prev,
      tipo: tipoDetectado,
      arquivoNome: file.name,
      arquivoUrl: '',
      caminhoOrigem: 'Processando no servidor...',
      tamanho: tamanhoStr,
    }));

    setIsUploading(true);
    toast.info(`Processando ${isImage ? 'imagem' : isVideo ? 'vídeo' : 'arquivo'} "${file.name}" (${tamanhoStr})...`);

    try {
      // Faz o upload no servidor para que todos da filial possam reproduzir/visualizar permanentemente
      const uploadRes = await uploadArquivoEvidencia(file);
      if (uploadRes && uploadRes.url) {
        // Caminho preenchido automaticamente com a URL definitiva do servidor
        setNovaEvidencia((prev) => ({
          ...prev,
          tipo: tipoDetectado,
          arquivoNome: uploadRes.originalName || file.name,
          arquivoUrl: uploadRes.url,
          caminhoOrigem: uploadRes.url,
          tamanho: tamanhoStr,
        }));
        toast.success(`Vídeo salvo e pronto para reprodução: ${uploadRes.url}`);
      }
    } catch (err) {
      console.warn('Upload no servidor falhou:', err.message);
      if (isImage) {
        try {
          const compressed = await compressImage(file);
          setNovaEvidencia((prev) => ({
            ...prev,
            arquivoUrl: compressed,
            caminhoOrigem: file.name,
          }));
          toast.info(`Imagem comprimida anexada localmente.`);
        } catch (_) {
          toast.error(`Falha ao processar imagem: ${err.message}`);
        }
      } else {
        toast.error(`Falha no envio do vídeo: ${err.message}. Tente novamente.`);
        setNovaEvidencia((prev) => ({
          ...prev,
          arquivoUrl: '',
          caminhoOrigem: '',
        }));
      }
    } finally {
      setIsUploading(false);
    }

    e.target.value = '';
  };

  const handleAdicionarEvidencia = (e) => {
    e.preventDefault();

    const seqNum = `#${String(listaEvidencias.length + 1).padStart(3, '0')}`;
    const nomePadraoArquivo = novaEvidencia.arquivoNome || `evidencia_${ocorrencia.numero.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${novaEvidencia.camera.toLowerCase().replace(/[^a-z0-9]/g, '') || 'item'}.${novaEvidencia.tipo === 'Vídeo' ? 'mp4' : novaEvidencia.tipo === 'Imagem' ? 'jpg' : 'pdf'}`;

    const nova = {
      id: Date.now(),
      numeroSequencial: seqNum,
      tipo: novaEvidencia.tipo,
      camera: novaEvidencia.camera.trim(),
      local: novaEvidencia.local.trim(),
      data: novaEvidencia.data,
      horaInicio: novaEvidencia.horaInicio,
      horaFim: novaEvidencia.horaFim,
      arquivoNome: nomePadraoArquivo,
      arquivoUrl: novaEvidencia.arquivoUrl || '',
      caminhoOrigem: novaEvidencia.caminhoOrigem || novaEvidencia.arquivoUrl || '',
      tamanho: novaEvidencia.tamanho || '',
      adicionadoPor: nomeOperador,
      dataHoraUpload: new Date().toISOString(),
      observacao: novaEvidencia.observacao.trim(),
    };

    const novaLista = [...listaEvidencias, nova];
    setListaEvidencias(novaLista);

    // Salvar e atualizar cadeia de custódia
    onSaveEvidencias({
      id: ocorrencia.id,
      evidencias: novaLista,
      usuario: nomeOperador,
    });

    toast.success(`Evidência ${seqNum} (${nova.tipo}) registrada com sucesso!`);

    // Reset formulário
    setNovaEvidencia((prev) => ({
      ...prev,
      camera: '',
      horaFim: '',
      arquivoNome: '',
      arquivoUrl: '',
      tamanho: '',
      observacao: '',
    }));
  };

  const handleRemoverEvidencia = (id, numeroSeq) => {
    setModalConfirmarRemocao({ isOpen: true, id, numeroSeq });
  };

  const executarRemocaoEvidencia = () => {
    const { id, numeroSeq } = modalConfirmarRemocao;
    const filtrada = listaEvidencias.filter((ev) => ev.id !== id);
    setListaEvidencias(filtrada);

    onSaveEvidencias({
      id: ocorrencia.id,
      evidencias: filtrada,
      usuario: nomeOperador,
    });
    toast.info(`Evidência ${numeroSeq} removida.`);
    setModalConfirmarRemocao({ isOpen: false, id: null, numeroSeq: null });
  };

  const handleAdicionarEventoCustodiaManual = (e) => {
    if (e) e.preventDefault();
    if (!novoEventoTexto.trim()) return;

    onAddEventoCustodia({
      id: ocorrencia.id,
      acao: novoEventoTexto.trim(),
      usuario: nomeOperador,
    });

    setNovoEventoTexto('');
    toast.success('Evento registrado na cadeia de custódia!');
  };

  const handleAtalhoCustodia = (texto) => {
    onAddEventoCustodia({
      id: ocorrencia.id,
      acao: texto,
      usuario: nomeOperador,
    });
    toast.success('Evento registrado na cadeia de custódia!');
  };

  const formatarDataHoraCustodia = (iso) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    } catch {
      return iso;
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="modal-box prevencao-modal-amplo"
          onClick={(e) => e.stopPropagation()}
          aria-label="Evidências e Cadeia de Custódia"
        >
          {/* Cabeçalho */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '19px' }}>
                📁 Evidências & Cadeia de Custódia — {ocorrencia.numero}
              </h2>
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8' }}>
              Ocorrência: <strong style={{ color: '#00d2ff' }}>{ocorrencia.nome || ocorrencia.tipo}</strong>
            </div>
          </div>

          {/* Barra de Alternância de Abas: Evidências vs Cadeia de Custódia */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              borderBottom: '1px solid #283340',
              paddingBottom: '8px',
              marginBottom: '10px',
            }}
          >
            <button
              type="button"
              onClick={() => setAbaAtiva('evidencias')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: abaAtiva === 'evidencias' ? 700 : 500,
                cursor: 'pointer',
                background: abaAtiva === 'evidencias' ? '#3b82f6' : '#242b35',
                color: abaAtiva === 'evidencias' ? '#ffffff' : '#94a3b8',
                border: abaAtiva === 'evidencias' ? '1px solid #3b82f6' : '1px solid #334155',
              }}
            >
              📁 Acervo de Evidências ({listaEvidencias.length})
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva('custodia')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: abaAtiva === 'custodia' ? 700 : 500,
                cursor: 'pointer',
                background: abaAtiva === 'custodia' ? '#10b981' : '#242b35',
                color: abaAtiva === 'custodia' ? '#ffffff' : '#94a3b8',
                border: abaAtiva === 'custodia' ? '1px solid #10b981' : '1px solid #334155',
              }}
            >
              🛡️ Cadeia de Custódia Interna ({historicoCustodia.length})
            </button>
          </div>

          {/* CONTEÚDO DA ABA 1: EVIDÊNCIAS */}
          {abaAtiva === 'evidencias' && (
            <div>
              {/* Formulário Compacto para Adicionar Nova Evidência */}
              <div
                style={{
                  background: '#15171b',
                  border: '1px solid #283340',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  marginBottom: '10px',
                }}
              >
                <form onSubmit={handleAdicionarEvidencia}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr 1fr 1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Tipo de Evidência:</label>
                      <select
                        value={novaEvidencia.tipo}
                        onChange={(e) => handleInputChange('tipo', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      >
                        {TIPOS_EVIDENCIA.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Câmera / Fonte:</label>
                      <input
                        type="text"
                        placeholder="Ex: CAM-023"
                        value={novaEvidencia.camera}
                        onChange={(e) => handleInputChange('camera', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Local do Registro:</label>
                      <input
                        type="text"
                        placeholder="Ex: Corredor 05"
                        value={novaEvidencia.local}
                        onChange={(e) => handleInputChange('local', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Data:</label>
                      <input
                        type="date"
                        value={novaEvidencia.data}
                        onChange={(e) => handleInputChange('data', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Hora Início:</label>
                      <input
                        type="text"
                        placeholder="10:42:15"
                        value={novaEvidencia.horaInicio}
                        onChange={(e) => handleInputChange('horaInicio', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Hora Término:</label>
                      <input
                        type="text"
                        placeholder="10:47:32"
                        value={novaEvidencia.horaFim}
                        onChange={(e) => handleInputChange('horaFim', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.6fr 1.2fr auto', gap: '8px', alignItems: 'flex-end' }}>
                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Arquivo de Mídia / Anexo:</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="file"
                          id="file-upload-evidencia"
                          style={{ display: 'none' }}
                          onChange={handleFileUpload}
                        />
                        <label
                          htmlFor="file-upload-evidencia"
                          style={{
                            background: '#242b35',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            padding: '6px 10px',
                            color: '#00d2ff',
                            fontSize: '11.5px',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          📂 Selecionar Arquivo
                        </label>
                        <input
                          type="text"
                          placeholder="Nome do arquivo..."
                          value={novaEvidencia.arquivoNome}
                          onChange={(e) => handleInputChange('arquivoNome', e.target.value)}
                          style={{ height: '32px', fontSize: '12px', flex: 1 }}
                        />
                      </div>
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>📍 Caminho do Arquivo / URL:</span>
                        {novaEvidencia.arquivoUrl && (
                          <span style={{ color: '#4ade80', fontSize: '10px', fontWeight: 600 }}>✓ Auto-preenchido</span>
                        )}
                      </label>
                      <input
                        type="text"
                        placeholder="Preenchido automaticamente ao selecionar..."
                        value={novaEvidencia.arquivoUrl}
                        onChange={(e) => {
                          handleInputChange('arquivoUrl', e.target.value);
                          handleInputChange('caminhoOrigem', e.target.value);
                        }}
                        style={{ height: '32px', fontSize: '12px', color: '#38bdf8', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div className="form-row">
                      <label style={{ fontSize: '11px' }}>Observação:</label>
                      <input
                        type="text"
                        placeholder="Ex: Trecho com o fato ocorrido"
                        value={novaEvidencia.observacao}
                        onChange={(e) => handleInputChange('observacao', e.target.value)}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                    </div>

                    <div>
                      <button
                        type="submit"
                        className="salve"
                        disabled={isUploading || !novaEvidencia.arquivoUrl || novaEvidencia.arquivoUrl.startsWith('blob:')}
                        style={{
                          height: '32px',
                          padding: '0 14px',
                          fontSize: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          whiteSpace: 'nowrap',
                          opacity: isUploading || !novaEvidencia.arquivoUrl || novaEvidencia.arquivoUrl.startsWith('blob:') ? 0.6 : 1,
                          cursor: isUploading || !novaEvidencia.arquivoUrl || novaEvidencia.arquivoUrl.startsWith('blob:') ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {isUploading ? '⏳ Otimizando Vídeo para Web...' : '➕ Anexar Evidência'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Listagem das Evidências Cadastradas */}
              <div
                style={{
                  maxHeight: '210px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  marginBottom: '10px',
                }}
              >
                {listaEvidencias.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '24px', background: '#121214', borderRadius: '8px', color: '#64748b', fontSize: '13px', border: '1px solid #2b2b2e' }}>
                    Nenhuma evidência anexada a esta ocorrência ainda. Utilize o formulário acima para registrar imagens, vídeos e documentos.
                  </div>
                ) : (
                  listaEvidencias.map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        background: '#181d24',
                        border: '1px solid #283340',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 800, color: '#38bdf8', fontFamily: 'monospace', background: 'rgba(56, 189, 248, 0.1)', padding: '1px 6px', borderRadius: '4px' }}>
                            EVIDÊNCIA {ev.numeroSequencial}
                          </span>
                          <strong style={{ fontSize: '13px', color: '#f1f5f9' }}>
                            {ev.tipo === 'Vídeo' ? '📹' : ev.tipo === 'Imagem' ? '📷' : ev.tipo === 'Documento' ? '📄' : ev.tipo === 'Áudio' ? '🎙️' : '📁'} {ev.tipo}
                            {ev.camera ? ` • Câmera: ${ev.camera}` : ''}
                          </strong>
                          {ev.local && (
                            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                              📍 {ev.local}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '11.5px', color: '#cbd5e1', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                          <span>📅 {ev.data} {ev.horaInicio ? `(${ev.horaInicio}${ev.horaFim ? ` às ${ev.horaFim}` : ''})` : ''}</span>
                          <span>📎 <code>{ev.arquivoNome}</code></span>
                          <span>👤 Por: <strong style={{ color: '#94a3b8' }}>{ev.adicionadoPor}</strong></span>
                        </div>

                        {(ev.caminhoOrigem || ev.arquivoUrl) && (
                          <div style={{ fontSize: '11px', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '1px', flexWrap: 'wrap' }}>
                            <span>📍 Caminho de acesso:</span>
                            <code style={{ background: '#090b0e', padding: '1px 6px', borderRadius: '4px', border: '1px solid #283340', color: ev.arquivoUrl?.startsWith('blob:') ? '#f87171' : '#7dd3fc', maxWidth: '380px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ev.caminhoOrigem || ev.arquivoUrl}
                            </code>
                            {ev.arquivoUrl?.startsWith('blob:') && (
                              <span style={{ color: '#f87171', fontSize: '10.5px', fontWeight: 700, background: 'rgba(239, 68, 68, 0.1)', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                                ⚠️ Arquivo local expirado
                              </span>
                            )}
                          </div>
                        )}

                        {ev.observacao && (
                          <div style={{ fontSize: '11.5px', color: '#fbbf24', fontStyle: 'italic', marginTop: '2px' }}>
                            💬 "{ev.observacao}"
                          </div>
                        )}
                      </div>

                      {/* Ações da Evidência: Visualizar / Remover */}
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        {ev.tipo === 'Vídeo' && (
                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="quick-action-btn"
                              onClick={() => abrirPreviewVideo(ev)}
                              style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', borderColor: 'rgba(59, 130, 246, 0.4)', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700 }}
                              title="Visualizar vídeo e iniciar reprodução direta"
                            >
                              ▶ Visualizar Vídeo
                            </button>
                            {ev.arquivoUrl?.startsWith('blob:') && (
                              <button
                                type="button"
                                className="quick-action-btn"
                                disabled={isUploading}
                                onClick={() => dispararReanexarArquivo(ev.id)}
                                style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.4)', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700 }}
                                title="Reanexar e gravar arquivo no servidor com conversão direta para web"
                              >
                                📂 Reanexar Vídeo
                              </button>
                            )}
                            {ev.arquivoUrl && !ev.arquivoUrl.startsWith('blob:') && (
                              <>
                                <button
                                  type="button"
                                  className="quick-action-btn"
                                  onClick={() => {
                                    handleDownloadMP4ComNotificacao(
                                      ev.arquivoUrl,
                                      `${(ev.arquivoNome || 'video').replace(/\.[^/.]+$/, '')}_JSA_Solucoes_Tecnologicas.mp4`,
                                      ev
                                    );
                                  }}
                                  style={{
                                    background: 'rgba(16, 185, 129, 0.15)',
                                    color: '#34d399',
                                    borderColor: 'rgba(16, 185, 129, 0.4)',
                                    padding: '4px 8px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                  title="Baixar vídeo no formato MP4 com legenda Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas"
                                >
                                  ⬇️ Baixar (.MP4)
                                </button>
                                <button
                                  type="button"
                                  className="quick-action-btn"
                                  onClick={() => window.open(resolveMediaUrl(ev.arquivoUrl), '_blank')}
                                  style={{ background: 'rgba(14, 165, 233, 0.15)', color: '#38bdf8', borderColor: 'rgba(14, 165, 233, 0.4)', padding: '4px 8px', fontSize: '11px', fontWeight: 600 }}
                                  title="Direcionar para o caminho do arquivo em nova guia"
                                >
                                  🌐 Caminho
                                </button>
                              </>
                            )}
                          </div>
                        )}

                        {ev.tipo === 'Imagem' && (
                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="quick-action-btn"
                              onClick={() => {
                                const resolved = resolveMediaUrl(ev.arquivoUrl);
                                setPreviewMedia({
                                  ...ev,
                                  tipo: 'Imagem',
                                  url: resolved,
                                  rawUrl: ev.arquivoUrl,
                                  nome: ev.arquivoNome,
                                  caminho: ev.caminhoOrigem || ev.arquivoUrl,
                                });
                              }}
                              style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#4ade80', borderColor: 'rgba(16, 185, 129, 0.4)', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700 }}
                            >
                              🖼 Visualizar Imagem
                            </button>
                            {ev.arquivoUrl && !ev.arquivoUrl.startsWith('blob:') && (
                              <button
                                type="button"
                                className="quick-action-btn"
                                onClick={() => {
                                  handleDownloadMP4ComNotificacao(
                                    ev.arquivoUrl,
                                    `${(ev.arquivoNome || 'imagem').replace(/\.[^/.]+$/, '')}_Prevencao_JSA.mp4`,
                                    ev
                                  );
                                }}
                                style={{
                                  background: 'rgba(16, 185, 129, 0.15)',
                                  color: '#34d399',
                                  borderColor: 'rgba(16, 185, 129, 0.4)',
                                  padding: '4px 8px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                                title="Baixar imagem no formato MP4 com legenda Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas"
                              >
                                ⬇️ Baixar (.MP4)
                              </button>
                            )}
                            {ev.arquivoUrl && (
                              <button
                                type="button"
                                className="quick-action-btn"
                                onClick={() => window.open(resolveMediaUrl(ev.arquivoUrl), '_blank')}
                                style={{ background: 'rgba(14, 165, 233, 0.15)', color: '#38bdf8', borderColor: 'rgba(14, 165, 233, 0.4)', padding: '4px 8px', fontSize: '11px', fontWeight: 600 }}
                                title="Direcionar para o caminho do arquivo em nova guia"
                              >
                                🌐 Caminho
                              </button>
                            )}
                          </div>
                        )}

                        {(ev.tipo === 'Documento' || ev.tipo === 'Relatório' || ev.tipo === 'Outros' || ev.tipo === 'Áudio') && (
                          <button
                            type="button"
                            className="quick-action-btn"
                            onClick={() => {
                              if (ev.arquivoUrl) {
                                window.open(ev.arquivoUrl, '_blank');
                              } else {
                                toast.info(`Documento "${ev.arquivoNome}" registrado no acervo custodial.`);
                              }
                            }}
                            style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', borderColor: 'rgba(168, 85, 247, 0.4)', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700 }}
                          >
                            📄 Abrir / Baixar
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoverEvidencia(ev.id, ev.numeroSequencial)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#f87171',
                            cursor: 'pointer',
                            fontSize: '14px',
                            padding: '4px',
                          }}
                          title="Remover evidência"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* CONTEÚDO DA ABA 2: CADEIA DE CUSTÓDIA */}
          {abaAtiva === 'custodia' && (
            <div>
              {/* Banner de Rastreabilidade e Auditoria */}
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  marginBottom: '10px',
                  fontSize: '12px',
                  color: '#a7f3d0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  🔒 <strong>Cadeia de Custódia Oficial:</strong> Rastreabilidade e integridade probatória de todas as ações executadas nesta ocorrência.
                </span>
              </div>

              {/* Ações Rápidas de Encaminhamento */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px', alignItems: 'center' }}>
                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Ações Rápidas:</span>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => handleAtalhoCustodia(`${nomeOperador} encaminhou a ocorrência para a autoridade policial`)}
                  style={{ fontSize: '11px', padding: '3px 8px' }}
                >
                  🚔 Encaminhado à Autoridade Policial
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => handleAtalhoCustodia(`${nomeOperador} arquivou cópia das mídias em cofre de segurança`)}
                  style={{ fontSize: '11px', padding: '3px 8px' }}
                >
                  🔒 Mídia Preservada em Cofre
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => handleAtalhoCustodia(`${nomeOperador} enviou relatório e evidências para o Departamento Jurídico`)}
                  style={{ fontSize: '11px', padding: '3px 8px' }}
                >
                  ⚖️ Encaminhado ao Jurídico
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => handleAtalhoCustodia(`${nomeOperador} realizou backup das imagens e logs`)}
                  style={{ fontSize: '11px', padding: '3px 8px' }}
                >
                  💾 Backup de Segurança Realizado
                </button>
              </div>

              {/* Linha do Tempo / Timeline da Cadeia de Custódia */}
              <div
                style={{
                  maxHeight: '210px',
                  overflowY: 'auto',
                  background: '#121214',
                  border: '1px solid #2b2b2e',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  marginBottom: '10px',
                }}
              >
                {historicoCustodia.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                    Nenhum evento custodial registrado.
                  </div>
                ) : (
                  historicoCustodia.map((ev, idx) => (
                    <div
                      key={ev.id || idx}
                      style={{
                        display: 'flex',
                        gap: '12px',
                        alignItems: 'flex-start',
                        borderLeft: '2px solid #3b82f6',
                        paddingLeft: '10px',
                        position: 'relative',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '11.5px', color: '#60a5fa', fontWeight: 700, fontFamily: 'monospace' }}>
                            ⏱️ {formatarDataHoraCustodia(ev.dataHora)}
                          </span>
                          <span style={{ fontSize: '11px', color: '#94a3b8', background: '#1c1f26', padding: '1px 6px', borderRadius: '4px' }}>
                            Operador: <strong style={{ color: '#f1f5f9' }}>{ev.usuario || 'Sistema'}</strong>
                          </span>
                        </div>
                        <span style={{ fontSize: '12.5px', color: '#e2e8f0', lineHeight: 1.4 }}>
                          {ev.acao}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Inserir Evento Personalizado na Custódia */}
              <form onSubmit={handleAdicionarEventoCustodiaManual} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Digitar novo despacho ou registro custodial..."
                  value={novoEventoTexto}
                  onChange={(e) => setNovoEventoTexto(e.target.value)}
                  style={{
                    flex: 1,
                    height: '34px',
                    background: '#15171b',
                    border: '1px solid #283340',
                    borderRadius: '6px',
                    color: '#fff',
                    padding: '0 10px',
                    fontSize: '12.5px',
                  }}
                />
                <button
                  type="submit"
                  className="salve"
                  style={{ height: '34px', padding: '0 14px', fontSize: '12px', whiteSpace: 'nowrap' }}
                >
                  ➕ Registrar Despacho
                </button>
              </form>
            </div>
          )}

          <hr className="modal-divider" style={{ margin: '6px 0' }} />

          {/* Rodapé */}
          <div className="modal-buttons" style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="cancela" onClick={onClose}>
              Fechar
            </button>
          </div>

          {/* Modal / Lightbox de Preview de Mídia em Alta Fidelidade (Renderizado no Topo Absoluto) */}
          {previewMedia && (
            <ModalPortal>
              <div
                className="modal-overlay modal-video-preview-overlay"
                data-submodal="true"
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.94)',
                  backdropFilter: 'blur(8px)',
                  zIndex: 10000050,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '16px',
                  boxSizing: 'border-box',
                }}
                onClick={() => setPreviewMedia(null)}
              >
                <div
                  style={{
                    background: '#13181f',
                    borderRadius: '14px',
                    border: '1px solid #283340',
                    maxWidth: '860px',
                    width: '100%',
                    maxHeight: '94vh',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 25px 70px rgba(0, 0, 0, 0.9), 0 0 1px rgba(56, 189, 248, 0.3)',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* 1. Header do Modal (Fixo no Topo - Nunca Cortado) */}
                  <div
                    style={{
                      padding: '12px 18px',
                      background: '#181f2a',
                      borderBottom: '1px solid #283340',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexShrink: 0,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 800,
                          color: '#38bdf8',
                          fontFamily: 'monospace',
                          background: 'rgba(56, 189, 248, 0.15)',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {previewMedia.numeroSequencial || 'EVIDÊNCIA'}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <h4
                          style={{
                            margin: 0,
                            color: '#f8fafc',
                            fontSize: '14.5px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={previewMedia.nome}
                        >
                          {previewMedia.tipo === 'Vídeo' ? '📹 Reprodução de Evidência em Vídeo' : '📷 Visualização de Imagem'} — {previewMedia.nome}
                        </h4>
                        <div style={{ fontSize: '11.5px', color: '#94a3b8', display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span>Ocorrência: <strong style={{ color: '#38bdf8' }}>{ocorrencia?.codigoIdentificador || `OC-${ocorrencia?.id}`}</strong></span>
                          {ocorrencia?.titulo && <span>• {ocorrencia.titulo}</span>}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewMedia(null)}
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#f8fafc',
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '16px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        flexShrink: 0,
                      }}
                      title="Fechar Visualização (ESC)"
                    >
                      ✕
                    </button>
                  </div>

                  {/* 2. Corpo do Modal (com rolagem vertical suave para telas menores) */}
                  <div
                    style={{
                      padding: '14px 18px',
                      overflowY: 'auto',
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    {/* Painel Completo de Metadados e Informações da Evidência */}
                    <div
                      style={{
                        background: '#0d1117',
                        border: '1px solid #232b36',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: '10px',
                        fontSize: '12px',
                      }}
                    >
                      <div>
                        <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '1px' }}>📹 Câmera:</span>
                        <strong style={{ color: '#f1f5f9' }}>{previewMedia.camera || 'Não especificada'}</strong>
                      </div>

                      <div>
                        <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '1px' }}>📍 Local / Setor:</span>
                        <strong style={{ color: '#f1f5f9' }}>{previewMedia.local || 'Área de Monitoramento'}</strong>
                      </div>

                      <div>
                        <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '1px' }}>📅 Data & Horário:</span>
                        <strong style={{ color: '#f1f5f9' }}>
                          {previewMedia.data || '-'} {previewMedia.horaInicio ? `(${previewMedia.horaInicio}${previewMedia.horaFim ? ` às ${previewMedia.horaFim}` : ''})` : ''}
                        </strong>
                      </div>

                      <div>
                        <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '1px' }}>👤 Anexado por:</span>
                        <strong style={{ color: '#f1f5f9' }}>{previewMedia.adicionadoPor || nomeOperador || 'Operador CFTV'}</strong>
                      </div>

                      {previewMedia.observacao && (
                        <div style={{ gridColumn: '1 / -1', borderTop: '1px solid #1e293b', paddingTop: '6px', color: '#fbbf24', fontSize: '11.5px' }}>
                          💬 <strong>Observação:</strong> "{previewMedia.observacao}"
                        </div>
                      )}
                    </div>

                    {/* Barra de Caminho de Origem com Quebra Suave e Ações */}
                    <div
                      style={{
                        background: '#0d1117',
                        border: '1px solid #30363d',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: '220px' }}>
                        <span style={{ color: '#94a3b8', whiteSpace: 'nowrap' }}>📍 Caminho de origem:</span>
                        <code
                          style={{
                            color: previewMedia.rawUrl?.startsWith('blob:') ? '#f87171' : '#38bdf8',
                            fontFamily: 'monospace',
                            fontSize: '11.5px',
                            wordBreak: 'break-all',
                            background: '#06090e',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            border: '1px solid #1e293b',
                          }}
                        >
                          {previewMedia.caminho || previewMedia.url || previewMedia.nome}
                        </code>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => handleCopiarCaminho(previewMedia.caminho || previewMedia.url || previewMedia.nome)}
                          style={{
                            background: copiouCaminho ? '#059669' : '#1e293b',
                            color: '#f8fafc',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            padding: '5px 10px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.2s',
                          }}
                          title="Copiar caminho completo para a área de transferência"
                        >
                          <span>{copiouCaminho ? '✓' : '📋'}</span> {copiouCaminho ? 'Copiado!' : 'Copiar Caminho'}
                        </button>

                        {previewMedia.url && !previewMedia.rawUrl?.startsWith('blob:') && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                handleDownloadMP4ComNotificacao(
                                  previewMedia.rawUrl || previewMedia.url,
                                  `${(previewMedia.nome || 'video').replace(/\.[^/.]+$/, '')}_JSA_Solucoes_Tecnologicas.mp4`,
                                  previewMedia
                                );
                              }}
                              style={{
                                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '5px 12px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                                boxShadow: '0 2px 6px rgba(5, 150, 105, 0.3)',
                              }}
                              title="Baixar vídeo no formato MP4 com legenda Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas"
                            >
                              <span>⬇️</span> Baixar Vídeo (.MP4)
                            </button>
                            <button
                              type="button"
                              onClick={() => window.open(activeVideoUrl || previewMedia.url, '_blank')}
                              style={{
                                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '5px 12px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)',
                              }}
                              title="Abrir o caminho do vídeo em nova guia do navegador"
                            >
                              <span>🌐</span> Abrir Caminho em Nova Guia
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Conteúdo de Reprodução de Vídeo ou Visualização de Imagem */}
                    {previewMedia.tipo === 'Vídeo' ? (
                      <div>
                        {previewMedia.rawUrl?.startsWith('blob:') || previewMedia.url?.startsWith('blob:') ? (
                          <div
                            style={{
                              padding: '28px 20px',
                              textAlign: 'center',
                              background: '#0d1117',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              borderRadius: '8px',
                            }}
                          >
                            <div style={{ fontSize: '36px', marginBottom: '8px' }}>📹</div>
                            <h4 style={{ margin: '0 0 6px 0', color: '#f87171', fontSize: '14.5px' }}>
                              Vídeo Pendente de Armazenamento no Servidor
                            </h4>
                            <p style={{ margin: '0 auto 16px auto', maxWidth: '460px', fontSize: '12.5px', color: '#cbd5e1', lineHeight: 1.5 }}>
                              Este vídeo foi vinculado a uma sessão temporária local que já expirou. Selecione o arquivo no seu computador para salvá-lo no servidor com conversão direta para reprodução no sistema.
                            </p>
                            <button
                              type="button"
                              className="salve"
                              disabled={isUploading}
                              onClick={() => {
                                const evAlvo = listaEvidencias.find(
                                  (ev) => ev.arquivoNome === previewMedia.nome || ev.arquivoUrl === previewMedia.rawUrl
                                );
                                if (evAlvo) dispararReanexarArquivo(evAlvo.id);
                              }}
                              style={{ padding: '8px 18px', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            >
                              {isUploading ? '⏳ Convertendo e Salvando no Servidor...' : '📂 Selecionar e Gravar Vídeo no Servidor'}
                            </button>
                          </div>
                        ) : previewMedia.url ? (
                          <div>
                            {/* Player de Vídeo com altura dinâmica e proporção preservada */}
                            <div
                              style={{
                                position: 'relative',
                                width: '100%',
                                background: '#000',
                                borderRadius: '8px',
                                overflow: 'hidden',
                                border: '1px solid #1f2937',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <video
                                ref={videoRef}
                                key={activeVideoUrl}
                                src={activeVideoUrl}
                                controls
                                autoPlay
                                muted={isMuted}
                                playsInline
                                preload="auto"
                                onPlay={() => setIsPlaying(true)}
                                onPause={() => setIsPlaying(false)}
                                onTimeUpdate={() => {
                                  if (videoRef.current) {
                                    setVideoCurrentTime(videoRef.current.currentTime || 0);
                                  }
                                }}
                                onLoadedMetadata={() => {
                                  if (videoRef.current) {
                                    setVideoDuration(videoRef.current.duration || 0);
                                  }
                                }}
                                onError={handleVideoError}
                                style={{
                                  width: '100%',
                                  maxHeight: '380px',
                                  display: 'block',
                                  background: '#000',
                                  cursor: 'pointer',
                                  objectFit: 'contain',
                                }}
                                onClick={() => {
                                  if (videoRef.current) {
                                    if (videoRef.current.paused) {
                                      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => { });
                                    } else {
                                      videoRef.current.pause();
                                      setIsPlaying(false);
                                    }
                                  }
                                }}
                              >
                                Seu navegador não suporta reprodução direta de vídeos MP4.
                              </video>
                            </div>

                            {/* Barra de Progresso / Linha do Tempo Scrubber */}
                            <div
                              style={{
                                marginTop: '8px',
                                padding: '6px 12px',
                                background: '#0b0f14',
                                border: '1px solid #1e293b',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                              }}
                            >
                              <span style={{ fontSize: '11.5px', color: '#38bdf8', fontFamily: 'monospace', minWidth: '42px' }}>
                                {formatarTempo(videoCurrentTime)}
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={videoDuration || 100}
                                step="0.1"
                                value={videoCurrentTime}
                                onChange={handleSeek}
                                style={{
                                  flex: 1,
                                  height: '6px',
                                  accentColor: '#38bdf8',
                                  cursor: 'pointer',
                                }}
                              />
                              <span style={{ fontSize: '11.5px', color: '#94a3b8', fontFamily: 'monospace', minWidth: '42px', textAlign: 'right' }}>
                                {formatarTempo(videoDuration)}
                              </span>
                            </div>

                            {/* Painel de Controles Rápidos de CFTV (Reprodução, Pular, Velocidade, Áudio e Otimização) */}
                            <div
                              style={{
                                marginTop: '8px',
                                padding: '8px 12px',
                                background: '#11161d',
                                border: '1px solid #232b36',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '8px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (videoRef.current) {
                                      if (isPlaying) {
                                        videoRef.current.pause();
                                        setIsPlaying(false);
                                      } else {
                                        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => { });
                                      }
                                    }
                                  }}
                                  style={{
                                    background: isPlaying ? '#ef4444' : '#10b981',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '6px 14px',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    boxShadow: isPlaying ? '0 2px 6px rgba(239, 68, 68, 0.3)' : '0 2px 6px rgba(16, 185, 129, 0.3)',
                                  }}
                                >
                                  {isPlaying ? '⏸ Pausar' : '▶ Reproduzir'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (videoRef.current) {
                                      videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
                                    }
                                  }}
                                  title="Voltar 5 segundos"
                                  style={{
                                    background: '#1e293b',
                                    color: '#cbd5e1',
                                    border: '1px solid #334155',
                                    borderRadius: '6px',
                                    padding: '6px 10px',
                                    fontSize: '11.5px',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                  }}
                                >
                                  ⏪ -5s
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (videoRef.current) {
                                      videoRef.current.currentTime = Math.min(videoRef.current.duration || 99999, videoRef.current.currentTime + 5);
                                    }
                                  }}
                                  title="Avançar 5 segundos"
                                  style={{
                                    background: '#1e293b',
                                    color: '#cbd5e1',
                                    border: '1px solid #334155',
                                    borderRadius: '6px',
                                    padding: '6px 10px',
                                    fontSize: '11.5px',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                  }}
                                >
                                  ⏩ +5s
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (videoRef.current) {
                                      const next = !videoRef.current.muted;
                                      videoRef.current.muted = next;
                                      setIsMuted(next);
                                    }
                                  }}
                                  title={isMuted ? 'Clique para Ativar o Áudio' : 'Clique para Silenciar'}
                                  style={{
                                    background: '#1e293b',
                                    color: isMuted ? '#f59e0b' : '#10b981',
                                    border: '1px solid #334155',
                                    borderRadius: '6px',
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                  }}
                                >
                                  {isMuted ? '🔇 Mudo' : '🔊 Com Som'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (videoRef.current?.requestFullscreen) {
                                      videoRef.current.requestFullscreen();
                                    }
                                  }}
                                  title="Tela Cheia"
                                  style={{
                                    background: '#1e293b',
                                    color: '#94a3b8',
                                    border: '1px solid #334155',
                                    borderRadius: '6px',
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                  }}
                                >
                                  ⛶ Tela Cheia
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleDownloadMP4ComNotificacao(
                                      activeVideoUrl || previewMedia.rawUrl || previewMedia.url,
                                      `${(previewMedia.nome || 'video').replace(/\.[^/.]+$/, '')}_JSA_Solucoes_Tecnologicas.mp4`,
                                      previewMedia
                                    );
                                  }}
                                  title="Baixar vídeo no formato MP4 com legenda Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas estampada no lado direito"
                                  style={{
                                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '5px 12px',
                                    fontSize: '11.5px',
                                    cursor: 'pointer',
                                    fontWeight: 700,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)',
                                  }}
                                >
                                  <span>⬇️</span> Baixar (.MP4)
                                </button>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11.5px', color: '#94a3b8', fontWeight: 600 }}>Velocidade:</span>
                                {[0.5, 1, 1.5, 2, 4].map((rate) => (
                                  <button
                                    key={rate}
                                    type="button"
                                    onClick={() => {
                                      setPlaybackRate(rate);
                                      if (videoRef.current) videoRef.current.playbackRate = rate;
                                    }}
                                    style={{
                                      background: playbackRate === rate ? '#2563eb' : '#1e293b',
                                      color: playbackRate === rate ? '#fff' : '#94a3b8',
                                      border: '1px solid #334155',
                                      borderRadius: '4px',
                                      padding: '4px 8px',
                                      fontSize: '11px',
                                      cursor: 'pointer',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {rate}x
                                  </button>
                                ))}

                                <button
                                  type="button"
                                  disabled={isOtimizandoVideo}
                                  onClick={handleReotimizarVideoAtual}
                                  title="Garante que o vídeo esteja em formato H.264 Web otimizado com FastStart"
                                  style={{
                                    background: 'rgba(16, 185, 129, 0.15)',
                                    color: '#34d399',
                                    border: '1px solid rgba(16, 185, 129, 0.4)',
                                    borderRadius: '6px',
                                    padding: '5px 10px',
                                    fontSize: '11.5px',
                                    cursor: isOtimizandoVideo ? 'not-allowed' : 'pointer',
                                    fontWeight: 600,
                                    marginLeft: '4px',
                                  }}
                                >
                                  {isOtimizandoVideo ? '⏳ Otimizando...' : '⚡ Otimizar Codec Web'}
                                </button>
                              </div>
                            </div>

                            {/* Notificação de Status de Fonte Ativa */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '11px', color: '#64748b' }}>
                              <span>
                                Canal: <strong style={{ color: '#38bdf8' }}>{activeVideoUrl.includes('/stream/') ? '⚡ Streaming Direto (HTTP 206)' : '📁 Arquivo do Servidor'}</strong>
                              </span>
                              {candidataUrls.length > 1 && (
                                <span>
                                  Fonte {candidataIndex + 1} de {candidataUrls.length}
                                </span>
                              )}
                            </div>

                            {videoError && (
                              <div
                                style={{
                                  marginTop: '10px',
                                  padding: '12px 16px',
                                  background: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  borderRadius: '8px',
                                  color: '#fca5a5',
                                  fontSize: '12.5px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: '10px',
                                }}
                              >
                                <div>
                                  <strong>⚠️ Falha ao reproduzir com esta fonte.</strong>
                                  <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '2px' }}>
                                    Clique em Otimizar Codec Web para converter este vídeo para H.264 imediatamente no servidor.
                                  </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                  <button
                                    type="button"
                                    disabled={isOtimizandoVideo}
                                    onClick={handleReotimizarVideoAtual}
                                    style={{
                                      background: '#10b981',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '4px',
                                      padding: '6px 12px',
                                      fontSize: '11.5px',
                                      cursor: 'pointer',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {isOtimizandoVideo ? '⏳ Convertendo...' : '⚡ Converter para Web (H.264)'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVideoError(false);
                                      setCandidataIndex((prev) => (prev + 1) % candidataUrls.length);
                                    }}
                                    style={{
                                      background: '#d97706',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '4px',
                                      padding: '6px 12px',
                                      fontSize: '11.5px',
                                      cursor: 'pointer',
                                      fontWeight: 600,
                                    }}
                                  >
                                    🔄 Alternar Fonte ({candidataIndex + 1}/{candidataUrls.length})
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ padding: '40px 20px', textAlign: 'center', background: '#090b0e', borderRadius: '8px', color: '#64748b' }}>
                            <div style={{ fontSize: '32px', marginBottom: '8px' }}>📹</div>
                            <p style={{ margin: 0, fontSize: '14px', color: '#f1f5f9', fontWeight: 600 }}>
                              Arquivo: {previewMedia.nome}
                            </p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                              (Caminho: {previewMedia.caminho || 'Não informado'})
                            </p>
                          </div>
                        )}
                      </div>
                    ) : previewMedia.url ? (
                      <div>
                        <div
                          style={{
                            background: '#090b0e',
                            borderRadius: '8px',
                            border: '1px solid #1f2937',
                            padding: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <img
                            src={previewMedia.url}
                            alt={previewMedia.nome}
                            style={{ width: '100%', maxHeight: '420px', objectFit: 'contain', borderRadius: '6px' }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div style={{ padding: '40px 20px', textAlign: 'center', background: '#090b0e', borderRadius: '8px', color: '#94a3b8' }}>
                        <div style={{ fontSize: '32px', marginBottom: '8px' }}>📷</div>
                        <p style={{ margin: 0, fontSize: '14px', color: '#f1f5f9', fontWeight: 600 }}>
                          Arquivo: {previewMedia.nome}
                        </p>
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                          (Imagem preservada no repositório de evidências)
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 3. Rodapé do Modal (Fixo na Base) */}
                  <div
                    style={{
                      padding: '10px 18px',
                      background: '#181f2a',
                      borderTop: '1px solid #283340',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                      💡 Dica: Use a tecla <kbd style={{ background: '#090b0e', padding: '1px 5px', borderRadius: '4px', border: '1px solid #334155', color: '#94a3b8' }}>ESC</kbd> para fechar a visualização a qualquer momento.
                    </span>

                    <button
                      type="button"
                      className="quick-action-btn"
                      onClick={() => setPreviewMedia(null)}
                      style={{
                        background: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)',
                        color: '#f8fafc',
                        border: '1px solid #475569',
                        padding: '7px 18px',
                        borderRadius: '6px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Fechar Visualização
                    </button>
                  </div>
                </div>
              </div>
            </ModalPortal>
          )}
        </div>
      </div>

      {/* Modal de Confirmação do Sistema para Remoção de Evidência */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmarRemocao.isOpen}
        onClose={() => setModalConfirmarRemocao({ isOpen: false, id: null, numeroSeq: null })}
        onConfirmar={executarRemocaoEvidencia}
        titulo="Remover Evidência Digital"
        tipo="perigo"
        mensagem={
          <div>
            <p style={{ margin: '0 0 6px 0' }}>
              Deseja realmente remover permanentemente a <strong>Evidência #{modalConfirmarRemocao.numeroSeq}</strong> desta ocorrência?
            </p>
            <p style={{ margin: 0, color: '#f87171', fontSize: '12px' }}>
              Esta ação registrará a alteração no histórico e não poderá ser desfeita.
            </p>
          </div>
        }
        textoConfirmar="Sim, Remover Evidência"
        textoCancelar="Cancelar"
      />

      {/* Input invisível para reanexar arquivo em evidências existentes */}
      <input
        type="file"
        ref={reanexarInputRef}
        style={{ display: 'none' }}
        onChange={handleExecutarReanexarArquivo}
      />
    </ModalPortal>
  );
}
