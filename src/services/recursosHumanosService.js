// src/services/recursosHumanosService.js
import { api } from '../api/client';
import { getUser } from '../auth/auth';

const STORAGE_COLABORADORES_KEY = 'jsa_rh_colaboradores';
const STORAGE_SETORES_KEY = 'jsa_rh_setores';
const STORAGE_FUNCOES_KEY = 'jsa_rh_funcoes';
const STORAGE_CARGOS_KEY = 'jsa_rh_cargos';

// --- SEEDS INICIAIS ---
// Os setores são adicionados manualmente pelo usuário ou ADMIN para atender a questões específicas
export const SETORES_INICIAIS = [];

export const CARGOS_INICIAIS = [
  { id: 'crg-1', nome: 'Operacional', nivel: 'Operacional', cargaHoraria: '40h (5x2)', salarioBase: '1620.00', status: 'Ativo' },
  { id: 'crg-2', nome: 'Auxiliar', nivel: 'Operacional', cargaHoraria: '40h (5x2)', salarioBase: '1750.00', status: 'Ativo' },
  { id: 'crg-3', nome: 'Assistente', nivel: 'Técnico', cargaHoraria: '40h (5x2)', salarioBase: '2100.00', status: 'Ativo' },
  { id: 'crg-4', nome: 'Operador Especialista', nivel: 'Técnico', cargaHoraria: '40h (5x2)', salarioBase: '2400.00', status: 'Ativo' },
  { id: 'crg-5', nome: 'Fiscal / Auditor de Loja', nivel: 'Técnico', cargaHoraria: '40h (5x2)', salarioBase: '2200.00', status: 'Ativo' },
  { id: 'crg-6', nome: 'Encarregado de Setor', nivel: 'Liderança', cargaHoraria: '40h (5x2)', salarioBase: '3200.00', status: 'Ativo' },
  { id: 'crg-7', nome: 'Subgerente de Loja', nivel: 'Gestão', cargaHoraria: '40h (5x2)', salarioBase: '4500.00', status: 'Ativo' },
  { id: 'crg-8', nome: 'Gerente Geral de Loja', nivel: 'Gestão', cargaHoraria: '40h (5x2)', salarioBase: '6800.00', status: 'Ativo' },
  { id: 'crg-9', nome: 'Analista de Sistemas / TI', nivel: 'Técnico', cargaHoraria: '40h', salarioBase: '3800.00', status: 'Ativo' },
];

export const FUNCOES_INICIAIS = [
  { id: 'fnc-1', nome: 'Operador(a) de Caixa', cbo: '4211-25', setor: 'Frente de Caixa', status: 'Ativo', descricao: 'Atendimento ao cliente, abertura/fechamento de caixa e registro de compras.' },
  { id: 'fnc-2', nome: 'Fiscal de Caixa', cbo: '4211-15', setor: 'Frente de Caixa', status: 'Ativo', descricao: 'Auxílio a operadores, sangrias e estornos.' },
  { id: 'fnc-3', nome: 'Repositor(a) de Mercadorias', cbo: '5143-25', setor: 'Mercearia', status: 'Ativo', descricao: 'Abastecimento de gôndolas, organização e checagem de validades.' },
  { id: 'fnc-4', nome: 'Atendente de Hortifruti', cbo: '5211-10', setor: 'Hortifruti', status: 'Ativo', descricao: 'Seleção, pesagem e organização de frutas, legumes e verduras.' },
  { id: 'fnc-5', nome: 'Açougueiro(a)', cbo: '8411-05', setor: 'Açougue', status: 'Ativo', descricao: 'Cortes nobres, desossa, pesagem e atendimento no balcão de carnes.' },
  { id: 'fnc-6', nome: 'Padeiro(a) / Confeiteiro(a)', cbo: '8414-05', setor: 'Padaria & Confeitaria', status: 'Ativo', descricao: 'Produção diária de pães franceses, salgados e doces.' },
  { id: 'fnc-7', nome: 'Conferente de Cargas', cbo: '4141-10', setor: 'Depósito & Recebimento', status: 'Ativo', descricao: 'Conferência física de notas fiscais e mercadorias no descarregamento.' },
  { id: 'fnc-8', nome: 'Fiscal de Prevenção de Perdas', cbo: '5173-30', setor: 'Prevenção de Perdas', status: 'Ativo', descricao: 'Monitoramento CFTV, controle de acessos e averiguação de ocorrências.' },
  { id: 'fnc-9', nome: 'Técnico de Suporte TI', cbo: '3172-10', setor: 'Tecnologia da Informação (TI)', status: 'Ativo', descricao: 'Manutenção de PDVs, balanças, redes e sistemas gerenciais.' },
  { id: 'fnc-10', nome: 'Auxiliar de Limpeza', cbo: '5143-20', setor: 'Limpeza & Zeladoria', status: 'Ativo', descricao: 'Higienização geral de pisos, banheiros e áreas comuns da loja.' },
];

export const COLABORADORES_INICIAIS = [
  {
    id: 'col-1',
    matricula: '1001',
    nome: 'Marcos Vinicius de Souza',
    cpf: '123.456.789-01',
    rg: '12.345.678-9',
    dataNascimento: '1995-04-12',
    telefone: '(11) 98765-4321',
    email: 'marcos.vinicius@bigmaster.com.br',
    setor: 'Mercearia',
    cargo: 'Encarregado de Setor',
    funcao: 'Repositor(a) de Mercadorias',
    tipoContrato: 'CLT',
    dataAdmissao: '2022-03-15',
    salario: '3200.00',
    turno: 'Manhã (07h às 15h20)',
    status: 'Ativo',
    observacoes: 'Líder da equipe de reposição diurna.',
    criadoEm: '2022-03-15T08:00:00.000Z',
  },
  {
    id: 'col-2',
    matricula: '1002',
    nome: 'Beatriz Helena Albuquerque',
    cpf: '234.567.890-12',
    rg: '23.456.789-0',
    dataNascimento: '1998-08-24',
    telefone: '(11) 97654-3210',
    email: 'beatriz.helena@bigmaster.com.br',
    setor: 'Frente de Caixa',
    cargo: 'Operacional',
    funcao: 'Operador(a) de Caixa',
    tipoContrato: 'CLT',
    dataAdmissao: '2023-01-10',
    salario: '1620.00',
    turno: 'Tarde (14h às 22h20)',
    status: 'Ativo',
    observacoes: 'Atendimento ágil e elogios frequentes de clientes.',
    criadoEm: '2023-01-10T08:00:00.000Z',
  },
  {
    id: 'col-3',
    matricula: '1003',
    nome: 'Carlos Eduardo Oliveira',
    cpf: '345.678.901-23',
    rg: '34.567.890-1',
    dataNascimento: '1989-11-05',
    telefone: '(11) 96543-2109',
    email: 'carlos.eduardo@bigmaster.com.br',
    setor: 'Hortifruti',
    cargo: 'Encarregado de Setor',
    funcao: 'Atendente de Hortifruti',
    tipoContrato: 'CLT',
    dataAdmissao: '2021-07-01',
    salario: '3200.00',
    turno: 'Manhã (06h às 14h20)',
    status: 'Ativo',
    observacoes: 'Responsável pela qualidade das bancas de FLV.',
    criadoEm: '2021-07-01T08:00:00.000Z',
  },
  {
    id: 'col-4',
    matricula: '1004',
    nome: 'Juliana Cristina Silva',
    cpf: '456.789.012-34',
    rg: '45.678.901-2',
    dataNascimento: '1993-02-18',
    telefone: '(11) 95432-1098',
    email: 'juliana.silva@bigmaster.com.br',
    setor: 'Padaria & Confeitaria',
    cargo: 'Operador Especialista',
    funcao: 'Padeiro(a) / Confeiteiro(a)',
    tipoContrato: 'CLT',
    dataAdmissao: '2022-10-15',
    salario: '2400.00',
    turno: 'Manhã (05h às 13h20)',
    status: 'Em Férias',
    observacoes: 'Retorno de férias previsto para dia 10 do próximo mês.',
    criadoEm: '2022-10-15T08:00:00.000Z',
  },
  {
    id: 'col-5',
    matricula: '1005',
    nome: 'Josafá Santos',
    cpf: '567.890.123-45',
    rg: '56.789.012-3',
    dataNascimento: '1991-09-14',
    telefone: '(11) 94321-0987',
    email: 'jsa@jsa.com',
    setor: 'Tecnologia da Informação (TI)',
    cargo: 'Analista de Sistemas / TI',
    funcao: 'Técnico de Suporte TI',
    tipoContrato: 'CLT',
    dataAdmissao: '2020-01-05',
    salario: '4200.00',
    turno: 'Comercial (08h às 17h48)',
    status: 'Ativo',
    observacoes: 'Administrador geral de sistemas, redes e infraestrutura.',
    criadoEm: '2020-01-05T08:00:00.000Z',
  },
];

// --- HELPERS DE ARMAZENAMENTO ---
function carregarDoStorage(chave, padrao) {
  try {
    const salvo = localStorage.getItem(chave);
    if (!salvo) {
      localStorage.setItem(chave, JSON.stringify(padrao));
      return padrao;
    }
    return JSON.parse(salvo);
  } catch (err) {
    console.error(`[RH Service] Erro ao carregar ${chave}:`, err);
    return padrao;
  }
}

function salvarNoStorage(chave, dados) {
  try {
    localStorage.setItem(chave, JSON.stringify(dados));
  } catch (err) {
    console.error(`[RH Service] Erro ao salvar ${chave}:`, err);
  }
}

const obterDoStorage = carregarDoStorage;

// ==========================================
// 1. SETORES (ADICIONADOS MANUALMENTE PELO USUÁRIO OU ADMIN)
// ==========================================
export function listarSetores() {
  const dados = carregarDoStorage(STORAGE_SETORES_KEY, SETORES_INICIAIS);
  if (Array.isArray(dados)) {
    // Purga automaticamente setores mockados antigos (sec-1 a sec-10) caso ainda persistam no localStorage
    const MOCK_IDS = ['sec-1', 'sec-2', 'sec-3', 'sec-4', 'sec-5', 'sec-6', 'sec-7', 'sec-8', 'sec-9', 'sec-10'];
    const limpos = dados.filter((s) => !MOCK_IDS.includes(s.id));
    if (limpos.length !== dados.length) {
      salvarNoStorage(STORAGE_SETORES_KEY, limpos);
      return limpos;
    }
    return dados;
  }
  return [];
}

export function salvarSetor(dados) {
  const setores = listarSetores();
  const id = dados.id || `sec-${Date.now()}`;
  const currentUser = getUser();
  const autor = currentUser?.name || currentUser?.email || 'Usuário / Admin';

  const novo = {
    ...dados,
    id,
    criadoPor: dados.criadoPor || autor,
    atualizadoPor: autor,
    atualizadoEm: new Date().toISOString(),
  };

  const index = setores.findIndex((s) => s.id === id);
  if (index >= 0) {
    setores[index] = { ...setores[index], ...novo };
  } else {
    setores.unshift({ ...novo, criadoEm: new Date().toISOString() });
  }

  salvarNoStorage(STORAGE_SETORES_KEY, setores);
  return novo;
}

/**
 * Garante que um setor informado manualmente exista na lista de setores.
 * Se ainda não existir, cria-o e retorna o objeto do setor.
 */
export function garantirSetorExiste(nomeSetor) {
  if (!nomeSetor || !String(nomeSetor).trim()) return null;
  const nomeLimpo = String(nomeSetor).trim();
  const setores = listarSetores();
  const existente = setores.find((s) => s.nome.toLowerCase() === nomeLimpo.toLowerCase());
  if (existente) return existente;

  return salvarSetor({
    nome: nomeLimpo,
    sigla: nomeLimpo.slice(0, 3).toUpperCase(),
    gestor: '',
    ramal: '',
    cor: '#0284c7',
    status: 'Ativo',
    descricao: 'Setor específico adicionado manualmente',
  });
}

export function excluirSetor(id) {
  const setores = listarSetores().filter((s) => s.id !== id);
  salvarNoStorage(STORAGE_SETORES_KEY, setores);
  return true;
}

// ==========================================
// 2. CARGOS
// ==========================================
export function listarCargos() {
  return carregarDoStorage(STORAGE_CARGOS_KEY, CARGOS_INICIAIS);
}

export function salvarCargo(dados) {
  const cargos = listarCargos();
  const id = dados.id || `crg-${Date.now()}`;
  const novo = {
    ...dados,
    id,
    atualizadoEm: new Date().toISOString(),
  };

  const index = cargos.findIndex((c) => c.id === id);
  if (index >= 0) {
    cargos[index] = { ...cargos[index], ...novo };
  } else {
    cargos.unshift({ ...novo, criadoEm: new Date().toISOString() });
  }

  salvarNoStorage(STORAGE_CARGOS_KEY, cargos);
  return novo;
}

export function excluirCargo(id) {
  const cargos = listarCargos().filter((c) => c.id !== id);
  salvarNoStorage(STORAGE_CARGOS_KEY, cargos);
  return true;
}

// ==========================================
// 3. FUNÇÕES
// ==========================================
export function listarFuncoes() {
  return carregarDoStorage(STORAGE_FUNCOES_KEY, FUNCOES_INICIAIS);
}

export function salvarFuncao(dados) {
  const funcoes = listarFuncoes();
  const id = dados.id || `fnc-${Date.now()}`;
  const novo = {
    ...dados,
    id,
    atualizadoEm: new Date().toISOString(),
  };

  const index = funcoes.findIndex((f) => f.id === id);
  if (index >= 0) {
    funcoes[index] = { ...funcoes[index], ...novo };
  } else {
    funcoes.unshift({ ...novo, criadoEm: new Date().toISOString() });
  }

  salvarNoStorage(STORAGE_FUNCOES_KEY, funcoes);
  return novo;
}

export function excluirFuncao(id) {
  const funcoes = listarFuncoes().filter((f) => f.id !== id);
  salvarNoStorage(STORAGE_FUNCOES_KEY, funcoes);
  return true;
}

// ==========================================
// 4. COLABORADORES
// ==========================================
export function listarColaboradores() {
  return carregarDoStorage(STORAGE_COLABORADORES_KEY, COLABORADORES_INICIAIS);
}

export function salvarColaborador(dados) {
  const colaboradores = listarColaboradores();
  const id = dados.id || `col-${Date.now()}`;
  
  // Se não informou matrícula, gera a próxima
  let matricula = dados.matricula;
  if (!matricula) {
    const maxMat = colaboradores.reduce((acc, c) => Math.max(acc, parseInt(c.matricula, 10) || 1000), 1000);
    matricula = String(maxMat + 1);
  }

  const novo = {
    ...dados,
    id,
    matricula,
    atualizadoEm: new Date().toISOString(),
  };

  const index = colaboradores.findIndex((c) => c.id === id);
  if (index >= 0) {
    colaboradores[index] = { ...colaboradores[index], ...novo };
  } else {
    colaboradores.unshift({ ...novo, criadoEm: new Date().toISOString() });
  }

  salvarNoStorage(STORAGE_COLABORADORES_KEY, colaboradores);
  return novo;
}

export function excluirColaborador(id) {
  const colaboradores = listarColaboradores().filter((c) => c.id !== id);
  salvarNoStorage(STORAGE_COLABORADORES_KEY, colaboradores);
  return true;
}

// ==========================================
// 5. FOLHA DE PONTO
// ==========================================
const STORAGE_FOLHA_PONTO_PREFIX = 'jsa_rh_folha_';

export function obterFolhaPonto(colaboradorId, mesAno) {
  if (!colaboradorId || !mesAno) return null;
  const chave = `${STORAGE_FOLHA_PONTO_PREFIX}${colaboradorId}_${mesAno}`;
  try {
    const raw = localStorage.getItem(chave);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('[RH Service] Erro ao carregar folha de ponto:', e);
  }
  return null;
}

export function salvarFolhaPonto(colaboradorId, mesAno, dadosFolha) {
  if (!colaboradorId || !mesAno) return null;
  const chave = `${STORAGE_FOLHA_PONTO_PREFIX}${colaboradorId}_${mesAno}`;
  try {
    const currentUser = getUser();
    const registro = {
      ...dadosFolha,
      colaboradorId,
      mesAno,
      atualizadoPor: currentUser?.name || currentUser?.email || 'Usuário / Admin',
      atualizadoEm: new Date().toISOString(),
    };
    localStorage.setItem(chave, JSON.stringify(registro));
    return registro;
  } catch (e) {
    console.error('[RH Service] Erro ao salvar folha de ponto:', e);
    return null;
  }
}

// ==========================================
// 6. CONTROLE DE PRESENÇA DOS FUNCIONÁRIOS
// ==========================================
const STORAGE_PRESENCA_PREFIX = 'jsa_rh_presenca_';

export function obterControlePresenca(periodoId = 'atual') {
  const chave = `${STORAGE_PRESENCA_PREFIX}${periodoId}`;
  try {
    const raw = localStorage.getItem(chave);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('[RH Service] Erro ao carregar controle de presença:', e);
  }
  return null;
}

export function salvarControlePresenca(periodoId = 'atual', dados) {
  const chave = `${STORAGE_PRESENCA_PREFIX}${periodoId}`;
  try {
    const currentUser = getUser();
    const payload = {
      ...dados,
      periodoId,
      atualizadoPor: currentUser?.name || currentUser?.email || 'Usuário / Admin',
      atualizadoEm: new Date().toISOString(),
    };
    localStorage.setItem(chave, JSON.stringify(payload));
    return payload;
  } catch (e) {
    console.error('[RH Service] Erro ao salvar controle de presença:', e);
    return null;
  }
}

/**
 * Sincroniza as presenças marcadas na planilha de Controle de Presença
 * diretamente para as Folhas de Ponto de cada colaborador cadastrado.
 * - Dias presentes (M+T) recebem a carga de 8h diárias padrão (08h às 12h e 13h às 17h)
 * - Preserva quaisquer horas extras já lançadas ou justificativas
 */
export function sincronizarPresencaComFolhaPonto(presencasPorDataEColaborador = {}, colaboradores = []) {
  if (!presencasPorDataEColaborador) return { alterados: 0 };

  let alterados = 0;
  const mesesAfetados = new Set();
  const mapaColaboradorMes = {}; // { [colaboradorId]: { [mesAno]: folhaAtual } }

  // 1. Mapeia as presenças por data ISO 'YYYY-MM-DD'
  Object.entries(presencasPorDataEColaborador).forEach(([dataIso, colaboradoresMap]) => {
    if (!dataIso || !colaboradoresMap || !dataIso.includes('-')) return;

    const [ano, mes, diaStr] = dataIso.split('-');
    const diaNum = parseInt(diaStr, 10);
    const mesAno = `${ano}-${mes}`;
    mesesAfetados.add(mesAno);

    Object.entries(colaboradoresMap).forEach(([colabId, presenca]) => {
      if (!mapaColaboradorMes[colabId]) {
        mapaColaboradorMes[colabId] = {};
      }
      if (!mapaColaboradorMes[colabId][mesAno]) {
        const existente = obterFolhaPonto(colabId, mesAno) || { registros: {} };
        mapaColaboradorMes[colabId][mesAno] = { ...existente, registros: { ...(existente.registros || {}) } };
      }

      const folha = mapaColaboradorMes[colabId][mesAno];
      const regDiaAtual = folha.registros[diaNum] || {};

      const presenteManha = !!presenca?.m;
      const presenteTarde = !!presenca?.t;

      if (presenteManha && presenteTarde) {
        // Escala 5x2: Carga padrão completa de 8h diárias (Manhã 08:00-12:00 + Tarde 13:00-17:00)
        folha.registros[diaNum] = {
          ...regDiaAtual,
          tipoDia: regDiaAtual.tipoDia || 'NORMAL',
          entrada: regDiaAtual.entrada || '08:00',
          saidaAlmoco: regDiaAtual.saidaAlmoco || '12:00',
          retornoAlmoco: regDiaAtual.retornoAlmoco || '13:00',
          saidaExpediente: regDiaAtual.saidaExpediente || '17:00',
          observacao: regDiaAtual.observacao || 'Presença confirmada no serviço (M+T • 5x2)',
        };
        alterados++;
      } else if (presenteManha) {
        // Apenas manhã (08:00 às 12:00)
        folha.registros[diaNum] = {
          ...regDiaAtual,
          tipoDia: regDiaAtual.tipoDia || 'NORMAL',
          entrada: regDiaAtual.entrada || '08:00',
          saidaAlmoco: '',
          retornoAlmoco: '',
          saidaExpediente: regDiaAtual.saidaExpediente || '12:00',
          observacao: regDiaAtual.observacao || 'Meio período - Manhã',
        };
        alterados++;
      } else if (presenteTarde) {
        // Apenas tarde (13:00 às 17:00)
        folha.registros[diaNum] = {
          ...regDiaAtual,
          tipoDia: regDiaAtual.tipoDia || 'NORMAL',
          entrada: regDiaAtual.entrada || '13:00',
          saidaAlmoco: '',
          retornoAlmoco: '',
          saidaExpediente: regDiaAtual.saidaExpediente || '17:00',
          observacao: regDiaAtual.observacao || 'Meio período - Tarde',
        };
        alterados++;
      }
    });
  });

  // 2. Salva as folhas atualizadas no storage
  Object.entries(mapaColaboradorMes).forEach(([colabId, mesesMap]) => {
    const colabInfo = colaboradores.find((c) => String(c.id) === String(colabId));
    Object.entries(mesesMap).forEach(([mesAno, folha]) => {
      salvarFolhaPonto(colabId, mesAno, {
        ...folha,
        colaboradorNome: colabInfo?.nome || folha.colaboradorNome || 'Colaborador',
        colaboradorMatricula: colabInfo?.matricula || folha.colaboradorMatricula || '',
        colaboradorSetor: colabInfo?.setor || folha.colaboradorSetor || '',
        colaboradorCargo: colabInfo?.cargo || folha.colaboradorCargo || '',
      });
    });
  });

  return { alterados, mesesAfetados: Array.from(mesesAfetados) };
}

// ==========================================
// 7. CONTROLE DE DIÁRIAS & RECIBOS
// ==========================================
const STORAGE_DIARIAS_KEY = 'jsa_rh_diarias';

export function listarDiarias() {
  return carregarDoStorage(STORAGE_DIARIAS_KEY, []);
}

export function salvarDiaria(dadosDiaria) {
  const diarias = listarDiarias();
  const currentUser = getUser();
  const id = dadosDiaria.id || `dia-${Date.now()}`;

  const registro = {
    ...dadosDiaria,
    id,
    criadoPor: currentUser?.name || currentUser?.email || 'Usuário / Admin',
    criadoEm: dadosDiaria.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  const idx = diarias.findIndex((d) => d.id === id);
  if (idx >= 0) {
    diarias[idx] = registro;
  } else {
    diarias.unshift(registro);
  }

  salvarNoStorage(STORAGE_DIARIAS_KEY, diarias);
  return registro;
}

export function excluirDiaria(id) {
  const diarias = listarDiarias().filter((d) => d.id !== id);
  salvarNoStorage(STORAGE_DIARIAS_KEY, diarias);
  return true;
}

// ==========================================
// 8. CONTROLE DE ATESTADOS MÉDICOS
// ==========================================
const STORAGE_ATESTADOS_KEY = 'jsa_rh_atestados';

export function listarAtestados() {
  return carregarDoStorage(STORAGE_ATESTADOS_KEY, []);
}

export function salvarAtestado(dadosAtestado) {
  const atestados = listarAtestados();
  const currentUser = getUser();
  const id = dadosAtestado.id || `att-${Date.now()}`;

  const registro = {
    ...dadosAtestado,
    id,
    criadoPor: currentUser?.name || currentUser?.email || 'Usuário / RH',
    criadoEm: dadosAtestado.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  const idx = atestados.findIndex((a) => a.id === id);
  if (idx >= 0) {
    atestados[idx] = registro;
  } else {
    atestados.unshift(registro);
  }

  salvarNoStorage(STORAGE_ATESTADOS_KEY, atestados);
  return registro;
}

export function excluirAtestado(id) {
  const atestados = listarAtestados().filter((a) => a.id !== id);
  salvarNoStorage(STORAGE_ATESTADOS_KEY, atestados);
  return true;
}

/**
 * Lança o atestado médico e o introduz automaticamente na Folha de Ponto do colaborador
 */
export function lancarAtestadoComFolhaPonto(dadosAtestado) {
  const atestadoSalvo = salvarAtestado(dadosAtestado);
  const { colaboradorId, tipoAtestado } = dadosAtestado;

  if (!colaboradorId) return atestadoSalvo;

  const colaboradores = listarColaboradores();
  const colabInfo = colaboradores.find((c) => String(c.id) === String(colaboradorId));

  if (tipoAtestado === 'DIAS') {
    // Período de dias (pode abranger 1 ou mais dias, inclusive cruzando meses)
    const dataIni = new Date(dadosAtestado.dataInicio + 'T00:00:00');
    const dataFim = new Date((dadosAtestado.dataFim || dadosAtestado.dataInicio) + 'T00:00:00');

    // Agrupamento por mesAno: { '2026-09': [dia1, dia2, ...] }
    const diasPorMesAno = {};
    const atual = new Date(dataIni);

    while (atual <= dataFim) {
      const ano = atual.getFullYear();
      const mes = String(atual.getMonth() + 1).padStart(2, '0');
      const diaNum = atual.getDate();
      const mesAno = `${ano}-${mes}`;

      if (!diasPorMesAno[mesAno]) {
        diasPorMesAno[mesAno] = [];
      }
      diasPorMesAno[mesAno].push(diaNum);

      atual.setDate(atual.getDate() + 1);
    }

    // Para cada mês afetado, atualiza os registros da folha de ponto
    Object.entries(diasPorMesAno).forEach(([mesAno, diasArr]) => {
      const folhaExistente = obterFolhaPonto(colaboradorId, mesAno) || { registros: {} };
      const registros = { ...(folhaExistente.registros || {}) };

      diasArr.forEach((diaNum) => {
        const obsPartes = [
          'Atestado Médico',
          dadosAtestado.diasQtd ? `(${dadosAtestado.diasQtd} dia${dadosAtestado.diasQtd > 1 ? 's' : ''})` : '',
          dadosAtestado.cid ? `CID: ${dadosAtestado.cid}` : '',
          dadosAtestado.medicoNome ? `${dadosAtestado.medicoNome}` : '',
          dadosAtestado.crmCro ? `${dadosAtestado.crmCro}` : '',
        ].filter(Boolean);

        registros[diaNum] = {
          ...(registros[diaNum] || {}),
          tipoDia: 'ATESTADO',
          entrada: '',
          saidaAlmoco: '',
          retornoAlmoco: '',
          saidaExpediente: '',
          observacao: obsPartes.join(' • '),
        };
      });

      salvarFolhaPonto(colaboradorId, mesAno, {
        ...folhaExistente,
        colaboradorNome: colabInfo?.nome || folhaExistente.colaboradorNome || 'Colaborador',
        colaboradorMatricula: colabInfo?.matricula || folhaExistente.colaboradorMatricula || '',
        colaboradorSetor: colabInfo?.setor || folhaExistente.colaboradorSetor || '',
        colaboradorCargo: colabInfo?.cargo || folhaExistente.colaboradorCargo || '',
        registros,
      });
    });
  } else if (tipoAtestado === 'HORAS') {
    // Declaração de Horas (data pontual)
    const dataStr = dadosAtestado.data || dadosAtestado.dataInicio;
    if (dataStr) {
      const [ano, mes, diaStr] = dataStr.split('-');
      const diaNum = parseInt(diaStr, 10);
      const mesAno = `${ano}-${mes}`;

      const folhaExistente = obterFolhaPonto(colaboradorId, mesAno) || { registros: {} };
      const registros = { ...(folhaExistente.registros || {}) };
      const regAtual = registros[diaNum] || {};

      const obsHoras = [
        `Atestado de Horas (${dadosAtestado.horaInicio || '00:00'} às ${dadosAtestado.horaFim || '00:00'})`,
        dadosAtestado.cid ? `CID: ${dadosAtestado.cid}` : '',
        dadosAtestado.medicoNome ? `${dadosAtestado.medicoNome}` : '',
      ].filter(Boolean).join(' • ');

      registros[diaNum] = {
        ...regAtual,
        tipoDia: regAtual.tipoDia || 'NORMAL',
        observacao: regAtual.observacao ? `${regAtual.observacao} | ${obsHoras}` : obsHoras,
      };

      salvarFolhaPonto(colaboradorId, mesAno, {
        ...folhaExistente,
        colaboradorNome: colabInfo?.nome || folhaExistente.colaboradorNome || 'Colaborador',
        colaboradorMatricula: colabInfo?.matricula || folhaExistente.colaboradorMatricula || '',
        colaboradorSetor: colabInfo?.setor || folhaExistente.colaboradorSetor || '',
        colaboradorCargo: colabInfo?.cargo || folhaExistente.colaboradorCargo || '',
        registros,
      });
    }
  }

  return atestadoSalvo;
}

// ==========================================
// 9. MODALIDADES DISCIPLINARES & CONTRATUAIS
// (Advertência, Suspensão, Aviso Prévio, Desligamento)
// ==========================================
const STORAGE_MODALIDADES_KEY = 'jsa_rh_modalidades';

export function listarModalidades() {
  return carregarDoStorage(STORAGE_MODALIDADES_KEY, []);
}

export function salvarModalidade(dadosModalidade) {
  const modalidades = listarModalidades();
  const currentUser = getUser();
  const id = dadosModalidade.id || `mod-${Date.now()}`;

  const registro = {
    ...dadosModalidade,
    id,
    criadoPor: currentUser?.name || currentUser?.email || 'Usuário / RH',
    criadoEm: dadosModalidade.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  const idx = modalidades.findIndex((m) => m.id === id);
  if (idx >= 0) {
    modalidades[idx] = registro;
  } else {
    modalidades.unshift(registro);
  }

  salvarNoStorage(STORAGE_MODALIDADES_KEY, modalidades);

  // Se for Desligamento, atualiza o status do colaborador para 'Desligado'
  if (registro.modalidade === 'DESLIGAMENTO' && registro.colaboradorId) {
    const colaboradores = listarColaboradores();
    const colab = colaboradores.find((c) => String(c.id) === String(registro.colaboradorId));
    if (colab) {
      salvarColaborador({
        ...colab,
        status: 'Desligado',
        dataDesligamento: registro.dataDesligamento || registro.dataEvento,
        motivoDesligamento: registro.tipoDesligamento || registro.motivo,
      });
    }
  }

  // Se for Suspensão com datas, introduz na folha de ponto como falta disciplinar justificada pela suspensão
  if (registro.modalidade === 'SUSPENSAO' && registro.colaboradorId && registro.dataInicio && registro.dataFim) {
    const dataIni = new Date(registro.dataInicio + 'T00:00:00');
    const dataFim = new Date(registro.dataFim + 'T00:00:00');
    const atual = new Date(dataIni);

    const diasPorMesAno = {};
    while (atual <= dataFim) {
      const ano = atual.getFullYear();
      const mes = String(atual.getMonth() + 1).padStart(2, '0');
      const diaNum = atual.getDate();
      const mesAno = `${ano}-${mes}`;
      if (!diasPorMesAno[mesAno]) diasPorMesAno[mesAno] = [];
      diasPorMesAno[mesAno].push(diaNum);
      atual.setDate(atual.getDate() + 1);
    }

    Object.entries(diasPorMesAno).forEach(([mesAno, diasArr]) => {
      const folhaExistente = obterFolhaPonto(registro.colaboradorId, mesAno) || { registros: {} };
      const registros = { ...(folhaExistente.registros || {}) };
      diasArr.forEach((diaNum) => {
        registros[diaNum] = {
          ...(registros[diaNum] || {}),
          tipoDia: 'FALTA',
          entrada: '',
          saidaAlmoco: '',
          retornoAlmoco: '',
          saidaExpediente: '',
          observacao: `Suspensão Disciplinar (${registro.diasSuspensao || 1}d) - ${registro.motivo || 'Falta Disciplinar'}`,
        };
      });
      salvarFolhaPonto(registro.colaboradorId, mesAno, {
        ...folhaExistente,
        registros,
      });
    });
  }

  return registro;
}

export function excluirModalidade(id) {
  const modalidades = listarModalidades().filter((m) => m.id !== id);
  salvarNoStorage(STORAGE_MODALIDADES_KEY, modalidades);
  return true;
}
