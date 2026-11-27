// src/utils/fazendasData.js

/**
 * Informações cadastrais e institucionais das Fazendas do Grupo
 */
export const DADOS_FAZENDAS = {
  'Fazenda Triunfo': {
    nome: 'Fazenda Triunfo',
    nomeFantasia: 'FAZENDA TRIUNFO VIII',
    razaoSocial: 'FAZENDA TRIUNFO VIII - AGROPECUÁRIA & PRODUÇÃO RURAL LTDA',
    cnpjCei: '04.281.932/0001-44',
    inscricaoEstadual: '13.542.890-1',
    endereco: 'Rodovia MT-130, Km 42 - Zona Rural',
    cidade: 'Rondonópolis',
    uf: 'MT',
    cep: '78700-000',
    telefone: '(65) 3624-9100',
    ramoAtividade: 'Agropecuária, Criação de Bovinos e Cultivo de Grãos',
    icone: '🌾',
    corTema: '#eab308',
  },
  'Fazenda Água Boa': {
    nome: 'Fazenda Água Boa',
    nomeFantasia: 'FAZENDA ÁGUA BOA',
    razaoSocial: 'FAZENDA ÁGUA BOA - RECURSOS NATURAIS & AGROPECUÁRIA LTDA',
    cnpjCei: '04.281.932/0002-25',
    inscricaoEstadual: '13.542.890-2',
    endereco: 'Estrada da Água Boa, Km 18 - Zona Rural',
    cidade: 'Água Boa',
    uf: 'MT',
    cep: '78635-000',
    telefone: '(66) 3468-2200',
    ramoAtividade: 'Pecuária Intensiva e Manejo de Pastagens Sustentáveis',
    icone: '🌱',
    corTema: '#10b981',
  },
  'Fazenda Nego Velho': {
    nome: 'Fazenda Nego Velho',
    nomeFantasia: 'FAZENDA NEGO VELHO',
    razaoSocial: 'FAZENDA NEGO VELHO - PRODUÇÃO AGRÍCOLA & OPERAÇÕES DE CAMPO LTDA',
    cnpjCei: '04.281.932/0003-06',
    inscricaoEstadual: '13.542.890-3',
    endereco: 'Gleba Rio Vermelho, Rodovia MT-270, Km 25 - Zona Rural',
    cidade: 'Rondonópolis',
    uf: 'MT',
    cep: '78750-000',
    telefone: '(65) 3624-9200',
    ramoAtividade: 'Cultivo de Soja, Milho e Operações de Maquinário Agrícola',
    icone: '🚜',
    corTema: '#f97316',
  },
};

export const LISTA_FAZENDAS = Object.keys(DADOS_FAZENDAS);
export const FAZENDAS_INFO = DADOS_FAZENDAS;

/**
 * Retorna os dados completos da Fazenda com base no nome cadastrado
 */
export function obterDadosFazenda(fazendaOuFilial) {
  if (!fazendaOuFilial) return DADOS_FAZENDAS['Fazenda Triunfo'];
  const str = String(fazendaOuFilial).trim().toLowerCase();

  if (str.includes('triunfo')) return DADOS_FAZENDAS['Fazenda Triunfo'];
  if (str.includes('água boa') || str.includes('agua boa')) return DADOS_FAZENDAS['Fazenda Água Boa'];
  if (str.includes('nego velho')) return DADOS_FAZENDAS['Fazenda Nego Velho'];
  if (str.includes('big master')) {
    return {
      nome: 'Big Master',
      nomeFantasia: 'BIG MASTER',
      razaoSocial: 'BIG MASTER SUPERMERCADOS LTDA',
      cnpjCei: '04.281.932/0001-44',
      inscricaoEstadual: '13.542.890-1',
      endereco: 'Rua Fernando Corrêa da Costa, 123 - Centro',
      cidade: 'Rondonópolis',
      uf: 'MT',
      cep: '78700-000',
      telefone: '(66) 3411-2000',
      ramoAtividade: 'Supermercados e Comércio Varejista',
      icone: '🛒',
      corTema: '#2563eb',
    };
  }

// Para filiais genéricas
  return {
    nome: fazendaOuFilial,
    nomeFantasia: String(fazendaOuFilial).toUpperCase(),
    razaoSocial: `${String(fazendaOuFilial).toUpperCase()} - UNIDADE OPERACIONAL`,
    cnpjCei: '04.281.932/0001-44',
    inscricaoEstadual: '13.542.890-1',
    endereco: 'Unidade Agropecuária - Zona Rural',
    cidade: 'Mato Grosso',
    uf: 'MT',
    cep: '78000-000',
    telefone: '(65) 3624-9100',
    ramoAtividade: 'Operações e Produção Rural',
    icone: '🌾',
    corTema: '#38bdf8',
  };
}

/**
 * Detecta se o usuário autenticado ou fornecido pertence a uma Fazenda
 * e retorna os dados completos da Fazenda correspondente (ou null se for usuário geral/JSA).
 */
export function detectarFazendaUsuario(user) {
  let targetUser = user;
  if (!targetUser && typeof window !== 'undefined') {
    try {
      targetUser = JSON.parse(localStorage.getItem('user') || localStorage.getItem('currentUser') || '{}');
    } catch {
      targetUser = null;
    }
  }
  if (!targetUser || typeof targetUser !== 'object') return null;

  // 1. Checagem direta em user.fazenda ou user.filial
  const rawFilial = targetUser.fazenda || targetUser.filial;
  if (rawFilial) {
    const str = String(rawFilial).toLowerCase();
    if (str.includes('triunfo')) return DADOS_FAZENDAS['Fazenda Triunfo'];
    if (str.includes('água boa') || str.includes('agua boa')) return DADOS_FAZENDAS['Fazenda Água Boa'];
    if (str.includes('nego velho')) return DADOS_FAZENDAS['Fazenda Nego Velho'];
    if (str.includes('fazenda')) return obterDadosFazenda(rawFilial);
  }

  // 2. Busca secundária na lista de usuários cadastrados nos containers (localStorage 'users' e 'auth_users')
  try {
    const rawUsers = localStorage.getItem("users") || localStorage.getItem("auth_users");
    if (rawUsers) {
      const list = JSON.parse(rawUsers);
      const email = String(user.email || "").toLowerCase().trim();
      const username = String(user.username || "").toLowerCase().trim();
      const id = String(user.id || "").trim();
      const name = String(user.name || user.nome || "").toLowerCase().trim();

      const found = list.find((item) => {
        if (!item) return false;
        if (id && String(item.id).trim() === id) return true;
        if (email && String(item.email || "").toLowerCase().trim() === email) return true;
        if (username && String(item.username || "").toLowerCase().trim() === username) return true;
        if (name && String(item.name || item.nome || "").toLowerCase().trim() === name) return true;
        return false;
      });

      if (found) {
        const fStr = String(found.fazenda || found.filial || "").toLowerCase();
        if (fStr.includes('triunfo')) return DADOS_FAZENDAS['Fazenda Triunfo'];
        if (fStr.includes('água boa') || fStr.includes('agua boa')) return DADOS_FAZENDAS['Fazenda Água Boa'];
        if (fStr.includes('nego velho')) return DADOS_FAZENDAS['Fazenda Nego Velho'];
        if (fStr.includes('fazenda')) return obterDadosFazenda(found.fazenda || found.filial);
      }
    }
  } catch {}

  // 3. Busca terciária em colaboradores do RH (localStorage 'jsa_rh_colaboradores')
  try {
    const rawColabs = localStorage.getItem("jsa_rh_colaboradores");
    if (rawColabs) {
      const colabs = JSON.parse(rawColabs);
      const email = String(user.email || "").toLowerCase().trim();
      const name = String(user.name || user.nome || "").toLowerCase().trim();

      const found = colabs.find((c) => {
        if (!c) return false;
        if (email && String(c.email || "").toLowerCase().trim() === email) return true;
        if (name && String(c.nome || "").toLowerCase().trim() === name) return true;
        return false;
      });

      if (found) {
        const fStr = String(found.fazenda || found.filial || "").toLowerCase();
        if (fStr.includes('triunfo')) return DADOS_FAZENDAS['Fazenda Triunfo'];
        if (fStr.includes('água boa') || fStr.includes('agua boa')) return DADOS_FAZENDAS['Fazenda Água Boa'];
        if (fStr.includes('nego velho')) return DADOS_FAZENDAS['Fazenda Nego Velho'];
        if (fStr.includes('fazenda')) return obterDadosFazenda(found.fazenda || found.filial);
      }
    }
  } catch {}

  return null;
}
