// src/services/folhaPontoService.js
import { api } from '../api/client';
import { getUser } from '../auth/auth';
import { obterDadosFazenda } from '../utils/fazendasData';

const STORAGE_HISTORICO_KEY = 'jsa_rh_folhas_ponto_historico';

/**
 * Obtém a lista local de folhas geradas do cache do navegador
 */
function getLocalHistorico() {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORICO_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Salva no cache do navegador
 */
function setLocalHistorico(list) {
  try {
    localStorage.setItem(STORAGE_HISTORICO_KEY, JSON.stringify(list));
  } catch {}
}

/**
 * Salva a Folha de Ponto gerada tanto no Banco de Dados (MySQL) quanto no cache local
 */
export async function salvarFolhaPontoGerada({
  colaborador,
  mesAno,
  linhasCalculadas = [],
  totais = {},
  pdfNome = '',
  assinaturaBase64 = null,
}) {
  const currentUser = getUser();
  const dadosFazenda = obterDadosFazenda(colaborador?.fazenda || colaborador?.filial || 'Fazenda Triunfo');
  const fazendaNome = dadosFazenda.nome;

  const payload = {
    codigo_folha: `FP-${mesAno}-${colaborador?.matricula || colaborador?.id || Date.now()}`,
    colaborador_id: String(colaborador?.id || colaborador?.matricula || Date.now()),
    colaborador_nome: colaborador?.nome || 'Não informado',
    colaborador_cpf: colaborador?.cpf || '',
    colaborador_matricula: colaborador?.matricula || '',
    fazenda: fazendaNome,
    filial: colaborador?.filial || fazendaNome,
    setor: colaborador?.setor || 'Geral',
    cargo: colaborador?.cargo || 'Geral',
    funcao: colaborador?.funcao || 'Geral',
    mes_ano: mesAno,
    total_dias_trabalhados: Number(totais.diasTrabalhados || 0),
    total_horas_trabalhadas: totais.totalTrabalhadoFmt || '00:00',
    total_horas_extras_60: totais.totalHE60Fmt || '00:00',
    total_horas_extras_110: totais.totalHE110Fmt || '00:00',
    total_horas_extras_geral: totais.totalHEGeralFmt || '00:00',
    valor_he_60: parseFloat(totais.valorHE60 || 0),
    valor_he_110: parseFloat(totais.valorHE110 || 0),
    valor_total_he: parseFloat(totais.valorTotalHE || 0),
    salario_base: parseFloat(colaborador?.salario || 0),
    turno: colaborador?.turno || 'Padrão 8h',
    carga_horaria: colaborador?.cargaHoraria || '',
    linhas_registros_json: linhasCalculadas,
    totais_json: totais,
    dados_fazenda_json: dadosFazenda,
    assinatura_base64: assinaturaBase64,
    status: 'Gerada',
    gerado_por: currentUser?.name || currentUser?.email || 'Sistema',
    pdf_nome: pdfNome,
    data_geracao: new Date().toISOString(),
  };

  // 1. Salva no banco de dados via API REST
  let dbResult = null;
  try {
    const res = await api.post('/folha-ponto', payload);
    if (res?.data?.success) {
      dbResult = res.data;
      payload.id = dbResult.id;
    }
  } catch (err) {
    console.warn('[FolhaPontoService] Aviso ao salvar no MySQL via API (usando cache local):', err.message);
  }

  // 2. Salva no cache local (localStorage) para redundância offline
  const localList = getLocalHistorico();
  const existingIdx = localList.findIndex(
    (item) => String(item.colaborador_id) === String(payload.colaborador_id) && item.mes_ano === payload.mes_ano
  );

  const localItem = {
    ...payload,
    id: payload.id || `local-${Date.now()}`,
    linhasCalculadas,
    totais,
    dadosFazenda,
  };

  if (existingIdx >= 0) {
    localList[existingIdx] = localItem;
  } else {
    localList.unshift(localItem);
  }
  setLocalHistorico(localList);

  return localItem;
}

/**
 * Lista folhas de ponto históricas com suporte a filtros de Fazenda, Mês, Colaborador e Busca
 */
export async function listarFolhasPontoHistorico(filtros = {}) {
  const { fazenda, mes_ano, search } = filtros;

  // Tenta buscar do backend primeiro
  try {
    const params = new URLSearchParams();
    if (fazenda && fazenda !== 'TODAS') params.append('fazenda', fazenda);
    if (mes_ano) params.append('mes_ano', mes_ano);
    if (search) params.append('search', search);

    const res = await api.get(`/folha-ponto?${params.toString()}`);
    if (Array.isArray(res.data) && res.data.length > 0) {
      // Atualiza cache local mesclando
      const localList = getLocalHistorico();
      const map = new Map();
      localList.forEach((item) => map.set(`${item.colaborador_id}_${item.mes_ano}`, item));
      res.data.forEach((item) => map.set(`${item.colaborador_id}_${item.mes_ano}`, item));
      setLocalHistorico(Array.from(map.values()));
      return res.data;
    }
  } catch (err) {
    console.warn('[FolhaPontoService] API offline ou inacessível, utilizando cache local:', err.message);
  }

  // Fallback para cache local com os filtros aplicados
  let list = getLocalHistorico();

  if (fazenda && fazenda !== 'TODAS') {
    const fLower = fazenda.toLowerCase();
    list = list.filter((i) => (i.fazenda && i.fazenda.toLowerCase().includes(fLower)) || (i.filial && i.filial.toLowerCase().includes(fLower)));
  }

  if (mes_ano) {
    list = list.filter((i) => i.mes_ano === mes_ano);
  }

  if (search && search.trim()) {
    const term = search.trim().toLowerCase();
    list = list.filter(
      (i) =>
        (i.colaborador_nome && i.colaborador_nome.toLowerCase().includes(term)) ||
        (i.colaborador_cpf && i.colaborador_cpf.includes(term)) ||
        (i.colaborador_matricula && i.colaborador_matricula.includes(term)) ||
        (i.cargo && i.cargo.toLowerCase().includes(term)) ||
        (i.fazenda && i.fazenda.toLowerCase().includes(term))
    );
  }

  return list;
}

/**
 * Remove uma folha do histórico no banco e localmente
 */
export async function excluirFolhaPontoHistorico(id) {
  try {
    await api.delete(`/folha-ponto/${id}`);
  } catch (err) {
    console.warn('[FolhaPontoService] Aviso ao excluir do MySQL:', err.message);
  }

  const localList = getLocalHistorico().filter((item) => String(item.id) !== String(id));
  setLocalHistorico(localList);
  return true;
}

/**
 * Relatório consolidado por Fazenda
 */
export async function obterRelatorioConsolidadoPorFazenda(mes_ano) {
  try {
    const res = await api.get(`/folha-ponto/relatorio${mes_ano ? `?mes_ano=${mes_ano}` : ''}`);
    if (Array.isArray(res.data)) return res.data;
  } catch {}

  // Fallback: agrega do local
  const list = getLocalHistorico();
  const filtered = mes_ano ? list.filter((i) => i.mes_ano === mes_ano) : list;

  const grupos = {};
  filtered.forEach((f) => {
    const faz = f.fazenda || 'Fazenda Triunfo';
    if (!grupos[faz]) {
      grupos[faz] = {
        fazenda: faz,
        total_folhas_geradas: 0,
        total_dias_cumpridos: 0,
        custo_total_horas_extras: 0,
        custo_he_60: 0,
        custo_he_110: 0,
      };
    }
    grupos[faz].total_folhas_geradas++;
    grupos[faz].total_dias_cumpridos += Number(f.total_dias_trabalhados || 0);
    grupos[faz].custo_total_horas_extras += parseFloat(f.valor_total_he || 0);
    grupos[faz].custo_he_60 += parseFloat(f.valor_he_60 || 0);
    grupos[faz].custo_he_110 += parseFloat(f.valor_he_110 || 0);
  });

  return Object.values(grupos);
}
