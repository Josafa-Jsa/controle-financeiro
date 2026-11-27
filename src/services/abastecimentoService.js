// src/services/abastecimentoService.js
import { api } from '../api/client';
import { logEvent } from '../utils/logger';
import { sendTelegramEvent } from '../utils/telegram';
import { getUser, isAdmin } from '../auth/auth';
import { normalizarNomeFilial } from '../utils/filialUtils';
import { obterChaveTanquesFilial, listarTanques } from './combustivelHerbicidasService';

const STORAGE_KEY = 'jsa_controle_abastecimentos';

function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    console.error('[abastecimentoService] Erro ao ler registros:', e);
    return [];
  }
}

function safeWrite(lista) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
  window.dispatchEvent(new CustomEvent('jsa:abastecimentos_atualizados', { detail: lista }));
}

/**
 * Formata placa para o padrão brasileiro (ABC-1234 ou ABC1D23)
 */
export function formatarPlaca(placa) {
  if (!placa) return '';
  const limpa = String(placa).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (limpa.length === 7) {
    // Se for padrão antigo (3 letras + 4 números) adiciona traço se quiser, ou mantém limpa
    const ehMercosul = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(limpa);
    if (ehMercosul) {
      return `${limpa.slice(0, 3)}-${limpa.slice(3)}`;
    }
    return `${limpa.slice(0, 3)}-${limpa.slice(3)}`;
  }
  return limpa;
}

/**
 * Lista todos os abastecimentos filtrados por filial
 */
export function listarAbastecimentos(filialParam = null) {
  const user = getUser() || {};
  const filialStorage = typeof window !== 'undefined' ? localStorage.getItem('usuario_filial') : null;
  const filialAlvo = filialParam
    ? normalizarNomeFilial(filialParam)
    : normalizarNomeFilial(user.filial || user.user_filial || filialStorage || 'Filial 1');

  const lista = safeRead();
  const normAlvo = filialAlvo.toLowerCase();

  const filtradas =
    normAlvo === 'todas'
      ? lista
      : lista.filter((item) => normalizarNomeFilial(item.filial || 'Filial 1').toLowerCase() === normAlvo);

  return filtradas.sort((a, b) => {
    const dtA = new Date(`${a.data || '1970-01-01'}T${a.hora || '00:00'}:00`);
    const dtB = new Date(`${b.data || '1970-01-01'}T${b.hora || '00:00'}:00`);
    return dtB - dtA;
  });
}

/**
 * Sincroniza abastecimentos com o servidor
 */
export async function sincronizarAbastecimentosDoServidor() {
  try {
    const resp = await api.get('/abastecimentos');
    if (Array.isArray(resp.data)) {
      safeWrite(resp.data);
      return resp.data;
    }
  } catch (e) {
    // Offline resilience
  }
  return safeRead();
}

/**
 * Salva ou atualiza um registro de abastecimento
 */
export function salvarAbastecimento(payload) {
  const user = getUser() || {};
  const filialStorage = typeof window !== 'undefined' ? localStorage.getItem('usuario_filial') : null;
  const filial = normalizarNomeFilial(
    payload.filial || user.filial || user.user_filial || filialStorage || 'Filial 1'
  );
  const lista = safeRead();

  const agoraIso = new Date().toISOString();
  const dataHoje = agoraIso.slice(0, 10);
  const horaAgora = agoraIso.slice(11, 16);

  const placaFormatada = formatarPlaca(payload.placa || '');
  const litrosNum = Number(payload.litros) || 0;
  const kmNum = Number(payload.km) || 0;

  const novoItem = {
    id: payload.id || `SD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tipoOperacao: 'abastecimento',
    data: payload.data || dataHoje,
    hora: payload.hora || horaAgora,
    placa: placaFormatada,
    km: kmNum,
    motorista: String(payload.motorista || '').trim(),
    colaborador: String(payload.colaborador || user.name || user.nome || 'Operador').trim(),
    litros: litrosNum,
    tipoCombustivel: payload.tipoCombustivel || 'Diesel S10',
    filial,
    observacao: String(payload.observacao || '').trim(),
    usuarioRegistro: user.name || user.nome || user.email || 'Sistema',
    createdAt: payload.createdAt || agoraIso,
    updatedAt: agoraIso,
  };

  // Sincroniza e debita do respectivo tanque no estoque daquela filial
  try {
    const keyTanques = obterChaveTanquesFilial(filial);
    let rawTanques = localStorage.getItem(keyTanques);
    if (!rawTanques && normalizarNomeFilial(filial) === 'Filial 1') {
      rawTanques = localStorage.getItem('jsa_tanques_combustivel_herbicidas');
    }

    let tanques = rawTanques ? JSON.parse(rawTanques) : listarTanques(filial);
    if (Array.isArray(tanques)) {
      let tanqueId = payload.tanqueId;
      if (!tanqueId) {
        const tipoLower = String(payload.tipoCombustivel || '').toLowerCase();
        if (tipoLower.includes('gasolina')) tanqueId = 'gasolina';
        else if (tipoLower.includes('arla')) tanqueId = 'arla32';
        else if (tipoLower.includes('comum')) tanqueId = 'diesel_comum';
        else tanqueId = 'diesel_s10';
      }
      const idxT = tanques.findIndex((t) => t.id === tanqueId);
      if (idxT !== -1) {
        const saldoAnt = Number(tanques[idxT].saldoAtual) || 0;
        const novoS = Math.max(0, saldoAnt - litrosNum);
        tanques[idxT].saldoAtual = Math.round(novoS * 100) / 100;
        localStorage.setItem(keyTanques, JSON.stringify(tanques));
        if (normalizarNomeFilial(filial) === 'Filial 1') {
          localStorage.setItem('jsa_tanques_combustivel_herbicidas', JSON.stringify(tanques));
        }
        window.dispatchEvent(
          new CustomEvent('jsa:combustivel_atualizado', {
            detail: { key: keyTanques, data: tanques },
          })
        );

        novoItem.tanqueId = tanqueId;
        novoItem.tanqueNome = tanques[idxT].nome;
        novoItem.saldoAnterior = Math.round(saldoAnt * 100) / 100;
        novoItem.novoSaldo = Math.round(novoS * 100) / 100;
        novoItem.capacidade = Number(tanques[idxT].capacidade) || 0;
      }
    }
  } catch (_) {}

  const idx = lista.findIndex((item) => String(item.id) === String(novoItem.id));
  if (idx !== -1) {
    lista[idx] = novoItem;
  } else {
    lista.unshift(novoItem);
  }

  safeWrite(lista);

  // Registro de Auditoria / Log
  logEvent('ESTOQUE_ABASTECIMENTO_REGISTRADO', {
    abastecimentoId: novoItem.id,
    placa: novoItem.placa,
    km: novoItem.km,
    motorista: novoItem.motorista,
    colaborador: novoItem.colaborador,
    litros: novoItem.litros,
    combustivel: novoItem.tipoCombustivel,
    filial: novoItem.filial,
    usuario: novoItem.usuarioRegistro,
  });

  // Notificação Telegram opcional
  try {
    sendTelegramEvent(
      `⛽ *Novo Abastecimento Registrado*\n` +
      `🚚 *Caminhão / Placa:* \`${novoItem.placa}\`\n` +
      `⏱️ *KM Atual:* ${novoItem.km.toLocaleString('pt-BR')} km\n` +
      `⛽ *Litros:* ${novoItem.litros} L (${novoItem.tipoCombustivel})\n` +
      `👤 *Motorista:* ${novoItem.motorista}\n` +
      `👷 *Abastecido por:* ${novoItem.colaborador}\n` +
      `🏢 *Filial:* ${novoItem.filial}\n` +
      `📅 *Data/Hora:* ${novoItem.data} às ${novoItem.hora}`
    );
  } catch (errTg) {
    // silencioso
  }

  // Tenta sincronizar com backend se endpoint existir
  api.post('/abastecimentos', novoItem).catch(() => {});

  return novoItem;
}

/**
 * Exclui um registro de abastecimento
 */
export function excluirAbastecimento(id) {
  const lista = safeRead();
  const removido = lista.find((item) => String(item.id) === String(id));
  const novaLista = lista.filter((item) => String(item.id) !== String(id));
  safeWrite(novaLista);

  if (removido) {
    logEvent('ESTOQUE_ABASTECIMENTO_EXCLUIDO', {
      abastecimentoId: id,
      placa: removido.placa,
      litros: removido.litros,
    });
    api.delete(`/abastecimentos/${id}`).catch(() => {});
  }
  return true;
}

/**
 * Calcula métricas gerais de abastecimento
 */
export function calcularMetricasAbastecimento(abastecimentos = []) {
  const lista = Array.isArray(abastecimentos) && abastecimentos.length > 0 ? abastecimentos : safeRead();
  const hoje = new Date().toISOString().slice(0, 10);

  const totalLitros = lista.reduce((acc, item) => acc + (Number(item.litros) || 0), 0);
  const totalAbastecimentos = lista.length;
  const caminhoesUnicos = new Set(lista.map((item) => item.placa).filter(Boolean)).size;

  const abastecimentosHoje = lista.filter((item) => String(item.data || '').slice(0, 10) === hoje);
  const litrosHoje = abastecimentosHoje.reduce((acc, item) => acc + (Number(item.litros) || 0), 0);

  return {
    totalLitros: Math.round(totalLitros * 100) / 100,
    totalAbastecimentos,
    caminhoesUnicos,
    abastecimentosHoje: abastecimentosHoje.length,
    litrosHoje: Math.round(litrosHoje * 100) / 100,
  };
}
