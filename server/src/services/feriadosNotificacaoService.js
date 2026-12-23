// server/src/services/feriadosNotificacaoService.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';
import * as whatsappService from './whatsappService.js';
import {
  detectarFeriadoHoje,
  listarTodosFeriadosAno,
  TEMAS_FERIADOS_INFO,
  obterDetalhesHistoricosFeriado,
} from '../../../src/utils/calendarioFeriados.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_DISPAROS_FILE = path.resolve(__dirname, '../../data/whatsapp_feriados_enviados.json');
const CONVERSAS_FILE = path.resolve(__dirname, '../../data/whatsapp_conversas.json');

// Garante que o diretório de dados exista
const dataDir = path.dirname(LOG_DISPAROS_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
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
    icone: '🌸',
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
 * Lê o histórico de disparos já realizados
 */
function lerHistoricoDisparos() {
  try {
    if (fs.existsSync(LOG_DISPAROS_FILE)) {
      const raw = fs.readFileSync(LOG_DISPAROS_FILE, 'utf8');
      return JSON.parse(raw || '{}');
    }
  } catch (err) {
    console.warn('[feriadosNotificacaoService] Falha ao ler histórico de disparos:', err.message);
  }
  return {};
}

/**
 * Salva o histórico de disparos
 */
function salvarHistoricoDisparos(historico) {
  try {
    fs.writeFileSync(LOG_DISPAROS_FILE, JSON.stringify(historico, null, 2), 'utf8');
  } catch (err) {
    console.warn('[feriadosNotificacaoService] Falha ao salvar histórico de disparos:', err.message);
  }
}

/**
 * Normaliza e valida um número de WhatsApp brasileiro no formato E.164 canônico (55 + DDD + 9 dígitos)
 * Unifica automaticamente celulares com 8 dígitos e 9 dígitos para evitar duplicatas.
 */
export function normalizarWhatsAppDestinatario(rawPhone) {
  if (!rawPhone) return null;
  const digits = String(rawPhone).replace(/\D/g, '');

  if (digits.length < 10) return null;

  let comDdi = digits;
  if (!digits.startsWith('55')) {
    if (digits.length === 10 || digits.length === 11) {
      comDdi = `55${digits}`;
    } else {
      return null;
    }
  }

  // Se tem código do Brasil (55)
  if (comDdi.startsWith('55')) {
    const ddd = comDdi.slice(2, 4);
    const corpo = comDdi.slice(4);

    // Celular brasileiro com 8 dígitos -> padroniza adicionando o 9º dígito
    if (corpo.length === 8) {
      return `55${ddd}9${corpo}`;
    }
    // Celular já com 9 dígitos
    if (corpo.length === 9) {
      return `55${ddd}${corpo}`;
    }
    // Caso com zeros excedentes no início ou ramal
    if (corpo.length > 9) {
      return `55${ddd}${corpo.slice(-9)}`;
    }
  }

  return comDdi;
}

/**
 * Coleta TODOS os números de WhatsApp cadastrados no sistema:
 * - Todos os Usuários do sistema (inclusive Admin e desconectados)
 * - Todos os Candidatos (em agendamentos, processos de admissão)
 * - Todos os Técnicos
 * - Todos os contatos que já interagiram via WhatsApp
 * Garante que o ADMIN (5565920040409) esteja sempre incluso e NUNCA duplicado!
 */
export async function obterTodosDestinatariosCadastrados() {
  const mapaDestinatarios = new Map(); // chave: '5565920040409' (canônico) -> { nome, tipo, telefone, origem }

  const registrar = (nome, telefone, tipo, origem) => {
    const limpo = normalizarWhatsAppDestinatario(telefone);
    if (!limpo) return;

    let nomeFinal = String(nome || '').trim();
    let tipoFinal = tipo;

    // Se o número pertence ao Admin oficial da JSA
    if (whatsappService.ehNumeroAdminBot(limpo)) {
      tipoFinal = 'admin';
      if (!nomeFinal || nomeFinal.includes('Parceiro') || nomeFinal.includes('Usuário') || nomeFinal.includes('usuario')) {
        nomeFinal = 'JSA Admin';
      }
    }

    const ehGenerico = !nomeFinal ||
      nomeFinal.toLowerCase() === 'usuario' ||
      nomeFinal.toLowerCase() === 'usuário' ||
      nomeFinal.toLowerCase().includes('parceiro');

    if (!mapaDestinatarios.has(limpo)) {
      mapaDestinatarios.set(limpo, {
        nome: ehGenerico ? (tipoFinal === 'admin' ? 'JSA Admin' : 'Parceiro(a) JSA') : nomeFinal,
        telefone: limpo,
        tipo: tipoFinal,
        origem,
      });
    } else {
      // Se já existe e a nova fonte traz um nome específico (não genérico), atualiza
      const existente = mapaDestinatarios.get(limpo);
      const existenteEhGenerico = !existente.nome ||
        existente.nome.toLowerCase() === 'usuario' ||
        existente.nome.toLowerCase() === 'usuário' ||
        existente.nome.toLowerCase().includes('parceiro');

      if (!ehGenerico && existenteEhGenerico) {
        existente.nome = nomeFinal;
      }
      if (tipoFinal === 'admin') {
        existente.tipo = 'admin';
        if (!ehGenerico || existenteEhGenerico) existente.nome = nomeFinal || 'JSA Admin';
      }
    }
  };

  // 1. USUÁRIOS DO SISTEMA (Tabela users)
  try {
    const [uRows] = await pool.query(`
      SELECT id, name, surname, username, email, role, whatsapp, telefone, whatsapp_numero
      FROM users
    `);
    for (const u of uRows) {
      const nomeCompleto = [u.name, u.surname].filter(Boolean).join(' ') || u.username || u.email || 'Usuário';
      const ehAdmin = u.role === 'admin' || (u.email && u.email.toLowerCase().includes('admin'));
      const tipo = ehAdmin ? 'admin' : 'usuario';

      if (u.whatsapp) registrar(nomeCompleto, u.whatsapp, tipo, 'users.whatsapp');
      if (u.whatsapp_numero) registrar(nomeCompleto, u.whatsapp_numero, tipo, 'users.whatsapp_numero');
      if (u.telefone) registrar(nomeCompleto, u.telefone, tipo, 'users.telefone');
    }
  } catch (err) {
    console.warn('[feriadosNotificacaoService] Erro ao consultar tabela users:', err.message);
  }

  // 2. CANDIDATOS E CLIENTES DE AGENDAMENTOS (Tabela agendamentos)
  try {
    const [agdRows] = await pool.query(`
      SELECT DISTINCT
        cliente_nome, cliente_telefone,
        tecnico_responsavel, criado_por
      FROM agendamentos
    `);
    for (const a of agdRows) {
      if (a.cliente_telefone) registrar(a.cliente_nome || 'Candidato(a)', a.cliente_telefone, 'candidato', 'agendamento.cliente_telefone');
    }
  } catch (err) {
    console.warn('[feriadosNotificacaoService] Erro ao consultar tabela agendamentos:', err.message);
  }

  // 3. CANDIDATOS EM PROCESSO DE ADMISSÃO (Tabela admissoes)
  try {
    const [admRows] = await pool.query(`
      SELECT DISTINCT candidato_nome, candidato_telefone, candidato_whatsapp
      FROM admissoes
    `);
    for (const ad of admRows) {
      if (ad.candidato_whatsapp) registrar(ad.candidato_nome, ad.candidato_whatsapp, 'candidato', 'admissoes.candidato_whatsapp');
      if (ad.candidato_telefone) registrar(ad.candidato_nome, ad.candidato_telefone, 'candidato', 'admissoes.candidato_telefone');
    }
  } catch (err) {
    // Tabela pode não existir em algumas instalações
  }

  // 4. TÉCNICOS CADASTRADOS (Tabela tecnicos)
  try {
    const [tecRows] = await pool.query(`SELECT DISTINCT nome, telefone FROM tecnicos`);
    for (const t of tecRows) {
      if (t.telefone) registrar(t.nome, t.telefone, 'tecnico', 'tecnicos.telefone');
    }
  } catch (err) {
    // Tabela tecnicos
  }

  // 5. CONTATOS DAS CONVERSAS DO WHATSAPP (JSON de conversas)
  try {
    if (fs.existsSync(CONVERSAS_FILE)) {
      const convData = JSON.parse(fs.readFileSync(CONVERSAS_FILE, 'utf8') || '{}');
      for (const num of Object.keys(convData)) {
        if (/^\d{10,14}$/.test(num)) {
          registrar('Parceiro(a) JSA', num, 'contato_whatsapp', 'whatsapp_conversas');
        }
      }
    }
  } catch (err) {
    console.warn('[feriadosNotificacaoService] Erro ao ler conversas do WhatsApp:', err.message);
  }

  // 6. GARANTIA ABSOLUTA DO WHATSAPP DO ADMIN (Único e Canônico)
  registrar('TI - Josafá Santos (Admin)', whatsappService.ADMIN_BOT_NUMERO, 'admin', 'admin_oficial');

  const listaFinal = Array.from(mapaDestinatarios.values());
  console.log(`[feriadosNotificacaoService] Total de contatos únicos mapeados para disparos: ${listaFinal.length}`);
  return listaFinal;
}

/**
 * Constrói a mensagem educativa e explicativa oficial do feriado / data comemorativa
 */
export function formatarMensagemFeriadoBot(evento, destinatarioNome = '') {
  const info = obterDetalhesHistoricosFeriado(evento);
  const icone = info.icone || evento.icone || '🎉';
  const saudacaoNome = destinatarioNome && destinatarioNome !== 'Parceiro(a)' ? ` ${destinatarioNome}` : '';

  return (
    `*${icone} ${info.nome.toUpperCase()} ${icone}*\n\n` +
    `Olá,${saudacaoNome}! Tudo bem? Esperamos que sim!\n\n` +
    `Hoje o calendário da *JSA Soluções Tecnológicas* destaca uma data muito especial: *${info.nome}*.\n\n` +
    `📌 *Natureza do Dia:*\n${info.natureza}\n\n` +
    `📜 *Ano em que foi firmado / Marco Histórico:*\n${info.anoFirmado}\n\n` +
    `💡 *Por que é comemorado:*\n${info.motivoHistorico}\n\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `✨ *${info.desejoJSA}*\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `_Mensagem automática enviada pelo Assistente Inteligente da JSA Soluções Tecnológicas._`
  );
}

/**
 * Dispara a mensagem explicativa de um feriado/evento para todos os contatos cadastrados
 */
export async function dispararMensagemFeriadoParaTodos(evento, opcoes = {}) {
  const { testarApenasAdmin = false, userKey = 'admin' } = opcoes;
  const historico = lerHistoricoDisparos();
  const hojeIso = evento.dataIso || new Date().toISOString().slice(0, 10);
  const chaveEvento = `${hojeIso}_${evento.nome.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

  if (!historico[chaveEvento]) {
    historico[chaveEvento] = {
      chaveEvento,
      dataIso: hojeIso,
      eventoNome: evento.nome,
      tipo: evento.tipo,
      iniciadoEm: new Date().toISOString(),
      finalizadoEm: null,
      totalContatos: 0,
      totalEnviados: 0,
      totalFalhas: 0,
      destinatarios: {},
    };
  }

  const registroEvento = historico[chaveEvento];
  let todosContatos = await obterTodosDestinatariosCadastrados();

  if (testarApenasAdmin) {
    const adminEncontrado = todosContatos.find((c) => c.tipo === 'admin' || whatsappService.ehNumeroAdminBot(c.telefone));
    todosContatos = [adminEncontrado || { nome: 'TI - Josafá Santos (Admin)', telefone: whatsappService.ADMIN_BOT_NUMERO, tipo: 'admin' }];
  } else {
    // Garante que cada número de telefone seja estritamente único
    const mapaUnico = new Map();
    for (const c of todosContatos) {
      const telCanonico = normalizarWhatsAppDestinatario(c.telefone);
      if (telCanonico && !mapaUnico.has(telCanonico)) {
        mapaUnico.set(telCanonico, { ...c, telefone: telCanonico });
      }
    }
    todosContatos = Array.from(mapaUnico.values());
  }

  registroEvento.totalContatos = todosContatos.length;
  salvarHistoricoDisparos(historico);

  console.log(`[feriadosNotificacaoService] 🚀 Iniciando disparo de feriado "${evento.nome}" para ${todosContatos.length} contatos únicos...`);

  let enviados = 0;
  let falhas = 0;
  const enviadosNestaExecucao = new Set();

  for (let i = 0; i < todosContatos.length; i++) {
    const contato = todosContatos[i];
    const tel = contato.telefone;

    // Variação com ou sem o 9º dígito
    const telAlt = tel.startsWith('55') && tel.length === 13
      ? `${tel.slice(0, 4)}${tel.slice(5)}`
      : tel.startsWith('55') && tel.length === 12
      ? `${tel.slice(0, 4)}9${tel.slice(4)}`
      : tel;

    // Anti-duplicação: nunca envia duas vezes para o mesmo número na mesma execução
    if (enviadosNestaExecucao.has(tel) || enviadosNestaExecucao.has(telAlt)) {
      console.log(`[feriadosNotificacaoService] [${i + 1}/${todosContatos.length}] Contato ${tel} já processado nesta execução. Pulando.`);
      continue;
    }

    // Se já foi enviado para esse número neste mesmo evento e dia, pula (anti-duplicação estrita diária)
    if (!testarApenasAdmin && (registroEvento.destinatarios[tel]?.sucesso || registroEvento.destinatarios[telAlt]?.sucesso)) {
      console.log(`[feriadosNotificacaoService] [${i + 1}/${todosContatos.length}] Contato ${tel} (${contato.nome}) já recebeu hoje. Pulando.`);
      continue;
    }

    enviadosNestaExecucao.add(tel);
    enviadosNestaExecucao.add(telAlt);

    const textoMensagem = formatarMensagemFeriadoBot(evento, contato.nome);

    try {
      console.log(`[feriadosNotificacaoService] [${i + 1}/${todosContatos.length}] Enviando feriado para ${contato.nome} (${tel})...`);
      await whatsappService.enviarMensagem(tel, textoMensagem, userKey);

      registroEvento.destinatarios[tel] = {
        nome: contato.nome,
        telefone: tel,
        tipo: contato.tipo,
        enviadoEm: new Date().toISOString(),
        sucesso: true,
      };
      registroEvento.destinatarios[telAlt] = {
        ...registroEvento.destinatarios[tel],
      };
      enviados++;
      registroEvento.totalEnviados = (registroEvento.totalEnviados || 0) + 1;
    } catch (err) {
      console.warn(`[feriadosNotificacaoService] ⚠️ Falha no envio para ${tel}: ${err.message}`);
      registroEvento.destinatarios[tel] = {
        nome: contato.nome,
        telefone: tel,
        tipo: contato.tipo,
        falhaEm: new Date().toISOString(),
        sucesso: false,
        erro: err.message,
      };
      falhas++;
      registroEvento.totalFalhas = (registroEvento.totalFalhas || 0) + 1;
    }

    // Salva progresso incremental
    if ((i + 1) % 5 === 0 || i === todosContatos.length - 1) {
      salvarHistoricoDisparos(historico);
    }

    // Pausa segura de 1.8 segundos entre contatos para evitar restrições de spam no WhatsApp
    if (i < todosContatos.length - 1) {
      await new Promise((r) => setTimeout(r, 1800));
    }
  }

  registroEvento.finalizadoEm = new Date().toISOString();
  salvarHistoricoDisparos(historico);

  console.log(`[feriadosNotificacaoService] ✅ Disparo concluído para "${evento.nome}": ${enviados} enviados com sucesso, ${falhas} falhas.`);
  return {
    sucesso: true,
    chaveEvento,
    eventoNome: evento.nome,
    totalContatos: todosContatos.length,
    enviados,
    falhas,
  };
}

/**
 * Rotina automática executada periodicamente:
 * Verifica se a data de hoje possui feriados, pontos facultativos ou datas comemorativas e dispara
 * automaticamente para todos os contatos cadastrados (candidatos, usuários conectados ou desconectados, técnicos e Admin).
 * Os envios automáticos ocorrem no início do dia útil (entre 07:30 e 20:30) para preservar o descanso dos contatos.
 */
export async function verificarEEnviarMensagensFeriadoDoDia(forcarHorario = false) {
  try {
    const hoje = new Date();
    const hora = hoje.getHours();
    const minuto = hoje.getMinutes();

    // Verificação de horário seguro comercial matutino/diurno (07:30 até 20:30)
    const horarioApropriado = (hora > 7 || (hora === 7 && minuto >= 30)) && hora < 21;

    if (!forcarHorario && !horarioApropriado) {
      return {
        status: 'aguardando_horario_comercial',
        mensagem: `Envio automático de feriados aguardará o início da manhã (a partir das 07:30). Horário atual: ${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}.`,
      };
    }

    const ano = hoje.getFullYear();
    const m = String(hoje.getMonth() + 1).padStart(2, '0');
    const d = String(hoje.getDate()).padStart(2, '0');
    const hojeIso = `${ano}-${m}-${d}`;

    const todosDoAno = listarTodosFeriadosAno(ano);
    const eventosDeHoje = todosDoAno.filter((e) => e.dataIso === hojeIso);

    if (eventosDeHoje.length === 0) {
      return null;
    }

    console.log(`[feriadosNotificacaoService] 📅 ${eventosDeHoje.length} evento(s) comemorativo(s)/feriado(s) em ${hojeIso}: ${eventosDeHoje.map((e) => e.nome).join(', ')}`);

    const resultados = [];
    for (const ev of eventosDeHoje) {
      console.log(`[feriadosNotificacaoService] 🚀 Processando disparo automático de "${ev.nome}" para todos os contatos...`);
      const res = await dispararMensagemFeriadoParaTodos(ev, { testarApenasAdmin: false });
      resultados.push(res);
    }

    return resultados.length === 1 ? resultados[0] : resultados;
  } catch (err) {
    console.error('[feriadosNotificacaoService] Erro na verificação automática de feriado do dia:', err);
    return null;
  }
}

/**
 * Retorna o status de disparos de feriados e o log histórico
 */
export async function obterStatusDisparosFeriados() {
  const hoje = new Date();
  const feriadoHoje = detectarFeriadoHoje(hoje);
  const historico = lerHistoricoDisparos();
  const contatos = await obterTodosDestinatariosCadastrados();

  const anoAtual = hoje.getFullYear();
  const todosFeriadosAno = listarTodosFeriadosAno(anoAtual);

  return {
    feriadoHoje,
    totalContatosCadastrados: contatos.length,
    historico,
    todosFeriadosAno,
  };
}
