// src/pages/Prevencao/prevencaoFuzzySearch.js
// Algoritmo profissional de busca inteligente e tolerante a erros (Fuzzy Match / Levenshtein)
// para a tela de Prevenção de Perdas.

/**
 * Remove acentos, caracteres diacríticos, pontuação e normaliza espaçamentos e caixa.
 */
export function normalizarTexto(txt) {
  if (!txt) return '';
  return String(txt)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos (á -> a, ç -> c, etc.)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ') // substitui pontuações e símbolos por espaços
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calcula a Distância de Levenshtein entre duas strings.
 */
export function calcularLevenshtein(a, b) {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const row = new Array(lenB + 1);
  for (let j = 0; j <= lenB; j++) row[j] = j;

  for (let i = 1; i <= lenA; i++) {
    let prevDiag = row[0];
    row[0] = i;
    const charA = a[i - 1];

    for (let j = 1; j <= lenB; j++) {
      const temp = row[j];
      if (charA === b[j - 1]) {
        row[j] = prevDiag;
      } else {
        row[j] = Math.min(
          prevDiag + 1, // substituição
          row[j] + 1,    // inserção
          row[j - 1] + 1 // remoção
        );
      }
      prevDiag = temp;
    }
  }
  return row[lenB];
}

/**
 * Verifica se uma palavra-alvo corresponde fuzzy a um termo de busca.
 * A busca é específica e estrita:
 * - A palavra deve conter o termo (ex: "alimentos" contém "alim")
 * - Ou ter distância de edição Levenshtein de no máximo 1 caractere para palavras de tamanho similar (>= 4 letras).
 */
export function palavraCorrespondeFuzzy(termo, palavra) {
  if (!termo || !palavra) return false;
  if (termo === palavra) return true;

  // A palavra na ocorrência contém o termo digitado
  if (palavra.includes(termo)) {
    return true;
  }

  const lenT = termo.length;
  const lenP = palavra.length;

  // Termos muito curtos (menos de 4 caracteres) exigem correspondência exata de substring
  if (lenT < 4 || lenP < 4) {
    return false;
  }

  // Se a diferença de tamanho for maior que 1, descarta
  if (Math.abs(lenP - lenT) > 1) {
    return false;
  }

  // Tolerância de no máximo 1 erro para palavras com 4 ou mais letras
  return calcularLevenshtein(termo, palavra) <= 1;
}

/**
 * Extrai todo o conteúdo textual pesquisável de uma ocorrência.
 */
export function extrairTextoOcorrencia(oc) {
  if (!oc) return { textoCompleto: '', palavras: [] };

  const partes = [
    oc.numero,
    oc.id,
    oc.codigo,
    oc.nome,
    oc.titulo,
    oc.tipo,
    oc.classificacao,
    oc.status,
    oc.filial,
    oc.local,
    oc.setor,
    oc.suspeito,
    oc.autor,
    oc.infrator,
    oc.relatoFatos,
    oc.parecerFinal,
    oc.medidasAdotadas,
    oc.observacoes,
    oc.registradoPor,
    oc.operador,
    oc.responsavel,
    oc.colaborador,
  ];

  // Responsáveis pelo Registro
  if (oc.responsaveisRegistro) {
    const resp = oc.responsaveisRegistro;
    if (resp.emitidoPor?.nome) partes.push(resp.emitidoPor.nome, resp.emitidoPor.cargo);
    if (resp.presenciou?.nome) partes.push(resp.presenciou.nome);
    if (resp.atendeu?.nome) partes.push(resp.atendeu.nome);
    if (resp.recebeu?.nome) partes.push(resp.recebeu.nome);
    if (resp.analisou?.nome) partes.push(resp.analisou.nome);
    if (resp.seguranca?.nome) partes.push(resp.seguranca.nome);
    if (resp.gerente?.nome) partes.push(resp.gerente.nome);
    if (resp.autorizouEncerramento?.nome) partes.push(resp.autorizouEncerramento.nome);
  }

  // Pessoas Envolvidas
  if (Array.isArray(oc.pessoasEnvolvidas)) {
    oc.pessoasEnvolvidas.forEach((p) => {
      if (p?.nome) partes.push(p.nome);
      if (p?.cpf) partes.push(p.cpf);
      if (p?.tipoEnvolvido) partes.push(p.tipoEnvolvido);
      if (p?.descricaoFisica) partes.push(p.descricaoFisica);
    });
  } else if (oc.pessoaEnvolvida?.nome) {
    partes.push(oc.pessoaEnvolvida.nome, oc.pessoaEnvolvida.cpf, oc.pessoaEnvolvida.tipoEnvolvido);
  }

  // Produtos Envolvidos
  if (Array.isArray(oc.produtosEnvolvidos)) {
    oc.produtosEnvolvidos.forEach((pr) => {
      if (pr?.produto) partes.push(pr.produto);
      if (pr?.codigo) partes.push(pr.codigo);
      if (pr?.categoria) partes.push(pr.categoria);
      if (pr?.valor) partes.push(String(pr.valor));
    });
  }

  // Abordagem
  if (oc.abordagem) {
    if (oc.abordagem.colaboradorAbordagem) partes.push(oc.abordagem.colaboradorAbordagem);
    if (oc.abordagem.colaboradorApoio) partes.push(oc.abordagem.colaboradorApoio);
    if (oc.abordagem.responsaveis) partes.push(oc.abordagem.responsaveis);
    if (oc.abordagem.relatoAbordagem) partes.push(oc.abordagem.relatoAbordagem);
    if (oc.abordagem.recuperado) partes.push(oc.abordagem.recuperado);
  }

  // Evidências
  if (Array.isArray(oc.evidencias)) {
    oc.evidencias.forEach((ev) => {
      if (ev?.titulo) partes.push(ev.titulo);
      if (ev?.descricao) partes.push(ev.descricao);
      if (ev?.usuario) partes.push(ev.usuario);
      if (ev?.adicionadoPor) partes.push(ev.adicionadoPor);
      if (ev?.camera) partes.push(ev.camera);
      if (ev?.local) partes.push(ev.local);
      if (ev?.arquivoNome) partes.push(ev.arquivoNome);
    });
  }

  const textoNormalizado = normalizarTexto(partes.filter(Boolean).join(' '));
  const palavras = textoNormalizado.split(' ').filter((w) => w.length > 0);

  return {
    textoCompleto: textoNormalizado,
    palavras,
  };
}

/**
 * Realiza correspondência inteligente (Fuzzy Match multi-termo) entre uma ocorrência e um termo de busca.
 */
export function correspondeBuscaFuzzy(oc, termoBusca) {
  if (!termoBusca || !termoBusca.trim()) return true;

  const buscaNorm = normalizarTexto(termoBusca);
  if (!buscaNorm) return true;

  const tokensBusca = buscaNorm.split(' ').filter(Boolean);
  if (tokensBusca.length === 0) return true;

  const { textoCompleto, palavras } = extrairTextoOcorrencia(oc);

  // Cada token da busca deve encontrar um match na ocorrência (conjunção AND)
  return tokensBusca.every((token) => {
    // 1. Verificação direta rápida no texto normalizado completo
    if (textoCompleto.includes(token)) return true;

    // 2. Se for número (ex: '001', '023', '2026'), verifica substring nos números
    if (/^\d+$/.test(token)) {
      return palavras.some((p) => p.includes(token));
    }

    // 3. Verificação Fuzzy palavra por palavra
    return palavras.some((palavra) => palavraCorrespondeFuzzy(token, palavra));
  });
}

/**
 * Separa colaboradores que foram inseridos como duplas ou listas (ex: "João e Maria", "Dupla: A / B"),
 * retornando um array de nomes individuais devidamente limpos e formatados.
 */
export function separarNomesIndividuais(texto) {
  if (!texto) return [];
  let s = String(texto).trim();
  if (!s || s.length < 2) return [];

  // Remove prefixos comuns de equipes e duplas
  s = s.replace(/^(dupla[s]?|fiscais|operador[es]*|responsavei[s]?|respons[aá]veis|equipe|agentes|apoio)\s*:\s*/i, '');

  // Divide por delimitadores comuns de duplas e listas:
  // " e ", " E ", "/", "\", "&", "+", ",", ";", " e/ou ", " - "
  const rawParts = s.split(/\s*(?:,|\/|\\|&|\+|\be\/ou\b|\be\b|\bE\b|;|\s+-\s+)\s*/);

  const nomesIndividuais = [];

  rawParts.forEach((part) => {
    let limpo = String(part || '').trim();

    // Remove identificador entre parênteses, ex: "Denise mourão (@denise.santos)" -> "Denise mourão"
    if (/^\(@[^\)]+\)$/.test(limpo)) {
      limpo = limpo.replace(/[()@]/g, '').trim();
    } else {
      limpo = limpo.replace(/\s*\(@[^\)]+\)/g, '').replace(/\s*\([^\)]+\)/g, '').trim();
    }

    // Remove pontuações nos extremos
    limpo = limpo.replace(/^[-\s:;]+|[-\s:;]+$/g, '').trim();

    // Filtra conectivos ou palavras genéricas isoladas
    if (
      limpo.length >= 2 &&
      !/^(e|ou|de|da|do|das|dos|dupla|fiscal|operador|seguranca|segurança|cftv|gerente)$/i.test(limpo)
    ) {
      nomesIndividuais.push(limpo);
    }
  });

  return nomesIndividuais;
}

/**
 * Extrai todos os colaboradores associados a uma ocorrência de forma individual (sem duplas agregadas).
 */
export function extrairColaboradoresOcorrencia(oc) {
  if (!oc) return [];
  const colabs = new Set();

  const adicionar = (val) => {
    if (!val) return;
    const nomes = separarNomesIndividuais(val);
    nomes.forEach((n) => {
      if (n && n.length > 1) {
        colabs.add(n);
      }
    });
  };

  // 1. Registrador e Operadores principais
  adicionar(oc.registradoPor);
  adicionar(oc.registrado_por);
  adicionar(oc.operador);
  adicionar(oc.responsavel);
  adicionar(oc.colaborador);

  // 2. Responsáveis pelo registro (modal de responsáveis)
  const resp = oc.responsaveisRegistro || {};
  adicionar(resp.emitidoPor?.nome);
  adicionar(resp.presenciou?.nome);
  adicionar(resp.atendeu?.nome);
  adicionar(resp.recebeu?.nome);
  adicionar(resp.analisou?.nome);
  adicionar(resp.seguranca?.nome);
  adicionar(resp.gerente?.nome);
  adicionar(resp.autorizouEncerramento?.nome);

  // 3. Abordagem (onde duplas comumente são descritas)
  if (oc.abordagem) {
    adicionar(oc.abordagem.responsaveis);
    adicionar(oc.abordagem.colaboradorAbordagem);
    adicionar(oc.abordagem.colaboradorApoio);
  }

  // 4. Evidências anexadas
  if (Array.isArray(oc.evidencias)) {
    oc.evidencias.forEach((ev) => {
      adicionar(ev?.usuario);
      adicionar(ev?.adicionadoPor);
    });
  }

  // 5. Histórico de custódia
  if (Array.isArray(oc.historicoCustodia)) {
    oc.historicoCustodia.forEach((h) => {
      adicionar(h?.responsavel);
      adicionar(h?.usuario);
    });
  }

  return Array.from(colabs).filter((n) => n && n.length > 1);
}

/**
 * Verifica se um colaborador teve qualquer participação em uma ocorrência.
 */
export function colaboradorTemParticipacaoNaOcorrencia(oc, colaboradorAlvo) {
  if (!oc || !colaboradorAlvo) return true;
  const alvoNorm = normalizarTexto(colaboradorAlvo);
  if (!alvoNorm) return true;

  // 1. Verifica na lista de colaboradores individuais extraídos da ocorrência
  const participantes = extrairColaboradoresOcorrencia(oc);
  for (const part of participantes) {
    const partNorm = normalizarTexto(part);
    if (partNorm === alvoNorm || partNorm.includes(alvoNorm) || alvoNorm.includes(partNorm)) {
      return true;
    }
  }

  // 2. Checagem ampla nos campos principais da ocorrência
  const camposOcorrencia = [
    oc.registradoPor,
    oc.registrado_por,
    oc.userLogin,
    oc.user_login,
    oc.userEmail,
    oc.user_email,
    oc.operador,
    oc.responsavel,
    oc.colaborador,
    oc.abordagem?.responsaveis,
    oc.abordagem?.colaboradorAbordagem,
    oc.abordagem?.colaboradorApoio,
    oc.responsaveisRegistro?.emitidoPor?.nome,
    oc.responsaveisRegistro?.presenciou?.nome,
    oc.responsaveisRegistro?.atendeu?.nome,
    oc.responsaveisRegistro?.recebeu?.nome,
    oc.responsaveisRegistro?.analisou?.nome,
    oc.responsaveisRegistro?.seguranca?.nome,
    oc.responsaveisRegistro?.gerente?.nome,
    oc.responsaveisRegistro?.autorizouEncerramento?.nome,
  ];

  for (const campo of camposOcorrencia) {
    if (campo) {
      const campoNorm = normalizarTexto(campo);
      if (campoNorm.includes(alvoNorm) || alvoNorm.includes(campoNorm)) {
        return true;
      }
      const individuais = separarNomesIndividuais(campo);
      if (
        individuais.some((ind) => {
          const indNorm = normalizarTexto(ind);
          return indNorm === alvoNorm || indNorm.includes(alvoNorm) || alvoNorm.includes(indNorm);
        })
      ) {
        return true;
      }
    }
  }

  // 3. Checagem em evidências
  if (Array.isArray(oc.evidencias)) {
    for (const ev of oc.evidencias) {
      if (ev?.usuario && normalizarTexto(ev.usuario).includes(alvoNorm)) return true;
      if (ev?.adicionadoPor && normalizarTexto(ev.adicionadoPor).includes(alvoNorm)) return true;
    }
  }

  // 4. Checagem em histórico de custódia
  if (Array.isArray(oc.historicoCustodia)) {
    for (const h of oc.historicoCustodia) {
      if (h?.responsavel && normalizarTexto(h.responsavel).includes(alvoNorm)) return true;
      if (h?.usuario && normalizarTexto(h.usuario).includes(alvoNorm)) return true;
    }
  }

  return false;
}

/**
 * Converte data de ocorrência para formato comparável ISO (YYYY-MM-DD).
 */
export function extrairDataOcorrenciaISO(oc) {
  if (!oc) return '';
  const raw = oc.data || oc.dataOcorrencia || oc.dataHora || oc.createdAt || oc.dataCriacao || '';
  if (!raw) return '';

  const str = String(raw).trim();

  // Formato ISO: YYYY-MM-DD
  const mIso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) {
    return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
  }

  // Formato brasileiro: DD/MM/YYYY
  const mBR = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mBR) {
    const dia = mBR[1].padStart(2, '0');
    const mes = mBR[2].padStart(2, '0');
    const ano = mBR[3];
    return `${ano}-${mes}-${dia}`;
  }

  return '';
}
