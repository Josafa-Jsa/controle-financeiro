// src/services/offlineSyncService.js
// Motor global Offline-First + Sincronização Automática por Usuário e Filial (Web & APK Capacitor)
import { toast } from 'react-toastify';

const QUEUE_KEY = 'jsa_offline_sync_queue_v1';
const GET_CACHE_KEY = 'jsa_offline_get_cache_v1';
const OFFLINE_LOG_KEY = 'jsa_offline_audit_log_v1';
const IDB_NAME = 'jsa_offline_sync_db';
const IDB_STORE_QUEUE = 'sync_queue';
const MAX_CACHE_ENTRIES = 80;
const MAX_OFFLINE_LOG_ENTRIES = 300;

// Rotas que NÃO devem entrar na fila offline (polling, auth live, logs automáticos, WhatsApp, status volátil)
const IGNORED_QUEUE_PATTERNS = [
  '/auth/',
  '/logs',
  '/audit',
  '/presenca',
  '/whatsapp',
  '/system-status',
  '/health',
  '/ping',
  '/notificac',
  '/chat/',
  '/ia/',
  '/ai/',
  '/controle-notas/xml-to-danfe',
];

let apiInstanceRef = null;
let syncEmAndamento = false;
let motorIniciado = false;
let heartbeatTimer = null;
const listeners = new Set();

let estadoAtual = {
  online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  servidorAcessivel: true,
  sincronizando: false,
  pendentes: 0,
  ultimaSincronizacao: null,
};

function emitirEstado() {
  const snapshot = { ...estadoAtual };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {}
  });
  try {
    window.dispatchEvent(new CustomEvent('jsa_offline_status_changed', { detail: snapshot }));
  } catch {}
}

export function registrarApiNoMotorOffline(apiInstance) {
  apiInstanceRef = apiInstance;
}

export function assinarStatusOffline(callback) {
  listeners.add(callback);
  callback({ ...estadoAtual });
  return () => listeners.delete(callback);
}

export function obterStatusOffline() {
  return { ...estadoAtual };
}

export function marcarServidorOnline() {
  const mudou = !estadoAtual.online || !estadoAtual.servidorAcessivel;
  estadoAtual.online = true;
  estadoAtual.servidorAcessivel = true;
  if (mudou) {
    emitirEstado();
  }
  // Se houver conectividade e qualquer pendência na fila, dispara sincronização imediata
  if (!syncEmAndamento && estadoAtual.pendentes > 0) {
    sincronizarFilaOffline({ silencioso: true });
  }
}

export function marcarServidorOffline() {
  const mudou = estadoAtual.servidorAcessivel !== false;
  estadoAtual.servidorAcessivel = false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    estadoAtual.online = false;
  }
  if (mudou) {
    emitirEstado();
  }
}

export function deveIgnorarFilaOffline(url = '') {
  const u = String(url || '').toLowerCase();
  return IGNORED_QUEUE_PATTERNS.some((p) => u.includes(p));
}

export function ehErroDeRedeOuServidorOffline(error) {
  if (!error) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  // Sem resposta HTTP = sem rede, DNS, timeout ou servidor desligado/fora do alcance
  if (!error.response) return true;
  if (
    error.code === 'ERR_NETWORK' ||
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT' ||
    error.code === 'ERR_INTERNET_DISCONNECTED'
  ) {
    return true;
  }
  // 502 / 503 / 504 (gateway / servidor reiniciando)
  const st = error.response?.status;
  if (st === 502 || st === 503 || st === 504) return true;
  return false;
}

// ---------- IndexedDB opcional para payloads grandes (XML/imagens) + localStorage espelho ----------
function abrirIdb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_QUEUE)) {
          db.createObjectStore(IDB_STORE_QUEUE, { keyPath: 'queueId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function salvarItemIdb(item) {
  const db = await abrirIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_QUEUE, 'readwrite');
      tx.objectStore(IDB_STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function removerItemIdb(queueId) {
  const db = await abrirIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_QUEUE, 'readwrite');
      tx.objectStore(IDB_STORE_QUEUE).delete(queueId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function listarItensIdb() {
  const db = await abrirIdb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_QUEUE, 'readonly');
      const req = tx.objectStore(IDB_STORE_QUEUE).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function lerFilaLocalStorage() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function salvarFilaLocalStorage(lista) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(lista || []));
    return true;
  } catch {
    return false;
  }
}

export async function listarFilaOffline() {
  const lsItems = lerFilaLocalStorage();
  const idbItems = await listarItensIdb();
  const mapa = new Map();
  [...lsItems, ...idbItems].forEach((it) => {
    if (it && it.queueId) mapa.set(it.queueId, it);
  });
  return Array.from(mapa.values()).sort((a, b) => (a.createdAtTs || 0) - (b.createdAtTs || 0));
}

function identificarModuloPorUrl(url = '') {
  const u = String(url || '').toLowerCase();
  if (u.includes('controle-notas')) return 'Controle de Notas';
  if (u.includes('notas')) return 'Notas Fiscais';
  if (u.includes('contas')) return 'Gestão de Contas';
  if (u.includes('uniforme')) return 'Controle de Uniformes';
  if (u.includes('combustivel') || u.includes('tanque') || u.includes('abastec') || u.includes('requisic')) return 'Combustível & Herbicidas';
  if (u.includes('estoque') || u.includes('produto')) return 'Controle de Estoque';
  if (u.includes('venda')) return 'Venda (PDV)';
  if (u.includes('chamado')) return 'Atendimento & Chamados';
  if (u.includes('/os')) return 'Ordens de Serviço';
  if (u.includes('contrato')) return 'Gestão de Contratos';
  if (u.includes('prevencao')) return 'Prevenção de Perdas';
  if (u.includes('salao') || u.includes('agend')) return 'Agendamento / Salão';
  if (u.includes('rh') || u.includes('colaborador') || u.includes('candidato')) return 'Recursos Humanos';
  if (u.includes('fornecedor')) return 'Fornecedores';
  return 'Sistema Geral';
}

function resumirPayloadOffline(data) {
  if (!data || typeof data !== 'object') return '-';
  const partes = [];
  if (data.numero) partes.push(`Nº ${data.numero}`);
  if (data.fornecedor) partes.push(`Forn: ${data.fornecedor}`);
  if (data.descricao || data.nome || data.titulo || data.clienteOuServico) {
    partes.push(String(data.descricao || data.nome || data.titulo || data.clienteOuServico).slice(0, 45));
  }
  if (data.placa) partes.push(`Placa: ${data.placa}`);
  if (data.valor !== undefined && data.valor !== null && data.valor !== '') {
    const v = Number(data.valor);
    if (Number.isFinite(v)) partes.push(`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  }
  if (data.litros) partes.push(`${data.litros} L`);
  if (data.quantidade) partes.push(`Qtd: ${data.quantidade}`);
  if (data.motivoExclusao || data.motivo) partes.push(`Motivo: ${String(data.motivoExclusao || data.motivo).slice(0, 35)}`);
  return partes.length > 0 ? partes.join(' • ') : 'Registro salvo offline';
}

export function listarHistoricoOffline() {
  try {
    const raw = localStorage.getItem(OFFLINE_LOG_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function registrarNoHistoricoOffline(entry) {
  try {
    const atual = listarHistoricoOffline().filter((x) => x.queueId !== entry.queueId);
    atual.unshift(entry);
    localStorage.setItem(OFFLINE_LOG_KEY, JSON.stringify(atual.slice(0, MAX_OFFLINE_LOG_ENTRIES)));
  } catch {}
}

function removerDoHistoricoOffline(queueId) {
  try {
    const atual = listarHistoricoOffline().filter((x) => x.queueId !== queueId);
    localStorage.setItem(OFFLINE_LOG_KEY, JSON.stringify(atual));
  } catch {}
}

function ehItemFantasmaOuIgnorado(it) {
  if (!it) return true;
  if (deveIgnorarFilaOffline(it.url)) return true;
  // Remove registros fantasma antigos de rotas de sistema sem dados de módulo de negócio
  if (it.modulo === 'Sistema Geral' && (!it.resumo || it.resumo === 'Registro salvo offline' || it.resumo === '-')) {
    return true;
  }
  return false;
}

export async function limparItensIgnoradosDaFila() {
  try {
    const fila = await listarFilaOffline();
    const idsValidos = new Set();
    for (const it of fila) {
      if (ehItemFantasmaOuIgnorado(it)) {
        await removerItemIdb(it.queueId);
        removerDoHistoricoOffline(it.queueId);
      } else {
        idsValidos.add(it.queueId);
      }
    }
    const lsLimpo = lerFilaLocalStorage().filter((it) => !ehItemFantasmaOuIgnorado(it));
    salvarFilaLocalStorage(lsLimpo);
    // Mantém no histórico de pendências apenas o que realmente existe na fila ativa
    const histLimpo = listarHistoricoOffline().filter(
      (it) => !ehItemFantasmaOuIgnorado(it) && it.statusSync !== 'Sincronizado' && idsValidos.has(it.queueId)
    );
    localStorage.setItem(OFFLINE_LOG_KEY, JSON.stringify(histLimpo));
  } catch {}
}

/**
 * Atualiza imediatamente o cache GET local (Write-Through) para que relatórios e listagens
 * abertas ainda em modo offline já exibam todos os registros inseridos/editados/excluídos offline.
 */
function aplicarMutacaoNoCacheGetOffline(item) {
  try {
    const raw = localStorage.getItem(GET_CACHE_KEY);
    if (!raw) return;
    const mapa = JSON.parse(raw);
    const baseUrl = String(item.url || '').split('?')[0].replace(/\/[^/]+$/, (seg) =>
      item.method === 'post' ? seg : ''
    );
    const targetPrefix = item.method === 'post' ? String(item.url || '').split('?')[0] : baseUrl;
    const itemId =
      item.data?.id ||
      (item.method !== 'post' ? String(item.url || '').split('?')[0].split('/').pop() : null);

    let alterou = false;
    Object.keys(mapa).forEach((chave) => {
      const partes = chave.split('|');
      const cachedUrl = partes[2] || '';
      if (!cachedUrl || (!cachedUrl.startsWith(targetPrefix) && targetPrefix !== cachedUrl)) return;
      const entry = mapa[chave];
      if (!entry || !Array.isArray(entry.data)) return;

      if (item.method === 'post' && item.data && typeof item.data === 'object') {
        const novoReg = { ...item.data, id: item.data.id || `offline_${item.createdAtTs}`, _offlinePending: true };
        if (!entry.data.some((r) => String(r?.id) === String(novoReg.id))) {
          entry.data = [novoReg, ...entry.data];
          entry.ts = Date.now();
          alterou = true;
        }
      } else if ((item.method === 'put' || item.method === 'patch') && itemId && item.data) {
        const idx = entry.data.findIndex((r) => String(r?.id) === String(itemId));
        if (idx >= 0) {
          entry.data[idx] = { ...entry.data[idx], ...item.data, _offlinePending: true };
          entry.ts = Date.now();
          alterou = true;
        }
      } else if (item.method === 'delete' && itemId) {
        const before = entry.data.length;
        entry.data = entry.data.filter((r) => String(r?.id) !== String(itemId));
        if (entry.data.length !== before) {
          entry.ts = Date.now();
          alterou = true;
        }
      }
    });

    if (alterou) {
      localStorage.setItem(GET_CACHE_KEY, JSON.stringify(mapa));
    }
  } catch {}
}

/**
 * Enfileira uma operação de escrita (POST/PUT/PATCH/DELETE) realizada offline,
 * preservando exatamente o usuário e a filial que executaram a ação.
 */
export async function enfileirarOperacaoOffline(config) {
  if (!config || !config.url) return null;
  const method = String(config.method || 'post').toLowerCase();
  if (!['post', 'put', 'patch', 'delete'].includes(method)) return null;
  if (deveIgnorarFilaOffline(config.url)) return null;

  let payloadData = config.data;
  if (typeof payloadData === 'string') {
    try {
      payloadData = JSON.parse(payloadData);
    } catch {}
  }

  const headersOrig = config.headers || {};
  const headersPreservados = {};
  ['Authorization', 'x-user-email', 'x-user-uid', 'x-user-id', 'x-user-role', 'x-user-filial', 'Content-Type'].forEach(
    (h) => {
      const val = headersOrig[h] ?? headersOrig[h.toLowerCase()];
      if (val !== undefined && val !== null && val !== '') {
        headersPreservados[h] = val;
      }
    }
  );

  let nomeUsuario = localStorage.getItem('usuario_nome') || '';
  try {
    const rawU = localStorage.getItem('auth_user') || localStorage.getItem('user') || localStorage.getItem('currentUser');
    if (rawU) {
      const uObj = JSON.parse(rawU);
      nomeUsuario = uObj?.name || uObj?.nome || uObj?.username || nomeUsuario;
    }
  } catch {}

  const acaoLabel =
    method === 'post' ? 'Inserção' : method === 'delete' ? 'Exclusão' : 'Atualização';

  const item = {
    queueId: `q_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    method,
    url: config.url,
    params: config.params || undefined,
    data: payloadData,
    headers: headersPreservados,
    userId: headersPreservados['x-user-id'] || '',
    userEmail: headersPreservados['x-user-email'] || '',
    userName: nomeUsuario || headersPreservados['x-user-email'] || 'Operador',
    userFilial: headersPreservados['x-user-filial'] || localStorage.getItem('usuario_filial') || 'Filial 1',
    modulo: identificarModuloPorUrl(config.url),
    acao: acaoLabel,
    resumo: resumirPayloadOffline(payloadData),
    createdAtTs: Date.now(),
    createdAt: new Date().toISOString(),
    retries: 0,
  };

  // Salva em IndexedDB (suporta XML/anexos grandes) e também tenta espelhar no localStorage
  await salvarItemIdb(item);
  const lsAtual = lerFilaLocalStorage();
  lsAtual.push(item);
  salvarFilaLocalStorage(lsAtual);

  // Registra no histórico de auditoria offline (para emissão de relatórios mesmo offline ou após sincronizar)
  registrarNoHistoricoOffline({
    queueId: item.queueId,
    modulo: item.modulo,
    acao: item.acao,
    method: item.method.toUpperCase(),
    url: item.url,
    userName: item.userName,
    userEmail: item.userEmail,
    userFilial: item.userFilial,
    resumo: item.resumo,
    createdAt: item.createdAt,
    statusSync: 'Pendente Offline',
    sincronizadoEm: null,
  });

  // Atualiza cache GET local imediatamente (Write-Through) para que relatórios offline já vejam o novo registro
  aplicarMutacaoNoCacheGetOffline(item);

  const fila = await listarFilaOffline();
  estadoAtual.servidorAcessivel = false;
  estadoAtual.pendentes = fila.length;
  emitirEstado();

  return item;
}

// ---------- Cache Offline de Leituras (GET) por Usuário e Filial ----------
function montarChaveCacheGet(config) {
  const url = String(config?.url || '');
  const paramsStr = config?.params ? JSON.stringify(config.params) : '';
  const headers = config?.headers || {};
  const email = String(headers['x-user-email'] || localStorage.getItem('usuario_email') || '').toLowerCase();
  const filial = String(headers['x-user-filial'] || localStorage.getItem('usuario_filial') || '').toLowerCase();
  return `${email}|${filial}|${url}|${paramsStr}`;
}

export function salvarCacheGetOffline(config, responseData) {
  try {
    if (!config || String(config.method || 'get').toLowerCase() !== 'get') return;
    if (deveIgnorarFilaOffline(config.url)) return;
    const chave = montarChaveCacheGet(config);
    const raw = localStorage.getItem(GET_CACHE_KEY);
    const mapa = raw ? JSON.parse(raw) : {};
    mapa[chave] = { data: responseData, ts: Date.now() };

    const keys = Object.keys(mapa);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => (mapa[a]?.ts || 0) - (mapa[b]?.ts || 0))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete mapa[k]);
    }
    localStorage.setItem(GET_CACHE_KEY, JSON.stringify(mapa));
  } catch {
    // Se ultrapassar cota do localStorage com payload muito grande, ignora silenciosamente
  }
}

export function obterCacheGetOffline(config) {
  try {
    const chave = montarChaveCacheGet(config);
    const raw = localStorage.getItem(GET_CACHE_KEY);
    if (!raw) return undefined;
    const mapa = JSON.parse(raw);
    return mapa[chave]?.data;
  } catch {
    return undefined;
  }
}

// ---------- Verificação de Conectividade Real com o Servidor ----------
export async function verificarConectividadeServidor() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    estadoAtual.online = false;
    estadoAtual.servidorAcessivel = false;
    emitirEstado();
    return false;
  }
  if (!apiInstanceRef) return false;
  try {
    await apiInstanceRef.get('/system-status', { timeout: 5000, _isHealthCheck: true });
    estadoAtual.online = true;
    estadoAtual.servidorAcessivel = true;
    emitirEstado();
    return true;
  } catch (err) {
    // Qualquer resposta HTTP (ex: 401/404) significa que o servidor está acessível!
    if (err?.response) {
      estadoAtual.online = true;
      estadoAtual.servidorAcessivel = true;
      emitirEstado();
      return true;
    }
    estadoAtual.servidorAcessivel = false;
    emitirEstado();
    return false;
  }
}

/**
 * Reenvia em ordem cronológica (FIFO) todas as inserções/alterações/exclusões
 * realizadas offline, mantendo exatamente o usuário e a filial de cada operação.
 */
export async function sincronizarFilaOffline({ silencioso = false } = {}) {
  if (syncEmAndamento || !apiInstanceRef) return { synced: 0, remaining: estadoAtual.pendentes };

  const fila = await listarFilaOffline();
  estadoAtual.pendentes = fila.length;
  if (fila.length === 0) {
    emitirEstado();
    return { synced: 0, remaining: 0 };
  }

  const conectado = await verificarConectividadeServidor();
  if (!conectado) {
    if (!silencioso) {
      toast.info('📴 Ainda sem conexão com o servidor. Os dados continuam salvos com segurança no aparelho.');
    }
    return { synced: 0, remaining: fila.length };
  }

  syncEmAndamento = true;
  estadoAtual.sincronizando = true;
  emitirEstado();

  let synced = 0;

  try {
    for (const item of fila) {
      try {
        await apiInstanceRef.request({
          method: item.method,
          url: item.url,
          params: item.params,
          data: item.data,
          headers: {
            ...item.headers,
            'x-offline-sync': 'true',
          },
          timeout: 20000,
          _isOfflineReplay: true,
        });

        // Sucesso: remove definitivamente da fila (IndexedDB + localStorage + pendências)
        await removerItemIdb(item.queueId);
        const lsRestante = lerFilaLocalStorage().filter((x) => x.queueId !== item.queueId);
        salvarFilaLocalStorage(lsRestante);
        removerDoHistoricoOffline(item.queueId);
        synced++;
      } catch (err) {
        if (ehErroDeRedeOuServidorOffline(err)) {
          // Conexão caiu no meio da sincronização: interrompe e mantém o restante na fila
          estadoAtual.servidorAcessivel = false;
          break;
        }
        // Erro definitivo HTTP com servidor acessível (4xx ou 500): descarta da fila para nunca travar pendência online
        const status = err?.response?.status;
        if (status && status !== 408 && status !== 429 && status !== 502 && status !== 503 && status !== 504) {
          console.warn(`[OfflineSync] Descartando item com erro HTTP ${status}:`, item.method, item.url);
          await removerItemIdb(item.queueId);
          const lsRestante = lerFilaLocalStorage().filter((x) => x.queueId !== item.queueId);
          salvarFilaLocalStorage(lsRestante);
          removerDoHistoricoOffline(item.queueId);
        }
      }
    }
  } finally {
    const restante = await listarFilaOffline();
    syncEmAndamento = false;
    estadoAtual.sincronizando = false;
    estadoAtual.pendentes = restante.length;
    if (synced > 0) {
      estadoAtual.ultimaSincronizacao = new Date().toISOString();
    }
    emitirEstado();

    if (synced > 0) {
      try {
        window.dispatchEvent(
          new CustomEvent('jsa_offline_sync_completed', {
            detail: { synced, remaining: restante.length },
          })
        );
      } catch {}
      if (!silencioso) {
        toast.success(`☁️ Sincronização concluída! ${synced} registro(s) enviados ao servidor.`);
      }
    }
  }

  return { synced, remaining: estadoAtual.pendentes };
}

/**
 * Inicia os observadores automáticos de rede, retorno do app ao primeiro plano e polling de reconexão.
 */
export function iniciarMotorSincronizacaoOffline() {
  if (motorIniciado || typeof window === 'undefined') return;
  const isCapacitor =
    Boolean(window.Capacitor?.isNativePlatform?.()) ||
    window.location.protocol === 'capacitor:';
  if (!isCapacitor) return;
  motorIniciado = true;

  limparItensIgnoradosDaFila().then(async () => {
    const fila = await listarFilaOffline();
    estadoAtual.pendentes = fila.length;
    emitirEstado();
    const ok = await verificarConectividadeServidor();
    if (ok && fila.length > 0) {
      sincronizarFilaOffline({ silencioso: true });
    }
  });

  window.addEventListener('online', () => {
    estadoAtual.online = true;
    emitirEstado();
    setTimeout(async () => {
      const ok = await verificarConectividadeServidor();
      if (ok) {
        sincronizarFilaOffline({ silencioso: false });
      }
    }, 800);
  });

  window.addEventListener('offline', () => {
    estadoAtual.online = false;
    estadoAtual.servidorAcessivel = false;
    emitirEstado();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      verificarConectividadeServidor().then(async (ok) => {
        if (ok) {
          const fila = await listarFilaOffline();
          if (fila.length > 0) {
            sincronizarFilaOffline({ silencioso: false });
          }
        }
      });
    }
  });

  // Heartbeat a cada 15s: verifica conectividade real com o servidor (Online/Offline) e sobe qualquer pendência
  heartbeatTimer = setInterval(async () => {
    if (syncEmAndamento) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      marcarServidorOffline();
      return;
    }
    const ok = await verificarConectividadeServidor();
    if (ok) {
      const fila = await listarFilaOffline();
      if (fila.length > 0) {
        sincronizarFilaOffline({ silencioso: true });
      }
    }
  }, 15000);
}

export function pararMotorSincronizacaoOffline() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  motorIniciado = false;
}
