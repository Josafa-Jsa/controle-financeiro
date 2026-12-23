// src/utils/filialUtils.js

/**
 * Normaliza o nome da filial para um formato padrão consistente (ex: "Filial 4", "Filial Particular", "Fazendas")
 * Aceita entradas como "4", "filial 4", "FILIAL 04", "Filial 4", "Particular", "Fazendas", etc.
 */
export function normalizarNomeFilial(f) {
  if (!f) return 'Filial 1';
  const s = String(f).trim();
  if (!s) return 'Filial 1';
  if (/^todas/i.test(s)) return 'Todas';
  if (/particular/i.test(s)) return 'Filial Particular';
  if (/^rh/i.test(s) || /recursos\s*humanos/i.test(s)) return 'RH';
  if (/fazenda/i.test(s)) {
    if (/triunfo/i.test(s)) return 'Fazenda Triunfo';
    if (/água boa|agua boa/i.test(s)) return 'Fazenda Água Boa';
    if (/nego velho/i.test(s)) return 'Fazenda Nego Velho';
    return 'Fazendas';
  }
  const matchNum = s.match(/\d+/);
  if (matchNum) {
    return `Filial ${parseInt(matchNum[0], 10)}`;
  }
  return s;
}

/**
 * Verifica se o usuário ou a filial informada possui permissão global "Todas as Filiais".
 */
export function isTodasFiliais(userOrFilial) {
  if (!userOrFilial) return false;
  const raw =
    typeof userOrFilial === 'object'
      ? (userOrFilial.filial || userOrFilial.user_filial || '')
      : String(userOrFilial);
  const clean = String(raw || '').trim().toLowerCase();
  return clean === 'todas' || clean === 'todas as filiais' || clean === 'todas filiais' || clean.startsWith('todas as filiais');
}

export const LISTA_FILIAIS_SISTEMA = [
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
  'Filial Particular',
  'RH',
  'Fazendas',
  'Fazenda Triunfo',
  'Fazenda Água Boa',
  'Fazenda Nego Velho',
];

/**
 * Filiais que compartilham o mesmo estoque atual no módulo de Controle de Uniformes
 * Regra: Filiais 1, 4 e 6 visualizam e movimentam o mesmo estoque unificado.
 * As demais filiais (Filial 2, 3, 5, 7, Fazendas, RH) são independentes.
 */
export const FILIAIS_COMPARTILHADAS_UNIFORMES = [
  'Filial 1',
  'Filial 4',
  'Filial 6',
];

export const ROTULO_FILIAIS_COMPARTILHADAS = 'Filiais 1, 4 e 6 (Estoque Compartilhado)';

export function ehFilialCompartilhadaUniformes(f) {
  if (!f) return false;
  const norm = normalizarNomeFilial(f);
  return FILIAIS_COMPARTILHADAS_UNIFORMES.includes(norm);
}

export function obterFilialEstoqueUniformes(f) {
  if (ehFilialCompartilhadaUniformes(f)) {
    return 'Filial 1';
  }
  return normalizarNomeFilial(f);
}

/**
 * Determina a Marca e Animação Oficial do Usuário:
 * 1. Filiais 1 até 7:
 *    - Animação ao acessar o sistema: Big Master
 *    - Nome fixado no topo e layout: Big Master
 * 2. Filial Particular:
 *    - Animação ao acessar o sistema: JSA Soluções Tecnológicas
 *    - Nome fixado: JSA Soluções Tecnológicas
 * 3. Fazendas (Container Fazendas, Triunfo, Água Boa, Nego Velho):
 *    - Animação ao acessar o sistema: JSA Soluções Tecnológicas
 *    - Nome fixado: JSA Soluções Tecnológicas
 *    - IMPORTANTE: Mesmo ao colocar os acessos a Recursos Humanos (RH), MANTÉM a animação JSA!
 */
export function determinarPerfilMarcaUsuario(user) {
  if (!user) {
    return {
      isBigMaster: false,
      brandName: 'JSA Soluções Tecnológicas',
      brandFullName: 'JSA Soluções Tecnológicas',
      brandShortName: 'JSA',
      brandIcon: '🚀',
      animacao: 'JSA',
      subtitulo: 'Gestão Financeira, Segurança e Tecnologia',
      tipoFilial: 'geral',
    };
  }

  // Busca filial em user.filial, user.fazenda ou na lista do localStorage se o objeto da sessão não tiver filial
  let rawFilial = String(user.filial || user.fazenda || '').trim();

  if (!rawFilial && typeof window !== 'undefined') {
    try {
      const rawUsers = JSON.parse(localStorage.getItem('users') || '[]');
      const email = String(user.email || '').toLowerCase().trim();
      const matched = rawUsers.find(
        (u) =>
          (user.id && String(u?.id) === String(user.id)) ||
          (email && String(u?.email || '').toLowerCase().trim() === email) ||
          (user.username && String(u?.username || '').toLowerCase().trim() === String(user.username).toLowerCase().trim())
      );
      if (matched && (matched.filial || matched.fazenda)) {
        rawFilial = String(matched.filial || matched.fazenda).trim();
      }
    } catch {}
  }

  const filialLower = rawFilial.toLowerCase();

  // 1. CHECAGEM PRIORITÁRIA DE FAZENDAS (Geral ou Específicas):
  // Regra: "nesse modal vai usar a animação JSA e ao colocar os acessos, Recursos humanos, mantenha a animação JSA."
  const ehFazenda =
    filialLower.includes('fazenda') ||
    filialLower.includes('triunfo') ||
    filialLower.includes('água boa') ||
    filialLower.includes('agua boa') ||
    filialLower.includes('nego velho');

  if (ehFazenda) {
    return {
      isBigMaster: false,
      brandName: 'JSA Soluções Tecnológicas',
      brandFullName: 'JSA Soluções Tecnológicas',
      brandShortName: 'JSA',
      brandIcon: '🚀',
      animacao: 'JSA',
      subtitulo: 'Gestão Financeira, Segurança e Tecnologia',
      tipoFilial: 'fazenda',
    };
  }

  // 2. CHECAGEM DE FILIAL PARTICULAR:
  // Regra: "e a animação JSA Soluções Tecnológicas para todos os usuarios cadastrados na Filial Particular."
  const ehParticular =
    filialLower.includes('particular') ||
    filialLower === 'jsa' ||
    filialLower.includes('jsa soluções') ||
    filialLower.includes('matriz');

  if (ehParticular) {
    return {
      isBigMaster: false,
      brandName: 'JSA Soluções Tecnológicas',
      brandFullName: 'JSA Soluções Tecnológicas',
      brandShortName: 'JSA',
      brandIcon: '🚀',
      animacao: 'JSA',
      subtitulo: 'Gestão Financeira, Segurança e Tecnologia',
      tipoFilial: 'particular',
    };
  }

  /* =========================================================================================
   * TEMPORARIAMENTE COMENTADO - REVERSÃO:
   * "comente a animação Big Master, deixe somente a JSA Soluções Tecnológicas para todas as telas,
   * até que peça a reversão."
   * Quando o usuário solicitar a reversão para Big Master nas filiais 1 a 7, basta descomentar
   * o bloco abaixo:
   * ========================================================================================= */
  /*
  // 3. CHECAGEM DAS FILIAIS DA 1 ATÉ A 7:
  const matchFilialNum = filialLower.match(/filial\s*([1-7])\b/) || filialLower.match(/^([1-7])$/);
  const ehFilial1a7 =
    Boolean(matchFilialNum) ||
    filialLower === 'filial 1' ||
    filialLower === 'filial 2' ||
    filialLower === 'filial 3' ||
    filialLower === 'filial 4' ||
    filialLower === 'filial 5' ||
    filialLower === 'filial 6' ||
    filialLower === 'filial 7';

  if (ehFilial1a7) {
    return {
      isBigMaster: true,
      brandName: 'Big Master',
      brandFullName: 'Big Master Supermercados',
      brandShortName: 'Big Master',
      brandIcon: '🛒',
      animacao: 'BIG_MASTER',
      subtitulo: 'Supermercados',
      tipoFilial: 'filial_1_a_7',
    };
  }

  // Se contiver 'filial' (e não for Particular nem Fazenda):
  if (filialLower.startsWith('filial') && !ehParticular && !ehFazenda) {
    return {
      isBigMaster: true,
      brandName: 'Big Master',
      brandFullName: 'Big Master Supermercados',
      brandShortName: 'Big Master',
      brandIcon: '🛒',
      animacao: 'BIG_MASTER',
      subtitulo: 'Supermercados',
      tipoFilial: 'filial_1_a_7',
    };
  }
  */

  // 4. Padrão Global Ativo: Somente JSA Soluções Tecnológicas em todas as telas
  return {
    isBigMaster: false,
    brandName: 'JSA Soluções Tecnológicas',
    brandFullName: 'JSA Soluções Tecnológicas',
    brandShortName: 'JSA',
    brandIcon: '🚀',
    animacao: 'JSA',
    subtitulo: 'Gestão Financeira, Segurança e Tecnologia',
    tipoFilial: 'geral',
  };
}
