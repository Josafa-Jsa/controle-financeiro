// src/services/uniformesService.js
import { api } from '../api/client';
import { getUser } from '../auth/auth';
import { ehFilialCompartilhadaUniformes } from '../utils/filialUtils';

const STORAGE_ESTOQUE_KEY = 'jsa_uniformes_estoque';
const STORAGE_MOV_KEY = 'jsa_uniformes_movimentacoes';
const STORAGE_CUSTOM_DEPS_KEY = 'jsa_uniformes_custom_departamentos';
const STORAGE_RASCUNHOS_ENTREGA_KEY = 'jsa_uniformes_rascunhos_entrega';
const STORAGE_ENVIOS_KEY = 'jsa_uniformes_envios_massa';
const STORAGE_SEQUENCIA_PROTOCOLOS_KEY = 'jsa_uniformes_seq_protocolo';
const STORAGE_MAPA_FICHAS_PROTOCOLOS_KEY = 'jsa_uniformes_fichas_protocolos';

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
  let seqAtual = 0;
  try {
    const raw = localStorage.getItem(storageKeyAno);
    if (raw) seqAtual = parseInt(raw, 10) || 0;
  } catch (_) {}

  seqAtual += 1;
  try {
    localStorage.setItem(storageKeyAno, String(seqAtual));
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
  let seqAtual = 0;
  try {
    const raw = localStorage.getItem(storageKeyAno);
    if (raw) seqAtual = parseInt(raw, 10) || 0;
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
    const params = filial && filial !== 'Todas' && filial !== 'TODAS' ? { filial } : {};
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
    if (ehFilialCompartilhadaUniformes(filial)) {
      return cached.filter((i) => ehFilialCompartilhadaUniformes(i.filial || 'Filial 1'));
    }
    return cached.filter((i) => (i.filial || 'Filial 1') === filial);
  }
  return cached;
}

// Lista Histórico de Movimentações (com filtro opcional de filial)
export async function listarMovimentacoesUniformes(filial) {
  try {
    const params = filial && filial !== 'Todas' && filial !== 'TODAS' ? { filial } : {};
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
    if (ehFilialCompartilhadaUniformes(filial)) {
      return cached.filter((m) => ehFilialCompartilhadaUniformes(m.filial || 'Filial 1'));
    }
    return cached.filter((m) => (m.filial || 'Filial 1') === filial);
  }
  return cached;
}

// Cadastra Entrada de Uniformes
export async function cadastrarEntradaUniforme(dados) {
  const user = getUser();
  const responsavel = user?.name || user?.nome || user?.email || 'Operador';
  const filialNome = dados.filial || user?.filial || 'Filial 1';

  const payload = {
    filial: filialNome,
    departamento: dados.departamento,
    tamanho: dados.tamanho,
    quantidade: parseInt(dados.quantidade, 10),
    estado: dados.estado || 'Novo',
    fabricante: dados.fabricante || 'Jucicler',
    responsavel,
    observacoes: dados.observacoes || '',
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
  const filialNome = dados.filial || user?.filial || 'Filial 1';

  // Se houver colaborador/nome, assegura a atribuição ou reutilização do protocolo da ficha
  const nomeColab = (dados.colaborador || dados.nome || '').trim();
  let protocoloFicha = dados.protocoloFicha || dados.protocolo || '';
  if (!protocoloFicha && nomeColab) {
    protocoloFicha = gerarOuObterProtocoloFicha(dados);
  }

  const payload = {
    filial: filialNome,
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

// Gera próximo número oficial de registro de uniformes / envios (ex: Unifi-2026-0001)
export function gerarProximoNumeroUniforme() {
  const ano = new Date().getFullYear();
  const envios = safeRead(STORAGE_ENVIOS_KEY) || [];
  const movs = safeRead(STORAGE_MOV_KEY) || [];
  let maiorSeq = 0;
  const regex = new RegExp(`(?:Unifi|ENV)-${ano}-(\\d+)`, 'i');

  [...envios, ...movs].forEach((item) => {
    const num = item?.numeroEnvio || item?.numero || item?.id || '';
    const match = String(num).match(regex);
    if (match && match[1]) {
      const val = parseInt(match[1], 10);
      if (val > maiorSeq) maiorSeq = val;
    }
  });

  const seq = String(maiorSeq + 1).padStart(4, '0');
  return `Unifi-${ano}-${seq}`;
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
    if (filtroFilialDestino && filtroFilialDestino !== 'Todas') {
      params.filialDestino = filtroFilialDestino;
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

  if (filtroFilialDestino && filtroFilialDestino !== 'Todas') {
    return enviosLocais.filter((e) => e.filialDestino === filtroFilialDestino);
  }
  return enviosLocais;
}

// Lista apenas os envios que estão A CAMINHO para a filial de destino especificada
export function listarEnviosPendentes(filialDestino = null) {
  const envios = safeRead(STORAGE_ENVIOS_KEY) || [];
  const pendentes = envios.filter((e) => e.status === 'A_CAMINHO');
  if (filialDestino && filialDestino !== 'Todas') {
    return pendentes.filter(
      (e) => String(e.filialDestino || '').toLowerCase().trim() === String(filialDestino).toLowerCase().trim()
    );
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

export function salvarRascunhoUniforme({ id, tipo, identificador, detalhes, dados }) {
  if (!tipo || !dados) return null;
  const rascunhos = listarTodosRascunhosUniformes();
  const now = new Date().toISOString();

  if (id) {
    const idx = rascunhos.findIndex((r) => String(r.id) === String(id));
    if (idx !== -1) {
      rascunhos[idx] = {
        ...rascunhos[idx],
        tipo: tipo || rascunhos[idx].tipo,
        identificador: identificador || rascunhos[idx].identificador,
        detalhes: detalhes || rascunhos[idx].detalhes,
        dados: { ...rascunhos[idx].dados, ...dados },
        atualizadoEm: now,
      };
      safeWrite(STORAGE_RASCUNHOS_KEY, rascunhos);
      return rascunhos[idx];
    }
  }

  const novo = {
    id: id || `draft_${tipo.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    tipo,
    identificador: identificador || 'Processo sem identificação',
    detalhes: detalhes || '',
    dados,
    criadoEm: now,
    atualizadoEm: now,
  };

  rascunhos.unshift(novo);
  safeWrite(STORAGE_RASCUNHOS_KEY, rascunhos);
  return novo;
}

export function excluirRascunhoUniforme(id) {
  if (!id) return [];
  const rascunhos = listarTodosRascunhosUniformes();
  const filtrados = rascunhos.filter((r) => String(r.id) !== String(id));
  safeWrite(STORAGE_RASCUNHOS_KEY, filtrados);
  return filtrados;
}

export function limparTodosRascunhosUniformes() {
  safeWrite(STORAGE_RASCUNHOS_KEY, []);
  return [];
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
export function obterFichasColaboradoresUniformes(filialFiltro = '') {
  const movs = safeRead(STORAGE_MOV_KEY) || [];
  const saidas = movs.filter(
    (m) =>
      m.tipo === 'SAIDA' &&
      (m.colaborador || m.nome) &&
      (!filialFiltro ||
        filialFiltro === 'TODAS' ||
        filialFiltro === 'Todas' ||
        m.filial === filialFiltro ||
        (ehFilialCompartilhadaUniformes(filialFiltro) && ehFilialCompartilhadaUniformes(m.filial)))
  );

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
