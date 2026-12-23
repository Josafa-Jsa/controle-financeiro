// src/services/pecuariaService.js
// Serviço Offline-First para Pecuária (Tela do Peão — Campo / Curral)
import api from '../api/client';
import { getUser, isAdmin } from '../auth/auth';
import { isTodasFiliais } from '../utils/filialUtils';

const STORAGE_KEY_BASE = 'jsa_pecuaria_registros_v1';
const PENDING_KEY_BASE = 'jsa_pecuaria_pendentes_v1';

const PASTOS_PADRAO = [
  { id: 'pasto_01', tipo: 'pasto', nome: 'Pasto 01 - Maternidade', lote: 'Lote A', quantidadeAtual: 0, capacidade: 120, areaHa: 45 },
  { id: 'pasto_02', tipo: 'pasto', nome: 'Pasto 02 - Recria', lote: 'Lote B', quantidadeAtual: 0, capacidade: 180, areaHa: 60 },
  { id: 'pasto_03', tipo: 'pasto', nome: 'Pasto 03 - Engorda', lote: 'Lote C', quantidadeAtual: 0, capacidade: 150, areaHa: 55 },
  { id: 'pasto_04', tipo: 'pasto', nome: 'Pasto 04 - Curral / Manejo', lote: 'Lote Manejo', quantidadeAtual: 0, capacidade: 80, areaHa: 15 },
  { id: 'pasto_05', tipo: 'pasto', nome: 'Pasto 05 - Enfermaria', lote: 'Enfermaria', quantidadeAtual: 0, capacidade: 30, areaHa: 10 },
];

function getContextoUsuario() {
  const u = getUser() || {};
  const isAdm = isAdmin(u) || String(u.role || '').toUpperCase() === 'ADMIN';
  const todas = isAdm || isTodasFiliais(u);
  const filial = u.filial || u.fazenda || localStorage.getItem('usuario_filial') || 'Fazendas';
  const usuarioNome = u.name || u.nome || u.username || localStorage.getItem('usuario_nome') || 'Peão / Operador';
  const usuarioEmail = String(u.email || localStorage.getItem('usuario_email') || '').trim().toLowerCase();
  const filialSlug = String(filial || 'fazendas').trim().toLowerCase().replace(/[^a-z0-9]/g, '_') || 'fazendas';
  const userSlug = isAdm ? 'admin' : `filial_${filialSlug}`;
  return { isAdm, todas, filial, usuarioNome, usuarioEmail, userSlug };
}

function getStorageKey() {
  return `${STORAGE_KEY_BASE}_compartilhado`;
}

function getPendingKey() {
  return `${PENDING_KEY_BASE}_${getContextoUsuario().userSlug}`;
}

function filtrarPorUsuarioAtual(lista) {
  const { isAdm, usuarioEmail, filial } = getContextoUsuario();
  if (isAdm) return lista;
  const filialNorm = String(filial || '').trim().toLowerCase();
  return (lista || []).filter((r) => {
    if (!r) return false;
    if (r.tipo === 'usuario_perfil') {
      return String(r.email || '').trim().toLowerCase() === usuarioEmail;
    }
    if (String(r.usuarioEmail || '').trim().toLowerCase() === usuarioEmail) {
      return true;
    }
    if (r.compartilhado === true) return true;
    // Qualquer dado inserido pelo Peão ou pelo Gestor da mesma filial aparece para ambos
    const rFilial = String(r.filial || '').trim().toLowerCase();
    if (!rFilial || (filialNorm && rFilial === filialNorm)) return true;
    return false;
  });
}

export function lerRegistrosLocal() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? filtrarPorUsuarioAtual(arr) : [];
  } catch {
    return [];
  }
}

export function salvarRegistrosLocal(lista) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(lista || []));
  } catch {}
}

export function lerFilaPendentesPecuaria() {
  try {
    const raw = localStorage.getItem(getPendingKey());
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function salvarFilaPendentesPecuaria(lista) {
  try {
    localStorage.setItem(getPendingKey(), JSON.stringify(lista || []));
  } catch {}
}

function garantirPastosIniciais(lista) {
  const temPasto = lista.some((r) => r.tipo === 'pasto');
  if (temPasto) return lista;
  const { filial, usuarioNome, usuarioEmail, userSlug } = getContextoUsuario();
  const agora = new Date().toISOString();
  const iniciais = PASTOS_PADRAO.map((p) => ({
    ...p,
    id: `${p.id}_${userSlug}`,
    filial,
    usuarioNome,
    usuarioEmail,
    createdAt: agora,
    updatedAt: agora,
  }));
  const combinada = [...iniciais, ...lista];
  salvarRegistrosLocal(combinada);
  return combinada;
}

export async function verificarConexaoPecuaria() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    await api.get('/system-status', { timeout: 4500, _isHealthCheck: true });
    return true;
  } catch (err) {
    return Boolean(err?.response);
  }
}

export async function carregarDadosPecuaria() {
  let local = garantirPastosIniciais(lerRegistrosLocal());
  let online = false;
  try {
    const resp = await api.get('/pecuaria', { timeout: 8000 });
    online = true;
    const remotos = Array.isArray(resp.data) ? resp.data : [];
    const mapa = new Map();
    // Mescla remotos + pendentes locais (pendentes locais têm prioridade até sincronizar)
    remotos.forEach((r) => {
      if (r && r.id) mapa.set(r.id, r);
    });
    const pendentes = lerFilaPendentesPecuaria();
    const idsPendentes = new Set(pendentes.map((p) => p.id));
    local.forEach((r) => {
      if (r && r.id && (idsPendentes.has(r.id) || (r.tipo === 'pasto' && !mapa.has(r.id)))) {
        mapa.set(r.id, r);
      }
    });
    const finalLista = garantirPastosIniciais(filtrarPorUsuarioAtual(Array.from(mapa.values())));
    salvarRegistrosLocal(finalLista);
    return { registros: finalLista, online, pendentes: pendentes.length };
  } catch {
    const pendentes = lerFilaPendentesPecuaria();
    const serverOk = await verificarConexaoPecuaria();
    return { registros: local, online: serverOk, pendentes: pendentes.length };
  }
}

export async function salvarRegistroPecuaria(registro) {
  const { filial, usuarioNome, usuarioEmail } = getContextoUsuario();
  const agora = new Date().toISOString();
  const item = {
    ...registro,
    id: registro.id || `pec_${registro.tipo || 'reg'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    filial: registro.filial || filial,
    compartilhado: registro.compartilhado !== undefined ? registro.compartilhado : true,
    usuarioNome: registro.usuarioNome || usuarioNome,
    usuarioEmail: registro.usuarioEmail || usuarioEmail,
    createdAt: registro.createdAt || agora,
    updatedAt: agora,
  };

  // Atualiza local imediatamente (resposta instantânea no campo/curral)
  const atual = lerRegistrosLocal();
  const idx = atual.findIndex((x) => x.id === item.id);
  if (idx >= 0) {
    atual[idx] = { ...atual[idx], ...item };
  } else {
    atual.unshift(item);
  }
  salvarRegistrosLocal(atual);

  // Tenta enviar ao servidor; se offline, guarda na fila pendente
  try {
    await api.post('/pecuaria', item, { timeout: 8000 });
    const fila = lerFilaPendentesPecuaria().filter((p) => p.id !== item.id);
    salvarFilaPendentesPecuaria(fila);
    return { item, synced: true, pendentes: fila.length };
  } catch {
    const fila = lerFilaPendentesPecuaria().filter((p) => p.id !== item.id);
    fila.push({ id: item.id, action: 'save', item, ts: Date.now() });
    salvarFilaPendentesPecuaria(fila);
    return { item, synced: false, pendentes: fila.length };
  }
}

export async function excluirRegistroPecuaria(id) {
  const atual = lerRegistrosLocal().filter((x) => x.id !== id);
  salvarRegistrosLocal(atual);
  try {
    await api.delete(`/pecuaria/${encodeURIComponent(id)}`, { timeout: 8000 });
    const fila = lerFilaPendentesPecuaria().filter((p) => p.id !== id);
    salvarFilaPendentesPecuaria(fila);
    return { ok: true, synced: true, pendentes: fila.length };
  } catch {
    const fila = lerFilaPendentesPecuaria().filter((p) => p.id !== id);
    fila.push({ id, action: 'delete', ts: Date.now() });
    salvarFilaPendentesPecuaria(fila);
    return { ok: true, synced: false, pendentes: fila.length };
  }
}

export async function zerarQuantidadePasto(pasto) {
  if (!pasto?.id) return { ok: false };
  const atualizado = {
    ...pasto,
    quantidadeAtual: 0,
    ultimaContagemAt: null,
    updatedAt: new Date().toISOString(),
  };
  return salvarRegistroPecuaria(atualizado);
}

export async function limparTodosDadosPecuaria(registrosAtuais = []) {
  const tiposPreservar = new Set(['usuario_perfil']);
  const idsParaExcluir = (registrosAtuais || [])
    .filter((r) => r?.id && !tiposPreservar.has(r.tipo))
    .map((r) => r.id);

  await Promise.all(
    idsParaExcluir.map((id) =>
      api.delete(`/pecuaria/${encodeURIComponent(id)}`, { timeout: 10000 }).catch(() => {})
    )
  );

  const preservados = (registrosAtuais || []).filter((r) => r && tiposPreservar.has(r.tipo));
  salvarRegistrosLocal(preservados);
  salvarFilaPendentesPecuaria([]);

  const { filial, usuarioNome, usuarioEmail } = getContextoUsuario();
  const agora = new Date().toISOString();
  const pastosLimpos = PASTOS_PADRAO.map((p) => ({
    ...p,
    id: `${p.id}_padrao`,
    quantidadeAtual: 0,
    filial,
    usuarioNome,
    usuarioEmail,
    compartilhado: true,
    createdAt: agora,
    updatedAt: agora,
  }));

  await Promise.all(
    pastosLimpos.map((p) => api.post('/pecuaria', p, { timeout: 10000 }).catch(() => {}))
  );

  const finalLista = [...pastosLimpos, ...preservados];
  salvarRegistrosLocal(finalLista);
  return { ok: true, registros: finalLista };
}

export async function sincronizarPendentesPecuaria() {
  const fila = lerFilaPendentesPecuaria();
  if (fila.length === 0) {
    const ok = await verificarConexaoPecuaria();
    return { synced: 0, remaining: 0, online: ok };
  }
  const ok = await verificarConexaoPecuaria();
  if (!ok) {
    return { synced: 0, remaining: fila.length, online: false };
  }

  let synced = 0;
  const restantes = [];
  for (const op of fila) {
    try {
      if (op.action === 'delete') {
        await api.delete(`/pecuaria/${encodeURIComponent(op.id)}`, { timeout: 10000 });
      } else {
        await api.post('/pecuaria', op.item, { timeout: 10000 });
      }
      synced++;
    } catch (err) {
      if (!err?.response) {
        restantes.push(op);
      }
    }
  }
  salvarFilaPendentesPecuaria(restantes);
  return { synced, remaining: restantes.length, online: restantes.length === 0 };
}

/**
 * Comprime foto tirada no curral/campo para caber leve em localStorage e MySQL.
 */
export function comprimirFotoCampo(file, maxDim = 960, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(String(reader.result || ''));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
