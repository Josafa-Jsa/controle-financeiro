import axios from 'axios';
import {
  registrarApiNoMotorOffline,
  salvarCacheGetOffline,
  obterCacheGetOffline,
  enfileirarOperacaoOffline,
  ehErroDeRedeOuServidorOffline,
  deveIgnorarFilaOffline,
  iniciarMotorSincronizacaoOffline,
  marcarServidorOnline,
  marcarServidorOffline,
} from '../services/offlineSyncService';

const APK_CANDIDATE_HOSTS = [
  '192.168.40.67:4000',
  '26.118.72.235:4000',
  '179.125.40.202:4000',
];

// Define a URL base do backend (Porta 4000 no servidor/LAN/VPN, porta 3000 externo ou /api via proxy)
export const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined') {
    const isCapacitor = Boolean(window.Capacitor?.isNativePlatform?.()) || window.location.protocol === 'capacitor:';
    const currentHost = window.location.hostname;
    const currentProto = window.location.protocol || 'http:';

    // Se estiver acessando pelo IP externo (179.125.40.202) no navegador, usa a rota relativa do proxy (/api)
    if (currentHost === '179.125.40.202') {
      return '/api';
    }

    if (isCapacitor || (currentProto === 'https:' && currentHost === 'localhost')) {
      let defaultHost = '192.168.40.67:4000';
      if (currentHost && currentHost.startsWith('192.168.')) {
        defaultHost = `${currentHost}:4000`;
      } else if (currentHost && currentHost === '26.118.72.235') {
        defaultHost = '26.118.72.235:4000';
      }
      const serverHost = localStorage.getItem('api_server_host') || defaultHost;
      return serverHost.startsWith('http') ? `${serverHost}/api` : `http://${serverHost}/api`;
    }
  }
  return '/api';
};

/**
 * No APK nativo (Capacitor), testa automaticamente os endereços conhecidos do servidor
 * (Wi-Fi LAN 192.168.40.67:4000 e VPN 26.118.72.235:4000) e seleciona o que responder primeiro.
 */
export async function descobrirServidorAtivoApk() {
  if (typeof window === 'undefined') return null;
  const isCapacitor = Boolean(window.Capacitor?.isNativePlatform?.()) || window.location.protocol === 'capacitor:';
  if (!isCapacitor) return null;

  const salvo = localStorage.getItem('api_server_host');
  const candidatos = Array.from(new Set([salvo, ...APK_CANDIDATE_HOSTS].filter(Boolean)));

  for (const host of candidatos) {
    const base = host.startsWith('http') ? `${host}/api` : `http://${host}/api`;
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3500);
      const resp = await fetch(`${base}/system-status`, { method: 'GET', signal: controller.signal });
      clearTimeout(t);
      if (resp) {
        localStorage.setItem('api_server_host', host);
        api.defaults.baseURL = base;
        marcarServidorOnline();
        try {
          window.dispatchEvent(new CustomEvent('jsa_servidor_conectado', { detail: { host, base } }));
        } catch {}
        return base;
      }
    } catch {}
  }
  marcarServidorOffline();
  return null;
}

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de requisições
api.interceptors.request.use(
  (config) => {
    let user = null;
    try {
      const raw =
        localStorage.getItem('auth_user') ||
        localStorage.getItem('usuario_logado') ||
        localStorage.getItem('user') ||
        localStorage.getItem('currentUser');
      if (raw) user = JSON.parse(raw);
    } catch (e) {}

    const token = user?.token || localStorage.getItem('token') || localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const email =
      user?.email ||
      user?.user_metadata?.email ||
      localStorage.getItem('usuario_email') ||
      '';
    const emailNorm = String(email).trim().toLowerCase();
    if (emailNorm && config.headers['x-user-email'] === undefined) {
      config.headers['x-user-email'] = emailNorm;
    }

    const uid =
      user?.id ||
      user?.uid ||
      localStorage.getItem('usuario_id') ||
      '';
    if (uid) {
      if (config.headers['x-user-uid'] === undefined) {
        config.headers['x-user-uid'] = String(uid).trim();
      }
      if (config.headers['x-user-id'] === undefined) {
        config.headers['x-user-id'] = String(uid).trim();
      }
    }

    const rawRole = String(user?.role || localStorage.getItem('usuario_role') || '').trim().toUpperCase();
    const perms = Array.isArray(user?.permissions) ? user.permissions : [];
    const usernameNorm = String(user?.username || '').trim().toLowerCase();
    const nameNorm = String(user?.name || user?.nome || '').trim();
    const isAdmUser =
      rawRole === 'ADMIN' ||
      emailNorm === 'jsa@jsa.com' ||
      emailNorm === 'josafa.santos.jss@gmail.com' ||
      usernameNorm === 'jsa.admin' ||
      nameNorm === 'JSA Admin' ||
      perms.includes('*') ||
      perms.includes('admin');

    const finalRole = isAdmUser ? 'ADMIN' : (rawRole || 'USER');
    config.headers['x-user-role'] = finalRole;

    const filial = user?.filial || user?.fazenda || localStorage.getItem('usuario_filial') || '';
    if (filial) {
      config.headers['x-user-filial'] = String(filial).trim();
    }
    return config;
  },
  (error) => Promise.reject(error)
);

function isCapacitorApkEnv() {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.Capacitor?.isNativePlatform?.()) ||
    window.location.protocol === 'capacitor:'
  );
}

// Registra a instância do Axios no motor Offline-First e inicia monitoramento automático SOMENTE no APK
registrarApiNoMotorOffline(api);
if (isCapacitorApkEnv()) {
  descobrirServidorAtivoApk().finally(() => {
    iniciarMotorSincronizacaoOffline();
  });
}

// Interceptor de respostas (Cache Offline de GET + Fila Automática FIFO de Escritas Offline — exclusivo APK)
api.interceptors.response.use(
  (response) => {
    if (isCapacitorApkEnv()) {
      try {
        if (!response?.fromOfflineCache && !response?.fromOfflineQueue) {
          marcarServidorOnline();
        }
        const method = String(response?.config?.method || 'get').toLowerCase();
        if (method === 'get' && response?.data !== undefined) {
          salvarCacheGetOffline(response.config, response.data);
        }
      } catch {}
    }
    return response;
  },
  async (error) => {
    const config = error?.config || {};

    if (error.response && error.response.status === 401) {
      console.warn('[API Client] Acesso não autorizado.');
      return Promise.reject(error);
    }

    // Modo Offline/Fila FIFO ativo SOMENTE no APK (desativado na versão Web)
    if (isCapacitorApkEnv() && !config._isOfflineReplay && !config._isHealthCheck && ehErroDeRedeOuServidorOffline(error)) {
      marcarServidorOffline();
      const method = String(config.method || 'get').toLowerCase();

      // 1. Leitura (GET): retorna cache offline salvo para este usuário e filial
      if (method === 'get' && !deveIgnorarFilaOffline(config.url)) {
        const cached = obterCacheGetOffline(config);
        if (cached !== undefined) {
          return Promise.resolve({
            data: cached,
            status: 200,
            statusText: 'OK (Offline Cache)',
            headers: {},
            config,
            fromOfflineCache: true,
          });
        }
      }

      // 2. Escrita (POST / PUT / PATCH / DELETE): enfileira com usuário + filial para subir ao reconectar
      if (['post', 'put', 'patch', 'delete'].includes(method) && !deveIgnorarFilaOffline(config.url)) {
        const enfileirado = await enfileirarOperacaoOffline(config);
        if (enfileirado) {
          let dadosObj = {};
          try {
            dadosObj = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {});
          } catch {}
          return Promise.resolve({
            data: {
              ...(typeof dadosObj === 'object' && dadosObj !== null ? dadosObj : {}),
              ok: true,
              offlineQueued: true,
              queueId: enfileirado.queueId,
            },
            status: 202,
            statusText: 'Accepted (Offline Sync Queue)',
            headers: {},
            config,
            fromOfflineQueue: true,
          });
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
