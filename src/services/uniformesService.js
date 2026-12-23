// src/services/uniformesService.js
import { api } from '../api/client';
import { getUser } from '../auth/auth';
import { ehFilialCompartilhadaUniformes, normalizarNomeFilial } from '../utils/filialUtils';

const STORAGE_ESTOQUE_KEY = 'jsa_uniformes_estoque';
const STORAGE_MOV_KEY = 'jsa_uniformes_movimentacoes';
const STORAGE_CUSTOM_DEPS_KEY = 'jsa_uniformes_custom_departamentos';
const STORAGE_RASCUNHOS_ENTREGA_KEY = 'jsa_uniformes_rascunhos_entrega';
const STORAGE_ENVIOS_KEY = 'jsa_uniformes_envios_massa';
const STORAGE_SEQUENCIA_PROTOCOLOS_KEY = 'jsa_uniformes_seq_protocolo';
const STORAGE_SEQUENCIA_REGISTROS_KEY = 'jsa_uniformes_seq_registro';
const STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY = 'jsa_uniformes_fichas_protocolos';
const STORAGE_FICHAS_IMPRESSAS_KEY = 'jsa_uniformes_fichas_impressas';

let uniformesChannel = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    uniformesChannel = new BroadcastChannel('jsa_uniformes_channel');
  }
} catch (_) {}

function notificarMudancaEnvios(tipo, dados = {}) {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mudanca-envios-uniformes', { detail: { tipo, ...dados } }));
      if (tipo === 'NOVO_ENVIO') {
        window.dispatchEvent(new CustomEvent('novo-envio-uniformes', { detail: dados }));
      } else if (tipo === 'ENVIO_RECEBIDO') {
        window.dispatchEvent(new CustomEvent('envio-uniformes-recebido', { detail: dados }));
      }
      if (uniformesChannel) {
        uniformesChannel.postMessage({ tipo, ...dados, timestamp: Date.now() });
      }
    }
  } catch (_) {}
}

/**
 * Extrai uma chave única para o colaborador (CPF, matrícula ou nome normalizado)
 */
export function extrairChaveColaborador(dados) {
  if (!dados) return `colab_${Date.now()}`;
  if (typeof dados === 'string') {
    const limpo = dados.trim().toLowerCase();
    const apenasNum = limpo.replace(/\D/g, '');
    if (apenasNum.length >= 6) return `cpf_${apenasNum}`;
    return `nome_${limpo}`;
  }
  const rawCpf = String(dados.cpf || '').replace(/\D/g, '');
  if (rawCpf && rawCpf.length >= 6) return `cpf_${rawCpf}`;
  const mat = String(dados.matricula || '').trim().toLowerCase();
  const nome = String(dados.colaborador || dados.nome || '').trim().toLowerCase();
  if (mat && nome) return `mat_${mat}_${nome}`;
  if (nome) return `nome_${nome}`;
  return `colab_${Date.now()}`;
}

/**
 * Gera ou recupera o protocolo sequencial da Ficha de Uniforme do colaborador.
 * Formato oficial: FU-2026-00001, FU-2026-00002...
 * Quando ocorrer a mudança do ano (ex: 2027), a contagem do novo ano inicia em FU-2027-00001.
 */
export function gerarOuObterProtocoloFicha(colaboradorParam, anoParam = null) {
  const chaveColab = extrairChaveColaborador(colaboradorParam);
  const mapaProtocolos = safeRead(STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY) || {};

  // Se o colaborador já possui uma Ficha com Protocolo definitivo registrado, mantém o mesmo protocolo!
  if (mapaProtocolos[chaveColab]) {
    return mapaProtocolos[chaveColab];
  }

  // Define o ano base (2026, 2027, etc.)
  let ano = anoParam;
  if (!ano) {
    if (typeof colaboradorParam === 'object' && colaboradorParam?.created_at) {
      ano = new Date(colaboradorParam.created_at).getFullYear();
    } else if (typeof colaboradorParam === 'object' && colaboradorParam?.data) {
      ano = new Date(colaboradorParam.data).getFullYear();
    }
  }
  if (!ano || isNaN(ano)) {
    ano = new Date().getFullYear();
  }

  const storageKeyAno = `${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`;
  const pisos = obterPisosLocaisProtocolos(ano);
  let seqAtual = Math.max(0, pisos.maxFu || 0);
  try {
    const raw = localStorage.getItem(storageKeyAno);
    if (raw) seqAtual = Math.max(seqAtual, parseInt(raw, 10) || 0);
  } catch (_) {}

  seqAtual += 1;
  try {
    localStorage.setItem(storageKeyAno, String(seqAtual));
    const keyReg = `${STORAGE_SEQUENCIA_REGISTROS_KEY}_${ano}`;
    const regAtual = parseInt(localStorage.getItem(keyReg) || '0', 10) || 0;
    if (seqAtual > regAtual) {
      localStorage.setItem(keyReg, String(seqAtual));
    }
  } catch (_) {}

  const seqFormatado = String(seqAtual).padStart(5, '0');
  const novoProtocolo = `FU-${ano}-${seqFormatado}`;

  mapaProtocolos[chaveColab] = novoProtocolo;
  safeWrite(STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY, mapaProtocolos);

  return novoProtocolo;
}

/**
 * Consulta o protocolo do colaborador ou pré-visualiza o próximo número a ser gerado
 */
export function consultarProtocoloColaborador(colaboradorParam, anoParam = null) {
  const chaveColab = extrairChaveColaborador(colaboradorParam);
  const mapaProtocolos = safeRead(STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY) || {};

  if (mapaProtocolos[chaveColab]) {
    return {
      protocolo: mapaProtocolos[chaveColab],
      isNovo: false,
    };
  }

  const ano = anoParam || new Date().getFullYear();
  const storageKeyAno = `${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`;
  const pisos = obterPisosLocaisProtocolos(ano);
  let seqAtual = Math.max(0, pisos.maxFu || 0);
  try {
    const raw = localStorage.getItem(storageKeyAno);
    if (raw) seqAtual = Math.max(seqAtual, parseInt(raw, 10) || 0);
  } catch (_) {}

  const proximoSeq = seqAtual + 1;
  return {
    protocolo: `FU-${ano}-${String(proximoSeq).padStart(5, '0')}`,
    isNovo: true,
  };
}

export const DEPARTAMENTOS_PADRAO = [
  'Açougue',
  'Administrativo',
  'Confeitaria',
  'Cozinha',
  'Deposito',
  'Fiscal de Caixa',
  'Frios',
  'Hortifruti',
  'Lanchonete',
  'Limpeza',
  'Manutenção/Elétrica',
  'Mercearia',
  'Operador(a) de Caixa',
  'Pacote',
  'Padaria',
  'Prevenção de Perdas',
  'Recebimento',
  'TI',
];

// Retorna todos os departamentos unificados em ordem alfabética (padrão + cadastrados dinamicamente sem o "Outro")
export function getListaDepartamentos() {
  const custom = safeRead(STORAGE_CUSTOM_DEPS_KEY);
  const unicos = new Set([...DEPARTAMENTOS_PADRAO, ...custom]);
  unicos.delete('Outro');
  unicos.delete('outro');
  return Array.from(unicos).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
}

// Cadastra um novo departamento no sistema
export function cadastrarNovoDepartamento(nomeDepartamento) {
  const nomeLimpo = String(nomeDepartamento || '').trim();
  if (!nomeLimpo || nomeLimpo.toLowerCase() === 'outro') return null;

  const custom = safeRead(STORAGE_CUSTOM_DEPS_KEY);
  if (!custom.includes(nomeLimpo) && !DEPARTAMENTOS_PADRAO.includes(nomeLimpo)) {
    custom.push(nomeLimpo);
    safeWrite(STORAGE_CUSTOM_DEPS_KEY, custom);
  }
  return nomeLimpo;
}

export const TAMANHOS_PADRAO = [
  'PP',
  'P',
  'M',
  'G',
  'GG',
  'XG',
  'XGG',
  'EXG',
  '36',
  '38',
  '40',
  '42',
  '44',
  '46',
  '48',
  '50',
  '52',
  '54',
  'Único',
];

// Boné é item/tamanho exclusivo para os setores de Frios e Açougue
export function getTamanhosPorDepartamento(departamento) {
  const dep = String(departamento || '').trim().toLowerCase();
  const permiteBone = dep === 'frios' || dep === 'açougue' || dep === 'acougue';

  if (permiteBone) {
    return ['Boné (Único)', ...TAMANHOS_PADRAO];
  }
  return TAMANHOS_PADRAO;
}

export const FABRICANTES_PADRAO = ['Jucicler', 'Stamp', 'Outro'];

function safeRead(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function safeWrite(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn(`Erro ao salvar no storage (${key}):`, e);
  }
}

// Lista Estoque Consolidado de Uniformes (com filtro opcional de filial)
export async function listarEstoqueUniformes(filial) {
  try {
    const filialApi =
      filial && filial !== 'Todas' && filial !== 'TODAS'
        ? (ehFilialCompartilhadaUniformes(filial) ? 'Filial 1' : normalizarNomeFilial(filial))
        : undefined;
    const params = filialApi ? { filial: filialApi } : {};
    const res = await api.get('/uniformes/estoque', { params });
    if (Array.isArray(res.data)) {
      safeWrite(STORAGE_ESTOQUE_KEY, res.data);
      return res.data;
    }
  } catch (err) {
    console.warn('[Uniformes Service] Falha na API de Estoque, usando cache:', err.message);
  }
  const cached = safeRead(STORAGE_ESTOQUE_KEY);
  if (filial && filial !== 'Todas' && filial !== 'TODAS') {
    const alvo = normalizarNomeFilial(filial);
    if (ehFilialCompartilhadaUniformes(alvo)) {
      return cached.filter((i) => ehFilialCompartilhadaUniformes(i.filial || 'Filial 1'));
    }
    return cached.filter((i) => normalizarNomeFilial(i.filial || '') === alvo);
  }
  return cached;
}

// Lista Histórico de Movimentações (com filtro opcional de filial)
export async function listarMovimentacoesUniformes(filial) {
  try {
    const filialApi =
      filial && filial !== 'Todas' && filial !== 'TODAS'
        ? (ehFilialCompartilhadaUniformes(filial) ? 'Filial 1' : normalizarNomeFilial(filial))
        : undefined;
    const params = filialApi ? { filial: filialApi } : {};
    const res = await api.get('/uniformes/movimentacoes', { params });
    if (Array.isArray(res.data)) {
      safeWrite(STORAGE_MOV_KEY, res.data);
      return res.data;
    }
  } catch (err) {
    console.warn('[Uniformes Service] Falha na API de Movimentações, usando cache:', err.message);
  }
  const cached = safeRead(STORAGE_MOV_KEY);
  if (filial && filial !== 'Todas' && filial !== 'TODAS') {
    const alvo = normalizarNomeFilial(filial);
    if (ehFilialCompartilhadaUniformes(alvo)) {
      return cached.filter((m) => ehFilialCompartilhadaUniformes(m.filial || 'Filial 1'));
    }
    return cached.filter((m) => normalizarNomeFilial(m.filial || '') === alvo);
  }
  return cached;
}

// Cadastra Entrada de Uniformes
export async function cadastrarEntradaUniforme(dados) {
  const user = getUser();
  const responsavel = user?.name || user?.nome || user?.email || 'Operador';
  const filialOperador = normalizarNomeFilial(user?.filial || 'Filial 1');
  const filialNome = dados.filial && !String(dados.filial).toLowerCase().includes('branco')
    ? normalizarNomeFilial(dados.filial)
    : filialOperador;

  const anoAtual = new Date().getFullYear();
  let protocoloEntrada = String(dados.protocoloFicha || dados.protocolo || '').trim();
  if (!protocoloEntrada) {
    const { maxFu } = obterPisosLocaisProtocolos(anoAtual);
    const prox = maxFu + 1;
    protocoloEntrada = `FU-${anoAtual}-${String(prox).padStart(5, '0')}`;
    try {
      localStorage.setItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${anoAtual}`, String(prox));
      const keyReg = `${STORAGE_SEQUENCIA_REGISTROS_KEY}_${anoAtual}`;
      const regAtual = parseInt(localStorage.getItem(keyReg) || '0', 10) || 0;
      if (prox > regAtual) localStorage.setItem(keyReg, String(prox));
    } catch (_) {}
  }

  const payload = {
    filial: filialNome,
    filialUsuario: filialOperador,
    departamento: dados.departamento,
    tamanho: dados.tamanho,
    quantidade: parseInt(dados.quantidade, 10),
    estado: dados.estado || 'Novo',
    fabricante: dados.fabricante || 'Jucicler',
    responsavel,
    observacoes: dados.observacoes || '',
    protocolo: protocoloEntrada,
    protocoloFicha: protocoloEntrada,
  };

  // Atualização otimista no cache local
  const movs = safeRead(STORAGE_MOV_KEY);
  const novaMov = {
    id: Date.now(),
    tipo: 'ENTRADA',
    ...payload,
    created_at: new Date().toISOString(),
  };
  movs.unshift(novaMov);
  safeWrite(STORAGE_MOV_KEY, movs);

  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('uniformes_movimentacao_realizada', { detail: novaMov }));
    }
  } catch (_) {}

  // Atualiza estoque local levando em conta a filial e o cluster compartilhado
  const estoque = safeRead(STORAGE_ESTOQUE_KEY);
  const ehComp = ehFilialCompartilhadaUniformes(filialNome);
  const idx = estoque.findIndex(
    (item) =>
      item.departamento === payload.departamento &&
      item.tamanho === payload.tamanho &&
      (ehComp ? ehFilialCompartilhadaUniformes(item.filial || 'Filial 1') : (item.filial || 'Filial 1') === filialNome)
  );

  const isNovo = payload.estado === 'Novo';
  if (idx !== -1) {
    estoque[idx] = {
      ...estoque[idx],
      estado_novo_qtd: (estoque[idx].estado_novo_qtd || 0) + (isNovo ? payload.quantidade : 0),
      estado_usado_qtd: (estoque[idx].estado_usado_qtd || 0) + (isNovo ? 0 : payload.quantidade),
      total_qtd: (estoque[idx].total_qtd || 0) + payload.quantidade,
      fabricante_principal: payload.fabricante,
    };
  } else {
    estoque.push({
      id: Date.now(),
      filial: ehComp ? 'Filial 1' : filialNome,
      departamento: payload.departamento,
      tamanho: payload.tamanho,
      estado_novo_qtd: isNovo ? payload.quantidade : 0,
      estado_usado_qtd: isNovo ? 0 : payload.quantidade,
      total_qtd: payload.quantidade,
      fabricante_principal: payload.fabricante,
    });
  }
  safeWrite(STORAGE_ESTOQUE_KEY, estoque);

  // Envia ao MySQL
  try {
    const res = await api.post('/uniformes/entrada', payload);
    return res.data;
  } catch (err) {
    console.warn('[Uniformes Service] Entrada gravada offline:', err.message);
    return { success: true, offline: true };
  }
}

// Cadastra Saída / Entrega de Uniformes
export async function cadastrarSaidaUniforme(dados) {
  const user = getUser();
  const responsavel = user?.name || user?.nome || user?.email || 'Operador';
  const filialOperador = normalizarNomeFilial(user?.filial || 'Filial 1');
  const filialNome = dados.filial && !String(dados.filial).toLowerCase().includes('branco')
    ? normalizarNomeFilial(dados.filial)
    : filialOperador;

  // Se houver colaborador/nome, assegura a atribuição ou reutilização do protocolo da ficha;
  // caso contrário (baixa/descarte/saída avulsa), avança a sequência global validada
  const nomeColab = (dados.colaborador || dados.nome || '').trim();
  const anoAtual = new Date().getFullYear();
  let protocoloFicha = String(dados.protocoloFicha || dados.protocolo || '').trim();
  if (!protocoloFicha && nomeColab) {
    protocoloFicha = gerarOuObterProtocoloFicha(dados);
  } else if (!protocoloFicha) {
    const { maxFu } = obterPisosLocaisProtocolos(anoAtual);
    const prox = maxFu + 1;
    protocoloFicha = `FU-${anoAtual}-${String(prox).padStart(5, '0')}`;
    try {
      localStorage.setItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${anoAtual}`, String(prox));
      const keyReg = `${STORAGE_SEQUENCIA_REGISTROS_KEY}_${anoAtual}`;
      const regAtual = parseInt(localStorage.getItem(keyReg) || '0', 10) || 0;
      if (prox > regAtual) localStorage.setItem(keyReg, String(prox));
    } catch (_) {}
  } else {
    // Se já veio com protocolo explícito, sincroniza piso local caso seja maior
    const mFu = protocoloFicha.match(new RegExp(`FU-${anoAtual}-(\\d+)`, 'i'));
    if (mFu && mFu[1]) {
      const val = parseInt(mFu[1], 10) || 0;
      try {
        const keyFu = `${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${anoAtual}`;
        const keyReg = `${STORAGE_SEQUENCIA_REGISTROS_KEY}_${anoAtual}`;
        const curFu = parseInt(localStorage.getItem(keyFu) || '0', 10) || 0;
        const curReg = parseInt(localStorage.getItem(keyReg) || '0', 10) || 0;
        if (val > curFu) localStorage.setItem(keyFu, String(val));
        if (val > curReg) localStorage.setItem(keyReg, String(val));
      } catch (_) {}
    }
  }

  const payload = {
    filial: dados.filial || filialOperador,
    filialUsuario: filialOperador,
    departamento: dados.departamento,
    tamanho: dados.tamanho,
    quantidade: parseInt(dados.quantidade, 10),
    estado: dados.estado || 'Novo',
    colaborador: nomeColab,
    cpf: dados.cpf || '',
    matricula: dados.matricula || '',
    funcao: dados.funcao || '',
    trocaDevolucao: !!dados.trocaDevolucao,
    responsavel,
    observacoes: dados.observacoes || (dados.trocaDevolucao ? 'Troca com devolução do usado' : 'Retirada regular'),
    assinatura: dados.assinatura || '',
    protocoloFicha,
    protocolo: protocoloFicha,
    informativoManual: dados.informativoManual || '',
    recolheuVelho: dados.recolheuVelho !== undefined ? dados.recolheuVelho : true,
    isTroca: Boolean(dados.isTroca || dados.trocaDevolucao),
    trocaSemDevolucao: Boolean(dados.trocaSemDevolucao),
    motivoNaoDevolucao: dados.motivoNaoDevolucao || '',
  };

  // Atualização otimista no cache local
  const movs = safeRead(STORAGE_MOV_KEY);
  const novaMov = {
    id: Date.now(),
    tipo: 'SAIDA',
    ...payload,
    created_at: new Date().toISOString(),
  };
  movs.unshift(novaMov);
  safeWrite(STORAGE_MOV_KEY, movs);

  // Dispara evento em tempo real para sincronização imediata de fichas e componentes
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('uniformes_movimentacao_realizada', { detail: novaMov }));
      window.dispatchEvent(new CustomEvent('mudanca-movimentacoes-uniformes', { detail: novaMov }));
    }
  } catch (_) {}

  // Subtrai do estoque local levando em conta a filial e o cluster compartilhado
  const estoque = safeRead(STORAGE_ESTOQUE_KEY);
  const ehComp = ehFilialCompartilhadaUniformes(filialNome);
  const isNovo = payload.estado === 'Novo';

  let idx = -1;
  const tamLimpo = String(payload.tamanho || '').trim();
  if (tamLimpo && tamLimpo !== 'Em branco (À caneta)') {
    idx = estoque.findIndex(
      (item) =>
        item.departamento === payload.departamento &&
        item.tamanho === tamLimpo &&
        (ehComp ? ehFilialCompartilhadaUniformes(item.filial || 'Filial 1') : (item.filial || 'Filial 1') === filialNome)
    );
  }
  if (idx === -1) {
    // Se tamanho estiver em branco, busca qualquer item do setor com saldo disponível
    idx = estoque.findIndex(
      (item) =>
        item.departamento === payload.departamento &&
        (ehComp ? ehFilialCompartilhadaUniformes(item.filial || 'Filial 1') : (item.filial || 'Filial 1') === filialNome) &&
        ((isNovo ? Number(item.estado_novo_qtd || 0) : Number(item.estado_usado_qtd || 0)) > 0)
    );
  }
  if (idx === -1) {
    // Busca em todo o departamento caso não ache na filial específica
    idx = estoque.findIndex(
      (item) =>
        item.departamento === payload.departamento &&
        ((isNovo ? Number(item.estado_novo_qtd || 0) : Number(item.estado_usado_qtd || 0)) > 0)
    );
  }

  if (idx !== -1) {
    estoque[idx] = {
      ...estoque[idx],
      estado_novo_qtd: Math.max(0, (estoque[idx].estado_novo_qtd || 0) - (isNovo ? payload.quantidade : 0)),
      estado_usado_qtd: Math.max(0, (estoque[idx].estado_usado_qtd || 0) - (isNovo ? 0 : payload.quantidade)),
      total_qtd: Math.max(0, (estoque[idx].total_qtd || 0) - payload.quantidade),
    };
    safeWrite(STORAGE_ESTOQUE_KEY, estoque);
  }

  try {
    const res = await api.post('/uniformes/saida', payload);
    return res.data;
  } catch (err) {
    console.warn('[Uniformes Service] Saída gravada offline:', err.message);
    return { success: true, offline: true };
  }
}

// Excluir movimentação
export async function excluirMovimentacaoUniforme(id) {
  try {
    await api.delete(`/uniformes/movimentacoes/${id}`);
  } catch (err) {
    console.warn('[Uniformes Service] Erro ao excluir movimentação:', err.message);
  }
}

// ==========================================
// GESTÃO DE ENVIOS EM MASSA ENTRE FILIAIS
// ==========================================

// Calcula o maior número sequencial local já existente para FU e Unifi no ano
function obterPisosLocaisProtocolos(ano = new Date().getFullYear()) {
  let maxFu = 0;
  let maxUnifi = 0;
  const regexFu = new RegExp(`FU-${ano}-(\\d+)`, 'i');
  const regexUnifi = new RegExp(`(?:Unifi|ENV)-${ano}-(\\d+)`, 'i');

  const extrairAno = (item) => {
    const raw = item?.created_at || item?.data || item?.dataEnvio || item?.impressoEm || item?.impresso_em;
    if (!raw) return ano;
    const d = new Date(raw);
    return isNaN(d.getTime()) ? ano : d.getFullYear();
  };

  try {
    const rawFu = localStorage.getItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`);
    if (rawFu) maxFu = Math.max(maxFu, parseInt(rawFu, 10) || 0);
  } catch (_) {}

  try {
    const rawUnifi = localStorage.getItem(`${STORAGE_SEQUENCIA_REGISTROS_KEY}_${ano}`);
    if (rawUnifi) maxUnifi = Math.max(maxUnifi, parseInt(rawUnifi, 10) || 0);
  } catch (_) {}

  const mapa = safeRead(STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY) || {};
  Object.values(mapa).forEach((p) => {
    const m = String(p || '').match(regexFu);
    if (m && m[1]) maxFu = Math.max(maxFu, parseInt(m[1], 10) || 0);
  });

  const envios = Array.isArray(safeRead(STORAGE_ENVIOS_KEY)) ? safeRead(STORAGE_ENVIOS_KEY) : [];
  const movs = Array.isArray(safeRead(STORAGE_MOV_KEY)) ? safeRead(STORAGE_MOV_KEY) : [];
  const fichasImpressas = Array.isArray(safeRead(STORAGE_FICHAS_IMPRESSAS_KEY))
    ? safeRead(STORAGE_FICHAS_IMPRESSAS_KEY)
    : [];

  [...envios, ...movs, ...fichasImpressas].forEach((item) => {
    const textos = [
      item?.protocolo,
      item?.protocoloFicha,
      item?.codigoRegistro,
      item?.codigo_registro,
      item?.numeroEnvio,
      item?.numero,
      item?.id,
      item?.observacoes,
    ];
    textos.forEach((t) => {
      if (!t) return;
      const mFu = String(t).match(regexFu);
      if (mFu && mFu[1]) maxFu = Math.max(maxFu, parseInt(mFu[1], 10) || 0);
      const mUn = String(t).match(regexUnifi);
      if (mUn && mUn[1]) maxUnifi = Math.max(maxUnifi, parseInt(mUn[1], 10) || 0);
    });
  });

  // Valida também o volume real de movimentações, envios e fichas impressas do ano
  // (para continuar a sequência corretamente após movimentações históricas sem protocolo explícito)
  const totalMovsAno = movs.filter((m) => extrairAno(m) === ano).length;
  const totalEnviosAno = envios.filter((e) => extrairAno(e) === ano).length;
  const totalFichasImpAno = fichasImpressas.filter((f) => extrairAno(f) === ano).length;

  maxFu = Math.max(maxFu, totalMovsAno, totalFichasImpAno);
  maxUnifi = Math.max(maxUnifi, totalMovsAno, totalEnviosAno, totalFichasImpAno);

  return { maxFu, maxUnifi };
}

// Consulta o próximo número de protocolo global (preview sem incrementar) sincronizado com o banco para TODAS as filiais
export async function consultarProximoProtocoloUniforme() {
  const ano = new Date().getFullYear();
  const { maxFu, maxUnifi } = obterPisosLocaisProtocolos(ano);

  try {
    const res = await api.get('/uniformes/protocolos/atual', {
      params: { ano, pisoLocalFu: maxFu, pisoLocalUnifi: maxUnifi },
    });
    if (res.data?.success) {
      // Sincroniza piso local com o contador global do banco (único para todas as filiais)
      try {
        const atualFu = Math.max(maxFu, Number(res.data.atualFu) || 0);
        const atualUnifi = Math.max(maxUnifi, Number(res.data.atualUnifi) || 0);
        localStorage.setItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`, String(atualFu));
        localStorage.setItem(`${STORAGE_SEQUENCIA_REGISTROS_KEY}_${ano}`, String(atualUnifi));
      } catch (_) {}

      return {
        ano,
        atualFu: Number(res.data.atualFu) || 0,
        atualUnifi: Number(res.data.atualUnifi) || 0,
        proximoProtocoloFicha: res.data.proximoProtocoloFicha,
        proximoCodigoRegistro: res.data.proximoCodigoRegistro,
        proximoSeqFu: res.data.proximoSeqFu,
        proximoSeqUnifi: res.data.proximoSeqUnifi,
      };
    }
  } catch (_) {}

  const proxFu = maxFu + 1;
  const proxUnifi = maxUnifi + 1;
  return {
    ano,
    atualFu: maxFu,
    atualUnifi: maxUnifi,
    proximoProtocoloFicha: `FU-${ano}-${String(proxFu).padStart(5, '0')}`,
    proximoCodigoRegistro: `Unifi-${ano}-${String(proxUnifi).padStart(4, '0')}`,
    proximoSeqFu: proxFu,
    proximoSeqUnifi: proxUnifi,
  };
}

// Reserva e incrementa a sequência oficial de protocolo no MySQL + localStorage (para impressão de fichas em branco)
export async function reservarProximoProtocoloUniforme(tipoFicha = 'FICHA_IMPRESSA') {
  const ano = new Date().getFullYear();
  const { maxFu, maxUnifi } = obterPisosLocaisProtocolos(ano);

  try {
    const res = await api.post('/uniformes/protocolos/proximo', {
      ano,
      pisoLocalFu: maxFu,
      pisoLocalUnifi: maxUnifi,
      tipo: tipoFicha,
    });
    if (res.data?.success) {
      try {
        localStorage.setItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`, String(res.data.seqFu));
        localStorage.setItem(`${STORAGE_SEQUENCIA_REGISTROS_KEY}_${ano}`, String(res.data.seqUnifi));
      } catch (_) {}
      return {
        ano,
        seqFu: res.data.seqFu,
        seqUnifi: res.data.seqUnifi,
        protocoloFicha: res.data.protocoloFicha,
        codigoRegistro: res.data.codigoRegistro,
      };
    }
  } catch (err) {
    console.warn('[Uniformes Service] Reserva de protocolo offline:', err?.message);
  }

  const novoFu = maxFu + 1;
  const novoUnifi = maxUnifi + 1;
  try {
    localStorage.setItem(`${STORAGE_SEQUENCIA_PROTOCOLOS_KEY}_${ano}`, String(novoFu));
    localStorage.setItem(`${STORAGE_SEQUENCIA_REGISTROS_KEY}_${ano}`, String(novoUnifi));
  } catch (_) {}

  return {
    ano,
    seqFu: novoFu,
    seqUnifi: novoUnifi,
    protocoloFicha: `FU-${ano}-${String(novoFu).padStart(5, '0')}`,
    codigoRegistro: `Unifi-${ano}-${String(novoUnifi).padStart(4, '0')}`,
  };
}

// Gera próximo número oficial de registro de uniformes / envios (ex: Unifi-2026-0001)
export function gerarProximoNumeroUniforme() {
  const ano = new Date().getFullYear();
  const { maxUnifi } = obterPisosLocaisProtocolos(ano);
  const seq = String(maxUnifi + 1).padStart(4, '0');
  return `Unifi-${ano}-${seq}`;
}

// ==========================================
// CONTROLE DE FICHAS IMPRESSAS EM BRANCO
// (Lançamento posterior via QR Code ou Protocolo)
// ==========================================

export async function registrarFichaImpressaUniforme({ protocolo, codigoRegistro, tipo }) {
  const user = getUser() || {};
  const impressoPor = user?.name || user?.nome || user?.username || 'Operador';
  const filial = normalizarNomeFilial(user?.filial || 'Filial 1');
  const tipoNorm = String(tipo || 'ENTREGA').trim().toUpperCase();
  const protoLimpo = String(protocolo || '').trim();
  const regLimpo = String(codigoRegistro || protocolo || '').trim();

  const registroLocal = {
    protocolo: protoLimpo,
    codigoRegistro: regLimpo,
    tipo: tipoNorm,
    filial,
    status: 'PENDENTE',
    impressoPor,
    impressoEm: new Date().toISOString(),
  };

  // 1. Salva localmente na lista de fichas impressas
  const atuais = safeRead(STORAGE_FICHAS_IMPRESSAS_KEY) || [];
  const filtrados = atuais.filter(
    (f) => String(f.protocolo || '').toUpperCase() !== protoLimpo.toUpperCase()
  );
  filtrados.unshift(registroLocal);
  safeWrite(STORAGE_FICHAS_IMPRESSAS_KEY, filtrados.slice(0, 300));

  // 2. Cria automaticamente um RASCUNHO aguardando finalização (visível na filial / cluster 1,4,6 e no container ADMIN)
  const tipoRascunho =
    tipoNorm === 'ENTRADA'
      ? 'ENTRADA'
      : tipoNorm === 'BAIXA' || tipoNorm === 'DESCARTE'
        ? 'BAIXA'
        : tipoNorm === 'ENVIO' || tipoNorm === 'ENVIO_MASSA' || tipoNorm === 'TRANSFERENCIA'
          ? 'ENVIO_MASSA'
          : 'ENTREGA';

  const rotuloTipo =
    tipoRascunho === 'ENTRADA'
      ? 'Ficha Impressa • Cadastro/Entrada'
      : tipoRascunho === 'BAIXA'
        ? 'Ficha Impressa • Saída/Descarte'
        : tipoRascunho === 'ENVIO_MASSA'
          ? 'Ficha Impressa • Envio'
          : 'Ficha Impressa • Entrega';

  salvarRascunhoUniforme({
    id: `draft_ficha_${protoLimpo}`,
    tipo: tipoRascunho,
    identificador: `🖨️ ${protoLimpo} (${rotuloTipo})`,
    detalhes: `Aguardando preenchimento dos campos manuais • Reg: ${regLimpo}`,
    dados: {
      isFichaImpressa: true,
      protocolo: protoLimpo,
      codigoRegistro: regLimpo,
      tipoFichaImpressa: tipoNorm,
      filial: '',
      filialUsuario: filial,
      departamento: '',
      tamanho: '',
      estado: '',
      quantidade: '',
      nome: '',
      matricula: '',
      funcao: '',
      motivo: '',
      outroMotivoTexto: '',
      fabricante: '',
      outroFabricante: '',
      numeroEnvio: regLimpo,
      enviadoPor: '',
      quemIraReceber: '',
      funcaoRecebedor: '',
      motorista: '',
      observacoes: '',
      itens: [],
      criadoPor: impressoPor,
    },
  });

  // 3. Persiste no MySQL (uniformes_fichas_impressas)
  try {
    await api.post('/uniformes/fichas-impressas', registroLocal);
  } catch (err) {
    console.warn('[Uniformes Service] Ficha impressa registrada offline:', err?.message);
  }

  return registroLocal;
}

export async function listarFichasImpressasUniforme(status = 'PENDENTE') {
  const locais = safeRead(STORAGE_FICHAS_IMPRESSAS_KEY) || [];
  try {
    const res = await api.get('/uniformes/fichas-impressas', { params: { status } });
    if (Array.isArray(res.data)) {
      const map = new Map();
      locais.forEach((f) => map.set(String(f.protocolo || '').toUpperCase(), f));
      res.data.forEach((f) => map.set(String(f.protocolo || '').toUpperCase(), f));
      const mesclados = Array.from(map.values()).sort(
        (a, b) => new Date(b.impressoEm || 0) - new Date(a.impressoEm || 0)
      );
      safeWrite(STORAGE_FICHAS_IMPRESSAS_KEY, mesclados.slice(0, 300));
      return status === 'TODOS' ? mesclados : mesclados.filter((f) => f.status === status);
    }
  } catch (_) {}
  return status === 'TODOS' ? locais : locais.filter((f) => f.status === status);
}

export async function buscarFichaImpressaPorProtocolo(codigoBruto) {
  const codigo = String(codigoBruto || '').trim();
  if (!codigo) return { encontrado: false };

  // 1. Tenta buscar no MySQL (compartilhado entre todos os computadores/usuários)
  try {
    const res = await api.get(`/uniformes/fichas-impressas/${encodeURIComponent(codigo)}`);
    if (res.data?.encontrado && res.data?.ficha) {
      return { encontrado: true, ficha: res.data.ficha };
    }
  } catch (_) {}

  // 2. Fallback no storage local (jsa_uniformes_fichas_impressas)
  const codUpper = codigo.toUpperCase();
  const locais = safeRead(STORAGE_FICHAS_IMPRESSAS_KEY) || [];
  const localMatch = locais.find(
    (f) =>
      String(f.protocolo || '').toUpperCase() === codUpper ||
      String(f.codigoRegistro || '').toUpperCase() === codUpper
  );
  if (localMatch) {
    return { encontrado: true, ficha: localMatch };
  }

  // 3. Fallback no catálogo de documentos gerados do QR Code (jsa_documentos_gerados)
  try {
    const docs = JSON.parse(localStorage.getItem('jsa_documentos_gerados') || '[]');
    const docMatch = docs.find(
      (d) =>
        d.modulo === 'uniformes' &&
        (String(d.id || '').toUpperCase() === codUpper ||
          String(d.numero || '').toUpperCase() === codUpper ||
          String(d.extra?.protocolo || '').toUpperCase() === codUpper ||
          String(d.extra?.registro || '').toUpperCase() === codUpper)
    );
    if (docMatch) {
      const tRaw = String(docMatch.tipo || '').toLowerCase();
      const tipoMapeado =
        tRaw.includes('entrada') ? 'ENTRADA' :
        tRaw.includes('transf') || tRaw.includes('envio') ? 'ENVIO' :
        tRaw.includes('baixa') || tRaw.includes('descart') ? 'BAIXA' :
        'ENTREGA';
      return {
        encontrado: true,
        ficha: {
          protocolo: docMatch.extra?.protocolo || docMatch.id || codigo,
          codigoRegistro: docMatch.extra?.registro || docMatch.numero || docMatch.id || codigo,
          tipo: tipoMapeado,
          filial: docMatch.extra?.filial || 'Filial 1',
          status: 'PENDENTE',
          impressoPor: 'Operador',
          impressoEm: docMatch.dataEmissao || new Date().toISOString(),
        },
      };
    }
  } catch (_) {}

  return { encontrado: false };
}

export async function concluirFichaImpressaUniforme(codigo, dadosLancamento = null) {
  const cod = String(codigo || '').trim();
  if (!cod) return { success: false };

  const user = getUser() || {};
  const concluidoPor = user?.name || user?.nome || user?.username || 'Operador';
  const codUpper = cod.toUpperCase();

  // Atualiza cache local imediatamente
  const locais = safeRead(STORAGE_FICHAS_IMPRESSAS_KEY) || [];
  const atualizados = locais.map((f) => {
    if (
      String(f.protocolo || '').toUpperCase() === codUpper ||
      String(f.codigoRegistro || '').toUpperCase() === codUpper
    ) {
      return {
        ...f,
        status: 'CONCLUIDA',
        concluidoPor,
        concluidoEm: new Date().toISOString(),
      };
    }
    return f;
  });
  safeWrite(STORAGE_FICHAS_IMPRESSAS_KEY, atualizados);

  // Remove automaticamente o rascunho correspondente da ficha impressa (MySQL + localStorage)
  const rascunhosAtuais = listarTodosRascunhosUniformes();
  rascunhosAtuais.forEach((r) => {
    const idMatch = String(r.id || '').toUpperCase() === `DRAFT_FICHA_${codUpper}`;
    const protoMatch =
      String(r.dados?.protocolo || '').toUpperCase() === codUpper ||
      String(r.dados?.codigoRegistro || '').toUpperCase() === codUpper;
    if (idMatch || protoMatch) {
      excluirRascunhoUniforme(r.id);
    }
  });
  // Garante remoção no banco mesmo se não estava no cache local
  excluirRascunhoUniforme(`draft_ficha_${cod}`);

  try {
    await api.put(`/uniformes/fichas-impressas/${encodeURIComponent(cod)}/concluir`, {
      concluidoPor,
      dadosLancamento,
    });
  } catch (err) {
    console.warn('[Uniformes Service] Conclusão de ficha impressa offline:', err?.message);
  }

  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mudanca-fichas-impressas-uniformes', { detail: { codigo: cod } }));
    }
  } catch (_) {}

  return { success: true };
}

export function gerarProximoNumeroEnvio() {
  return gerarProximoNumeroUniforme();
}

// Lista envios de uniformes (com sincronização de API e storage local)
export async function listarEnviosUniformes(filtroFilialDestino = null) {
  let enviosLocais = safeRead(STORAGE_ENVIOS_KEY) || [];
  if (!Array.isArray(enviosLocais)) enviosLocais = [];

  try {
    const params = {};
    if (filtroFilialDestino && filtroFilialDestino !== 'Todas' && filtroFilialDestino !== 'TODAS') {
      params.filialDestino = ehFilialCompartilhadaUniformes(filtroFilialDestino)
        ? 'Filial 1'
        : normalizarNomeFilial(filtroFilialDestino);
    }
    const res = await api.get('/uniformes/envios', { params });
    if (Array.isArray(res.data) && res.data.length > 0) {
      const map = new Map();
      enviosLocais.forEach((e) => map.set(String(e.numeroEnvio || e.id), e));
      res.data.forEach((s) => {
        const key = String(s.numero_envio || s.id);
        const itens = typeof s.itens === 'string' ? JSON.parse(s.itens) : (s.itens || []);
        map.set(key, {
          id: s.id,
          numeroEnvio: s.numero_envio,
          filialOrigem: s.filial_origem,
          filialDestino: s.filial_destino,
          enviadoPor: s.enviado_por,
          quemIraReceber: s.quem_ira_receber,
          funcaoRecebedor: s.funcao_recebedor,
          motorista: s.motorista,
          totalPecas: s.total_pecas,
          itens,
          status: s.status,
          observacoes: s.observacoes,
          recebidoPor: s.recebido_por,
          recebidoEm: s.recebido_em,
          created_at: s.created_at,
          dataEnvio: s.created_at,
        });
      });
      enviosLocais = Array.from(map.values());
      safeWrite(STORAGE_ENVIOS_KEY, enviosLocais);
    }
  } catch (_) {}

  if (filtroFilialDestino && filtroFilialDestino !== 'Todas' && filtroFilialDestino !== 'TODAS') {
    const alvo = normalizarNomeFilial(filtroFilialDestino);
    if (ehFilialCompartilhadaUniformes(alvo)) {
      return enviosLocais.filter((e) => ehFilialCompartilhadaUniformes(e.filialDestino || ''));
    }
    return enviosLocais.filter((e) => normalizarNomeFilial(e.filialDestino || '') === alvo);
  }
  return enviosLocais;
}

// Lista apenas os envios que estão A CAMINHO para a filial de destino especificada
export function listarEnviosPendentes(filialDestino = null) {
  const envios = safeRead(STORAGE_ENVIOS_KEY) || [];
  const pendentes = envios.filter((e) => e.status === 'A_CAMINHO');
  if (filialDestino && filialDestino !== 'Todas' && filialDestino !== 'TODAS') {
    const alvo = normalizarNomeFilial(filialDestino);
    if (ehFilialCompartilhadaUniformes(alvo)) {
      return pendentes.filter((e) => ehFilialCompartilhadaUniformes(e.filialDestino || ''));
    }
    return pendentes.filter((e) => normalizarNomeFilial(e.filialDestino || '') === alvo);
  }
  return pendentes;
}

// Envio de Uniformes em Massa para Filiais (Gera Saídas na Origem e Registra Carga A Caminho)
export async function cadastrarEnvioEmMassaUniforme(dadosEnvio) {
  const user = getUser();
  const filialOrigem = dadosEnvio.filialOrigem || user?.filial || 'Filial 1';
  const filialDestino = dadosEnvio.filial || dadosEnvio.filialDestino || 'Filial 2';
  const numeroEnvio = dadosEnvio.numeroEnvio || gerarProximoNumeroEnvio();
  const itens = dadosEnvio.itens || [];
  const totalPecas = itens.reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
  const responsavel = dadosEnvio.enviadoPor || dadosEnvio.responsavel || user?.name || user?.nome || 'Operador';

  // 1. Registra saídas físicas no estoque da filial de origem
  for (const item of itens) {
    const payload = {
      filial: filialOrigem,
      departamento: item.departamento,
      tamanho: item.tamanho,
      quantidade: item.quantidade,
      estado: item.estado || 'Novo',
      colaborador: `Remessa #${numeroEnvio} p/ ${filialDestino}`,
      responsavel,
      observacoes: `[Transferência em Massa #${numeroEnvio} • Destino: ${filialDestino}] ${dadosEnvio.motorista ? `Motorista: ${dadosEnvio.motorista} | ` : ''}${dadosEnvio.observacoes || ''}`,
    };

    await cadastrarSaidaUniforme(payload);
  }

  // 2. Salva o registro oficial de remessa no storage local
  const novoEnvio = {
    id: `env_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    numeroEnvio,
    filialOrigem,
    filialDestino,
    enviadoPor: responsavel,
    quemIraReceber: dadosEnvio.quemIraReceber || '',
    funcaoRecebedor: dadosEnvio.funcaoRecebedor || '',
    motorista: dadosEnvio.motorista || '',
    totalPecas,
    itens,
    observacoes: dadosEnvio.observacoes || '',
    status: 'A_CAMINHO',
    dataEnvio: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };

  const envios = safeRead(STORAGE_ENVIOS_KEY) || [];
  envios.unshift(novoEnvio);
  safeWrite(STORAGE_ENVIOS_KEY, envios);

  // 3. Emite notificação de tempo real para a filial de destino
  notificarMudancaEnvios('NOVO_ENVIO', novoEnvio);

  // 4. Salva no banco de dados se o servidor estiver disponível
  try {
    await api.post('/uniformes/envios', {
      numeroEnvio,
      filialOrigem,
      filialDestino,
      enviadoPor: responsavel,
      quemIraReceber: dadosEnvio.quemIraReceber || '',
      funcaoRecebedor: dadosEnvio.funcaoRecebedor || '',
      motorista: dadosEnvio.motorista || '',
      totalPecas,
      itens,
      observacoes: dadosEnvio.observacoes || '',
    });
  } catch (err) {
    console.warn('[Uniformes Service] Envio em massa salvo offline:', err.message);
  }

  return { success: true, numeroEnvio, envio: novoEnvio, count: itens.length };
}

// Receber Envio em Massa de Uniformes e Integrar ao Estoque da Filial de Destino
export async function receberEnvioEmMassaUniforme({ envioId, numeroDigitado, usuarioRecebedor }) {
  const envios = safeRead(STORAGE_ENVIOS_KEY) || [];
  const idx = envios.findIndex(
    (e) => String(e.id) === String(envioId) || String(e.numeroEnvio).toLowerCase() === String(envioId).toLowerCase()
  );

  if (idx === -1) {
    return { success: false, erro: 'Remessa de envio não encontrada no sistema.' };
  }

  const envio = envios[idx];

  // Validação estrita: o número informado DEVE ser exatamente igual ao da nota/romaneio
  const numEsperado = String(envio.numeroEnvio || '').trim().toUpperCase();
  const numInserido = String(numeroDigitado || '').trim().toUpperCase();

  if (!numInserido || numEsperado !== numInserido) {
    return {
      success: false,
      erro: `Número de envio inválido! O número informado (${numInserido || 'vazio'}) não confere com o romaneio oficial (${numEsperado}). Acesso negado à integração.`,
    };
  }

  if (envio.status === 'RECEBIDO') {
    return { success: false, erro: 'Esta remessa já foi recebida e integrada anteriormente.' };
  }

  const u = usuarioRecebedor || getUser();
  const responsavel = u?.name || u?.nome || u?.email || 'Operador';
  const filialDestino = envio.filialDestino || 'Filial 1';

  // 1. Integra cada item alimentando a sua respectiva categoria e setor na filial de destino
  for (const item of (envio.itens || [])) {
    const qtd = parseInt(item.quantidade || 0, 10);
    if (qtd <= 0) continue;

    await cadastrarEntradaUniforme({
      filial: filialDestino,
      departamento: item.departamento,
      tamanho: item.tamanho,
      quantidade: qtd,
      estado: item.estado || 'Novo',
      fabricante: item.fabricante || 'Jucicler',
      responsavel,
      observacoes: `[Recebimento Transferência #${numEsperado}] Remessa enviada por ${envio.filialOrigem}`,
    });
  }

  // 2. Atualiza status do envio para RECEBIDO
  envio.status = 'RECEBIDO';
  envio.recebidoEm = new Date().toISOString();
  envio.recebidoPor = responsavel;
  envios[idx] = envio;
  safeWrite(STORAGE_ENVIOS_KEY, envios);

  // 3. Notifica em tempo real
  notificarMudancaEnvios('ENVIO_RECEBIDO', envio);

  // 4. Notifica o backend se online
  try {
    await api.post('/uniformes/envios/receber', {
      envioId: envio.id,
      numeroEnvio: numEsperado,
      numeroDigitado: numInserido,
      responsavel,
    });
  } catch (err) {
    console.warn('[Uniformes Service] Recebimento sincronizado offline:', err.message);
  }

  return {
    success: true,
    numeroEnvio: numEsperado,
    envio,
    totalPecas: envio.totalPecas,
    count: (envio.itens || []).length,
  };
}

// ==========================================
// GERENCIAMENTO UNIFICADO DE RASCUNHOS
// (Entrega, Entrada, Baixa/Descarte e Envio em Massa)
// ==========================================

const STORAGE_RASCUNHOS_KEY = 'jsa_uniformes_rascunhos_geral';

export function listarTodosRascunhosUniformes() {
  let rascunhos = safeRead(STORAGE_RASCUNHOS_KEY);
  if (!Array.isArray(rascunhos)) rascunhos = [];

  // Migra rascunhos antigos da entrega se houver
  const antigos = safeRead(STORAGE_RASCUNHOS_ENTREGA_KEY);
  if (Array.isArray(antigos) && antigos.length > 0) {
    antigos.forEach((old) => {
      if (!rascunhos.some((r) => r.id === old.id)) {
        rascunhos.push({
          id: old.id,
          tipo: 'ENTREGA',
          identificador: old.nome?.trim() || 'Colaborador não informado',
          detalhes: `${old.departamento || 'Geral'} • Tam: ${old.tamanho || 'M'} • ${old.quantidade || 1} un`,
          dados: { ...old },
          criadoEm: old.criadoEm || new Date().toISOString(),
          atualizadoEm: old.atualizadoEm || new Date().toISOString(),
        });
      }
    });
    safeWrite(STORAGE_RASCUNHOS_KEY, rascunhos);
    try {
      localStorage.removeItem(STORAGE_RASCUNHOS_ENTREGA_KEY);
    } catch {}
  }

  return rascunhos.sort(
    (a, b) => new Date(b.atualizadoEm || b.criadoEm || 0) - new Date(a.atualizadoEm || a.criadoEm || 0)
  );
}

function notificarMudancaRascunhos(acao = 'ATUALIZADO', dados = {}) {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mudanca-rascunhos-uniformes', { detail: { acao, ...dados } }));
      if (uniformesChannel) {
        uniformesChannel.postMessage({ tipo: 'RASCUNHO_ATUALIZADO', acao, ...dados, timestamp: Date.now() });
      }
    }
  } catch (_) {}
}

export function salvarRascunhoUniforme({ id, tipo, identificador, detalhes, dados }) {
  if (!tipo || !dados) return null;
  const rascunhos = listarTodosRascunhosUniformes();
  const now = new Date().toISOString();
  const user = getUser() || {};
  const autor = user?.name || user?.nome || user?.username || user?.email || 'Operador';
  const filialOperador = normalizarNomeFilial(user?.filial || dados?.filialUsuario || dados?.filial || 'Filial 1');

  const dadosEnriquecidos = {
    ...dados,
    filialUsuario: dados?.filialUsuario ? normalizarNomeFilial(dados.filialUsuario) : filialOperador,
    criadoPor: dados?.criadoPor || autor,
    atualizadoPor: autor,
  };

  let itemSalvo = null;
  if (id) {
    const idx = rascunhos.findIndex((r) => String(r.id) === String(id));
    if (idx !== -1) {
      const filialMantida = rascunhos[idx].filial || rascunhos[idx].dados?.filialUsuario || filialOperador;
      rascunhos[idx] = {
        ...rascunhos[idx],
        tipo: tipo || rascunhos[idx].tipo,
        identificador: identificador || rascunhos[idx].identificador,
        detalhes: detalhes || rascunhos[idx].detalhes,
        filial: filialMantida,
        criadoPor: rascunhos[idx].criadoPor || dadosEnriquecidos.criadoPor,
        atualizadoPor: autor,
        dados: { ...rascunhos[idx].dados, ...dadosEnriquecidos, filialUsuario: filialMantida },
        atualizadoEm: now,
      };
      safeWrite(STORAGE_RASCUNHOS_KEY, rascunhos);
      itemSalvo = rascunhos[idx];
    }
  }

  if (!itemSalvo) {
    const novo = {
      id: id || `draft_${tipo.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      tipo,
      identificador: identificador || 'Processo sem identificação',
      detalhes: detalhes || '',
      filial: filialOperador,
      criadoPor: autor,
      atualizadoPor: autor,
      dados: dadosEnriquecidos,
      criadoEm: now,
      atualizadoEm: now,
    };
    rascunhos.unshift(novo);
    safeWrite(STORAGE_RASCUNHOS_KEY, rascunhos);
    itemSalvo = novo;
  }

  notificarMudancaRascunhos('SALVO', { id: itemSalvo.id, filial: itemSalvo.filial });

  // Persiste no banco de dados MySQL para compartilhamento entre todos os usuários da filial
  try {
    api.post('/uniformes/rascunhos', {
      id: itemSalvo.id,
      tipo: itemSalvo.tipo,
      identificador: itemSalvo.identificador,
      detalhes: itemSalvo.detalhes,
      filial: itemSalvo.filial || filialOperador,
      filialUsuario: itemSalvo.filial || filialOperador,
      criadoPor: itemSalvo.criadoPor || autor,
      dados: itemSalvo.dados,
    }).catch((err) => {
      console.warn('[Uniformes] Falha ao sincronizar rascunho no banco:', err?.message);
    });
  } catch (_) {}

  return itemSalvo;
}

export function excluirRascunhoUniforme(id) {
  if (!id) return [];
  const rascunhos = listarTodosRascunhosUniformes();
  const filtrados = rascunhos.filter((r) => String(r.id) !== String(id));
  safeWrite(STORAGE_RASCUNHOS_KEY, filtrados);
  notificarMudancaRascunhos('EXCLUIDO', { id });

  // Remove do MySQL imediatamente para sumir da tela dos demais usuários da filial
  try {
    api.delete(`/uniformes/rascunhos/${id}`).catch(() => {});
  } catch (_) {}

  return filtrados;
}

export function limparTodosRascunhosUniformes() {
  safeWrite(STORAGE_RASCUNHOS_KEY, []);
  notificarMudancaRascunhos('LIMPO');
  try {
    api.delete('/uniformes/rascunhos/limpar').catch(() => {});
  } catch (_) {}
  return [];
}

// Sincroniza rascunhos com o banco de dados MySQL (fonte oficial compartilhada por filial)
export async function sincronizarRascunhosComBanco(filialFiltro = '') {
  try {
    const params = {};
    if (filialFiltro && filialFiltro !== 'Todas' && filialFiltro !== 'TODAS') {
      params.filial = normalizarNomeFilial(filialFiltro);
    }
    const res = await api.get('/uniformes/rascunhos', { params });
    if (Array.isArray(res.data)) {
      // Banco de dados é a fonte da verdade compartilhada entre usuários da filial.
      // Mantém apenas rascunhos locais super recentes (< 8s) que ainda possam estar em voo no POST.
      const locais = safeRead(STORAGE_RASCUNHOS_KEY) || [];
      const agora = Date.now();
      const alvoFiltro =
        filialFiltro && filialFiltro !== 'Todas' && filialFiltro !== 'TODAS'
          ? normalizarNomeFilial(filialFiltro)
          : '';
      const map = new Map();
      res.data.forEach((r) => map.set(String(r.id), r));
      locais.forEach((r) => {
        const key = String(r.id);
        if (!map.has(key)) {
          const ts = new Date(r.atualizadoEm || r.criadoEm || 0).getTime();
          if (agora - ts < 8000) {
            if (!alvoFiltro) {
              map.set(key, r);
            } else {
              const rf = normalizarNomeFilial(r.filial || r.dados?.filialUsuario || r.dados?.filial || '');
              const pertence = ehFilialCompartilhadaUniformes(alvoFiltro)
                ? ehFilialCompartilhadaUniformes(rf)
                : rf === alvoFiltro;
              if (pertence) map.set(key, r);
            }
          }
        }
      });
      const sincronizados = Array.from(map.values()).sort(
        (a, b) => new Date(b.atualizadoEm || b.criadoEm || 0) - new Date(a.atualizadoEm || a.criadoEm || 0)
      );
      safeWrite(STORAGE_RASCUNHOS_KEY, sincronizados);
      return sincronizados;
    }
  } catch (_) {}
  return safeRead(STORAGE_RASCUNHOS_KEY) || [];
}

// Exclusivo ADMIN: busca TODOS os rascunhos em espera gerados por TODOS os usuários em TODAS as filiais
export async function listarTodosRascunhosGlobalAdmin() {
  try {
    const res = await api.get('/uniformes/rascunhos', {
      params: { escopo: 'admin_global' },
    });
    if (Array.isArray(res.data)) {
      const locais = safeRead(STORAGE_RASCUNHOS_KEY) || [];
      const agora = Date.now();
      const map = new Map();
      res.data.forEach((r) => map.set(String(r.id), r));
      locais.forEach((r) => {
        const key = String(r.id);
        if (!map.has(key)) {
          const ts = new Date(r.atualizadoEm || r.criadoEm || 0).getTime();
          if (agora - ts < 8000) {
            map.set(key, r);
          }
        }
      });
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.atualizadoEm || b.criadoEm || 0) - new Date(a.atualizadoEm || a.criadoEm || 0)
      );
    }
  } catch (_) {}
  return safeRead(STORAGE_RASCUNHOS_KEY) || [];
}

// Funções de compatibilidade para entrega
export function listarRascunhosEntrega() {
  return listarTodosRascunhosUniformes().filter((r) => r.tipo === 'ENTREGA');
}

export function salvarRascunhoEntrega(dados) {
  return salvarRascunhoUniforme({
    id: dados.id,
    tipo: 'ENTREGA',
    identificador: dados.nome?.trim() || 'Colaborador não informado',
    detalhes: `${dados.departamento || 'Setor'} • Tam: ${dados.tamanho || 'M'} • ${dados.quantidade || 1} un`,
    dados,
  });
}

export function excluirRascunhoEntrega(id) {
  return excluirRascunhoUniforme(id);
}

export function limparRascunhosEntrega() {
  return limparTodosRascunhosUniformes();
}

/**
 * Retorna as fichas de todos os colaboradores que já retiraram uniformes,
 * consolidando todas as movimentações de entrega, troca e termos de responsabilidade.
 * Cada colaborador possui seu protocolo sequencial permanente (FU-2026-00001, FU-2026-00002...).
 */
export function obterFichasColaboradoresUniformes(filialFiltro = '', movsExternas = null) {
  const movs = Array.isArray(movsExternas) ? movsExternas : (safeRead(STORAGE_MOV_KEY) || []);
  const alvo =
    filialFiltro && filialFiltro !== 'TODAS' && filialFiltro !== 'Todas'
      ? normalizarNomeFilial(filialFiltro)
      : '';
  const saidas = movs.filter((m) => {
    if (m.tipo !== 'SAIDA' || !(m.colaborador || m.nome)) return false;
    if (!alvo) return true;
    const rawFilial = String(m.filial || '').trim();
    if (!rawFilial) return false;
    const mFilial = normalizarNomeFilial(rawFilial);
    if (ehFilialCompartilhadaUniformes(alvo)) {
      return ehFilialCompartilhadaUniformes(mFilial);
    }
    return mFilial === alvo;
  });

  const mapaColab = {};

  saidas.forEach((m) => {
    const nomeLimpo = (m.colaborador || m.nome || '').trim();
    if (!nomeLimpo) return;

    // Chave única para agregação
    const key = extrairChaveColaborador(m);

    // Obtém ou gera o protocolo sequencial oficial para o colaborador
    const anoMov = m.created_at ? new Date(m.created_at).getFullYear() : (m.data ? new Date(m.data).getFullYear() : new Date().getFullYear());
    const protocolo = m.protocoloFicha || m.protocolo || gerarOuObterProtocoloFicha(m, anoMov);

    if (!mapaColab[key]) {
      mapaColab[key] = {
        key,
        id: `colab_${key}`,
        protocoloFicha: protocolo,
        protocolo: protocolo,
        nome: nomeLimpo,
        cpf: m.cpf || '',
        matricula: m.matricula || '',
        filial: m.filial || 'Filial 1',
        funcao: m.funcao || 'Operador',
        totalItens: 0,
        total_entregues: 0,
        total_devolvidos: 0,
        total_extraviados: 0,
        total_danificados: 0,
        saldo_em_uso: 0,
        itensAtivosMap: {},
        trocasRealizadas: 0,
        trocasSemDevolucao: 0,
        termo_extravio_ativo: false,
        ultimaMovimentacao: m.created_at || m.data || new Date().toISOString(),
        ultimoResponsavel: m.responsavel || 'Operador',
        historico: [],
      };
    }

    const colab = mapaColab[key];
    if (!colab.protocoloFicha) {
      colab.protocoloFicha = protocolo;
      colab.protocolo = protocolo;
    }

    const qtd = parseInt(m.quantidade || 1, 10);
    const isTroca = Boolean(m.trocaDevolucao || m.isTroca || m.trocaSemDevolucao);
    const recolheuVelho = m.recolheuVelho !== undefined 
      ? Boolean(m.recolheuVelho) 
      : (m.trocaDevolucao ? true : !m.trocaSemDevolucao);

    colab.totalItens += qtd;
    colab.total_entregues = (colab.total_entregues || 0) + qtd;

    const itemChave = `${m.departamento || 'Uniforme'} (${m.tamanho || 'U'})`;
    colab.itensAtivosMap[itemChave] = (colab.itensAtivosMap[itemChave] || 0) + qtd;

    if (isTroca) {
      colab.trocasRealizadas += 1;
      if (recolheuVelho) {
        colab.total_devolvidos = (colab.total_devolvidos || 0) + qtd;
        colab.total_danificados = (colab.total_danificados || 0) + qtd;
      } else {
        colab.total_extraviados = (colab.total_extraviados || 0) + qtd;
        colab.trocasSemDevolucao += 1;
        colab.termo_extravio_ativo = true;
      }
    }

    if (new Date(m.created_at || 0) > new Date(colab.ultimaMovimentacao || 0)) {
      colab.ultimaMovimentacao = m.created_at || m.data;
      colab.ultimoResponsavel = m.responsavel || colab.ultimoResponsavel;
      if (m.funcao) colab.funcao = m.funcao;
      if (m.matricula) colab.matricula = m.matricula;
      if (m.cpf) colab.cpf = m.cpf;
      if (m.filial) colab.filial = m.filial;
    }

    colab.historico.push({
      ...m,
      protocoloFicha: protocolo,
      protocolo: protocolo,
      isTroca,
      recolheuVelho,
    });
  });

  const lista = Object.values(mapaColab).map((colab) => {
    colab.saldo_em_uso = Math.max(0, (colab.total_entregues || 0) - (colab.total_devolvidos || 0) - (colab.total_extraviados || 0));
    colab.historico.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    colab.itensAtivos = Object.entries(colab.itensAtivosMap).map(([descricao, quantidade]) => ({
      descricao,
      quantidade,
    }));
    return colab;
  });

  // Dispara sincronização com o banco em background para manter uniformes_fichas atualizado
  if (typeof window !== 'undefined' && lista.length > 0) {
    setTimeout(() => {
      sincronizarFichasComBanco(lista).catch(() => {});
    }, 1000);
  }

  lista.sort((a, b) => new Date(b.ultimaMovimentacao || 0) - new Date(a.ultimaMovimentacao || 0));
  return lista;
}

/**
 * Registra uma nova entrega adicional ou troca de uniforme diretamente na Ficha do Colaborador.
 * Caso seja troca sem devolução da peça velha/danificada, ativa o Termo de Responsabilidade.
 */
export async function registrarEntregaOuTrocaFicha(dados) {
  const user = getUser();
  const responsavel = user?.name || user?.nome || 'Operador / Encarregado';
  const isTroca = Boolean(dados.isTroca);
  const recolheuVelho = Boolean(dados.recolheuVelho);
  const trocaSemDevolucao = isTroca && !recolheuVelho;

  const protocoloFicha = dados.protocoloFicha || dados.protocolo || gerarOuObterProtocoloFicha(dados);

  let obsFinal = '';
  if (isTroca) {
    if (recolheuVelho) {
      obsFinal = `Troca de uniforme COM recolhimento da peça velha/danificada.`;
    } else {
      obsFinal = `⚠️ Troca SEM recolhimento da peça danificada (Termo de Responsabilidade por Extravio). Motivo: ${dados.motivoNaoDevolucao || 'Não informado'}.`;
    }
  } else {
    obsFinal = `Entrega de uniforme adicional ao colaborador.`;
  }

  if (dados.informativoManual && dados.informativoManual.trim()) {
    obsFinal += ` | Informativo: ${dados.informativoManual.trim()}`;
  }

  const payload = {
    ...dados,
    colaborador: dados.colaborador || dados.nome,
    nome: dados.colaborador || dados.nome,
    isTroca,
    recolheuVelho,
    trocaDevolucao: isTroca && recolheuVelho,
    trocaSemDevolucao,
    motivoNaoDevolucao: dados.motivoNaoDevolucao || '',
    informativoManual: dados.informativoManual || '',
    observacoes: obsFinal,
    responsavel,
    protocoloFicha,
    protocolo: protocoloFicha,
    created_at: new Date().toISOString(),
  };

  // Se foi troca com devolução da peça velha, incrementa o estoque de usados
  if (isTroca && recolheuVelho) {
    try {
      const estoque = safeRead(STORAGE_ESTOQUE_KEY) || [];
      const filialNome = payload.filial || 'Filial 1';
      const ehComp = ehFilialCompartilhadaUniformes(filialNome);
      const idx = estoque.findIndex(
        (item) =>
          item.departamento === payload.departamento &&
          item.tamanho === payload.tamanho &&
          (ehComp ? ehFilialCompartilhadaUniformes(item.filial || 'Filial 1') : (item.filial || 'Filial 1') === filialNome)
      );
      if (idx !== -1) {
        estoque[idx].estado_usado_qtd = (estoque[idx].estado_usado_qtd || 0) + parseInt(payload.quantidade, 10);
        estoque[idx].total_qtd = (estoque[idx].total_qtd || 0) + parseInt(payload.quantidade, 10);
        safeWrite(STORAGE_ESTOQUE_KEY, estoque);
      }
    } catch (eEstoque) {
      console.warn('Aviso ao atualizar estoque de usados na troca:', eEstoque);
    }
  }

  const resSaida = await cadastrarSaidaUniforme(payload);
  try {
    await gravarFichaColaboradorNoBanco(payload);
  } catch (_) {}
  window.dispatchEvent(new CustomEvent('uniformes_movimentacao_realizada'));
  return { success: true, payload, resSaida };
}

/**
 * Grava a ficha do colaborador diretamente no banco de dados (MySQL)
 */
export async function gravarFichaColaboradorNoBanco(dados) {
  try {
    const res = await api.post('/uniformes/fichas/gravar', dados);
    return res.data;
  } catch (err) {
    console.warn('[Uniformes Service] Gravação de ficha offline:', err.message);
    return { success: true, offline: true };
  }
}

/**
 * Lista as fichas de colaboradores diretamente do banco de dados (MySQL)
 */
export async function listarFichasDoBanco(filialFiltro = '') {
  try {
    const res = await api.get('/uniformes/fichas', {
      params: { filial: filialFiltro || undefined },
    });
    return res.data;
  } catch (err) {
    console.warn('[Uniformes Service] Leitura de fichas do banco offline:', err.message);
    return null;
  }
}

/**
 * Sincroniza todas as fichas de colaboradores com o banco de dados (MySQL)
 */
export async function sincronizarFichasComBanco(fichas = null) {
  try {
    const lista = fichas || obterFichasColaboradoresUniformes('');
    if (!lista || lista.length === 0) return { success: true, count: 0 };
    const res = await api.post('/uniformes/fichas/sincronizar', { fichas: lista });
    return res.data;
  } catch (err) {
    console.warn('[Uniformes Service] Sincronização de fichas offline:', err.message);
    return { success: false, offline: true };
  }
}

export { listarMovimentacoesUniformes as listarMovimentacoes };
