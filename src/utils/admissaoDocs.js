// src/utils/admissaoDocs.js

/**
 * Lista oficial e padronizada de documentos solicitados para Admissão de Colaboradores
 */
export const DOCUMENTOS_ADMISSAO_LISTA = [
  {
    tipo: 'rg_cnh_frente',
    titulo: 'RG ou CNH (Frente)',
    descricao: 'Foto nítida da frente do RG ou CNH (documento oficial com foto).',
    obrigatorio: true,
    icone: '🪪',
    categoria: 'identificacao',
  },
  {
    tipo: 'rg_cnh_verso',
    titulo: 'RG ou CNH (Verso)',
    descricao: 'Verso do documento com filiação, número e órgão emissor.',
    obrigatorio: true,
    icone: '🪪',
    categoria: 'identificacao',
  },
  {
    tipo: 'carteira_trabalho',
    titulo: 'Carteira de Trabalho (CTPS / PIS)',
    descricao: 'Página da foto e qualificação, ou PDF da CTPS Digital / Cartão Cidadão.',
    obrigatorio: true,
    icone: '📘',
    categoria: 'trabalhista',
  },
  {
    tipo: 'comprovante_residencia',
    titulo: 'Comprovante de Endereço / Residência',
    descricao: 'Conta recente de água, luz, telefone ou internet (últimos 90 dias).',
    obrigatorio: true,
    icone: '🏠',
    categoria: 'residencia',
  },
  {
    tipo: 'historico_escolar',
    titulo: 'Histórico Escolar / Comprovante de Escolaridade',
    descricao: 'Histórico escolar, certificado de conclusão de ensino médio/superior ou declaração de matrícula.',
    obrigatorio: true,
    icone: '🎓',
    categoria: 'educacao',
  },
  {
    tipo: 'selfie',
    titulo: 'Foto de Rosto / 3x4 (Selfie de Identificação)',
    descricao: 'Foto recente do rosto do candidato, em local iluminado e sem boné ou óculos escuros.',
    obrigatorio: true,
    icone: '🤳',
    categoria: 'identificacao',
  },
  {
    tipo: 'cpf',
    titulo: 'Cartão do CPF',
    descricao: 'Apenas caso o número do CPF não conste no RG ou CNH.',
    obrigatorio: false,
    icone: '📄',
    categoria: 'identificacao',
  },
  {
    tipo: 'titulo_eleitor',
    titulo: 'Título de Eleitor',
    descricao: 'Título de eleitor ou certidão de quitação eleitoral.',
    obrigatorio: false,
    icone: '🗳️',
    categoria: 'adicional',
  },
  {
    tipo: 'certidao_nascimento_casamento',
    titulo: 'Certidão de Nascimento ou Casamento',
    descricao: 'Certidão de nascimento ou certidão de casamento.',
    obrigatorio: false,
    icone: '📜',
    categoria: 'adicional',
  },
  {
    tipo: 'exame_admissional',
    titulo: 'Exame Médico Admissional (ASO)',
    descricao: 'Atestado de Saúde Ocupacional emitido pela clínica médica de trabalho.',
    obrigatorio: false,
    icone: '🩺',
    categoria: 'saude',
  },
  {
    tipo: 'curriculo_entrevista',
    titulo: 'Currículo / Ficha de Entrevista',
    descricao: 'Currículo impresso ou digital, ou ficha de entrevista preenchida pelo recrutador.',
    obrigatorio: false,
    icone: '📋',
    categoria: 'adicional',
  },
  {
    tipo: 'antecedentes_criminais',
    titulo: 'Certidão de Antecedentes Criminais (Polícia Federal)',
    descricao: 'Certidão de Antecedentes Criminais emitida pelo ePol SINIC da Polícia Federal.',
    obrigatorio: false,
    icone: '⚖️',
    categoria: 'juridico',
  },
];

/**
 * Retorna o título amigável e ícone de um tipo de documento
 * Retorna um objeto híbrido compatível com interpolação de string e acesso a propriedades (.titulo, .icone)
 */
export function formatarNomeTipoDocumento(tipo) {
  if (!tipo) {
    const obj = { titulo: 'Documento', icone: '📄' };
    obj.toString = () => '📄 Documento';
    return obj;
  }
  const clean = String(tipo).trim().toLowerCase();
  const encontrado = DOCUMENTOS_ADMISSAO_LISTA.find(
    (d) => d.tipo.toLowerCase() === clean
  );
  if (encontrado) {
    const str = `${encontrado.icone} ${encontrado.titulo}`;
    const obj = { titulo: encontrado.titulo, icone: encontrado.icone };
    obj.toString = () => str;
    return obj;
  }
  // Fallbacks amigáveis
  let icone = '📄';
  let titulo = tipo.replace(/_/g, ' ').toUpperCase();

  if (clean.includes('antecedente') || clean.includes('criminal') || clean.includes('cac')) {
    icone = '⚖️';
    titulo = 'Certidão de Antecedentes Criminais (Polícia Federal)';
  } else if (clean.includes('rg') || clean.includes('cnh')) {
    icone = '🪪';
    titulo = 'RG / CNH';
  } else if (clean.includes('trabalho') || clean.includes('ctps')) {
    icone = '📘';
    titulo = 'Carteira de Trabalho';
  } else if (clean.includes('residencia') || clean.includes('endereco')) {
    icone = '🏠';
    titulo = 'Comprovante de Residência';
  } else if (clean.includes('escolar') || clean.includes('estudo')) {
    icone = '🎓';
    titulo = 'Histórico Escolar';
  } else if (clean.includes('selfie') || clean.includes('rosto') || clean.includes('foto')) {
    icone = '🤳';
    titulo = 'Foto / Selfie 3x4';
  } else if (clean.includes('cpf')) {
    icone = '📄';
    titulo = 'CPF';
  } else if (clean.includes('eleitor')) {
    icone = '🗳️';
    titulo = 'Título de Eleitor';
  } else if (clean.includes('aso') || clean.includes('exame')) {
    icone = '🩺';
    titulo = 'Exame Admissional (ASO)';
  } else if (clean.includes('curriculo')) {
    icone = '📋';
    titulo = 'Currículo';
  }

  const str = `${icone} ${titulo}`;
  const obj = { titulo, icone };
  obj.toString = () => str;
  return obj;
}

/**
 * Retorna ícone correspondente ao tipo de documento
 */
export function obterIconeTipoDocumento(tipo) {
  const clean = String(tipo || '').toLowerCase();
  const item = DOCUMENTOS_ADMISSAO_LISTA.find((d) => d.tipo.toLowerCase() === clean);
  return item ? item.icone : '📄';
}

