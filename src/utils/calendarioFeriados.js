// src/utils/calendarioFeriados.js

/**
 * Calcula a data do Domingo de Páscoa para qualquer ano pelo algoritmo de Meeus/Jones/Butcher.
 * Funciona para qualquer ano do calendário gregoriano.
 */
export function calcularPascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

/**
 * Adiciona ou subtrai dias de uma data.
 */
function adicionarDias(data, dias) {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

/**
 * Formata objeto Date para 'YYYY-MM-DD'.
 */
export function formatarDataIso(data) {
  const y = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Retorna o segundo domingo de um mês específico (usado para Dia das Mães e Dia dos Pais).
 */
function obterSegundoDomingo(ano, mesZeroIndexed) {
  const d = new Date(ano, mesZeroIndexed, 1);
  const diaSemana = d.getDay(); // 0 = Domingo
  const diasAtePrimeiroDomingo = diaSemana === 0 ? 0 : 7 - diaSemana;
  const diaDoSegundoDomingo = 1 + diasAtePrimeiroDomingo + 7;
  return new Date(ano, mesZeroIndexed, diaDoSegundoDomingo);
}

/**
 * Retorna a quarta quinta-feira de novembro (Dia de Ação de Graças).
 */
function obterQuartaQuintaFeiraNovembro(ano) {
  const d = new Date(ano, 10, 1); // Novembro = mês 10
  const diaSemana = d.getDay(); // 4 = Quinta-feira
  const diasAtePrimeiraQuinta = (4 - diaSemana + 7) % 7;
  const diaDaQuartaQuinta = 1 + diasAtePrimeiraQuinta + 21;
  return new Date(ano, 10, diaDaQuartaQuinta);
}

/**
 * Nomes dos meses em português.
 */
export const MESES_PTBR = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/**
 * Dias da semana curtos e completos.
 */
export const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DIAS_SEMANA_COMPLETO = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

/**
 * Dicionário com metadados dos temas visuais de feriados
 */
export const TEMAS_FERIADOS_INFO = {
  feriado_natal: {
    id: 'feriado_natal',
    nome: 'Tema Natalino',
    icone: '🎄',
    slogan: 'Boas Festas & Feliz Natal!',
    corFundo: '#09150f',
    corDestaque: '#ef4444',
    corAcento: '#22c55e',
    descricao: 'Decoração temática natalina com tons de verde pinheiro, vermelho noel e dourado cintilante.',
  },
  feriado_anonovo: {
    id: 'feriado_anonovo',
    nome: 'Tema Ano Novo & Réveillon',
    icone: '🎆',
    slogan: 'Próspero Ano Novo!',
    corFundo: '#0b0d14',
    corDestaque: '#f59e0b',
    corAcento: '#38bdf8',
    descricao: 'Visual festivo de celebração com dourado ouro, champanhe e estrelas cintilantes.',
  },
  feriado_carnaval: {
    id: 'feriado_carnaval',
    nome: 'Tema de Carnaval',
    icone: '🎭',
    slogan: 'Alegria de Carnaval!',
    corFundo: '#130924',
    corDestaque: '#a855f7',
    corAcento: '#eab308',
    descricao: 'Cores vibrantes de carnaval com púrpura elétrico, dourado samba e esmeralda.',
  },
  feriado_pascoa: {
    id: 'feriado_pascoa',
    nome: 'Tema Páscoa & Semana Santa',
    icone: '🕊️',
    slogan: 'Paz, Renovação e Páscoa!',
    corFundo: '#091322',
    corDestaque: '#38bdf8',
    corAcento: '#facc15',
    descricao: 'Ambiente de serenidade e reflexão em azul celeste e dourado suave.',
  },
  feriado_brasil: {
    id: 'feriado_brasil',
    nome: 'Tema Brasil Cívico',
    icone: '🇧🇷',
    slogan: 'Celebração Nacional do Brasil!',
    corFundo: '#06170d',
    corDestaque: '#eab308',
    corAcento: '#16a34a',
    descricao: 'Tributo cívico em verde bandeira, amarelo ouro e azul cobalto brasileiro.',
  },
  feriado_trabalho: {
    id: 'feriado_trabalho',
    nome: 'Tema Dia do Trabalhador',
    icone: '🛠️',
    slogan: 'Homenagem ao Dia do Trabalhador!',
    corFundo: '#0e1422',
    corDestaque: '#f97316',
    corAcento: '#38bdf8',
    descricao: 'Visual de valorização e produtividade com laranja dinâmico e azul tecnológico.',
  },
  feriado_aparecida: {
    id: 'feriado_aparecida',
    nome: 'Tema N. Sra. Aparecida & Crianças',
    icone: '👑',
    slogan: 'Padroeira do Brasil & Dia das Crianças!',
    corFundo: '#07152b',
    corDestaque: '#38bdf8',
    corAcento: '#fbbf24',
    descricao: 'Cores solenes de manto azul real e dourado festivo.',
  },
  feriado_consciencia_negra: {
    id: 'feriado_consciencia_negra',
    nome: 'Tema Consciência Negra',
    icone: '✊🏿',
    slogan: 'Ancestralidade, Memória e Resistência!',
    corFundo: '#1a110a',
    corDestaque: '#d97706',
    corAcento: '#059669',
    descricao: 'Paleta rica em dourado âmbar, terracota e verde comemorativo.',
  },
  feriado_finados: {
    id: 'feriado_finados',
    nome: 'Tema Finados & Memória',
    icone: '🕯️',
    slogan: 'Respeito e Lembrança aos que Partiram.',
    corFundo: '#0e0f14',
    corDestaque: '#8b5cf6',
    corAcento: '#cbd5e1',
    descricao: 'Ambiente nobre e sóbrio em púrpura profundo e prata memorial.',
  },
  feriado_comemorativo: {
    id: 'feriado_comemorativo',
    nome: 'Tema Comemorativo Geral',
    icone: '🌟',
    slogan: 'Data Festiva & Ponto Facultativo!',
    corFundo: '#0d1527',
    corDestaque: '#6366f1',
    corAcento: '#f59e0b',
    descricao: 'Tema iluminado em azul royal, índigo e detalhes dourados.',
  },
};

/**
 * Obtém todos os feriados nacionais, pontos facultativos e datas comemorativas do ano.
 * Retorna um Map com a chave 'YYYY-MM-DD' e array de eventos.
 */
export function obterEventosDoAno(ano) {
  const mapa = new Map();

  const registrar = (data, nome, tipo, descricao = '', temaId = 'feriado_comemorativo', icone = '📅') => {
    const chave = typeof data === 'string' ? data : formatarDataIso(data);
    if (!mapa.has(chave)) {
      mapa.set(chave, []);
    }
    mapa.get(chave).push({ nome, tipo, descricao, temaId, icone });
  };

  const pascoa = calcularPascoa(ano);
  const sextaFeiraSanta = adicionarDias(pascoa, -2);
  const quintaFeiraSanta = adicionarDias(pascoa, -3);
  const carnavalSegunda = adicionarDias(pascoa, -48);
  const carnavalTerca = adicionarDias(pascoa, -47);
  const quartaCinzas = adicionarDias(pascoa, -46);
  const corpusChristi = adicionarDias(pascoa, 60);

  // ==========================================
  // 1. FERIADOS NACIONAIS (Vermelho Claro)
  // ==========================================
  registrar(`${ano}-01-01`, 'Confraternização Universal / Ano Novo', 'feriado_nacional', 'Início do Ano Novo Civil', 'feriado_anonovo', '🎆');
  registrar(sextaFeiraSanta, 'Sexta-Feira Santa (Paixão de Cristo)', 'feriado_nacional', 'Celebração religiosa nacional', 'feriado_pascoa', '🕊️');
  registrar(`${ano}-04-21`, 'Tiradentes', 'feriado_nacional', 'Inconfidência Mineira e Patrono Cívico', 'feriado_brasil', '🇧🇷');
  registrar(`${ano}-05-01`, 'Dia Mundial do Trabalho', 'feriado_nacional', 'Celebração dos direitos trabalhistas', 'feriado_trabalho', '🛠️');
  registrar(`${ano}-09-07`, 'Independência do Brasil', 'feriado_nacional', 'Proclamação da Independência em 1822', 'feriado_brasil', '🇧🇷');
  registrar(`${ano}-10-12`, 'Nossa Senhora Aparecida (Padroeira do Brasil)', 'feriado_nacional', 'Padroeira do Brasil e Dia das Crianças', 'feriado_aparecida', '👑');
  registrar(`${ano}-11-02`, 'Finados', 'feriado_nacional', 'Dia em memória aos entes falecidos', 'feriado_finados', '🕯️');
  registrar(`${ano}-11-15`, 'Proclamação da República', 'feriado_nacional', 'Instauração da República Brasileira em 1889', 'feriado_brasil', '🇧🇷');
  registrar(`${ano}-11-20`, 'Dia Nacional de Zumbi e da Consciência Negra', 'feriado_nacional', 'Feriado Nacional (Lei Federal nº 14.759/2023)', 'feriado_consciencia_negra', '✊🏿');
  registrar(`${ano}-12-25`, 'Natal', 'feriado_nacional', 'Celebração universal de Natal', 'feriado_natal', '🎄');

  // ==========================================
  // 2. PONTOS FACULTATIVOS (Laranja Claro)
  // ==========================================
  registrar(carnavalSegunda, 'Carnaval (Segunda-feira)', 'ponto_facultativo', 'Celebração popular de Carnaval', 'feriado_carnaval', '🎭');
  registrar(carnavalTerca, 'Carnaval (Terça-feira)', 'ponto_facultativo', 'Terça-feira oficial de Carnaval', 'feriado_carnaval', '🎭');
  registrar(quartaCinzas, 'Quarta-feira de Cinzas (até 14h)', 'ponto_facultativo', 'Início da Quaresma', 'feriado_carnaval', '🎭');
  registrar(quintaFeiraSanta, 'Quinta-feira Santa (Endoenças)', 'ponto_facultativo', 'Semana Santa', 'feriado_pascoa', '🕊️');
  registrar(corpusChristi, 'Corpus Christi', 'ponto_facultativo', 'Solenidade religiosa do Santíssimo Sacramento', 'feriado_pascoa', '✝️');
  registrar(`${ano}-10-28`, 'Dia do Servidor Público', 'ponto_facultativo', 'Homenagem aos servidores públicos', 'feriado_comemorativo', '🏛️');
  registrar(`${ano}-12-24`, 'Véspera de Natal (após 14h)', 'ponto_facultativo', 'Preparação para o Natal', 'feriado_natal', '🎄');
  registrar(`${ano}-12-31`, 'Véspera de Ano Novo (após 14h)', 'ponto_facultativo', 'Preparação para o Réveillon', 'feriado_anonovo', '✨');

  // ==========================================
  // 3. FERIADOS MUNICIPAIS / REGIONAIS
  // ==========================================
  registrar(`${ano}-05-13`, 'Aniversário de Tangará da Serra - MT', 'feriado_municipal', 'Feriado Municipal (Lei nº 368/1982)', 'feriado_comemorativo', '🏙️');

  // ==========================================
  // 4. DATAS COMEMORATIVAS (Azul)
  // ==========================================
  registrar(pascoa, 'Domingo de Páscoa', 'data_comemorativa', 'Ressurreição de Cristo', 'feriado_pascoa', '🐰');
  registrar(`${ano}-03-08`, 'Dia Internacional da Mulher', 'data_comemorativa', 'Homenagem mundial às mulheres', 'feriado_comemorativo', '💐');
  registrar(`${ano}-04-19`, 'Dia dos Povos Indígenas', 'data_comemorativa', 'Reconhecimento dos povos originários', 'feriado_comemorativo', '🏹');
  registrar(obterSegundoDomingo(ano, 4), 'Dia das Mães', 'data_comemorativa', '2º Domingo de Maio', 'feriado_comemorativo', '❤️');
  registrar(`${ano}-06-12`, 'Dia dos Namorados', 'data_comemorativa', 'Celebração dos casais', 'feriado_comemorativo', '💖');
  registrar(`${ano}-06-24`, 'Dia de São João', 'data_comemorativa', 'Tradição junina popular', 'feriado_comemorativo', '🔥');
  registrar(obterSegundoDomingo(ano, 7), 'Dia dos Pais', 'data_comemorativa', '2º Domingo de Agosto', 'feriado_comemorativo', '👔');
  registrar(`${ano}-10-12`, 'Dia das Crianças', 'data_comemorativa', 'Celebração da infância', 'feriado_aparecida', '🎈');
  registrar(`${ano}-10-15`, 'Dia dos Professores', 'data_comemorativa', 'Homenagem aos educadores', 'feriado_comemorativo', '📚');
  registrar(obterQuartaQuintaFeiraNovembro(ano), 'Dia de Ação de Graças', 'data_comemorativa', '4ª Quinta-feira de Novembro', 'feriado_comemorativo', '🍂');

  return mapa;
}

/**
 * Retorna lista ordenada de todos os feriados, pontos facultativos e comemorações
 * calculados matematicamente para QUALQUER ano informado.
 */
export function listarTodosFeriadosAno(ano = new Date().getFullYear()) {
  const numAno = Number(ano) || new Date().getFullYear();
  const mapa = obterEventosDoAno(numAno);

  const hoje = new Date();
  const hojeY = hoje.getFullYear();
  const hojeM = String(hoje.getMonth() + 1).padStart(2, '0');
  const hojeD = String(hoje.getDate()).padStart(2, '0');
  const hojeIso = `${hojeY}-${hojeM}-${hojeD}`;
  const hojeMs = new Date(`${hojeIso}T00:00:00`).getTime();

  const lista = [];

  for (const [dataIso, eventos] of mapa.entries()) {
    const [y, mStr, dStr] = dataIso.split('-');
    const m = Number(mStr);
    const d = Number(dStr);

    const dataObj = new Date(Number(y), m - 1, d);
    const diaSemanaIdx = dataObj.getDay();
    const diaSemana = DIAS_SEMANA_COMPLETO[diaSemanaIdx] || '';
    const diaSemanaCurto = DIAS_SEMANA_CURTO[diaSemanaIdx] || '';
    const mesNome = MESES_PTBR[m - 1] || '';

    const dataMs = new Date(`${dataIso}T00:00:00`).getTime();
    const diffDias = Math.round((dataMs - hojeMs) / (1000 * 60 * 60 * 24));
    const isHoje = dataIso === hojeIso;

    for (const ev of eventos) {
      let tipoRotulo = 'Data Comemorativa';
      let tipoBadgeClass = 'badge-comemorativa';
      let prioridade = 3;

      if (ev.tipo === 'feriado_nacional') {
        tipoRotulo = 'Feriado Nacional';
        tipoBadgeClass = 'badge-feriado-nacional';
        prioridade = 1;
      } else if (ev.tipo === 'ponto_facultativo') {
        tipoRotulo = 'Ponto Facultativo';
        tipoBadgeClass = 'badge-ponto-facultativo';
        prioridade = 2;
      } else if (ev.tipo === 'feriado_municipal') {
        tipoRotulo = 'Feriado Municipal';
        tipoBadgeClass = 'badge-feriado-municipal';
        prioridade = 1.5;
      }

      lista.push({
        id: `${dataIso}-${ev.nome.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        dataIso,
        dia: dStr,
        diaNumero: d,
        mes: mStr,
        mesNumero: m,
        mesNome,
        ano: numAno,
        diaSemana,
        diaSemanaCurto,
        nome: ev.nome,
        tipo: ev.tipo,
        tipoRotulo,
        tipoBadgeClass,
        descricao: ev.descricao || '',
        temaId: ev.temaId || 'feriado_comemorativo',
        icone: ev.icone || '📅',
        prioridade,
        diasAte: diffDias,
        isHoje,
        jaPassou: diffDias < 0,
        ehFuturo: diffDias > 0,
      });
    }
  }

  // Ordena cronologicamente por data e por prioridade de feriado
  return lista.sort((a, b) => {
    if (a.dataIso !== b.dataIso) {
      return a.dataIso.localeCompare(b.dataIso);
    }
    return a.prioridade - b.prioridade;
  });
}

/**
 * Detecta se a data de hoje (ou uma data específica) coincide com algum feriado
 * ou ponto facultativo. Se sim, retorna os detalhes e o tema correspondente.
 */
export function detectarFeriadoHoje(dataReferencia = new Date()) {
  let targetIso = '';
  if (typeof dataReferencia === 'string') {
    targetIso = dataReferencia.slice(0, 10);
  } else {
    const y = dataReferencia.getFullYear();
    const m = String(dataReferencia.getMonth() + 1).padStart(2, '0');
    const d = String(dataReferencia.getDate()).padStart(2, '0');
    targetIso = `${y}-${m}-${d}`;
  }

  const [anoStr] = targetIso.split('-');
  const ano = Number(anoStr) || new Date().getFullYear();
  const mapa = obterEventosDoAno(ano);
  const eventos = mapa.get(targetIso) || [];

  if (eventos.length === 0) {
    return {
      isFeriado: false,
      feriado: null,
      temaId: null,
      nome: null,
      icone: null,
      tipo: null,
      tipoRotulo: null,
      descricao: null,
    };
  }

  // Dá preferência para Feriado Nacional > Ponto Facultativo > Comemorativa
  const feriadoNacional = eventos.find((e) => e.tipo === 'feriado_nacional');
  const pontoFacultativo = eventos.find((e) => e.tipo === 'ponto_facultativo');
  const municipal = eventos.find((e) => e.tipo === 'feriado_municipal');
  const ev = feriadoNacional || municipal || pontoFacultativo || eventos[0];

  let tipoRotulo = 'Data Comemorativa';
  if (ev.tipo === 'feriado_nacional') tipoRotulo = 'Feriado Nacional';
  else if (ev.tipo === 'ponto_facultativo') tipoRotulo = 'Ponto Facultativo';
  else if (ev.tipo === 'feriado_municipal') tipoRotulo = 'Feriado Municipal';

  return {
    isFeriado: true,
    feriado: ev,
    temaId: ev.temaId || 'feriado_comemorativo',
    nome: ev.nome,
    icone: ev.icone || '🎉',
    tipo: ev.tipo,
    tipoRotulo,
    descricao: ev.descricao || '',
    dataIso: targetIso,
  };
}

/**
 * Base de Conhecimento Histórico e Jurídico de todos os Feriados,
 * Pontos Facultativos e Datas Comemorativas do Brasil.
 * Contém o ano em que foi firmado, a explicação da natureza do dia,
 * a origem histórica e a saudação da JSA Soluções Tecnológicas.
 */
export const DETALHES_HISTORICOS_FERIADOS = {
  'Confraternização Universal / Ano Novo': {
    nome: 'Confraternização Universal / Ano Novo',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662/1949, com redação da Lei nº 10.607/2002). Em todo o território brasileiro há suspensão obrigatória das atividades laborais normais, assegurado o descanso remunerado aos trabalhadores.',
    anoFirmado: 'Oficializado no Brasil como feriado republicano em 1890 pelo Decreto nº 155-B e consolidado na legislação federal moderna em 1949 pela Lei Federal nº 662.',
    motivoHistorico: 'Marca o primeiro dia do ano no calendário gregoriano civil. É universalmente consagrado pela ONU e por diversas nações como o Dia da Fraternidade Universal e da Paz, momento de renovação de metas, união entre povos e votos de prosperidade.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado, um próspero Ano Novo repleto de conquistas, saúde e muito sucesso para você e sua família!',
    icone: '🎆',
  },
  'Carnaval (Segunda-feira)': {
    nome: 'Carnaval (Segunda-feira)',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo no serviço público federal (portaria anual do Ministério da Gestão e Inovação) e no setor privado, ficando o funcionamento e a compensação a critério de cada empresa e acordos coletivos.',
    anoFirmado: 'Tradição secular herdada do Entrudo português no século XVII, integrada oficialmente aos calendários e decretos de pontos facultativos da República Brasileira desde a década de 1930.',
    motivoHistorico: 'Celebração cultural popular de grande relevância artística e identitária nacional que antecede o período da Quaresma cristã, promovendo turismo, união e lazer festivo em todo o país.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado de Carnaval, com muita alegria, segurança e excelente descanso!',
    icone: '🎭',
  },
  'Carnaval (Terça-feira)': {
    nome: 'Carnaval (Terça-feira)',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo no âmbito federal e na maioria dos estados, sendo feriado oficial em alguns estados (como Rio de Janeiro - Lei Estadual nº 5.243/2008) e municípios conforme legislação local.',
    anoFirmado: 'Consolidado como data festiva oficial no Brasil no início do século XX e reafirmado anualmente nas portarias federais de pontos facultativos da administração pública.',
    motivoHistorico: 'É o ápice do ciclo carnavalesco brasileiro, marcando o encerramento dos grandes desfiles e festejos antes da Quaresma, simbolizando a expressão cultural da música e da alegria do povo brasileiro.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado, com paz, moderação e momentos inesquecíveis ao lado de quem você ama!',
    icone: '🎭',
  },
  'Quarta-feira de Cinzas (até 14h)': {
    nome: 'Quarta-feira de Cinzas',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo até as 14h no serviço público federal e facultativo às empresas da iniciativa privada conforme acordos e convenções de trabalho.',
    anoFirmado: 'Tradição cristã do rito romano fixada no século XI pelo Papa Urbano II e incorporada oficialmente às normas administrativas brasileiras no século XX.',
    motivoHistorico: 'Marca o encerramento do Carnaval e o início dos 40 dias da Quaresma cristã. As cinzas bentas simbolizam a efemeridade da vida, o convite à reflexão, humildade e reconciliação.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado e uma tarde de muita paz e renovação!',
    icone: '🕊️',
  },
  'Dia Internacional da Mulher': {
    nome: 'Dia Internacional da Mulher',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa de celebração e reflexão cívico-social internacional, sem suspensão obrigatória de expediente de trabalho.',
    anoFirmado: 'Oficializado pela Organização das Nações Unidas (ONU) no ano de 1977, com origens nas manifestações e greves operárias femininas por condições dignas de trabalho em 1908 (Nova York) e 1917 (Rússia).',
    motivoHistorico: 'Homenageia as lutas históricas das mulheres pela igualdade de direitos, pelo fim da violência e da discriminação de gênero, pelo sufrágio universal e pelo protagonismo feminino em todas as áreas.',
    desejoJSA: 'A JSA Soluções Tecnológicas parabeniza todas as valorosas mulheres por sua força, competência e inspiração, desejando um dia extraordinário!',
    icone: '💐',
  },
  'Quinta-feira Santa (Endoenças)': {
    nome: 'Quinta-feira Santa (Endoenças)',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo no âmbito da administração pública e data de guarda religiosa conforme costumes e acordos de trabalho.',
    anoFirmado: 'Fixado no calendário eclesiástico cristão no século IV e acolhido tradicionalmente na legislação e portarias do Brasil colônia, império e república.',
    motivoHistorico: 'Recorda a Última Ceia de Jesus Cristo com seus discípulos, a instituição da Eucaristia e o gesto do Lava-pés, ensinando a humildade, o amor ao próximo e o serviço fraterno.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado, repleto de reflexão e união familiar!',
    icone: '✝️',
  },
  'Sexta-Feira Santa (Paixão de Cristo)': {
    nome: 'Sexta-Feira Santa (Paixão de Cristo)',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Religioso Oficial / Feriado Nacional de guarda (Art. 2º da Lei Federal nº 9.093 de 12 de setembro de 1995). Dia de descanso obrigatório com expediente suspenso em todo o território nacional.',
    anoFirmado: 'Consolidado na legislação federal brasileira pela Lei Federal nº 9.093/1995, ratificando tradição bicentenária da cultura cristã no Brasil.',
    motivoHistorico: 'Dia solene em memória do julgamento, sofrimento, crucificação e morte de Jesus Cristo no Calvário para a remissão e salvação da humanidade. É o dia mais profundo do Tríduo Pascal.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado santo, com muita paz, recolhimento, respeito e amor no coração!',
    icone: '🕊️',
  },
  'Domingo de Páscoa': {
    nome: 'Domingo de Páscoa',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa e festa litúrgica central do Cristianismo, celebrada sempre aos domingos.',
    anoFirmado: 'Padronizado no ano de 325 d.C. pelo Concílio Ecumênico de Niceia como o primeiro domingo após a primeira lua cheia do equinócio de primavera boreal (outono no Brasil).',
    motivoHistorico: 'Celebra a vitória sobre a morte com a Ressurreição de Jesus Cristo no terceiro dia após a sua crucificação, simbolizando redenção, vida nova, esperança e compaixão.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja uma abençoada e Feliz Páscoa, com muito amor, renovação e felicidade para o seu lar!',
    icone: '🐰',
  },
  'Dia dos Povos Indígenas': {
    nome: 'Dia dos Povos Indígenas',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial (Lei Federal nº 14.402 de 8 de julho de 2022, que atualizou o antigo Dia do Índio criado pelo Decreto-Lei nº 5.540/1943).',
    anoFirmado: 'Originalmente criado em 1943 no governo Vargas e formalmente renomeado em 2022 pela Lei nº 14.402 para reconhecer a rica diversidade dos povos originários.',
    motivoHistorico: 'Reconhece, preserva e celebra a sabedoria ancestral, as culturas milenares, as línguas e a luta dos mais de 300 povos originários que habitam o território brasileiro.',
    desejoJSA: 'A JSA Soluções Tecnológicas valoriza a diversidade e deseja a todos um dia de respeito e celebração às nossas raízes!',
    icone: '🏹',
  },
  'Tiradentes': {
    nome: 'Tiradentes',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Lei Federal nº 4.897/1965 e Lei nº 10.607/2002). Dia cívico oficial com paralisação das atividades comerciais e de serviços públicos regulares.',
    anoFirmado: 'Proclamado como dia de festa nacional logo após a Proclamação da República e consolidado como Patrono Cívico da Nação Brasileira pela Lei Federal nº 4.897 de 9 de dezembro de 1965.',
    motivoHistorico: 'Homenageia o alferes Joaquim José da Silva Xavier, o Tiradentes, executado em 21 de abril de 1792 pela Coroa Portuguesa por liderar a Inconfidência Mineira em defesa da independência e liberdade do Brasil.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado de Tiradentes e um merecido descanso!',
    icone: '🇧🇷',
  },
  'Dia Mundial do Trabalho': {
    nome: 'Dia Mundial do Trabalho',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662 de 6 de abril de 1949). Dispensa obrigatória do trabalho em todas as cidades brasileiras com direito à remuneração integral.',
    anoFirmado: 'Oficializado no Brasil pelo presidente Artur Bernardes através do Decreto nº 4.859 de 1º de maio de 1924 e consolidado no governo Dutra pela Lei nº 662/1949.',
    motivoHistorico: 'Homenageia a histórica greve geral de Chicago iniciada em 1º de maio de 1886 que conquistou a jornada de 8 horas diárias de trabalho, valorizando o papel fundamental de cada trabalhador na construção da nação.',
    desejoJSA: 'A JSA Soluções Tecnológicas parabeniza a todos os trabalhadores e colaboradores pelo seu empenho e dedicação, desejando um ótimo feriado do Trabalhador!',
    icone: '🛠️',
  },
  'Dia das Mães': {
    nome: 'Dia das Mães',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial celebrada no segundo domingo de maio, de grande importância afetiva e social.',
    anoFirmado: 'Instituído oficialmente no Brasil pelo presidente Getúlio Vargas através do Decreto Federal nº 21.366 de 5 de maio de 1932.',
    motivoHistorico: 'Celebrada originalmente por Anna Jarvis nos Estados Unidos em homenagem a Ann Reeves Jarvis e acolhida mundialmente para expressar gratidão, amor e respeito incondicional a todas as mães.',
    desejoJSA: 'A JSA Soluções Tecnológicas deseja um abençoado e emocionante Feliz Dia das Mães a todas as mães e famílias parceiras!',
    icone: '❤️',
  },
  'Aniversário de Tangará da Serra - MT': {
    nome: 'Aniversário de Tangará da Serra - MT',
    tipo: 'feriado_municipal',
    natureza: 'Feriado Municipal oficial no Município de Tangará da Serra - MT (Lei Municipal nº 368 de 1982). Suspensão dos trabalhos municipais na cidade sede e distritos.',
    anoFirmado: 'Criado pela Lei Municipal nº 368/1982 em comemoração à emancipação político-administrativa de Tangará da Serra, sancionada pela Lei Estadual nº 3.687 de 13 de maio de 1976.',
    motivoHistorico: 'Celebra a fundação, o pioneirismo dos colonizadores, a história e o notável desenvolvimento econômico, tecnológico e agroindustrial de Tangará da Serra no coração de Mato Grosso.',
    desejoJSA: 'A JSA Soluções Tecnológicas parabeniza nossa querida Tangará da Serra e deseja a todos os munícipes um ótimo feriado municipal!',
    icone: '🏙️',
  },
  'Dia dos Namorados': {
    nome: 'Dia dos Namorados',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa cívico-social e comercial celebrada anualmente no dia 12 de junho.',
    anoFirmado: 'Introduzido no calendário nacional no ano de 1948 pelo publicitário João Doria, na véspera do dia de Santo Antônio, o santo casamenteiro.',
    motivoHistorico: 'Momento dedicado à valorização do amor, do companheirismo, do respeito mútuo e da união entre casais, noivos e namorados.',
    desejoJSA: 'A JSA Soluções Tecnológicas deseja a todos os casais um dia de muito amor, carinho e companheirismo!',
    icone: '💖',
  },
  'Corpus Christi': {
    nome: 'Corpus Christi',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo no serviço público federal e feriado municipal oficial em centenas de cidades do Brasil conforme legislação autônoma dos municípios.',
    anoFirmado: 'Instituído pelo Papa Urbano IV no ano de 1264 através da bula "Transiturus de hoc mundo" e formalizado nas normas civis brasileiras pela Lei Federal nº 9.093/1995.',
    motivoHistorico: 'Solenidade cristã celebrada 60 dias após a Páscoa em honra ao Santíssimo Sacramento da Eucaristia. Notabilizou-se culturalmente no Brasil pela confecção artística de tapetes nas ruas.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado de Corpus Christi, com fé, tranquilidade e harmonia!',
    icone: '✝️',
  },
  'Dia de São João': {
    nome: 'Dia de São João',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa da cultura popular brasileira e feriado municipal em diversas cidades das regiões Nordeste, Centro-Oeste e Sudeste.',
    anoFirmado: 'Tradição do solstício incorporada pela Igreja Católica no século VI e trazida ao Brasil pelos colonizadores portugueses no século XVI.',
    motivoHistorico: 'Celebra a natividade de São João Batista, patrono das festas juninas, marcadas pela gastronomia típica de milho, fogueiras, quadrilhas e integração comunitária.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo dia de São João com muita fartura, alegria e festejos juninos!',
    icone: '🔥',
  },
  'Dia dos Pais': {
    nome: 'Dia dos Pais',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial celebrada no segundo domingo de agosto.',
    anoFirmado: 'Instituído no Brasil no ano de 1953 pelo publicitário Sylvio Bhering, originalmente associado à celebração litúrgica de São Joaquim, pai da Virgem Maria.',
    motivoHistorico: 'Data dedicada ao reconhecimento, agradecimento e homenagem à figura paterna, ao exemplo de vida, amor, liderança familiar e proteção aos filhos.',
    desejoJSA: 'A JSA Soluções Tecnológicas deseja um Feliz Dia dos Pais a todos os pais, avôs e chefes de família, repleto de felicidade e saúde!',
    icone: '👔',
  },
  'Independência do Brasil': {
    nome: 'Independência do Brasil (7 de Setembro)',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662 de 1949). Dia de suspensão das atividades de órgãos públicos e comércio com desfiles cívicos oficiais.',
    anoFirmado: 'Fixado como principal data cívica nacional pela Lei Imperial de 1823 e ratificado como feriado nacional pela Lei nº 662/1949.',
    motivoHistorico: 'Comemora o ato histórico ocorrido em 7 de setembro de 1822 às margens do riacho Ipiranga em São Paulo, quando Dom Pedro I proclamou o Grito da Independência, fundando a soberania do Brasil.',
    desejoJSA: 'A JSA Soluções Tecnológicas celebra a pátria brasileira e lhe deseja um ótimo feriado da Independência!',
    icone: '🇧🇷',
  },
  'Nossa Senhora Aparecida (Padroeira do Brasil)': {
    nome: 'Nossa Senhora Aparecida (Padroeira do Brasil)',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional Oficial (Lei Federal nº 6.802 de 30 de junho de 1980). Descanso obrigatório em todo o país em louvor à Padroeira do Brasil.',
    anoFirmado: 'Sancionado pelo presidente João Baptista Figueiredo em 1980 pela Lei nº 6.802, por ocasião da primeira visita histórica do Papa João Paulo II ao Brasil.',
    motivoHistorico: 'Homenageia a aparição da imagem de terracota da Virgem Maria nas redes de pescadores no Rio Paraíba do Sul em outubro de 1717, tornando-se o maior símbolo de fé e devoção católica do povo brasileiro.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado, abençoado com muita proteção, saúde e paz!',
    icone: '👑',
  },
  'Dia das Crianças': {
    nome: 'Dia das Crianças',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial celebrada no dia 12 de outubro, data que coincide com o Feriado Nacional de Nossa Senhora Aparecida.',
    anoFirmado: 'Instituído oficialmente no Brasil pelo Decreto Federal nº 4.867 de 5 de novembro de 1924 pelo presidente Artur Bernardes.',
    motivoHistorico: 'Criada para conscientizar a sociedade sobre os direitos fundamentais das crianças, garantindo educação, alimentação, proteção, amor e um futuro próspero à infância.',
    desejoJSA: 'A JSA Soluções Tecnológicas celebra a pureza e a alegria da infância e deseja um Feliz Dia das Crianças a todas as famílias!',
    icone: '🎈',
  },
  'Dia dos Professores': {
    nome: 'Dia dos Professores',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial e Feriado Escolar em todo o Brasil (Decreto Federal nº 52.682 de 14 de outubro de 1963).',
    anoFirmado: 'Oficializado pelo presidente João Goulart em 1963 com base na data do Decreto Imperial de D. Pedro I de 15 de outubro de 1827 que criou o Ensino Elementar no Brasil.',
    motivoHistorico: 'Reconhece o papel insubstituível e primordial dos educadores, mestres e professores na formação do intelecto, da cidadania e no futuro de toda a sociedade.',
    desejoJSA: 'A JSA Soluções Tecnológicas agradece e aplaude a todos os professores e educadores por sua grandiosa missão, desejando um excelente dia!',
    icone: '📚',
  },
  'Dia do Servidor Público': {
    nome: 'Dia do Servidor Público',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo no âmbito da administração pública federal, estadual e municipal conforme Decreto-Lei nº 1.713/1939.',
    anoFirmado: 'Instituído pelo presidente Getúlio Vargas no ano de 1939 através do Decreto-Lei Federal nº 1.713 de 28 de outubro.',
    motivoHistorico: 'Homenagem e valorização a todos os servidores e funcionários públicos que com zelo, ética e dedicação operam os serviços essenciais à cidadania nas diversas esferas governamentais.',
    desejoJSA: 'A JSA Soluções Tecnológicas parabeniza todos os servidores públicos pelo seu trabalho e dedicação, desejando um ótimo dia de descanso!',
    icone: '🏛️',
  },
  'Finados': {
    nome: 'Finados (Dia de Todos os Fiéis Defuntos)',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662 de 1949 e Lei nº 10.607 de 2002). Dia solene oficial com interrupção dos expedientes habituais.',
    anoFirmado: 'Declarado feriado nacional pela Lei Federal nº 662/1949, mantendo a tradição litúrgica estabelecida no século X pelo abade Santo Odilo de Cluny (ano 998 d.C.).',
    motivoHistorico: 'Dia solene e ecumênico dedicado à oração, respeito e saudade em memória dos entes queridos, amigos e familiares que já faleceram, lembrando a importância do legado e do amor eterno.',
    desejoJSA: 'A JSA Soluções Tecnológicas expressa respeito e reverência a todas as saudades e memórias, desejando um feriado sereno e de muita paz no coração.',
    icone: '🕯️',
  },
  'Proclamação da República': {
    nome: 'Proclamação da República',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662 de 1949). Dia cívico com suspensão legal dos trabalhos em todas as repartições e estabelecimentos civis.',
    anoFirmado: 'Declarado feriado nacional imediatamente após a mudança do regime político em 1889 e fixado em lei federal definitiva pela Lei nº 662 de 1949.',
    motivoHistorico: 'Comemora o 15 de novembro de 1889 na Praça da Aclamação (atual Praça da República) no Rio de Janeiro, quando as Forças Armadas lideradas pelo Marechal Deodoro da Fonseca depuseram o Gabinete Imperial e proclamaram a República Federativa dos Estados Unidos do Brasil.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado da Proclamação da República e um excelente descanso!',
    icone: '🇧🇷',
  },
  'Dia Nacional de Zumbi e da Consciência Negra': {
    nome: 'Dia Nacional de Zumbi e da Consciência Negra',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional Oficial em todo o Brasil (Lei Federal nº 14.759 de 21 de dezembro de 2023). Aplica-se compulsoriamente a todos os municípios brasileiros.',
    anoFirmado: 'Sancionado como Feriado Nacional em 21 de dezembro de 2023 pela Lei Federal nº 14.759, após ter sido instituído no calendário escolar pela Lei nº 10.639/2003 e dia comemorativo pela Lei nº 12.519/2011.',
    motivoHistorico: 'Celebra a memória de Zumbi dos Palmares, líder do Quilombo dos Palmares assassinado em 20 de novembro de 1695. Representa um marco de reflexão sobre a resistência à escravidão, o combate ao racismo e o protagonismo negro na formação cultural, econômica e social do Brasil.',
    desejoJSA: 'A JSA Soluções Tecnológicas apoia o respeito, a igualdade de oportunidades e a memória, desejando a você e sua família um ótimo feriado!',
    icone: '✊🏿',
  },
  'Dia de Ação de Graças': {
    nome: 'Dia de Ação de Graças',
    tipo: 'data_comemorativa',
    natureza: 'Data Comemorativa Oficial celebrada no Brasil na quarta quinta-feira de novembro (Lei Federal nº 781 de 17 de agosto de 1949, regulamentada pela Lei nº 5.110/1965).',
    anoFirmado: 'Instituído no Brasil em 1949 pelo presidente Eurico Gaspar Dutra através da Lei Federal nº 781, inspirado no Thanksgiving celebrado nas Américas desde 1621.',
    motivoHistorico: 'Dia solene e ecumênico dedicado à gratidão a Deus pelas bênçãos recebidas, pela colheita, pelo trabalho, pela família e pelas conquistas ao longo de todo o ano.',
    desejoJSA: 'A JSA Soluções Tecnológicas agradece por sua parceria e dedicação, desejando um iluminado Dia de Ação de Graças!',
    icone: '🍂',
  },
  'Véspera de Natal (após 14h)': {
    nome: 'Véspera de Natal',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo após as 14 horas na administração pública federal e praxe acolhida no comércio e na indústria.',
    anoFirmado: 'Tradição centenária consolidada anualmente nos atos normativos e portarias da Presidência da República e Ministérios.',
    motivoHistorico: 'Momento de preparação, reflexão e união familiar que antecede a noite da ceia natalina e a celebração do nascimento de Jesus Cristo.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja uma noite de véspera de Natal abençoada, com muito amor, harmonia e alegria familiar!',
    icone: '🎄',
  },
  'Natal': {
    nome: 'Natal',
    tipo: 'feriado_nacional',
    natureza: 'Feriado Nacional (Art. 1º da Lei Federal nº 662 de 1949). Dia festivo oficial de repouso remunerado garantido a todos os trabalhadores brasileiros.',
    anoFirmado: 'Oficializado como feriado nacional no Brasil pela Lei Federal nº 662 de 1949, ratificando a mais antiga celebração cristã universal ocidental instituída no século IV.',
    motivoHistorico: 'Celebração universal da Natividade e encarnação do Filho de Deus, Jesus Cristo. Simboliza a chegada da luz, o amor incondicional, o perdão, a generosidade e a esperança de dias melhores para toda a humanidade.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um Santo e Feliz Natal, repleto de paz, amor, união familiar, saúde e um ótimo feriado!',
    icone: '🎄',
  },
  'Véspera de Ano Novo (após 14h)': {
    nome: 'Véspera de Ano Novo',
    tipo: 'ponto_facultativo',
    natureza: 'Ponto Facultativo a partir das 14 horas na administração pública federal e empresas privadas conveniadas.',
    anoFirmado: 'Fixado anualmente nas portarias do Ministério da Gestão e Inovação para encerramento do exercício fiscal e civil.',
    motivoHistorico: 'Dia de encerramento do ciclo de 365 dias do ano, dedicado à preparação da ceia de Réveillon, balanço de conquistas e recepção do novo ano que desponta.',
    desejoJSA: 'A JSA Soluções Tecnológicas agradece imensamente pela confiança depositada neste ano e lhe deseja uma virada de ano espetacular!',
    icone: '✨',
  },
};

/**
 * Retorna os detalhes históricos e educativos de qualquer feriado / data comemorativa
 */
export function obterDetalhesHistoricosFeriado(eventoOuNome) {
  const nome = typeof eventoOuNome === 'string' ? eventoOuNome : eventoOuNome?.nome || '';
  if (DETALHES_HISTORICOS_FERIADOS[nome]) {
    return DETALHES_HISTORICOS_FERIADOS[nome];
  }

  // Tenta correspondência flexível
  const chave = Object.keys(DETALHES_HISTORICOS_FERIADOS).find(
    (k) => k.toLowerCase().includes(nome.toLowerCase()) || nome.toLowerCase().includes(k.toLowerCase())
  );
  if (chave) {
    return DETALHES_HISTORICOS_FERIADOS[chave];
  }

  // Fallback seguro
  return {
    nome,
    tipo: typeof eventoOuNome === 'object' ? eventoOuNome?.tipo || 'feriado_nacional' : 'feriado_nacional',
    natureza: (typeof eventoOuNome === 'object' && eventoOuNome?.tipoRotulo)
      ? `${eventoOuNome.tipoRotulo}. Data especial estabelecida no calendário oficial brasileiro.`
      : 'Feriado / Ponto Facultativo.',
    anoFirmado: 'Firmado na legislação nacional e tradições comemorativas brasileiras.',
    motivoHistorico: (typeof eventoOuNome === 'object' && eventoOuNome?.descricao)
      ? eventoOuNome.descricao
      : 'Data especial de reflexão, comemoração cívica e confraternização.',
    desejoJSA: 'A JSA Soluções Tecnológicas lhe deseja um ótimo feriado, repleto de paz, saúde, segurança e um excelente descanso!',
    icone: (typeof eventoOuNome === 'object' && eventoOuNome?.icone) || '🎉',
  };
}
