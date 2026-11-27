// src/services/antecedentesService.js

const STORAGE_KEY = 'jsa_antecedentes_criminais_db';

/**
 * Registros criminais pré-cadastrados / base de apontamentos judiciais do TJMT / CNJ / SINIC
 */
const REGISTROS_PREDEFINIDOS = [
  {
    cpf: '030.839.381-36',
    cpfLimpo: '03083938136',
    nome: 'FELIPE SANTANA DOS SANTOS',
    dataNascimento: '30/03/1990',
    nomeMae: 'Alda Santana dos Santos',
    nomePai: 'Jose Carlos dos Santos',
    uf: 'MT',
    cidade: 'Campo Novo do Parecis / Tangará da Serra',
    rji: '256793123-58',
    processo: '2000124-05.2026.8.11.0050',
    tribunal: 'Tribunal de Justiça do Estado de Mato Grosso - TJMT',
    orgaoJudicial: 'Campo Novo do Parecis - Segunda Vara Criminal e Cível',
    classeProcessual: 'Execução da Pena',
    motivo: 'Concessão de regime semiaberto com condições',
    alvaraSoltura: '2000124-05.2026.8.11.0050.05.0001-00',
    mandadoFlagrante: '1003240-70.2025.8.11.0050.01.0002-08',
    dataMandado: '29/09/2025',
    statusCriminal: 'CONSTA REGISTRO CRIMINAL',
    situacao: 'Execução da Pena - Regime Semiaberto com Condições',
    detalhes: 'Sentença penal condenatória transitada em julgado com cumprimento de pena privativa de liberdade em regime semiaberto sob condições admonitórias fixadas pelo juízo da execução penal. Provimento nº 19/2020 TJMT.',
    criadoEm: '2026-11-07T10:00:00.000Z',
  },
];

/**
 * Limpa CPF deixando apenas dígitos
 */
export function normalizarCpf(cpf) {
  return String(cpf || '').replace(/\D/g, '').trim();
}

/**
 * Obtém a lista completa de apontamentos judiciais
 */
export function listarApontamentosCriminais() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(REGISTROS_PREDEFINIDOS));
      return REGISTROS_PREDEFINIDOS;
    }
    const lista = JSON.parse(raw);
    if (!Array.isArray(lista) || lista.length === 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(REGISTROS_PREDEFINIDOS));
      return REGISTROS_PREDEFINIDOS;
    }

    // Garante que o caso do Felipe Santana dos Santos esteja sempre presente
    const felipeIndex = lista.findIndex((item) => normalizarCpf(item.cpf) === '03083938136');
    if (felipeIndex === -1) {
      lista.unshift(REGISTROS_PREDEFINIDOS[0]);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    }

    return lista;
  } catch (err) {
    console.warn('Erro ao carregar banco de antecedentes criminais:', err);
    return REGISTROS_PREDEFINIDOS;
  }
}

/**
 * Consulta antecedentes judiciais por CPF ou Nome
 * Retorna { consta: boolean, dados: object | null }
 */
export function consultarAntecedentesPorCPF(cpf, nome = '') {
  const cpfDigits = normalizarCpf(cpf);
  const nomeNorm = String(nome || '').toLowerCase().trim();

  const todos = listarApontamentosCriminais();

  // 1. Busca por CPF exato ou dígitos
  if (cpfDigits && cpfDigits.length >= 8) {
    const achouCpf = todos.find((item) => {
      const itemCpf = normalizarCpf(item.cpf);
      return itemCpf === cpfDigits || (cpfDigits.length === 11 && itemCpf === cpfDigits);
    });
    if (achouCpf) {
      return { consta: true, dados: achouCpf };
    }
  }

  // 2. Busca por Nome (exato ou parcial relevante)
  if (nomeNorm.length >= 6) {
    const achouNome = todos.find((item) => {
      const itemNome = (item.nome || '').toLowerCase().trim();
      return itemNome === nomeNorm || itemNome.includes(nomeNorm) || nomeNorm.includes(itemNome);
    });
    if (achouNome) {
      return { consta: true, dados: achouNome };
    }
  }

  return { consta: false, dados: null };
}

/**
 * Salva ou atualiza um registro de apontamento criminal no sistema
 */
export function salvarApontamentoCriminal(registro) {
  const lista = listarApontamentosCriminais();
  const cpfDigits = normalizarCpf(registro.cpf);

  const index = lista.findIndex((item) => normalizarCpf(item.cpf) === cpfDigits);

  const novoItem = {
    ...registro,
    cpfLimpo: cpfDigits,
    atualizadoEm: new Date().toISOString(),
  };

  if (index >= 0) {
    lista[index] = { ...lista[index], ...novoItem };
  } else {
    novoItem.criadoEm = new Date().toISOString();
    lista.unshift(novoItem);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
  } catch (err) {
    console.error('Erro ao salvar apontamento criminal:', err);
  }

  return novoItem;
}

/**
 * Remove um apontamento criminal pelo CPF
 */
export function excluirApontamentoCriminal(cpf) {
  const cpfDigits = normalizarCpf(cpf);
  const lista = listarApontamentosCriminais();
  const novaLista = lista.filter((item) => normalizarCpf(item.cpf) !== cpfDigits);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(novaLista));
  } catch (err) {
    console.error('Erro ao excluir apontamento criminal:', err);
  }
}

