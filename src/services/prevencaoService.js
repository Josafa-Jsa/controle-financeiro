// src/services/prevencaoService.js
import { getUser, isAdmin } from '../auth/auth';
import { api } from '../api/client';
import { isTodasFiliais } from '../utils/filialUtils';

const STORAGE_KEY = 'jsa_ocorrencias_prevencao';

function _resolveUser(provided = null) {
  const u = provided || getUser() || {};
  const email = (u.email || u.user_email || '').trim().toLowerCase();
  const rawName = (u.name || u.nome || '').trim();
  const rawSurname = (u.surname || u.sobrenome || '').trim();
  let fullName = [rawName, rawSurname].filter(Boolean).join(' ');
  if (!fullName || fullName.toLowerCase() === 'usuario') {
    fullName = email ? email.split('@')[0] : 'Operador';
  }

  let username = (u.username || u.user_login || '').trim();
  if (!username) {
    username = email ? email.split('@')[0] : 'operador';
  }

  const id = u.id || null;
  const isUserAdmin =
    isAdmin(u) ||
    String(u.role || '').trim().toUpperCase() === 'ADMIN' ||
    (Array.isArray(u.permissions) && u.permissions.includes('*')) ||
    (email && (email === 'jsa@jsa.com' || email === 'josafa.santos.jss@gmail.com' || email === 'paulo@ribeiro.com')) ||
    (username && (username.toLowerCase() === 'jsa.admin' || username.toLowerCase() === 'paulo.ribeiro'));
  const filial = (u.filial || u.user_filial || 'Filial 1').trim();

  return { id, email, username, name: fullName, isUserAdmin, filial };
}

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;

  // Se estiver no navegador, resolve para o backend direto na porta 4000 quando em desenvolvimento ou rede LAN/VPN
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname || 'localhost';
    // Se a porta for 5173 (Vite Desktop) ou 2515 (Mobile bridge), direciona direto ao backend porta 4000
    // para evitar limitações de socket/buffer de streaming do proxy do Vite em arquivos grandes de vídeo
    if (window.location.port === '5173' || window.location.port === '2515') {
      return `http://${hostname}:4000${cleanUrl}`;
    }
  }

  // Se for aplicativo Capacitor/Mobile nativo (sem proxy do Vite)
  if (typeof window !== 'undefined' && (window.Capacitor || window.location.protocol === 'capacitor:')) {
    let base = '';
    try {
      const rawHost = localStorage.getItem('api_server_host');
      if (rawHost) base = `http://${rawHost}`;
    } catch (_) {}
    if (!base && window.location.hostname && window.location.hostname !== 'localhost') {
      base = `http://${window.location.hostname}:4000`;
    }
    if (base) return `${base}${cleanUrl}`;
  }

  return cleanUrl;
}

/**
 * Retorna uma lista de URLs candidatas para reprodução imediata de vídeo,
 * priorizando o streaming com suporte a HTTP 206 Partial Content.
 */
export function obterUrlsCandidatasVideo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return [];
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) {
    return [rawUrl];
  }

  const filename = rawUrl.split('?')[0].split('/').pop();
  if (!filename) return [resolveMediaUrl(rawUrl)];

  const hostname = (typeof window !== 'undefined' && window.location.hostname) || 'localhost';
  const urls = [];

  // 1. Endpoint dedicado de streaming direto na porta 4000 (suporte a Range 206 instantâneo)
  urls.push(`http://${hostname}:4000/api/prevencao/stream/${encodeURIComponent(filename)}`);

  // 2. Endpoint direto de uploads na porta 4000
  urls.push(`http://${hostname}:4000/api/uploads/evidencias/${encodeURIComponent(filename)}`);

  // 3. Endpoint relativo de streaming (através do proxy se aplicável)
  urls.push(`/api/prevencao/stream/${encodeURIComponent(filename)}`);

  // 4. Endpoint relativo de uploads
  urls.push(`/api/uploads/evidencias/${encodeURIComponent(filename)}`);

  return urls;
}

/**
 * Retorna a URL direta para download do vídeo no formato MP4 com legenda JSA
 */
export function obterUrlDownloadVideo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) return rawUrl;

  const filename = rawUrl.split('?')[0].split('/').pop();
  if (!filename) return resolveMediaUrl(rawUrl);

  const hostname = (typeof window !== 'undefined' && window.location.hostname) || 'localhost';
  if (typeof window !== 'undefined' && (window.location.port === '5173' || window.location.port === '2515')) {
    return `http://${hostname}:4000/api/prevencao/download/${encodeURIComponent(filename)}`;
  }
  return `/api/prevencao/download/${encodeURIComponent(filename)}`;
}

/**
 * Dispara o download direto do vídeo MP4 com a legenda 'JSA Soluções Tecnológicas'
 */
export function downloadVideoEvidenciaMP4(rawUrl, nomeSugerido = '') {
  const downloadUrl = obterUrlDownloadVideo(rawUrl);
  if (!downloadUrl) return;

  const filename = rawUrl.split('?')[0].split('/').pop() || 'video';
  const baseName = filename.replace(/\.[^/.]+$/, '');
  const finalFilename = nomeSugerido || `${baseName}_JSA_Solucoes_Tecnologicas.mp4`;

  const a = document.createElement('a');
  a.href = downloadUrl;
  a.setAttribute('download', finalFilename);
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Solicita a reotimização de um vídeo existente no servidor para garantir codec H.264 Web
 */
export async function reotimizarVideoEvidencia(filenameOuUrl) {
  if (!filenameOuUrl) throw new Error('Nome do arquivo não informado.');
  const res = await api.post('/prevencao/reotimizar-video', {
    filename: filenameOuUrl,
  });
  return res.data;
}

export async function uploadArquivoEvidencia(file) {
  if (!file) throw new Error('Nenhum arquivo fornecido.');
  const formData = new FormData();
  formData.append('arquivo', file);

  const res = await api.post('/prevencao/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 300000, // 5 minutos para envio e conversão de vídeo
  });

  return res.data;
}

export function corrigirAnoData(valorData) {
  if (!valorData) return '';
  const anoAtual = new Date().getFullYear();
  let str = String(valorData).trim();

  // 1. Caso seja string com dia da semana em inglês (ex: "Thu Oct 15", "Wed Oct 21")
  const matchIngles = str.match(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Za-z]{3})\s+(\d{1,2})/i);
  if (matchIngles) {
    const meses = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const mes = meses[matchIngles[1].toLowerCase()] || '10';
    const dia = String(matchIngles[2]).padStart(2, '0');
    return `${anoAtual}-${mes}-${dia}`;
  }

  // 2. Se contiver explicitamente o ano 2001, substitui pelo ano vigente
  if (/\b2001\b/.test(str)) {
    str = str.replace(/\b2001\b/g, String(anoAtual));
  }

  // 3. Formato ISO: YYYY-MM-DD
  const mIso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) {
    let ano = Number(mIso[1]);
    if (ano < 2020 || ano === 2001) {
      ano = anoAtual;
    }
    return `${ano}-${mIso[2]}-${mIso[3]}`;
  }

  // 4. Formato BR: DD/MM/YYYY
  const mBr = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (mBr) {
    let ano = Number(mBr[3]);
    if (ano < 2020 || ano === 2001) {
      ano = anoAtual;
    }
    return `${ano}-${mBr[2]}-${mBr[1]}`;
  }

  // 5. Tenta converter via new Date se for outra string válida
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    let y = d.getFullYear();
    if (y < 2020 || y === 2001) y = anoAtual;
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return str;
}

export function obterVinculoPessoa(p) {
  if (!p) return 'Suspeito';

  const nome = String(p.nome || '').trim().toLowerCase();
  const obs = String(p.observacoes || '').trim().toLowerCase();
  const cargo = String(p.cargo || '').trim().toLowerCase();
  const vinculoRaw = String(p.vinculo || p.tipoEnvolvido || '').trim();
  const vinculoLower = vinculoRaw.toLowerCase();

  // 1. Suspeito
  if (vinculoLower.includes('susp')) {
    return 'Suspeito';
  }

  // 2. Operador de CFTV
  if (
    vinculoLower.includes('cftv') ||
    nome.includes('nathalia') ||
    obs.includes('cftv') ||
    cargo.includes('cftv') ||
    cargo.includes('câmera') ||
    cargo.includes('camera')
  ) {
    return 'Operador de CFTV';
  }

  // 3. Fiscal de Prevenção
  if (
    vinculoLower.includes('preven') ||
    vinculoLower.includes('fiscal') ||
    nome.includes('osvaldo') ||
    obs.includes('prevenção') ||
    obs.includes('prevencao') ||
    obs.includes('fiscal') ||
    cargo.includes('preven') ||
    cargo.includes('fiscal')
  ) {
    return 'Fiscal de Prevenção';
  }

  // 4. Vínculo já preenchido
  if (vinculoRaw) {
    if (vinculoLower === 'terceiro') return 'Suspeito';
    if (vinculoLower === 'op. cftv') return 'Operador de CFTV';
    if (vinculoLower === 'f. prevenção' || vinculoLower === 'f. prevencao') return 'Fiscal de Prevenção';
    return vinculoRaw;
  }

  // 5. Se funcionario === 'Sim'
  if (p.funcionario === 'Sim') {
    return 'Funcionário';
  }

  // 6. Se clienteIdentificado === 'Sim'
  if (p.clienteIdentificado === 'Sim') {
    return 'Cliente';
  }

  // 7. No local de "Terceiro", o padrão é "Suspeito"
  return 'Suspeito';
}

export function ordenarPessoasEnvolvidas(pessoas) {
  if (!Array.isArray(pessoas)) return [];
  const getPrioridade = (p) => {
    const v = String(p.vinculo || p.tipoEnvolvido || '').toLowerCase();
    const n = String(p.nome || '').toLowerCase();
    const obs = String(p.observacoes || '').toLowerCase();

    // 1. Suspeito sempre primeiro
    if (v.includes('susp') || (!v && !p.funcionario && !p.clienteIdentificado)) return 1;

    // 2. Operador de CFTV
    if (v.includes('cftv') || n.includes('nathalia') || obs.includes('cftv')) return 2;

    // 3. Fiscal de Prevenção
    if (v.includes('preven') || v.includes('fiscal') || n.includes('osvaldo') || obs.includes('fiscal')) return 3;

    // 4. Funcionário
    if (v.includes('func') || p.funcionario === 'Sim') return 4;

    // 5. Testemunha
    if (v.includes('testem')) return 5;

    // 6. Cliente
    if (v.includes('client') || p.clienteIdentificado === 'Sim') return 6;

    return 7;
  };

  return [...pessoas].sort((a, b) => getPrioridade(a) - getPrioridade(b));
}

function sanitizeList(list) {
  if (!Array.isArray(list)) return [];
  const anoAtual = new Date().getFullYear();

  return list.map((oc) => {
    if (!oc) return oc;

    // 1. Corrige data geral (2001 -> ano atual)
    const dataCorrigida = corrigirAnoData(oc.data);

    // 2. Corrige data na abordagem se houver
    let abordagemCorrigida = oc.abordagem;
    if (abordagemCorrigida && abordagemCorrigida.data) {
      abordagemCorrigida = {
        ...abordagemCorrigida,
        data: corrigirAnoData(abordagemCorrigida.data),
      };
    }

    // 3. Qualificação de pessoas envolvidas (Suspeito, Operador de CFTV, Fiscal de Prevenção)
    const sanitizarPessoa = (p) => {
      if (!p) return p;
      const vinculo = obterVinculoPessoa(p);
      return {
        ...p,
        vinculo,
        tipoEnvolvido: vinculo,
        funcionario: vinculo === 'Operador de CFTV' || vinculo === 'Fiscal de Prevenção' || vinculo === 'Funcionário' ? 'Sim' : 'Não',
        clienteIdentificado: vinculo === 'Cliente' ? 'Sim' : 'Não',
      };
    };

    const pessoasEnvolvidas = Array.isArray(oc.pessoasEnvolvidas)
      ? ordenarPessoasEnvolvidas(oc.pessoasEnvolvidas.map(sanitizarPessoa))
      : [];
    const pessoaEnvolvida = pessoasEnvolvidas[0] || (oc.pessoaEnvolvida ? sanitizarPessoa(oc.pessoaEnvolvida) : null);

    // 4. Evidências (limpa tipo 'Vídeo', corrige data 2001)
    const cleanEvs = Array.isArray(oc.evidencias)
      ? oc.evidencias.map((ev) => {
          if (!ev) return ev;
          let tipoMidia = 'Vídeo';
          const tLower = String(ev.tipo || '').toLowerCase();
          if (tLower.includes('imagem') || tLower.includes('foto')) {
            tipoMidia = 'Imagem';
          } else if (tLower.includes('doc') || tLower.includes('boletim')) {
            tipoMidia = 'Documento';
          } else if (tLower.includes('video') || tLower.includes('vídeo') || ev.tipo) {
            tipoMidia = 'Vídeo';
          }

          let evData = corrigirAnoData(ev.data);

          // Se arquivoUrl for um base64 gigantesco (> 500KB), remove o blob pesado para preservar o storage
          let arqUrl = ev.arquivoUrl;
          if (typeof arqUrl === 'string' && arqUrl.startsWith('data:') && arqUrl.length > 500_000) {
            arqUrl = '';
          }

          return {
            ...ev,
            tipo: tipoMidia,
            data: evData,
            arquivoUrl: arqUrl,
          };
        })
      : [];

    return {
      ...oc,
      data: dataCorrigida,
      abordagem: abordagemCorrigida,
      pessoasEnvolvidas,
      pessoaEnvolvida,
      evidencias: cleanEvs,
    };
  });
}

function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const sanitized = sanitizeList(parsed);
    // Persiste a migração no localStorage para corrigir os registros existentes
    try {
      const sanitizedStr = JSON.stringify(sanitized);
      if (sanitizedStr !== raw) {
        localStorage.setItem(STORAGE_KEY, sanitizedStr);
      }
    } catch (_) {}
    return sanitized;
  } catch {
    return [];
  }
}

function safeWrite(list) {
  try {
    const sanitizada = sanitizeList(list);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizada));
  } catch (e) {
    console.warn('Erro ao salvar no storage:', e);
  }
}

function _checkPertenceAoUsuario(oc, u) {
  if (!oc || !u) return false;
  if (u.isUserAdmin) return true;

  const ocEmail = String(oc.userEmail || oc.user_email || '').trim().toLowerCase();
  const ocUser = String(oc.userLogin || oc.user_login || '').trim().toLowerCase();
  const ocId = oc.userId || oc.user_id ? String(oc.userId || oc.user_id) : null;
  const ocNome = String(oc.registradoPor || oc.registrado_por || oc.responsaveisRegistro?.emitidoPor?.nome || '').trim().toLowerCase();

  const uEmail = String(u.email || '').trim().toLowerCase();
  const uUser = String(u.username || '').trim().toLowerCase();
  const uId = u.id ? String(u.id) : null;
  const uNome = String(u.name || '').trim().toLowerCase();

  // 1. Match exato por Email, Login ou ID numérico
  if (uEmail && ocEmail && uEmail === ocEmail) return true;
  if (uUser && ocUser && uUser === ocUser) return true;
  if (uId && ocId && String(uId) === String(ocId)) return true;

  // 2. Match normalizado de login (sem caracteres especiais)
  const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean(uUser) && clean(ocUser) && clean(uUser) === clean(ocUser)) return true;

  // 3. Match por nome completo ou primeiro nome
  if (uNome && ocNome) {
    if (ocNome === uNome || ocNome.includes(uNome) || uNome.includes(ocNome)) return true;
    const pU = uNome.split(' ')[0];
    const pOc = ocNome.split(' ')[0];
    if (pU && pOc && pU.length >= 3 && pU === pOc) return true;
  }

  return false;
}

// Sincroniza em segundo plano com o banco de dados MySQL (preservando registros criados offline)
export async function sincronizarPrevencaoDoServidor(customUser = null) {
  const u = _resolveUser(customUser);
  try {
    const res = await api.get('/prevencao');
    // Se veio do cache offline, mantém intacto o armazenamento local (incluindo registros novos feitos offline)
    if (res?.fromOfflineCache) {
      return listarOcorrencias(customUser);
    }
    if (Array.isArray(res.data)) {
      const serverList = res.data;
      const localList = safeRead();
      const map = new Map();

      // Prioriza os dados mais atualizados do MySQL
      serverList.forEach((s) => map.set(String(s.numero || s.id), s));
      // Preserva dados locais que ainda estão pendentes de sincronização ou em criação offline
      localList.forEach((l) => {
        const key = String(l.numero || l.id);
        if (!map.has(key)) map.set(key, l);
      });

      const merged = Array.from(map.values());
      safeWrite(merged);
      return listarOcorrencias(customUser);
    }
  } catch (err) {
    console.warn('[Prevencao Sync] Servidor indisponível (modo offline ativo):', err.message);
  }
  return listarOcorrencias(customUser);
}

/**
 * Compara e valida se duas filiais são correspondentes (ex: 'Filial 4 (Big Master)' e 'Filial 4')
 */
export function correspondemFiliais(filialA, filialB) {
  if (!filialA || !filialB) return false;
  const a = String(filialA).toLowerCase().trim();
  const b = String(filialB).toLowerCase().trim();
  if (a === b) return true;

  const extrairNum = (s) => {
    const m = s.match(/filial\s*(\d+|particular)/i);
    return m ? m[1].toLowerCase() : null;
  };

  const numA = extrairNum(a);
  const numB = extrairNum(b);
  if (numA && numB && numA === numB) return true;

  return a.includes(b) || b.includes(a);
}

export function listarOcorrencias(customUser = null) {
  try {
    const u = _resolveUser(customUser);
    const list = safeRead();

    // ADMIN ou usuário com permissão "Todas as Filiais": Visualiza TODAS as ocorrências de todas as filiais
    if (u.isUserAdmin || isTodasFiliais(u)) {
      return list;
    }

    // USUÁRIO DA FILIAL: Visualiza apenas ocorrências da sua filial de cadastro ou registradas por ele mesmo
    return list.filter((oc) => {
      // 1. Ocorrência cadastrada na mesma filial do usuário
      if (correspondemFiliais(oc.filial, u.filial)) {
        return true;
      }

      // 2. Ou registrada pelo próprio usuário logado
      if (_checkPertenceAoUsuario(oc, u)) {
        return true;
      }

      // 3. Fallback para ocorrências legadas sem filial: se o usuário for da Filial 1
      if (!oc.filial && correspondemFiliais(u.filial, 'Filial 1')) {
        return true;
      }

      return false;
    });
  } catch (e) {
    console.error('Erro ao listar ocorrências de prevenção:', e);
    return [];
  }
}

export function gerarProximoNumeroOcorrencia() {
  const lista = safeRead();
  const ano = new Date().getFullYear();
  const totalNoAno = lista.filter((o) => String(o.numero || '').includes(`OC-${ano}-`)).length + 1;
  const seq = String(totalNoAno).padStart(4, '0');
  return `OC-${ano}-${seq}`;
}

export async function salvarOcorrencia(ocorrencia, customUser = null) {
  try {
    const u = _resolveUser(customUser);
    const lista = safeRead();
    const numeroAuto = ocorrencia.numero || gerarProximoNumeroOcorrencia();
    const usuarioLogado = u.name || ocorrencia.registradoPor || 'Operador';
    const nowIso = new Date().toISOString();

    const nova = {
      id: ocorrencia.id || Date.now(),
      numero: numeroAuto,
      nome: ocorrencia.nome || ocorrencia.titulo || `Ocorrência - ${ocorrencia.tipo || 'Geral'}`,
      status: ocorrencia.status || 'Em Aberto',
      data: corrigirAnoData(ocorrencia.data || nowIso.slice(0, 10)),
      horaInicio: ocorrencia.horaInicio || new Date().toTimeString().slice(0, 5),
      horaTermino: ocorrencia.horaTermino || '',
      tipo: ocorrencia.tipo || 'Geral',
      classificacao: ocorrencia.classificacao || 'Média',
      local: ocorrencia.local || 'Loja Principal',
      setor: ocorrencia.setor || 'Geral',
      filial: ocorrencia.filial || u.filial || 'Filial 1',
      descricao: ocorrencia.descricao || '',
      relatoFatos: ocorrencia.relatoFatos || '',
      medidasAdotadas: ocorrencia.medidasAdotadas || '',
      pessoasEnvolvidas: ocorrencia.pessoasEnvolvidas || [],
      pessoaEnvolvida: ocorrencia.pessoaEnvolvida || (ocorrencia.pessoasEnvolvidas?.[0] || null),
      produtosEnvolvidos: ocorrencia.produtosEnvolvidos || [],
      valorTotalEnvolvido: Number(ocorrencia.valorTotalEnvolvido) || 0,
      abordagem: ocorrencia.abordagem || null,
      evidencias: ocorrencia.evidencias || [],
      responsaveisRegistro: ocorrencia.responsaveisRegistro || {
        emitidoPor: {
          nome: usuarioLogado,
          cargo: ocorrencia.cargo || 'Prevenção de Perdas',
          matricula: ocorrencia.matricula || '',
          dataHora: nowIso,
        },
        presenciou: { nome: '', cargo: '', matricula: '' },
        atendeu: { nome: '', cargo: '', matricula: '' },
        recebeu: { nome: '', cargo: '', dataHora: '' },
        analisou: { nome: '', parecer: '', dataHora: '' },
        autorizouEncerramento: { nome: '', cargo: '', despacho: '', dataHora: '' },
      },
      historicoCustodia: ocorrencia.historicoCustodia || [
        {
          id: Date.now(),
          dataHora: nowIso,
          usuario: usuarioLogado,
          acao: `${usuarioLogado} registrou a ocorrência ${numeroAuto} no sistema`,
          tipo: 'sistema',
        },
      ],
      userId: u.id,
      userEmail: u.email,
      userLogin: u.username,
      registradoPor: usuarioLogado,
      createdAt: nowIso,
    };

    lista.unshift(nova);
    safeWrite(lista);

    // Persiste no banco de dados MySQL via API
    try {
      api.post('/prevencao', nova).catch((err) => console.warn('[Prevencao API POST error]', err.message));
    } catch {}

    return nova;
  } catch (e) {
    console.error('Erro ao salvar ocorrência:', e);
    throw e;
  }
}

export function atualizarStatusOcorrencia(id, novoStatus, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} alterou o status para "${novoStatus}"`,
        tipo: 'status',
      });

      lista[idx] = {
        ...oc,
        status: novoStatus,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      // Sincroniza com o MySQL
      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, { status: novoStatus, historicoCustodia: historico }).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao atualizar status da ocorrência:', e);
    throw e;
  }
}

export function salvarRelatoFatos(id, relatoFatos, medidasAdotadas = '', usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} registrou o relato factual dos acontecimentos`,
        tipo: 'relato',
      });

      lista[idx] = {
        ...oc,
        relatoFatos: relatoFatos || '',
        medidasAdotadas: medidasAdotadas || '',
        historicoCustodia: historico,
        relatadoEm: nowIso,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar relato dos fatos:', e);
    throw e;
  }
}

export function salvarPessoasEnvolvidas(id, listaPessoas, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      const pessoasFormatadas = Array.isArray(listaPessoas)
        ? ordenarPessoasEnvolvidas(
            listaPessoas.map((p, i) => {
              const vinculo = obterVinculoPessoa(p);
              return {
                id: p.id || Date.now() + i,
                nome: p.nome || '',
                documento: p.documento || '',
                sexo: p.sexo || 'Não informado',
                vinculo,
                tipoEnvolvido: vinculo,
                descricaoFisica: p.descricaoFisica || '',
                vestimenta: p.vestimenta || '',
                caracteristicas: p.caracteristicas || '',
                clienteIdentificado: vinculo === 'Cliente' ? 'Sim' : 'Não',
                funcionario: vinculo === 'Operador de CFTV' || vinculo === 'Fiscal de Prevenção' || vinculo === 'Funcionário' ? 'Sim' : 'Não',
                formaIdentificacao: p.formaIdentificacao || '',
                observacoes: p.observacoes || '',
              };
            })
          )
        : [];

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} atualizou o registro de pessoas envolvidas (${pessoasFormatadas.length} ${pessoasFormatadas.length === 1 ? 'pessoa' : 'pessoas'})`,
        tipo: 'pessoa',
      });

      lista[idx] = {
        ...oc,
        pessoasEnvolvidas: pessoasFormatadas,
        pessoaEnvolvida: pessoasFormatadas[0] || null,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar pessoas envolvidas:', e);
    throw e;
  }
}

export function salvarProdutosEnvolvidos(id, listaProdutos, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      let valorTotal = 0;
      const produtosFormatados = Array.isArray(listaProdutos)
        ? listaProdutos.map((p, i) => {
            const qtd = Number(p.quantidade) || 1;
            const unit = Number(p.valorUnitario) || 0;
            const subtotal = Number(p.total) || qtd * unit;
            valorTotal += subtotal;

            return {
              id: p.id || Date.now() + i,
              produto: p.produto || '',
              codigo: p.codigo || '',
              quantidade: qtd,
              valorUnitario: unit,
              total: subtotal,
              recuperado: p.recuperado ?? 'Sim',
              avaria: p.avaria ?? 'Não',
              setor: p.setor || '',
            };
          })
        : [];

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} atualizou a relação de produtos envolvidos (${produtosFormatados.length} itens - Total R$ ${valorTotal.toFixed(2)})`,
        tipo: 'produto',
      });

      lista[idx] = {
        ...oc,
        produtosEnvolvidos: produtosFormatados,
        valorTotalEnvolvido: valorTotal,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar produtos envolvidos:', e);
    throw e;
  }
}

export function salvarAbordagem(id, dadosAbordagem, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      const abordagemFormatada = {
        houveAbordagem: dadosAbordagem.houveAbordagem || 'Sim',
        data: dadosAbordagem.data || nowIso.slice(0, 10),
        hora: dadosAbordagem.hora || '',
        local: dadosAbordagem.local || '',
        responsaveis: dadosAbordagem.responsaveis || '',
        comportamento: dadosAbordagem.comportamento || 'Pacífico / Cooperativo',
        recuperacaoMercadorias: dadosAbordagem.recuperacaoMercadorias || 'Sim - Total',
        acionamentoPolicial: dadosAbordagem.acionamentoPolicial || 'Não',
        numeroBoletim: dadosAbordagem.numeroBoletimCisc || dadosAbordagem.numeroBoletim || '',
        numeroBoletimCisc: dadosAbordagem.numeroBoletimCisc || dadosAbordagem.numeroBoletim || '',
        conducaoSalaReservada: dadosAbordagem.conducaoSalaReservada || 'Não',
        relatoAbordagem: dadosAbordagem.relatoAbordagem || '',
        boletimArquivo: dadosAbordagem.boletimArquivo || null,
        registradoEm: nowIso,
      };

      // Se houver arquivo do B.O. anexado, vincula também na lista de evidências
      let evidenciasAtualizadas = Array.isArray(oc.evidencias) ? [...oc.evidencias] : [];
      if (dadosAbordagem.boletimArquivo && dadosAbordagem.boletimArquivo.nome) {
        const jaExiste = evidenciasAtualizadas.some((e) => e.arquivoNome === dadosAbordagem.boletimArquivo.nome);
        if (!jaExiste) {
          evidenciasAtualizadas.unshift({
            id: Date.now(),
            numeroSequencial: `#${String(evidenciasAtualizadas.length + 1).padStart(3, '0')}`,
            tipo: 'Boletim de Ocorrência (B.O. CISC)',
            camera: 'Polícia Civil / CISC',
            local: dadosAbordagem.local || oc.local || 'Delegacia / Loja',
            data: dadosAbordagem.data || oc.data,
            horaInicio: dadosAbordagem.hora || '',
            horaFim: '',
            arquivoNome: dadosAbordagem.boletimArquivo.nome,
            tamanhoStr: dadosAbordagem.boletimArquivo.tamanhoStr || 'PDF/Img',
            arquivoUrl: dadosAbordagem.boletimArquivo.arquivoUrl || '',
            adicionadoPor: usuario,
            dataHoraUpload: nowIso,
            descricaoEvidencia: `Cópia do Boletim de Ocorrência nº ${dadosAbordagem.numeroBoletimCisc || dadosAbordagem.numeroBoletim || 'S/N'}`,
          });
        }
      }

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} registrou o relatório de abordagem${dadosAbordagem.numeroBoletimCisc ? ` e B.O. CISC nº ${dadosAbordagem.numeroBoletimCisc}` : ''}`,
        tipo: 'abordagem',
      });

      lista[idx] = {
        ...oc,
        abordagem: abordagemFormatada,
        evidencias: evidenciasAtualizadas,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar abordagem:', e);
    throw e;
  }
}

export function salvarResponsaveisRegistro(id, dadosResponsaveis, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      const emitidoPorNome = dadosResponsaveis.emitidoPor?.nome || usuario;
      const emitidoPorCargo = dadosResponsaveis.emitidoPor?.cargo || 'Prevenção de Perdas';

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} atualizou a matriz de responsabilidades do registro`,
        tipo: 'responsavel',
      });

      lista[idx] = {
        ...oc,
        responsaveisRegistro: {
          emitidoPor: {
            nome: emitidoPorNome,
            cargo: emitidoPorCargo,
            matricula: dadosResponsaveis.emitidoPor?.matricula || '',
            dataHora: dadosResponsaveis.emitidoPor?.dataHora || nowIso,
          },
          presenciou: {
            nome: dadosResponsaveis.presenciou?.nome || '',
            cargo: dadosResponsaveis.presenciou?.cargo || '',
            matricula: dadosResponsaveis.presenciou?.matricula || '',
          },
          atendeu: {
            nome: dadosResponsaveis.atendeu?.nome || '',
            cargo: dadosResponsaveis.atendeu?.cargo || '',
            matricula: dadosResponsaveis.atendeu?.matricula || '',
          },
          recebeu: {
            nome: dadosResponsaveis.recebeu?.nome || '',
            cargo: dadosResponsaveis.recebeu?.cargo || '',
            dataHora: dadosResponsaveis.recebeu?.dataHora || '',
          },
          analisou: {
            nome: dadosResponsaveis.analisou?.nome || '',
            parecer: dadosResponsaveis.analisou?.parecer || '',
            dataHora: dadosResponsaveis.analisou?.dataHora || '',
          },
          autorizouEncerramento: {
            nome: dadosResponsaveis.autorizouEncerramento?.nome || '',
            cargo: dadosResponsaveis.autorizouEncerramento?.cargo || '',
            despacho: dadosResponsaveis.autorizouEncerramento?.despacho || '',
            dataHora: dadosResponsaveis.autorizouEncerramento?.dataHora || '',
          },
          atualizadoEm: nowIso,
        },
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar responsáveis pelo registro:', e);
    throw e;
  }
}

export function salvarEvidencias(id, listaEvidencias, usuario = 'Operador') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      const evidenciasFormatadas = Array.isArray(listaEvidencias)
        ? listaEvidencias.map((ev, i) => ({
            id: ev.id || Date.now() + i,
            numeroSequencial: ev.numeroSequencial || `#${String(i + 1).padStart(3, '0')}`,
            tipo: ev.tipo || 'Vídeo',
            camera: ev.camera || '',
            local: ev.local || '',
            data: ev.data || nowIso.slice(0, 10),
            horaInicio: ev.horaInicio || '',
            horaFim: ev.horaFim || '',
            arquivoNome: ev.arquivoNome || '',
            arquivoUrl: ev.arquivoUrl || '',
            adicionadoPor: ev.adicionadoPor || usuario,
            dataHoraUpload: ev.dataHoraUpload || nowIso,
            observacao: ev.observacao || '',
          }))
        : [];

      historico.unshift({
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao: `${usuario} atualizou o acervo de evidências (${evidenciasFormatadas.length} itens)`,
        tipo: 'evidencia',
      });

      lista[idx] = {
        ...oc,
        evidencias: evidenciasFormatadas,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao salvar evidências:', e);
    throw e;
  }
}

export function adicionarEventoCustodia(id, acao, usuario = 'Operador', tipo = 'custodia') {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx !== -1) {
      const oc = lista[idx];
      const nowIso = new Date().toISOString();
      const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

      const novoEvento = {
        id: Date.now(),
        dataHora: nowIso,
        usuario,
        acao,
        tipo,
      };

      historico.unshift(novoEvento);

      lista[idx] = {
        ...oc,
        historicoCustodia: historico,
        updatedAt: nowIso,
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${oc.id || oc.numero}`, { historicoCustodia: historico }).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao adicionar evento de custódia:', e);
    throw e;
  }
}

export function registrarVisualizacaoCustodia(id, usuario = 'Operador') {
  return adicionarEventoCustodia(id, `${usuario} visualizou a ocorrência e cadeia de custódia`, usuario, 'visualizacao');
}

export function atualizarOcorrencia(ocorrencia) {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(ocorrencia.id) || o.numero === ocorrencia.numero);
    if (idx !== -1) {
      lista[idx] = {
        ...lista[idx],
        ...ocorrencia,
        updatedAt: new Date().toISOString(),
      };
      safeWrite(lista);

      try {
        api.put(`/prevencao/${lista[idx].id || lista[idx].numero}`, lista[idx]).catch(() => {});
      } catch {}

      return lista[idx];
    }
    return null;
  } catch (e) {
    console.error('Erro ao atualizar ocorrência:', e);
    throw e;
  }
}

export async function encerrarOcorrenciaComBoletim({
  id,
  numeroBoletimCisc = '',
  orgaoPolicial = 'CISC / Polícia Civil',
  boletimArquivo = null,
  responsavelEncerramento = 'Gerente',
  parecerEncerramento = '',
}) {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((o) => String(o.id) === String(id) || o.numero === id);
    if (idx === -1) return null;

    const oc = lista[idx];
    const nowIso = new Date().toISOString();
    const historico = Array.isArray(oc.historicoCustodia) ? [...oc.historicoCustodia] : [];

    const boNum = (numeroBoletimCisc || '').trim();
    const temBoletim = Boolean(boNum);
    const abordagemAtual = oc.abordagem || {};
    const abordagemAtualizada = {
      ...abordagemAtual,
      acionamentoPolicial: temBoletim ? `Sim - ${orgaoPolicial}` : (abordagemAtual.acionamentoPolicial || 'Não'),
      numeroBoletim: boNum || abordagemAtual.numeroBoletim || '',
      numeroBoletimCisc: boNum || abordagemAtual.numeroBoletimCisc || '',
      boletimArquivo: boletimArquivo || abordagemAtual.boletimArquivo || null,
      registradoEm: abordagemAtual.registradoEm || nowIso,
    };

    let evidenciasAtualizadas = Array.isArray(oc.evidencias) ? [...oc.evidencias] : [];
    if (boletimArquivo && boletimArquivo.nome) {
      const jaExiste = evidenciasAtualizadas.some((e) => e.arquivoNome === boletimArquivo.nome);
      if (!jaExiste) {
        evidenciasAtualizadas.unshift({
          id: Date.now(),
          numeroSequencial: `#${String(evidenciasAtualizadas.length + 1).padStart(3, '0')}`,
          tipo: 'Boletim de Ocorrência (B.O. CISC)',
          camera: orgaoPolicial,
          local: oc.local || 'CISC / Delegacia',
          data: nowIso.slice(0, 10),
          horaInicio: '',
          horaFim: '',
          arquivoNome: boletimArquivo.nome,
          tamanhoStr: boletimArquivo.tamanhoStr || 'PDF/Img',
          arquivoUrl: boletimArquivo.arquivoUrl || '',
          adicionadoPor: responsavelEncerramento,
          dataHoraUpload: nowIso,
          descricaoEvidencia: boNum
            ? `Cópia do Boletim de Ocorrência CISC nº ${boNum}`
            : 'Cópia do Boletim de Ocorrência CISC',
        });
      }
    }

    const resp = oc.responsaveisRegistro || {};
    const responsaveisAtualizados = {
      ...resp,
      autorizouEncerramento: {
        nome: responsavelEncerramento,
        cargo: 'Gerência Operacional / Auditoria',
        despacho: parecerEncerramento,
        dataHora: nowIso,
      },
    };

    historico.unshift({
      id: Date.now(),
      dataHora: nowIso,
      usuario: responsavelEncerramento,
      acao: temBoletim
        ? `${responsavelEncerramento} encerrou a ocorrência formalmente com B.O. CISC nº ${boNum}`
        : `${responsavelEncerramento} encerrou a ocorrência formalmente`,
      tipo: 'encerramento',
    });

    const atualizada = {
      ...oc,
      status: 'Finalizada',
      abordagem: abordagemAtualizada,
      evidencias: evidenciasAtualizadas,
      responsaveisRegistro: responsaveisAtualizados,
      parecerFinal: parecerEncerramento || oc.parecerFinal || '',
      historicoCustodia: historico,
      updatedAt: nowIso,
    };

    lista[idx] = atualizada;
    safeWrite(lista);

    try {
      await api.put(`/prevencao/${oc.id || oc.numero}`, atualizada);
    } catch (err) {
      console.warn('[Prevencao API PUT error]', err.message);
    }

    return atualizada;
  } catch (e) {
    console.error('Erro ao encerrar ocorrência com boletim:', e);
    throw e;
  }
}

export async function excluirOcorrencia(id) {
  try {
    const lista = safeRead();
    const filtrada = lista.filter((o) => String(o.id) !== String(id) && o.numero !== id);
    safeWrite(filtrada);

    // Emite evento em tempo real para sincronização entre abas e usuários
    try {
      localStorage.setItem('ocorrencia_excluida_evento', JSON.stringify({ id, timestamp: Date.now() }));
      window.dispatchEvent(new CustomEvent('ocorrencia_excluida_evento', { detail: { id } }));
    } catch {}

    try {
      await api.delete(`/prevencao/${id}`);
    } catch (err) {
      console.warn('[Prevencao API DELETE error]', err.message);
    }

    return true;
  } catch (e) {
    console.error('Erro ao excluir ocorrência:', e);
    return false;
  }
}
