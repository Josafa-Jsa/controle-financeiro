// src/utils/qrCodeService.js
import QRCode from 'qrcode';

/**
 * Resolve a URL base do sistema (suporta rede local IP, localhost e domínio)
 */
export function getBaseAppUrl() {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    const origin = window.location.origin;
    if (!origin.includes('localhost') && !origin.includes('127.0.0.1')) {
      return origin;
    }
    // Se estiver em localhost mas tiver host de rede configurado no localStorage
    try {
      const serverHost = localStorage.getItem('api_server_host');
      if (serverHost) {
        return `http://${serverHost}:5173`;
      }
    } catch (_) {}
    return origin;
  }
  return 'http://localhost:5173';
}

/**
 * Gera DataURL em base64 com a imagem do QR Code
 */
export async function gerarQRCodeDataURL(textoOuPayload, options = {}) {
  try {
    let texto = textoOuPayload;
    if (typeof textoOuPayload === 'object' && textoOuPayload !== null) {
      texto = JSON.stringify(textoOuPayload);
    }
    const textoStr = String(texto || '');
    const ecl = options.errorCorrectionLevel || (textoStr.length > 140 ? 'L' : 'M');
    const marginVal = options.margin !== undefined ? Math.max(2, Number(options.margin)) : 2;
    const dataUrl = await QRCode.toDataURL(textoStr, {
      width: options.width || 640, // Alta resolução para impressão nítida sem borrão
      margin: marginVal, // Zona de silêncio mínima de 2 módulos para foco imediato
      color: {
        dark: options.darkColor || '#000000',
        light: options.lightColor || '#ffffff',
      },
      errorCorrectionLevel: ecl,
    });
    return dataUrl;
  } catch (err) {
    console.error('Erro ao gerar QR Code Data URL:', err);
    return null;
  }
}

/**
 * Registra o documento emitido no catálogo permanente do sistema (localStorage)
 * para consulta rápida por leitor ótico, busca manual ou QR Code.
 */
export function registrarDocumentoGerado({ modulo, tipo, id, numero, titulo, subtitulo, extra = {} }) {
  try {
    const docId = String(numero || id || '').trim();
    if (!docId) return null;

    const raw = localStorage.getItem('jsa_documentos_gerados');
    let lista = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(lista)) lista = [];

    // Remove registro com mesmo id se já existir
    lista = lista.filter((d) => String(d.id || d.numero || '').toLowerCase() !== docId.toLowerCase());

    const modInferido = modulo || inferirModuloPorId(docId);
    const tipoInferido = tipo || inferirTipoPorId(docId);

    let tit = titulo;
    if (!tit) {
      if (modInferido === 'uniformes') {
        tit = tipoInferido === 'transferencia'
          ? `Guia de Remessa de Uniformes: ${docId}`
          : tipoInferido === 'baixa'
          ? `Laudo de Baixa e Descarte: ${docId}`
          : tipoInferido === 'entrega'
          ? `Comprovante de Entrega de Uniforme: ${docId}`
          : `Relatório Consolidado de Uniformes: ${docId}`;
      } else if (modInferido === 'prevencao') {
        tit = `Ocorrência Oficial: ${docId}`;
      } else if (modInferido === 'ordem-servico') {
        tit = `Ordem de Serviço: ${docId}`;
      } else if (modInferido === 'vendas') {
        tit = `Comprovante de Venda: ${docId}`;
      } else {
        tit = `Documento Oficial: ${docId}`;
      }
    }

    const docObj = {
      id: docId,
      numero: docId,
      modulo: modInferido,
      tipo: tipoInferido,
      titulo: tit,
      subtitulo: subtitulo || `Autenticado • ${extra.filial || 'Todas as Unidades'} • Emitido em ${new Date().toLocaleString('pt-BR')}`,
      criadoEm: new Date().toISOString(),
      extra: extra || {},
    };

    lista.unshift(docObj);
    if (lista.length > 500) lista = lista.slice(0, 500);

    localStorage.setItem('jsa_documentos_gerados', JSON.stringify(lista));
    return docObj;
  } catch (e) {
    console.warn('Erro ao salvar documento gerado no storage:', e);
    return null;
  }
}

/**
 * Cria a URL oficial de consulta e autenticação do documento.
 * OTIMIZADA: URL concisa e limpa (sem payload gigante em JSON),
 * gerando um QR Code de matriz aberta (25x25), com pontos grandes,
 * nítidos e legíveis instantaneamente por qualquer celular ou leitor.
 */
export function criarURLConsultaDocumento({ modulo, tipo, id, numero, extra = {} }) {
  const baseUrl = getBaseAppUrl();
  const docId = String(numero || id || '').trim();

  // Rota direta do módulo para garantir que ao escanear com smartphone caia na tela correta
  let rotaModulo = '/';
  if (modulo === 'prevencao') {
    rotaModulo = '/prevencao';
  } else if (modulo === 'uniformes') {
    rotaModulo = '/uniformes';
  } else if (modulo === 'rh') {
    rotaModulo = '/rh';
  } else if (modulo === 'vendas') {
    rotaModulo = '/vendas';
  } else if (modulo === 'ordem-servico') {
    rotaModulo = '/ordem-servico';
  }

  // URL curta e eficiente: apenas os parâmetros essenciais
  let url = `${baseUrl}${rotaModulo}?consultaDoc=${encodeURIComponent(docId)}&mod=${encodeURIComponent(modulo || '')}&tipo=${encodeURIComponent(tipo || '')}`;
  if (extra?.modoEmBranco) {
    url += `&branco=1`;
    if (extra?.protocolo) {
      url += `&proto=${encodeURIComponent(String(extra.protocolo).trim())}`;
    }
  }
  return url;
}

/**
 * Gera o QR Code oficial para relatórios do sistema com alta resolução
 */
export async function gerarQRCodeParaDocumento({ modulo, tipo, id, numero, titulo, subtitulo, extra = {} }, options = {}) {
  const docId = String(numero || id || '').trim();
  // Registra automaticamente no catálogo persistente de documentos emitidos
  const docRegistrado = registrarDocumentoGerado({ modulo, tipo, id: docId, numero: docId, titulo, subtitulo, extra });
  const urlConsulta = criarURLConsultaDocumento({ modulo, tipo, id: docId, numero: docId, extra });

  const qrOptions = {
    width: options.width || 512,
    margin: options.margin !== undefined ? options.margin : 2,
    errorCorrectionLevel: options.errorCorrectionLevel || 'M',
    ...options,
  };

  const dataUrl = await gerarQRCodeDataURL(urlConsulta, qrOptions);
  return {
    dataUrl,
    urlConsulta,
    payload: { modulo, tipo, id: docId, numero: docId, ...extra },
    documento: docRegistrado,
  };
}

/**
 * Sanitiza entradas de leitores de código de barras e QR Code que operam em emulação
 * de teclado US quando o sistema operacional Windows está configurado com layout ABNT2.
 * Converte artefatos como "httpÇ;;", "Ç5173;", ":consultaDoc=", ";consultaDoc=" etc.
 */
export function sanitizarEntradaScannerLeitor(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim();

  // Detecta e repara artefatos comuns de layout ABNT2 em scanners óticos
  if (
    s.includes('httpÇ;;') ||
    s.includes('httpsÇ;;') ||
    s.includes('Ç;;') ||
    s.includes('Ç5173') ||
    s.includes(';consultaDoc') ||
    s.includes(':consultaDoc') ||
    s.includes(';mod=') ||
    s.includes(':mod=') ||
    s.includes(';tipo=') ||
    s.includes(':tipo=')
  ) {
    // httpÇ;; -> http:// e httpsÇ;; -> https://
    s = s.replace(/^https?Ç;;/i, (m) => (m.toLowerCase().startsWith('https') ? 'https://' : 'http://'));
    s = s.replace(/Ç;;/g, '://');
    // Portas e caminhos: Ç5173; -> :5173/
    s = s.replace(/Ç(\d+);/g, ':$1/');
    s = s.replace(/Ç(\d+)/g, ':$1');
    // Rotas seguidas de parâmetros
    s = s.replace(/;([a-zA-Z0-9_\-]+):consultaDoc=/gi, '/$1?consultaDoc=');
    s = s.replace(/;([a-zA-Z0-9_\-]+);consultaDoc=/gi, '/$1?consultaDoc=');
    s = s.replace(/\/([a-zA-Z0-9_\-]+):consultaDoc=/gi, '/$1?consultaDoc=');
    s = s.replace(/;([a-zA-Z0-9_\-]+):/g, '/$1?');
    s = s.replace(/;([a-zA-Z0-9_\-]+)\?/g, '/$1?');
    // Parâmetros de consulta
    s = s.replace(/[:;]consultaDoc=/gi, '?consultaDoc=');
    s = s.replace(/[:;]mod=/gi, '&mod=');
    s = s.replace(/[:;]tipo=/gi, '&tipo=');
    s = s.replace(/[:;]branco=/gi, '&branco=');
    s = s.replace(/[:;]proto=/gi, '&proto=');
  }

  return s;
}

/**
 * Decodifica qualquer string lida pelo leitor (URL, JSON, código manual ou scanner USB)
 */
export function decodificarQRCode(textoBruto) {
  if (!textoBruto || typeof textoBruto !== 'string') {
    return { valido: false, erro: 'Conteúdo vazio ou inválido.' };
  }

  // 1. Sanitiza primeiro para remover desvios de teclado ABNT2
  const str = sanitizarEntradaScannerLeitor(textoBruto);

  // 2. Extração direta por Regex de parâmetros para tolerar qualquer formato de URL
  const mConsultaDoc = str.match(/consultaDoc=([^&;#\s]+)/i);
  const mMod = str.match(/(?:mod|modulo)=([^&;#\s]+)/i);
  const mTipo = str.match(/tipo=([^&;#\s]+)/i);
  const mBranco = str.match(/branco=([^&;#\s]+)/i);
  const mProto = str.match(/proto=([^&;#\s]+)/i);

  // Extração direta de código padrão (OS-..., OC-..., FU-..., UNIFI-..., etc.)
  const mCodigoPadrao = str.match(/\b(OS-[0-9a-zA-Z_\-]+|OC-[0-9a-zA-Z_\-]+|FU-[0-9a-zA-Z_\-]+|UNIFI-[0-9a-zA-Z_\-]+|ENV-[0-9a-zA-Z_\-]+|ROM-[0-9a-zA-Z_\-]+|ENT-[0-9a-zA-Z_\-]+|DES-[0-9a-zA-Z_\-]+|VD-[0-9a-zA-Z_\-]+|VIMP-[0-9a-zA-Z_\-]+|CAC-[0-9a-zA-Z_\-]+)\b/i);

  const docIdExtraido = mConsultaDoc ? decodeURIComponent(mConsultaDoc[1]) : (mCodigoPadrao ? mCodigoPadrao[1] : null);
  const modExtraido = mMod ? decodeURIComponent(mMod[1]) : null;
  const tipoExtraido = mTipo ? decodeURIComponent(mTipo[1]) : null;
  const brancoExtraido = mBranco ? mBranco[1] === '1' || mBranco[1] === 'true' : false;
  const protoExtraido = mProto ? decodeURIComponent(mProto[1]) : (docIdExtraido && docIdExtraido.toUpperCase().startsWith('FU-') ? docIdExtraido : '');

  // Se encontrou identificador explícito de documento via query ou padrão
  if (docIdExtraido) {
    const idUpper = docIdExtraido.toUpperCase().trim();
    let modFinal = modExtraido;
    if (idUpper.startsWith('OS-') || idUpper.startsWith('OS_') || modFinal === 'ordem-servico') {
      modFinal = 'ordem-servico';
    } else if (idUpper.startsWith('OC-') || idUpper.startsWith('OC_') || modFinal === 'prevencao') {
      modFinal = 'prevencao';
    } else if (
      idUpper.startsWith('FU-') ||
      idUpper.startsWith('UNIFI-') ||
      idUpper.startsWith('ENV-') ||
      idUpper.startsWith('ROM-') ||
      idUpper.startsWith('ENT-') ||
      idUpper.startsWith('DES-') ||
      modFinal === 'uniformes'
    ) {
      modFinal = 'uniformes';
    } else if (idUpper.startsWith('VD-') || idUpper.startsWith('VIMP-') || modFinal === 'vendas') {
      modFinal = 'vendas';
    } else if (idUpper.startsWith('CAC-') || modFinal === 'rh') {
      modFinal = 'rh';
    } else if (!modFinal) {
      modFinal = inferirModuloPorId(docIdExtraido);
    }

    const tipoFinal = tipoExtraido || inferirTipoPorId(docIdExtraido);

    return {
      valido: true,
      modulo: modFinal,
      tipo: tipoFinal,
      id: docIdExtraido,
      numero: docIdExtraido,
      protocolo: protoExtraido || docIdExtraido,
      modoEmBranco: brancoExtraido,
      payload: {
        id: docIdExtraido,
        numero: docIdExtraido,
        protocolo: protoExtraido || docIdExtraido,
        modoEmBranco: brancoExtraido,
        modulo: modFinal,
        tipo: tipoFinal,
      },
      urlOriginal: str,
    };
  }

  // 3. Caso seja URL com parâmetros gerais
  if (str.startsWith('http://') || str.startsWith('https://') || str.includes('consultaDoc=') || str.includes('modulo=') || str.includes('abrirOc=') || str.includes('?')) {
    try {
      const urlObj = new URL(str.startsWith('http') ? str : `http://dummy.com/${str.startsWith('/') ? str.substring(1) : str}`);
      const searchParams = urlObj.searchParams;
      const hash = urlObj.hash || '';

      let hashParams = new URLSearchParams();
      if (hash.includes('?')) {
        hashParams = new URLSearchParams(hash.substring(hash.indexOf('?')));
      }

      const consultaDoc = hashParams.get('consultaDoc') || searchParams.get('consultaDoc') || hashParams.get('abrirOc') || searchParams.get('abrirOc') || hashParams.get('docId') || searchParams.get('docId') || '';
      let modulo = hashParams.get('modulo') || searchParams.get('modulo') || hashParams.get('mod') || searchParams.get('mod') || hashParams.get('docType') || searchParams.get('docType') || '';
      const tipo = hashParams.get('tipo') || searchParams.get('tipo') || '';
      const pRaw = hashParams.get('p') || searchParams.get('p') || '';

      let payloadExtra = {};
      if (pRaw) {
        try {
          payloadExtra = JSON.parse(decodeURIComponent(pRaw));
        } catch (_) {
          try { payloadExtra = JSON.parse(pRaw); } catch (__) {}
        }
      }

      // Detecção de módulo a partir do caminho da rota
      if (!modulo) {
        if (urlObj.pathname.includes('/ordem-servico')) modulo = 'ordem-servico';
        else if (urlObj.pathname.includes('/prevencao')) modulo = 'prevencao';
        else if (urlObj.pathname.includes('/uniformes')) modulo = 'uniformes';
        else if (urlObj.pathname.includes('/rh') || urlObj.pathname.includes('/recursos-humanos')) modulo = 'rh';
        else if (urlObj.pathname.includes('/vendas')) modulo = 'vendas';
        else if (urlObj.pathname.includes('/estoque') || urlObj.pathname.includes('/consulta-produtos')) modulo = 'estoque';
      }

      const idFinal = consultaDoc || payloadExtra.numero || payloadExtra.id || '';
      const idUpper = String(idFinal).toUpperCase().trim();

      let moduloFinal = modulo || payloadExtra.modulo;
      if (idUpper.startsWith('OS-') || idUpper.startsWith('OS_') || moduloFinal === 'ordem-servico') {
        moduloFinal = 'ordem-servico';
      } else if (idUpper.startsWith('OC-') || idUpper.startsWith('OC_') || idUpper.includes('PREV')) {
        moduloFinal = 'prevencao';
      } else if (idUpper.startsWith('UNIFI-') || idUpper.startsWith('ENV-') || idUpper.startsWith('ROM-') || idUpper.startsWith('ENT-') || idUpper.startsWith('DES-')) {
        moduloFinal = 'uniformes';
      } else if (!moduloFinal) {
        moduloFinal = inferirModuloPorId(idFinal);
      }

      const tipoFinal = tipo || payloadExtra.tipo || inferirTipoPorId(idFinal);

      return {
        valido: true,
        modulo: moduloFinal,
        tipo: tipoFinal,
        id: idFinal,
        numero: idFinal,
        payload: payloadExtra,
        urlOriginal: str,
      };
    } catch (e) {
      console.warn('Erro ao parsear URL do QR Code, tentando fallback de texto:', e);
    }
  }

  // 2. Caso seja JSON puro
  if (str.startsWith('{') && str.endsWith('}')) {
    try {
      const parsed = JSON.parse(str);
      const idFinal = parsed.numero || parsed.id || parsed.guia || parsed.matricula || '';
      const idUpper = String(idFinal).toUpperCase().trim();

      let moduloFinal = parsed.modulo;
      if (idUpper.startsWith('OC-') || idUpper.startsWith('OC_') || idUpper.includes('PREV')) {
        moduloFinal = 'prevencao';
      } else if (!moduloFinal) {
        moduloFinal = inferirModuloPorId(idFinal);
      }

      const tipoFinal = parsed.tipo || inferirTipoPorId(idFinal);

      return {
        valido: true,
        modulo: moduloFinal,
        tipo: tipoFinal,
        id: idFinal,
        numero: idFinal,
        payload: parsed,
      };
    } catch (_) {}
  }

  // 3. Caso seja código puro (ex: "OC-2026-0005", "ROM-2026-001", etc.)
  const moduloInformativo = inferirModuloPorId(str);
  return {
    valido: true,
    modulo: moduloInformativo,
    tipo: inferirTipoPorId(str),
    id: str,
    numero: str,
    payload: { id: str, numero: str, modulo: moduloInformativo },
  };
}

export function inferirModuloPorId(idStr) {
  const s = String(idStr || '').toUpperCase().trim();
  if (s.startsWith('OC-') || s.startsWith('OC_') || s.includes('PREV') || s.includes('FURTO') || s.includes('ROUBO') || s.includes('AVARIA')) {
    return 'prevencao';
  }
  if (s.startsWith('UNIFI-') || s.startsWith('ENV-') || s.startsWith('ROM-') || s.startsWith('ENT-') || s.startsWith('DES-') || s.startsWith('UNI-') || s.includes('UNIFORME')) {
    return 'uniformes';
  }
  if (s.startsWith('OS-') || s.startsWith('OS_') || s.includes('ORDEM')) {
    return 'ordem-servico';
  }
  if (s.startsWith('VD-') || s.startsWith('VD_') || s.startsWith('VIMP-') || s.startsWith('PDV-') || s.includes('VENDA')) {
    return 'vendas';
  }
  if (s.startsWith('PROD-') || s.startsWith('EST-') || s.includes('PRODUTO')) {
    return 'estoque';
  }
  if (s.startsWith('PONTO-') || s.startsWith('FOLHA-') || s.startsWith('ATEST-') || s.startsWith('MOD-')) {
    return 'rh';
  }
  return 'prevencao';
}

export function inferirTipoPorId(idStr) {
  const s = String(idStr || '').toUpperCase().trim();
  if (s.startsWith('OC-') || s.startsWith('OC_')) return 'ocorrencia';
  if (s.startsWith('UNIFI-') || s.startsWith('ENV-') || s.startsWith('ROM-')) return 'transferencia';
  if (s.startsWith('ENT-')) return 'entrega';
  if (s.startsWith('DES-')) return 'baixa';
  if (s.startsWith('OS-') || s.startsWith('OS_')) return 'os';
  if (s.startsWith('VD-') || s.startsWith('VIMP-')) return 'venda';
  if (s.startsWith('PROD-')) return 'produto';
  if (s.startsWith('FOLHA-') || s.startsWith('PONTO-')) return 'folha_ponto';
  if (s.startsWith('ATEST-')) return 'atestado';
  return 'documento';
}

/**
 * Busca no armazenamento local e dados do sistema todas as informações do documento identificado.
 * Suporta consulta por objeto decodificado ou por código puro (ex: "Unifi-2026-0001", "OC-2026-0001", "OS-2026-000001", "VD-2026-0000000001").
 */
export function buscarInformacoesCompletasDocumento(infoDecodificada) {
  if (!infoDecodificada) {
    return {
      encontrado: false,
      mensagem: 'Código não informado ou vazio.',
    };
  }

  // Aceita tanto string direta ("Unifi-2026-0001") quanto objeto decodificado
  const info = typeof infoDecodificada === 'string'
    ? decodificarQRCode(infoDecodificada)
    : infoDecodificada;

  if (!info || !info.valido) {
    return {
      encontrado: false,
      mensagem: 'Código inválido ou ilegível.',
    };
  }

  const { modulo, tipo, id, numero, payload } = info;
  const termoBusca = String(numero || id || '').trim().toLowerCase();

  // 1. Busca prioritária no catálogo unificado de documentos emitidos pelo sistema (jsa_documentos_gerados)
  try {
    const rawDocs = localStorage.getItem('jsa_documentos_gerados');
    const docs = rawDocs ? JSON.parse(rawDocs) : [];
    if (Array.isArray(docs)) {
      const docSalvo = docs.find((d) => {
        const dId = String(d.id || '').toLowerCase();
        const dNum = String(d.numero || '').toLowerCase();
        return dId === termoBusca || dNum === termoBusca;
      });

      if (docSalvo) {
        return {
          encontrado: true,
          modulo: docSalvo.modulo || modulo || inferirModuloPorId(termoBusca),
          tipo: docSalvo.tipo || tipo || inferirTipoPorId(termoBusca),
          titulo: docSalvo.titulo || `Documento ${docSalvo.numero || docSalvo.id}`,
          subtitulo: docSalvo.subtitulo || `Autenticado Oficialmente • Emitido em ${new Date(docSalvo.criadoEm || Date.now()).toLocaleDateString('pt-BR')}`,
          registro: docSalvo,
          payload: docSalvo.extra || payload,
        };
      }
    }
  } catch (e) {
    console.warn('Erro ao consultar jsa_documentos_gerados:', e);
  }

  // 2. MÓDULO: PREVENÇÃO DE PERDAS (Sem chance de confusão com outros módulos)
  const ehPrevencao =
    modulo === 'prevencao' ||
    tipo === 'ocorrencia' ||
    termoBusca.startsWith('oc-') ||
    termoBusca.startsWith('oc_') ||
    (payload && (payload.modulo === 'prevencao' || payload.tipo === 'ocorrencia'));

  if (ehPrevencao) {
    try {
      const raw = localStorage.getItem('jsa_ocorrencias_prevencao') || localStorage.getItem('ocorrencias_prevencao');
      const lista = raw ? JSON.parse(raw) : [];

      const ocEncontrada = lista.find(
        (o) =>
          String(o.numero || '').toLowerCase() === termoBusca ||
          String(o.id || '').toLowerCase() === termoBusca
      );

      if (ocEncontrada) {
        return {
          encontrado: true,
          modulo: 'prevencao',
          tipo: 'ocorrencia',
          titulo: `Ocorrência ${ocEncontrada.numero}: ${ocEncontrada.tipo || ocEncontrada.nome || 'Registro Oficial'}`,
          subtitulo: `${ocEncontrada.filial || 'Filial 1'} • Status: ${ocEncontrada.status || 'Em Aberto'}`,
          registro: ocEncontrada,
          payload,
        };
      }
    } catch (e) {
      console.warn('Erro ao buscar ocorrência no storage:', e);
    }

    if (payload && (payload.numero || payload.id || payload.tipo)) {
      return {
        encontrado: true,
        modulo: 'prevencao',
        tipo: 'ocorrencia',
        titulo: `Ocorrência ${payload.numero || payload.id || id}: ${payload.tipoOcorrencia || payload.tipo || payload.nome || 'Registro Oficial'}`,
        subtitulo: `${payload.filial || 'Filial 1'} • Autenticado via QR Code`,
        registro: {
          numero: payload.numero || payload.id || id,
          id: payload.id || payload.numero || id,
          tipo: payload.tipoOcorrencia || payload.tipo || 'Ocorrência',
          status: payload.status || 'Em Aberto',
          ...payload,
        },
        payload,
      };
    }

    // Fallback estrito de prevenção para garantir que NUNCA caia em uniformes
    return {
      encontrado: true,
      modulo: 'prevencao',
      tipo: 'ocorrencia',
      titulo: `Ocorrência ${numero || id}`,
      subtitulo: `Registro Oficial de Prevenção de Perdas (${numero || id})`,
      registro: {
        id: numero || id,
        numero: numero || id,
        tipo: 'Ocorrência',
        status: 'Registrado',
      },
      payload,
    };
  }

  // 3. MÓDULO: ORDEM DE SERVIÇO (OS-YYYY-NNNNNN) - PRIORIDADE MÁXIMA PARA NÃO CONFUNDIR COM UNIFORMES
  const ehOS =
    modulo === 'ordem-servico' ||
    tipo === 'os' ||
    termoBusca.startsWith('os-') ||
    termoBusca.startsWith('os_') ||
    (payload && (payload.modulo === 'ordem-servico' || payload.tipo === 'os'));

  if (ehOS) {
    try {
      const rawOrdens = localStorage.getItem('ordens');
      const ordens = rawOrdens ? JSON.parse(rawOrdens) : [];
      const termoLimpo = termoBusca.replace(/^os[-_]/i, '');

      let osEncontrada = ordens.find((o) => {
        if (!o) return false;
        const oNum = String(o.numeroOS || o.numero_os || o.numero || '').toLowerCase();
        const oId = String(o.id || '').toLowerCase();
        if (oNum === termoBusca || oId === termoBusca) return true;
        if (oNum.replace(/^os[-_]/i, '') === termoLimpo) return true;
        if (oId.replace(/^os[-_]/i, '') === termoLimpo) return true;
        return false;
      });

      // Se não encontrou em ordens, procura no catálogo jsa_documentos_gerados
      if (!osEncontrada) {
        const rawDocs = localStorage.getItem('jsa_documentos_gerados');
        const docs = rawDocs ? JSON.parse(rawDocs) : [];
        const docOS = docs.find((d) => {
          const dId = String(d.id || d.numero || '').toLowerCase();
          return dId === termoBusca || dId.replace(/^os[-_]/i, '') === termoLimpo;
        });

        if (docOS) {
          osEncontrada = {
            id: docOS.id || docOS.numero || numero || id,
            numeroOS: docOS.numero || docOS.id || numero || id,
            cliente: docOS.extra?.cliente || 'Cliente da O.S',
            equipamento: docOS.extra?.equipamento || 'Equipamento em Manutenção',
            valorTotal: docOS.extra?.valor || 0,
            status: docOS.extra?.status || 'Aberto',
            ...(docOS.extra || {}),
          };
        }
      }

      const numOSFinal = osEncontrada?.numeroOS || osEncontrada?.numero_os || osEncontrada?.numero || osEncontrada?.id || numero || id;
      const clienteNome = osEncontrada?.cliente?.nome || osEncontrada?.cliente || payload?.cliente || 'Cliente da O.S';
      const equipNome = osEncontrada?.equipamento || payload?.equipamento || '-';
      const valorOS = osEncontrada?.valorTotal || osEncontrada?.valor || osEncontrada?.custos || payload?.valor || null;

      return {
        encontrado: true,
        modulo: 'ordem-servico',
        tipo: 'os',
        titulo: `Ordem de Serviço ${numOSFinal}`,
        subtitulo: `Cliente: ${clienteNome} • Equipamento: ${equipNome}`,
        registro: osEncontrada || {
          id: numOSFinal,
          numeroOS: numOSFinal,
          cliente: clienteNome,
          equipamento: equipNome,
          valorTotal: valorOS,
          status: 'Emitida',
          ...(payload || {}),
        },
        payload,
      };
    } catch (e) {
      console.warn('Erro ao buscar OS no storage:', e);
    }

    return {
      encontrado: true,
      modulo: 'ordem-servico',
      tipo: 'os',
      titulo: `Ordem de Serviço ${numero || id}`,
      subtitulo: `Registro Oficial de Ordem de Serviço (${numero || id})`,
      registro: {
        id: numero || id,
        numero: numero || id,
        modulo: 'ordem-servico',
        tipo: 'os',
        status: 'Emitida',
        ...(payload || {}),
      },
      payload,
    };
  }

  // 4. MÓDULO: UNIFORMES (Apenas se NÃO for prevenção E NÃO for OS!)
  if (
    !ehPrevencao &&
    !ehOS &&
    modulo !== 'prevencao' &&
    modulo !== 'ordem-servico' &&
    !termoBusca.startsWith('oc-') &&
    !termoBusca.startsWith('os-') &&
    (modulo === 'uniformes' ||
      termoBusca.startsWith('unifi-') ||
      termoBusca.startsWith('env-') ||
      termoBusca.startsWith('rom-') ||
      termoBusca.startsWith('ent-') ||
      termoBusca.startsWith('des-') ||
      termoBusca.startsWith('uni-'))
  ) {
    try {
      const rawEnvios = localStorage.getItem('jsa_uniformes_envios_massa');
      const envios = rawEnvios ? JSON.parse(rawEnvios) : [];

      const rawMov = localStorage.getItem('jsa_uniformes_movimentacoes');
      const movs = rawMov ? JSON.parse(rawMov) : [];

      const rawRascunhos = localStorage.getItem('jsa_uniformes_rascunhos_geral');
      const rascunhos = rawRascunhos ? JSON.parse(rawRascunhos) : [];

      // Procura primeiro em remessas / envios em massa
      const envioEncontrado = envios.find(
        (e) =>
          String(e.numeroEnvio || '').toLowerCase() === termoBusca ||
          String(e.id || '').toLowerCase() === termoBusca
      );

      // Procura em movimentações (SAIDA, ENTRADA)
      const movEncontrada = movs.find(
        (m) =>
          String(m.id || '').toLowerCase() === termoBusca ||
          String(m.numero || '').toLowerCase() === termoBusca ||
          String(m.matricula || '').toLowerCase() === termoBusca ||
          String(m.colaborador || '').toLowerCase().includes(termoBusca)
      );

      // Procura em rascunhos
      const rascunhoEncontrado = rascunhos.find(
        (r) =>
          String(r.id || '').toLowerCase() === termoBusca ||
          String(r.numeroGuia || '').toLowerCase() === termoBusca ||
          String(r.matricula || '').toLowerCase() === termoBusca
      );

      const dadosUniforme =
        envioEncontrado ||
        movEncontrada ||
        rascunhoEncontrado ||
        (payload?.modulo === 'uniformes' ? payload : null);

      if (dadosUniforme) {
        let subtitulo = `${dadosUniforme.filialOrigem || dadosUniforme.filial || 'Filial 1'} • ${
          dadosUniforme.filialDestino
            ? `Destino: ${dadosUniforme.filialDestino}`
            : dadosUniforme.departamento || ''
        }`;
        let tituloDoc = `Uniforme: ${
          dadosUniforme.colaborador || dadosUniforme.nome || dadosUniforme.filial || 'Movimentação'
        }`;
        if (
          envioEncontrado ||
          tipo === 'transferencia' ||
          termoBusca.startsWith('env-') ||
          termoBusca.startsWith('rom-')
        ) {
          tituloDoc = `Remessa de Uniformes: ${
            dadosUniforme.numeroEnvio || dadosUniforme.numeroGuia || dadosUniforme.id || id
          }`;
          subtitulo = `${dadosUniforme.filialOrigem || 'Origem'} → ${
            dadosUniforme.filialDestino || 'Destino'
          } • Total: ${
            dadosUniforme.totalPecas ||
            (dadosUniforme.itens || []).length ||
            dadosUniforme.quantidade ||
            '-'
          } peças`;
        } else if (termoBusca.startsWith('unifi-')) {
          tituloDoc = `Relatório Consolidado de Uniformes: ${dadosUniforme.numero || dadosUniforme.id || id}`;
          subtitulo = `${dadosUniforme.filial || 'Todas as Unidades'} • Posição de Estoque & Movimentação • Autenticado`;
        } else if (tipo === 'baixa' || termoBusca.startsWith('des-')) {
          tituloDoc = `Laudo de Baixa e Descarte: ${dadosUniforme.motivo || 'Avaria'}`;
        }

        return {
          encontrado: true,
          modulo: 'uniformes',
          tipo: tipo || 'uniformes',
          titulo: tituloDoc,
          subtitulo,
          registro: dadosUniforme,
          payload,
        };
      }
    } catch (e) {
      console.warn('Erro ao buscar registros de uniformes no storage:', e);
    }

    // Fallback garantido para relatórios ou guias Unifi-2026-XXXX
    return {
      encontrado: true,
      modulo: 'uniformes',
      tipo: tipo || (termoBusca.startsWith('unifi-') ? 'relatorio_geral' : 'transferencia'),
      titulo: termoBusca.startsWith('unifi-')
        ? `Relatório Consolidado de Uniformes: ${numero || id}`
        : `Guia / Documento de Uniforme: ${numero || id}`,
      subtitulo: `Gestão de Patrimônio & Uniformes • Registro Oficial Autenticado (${numero || id})`,
      registro: {
        id: numero || id,
        numero: numero || id,
        modulo: 'uniformes',
        tipo: tipo || (termoBusca.startsWith('unifi-') ? 'relatorio_geral' : 'transferencia'),
        status: 'Autenticado Oficial',
        filial: payload?.filial || 'Todas as Unidades',
        departamento: payload?.departamento || 'Geral',
        criadoEm: new Date().toISOString(),
        ...(payload || {}),
      },
      payload,
    };
  }

  // 5. MÓDULO: VENDAS (VD-YYYY-NNNNNNNNNN)
  const ehVenda =
    modulo === 'vendas' ||
    tipo === 'venda' ||
    termoBusca.startsWith('vd-') ||
    termoBusca.startsWith('vimp-');
  if (ehVenda) {
    try {
      const rawVendas = localStorage.getItem('jsa_vendas_pdv');
      const vendas = rawVendas ? JSON.parse(rawVendas) : [];
      const vendaEncontrada = vendas.find(
        (v) =>
          String(v.numero || '').toLowerCase() === termoBusca ||
          String(v.id || '').toLowerCase() === termoBusca
      );

      if (vendaEncontrada) {
        return {
          encontrado: true,
          modulo: 'vendas',
          tipo: 'venda',
          titulo: `Comprovante de Venda ${vendaEncontrada.numero}: R$ ${Number(
            vendaEncontrada.total || 0
          ).toFixed(2)}`,
          subtitulo: `Cliente: ${
            vendaEncontrada.clienteNome || vendaEncontrada.cliente?.nome || 'Consumidor Final'
          } • Pagamento: ${vendaEncontrada.formaPagamento || 'PIX'}`,
          registro: vendaEncontrada,
          payload,
        };
      }
    } catch (e) {
      console.warn('Erro ao buscar venda no storage:', e);
    }

    return {
      encontrado: true,
      modulo: 'vendas',
      tipo: 'venda',
      titulo: `Comprovante de Venda ${numero || id}`,
      subtitulo: `Cupom / Comprovante Oficial de Venda (${numero || id})`,
      registro: {
        id: numero || id,
        numero: numero || id,
        modulo: 'vendas',
        tipo: 'venda',
        status: 'Concluída',
        ...(payload || {}),
      },
      payload,
    };
  }

  // 6. MÓDULO: RECURSOS HUMANOS (FOLHA-PONTO, ATESTADO)
  const ehRH =
    modulo === 'rh' ||
    tipo === 'folha_ponto' ||
    tipo === 'atestado' ||
    termoBusca.startsWith('folha-') ||
    termoBusca.startsWith('ponto-') ||
    termoBusca.startsWith('atest-');
  if (ehRH) {
    return {
      encontrado: true,
      modulo: 'rh',
      tipo: tipo || 'documento_rh',
      titulo: `Documento de RH: ${numero || id}`,
      subtitulo: `Recursos Humanos • Autenticado no Sistema (${numero || id})`,
      registro: {
        id: numero || id,
        numero: numero || id,
        modulo: 'rh',
        tipo: tipo || 'documento_rh',
        status: 'Emitido',
        ...(payload || {}),
      },
      payload,
    };
  }

  // 7. MÓDULO: ESTOQUE / PRODUTOS (Consulta de Produtos via QR Code ou Código de Barras)
  try {
    const rawProdutos = localStorage.getItem('produtos');
    const produtos = rawProdutos ? JSON.parse(rawProdutos) : [];
    if (Array.isArray(produtos) && produtos.length > 0) {
      const prodEncontrado = produtos.find((p) => {
        if (!p) return false;
        const idStr = String(p.id || '').toLowerCase();
        const codStr = String(p.codigo || '').toLowerCase().trim();
        const nomeStr = String(p.nome || '').toLowerCase().trim();
        if (idStr === termoBusca || codStr === termoBusca || nomeStr === termoBusca) return true;
        if (termoBusca.startsWith('prod-')) {
          const num = termoBusca.replace('prod-', '').replace(/^0+/, '') || '0';
          if (idStr === num || codStr === termoBusca) return true;
        }
        return false;
      });

      if (prodEncontrado) {
        return {
          encontrado: true,
          modulo: 'estoque',
          tipo: 'produto',
          titulo: `Produto: ${prodEncontrado.nome}`,
          subtitulo: `Cód: ${prodEncontrado.codigo} • Qtd: ${prodEncontrado.quantidade || 0} un • R$ ${Number(
            prodEncontrado.valorVenda || prodEncontrado.valorUnitario || 0
          ).toFixed(2)}`,
          registro: prodEncontrado,
          payload,
        };
      }
    }
  } catch (e) {
    console.warn('Erro ao buscar produto no storage:', e);
  }

  // 8. Fallback genérico se tiver payload
  if (payload && (payload.id || payload.numero || payload.colaborador || payload.nome)) {
    return {
      encontrado: true,
      modulo: modulo || 'geral',
      tipo: tipo || 'documento',
      titulo: payload.titulo || payload.nome || payload.numero || `Documento ${id}`,
      subtitulo: `${payload.filial || ''} • Dados extraídos do QR Code`,
      registro: payload,
      payload,
    };
  }

  return {
    encontrado: false,
    idBuscado: id,
    moduloBuscado: modulo,
    mensagem: `Nenhum registro local encontrado para o código "${id}".`,
  };
}

/**
 * Solicitação Universal e Robusta de Acesso à Câmera
 * Suporta Celulares (Android/Chrome/Samsung), iPhones/iPads (iOS Safari/WebKit),
 * Notebooks, Webcams USB e MacBooks.
 * NUNCA bloqueia ou lança erros restritivos de HTTP/HTTPS.
 */
export async function solicitarPermissaoUniversalCamera() {
  if (typeof window === 'undefined') {
    return [];
  }

  // Polyfill global de compatibilidade para navegadores móveis e desktop
  if (!navigator.mediaDevices) {
    try {
      navigator.mediaDevices = {};
    } catch (_) {}
  }

  if (navigator.mediaDevices && !navigator.mediaDevices.getUserMedia) {
    const legacyGetUserMedia =
      navigator.getUserMedia ||
      navigator.webkitGetUserMedia ||
      navigator.mozGetUserMedia ||
      navigator.msGetUserMedia;

    if (legacyGetUserMedia) {
      navigator.mediaDevices.getUserMedia = (constraints) => {
        return new Promise((resolve, reject) => {
          legacyGetUserMedia.call(navigator, constraints, resolve, reject);
        });
      };
    }
  }

  // Tentativas flexíveis em cascata (ideal environment -> user -> true) sem travar por HTTP
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    const constraintsOptions = [
      { video: { facingMode: { ideal: 'environment' } }, audio: false },
      { video: { facingMode: 'user' }, audio: false },
      { video: true, audio: false },
    ];

    let stream = null;
    for (const c of constraintsOptions) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(c);
        if (stream) break;
      } catch (_) {}
    }

    if (stream) {
      let videoDevices = [];
      try {
        if (navigator.mediaDevices.enumerateDevices) {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          videoDevices = allDevices.filter((d) => d.kind === 'videoinput');
        }
      } catch (_) {}

      try {
        stream.getTracks().forEach((track) => track.stop());
      } catch (_) {}

      return videoDevices;
    }
  }

  return [];
}

/**
 * Converte qualquer objeto de documento localizado pelo QR Code em um item pronto
 * para exibição no ModalResultadoLocalizacao do Assistente JSA.
 */
export function formatarDocumentoParaModalLocalizacao(infoDoc) {
  if (!infoDoc || !infoDoc.encontrado) return null;

  const { modulo, tipo, registro = {}, payload = {} } = infoDoc;
  const numDoc = registro.numero || registro.numeroOS || registro.numeroGuia || registro.id || infoDoc.id || 'N/A';

  if (modulo === 'ordem-servico' || tipo === 'os') {
    const clienteNome = registro.cliente?.nome || registro.cliente || payload.cliente || 'Não informado';
    const equip = registro.equipamento || payload.equipamento || 'Equipamento em Manutenção';
    const valorOS = registro.valorTotal || registro.valor || registro.custos || payload.valor || null;
    const statusOS = registro.status || payload.status || 'Em Aberto';
    const servicosOS = registro.servicos || registro.defeito || registro.problema || 'Recorte, Instalação, Configuração, Reparo';

    return {
      tipoEntidade: 'Ordem de Serviço (O.S)',
      tipoFormatado: `Ordem de Serviço nº ${numDoc}`,
      icone: '🛠️',
      id: numDoc,
      tituloDestaque: `O.S. nº ${numDoc}`,
      subtituloDestaque: `Cliente: ${clienteNome} • Equipamento: ${equip}`,
      valorPrincipal: valorOS,
      labelValor: 'Valor Total da O.S',
      status: statusOS,
      dataRef: registro.data || registro.dataEntrada || registro.criadoEm || new Date().toISOString(),
      nomeModulo: 'Ordens de Serviço',
      rota: '/ordem-servico',
      descricao: `Cliente: ${clienteNome}\nEquipamento: ${equip}\nServiços: ${servicosOS}\nTécnico: ${registro.tecnico || 'Josafá Santos'}`,
      detalhes: [
        { label: 'Código de Registro (OS)', value: String(numDoc) },
        { label: 'Cliente', value: clienteNome },
        { label: 'Telefone do Cliente', value: registro.cliente?.telefone || registro.telefone || '-' },
        { label: 'CPF / CNPJ', value: registro.cliente?.documento || registro.documento || '-' },
        { label: 'Equipamento / Aparelho', value: equip },
        { label: 'Serviços Realizados', value: servicosOS },
        { label: 'Técnico Responsável', value: registro.tecnico || 'Josafá Santos' },
        { label: 'Status da O.S', value: statusOS },
      ],
      registroOriginal: registro,
    };
  }

  if (modulo === 'prevencao' || tipo === 'ocorrencia') {
    return {
      tipoEntidade: 'Prevenção de Perdas',
      tipoFormatado: `Ocorrência #${numDoc}`,
      icone: '🛡️',
      id: numDoc,
      tituloDestaque: `Ocorrência #${numDoc}`,
      subtituloDestaque: `${registro.tipoOcorrencia || 'Ocorrência'} - Setor ${registro.setor || registro.filial || 'Geral'}`,
      valorPrincipal: registro.prejuizoEstimado,
      labelValor: 'Prejuízo Estimado',
      status: registro.status || 'Em Andamento',
      dataRef: registro.dataHora || registro.data,
      nomeModulo: 'Prevenção de Perdas',
      rota: '/prevencao',
      descricao: `Resumo dos Fatos:\n${registro.resumoFatos || 'Sem relato detalhado'}`,
      detalhes: [
        { label: 'Número / Protocolo', value: `#${numDoc}` },
        { label: 'Tipo de Ocorrência', value: registro.tipoOcorrencia || 'Ocorrência' },
        { label: 'Setor / Filial', value: registro.setor || registro.filial || 'Geral' },
        { label: 'Data e Hora', value: registro.dataHora || registro.data || 'Não informada' },
        { label: 'Status', value: registro.status || 'Em Andamento' },
      ],
      registroOriginal: registro,
    };
  }

  if (modulo === 'uniformes') {
    return {
      tipoEntidade: 'Controle de Uniformes',
      tipoFormatado: `Guia de Uniforme #${numDoc}`,
      icone: '👔',
      id: numDoc,
      tituloDestaque: `${registro.tipoMovimento || 'Entrega'} - ${registro.funcionario || registro.colaborador || 'Colaborador'}`,
      subtituloDestaque: `${registro.peca || registro.tipoUniforme || 'Uniforme'} (Qtd: ${registro.quantidade || 1})`,
      status: registro.status || 'Registrado',
      dataRef: registro.data,
      nomeModulo: 'Controle de Uniformes',
      rota: '/uniformes',
      descricao: `Colaborador: ${registro.funcionario || registro.colaborador || 'N/A'}\nDepartamento: ${registro.departamento || 'N/A'}\nItem: ${registro.peca || registro.tipoUniforme || 'N/A'}`,
      detalhes: [
        { label: 'Funcionário / Colaborador', value: registro.funcionario || registro.colaborador || 'Não informado' },
        { label: 'CPF', value: registro.cpf || 'Não informado' },
        { label: 'Departamento / Setor', value: registro.departamento || 'Não informado' },
        { label: 'Peça / Tipo de Uniforme', value: registro.peca || registro.tipoUniforme || 'Não informado' },
        { label: 'Quantidade', value: String(registro.quantidade || 1) },
      ],
      registroOriginal: registro,
    };
  }

  if (modulo === 'vendas' || tipo === 'venda') {
    return {
      tipoEntidade: 'Vendas & PDV',
      tipoFormatado: `Comprovante de Venda #${numDoc}`,
      icone: '🛒',
      id: numDoc,
      tituloDestaque: `Venda #${numDoc}`,
      subtituloDestaque: `Cliente: ${registro.clienteNome || 'Consumidor'} • ${registro.formaPagamento || 'PIX'}`,
      valorPrincipal: registro.total,
      labelValor: 'Total da Venda',
      status: 'Concluída',
      dataRef: registro.data || registro.criadoEm,
      nomeModulo: 'Vendas & PDV',
      rota: '/vendas',
      descricao: `Cliente: ${registro.clienteNome || 'N/A'}\nForma de Pagamento: ${registro.formaPagamento || 'N/A'}`,
      detalhes: [
        { label: 'Número da Venda', value: `#${numDoc}` },
        { label: 'Cliente', value: registro.clienteNome || 'Consumidor' },
        { label: 'Forma de Pagamento', value: registro.formaPagamento || 'PIX' },
      ],
      registroOriginal: registro,
    };
  }

  // Fallback geral
  return {
    tipoEntidade: infoDoc.titulo || 'Registro do Sistema',
    tipoFormatado: infoDoc.titulo || `Documento #${numDoc}`,
    icone: '📄',
    id: numDoc,
    tituloDestaque: infoDoc.titulo || `Registro #${numDoc}`,
    subtituloDestaque: infoDoc.subtitulo || 'Localizado via QR Code',
    status: registro.status || 'Ativo',
    nomeModulo: modulo === 'ordem-servico' ? 'Ordens de Serviço' : modulo || 'Sistema',
    rota: modulo === 'ordem-servico' ? '/ordem-servico' : `/${modulo || 'dashboard'}`,
    detalhes: [
      { label: 'Identificador', value: numDoc },
      { label: 'Módulo', value: modulo || 'Geral' },
    ],
    registroOriginal: registro,
  };
}



