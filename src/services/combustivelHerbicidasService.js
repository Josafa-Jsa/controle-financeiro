// src/services/combustivelHerbicidasService.js
import { api } from '../api/client';
import { logEvent } from '../utils/logger';
import { sendTelegramEvent } from '../utils/telegram';
import { getUser } from '../auth/auth';
import { normalizarNomeFilial } from '../utils/filialUtils';
import { formatarPlaca } from './abastecimentoService';

const STORAGE_TANQUES = 'jsa_tanques_combustivel_herbicidas';
const STORAGE_ENTRADAS = 'jsa_entradas_combustivel_herbicidas';
const STORAGE_ABASTECIMENTOS = 'jsa_controle_abastecimentos';
const STORAGE_APLICACOES = 'jsa_aplicacoes_herbicidas';
const STORAGE_REQUISICOES = 'jsa_requisicoes_combustivel_frota';

const TANQUES_PADRAO = [
  {
    id: 'diesel_s10',
    nome: 'Tanque Diesel S10 (Frotas & Caminhões)',
    tipo: 'combustivel',
    subtipo: 'Diesel S10',
    capacidade: 5000,
    saldoAtual: 3850,
    unidade: 'L',
    cor: '#f59e0b',
    corSecundaria: '#fbbf24',
    icone: '⛽',
    descricao: 'Reservatório principal para abastecimento de caminhões e frotas pesadas',
  },
  {
    id: 'diesel_comum',
    nome: 'Tanque Diesel Comum (S500) / Geradores',
    tipo: 'combustivel',
    subtipo: 'Diesel S500',
    capacidade: 3000,
    saldoAtual: 1950,
    unidade: 'L',
    cor: '#9d174d',
    corSecundaria: '#be185d',
    icone: '🛢️',
    descricao: 'Combustível Diesel S500 para maquinários pesados, tratores e geradores de emergência',
  },
  {
    id: 'gasolina',
    nome: 'Tanque Gasolina Comum (Frotas Leves)',
    tipo: 'combustivel',
    subtipo: 'Gasolina Comum',
    capacidade: 3500,
    saldoAtual: 2450,
    unidade: 'L',
    cor: '#ef4444',
    corSecundaria: '#f87171',
    icone: '⛽',
    descricao: 'Abastecimento de veículos utilitários, frotas leves e equipamentos a gasolina',
  },
  {
    id: 'arla32',
    nome: 'Reservatório Arla 32 (Frotas Pesadas)',
    tipo: 'arla',
    subtipo: 'Arla 32',
    capacidade: 2000,
    saldoAtual: 1420,
    unidade: 'L',
    cor: '#cbd5e1',
    corSecundaria: '#ffffff',
    icone: '💧',
    descricao: 'Fluido automotivo Arla 32 para catalisadores e controle de emissões Euro 5/6',
  },
  {
    id: 'herbicidas_venenos',
    nome: 'Reservatório de Herbicidas & Defensivos (Venenos)',
    tipo: 'herbicida',
    subtipo: 'Defensivos Agrícolas',
    capacidade: 1200,
    saldoAtual: 820,
    unidade: 'L',
    cor: '#10b981',
    corSecundaria: '#34d399',
    icone: '🧪',
    descricao: 'Armazenamento de defensivos, venenos de controle de pragas e herbicidas agrícolas',
  },
];

function safeRead(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.warn(`[combustivelService] Erro ao ler ${key}:`, e);
    return fallback;
  }
}

function safeWrite(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('jsa:combustivel_atualizado', { detail: { key, data } }));
  } catch (e) {
    console.warn(`[combustivelService] Erro ao escrever ${key}:`, e);
  }
}

/**
 * Resolve a filial padrão do usuário logado ou parâmetro fornecido
 */
export function _resolveFilial(customFilial = null) {
  if (customFilial && String(customFilial).trim()) {
    return normalizarNomeFilial(customFilial);
  }
  const user = getUser() || {};
  const filialStorage = typeof window !== 'undefined' ? localStorage.getItem('usuario_filial') : null;
  return normalizarNomeFilial(user.filial || user.user_filial || filialStorage || 'Filial 1');
}

/**
 * Retorna a chave do LocalStorage para os tanques da filial informada
 * Exemplo: 'jsa_tanques_combustivel_filial_4', 'jsa_tanques_combustivel_filial_1'
 */
export function obterChaveTanquesFilial(filialParam = null) {
  const filial = _resolveFilial(filialParam);
  const slug = filial.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return `jsa_tanques_combustivel_${slug}`;
}

/* ========================================================
   GESTÃO DE TANQUES E PILHAS VISUAIS (ISOLAMENTO POR FILIAL)
======================================================== */
export function listarTanques(filialParam = null) {
  const filial = _resolveFilial(filialParam);
  const key = obterChaveTanquesFilial(filial);

  let tanques = safeRead(key, null);

  // Se for Filial 1 e a chave específica ainda não existir, migra da chave legada STORAGE_TANQUES
  if (!tanques && normalizarNomeFilial(filial) === 'Filial 1') {
    tanques = safeRead(STORAGE_TANQUES, null);
  }

  // Se ainda não existir para essa filial, inicializa com TANQUES_PADRAO
  if (!tanques || !Array.isArray(tanques) || tanques.length === 0) {
    const novosTanques = TANQUES_PADRAO.map((t) => ({ ...t }));
    safeWrite(key, novosTanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, novosTanques);
    }
    return novosTanques;
  }

  // Garante que tanques novos sejam mesclados e cores atualizadas conforme o padrão do sistema
  let houveModificacao = false;
  for (const tPadrao of TANQUES_PADRAO) {
    const idx = tanques.findIndex((t) => t.id === tPadrao.id);
    if (idx === -1) {
      tanques.push({ ...tPadrao });
      houveModificacao = true;
    } else {
      // Atualiza cores e descrições caso tenham sido ajustadas no padrão do sistema
      if (
        tanques[idx].cor !== tPadrao.cor ||
        tanques[idx].corSecundaria !== tPadrao.corSecundaria ||
        tanques[idx].nome !== tPadrao.nome ||
        tanques[idx].subtipo !== tPadrao.subtipo
      ) {
        tanques[idx].cor = tPadrao.cor;
        tanques[idx].corSecundaria = tPadrao.corSecundaria;
        tanques[idx].nome = tPadrao.nome;
        tanques[idx].subtipo = tPadrao.subtipo;
        tanques[idx].descricao = tPadrao.descricao;
        houveModificacao = true;
      }
    }
  }
  if (houveModificacao) {
    safeWrite(key, tanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, tanques);
    }
  }
  return tanques;
}

export function atualizarCapacidadeTanque(tanqueId, novaCapacidade, filialParam = null) {
  const filial = _resolveFilial(filialParam);
  const tanques = listarTanques(filial);
  const idx = tanques.findIndex((t) => t.id === tanqueId);
  if (idx !== -1) {
    const capNum = Number(novaCapacidade) || tanques[idx].capacidade;
    tanques[idx].capacidade = capNum;
    if (tanques[idx].saldoAtual > capNum) {
      tanques[idx].saldoAtual = capNum;
    }
    const key = obterChaveTanquesFilial(filial);
    safeWrite(key, tanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, tanques);
    }
  }
  return tanques;
}

/* ========================================================
   ENTRADA / REABASTECIMENTO DO TANQUE (COMPRA DE COMBUSTÍVEL / HERBICIDA)
======================================================== */
export function listarEntradas(filialParam = null) {
  const filialAlvo = filialParam ? normalizarNomeFilial(filialParam) : _resolveFilial();
  const entradas = safeRead(STORAGE_ENTRADAS, []);
  const normAlvo = filialAlvo.toLowerCase();

  const filtradas =
    normAlvo === 'todas'
      ? entradas
      : entradas.filter((item) => normalizarNomeFilial(item.filial || 'Filial 1').toLowerCase() === normAlvo);

  return filtradas.sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0));
}

export function registrarEntradaTanque(dados) {
  const user = getUser() || {};
  const filial = _resolveFilial(dados.filial);

  const agora = new Date().toISOString();
  const litrosNum = Number(dados.litros) || 0;
  const valorLitroNum = Number(dados.valorLitro) || 0;
  const totalValor = valorLitroNum > 0 ? litrosNum * valorLitroNum : Number(dados.valorTotal) || 0;

  const novaEntrada = {
    id: dados.id || `ENT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tanqueId: dados.tanqueId || 'diesel_s10',
    data: dados.data || agora.slice(0, 10),
    hora: dados.hora || agora.slice(11, 16),
    litros: litrosNum,
    fornecedor: String(dados.fornecedor || '').trim(),
    notaFiscal: String(dados.notaFiscal || '').trim(),
    valorLitro: valorLitroNum,
    valorTotal: totalValor,
    filial,
    responsavel: String(dados.responsavel || user.name || user.nome || 'Operador').trim(),
    observacao: String(dados.observacao || '').trim(),
    createdAt: agora,
  };

  // 1. Incrementa o saldo do tanque correspondente da filial
  const tanques = listarTanques(filial);
  const idx = tanques.findIndex((t) => t.id === novaEntrada.tanqueId);
  const saldoAnterior = idx !== -1 ? Number(tanques[idx].saldoAtual) || 0 : 0;
  const capacidade = idx !== -1 ? Number(tanques[idx].capacidade) || 0 : 0;
  let novoSaldo = saldoAnterior;

  if (idx !== -1) {
    novoSaldo = Math.min(capacidade, saldoAnterior + litrosNum);
    tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
    const key = obterChaveTanquesFilial(filial);
    safeWrite(key, tanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, tanques);
    }
  }

  novaEntrada.tipoOperacao = 'entrada';
  novaEntrada.tanqueNome = tanques[idx]?.nome || novaEntrada.tanqueId;
  novaEntrada.saldoAnterior = Math.round(saldoAnterior * 100) / 100;
  novaEntrada.novoSaldo = Math.round(novoSaldo * 100) / 100;
  novaEntrada.capacidade = capacidade;

  // 2. Grava histórico de entradas
  const lista = safeRead(STORAGE_ENTRADAS, []);
  lista.unshift(novaEntrada);
  safeWrite(STORAGE_ENTRADAS, lista);

  // 3. Auditoria & Notificação Telegram
  logEvent('COMBUSTIVEL_ENTRADA_REGISTRADA', {
    entradaId: novaEntrada.id,
    tanqueId: novaEntrada.tanqueId,
    litros: novaEntrada.litros,
    fornecedor: novaEntrada.fornecedor,
    nf: novaEntrada.notaFiscal,
    filial,
  });

  try {
    sendTelegramEvent(
      `📥 *Entrada de Combustível / Insumo Registrada*\n` +
      `🏢 *Filial:* ${filial}\n` +
      `🛢️ *Tanque:* ${tanques[idx]?.nome || novaEntrada.tanqueId}\n` +
      `⛽ *Litros Adicionados:* +${novaEntrada.litros} L\n` +
      `🏢 *Fornecedor:* ${novaEntrada.fornecedor || 'Não informado'} (NF: ${novaEntrada.notaFiscal || '-'})\n` +
      `📈 *Novo Nível do Tanque:* ${tanques[idx]?.saldoAtual || 0} L / ${tanques[idx]?.capacidade || 0} L\n` +
      `👤 *Recebido por:* ${novaEntrada.responsavel}`
    );
  } catch (_) {}

  return novaEntrada;
}

export function excluirEntradaTanque(id, { estornarSaldo = false } = {}) {
  const lista = safeRead(STORAGE_ENTRADAS, []);
  const item = lista.find((x) => String(x.id) === String(id));
  const novaLista = lista.filter((x) => String(x.id) !== String(id));
  safeWrite(STORAGE_ENTRADAS, novaLista);

  if (item && estornarSaldo) {
    const filial = _resolveFilial(item.filial);
    const tanques = listarTanques(filial);
    const idx = tanques.findIndex((t) => t.id === (item.tanqueId || 'diesel_s10'));
    if (idx !== -1) {
      const novoSaldo = Math.max(0, (Number(tanques[idx].saldoAtual) || 0) - (Number(item.litros) || 0));
      tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
      const key = obterChaveTanquesFilial(filial);
      safeWrite(key, tanques);
      if (normalizarNomeFilial(filial) === 'Filial 1') {
        safeWrite(STORAGE_TANQUES, tanques);
      }
    }
  }

  if (item) {
    logEvent('COMBUSTIVEL_ENTRADA_EXCLUIDA', {
      entradaId: item.id,
      tanqueId: item.tanqueId,
      litros: item.litros,
      estornarSaldo,
      filial: item.filial,
    });
  }
  return true;
}
/* ========================================================
   SAÍDA / ABASTECIMENTO DE CAMINHÕES & FROTAS
======================================================== */
export function listarAbastecimentosCaminhoes(filialParam = null) {
  const filialAlvo = filialParam ? normalizarNomeFilial(filialParam) : _resolveFilial();
  const lista = safeRead(STORAGE_ABASTECIMENTOS, []);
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

export function registrarAbastecimentoVeiculo(dados) {
  const user = getUser() || {};
  const filial = _resolveFilial(dados.filial);

  const agora = new Date().toISOString();
  const litrosNum = Number(dados.litros) || 0;
  const kmNum = Number(dados.km) || 0;
  const placaFormatada = formatarPlaca(dados.placa || '');
  const tipoCombustivel = dados.tipoCombustivel || 'Diesel S10';

  let tanqueId = dados.tanqueId;
  if (!tanqueId) {
    const tipoLower = String(tipoCombustivel).toLowerCase();
    if (tipoLower.includes('gasolina')) {
      tanqueId = 'gasolina';
    } else if (tipoLower.includes('arla')) {
      tanqueId = 'arla32';
    } else if (tipoLower.includes('comum')) {
      tanqueId = 'diesel_comum';
    } else {
      tanqueId = 'diesel_s10';
    }
  }

  // 1. Decrementa o saldo do tanque de combustível da filial correspondente
  const tanques = listarTanques(filial);
  const idx = tanques.findIndex((t) => t.id === tanqueId);
  const saldoAnterior = idx !== -1 ? Number(tanques[idx].saldoAtual) || 0 : 0;
  const capacidade = idx !== -1 ? Number(tanques[idx].capacidade) || 0 : 0;
  let novoSaldo = saldoAnterior;

  if (idx !== -1) {
    novoSaldo = Math.max(0, saldoAnterior - litrosNum);
    tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
    const key = obterChaveTanquesFilial(filial);
    safeWrite(key, tanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, tanques);
    }
  }

  const novoItem = {
    id: dados.id || `SD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tipoOperacao: 'abastecimento',
    data: dados.data || agora.slice(0, 10),
    hora: dados.hora || agora.slice(11, 16),
    placa: placaFormatada,
    km: kmNum,
    motorista: String(dados.motorista || '').trim(),
    colaborador: String(dados.colaborador || user.name || user.nome || 'Operador').trim(),
    litros: litrosNum,
    tipoCombustivel,
    tanqueId,
    tanqueNome: tanques[idx]?.nome || tanqueId,
    saldoAnterior: Math.round(saldoAnterior * 100) / 100,
    novoSaldo: Math.round(novoSaldo * 100) / 100,
    capacidade,
    filial,
    observacao: String(dados.observacao || '').trim(),
    usuarioRegistro: user.name || user.nome || 'Sistema',
    createdAt: agora,
  };

  // 2. Grava no histórico de abastecimentos
  const lista = safeRead(STORAGE_ABASTECIMENTOS, []);
  lista.unshift(novoItem);
  safeWrite(STORAGE_ABASTECIMENTOS, lista);

  // 3. Auditoria & Telegram
  logEvent('ESTOQUE_ABASTECIMENTO_REGISTRADO', {
    abastecimentoId: novoItem.id,
    placa: novoItem.placa,
    km: novoItem.km,
    litros: novoItem.litros,
    combustivel: novoItem.tipoCombustivel,
    tanqueId: novoItem.tanqueId,
    filial,
  });

  try {
    sendTelegramEvent(
      `⛽ *Novo Abastecimento de Veículo*\n` +
      `🏢 *Filial:* ${filial}\n` +
      `🚚 *Placa:* \`${novoItem.placa}\` | *KM:* ${novoItem.km.toLocaleString('pt-BR')} km\n` +
      `📉 *Litros Abastecidos:* -${novoItem.litros} L (${novoItem.tipoCombustivel})\n` +
      `👤 *Motorista:* ${novoItem.motorista}\n` +
      `👷 *Abastecido por:* ${novoItem.colaborador}\n` +
      `📉 *Nível Restante no Tanque:* ${tanques[idx]?.saldoAtual || 0} L`
    );
  } catch (_) {}

  return novoItem;
}

export function excluirAbastecimentoVeiculo(id, { devolverSaldo = true } = {}) {
  const lista = safeRead(STORAGE_ABASTECIMENTOS, []);
  const item = lista.find((x) => String(x.id) === String(id));
  const novaLista = lista.filter((x) => String(x.id) !== String(id));
  safeWrite(STORAGE_ABASTECIMENTOS, novaLista);

  if (item && devolverSaldo) {
    const filial = _resolveFilial(item.filial);
    const tanques = listarTanques(filial);
    const idx = tanques.findIndex((t) => t.id === (item.tanqueId || 'diesel_s10'));
    if (idx !== -1) {
      const novoSaldo = Math.min(
        tanques[idx].capacidade,
        (Number(tanques[idx].saldoAtual) || 0) + (Number(item.litros) || 0)
      );
      tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
      const key = obterChaveTanquesFilial(filial);
      safeWrite(key, tanques);
      if (normalizarNomeFilial(filial) === 'Filial 1') {
        safeWrite(STORAGE_TANQUES, tanques);
      }
    }
  }

  if (item) {
    logEvent('COMBUSTIVEL_SAIDA_EXCLUIDA', {
      registroId: item.id,
      tipoOperacao: item.tipoOperacao || 'abastecimento',
      tanqueId: item.tanqueId,
      litros: item.litros,
      devolverSaldo,
      filial: item.filial,
    });
  }
  return true;
}

/* ========================================================
   APLICAÇÃO / SAÍDA DE HERBICIDAS & DEFENSIVOS (VENENOS)
======================================================== */
export function listarAplicacoesHerbicidas(filialParam = null) {
  const filialAlvo = filialParam ? normalizarNomeFilial(filialParam) : _resolveFilial();
  const lista = safeRead(STORAGE_APLICACOES, []);
  const normAlvo = filialAlvo.toLowerCase();

  const filtradas =
    normAlvo === 'todas'
      ? lista
      : lista.filter((item) => normalizarNomeFilial(item.filial || 'Filial 1').toLowerCase() === normAlvo);

  return filtradas.sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0));
}

export function registrarAplicacaoHerbicida(dados) {
  const user = getUser() || {};
  const filial = _resolveFilial(dados.filial);

  const agora = new Date().toISOString();
  const litrosNum = Number(dados.litros) || 0;

  const novaAplicacao = {
    id: dados.id || `SD-HERB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    data: dados.data || agora.slice(0, 10),
    hora: dados.hora || agora.slice(11, 16),
    produto: String(dados.produto || 'Glifosato / Defensivo Agrícola').trim(),
    litros: litrosNum,
    setorTalhao: String(dados.setorTalhao || '').trim(),
    aplicador: String(dados.aplicador || user.name || user.nome || 'Aplicador').trim(),
    alvoPraga: String(dados.alvoPraga || 'Mato / Ervas Daninhas').trim(),
    filial,
    observacao: String(dados.observacao || '').trim(),
    tanqueId: 'herbicidas_venenos',
    createdAt: agora,
  };

  // 1. Decrementa o saldo do reservatório de herbicidas da filial
  const tanques = listarTanques(filial);
  const idx = tanques.findIndex((t) => t.id === 'herbicidas_venenos');
  const saldoAnterior = idx !== -1 ? Number(tanques[idx].saldoAtual) || 0 : 0;
  const capacidade = idx !== -1 ? Number(tanques[idx].capacidade) || 0 : 0;
  let novoSaldo = saldoAnterior;

  if (idx !== -1) {
    novoSaldo = Math.max(0, saldoAnterior - litrosNum);
    tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
    const key = obterChaveTanquesFilial(filial);
    safeWrite(key, tanques);
    if (normalizarNomeFilial(filial) === 'Filial 1') {
      safeWrite(STORAGE_TANQUES, tanques);
    }
  }

  novaAplicacao.tipoOperacao = 'herbicida';
  novaAplicacao.tanqueNome = tanques[idx]?.nome || 'Reservatório de Herbicidas & Defensivos';
  novaAplicacao.saldoAnterior = Math.round(saldoAnterior * 100) / 100;
  novaAplicacao.novoSaldo = Math.round(novoSaldo * 100) / 100;
  novaAplicacao.capacidade = capacidade;

  // 2. Grava no histórico de aplicações
  const lista = safeRead(STORAGE_APLICACOES, []);
  lista.unshift(novaAplicacao);
  safeWrite(STORAGE_APLICACOES, lista);

  // 3. Auditoria & Telegram
  logEvent('HERBICIDA_APLICACAO_REGISTRADA', {
    aplicacaoId: novaAplicacao.id,
    produto: novaAplicacao.produto,
    litros: novaAplicacao.litros,
    setorTalhao: novaAplicacao.setorTalhao,
    filial,
  });

  try {
    sendTelegramEvent(
      `🧪 *Aplicação de Herbicida / Defensivo Registrada*\n` +
      `🏢 *Filial:* ${filial}\n` +
      `🌿 *Produto:* ${novaAplicacao.produto}\n` +
      `📉 *Quantidade Aplicada:* -${novaAplicacao.litros} L\n` +
      `📍 *Setor / Talhão:* ${novaAplicacao.setorTalhao || 'Geral'}\n` +
      `🎯 *Alvo / Praga:* ${novaAplicacao.alvoPraga}\n` +
      `👤 *Aplicador Responsável:* ${novaAplicacao.aplicador}\n` +
      `🧪 *Nível Restante no Reservatório:* ${tanques[idx]?.saldoAtual || 0} L`
    );
  } catch (_) {}

  return novaAplicacao;
}

export function excluirAplicacaoHerbicida(id, { devolverSaldo = true } = {}) {
  const lista = safeRead(STORAGE_APLICACOES, []);
  const item = lista.find((x) => String(x.id) === String(id));
  const novaLista = lista.filter((x) => String(x.id) !== String(id));
  safeWrite(STORAGE_APLICACOES, novaLista);

  if (item && devolverSaldo) {
    const filial = _resolveFilial(item.filial);
    const tanques = listarTanques(filial);
    const idx = tanques.findIndex((t) => t.id === (item.tanqueId || 'herbicidas_venenos'));
    if (idx !== -1) {
      const novoSaldo = Math.min(
        tanques[idx].capacidade,
        (Number(tanques[idx].saldoAtual) || 0) + (Number(item.litros) || 0)
      );
      tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
      const key = obterChaveTanquesFilial(filial);
      safeWrite(key, tanques);
      if (normalizarNomeFilial(filial) === 'Filial 1') {
        safeWrite(STORAGE_TANQUES, tanques);
      }
    }
  }

  if (item) {
    logEvent('HERBICIDA_APLICACAO_EXCLUIDA', {
      aplicacaoId: item.id,
      tanqueId: item.tanqueId || 'herbicidas_venenos',
      litros: item.litros,
      devolverSaldo,
      filial: item.filial,
    });
  }
  return true;
}

/* ========================================================
   BAIXA / SAÍDA DIRETA DO TANQUE (CLIQUE NO RESERVATÓRIO)
======================================================== */
export function registrarBaixaTanque(dados) {
  const user = getUser() || {};
  const filial = _resolveFilial(dados.filial);

  const agora = new Date().toISOString();
  const litrosNum = Number(dados.litros) || 0;
  const tanqueId = dados.tanqueId || 'diesel_s10';

  const tanques = listarTanques(filial);
  const idx = tanques.findIndex((t) => t.id === tanqueId);
  if (idx === -1) {
    throw new Error('Tanque não encontrado.');
  }

  const saldoAnterior = Number(tanques[idx].saldoAtual) || 0;
  const capacidade = Number(tanques[idx].capacidade) || 0;

  if (litrosNum <= 0) {
    throw new Error('Quantidade de litros deve ser maior que zero.');
  }

  if (litrosNum > saldoAnterior) {
    throw new Error(`Saldo insuficiente no ${tanques[idx].nome}. Disponível: ${saldoAnterior.toLocaleString('pt-BR')} L`);
  }

  const novoSaldo = Math.max(0, saldoAnterior - litrosNum);
  tanques[idx].saldoAtual = Math.round(novoSaldo * 100) / 100;
  const key = obterChaveTanquesFilial(filial);
  safeWrite(key, tanques);
  if (normalizarNomeFilial(filial) === 'Filial 1') {
    safeWrite(STORAGE_TANQUES, tanques);
  }

  const ehHerbicida = tanques[idx].tipo === 'herbicida' || tanqueId === 'herbicidas_venenos';
  const placaFormatada = formatarPlaca(dados.placa || '');

  const registro = {
    id: dados.id || `SD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tipoOperacao: 'baixa',
    tanqueId,
    tanqueNome: tanques[idx].nome,
    tipoCombustivel: tanques[idx].subtipo || tanques[idx].nome,
    litros: litrosNum,
    saldoAnterior: Math.round(saldoAnterior * 100) / 100,
    novoSaldo: Math.round(novoSaldo * 100) / 100,
    capacidade,
    motivo: String(dados.motivo || 'Saída / Baixa do Tanque').trim(),
    destino: String(dados.destino || '').trim(),
    placa: placaFormatada,
    km: Number(dados.km) || 0,
    motorista: String(dados.motorista || '').trim(),
    colaborador: String(dados.colaborador || dados.responsavel || user.name || user.nome || 'Operador').trim(),
    responsavel: String(dados.responsavel || user.name || user.nome || 'Operador').trim(),
    observacao: String(dados.observacao || '').trim(),
    filial,
    data: dados.data || agora.slice(0, 10),
    hora: dados.hora || agora.slice(11, 16),
    createdAt: agora,
  };

  if (ehHerbicida) {
    const aplicacoes = safeRead(STORAGE_APLICACOES, []);
    aplicacoes.unshift({
      ...registro,
      produto: tanques[idx].subtipo || 'Herbicida / Defensivo',
      setorTalhao: dados.destino || dados.motivo || 'Geral',
      alvoPraga: dados.motivo || 'Controle / Aplicação',
      aplicador: registro.responsavel,
    });
    safeWrite(STORAGE_APLICACOES, aplicacoes);
  } else {
    const abastecimentos = safeRead(STORAGE_ABASTECIMENTOS, []);
    abastecimentos.unshift(registro);
    safeWrite(STORAGE_ABASTECIMENTOS, abastecimentos);
  }

  logEvent('COMBUSTIVEL_BAIXA_REGISTRADA', {
    baixaId: registro.id,
    tanqueId: registro.tanqueId,
    litros: registro.litros,
    motivo: registro.motivo,
    placa: registro.placa,
    filial,
  });

  try {
    sendTelegramEvent(
      `📉 *Baixa no Tanque de Combustível / Insumo*\n` +
      `🏢 *Filial:* ${filial}\n` +
      `🛢️ *Tanque:* ${registro.tanqueNome}\n` +
      `🔻 *Litros Retirados:* -${registro.litros} L\n` +
      `📋 *Motivo / Destino:* ${registro.motivo}${registro.placa ? ` (Veículo: ${registro.placa})` : ''}\n` +
      `📉 *Novo Nível do Tanque:* ${registro.novoSaldo} L / ${registro.capacidade} L\n` +
      `👤 *Responsável:* ${registro.responsavel}`
    );
  } catch (_) {}

  return registro;
}

/* ========================================================
   REQUISIÇÕES DE FROTA (ABASTECIMENTO, MANUTENÇÃO, TROCA DE ÓLEO)
======================================================== */
export function listarRequisicoesFrota(filialParam = null) {
  const todas = safeRead(STORAGE_REQUISICOES, []);
  if (!filialParam || String(filialParam).toLowerCase() === 'todas') {
    return todas;
  }
  const alvo = normalizarNomeFilial(filialParam).toLowerCase();
  return todas.filter(
    (r) => normalizarNomeFilial(r.filial || 'Filial 1').toLowerCase() === alvo
  );
}

export function gerarProximoNumeroRequisicaoFrota() {
  const todas = safeRead(STORAGE_REQUISICOES, []);
  const ano = new Date().getFullYear();
  const regex = new RegExp(`REQ-${ano}-(\\d+)`, 'i');
  let maxSeq = 0;
  todas.forEach((r) => {
    const m = String(r?.numero || '').match(regex);
    if (m && m[1]) {
      const n = parseInt(m[1], 10) || 0;
      if (n > maxSeq) maxSeq = n;
    }
  });
  return `REQ-${ano}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export function salvarRequisicaoFrota(registro) {
  const todas = safeRead(STORAGE_REQUISICOES, []);
  const novo = {
    ...registro,
    id: registro.id || `req_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    numero: registro.numero || gerarProximoNumeroRequisicaoFrota(),
    status: registro.status || 'ABERTA',
    filial: normalizarNomeFilial(registro.filial || _resolveFilial()),
    createdAt: registro.createdAt || new Date().toISOString(),
  };
  const novaLista = [novo, ...todas];
  safeWrite(STORAGE_REQUISICOES, novaLista);
  try {
    window.dispatchEvent(new CustomEvent('jsa:requisicoes_combustivel_atualizadas', { detail: novaLista }));
  } catch (_) {}
  return novo;
}

export function validarRequisicaoFrota(numeroProtocolo, tiposPermitidos = []) {
  const codigo = String(numeroProtocolo || '').trim().toUpperCase();
  if (!codigo) {
    return {
      valida: false,
      erro: 'Informe ou selecione o número da Requisição (ex: REQ-2026-0001).',
    };
  }

  const todas = safeRead(STORAGE_REQUISICOES, []);
  const req = todas.find(
    (r) =>
      String(r?.numero || '').trim().toUpperCase() === codigo ||
      String(r?.id || '').trim().toUpperCase() === codigo
  );

  if (!req) {
    return {
      valida: false,
      erro: `Requisição "${codigo}" não encontrada. Emita uma requisição válida antes de prosseguir.`,
    };
  }

  if (String(req.status || '').toUpperCase() === 'UTILIZADA') {
    return {
      valida: false,
      erro: `A requisição ${req.numero} já foi utilizada anteriormente (${req.utilizadaEm ? new Date(req.utilizadaEm).toLocaleString('pt-BR') : 'baixa concluída'}).`,
    };
  }

  if (Array.isArray(tiposPermitidos) && tiposPermitidos.length > 0) {
    const tipoReq = String(req.tipo || '').toLowerCase();
    const permitidos = tiposPermitidos.map((t) => String(t).toLowerCase());
    if (!permitidos.includes(tipoReq)) {
      return {
        valida: false,
        erro: `A requisição ${req.numero} é do tipo "${req.tipoTitulo || req.tipo}", incompatível com esta operação.`,
      };
    }
  }

  return { valida: true, requisicao: req };
}

export function marcarRequisicaoUtilizada(numeroOuId, { origem = 'Sistema', registroId = '' } = {}) {
  const codigo = String(numeroOuId || '').trim().toUpperCase();
  if (!codigo) return null;

  const user = getUser() || {};
  const todas = safeRead(STORAGE_REQUISICOES, []);
  let atualizada = null;

  const novaLista = todas.map((r) => {
    const match =
      String(r?.numero || '').trim().toUpperCase() === codigo ||
      String(r?.id || '').trim().toUpperCase() === codigo;
    if (!match) return r;
    atualizada = {
      ...r,
      status: 'UTILIZADA',
      utilizadaEm: new Date().toISOString(),
      utilizadaPor: user.name || user.nome || user.username || 'Operador',
      utilizadaOrigem: origem,
      registroVinculadoId: registroId || r.registroVinculadoId || '',
    };
    return atualizada;
  });

  if (atualizada) {
    safeWrite(STORAGE_REQUISICOES, novaLista);
    try {
      window.dispatchEvent(new CustomEvent('jsa:requisicoes_combustivel_atualizadas', { detail: novaLista }));
    } catch (_) {}
  }

  return atualizada;
}

export function excluirRequisicaoFrota(id) {
  const todas = safeRead(STORAGE_REQUISICOES, []);
  const alvo = todas.find((r) => String(r.id) === String(id));
  const novaLista = todas.filter((r) => String(r.id) !== String(id));
  safeWrite(STORAGE_REQUISICOES, novaLista);
  try {
    window.dispatchEvent(new CustomEvent('jsa:requisicoes_combustivel_atualizadas', { detail: novaLista }));
  } catch (_) {}
  if (alvo) {
    logEvent('COMBUSTIVEL_REQUISICAO_EXCLUIDA', {
      id: alvo.id,
      numero: alvo.numero,
      tipo: alvo.tipo,
      placa: alvo.placa,
      filial: alvo.filial,
    });
  }
  return true;
}
