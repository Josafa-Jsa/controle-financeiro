// src/services/blocoNotasService.js
import { api } from '../api/client';
import { getUser, isAdmin } from '../auth/auth';

const STORAGE_KEY = 'jsa_bloco_notas_v1';

function getAuthHeaders() {
  const u = getUser() || {};
  const isAdm = isAdmin(u) || String(u.role || '').toUpperCase() === 'ADMIN';
  return {
    'x-user-role': isAdm ? 'ADMIN' : String(u.role || 'USER').toUpperCase(),
    'x-user-email': String(u.email || '').trim().toLowerCase(),
    'x-user-name': String(u.name || u.nome || u.username || ''),
    'x-user-filial': String(u.filial || u.user_filial || localStorage.getItem('usuario_filial') || ''),
  };
}

function lerCacheLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function salvarCacheLocal(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(lista) ? lista : []));
  } catch {}
}

function filtrarNotasVisiveis(lista = []) {
  const u = getUser() || {};
  const isAdm = isAdmin(u) || String(u.role || '').toUpperCase() === 'ADMIN';
  const email = String(u.email || '').trim().toLowerCase();
  if (isAdm) return lista;
  if (!email) return [];
  return (lista || []).filter((n) => {
    const dono = String(n?.usuarioEmail || '').trim().toLowerCase();
    const comp = Array.isArray(n?.compartilhadoCom)
      ? n.compartilhadoCom.map((e) => String(e || '').trim().toLowerCase())
      : [];
    return dono === email || comp.includes(email);
  });
}

function ordenarNotas(lista = []) {
  return [...lista].sort((a, b) => {
    if (Boolean(a.fixada) !== Boolean(b.fixada)) return a.fixada ? -1 : 1;
    return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
  });
}

export async function carregarBlocoNotas() {
  const local = filtrarNotasVisiveis(lerCacheLocal());
  try {
    const resp = await api.get('/bloco-notas', { headers: getAuthHeaders() });
    const remotos = Array.isArray(resp?.data) ? resp.data : [];
    if (remotos.length > 0) {
      const map = new Map();
      local.forEach((i) => i?.id && map.set(i.id, i));
      remotos.forEach((i) => i?.id && map.set(i.id, i));
      const mescladas = ordenarNotas(filtrarNotasVisiveis(Array.from(map.values())));
      salvarCacheLocal(mescladas);
      return { itens: mescladas, online: true };
    }
    return { itens: ordenarNotas(local), online: true };
  } catch {
    return { itens: ordenarNotas(local), online: false };
  }
}

export async function salvarAnotacao(nota) {
  const u = getUser() || {};
  const agora = new Date().toISOString();
  const payload = {
    ...nota,
    id: nota.id || `nota_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    filial: nota.filial || u.filial || u.user_filial || localStorage.getItem('usuario_filial') || '',
    usuarioNome: nota.usuarioNome || u.name || u.nome || u.username || 'Usuário',
    usuarioEmail: String(nota.usuarioEmail || u.email || '').trim().toLowerCase(),
    compartilhadoCom: Array.isArray(nota.compartilhadoCom) ? nota.compartilhadoCom : [],
    createdAt: nota.createdAt || agora,
    updatedAt: agora,
  };

  const atual = lerCacheLocal();
  const idx = atual.findIndex((i) => i.id === payload.id);
  const novaLista = ordenarNotas(
    idx >= 0 ? atual.map((i) => (i.id === payload.id ? payload : i)) : [payload, ...atual]
  );
  salvarCacheLocal(novaLista);

  try {
    const resp = await api.post('/bloco-notas', payload, { headers: getAuthHeaders() });
    const salvo = resp?.data || payload;
    const atualizada = ordenarNotas(novaLista.map((i) => (i.id === payload.id ? salvo : i)));
    salvarCacheLocal(atualizada);
    return { item: salvo, online: true };
  } catch {
    return { item: payload, online: false };
  }
}

export async function excluirAnotacao(id) {
  const atual = lerCacheLocal().filter((i) => i.id !== id);
  salvarCacheLocal(atual);

  try {
    await api.delete(`/bloco-notas/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
    return { ok: true, online: true };
  } catch {
    return { ok: true, online: false };
  }
}
