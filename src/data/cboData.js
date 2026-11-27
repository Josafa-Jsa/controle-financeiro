// src/data/cboData.js
// Catálogo completo de CBO (Classificação Brasileira de Ocupações) focado em Supermercados, Varejo, Alimentação, Logística e Geral

export const CBO_CATALOGO_PADRAO = [
  // --- FRENTE DE CAIXA & ATENDIMENTO ---
  {
    codigo: '4211-25',
    titulo: 'Operador de Caixa',
    sinonimos: ['Caixa de supermercado', 'Caixa', 'Operadora de caixa', 'Recepcionista de caixa'],
    categoria: 'Frente de Caixa & Atendimento',
    descricao: 'Atendimento a clientes, registro de mercadorias no PDV e recebimento de pagamentos.',
  },
  {
    codigo: '4211-15',
    titulo: 'Fiscal de Caixa',
    sinonimos: ['Líder de frente de caixa', 'Fiscal de PDV', 'Monitor de caixa'],
    categoria: 'Frente de Caixa & Atendimento',
    descricao: 'Suporte a operadores de caixa, realização de sangrias, cancelamentos e estornos.',
  },
  {
    codigo: '7841-05',
    titulo: 'Empacotador a Mão (Embalador)',
    sinonimos: ['Empacotador', 'Embalador', 'Ajudante de caixa', 'Empacotador de mercadorias'],
    categoria: 'Frente de Caixa & Atendimento',
    descricao: 'Acondicionamento de mercadorias em sacolas e apoio aos clientes no caixa.',
  },
  {
    codigo: '5211-40',
    titulo: 'Atendente de Balcão',
    sinonimos: ['Balconista', 'Atendente de loja', 'Atendente'],
    categoria: 'Frente de Caixa & Atendimento',
    descricao: 'Atendimento aos clientes, pesagem e fornecimento de informações.',
  },
  {
    codigo: '5211-10',
    titulo: 'Vendedor de Comércio Varejista',
    sinonimos: ['Vendedor', 'Vendedora', 'Atendente de vendas'],
    categoria: 'Frente de Caixa & Atendimento',
    descricao: 'Venda de produtos no comércio varejista e orientação a clientes.',
  },

  // --- REPOSIÇÃO & MERCEARIA ---
  {
    codigo: '5211-25',
    titulo: 'Repositor de Mercadorias',
    sinonimos: ['Repositor', 'Repositora', 'Promotor de vendas', 'Abastecedor de gôndolas', 'Mercearia'],
    categoria: 'Mercearia & Reposição',
    descricao: 'Reposição de produtos nas gôndolas, conferência de validades e precificação.',
  },
  {
    codigo: '5143-25',
    titulo: 'Trabalhador da Manutenção de Mercadorias / Repositor',
    sinonimos: ['Repositor de gôndola', 'Arrumador de prateleiras'],
    categoria: 'Mercearia & Reposição',
    descricao: 'Organização, limpeza e abastecimento de produtos nas áreas de venda.',
  },

  // --- AÇOUGUE & PEIXARIA ---
  {
    codigo: '8411-05',
    titulo: 'Açougueiro',
    sinonimos: ['Açougueira', 'Cortador de carnes', 'Atendente de açougue', 'Carne'],
    categoria: 'Açougue & Peixaria',
    descricao: 'Corte, desossa, pesagem e manipulação higiênica de carnes e derivados.',
  },
  {
    codigo: '8485-15',
    titulo: 'Desossador',
    sinonimos: ['Desossador de carnes', 'Cortador de carcaças'],
    categoria: 'Açougue & Peixaria',
    descricao: 'Desossa de carcaças de bovinos, suínos e aves com precisão e rendimento.',
  },
  {
    codigo: '8485-20',
    titulo: 'Peixeiro (Comércio Varejista)',
    sinonimos: ['Atendente de peixaria', 'Tratador de peixes', 'Peixaria'],
    categoria: 'Açougue & Peixaria',
    descricao: 'Limpeza, corte, filetagem e atendimento no balcão de pescados e frutos do mar.',
  },
  {
    codigo: '5135-05',
    titulo: 'Auxiliar de Açougue',
    sinonimos: ['Ajudante de açougueiro', 'Auxiliar de carnes'],
    categoria: 'Açougue & Peixaria',
    descricao: 'Apoio na embalagem, moagem de carne, limpeza e organização da câmara fria.',
  },

  // --- PADARIA, CONFEITARIA & FRIOS ---
  {
    codigo: '8414-05',
    titulo: 'Padeiro / Confeiteiro',
    sinonimos: ['Padeiro', 'Confeiteiro', 'Padeira', 'Confeiteira', 'Panificador'],
    categoria: 'Padaria & Confeitaria',
    descricao: 'Produção diária de pães franceses, especiais, bolos, tortas e doces.',
  },
  {
    codigo: '8483-05',
    titulo: 'Padeiro',
    sinonimos: ['Masseiro', 'Forneiro de padaria', 'Padeiro geral'],
    categoria: 'Padaria & Confeitaria',
    descricao: 'Preparo de massas, modelagem, fermentação e forneamento de pães.',
  },
  {
    codigo: '8483-10',
    titulo: 'Confeiteiro',
    sinonimos: ['Doceiro', 'Boleiro', 'Confeiteira artística'],
    categoria: 'Padaria & Confeitaria',
    descricao: 'Elaboração e decoração de doces, bolos confeitados, tortas finas e sobremesas.',
  },
  {
    codigo: '8417-10',
    titulo: 'Salgadeiro',
    sinonimos: ['Fritador', 'Produtor de salgados', 'Salgadeira'],
    categoria: 'Padaria & Confeitaria',
    descricao: 'Produção de salgados fritos e assados, esfirras, coxinhas e empadas.',
  },
  {
    codigo: '8485-05',
    titulo: 'Atendente de Frios e Laticínios (Fatiador)',
    sinonimos: ['Fatiador de frios', 'Balconista de laticínios', 'Atendente de frios'],
    categoria: 'Frios & Laticínios',
    descricao: 'Fatiamento de queijos e embutidos, pesagem, etiquetagem e reposição da ilha de frios.',
  },

  // --- HORTIFRUTI (FLV) ---
  {
    codigo: '5211-10',
    titulo: 'Atendente de Hortifruti (FLV)',
    sinonimos: ['Hortifruti', 'Verdureiro', 'Fruteiro', 'Repositor de hortifruti', 'FLV'],
    categoria: 'Hortifruti',
    descricao: 'Seleção, higienização, pesagem e exposição organizada de frutas, legumes e verduras.',
  },
  {
    codigo: '6220-20',
    titulo: 'Trabalhador da Horticultura / Selecionador',
    sinonimos: ['Classificador de frutas e legumes', 'Auxiliar de hortifruti'],
    categoria: 'Hortifruti',
    descricao: 'Classificação por maturação, descarte adequado de perdas e arrumação dos expositores.',
  },

  // --- DEPÓSITO, LOGÍSTICA & ESTOQUE ---
  {
    codigo: '4141-10',
    titulo: 'Conferente de Carga e Descarga',
    sinonimos: ['Conferente', 'Conferente de mercadorias', 'Recebedor de cargas'],
    categoria: 'Depósito & Logística',
    descricao: 'Conferência física e fiscal de mercadorias no recebimento, controle de lotes e avarias.',
  },
  {
    codigo: '4141-05',
    titulo: 'Almoxarife / Estoquista',
    sinonimos: ['Estoquista', 'Almoxarife', 'Auxiliar de estoque', 'Controlador de estoque'],
    categoria: 'Depósito & Logística',
    descricao: 'Armazenagem, endereçamento físico, contagem de inventário e separação de pedidos.',
  },
  {
    codigo: '7822-20',
    titulo: 'Operador de Empilhadeira',
    sinonimos: ['Empilhadeirista', 'Operador de transpaleteira'],
    categoria: 'Depósito & Logística',
    descricao: 'Movimentação e verticalização de paletes de alta tonelagem no depósito e estoque.',
  },
  {
    codigo: '7832-15',
    titulo: 'Carregador e Descarregador de Caminhões',
    sinonimos: ['Ajudante de carga', 'Chapa', 'Descarga', 'Ajudante de depósito'],
    categoria: 'Depósito & Logística',
    descricao: 'Carregamento e descarregamento braçal de caixas, engradados e fardos no depósito.',
  },
  {
    codigo: '7823-10',
    titulo: 'Motorista de Furgão ou Veículo Leve',
    sinonimos: ['Motorista de entregas', 'Entregador', 'Motorista utilitário'],
    categoria: 'Depósito & Logística',
    descricao: 'Transporte e entrega rápida de encomendas e compras a domicílio aos clientes.',
  },
  {
    codigo: '7825-10',
    titulo: 'Motorista de Caminhão',
    sinonimos: ['Motorista de caminhão pesado', 'Caminhoneiro da empresa', 'Motorista carreta'],
    categoria: 'Depósito & Logística',
    descricao: 'Transporte rodoviário de mercadorias entre centros de distribuição e lojas da rede.',
  },

  // --- PREVENÇÃO DE PERDAS & SEGURANÇA ---
  {
    codigo: '5173-30',
    titulo: 'Fiscal de Prevenção de Perdas',
    sinonimos: ['Fiscal de loja', 'Prevenção de perdas', 'Monitor CFTV', 'Fiscal de salão'],
    categoria: 'Prevenção de Perdas & Segurança',
    descricao: 'Monitoramento por câmeras (CFTV), ronda no piso de vendas, conferência de saídas e averiguações.',
  },
  {
    codigo: '5174-10',
    titulo: 'Porteiro / Vigia',
    sinonimos: ['Porteiro', 'Vigia', 'Controlador de acesso', 'Guarita'],
    categoria: 'Prevenção de Perdas & Segurança',
    descricao: 'Controle de entrada e saída de funcionários, fornecedores e prestadores de serviço.',
  },

  // --- LIMPEZA & ZELADORIA ---
  {
    codigo: '5143-20',
    titulo: 'Auxiliar de Limpeza (Faxineiro)',
    sinonimos: ['Faxineiro', 'Auxiliar de limpeza', 'Limpador', 'Auxiliar de conservação'],
    categoria: 'Limpeza & Zeladoria',
    descricao: 'Higienização e desinfecção de salão de vendas, sanitários, áreas operacionais e refeitório.',
  },
  {
    codigo: '5143-10',
    titulo: 'Auxiliar de Serviços Gerais (Zelador)',
    sinonimos: ['Zelador', 'Serviços gerais', 'ASG', 'Encarregado de limpeza'],
    categoria: 'Limpeza & Zeladoria',
    descricao: 'Manutenção predial leve, pequenos reparos, conservação e limpeza das instalações.',
  },

  // --- TECNOLOGIA DA INFORMAÇÃO (TI) ---
  {
    codigo: '3172-10',
    titulo: 'Técnico de Suporte TI',
    sinonimos: ['Técnico de informática', 'Suporte técnico', 'Helpdesk', 'Técnico de PDV', 'TI'],
    categoria: 'Tecnologia da Informação (TI)',
    descricao: 'Suporte a caixas PDV, balanças eletrônicas, impressoras fiscais, rede local e computadores.',
  },
  {
    codigo: '3171-10',
    titulo: 'Programador de Sistemas de Informação',
    sinonimos: ['Desenvolvedor de software', 'Dev', 'Programador', 'Analista desenvolvedor'],
    categoria: 'Tecnologia da Informação (TI)',
    descricao: 'Desenvolvimento e manutenção de sistemas web, automação interna e integrações de banco de dados.',
  },
  {
    codigo: '2124-10',
    titulo: 'Analista de Redes e Infraestrutura',
    sinonimos: ['Administrador de redes', 'Analista de infra'],
    categoria: 'Tecnologia da Informação (TI)',
    descricao: 'Gerenciamento de servidores, firewalls, backups em nuvem e links dedicados.',
  },

  // --- ADMINISTRATIVO, RH & COMPRAS ---
  {
    codigo: '4110-10',
    titulo: 'Assistente Administrativo',
    sinonimos: ['Auxiliar administrativo', 'Assistente de escritório', 'Administrativo'],
    categoria: 'Administrativo & Financeiro',
    descricao: 'Rotinas administrativas, controle de planilhas, arquivo e atendimento corporativo.',
  },
  {
    codigo: '4110-05',
    titulo: 'Auxiliar de Escritório em Geral',
    sinonimos: ['Auxiliar de escritório', 'Auxiliar operacional'],
    categoria: 'Administrativo & Financeiro',
    descricao: 'Digitação de documentos, conferência de malotes e apoio aos setores administrativos.',
  },
  {
    codigo: '4131-10',
    titulo: 'Auxiliar de Contabilidade / Faturamento',
    sinonimos: ['Faturista', 'Auxiliar fiscal', 'Assistente contábil'],
    categoria: 'Administrativo & Financeiro',
    descricao: 'Lançamento de notas fiscais, conferência de impostos e apoio ao faturamento diário.',
  },
  {
    codigo: '4132-10',
    titulo: 'Caixa de Tesouraria / Financeiro',
    sinonimos: ['Tesoureiro', 'Assistente financeiro', 'Operador de tesouraria'],
    categoria: 'Administrativo & Financeiro',
    descricao: 'Conferência de fechamento diário de cofres, sangrias de caixas e depósitos bancários.',
  },
  {
    codigo: '3541-25',
    titulo: 'Assistente de Compras / Comprador',
    sinonimos: ['Comprador', 'Assistente de compras', 'Analista de suprimentos'],
    categoria: 'Administrativo & Financeiro',
    descricao: 'Cotação com fornecedores, negociação de preços de atacado e emissão de pedidos de compra.',
  },
  {
    codigo: '2524-05',
    titulo: 'Analista de Recursos Humanos',
    sinonimos: ['Analista de RH', 'Assistente de RH', 'RH'],
    categoria: 'Recursos Humanos',
    descricao: 'Processos de recrutamento, seleção, treinamento, integração e gestão de benefícios.',
  },
  {
    codigo: '4110-30',
    titulo: 'Auxiliar de Departamento Pessoal',
    sinonimos: ['Assistente de DP', 'Auxiliar de DP', 'DP'],
    categoria: 'Recursos Humanos',
    descricao: 'Apuração de folha de ponto, controle de atestados, férias, admissões e rescisões.',
  },

  // --- LIDERANÇA & GESTÃO DE LOJA ---
  {
    codigo: '1414-10',
    titulo: 'Gerente Geral de Loja / Supermercado',
    sinonimos: ['Gerente de supermercado', 'Gerente geral', 'Gerente de loja', 'Diretor de loja'],
    categoria: 'Liderança & Gestão',
    descricao: 'Gestão estratégica de metas, faturamento, equipes, atendimento e operação da loja.',
  },
  {
    codigo: '1414-15',
    titulo: 'Encarregado de Seção / Líder de Setor',
    sinonimos: ['Encarregado', 'Líder de setor', 'Supervisor de seção', 'Chefe de seção'],
    categoria: 'Liderança & Gestão',
    descricao: 'Supervisão direta das rotinas e colaboradores de uma seção específica do supermercado.',
  },
  {
    codigo: '1414-20',
    titulo: 'Subgerente de Loja',
    sinonimos: ['Subgerente', 'Assistente de gerência'],
    categoria: 'Liderança & Gestão',
    descricao: 'Apoio ao gerente geral na supervisão de turnos, abertura e fechamento da loja.',
  },

  // --- MANUTENÇÃO PREDIAL & REFRIGERAÇÃO ---
  {
    codigo: '7257-05',
    titulo: 'Mecânico de Refrigeração e Climatização',
    sinonimos: ['Técnico de refrigeração', 'Mecânico de câmaras frias', 'Refrigeração'],
    categoria: 'Manutenção Predial',
    descricao: 'Manutenção preventiva e corretiva de balcões refrigerados, câmaras frias e chillers.',
  },
  {
    codigo: '7156-15',
    titulo: 'Eletricista de Manutenção Predial',
    sinonimos: ['Eletricista', 'Técnico em eletrotécnica'],
    categoria: 'Manutenção Predial',
    descricao: 'Manutenção de quadros elétricos de força, geradores, no-breaks e iluminação da loja.',
  },
];

const LOCAL_STORAGE_CBO_KEY = 'jsa_custom_cbos_v1';

// Função para obter CBOs customizados cadastrados pelo usuário
export function getCustomCbos() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_CBO_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('Erro ao ler CBOs customizados:', err);
    return [];
  }
}

// Salva uma nova CBO personalizada pelo usuário
export function salvarCustomCbo(novaCbo) {
  try {
    const customList = getCustomCbos();
    // Verifica se já existe pelo código
    const index = customList.findIndex((c) => c.codigo.trim() === novaCbo.codigo.trim());
    let atualizada = [];
    if (index >= 0) {
      customList[index] = { ...customList[index], ...novaCbo };
      atualizada = customList;
    } else {
      atualizada = [novaCbo, ...customList];
    }
    localStorage.setItem(LOCAL_STORAGE_CBO_KEY, JSON.stringify(atualizada));
    return atualizada;
  } catch (err) {
    console.error('Erro ao salvar CBO customizada:', err);
    return [];
  }
}

// Retorna todos os CBOs (padrões + customizados)
export function getTodosCbos() {
  const custom = getCustomCbos();
  const codigosCustom = new Set(custom.map((c) => c.codigo.trim()));
  // CBOs padrões que não foram sobrescritos
  const padroesFiltrados = CBO_CATALOGO_PADRAO.filter((c) => !codigosCustom.has(c.codigo.trim()));
  return [...custom, ...padroesFiltrados];
}

// Normalizador de texto para busca sem acentos e minúsculo
export function normalizarTexto(txt = '') {
  return txt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Sugere uma CBO com base no nome da função informado e no setor vinculado.
 * Retorna o objeto CBO ou null se não encontrar correspondência clara.
 */
export function detectarCboSugerido(nomeFuncao = '', setor = '') {
  const nFuncao = normalizarTexto(nomeFuncao);
  const nSetor = normalizarTexto(setor);

  if (!nFuncao && !nSetor) return null;

  const catalogo = getTodosCbos();

  // 1. Tenta correspondência direta no código CBO digitado
  const porCodigo = catalogo.find((c) => normalizarTexto(c.codigo) === nFuncao);
  if (porCodigo) return porCodigo;

  // 2. Mapeamento de termos específicos na função (Alta prioridade)
  const regrasFuncao = [
    { termo: 'fiscal de caixa', codigo: '4211-15' },
    { termo: 'operador de caixa', codigo: '4211-25' },
    { termo: 'operadora de caixa', codigo: '4211-25' },
    { termo: 'caixa', codigo: '4211-25' },
    { termo: 'empacotad', codigo: '7841-05' },
    { termo: 'embalad', codigo: '7841-05' },
    { termo: 'reposit', codigo: '5211-25' },
    { termo: 'promotor', codigo: '5211-25' },
    { termo: 'abasteced', codigo: '5211-25' },
    { termo: 'acougue', codigo: '8411-05' },
    { termo: 'carnes', codigo: '8411-05' },
    { termo: 'desoss', codigo: '8485-15' },
    { termo: 'peix', codigo: '8485-20' },
    { termo: 'padeir', codigo: '8414-05' },
    { termo: 'confeit', codigo: '8414-05' },
    { termo: 'panific', codigo: '8414-05' },
    { termo: 'salgad', codigo: '8417-10' },
    { termo: 'fatiad', codigo: '8485-05' },
    { termo: 'frios', codigo: '8485-05' },
    { termo: 'laticin', codigo: '8485-05' },
    { termo: 'horti', codigo: '5211-10' },
    { termo: 'flv', codigo: '5211-10' },
    { termo: 'fruta', codigo: '5211-10' },
    { termo: 'verdura', codigo: '5211-10' },
    { termo: 'conferent', codigo: '4141-10' },
    { termo: 'recebimento de carga', codigo: '4141-10' },
    { termo: 'estoqu', codigo: '4141-05' },
    { termo: 'almoxarif', codigo: '4141-05' },
    { termo: 'empilhad', codigo: '7822-20' },
    { termo: 'chapa', codigo: '7832-15' },
    { termo: 'carregad', codigo: '7832-15' },
    { termo: 'descarregad', codigo: '7832-15' },
    { termo: 'caminhao', codigo: '7825-10' },
    { termo: 'motorist', codigo: '7823-10' },
    { termo: 'entregad', codigo: '7823-10' },
    { termo: 'prevencao de perd', codigo: '5173-30' },
    { termo: 'fiscal de loja', codigo: '5173-30' },
    { termo: 'cftv', codigo: '5173-30' },
    { termo: 'vigilant', codigo: '5173-30' },
    { termo: 'portaria', codigo: '5174-10' },
    { termo: 'porteir', codigo: '5174-10' },
    { termo: 'vigia', codigo: '5174-10' },
    { termo: 'faxin', codigo: '5143-20' },
    { termo: 'limpez', codigo: '5143-20' },
    { termo: 'zelad', codigo: '5143-10' },
    { termo: 'servicos gerais', codigo: '5143-10' },
    { termo: 'asg', codigo: '5143-10' },
    { termo: 'suporte ti', codigo: '3172-10' },
    { termo: 'informatica', codigo: '3172-10' },
    { termo: 'helpdesk', codigo: '3172-10' },
    { termo: 'programad', codigo: '3171-10' },
    { termo: 'desenvolved', codigo: '3171-10' },
    { termo: 'redes', codigo: '2124-10' },
    { termo: 'recursos humanos', codigo: '2524-05' },
    { termo: 'rh', codigo: '2524-05' },
    { termo: 'departamento pessoal', codigo: '4110-30' },
    { termo: ' dp', codigo: '4110-30' },
    { termo: 'contab', codigo: '4131-10' },
    { termo: 'fiscal', codigo: '4131-10' },
    { termo: 'faturist', codigo: '4131-10' },
    { termo: 'tesourar', codigo: '4132-10' },
    { termo: 'comprad', codigo: '3541-25' },
    { termo: 'compras', codigo: '3541-25' },
    { termo: 'administrativ', codigo: '4110-10' },
    { termo: 'gerente geral', codigo: '1414-10' },
    { termo: 'gerente de loja', codigo: '1414-10' },
    { termo: 'gerente', codigo: '1414-10' },
    { termo: 'subgerente', codigo: '1414-20' },
    { termo: 'encarregad', codigo: '1414-15' },
    { termo: 'lider de setor', codigo: '1414-15' },
    { termo: 'balconist', codigo: '5211-40' },
    { termo: 'atendente', codigo: '5211-40' },
    { termo: 'vendedor', codigo: '5211-10' },
    { termo: 'refrigerac', codigo: '7257-05' },
    { termo: 'eletricist', codigo: '7156-15' },
  ];

  if (nFuncao) {
    for (const regra of regrasFuncao) {
      if (nFuncao.includes(regra.termo)) {
        const achou = catalogo.find((c) => c.codigo === regra.codigo);
        if (achou) return achou;
      }
    }
  }

  // 3. Se a função for genérica (ex: "Auxiliar", "Operador", "Ajudante", "Atendente") ou vazia, orienta pelo setor
  const termosGenericos = ['auxiliar', 'operador', 'operadora', 'atendente', 'ajudante', 'assistente', 'tecnico', ''];
  const eGenerico = !nFuncao || termosGenericos.some((tg) => tg && (nFuncao === tg || nFuncao.startsWith(tg + ' ')));

  if (eGenerico && nSetor) {
    if (nSetor.includes('caixa')) return catalogo.find((c) => c.codigo === '4211-25') || null;
    if (nSetor.includes('mercearia')) return catalogo.find((c) => c.codigo === '5211-25') || null;
    if (nSetor.includes('acougue')) return catalogo.find((c) => c.codigo === '8411-05') || null;
    if (nSetor.includes('padaria') || nSetor.includes('confeitaria')) return catalogo.find((c) => c.codigo === '8414-05') || null;
    if (nSetor.includes('hortifruti')) return catalogo.find((c) => c.codigo === '5211-10') || null;
    if (nSetor.includes('frios') || nSetor.includes('laticinios')) return catalogo.find((c) => c.codigo === '8485-05') || null;
    if (nSetor.includes('deposito') || nSetor.includes('recebimento')) return catalogo.find((c) => c.codigo === '4141-10') || null;
    if (nSetor.includes('prevencao') || nSetor.includes('seguranca')) return catalogo.find((c) => c.codigo === '5173-30') || null;
    if (nSetor.includes('limpeza') || nSetor.includes('zeladoria')) return catalogo.find((c) => c.codigo === '5143-20') || null;
    if (nSetor.includes('ti') || nSetor.includes('tecnologia') || nSetor.includes('informacao')) return catalogo.find((c) => c.codigo === '3172-10') || null;
    if (nSetor.includes('recursos humanos') || nSetor.includes('rh')) return catalogo.find((c) => c.codigo === '2524-05') || null;
    if (nSetor.includes('financeiro') || nSetor.includes('administrativo')) return catalogo.find((c) => c.codigo === '4110-10') || null;
    if (nSetor.includes('compras')) return catalogo.find((c) => c.codigo === '3541-25') || null;
  }

  // 4. Busca flexível nos títulos e sinônimos do catálogo
  if (nFuncao) {
    const matchTitulo = catalogo.find((c) => {
      const titNorm = normalizarTexto(c.titulo);
      if (titNorm.includes(nFuncao) || nFuncao.includes(titNorm)) return true;
      if (c.sinonimos && c.sinonimos.some((s) => normalizarTexto(s).includes(nFuncao) || nFuncao.includes(normalizarTexto(s)))) return true;
      return false;
    });
    if (matchTitulo) return matchTitulo;
  }

  return null;
}
