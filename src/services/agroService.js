// src/services/agroService.js
import { api } from '../api/client';
import { getUser, isAdmin } from '../auth/auth';
import { isTodasFiliais } from '../utils/filialUtils';

const STORAGE_KEY = 'jsa_agro_registros_v1';
const PERMS_STORAGE_KEY = 'jsa_agro_permissoes_v1';

function getAuthHeaders() {
  const u = getUser() || {};
  const isAdm = isAdmin(u) || String(u.role || '').toUpperCase() === 'ADMIN';
  return {
    'x-user-role': isAdm ? 'ADMIN' : String(u.role || 'USER').toUpperCase(),
    'x-user-email': String(u.email || ''),
    'x-user-name': String(u.name || u.nome || u.username || ''),
    'x-user-filial': isTodasFiliais(u)
      ? 'Todas as Filiais'
      : String(u.filial || u.user_filial || localStorage.getItem('usuario_filial') || 'Fazendas'),
  };
}

export function lerCacheAgro() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function salvarCacheAgro(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(lista) ? lista : []));
  } catch {}
}

export async function carregarDadosAgro() {
  const local = lerCacheAgro();
  try {
    const resp = await api.get('/agro', { headers: getAuthHeaders() });
    const remotos = Array.isArray(resp?.data) ? resp.data : [];
    if (remotos.length > 0) {
      // Mescla mantendo itens remotos como verdade + locais pendentes não sincronizados
      const map = new Map();
      local.forEach((item) => {
        if (item?.id) map.set(item.id, item);
      });
      remotos.forEach((item) => {
        if (item?.id) map.set(item.id, item);
      });
      const mesclados = Array.from(map.values()).sort(
        (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
      );
      salvarCacheAgro(mesclados);
      return { itens: mesclados, online: true };
    }
    return { itens: local, online: true };
  } catch {
    return { itens: local, online: false };
  }
}

export async function salvarRegistroAgro(registro) {
  const u = getUser() || {};
  const agora = new Date().toISOString();
  const payload = {
    ...registro,
    id: registro.id || `agro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    filial:
      registro.filial ||
      u.filial ||
      u.user_filial ||
      localStorage.getItem('usuario_filial') ||
      'Fazendas',
    usuarioNome: registro.usuarioNome || u.name || u.nome || u.username || 'Usuário',
    usuarioEmail: registro.usuarioEmail || u.email || '',
    createdAt: registro.createdAt || agora,
    updatedAt: agora,
  };

  // Atualiza imediatamente no cache local
  const atual = lerCacheAgro();
  const idx = atual.findIndex((i) => i.id === payload.id);
  const novaLista =
    idx >= 0
      ? atual.map((i) => (i.id === payload.id ? payload : i))
      : [payload, ...atual];
  salvarCacheAgro(novaLista);

  try {
    const resp = await api.post('/agro', payload, { headers: getAuthHeaders() });
    const salvo = resp?.data || payload;
    const listaAtualizada = novaLista.map((i) => (i.id === payload.id ? salvo : i));
    salvarCacheAgro(listaAtualizada);
    return { item: salvo, online: true };
  } catch {
    return { item: payload, online: false };
  }
}

export async function excluirRegistroAgro(id) {
  const atual = lerCacheAgro().filter((i) => i.id !== id);
  salvarCacheAgro(atual);

  try {
    await api.delete(`/agro/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
    return { ok: true, online: true };
  } catch {
    return { ok: true, online: false };
  }
}

/* =========================================================================
   GESTÃO DE ACESSOS POR TÓPICO (MODO GESTOR JSA-AGRO)
========================================================================= */
export function normalizarEmailAgro(email) {
  return String(email || '').trim().toLowerCase();
}

export function isAdminUsuarioAgro(u) {
  if (!u) return false;
  const role = String(u.role || '').toUpperCase();
  const email = normalizarEmailAgro(u.email);
  const username = String(u.username || '').trim().toLowerCase();
  return (
    role === 'ADMIN' ||
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com' ||
    username === 'jsa.admin' ||
    username === 'jsaadmin'
  );
}

export function isFilialParticularAgro(u) {
  if (!u) return false;
  const filial = String(u.filial || u.user_filial || '').trim().toLowerCase();
  return filial.includes('particular');
}

export function temAcessoTelaAgro(u) {
  if (!u) return false;
  let perms = u.permissions ?? u.permissoes ?? [];
  if (typeof perms === 'string') {
    try {
      perms = JSON.parse(perms);
    } catch {
      perms = [];
    }
  }
  if (!Array.isArray(perms)) return false;
  return perms.some((p) => {
    const k = String(p || '').trim().toLowerCase();
    return (
      k === 'jsa-agro' ||
      k === 'jsa agro' ||
      k === 'agro' ||
      k === 'agricultura' ||
      k === 'gestao agricola' ||
      k === 'gestão agrícola' ||
      k === '*'
    );
  });
}

export function isUsuarioElegivelListaAgro(u) {
  if (!u) return false;
  if (isAdminUsuarioAgro(u)) return false;
  return isFilialParticularAgro(u) && temAcessoTelaAgro(u);
}

export function lerPermissoesLocalAgro() {
  try {
    const raw = localStorage.getItem(PERMS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function salvarPermissoesLocalAgro(mapa) {
  try {
    localStorage.setItem(PERMS_STORAGE_KEY, JSON.stringify(mapa || {}));
  } catch {}
}

export const AGRO_TOPIC_PERM_PREFIX = 'agro-topico:';
export const AGRO_GESTOR_PERM_KEY = 'jsa-agro-gestor';

export function extrairPermissoesAgroDeUser(user) {
  if (!user) return { isGestor: false, topicos: [], temConfiguracao: false };
  let perms = user.permissions ?? user.permissoes ?? [];
  if (typeof perms === 'string') {
    try {
      perms = JSON.parse(perms);
    } catch {
      perms = [];
    }
  }
  if (!Array.isArray(perms)) return { isGestor: false, topicos: [], temConfiguracao: false };

  const topicos = [];
  let isGestor = false;
  perms.forEach((p) => {
    const raw = String(p || '').trim();
    const low = raw.toLowerCase();
    if (low === AGRO_GESTOR_PERM_KEY) {
      isGestor = true;
    } else if (low.startsWith(AGRO_TOPIC_PERM_PREFIX)) {
      const tid = raw.slice(AGRO_TOPIC_PERM_PREFIX.length).trim();
      if (tid) topicos.push(tid);
    }
  });

  return {
    isGestor,
    topicos: Array.from(new Set(topicos)),
    temConfiguracao: isGestor || topicos.length > 0,
  };
}

export async function buscarMeuPerfilAtualizadoAgro() {
  const u = getUser() || {};
  const ident = u.id || u.email || u.username;
  if (!ident) return null;
  try {
    const resp = await api.get(`/users/${encodeURIComponent(ident)}`, {
      headers: getAuthHeaders(),
    });
    if (resp?.data && (resp.data.email || resp.data.id)) {
      return resp.data;
    }
  } catch {}
  return null;
}

export function extrairMapaPermissoesAgro(registros = [], usuarios = []) {
  const mapa = { ...lerPermissoesLocalAgro() };

  // 1) Carrega permissões salvas diretamente no cadastro do usuário no MySQL (users.permissions)
  (usuarios || []).forEach((u) => {
    const em = normalizarEmailAgro(u?.email);
    if (!em) return;
    const extra = extrairPermissoesAgroDeUser(u);
    if (extra.temConfiguracao) {
      mapa[em] = {
        id: `agro_perm_${em.replace(/[^a-z0-9]/g, '_')}`,
        targetEmail: em,
        targetName: u.name || u.nome || u.username || em,
        isGestor: extra.isGestor,
        topicos: extra.topicos,
        updatedAt: u.updated_at || u.updatedAt || new Date().toISOString(),
        updatedBy: 'Sistema',
      };
    }
  });

  // 2) Mescla com registros da tabela jsa_agro_registros (quando /api/agro estiver ativo)
  (registros || []).forEach((reg) => {
    if (reg?.subtopico !== 'permissoes_usuario') return;
    const em = normalizarEmailAgro(reg.targetEmail || reg.email);
    if (!em) return;
    const existente = mapa[em];
    const dtNovo = new Date(reg.updatedAt || reg.createdAt || 0).getTime();
    const dtExist = existente ? new Date(existente.updatedAt || 0).getTime() : -1;
    if (!existente || dtNovo >= dtExist) {
      mapa[em] = {
        id: reg.id,
        targetEmail: em,
        targetName: reg.targetName || '',
        isGestor: Boolean(reg.isGestor),
        topicos: Array.isArray(reg.topicos) ? reg.topicos : [],
        updatedAt: reg.updatedAt || reg.createdAt || new Date().toISOString(),
        updatedBy: reg.usuarioNome || reg.updatedBy || '',
      };
    }
  });
  salvarPermissoesLocalAgro(mapa);
  return mapa;
}

export async function salvarPermissoesUsuarioAgro({ user, isGestor = false, topicos = [] }) {
  const email = normalizarEmailAgro(user?.email);
  if (!email) throw new Error('Usuário sem e-mail válido.');

  const slug = email.replace(/[^a-z0-9]/g, '_');
  const id = `agro_perm_${slug}`;
  const uAtual = getUser() || {};
  const topicosLimpos = Array.isArray(topicos) ? Array.from(new Set(topicos)) : [];

  const registro = {
    id,
    modulo: 'gestao_acessos',
    subtopico: 'permissoes_usuario',
    filial: 'Todas as Filiais',
    targetEmail: email,
    targetUserId: user?.id ?? null,
    targetName: user?.name || user?.nome || user?.username || email,
    isGestor: Boolean(isGestor),
    topicos: topicosLimpos,
    updatedBy: uAtual.name || uAtual.nome || uAtual.email || 'Gestor',
  };

  // 1) Persiste diretamente em users.permissions no MySQL (funciona imediatamente em qualquer navegador/dispositivo)
  if (user?.id) {
    let permsExistentes = user.permissions ?? user.permissoes ?? [];
    if (typeof permsExistentes === 'string') {
      try {
        permsExistentes = JSON.parse(permsExistentes);
      } catch {
        permsExistentes = [];
      }
    }
    if (!Array.isArray(permsExistentes)) permsExistentes = [];

    const temTopicoCombustivel =
      Boolean(isGestor) || topicosLimpos.includes('almoxarifado_combustivel');

    const permsFiltradas = permsExistentes.filter((p) => {
      const low = String(p || '').trim().toLowerCase();
      if (low.startsWith(AGRO_TOPIC_PERM_PREFIX) || low === AGRO_GESTOR_PERM_KEY) {
        return false;
      }
      // Vincula a tela Combustível estritamente ao tópico "Almoxarifado e Combustível" (ou Gestor Agro)
      if (low === 'combustivel' || low === 'combustível' || low === 'combustivel-herbicidas') {
        return false;
      }
      return true;
    });

    const novasPerms = [
      ...permsFiltradas,
      ...topicosLimpos.map((tid) => `${AGRO_TOPIC_PERM_PREFIX}${tid}`),
      ...(isGestor ? [AGRO_GESTOR_PERM_KEY] : []),
      ...(temTopicoCombustivel ? ['combustivel'] : []),
    ];

    try {
      await api.put(
        `/users/${encodeURIComponent(user.id)}`,
        {
          permissions: novasPerms,
          email: user.email,
          name: user.name || user.nome,
          username: user.username,
        },
        { headers: getAuthHeaders() }
      );
    } catch (err) {
      console.warn('[JSA-AGRO] Aviso ao gravar permissões no usuário:', err?.message);
    }
  }

  // 2) Atualiza cache dedicado imediatamente
  const mapaAtual = lerPermissoesLocalAgro();
  mapaAtual[email] = {
    id,
    targetEmail: email,
    targetName: registro.targetName,
    isGestor: registro.isGestor,
    topicos: registro.topicos,
    updatedAt: new Date().toISOString(),
    updatedBy: registro.updatedBy,
  };
  salvarPermissoesLocalAgro(mapaAtual);

  // 3) Também persiste na tabela jsa_agro_registros quando disponível
  const res = await salvarRegistroAgro(registro);
  return { ...res, permEntry: mapaAtual[email] };
}

export async function listarUsuariosCadastradosAgro() {
  try {
    const resp = await api.get('/users', { headers: getAuthHeaders() });
    const lista = Array.isArray(resp?.data)
      ? resp.data
      : Array.isArray(resp?.data?.users)
      ? resp.data.users
      : [];
    if (lista.length > 0) {
      return lista;
    }
  } catch {}

  // Fallback local caso servidor esteja indisponível
  try {
    for (const key of ['users', 'jsa_users_cache', 'usuarios', 'registeredUsers']) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}

  return [];
}

export async function atualizarTelefoneUsuarioAgro(user, novoTelefone) {
  if (!user?.id) throw new Error('Usuário sem ID válido.');
  const telLimpo = String(novoTelefone || '').trim();
  await api.put(
    `/users/${encodeURIComponent(user.id)}`,
    {
      whatsapp: telLimpo,
      telefone: telLimpo,
      email: user.email,
      name: user.name || user.nome,
      username: user.username,
    },
    { headers: getAuthHeaders() }
  );
  return { ok: true, telefone: telLimpo };
}

export async function alternarStatusAtivoUsuarioAgro(user, inativar) {
  if (!user?.id) throw new Error('Usuário sem ID válido.');
  const novoStatus = inativar ? 'inativo' : 'ativo';
  await api.put(
    `/users/${encodeURIComponent(user.id)}`,
    {
      status: novoStatus,
      ativo: !inativar,
      blocked: Boolean(inativar),
      email: user.email,
      name: user.name || user.nome,
      username: user.username,
    },
    { headers: getAuthHeaders() }
  );
  return { ok: true, status: novoStatus, ativo: !inativar };
}

export async function excluirUsuarioAgro(user) {
  if (!user?.id) throw new Error('Usuário sem ID válido.');
  await api.delete(`/users/${encodeURIComponent(user.id)}`, {
    headers: getAuthHeaders(),
  });
  const em = normalizarEmailAgro(user.email);
  if (em) {
    const mapa = lerPermissoesLocalAgro();
    if (mapa[em]) {
      delete mapa[em];
      salvarPermissoesLocalAgro(mapa);
    }
    const slug = em.replace(/[^a-z0-9]/g, '_');
    await excluirRegistroAgro(`agro_perm_${slug}`).catch(() => {});
  }
  return { ok: true };
}

