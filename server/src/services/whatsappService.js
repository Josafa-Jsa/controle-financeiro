// server/src/services/whatsappService.js
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTH_DIR = path.resolve(__dirname, '../../data/whatsapp_auth');
const AUTH_USERS_DIR = path.resolve(__dirname, '../../data/whatsapp_auth_users');
const CONVERSAS_FILE = path.resolve(__dirname, '../../data/whatsapp_conversas.json');
const BOT_CONFIG_FILE = path.resolve(__dirname, '../../data/whatsapp_bot_config.json');
const SESSIONS_FILE = path.resolve(__dirname, '../../data/whatsapp_user_sessions.json');
const CHALLENGES_FILE = path.resolve(__dirname, '../../data/whatsapp_challenges.json');
const CONTATOS_FILE = path.resolve(__dirname, '../../data/whatsapp_contatos.json');

// Garante que os diretórios de dados existam
if (!fs.existsSync(AUTH_USERS_DIR)) {
  fs.mkdirSync(AUTH_USERS_DIR, { recursive: true });
}

// Mensagens padrão oficiais
export function gerarMensagemBoasVindasConexao(nomeUsuario = '') {
  let nomeLimpo = String(nomeUsuario || '').trim();
  if (
    !nomeLimpo ||
    nomeLimpo.toLowerCase() === 'usuário' ||
    nomeLimpo.toLowerCase() === 'usuario' ||
    nomeLimpo.startsWith('Usuário (')
  ) {
    nomeLimpo = 'Usuário';
  }
  return `✅ Tudo pronto, ${nomeLimpo}!\n Seu WhatsApp está conectado com sucesso! 🚀\n\nA partir de agora, seus disparos e mensagens saem direto pelo sistema com o seu número, identificados com o nome de cada atendente cadastrado. A JSA Soluções Tecnológicas agradece a preferência!`;
}

export const MENSAGEM_BOAS_VINDAS_CONEXAO = gerarMensagemBoasVindasConexao('Usuário');

export const MENSAGEM_TRANSFERENCIA_PADRAO =
  'Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!';

// =========================================================================
// NÚMERO OFICIAL DO WHATSAPP DO ADMIN / BOT CENTRAL (todas as mensagens e disparos)
// =========================================================================
export const ADMIN_BOT_NUMERO_LOCAL = '65920040409';
export const ADMIN_BOT_NUMERO = '5565920040409'; // Canônico (DDI + DDD + 9 dígitos)
export const ADMIN_BOT_NUMERO_SEM_NONO = '556520040409'; // Formato JID legado do WhatsApp
export const ADMIN_BOT_NUMERO_FORMATADO = '(65) 92004-0409';
const ADMIN_BOT_VARIANTES = new Set([
  ADMIN_BOT_NUMERO_LOCAL,
  ADMIN_BOT_NUMERO,
  ADMIN_BOT_NUMERO_SEM_NONO,
  '6520040409',
]);

export function ehNumeroAdminBot(numero = '') {
  const limpo = String(numero || '').replace(/\D/g, '');
  if (!limpo) return false;
  return ADMIN_BOT_VARIANTES.has(limpo) || limpo.endsWith('65920040409') || limpo.endsWith('6520040409');
}

// Configuração Padrão do Bot de Automação
const BOT_CONFIG_PADRAO = {
  botAtivo: false,
  autoResponder: false,
  botSalaoAtivo: false, // Pausado: impede envio automático do menu de procedimentos de Beleza & Bem-Estar
  mensagemTransferencia: MENSAGEM_TRANSFERENCIA_PADRAO,
  autoLembreteEntrevista: true,
  autoCobrancaDocumentos: true,
  logs: [],
};

// Estado em memória
let sock = null;
let qrCodeRaw = null;
let qrCodeDataUrl = null;
let qrGeradoEm = null;
let pairingCode = null;
let pairingCodeExpiraEm = null;
let isConnecting = false;
let ultimasNotificacoes = [];
let sessionStatus = {
  conectada: false,
  numero: '',
  nomeUsuario: '',
  dispositivo: 'WhatsApp Web Multi-Device (JSA)',
  bateria: 95,
  conectadoEm: null,
};

// Mapa de estados de conexões isoladas por usuário (Multi-User)
const userSessionsMap = new Map();

export function normalizarUserKey(userKey = '') {
  const clean = String(userKey || '').trim().toLowerCase();
  if (
    !clean ||
    clean === 'default' ||
    clean === 'admin' ||
    clean === 'usr_admin' ||
    clean === 'admin_master' ||
    clean === 'jsa.admin' ||
    clean === 'jsa@jsa.com' ||
    clean === 'josafa.santos.jss@gmail.com' ||
    clean === '4' ||
    clean === '16413' ||
    clean === '16453' ||
    ADMIN_BOT_VARIANTES.has(clean)
  ) {
    return 'admin';
  }
  return clean.replace(/[^a-z0-9._-]/g, '_');
}

export function getAuthDirForUser(userKey = '') {
  const norm = normalizarUserKey(userKey);
  if (norm === 'admin') {
    return AUTH_DIR;
  }
  return path.join(AUTH_USERS_DIR, `user_${norm}`);
}

function getOrCreateUserEntry(userKey = '') {
  const norm = normalizarUserKey(userKey);
  let entry = userSessionsMap.get(norm);
  if (!entry) {
    entry = {
      userKey: norm,
      sock: null,
      qrCodeRaw: null,
      qrCodeDataUrl: null,
      qrGeradoEm: null,
      pairingCode: null,
      pairingCodeExpiraEm: null,
      isConnecting: false,
      isNovoPareamento: false,
      ultimaBoasVindasEm: 0,
      sessionStatus: {
        conectada: false,
        numero: '',
        nomeUsuario: '',
        dispositivo: 'WhatsApp Web Multi-Device (JSA)',
        bateria: 95,
        conectadoEm: null,
      },
    };
    userSessionsMap.set(norm, entry);
  }
  return entry;
}

// Garante que o diretório de dados exista
if (!fs.existsSync(path.resolve(__dirname, '../../data'))) {
  fs.mkdirSync(path.resolve(__dirname, '../../data'), { recursive: true });
}

// Helper para ler/salvar conversas
function lerConversas() {
  try {
    if (fs.existsSync(CONVERSAS_FILE)) {
      const raw = fs.readFileSync(CONVERSAS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('[whatsappService] Erro ao ler conversas:', e.message);
  }
  return {};
}

function salvarConversas(conversas) {
  try {
    fs.writeFileSync(CONVERSAS_FILE, JSON.stringify(conversas, null, 2), 'utf-8');
  } catch (e) {
    console.error('[whatsappService] Erro ao salvar conversas:', e.message);
  }
}

// Helper para ler/salvar sessões de usuários isoladas
export function lerUserSessions() {
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('[whatsappService] Erro ao ler user sessions:', e.message);
  }
  return {};
}

export function salvarUserSessions(sessions) {
  try {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2), 'utf-8');
  } catch (e) {
    console.error('[whatsappService] Erro ao salvar user sessions:', e.message);
  }
}

// Helper para ler/salvar desafios de verificação
export function lerChallenges() {
  try {
    if (fs.existsSync(CHALLENGES_FILE)) {
      const raw = fs.readFileSync(CHALLENGES_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('[whatsappService] Erro ao ler challenges:', e.message);
  }
  return {};
}

export function salvarChallenges(challenges) {
  try {
    fs.writeFileSync(CHALLENGES_FILE, JSON.stringify(challenges, null, 2), 'utf-8');
  } catch (e) {
    console.error('[whatsappService] Erro ao salvar challenges:', e.message);
  }
}

// =========================================================================
// HELPER PARA LEITURA, SINCRONIZAÇÃO E PERSISTÊNCIA DE CONTATOS DO WHATSAPP
// =========================================================================
export function lerContatos() {
  try {
    if (fs.existsSync(CONTATOS_FILE)) {
      const raw = fs.readFileSync(CONTATOS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('[whatsappService] Erro ao ler contatos:', e.message);
  }
  return {};
}

export function salvarContatos(contatos) {
  try {
    fs.writeFileSync(CONTATOS_FILE, JSON.stringify(contatos, null, 2), 'utf-8');
  } catch (e) {
    console.error('[whatsappService] Erro ao salvar contatos:', e.message);
  }
}

export function sincronizarContatosBaileys(novosContatos = [], userKey = '') {
  const norm = normalizarUserKey(userKey);
  const mapaGeral = lerContatos();
  if (!mapaGeral[norm]) {
    mapaGeral[norm] = {};
  }
  const userContatos = mapaGeral[norm];

  for (const c of novosContatos) {
    if (!c || !c.id) continue;
    const jid = c.id;
    if (jid.includes('@g.us') || jid === 'status@broadcast') continue;

    const rawNum = jid.replace('@s.whatsapp.net', '').replace('@c.us', '');
    const telNorm = padronizarTelefoneBR(rawNum);
    const nome = c.name || c.notify || c.verifiedName || userContatos[telNorm]?.nome || '';

    userContatos[telNorm || rawNum] = {
      id: jid,
      jid,
      numero: telNorm || rawNum,
      nome: nome || userContatos[telNorm]?.nome || `Contato (${telNorm || rawNum})`,
      pushName: c.notify || '',
      atualizadoEm: new Date().toISOString(),
    };
  }

  mapaGeral[norm] = userContatos;
  salvarContatos(mapaGeral);
  return Object.values(userContatos);
}

export function listarContatosUsuario(userKey = '') {
  const norm = normalizarUserKey(userKey);
  const mapaGeral = lerContatos();
  const contatosMap = mapaGeral[norm] || {};
  return Object.values(contatosMap);
}

// Controle em memória de última resposta do Bot por número para evitar flood/duplicações
const ultimasRespostasBotPorTelefone = new Map(); // tel -> timestamp

/**
 * MOTOR DO BOT DE ATENDIMENTO, SAUDAÇÃO E APRESENTAÇÃO DE PROCEDIMENTOS DO SALÃO
 */
export async function processarBotProcedimentosSalao({
  userKey,
  userSock,
  remoteJid,
  telefoneNormalizado,
  textoRecebido,
  pushNameSender,
}) {
  // Pausa/trava de segurança: só envia se o bot do salão e o auto-responder estiverem explicitamente ativos
  const botConfig = obterBotConfig();
  if (!botConfig?.botSalaoAtivo || !botConfig?.botAtivo || !botConfig?.autoResponder) {
    return;
  }

  const agora = Date.now();
  const ultimoEnvio = ultimasRespostasBotPorTelefone.get(telefoneNormalizado) || 0;
  // Se respondeu há menos de 4 segundos para o mesmo contato, evita flood
  if (agora - ultimoEnvio < 4000) return;

  const textoNorm = String(textoRecebido || '').trim().toLowerCase();
  // Ignora respostas do desafio do admin
  if (textoNorm === 'sim' || textoNorm.startsWith('sim,')) return;

  // Nome do cliente extraído do pushName do WhatsApp
  const nomeCliente = pushNameSender ? pushNameSender.split(' ')[0] : 'Cliente';

  let respostaTexto = '';

  // 1. Opções numéricas ou palavras-chave de categorias
  if (
    textoNorm === '1' ||
    textoNorm.includes('cilio') ||
    textoNorm.includes('cílio') ||
    textoNorm.includes('lash') ||
    textoNorm.includes('extensao') ||
    textoNorm.includes('extensão')
  ) {
    respostaTexto = `👁️ *Cílios & Lash Design:*\n\nConheça nossos procedimentos mais procurados:\n• Extensão de Cílios Fio a Fio Clássico (120 min) - R$ 160,00\n• Volume Brasileiro / Fio Y (120 min) - R$ 160,00\n• Volume Russo Artesanal (150 min) - R$ 220,00\n• Mega Volume VIP (180 min) - R$ 270,00\n• Lash Lifting Nutritivo + Tintura (60 min) - R$ 110,00\n• Manutenção de Cílios (até 15 ou 21 dias) a partir de R$ 90,00\n\n🗓️ *Qual procedimento você prefere agendar?*\nBasta me dizer o serviço e o dia/horário ideal para você (ex: "Quero Volume Brasileiro amanhã às 14h")! ✨`;
  } else if (
    textoNorm === '2' ||
    textoNorm.includes('cabelo') ||
    textoNorm.includes('corte') ||
    textoNorm.includes('mecha') ||
    textoNorm.includes('escova') ||
    textoNorm.includes('loiro') ||
    textoNorm.includes('morena iluminada')
  ) {
    respostaTexto = `💇‍♀️ *Cabelos & Visagismo:*\n\nNossos principais serviços capilares:\n• Corte Feminino & Escova Modelada (45 min) - R$ 85,00\n• Mechas Iluminadas / Balayage (120 min) - R$ 220,00\n• Cronograma Capilar & Hidratação Profunda (45 min) - R$ 89,90\n• Escova Modelada com Lavagem Especial (40 min) - R$ 55,00\n\n🗓️ Qual dia e horário você prefere para cuidar dos seus cabelos? 🌟`;
  } else if (
    textoNorm === '3' ||
    textoNorm.includes('barba') ||
    textoNorm.includes('barbearia') ||
    textoNorm.includes('barber')
  ) {
    respostaTexto = `💈 *Barbearia & Barber Shop:*\n\nServiços especializados masculinos:\n• Corte Degradê / Fade (35 min) - R$ 45,00\n• Barboterapia com Toalha Quente & Óleos (35 min) - R$ 40,00\n• COMBO VIP: Cabelo + Barba + Sobrancelha (60 min) - R$ 85,00\n\n✂️ Deseja reservar uma cadeira para hoje ou para este fim de semana? 🗓️`;
  } else if (
    textoNorm === '4' ||
    textoNorm.includes('unha') ||
    textoNorm.includes('nail') ||
    textoNorm.includes('manicure') ||
    textoNorm.includes('pedicure') ||
    textoNorm.includes('alongamento') ||
    textoNorm.includes('gel')
  ) {
    respostaTexto = `💅 *Nails & Esmaltação:*\n\nCuidados completos com suas unhas:\n• Manicure & Pedicure Completa (60 min) - R$ 60,00\n• Alongamento em Gel / Fibra de Vidro (120 min) - R$ 150,00\n• Spa dos Pés com Esfoliação e Hidratação (45 min) - R$ 65,00\n• Esmaltação em Gel de Longa Duração (45 min) - R$ 50,00\n\n💅 Gostaria de agendar as mãos, os pés ou o pacote completo? ✨`;
  } else if (
    textoNorm === '5' ||
    textoNorm.includes('estetica') ||
    textoNorm.includes('estética') ||
    textoNorm.includes('facial') ||
    textoNorm.includes('spa') ||
    textoNorm.includes('massagem') ||
    textoNorm.includes('pele')
  ) {
    respostaTexto = `🧖‍♀️ *Estética & Spa Bem-Estar:*\n\nProcedimentos para seu relaxamento e rejuvenescimento:\n• Limpeza de Pele Profunda com Extração (75 min) - R$ 120,00\n• Massagem Relaxante com Aromaterapia (60 min) - R$ 110,00\n• Drenagem Linfática Corporal (50 min) - R$ 90,00\n• COMBO SPA DAY: Massagem + Spa dos Pés + Facial (90 min) - R$ 219,00\n\n🌸 Um momento especial só para você! Qual horário fica melhor? 🗓️`;
  } else if (
    textoNorm === '6' ||
    textoNorm.includes('maker') ||
    textoNorm.includes('make') ||
    textoNorm.includes('maquiagem') ||
    textoNorm.includes('penteado')
  ) {
    respostaTexto = `💄 *Makers & Maquiagem Social:*\n\nProduções deslumbrantes para festas e ocasiões especiais:\n• Maquiagem Social Glamour Blindada (60 min) - R$ 150,00\n• Produção Madrinha / Formanda (90 min) - R$ 200,00\n• COMBO MAKERS: Make Glamour + Escova (90 min) - R$ 185,00\n\n✨ Para qual dia e evento você precisa da sua produção? Me avise para garantirmos sua data! 🎉`;
  } else if (
    textoNorm === '7' ||
    textoNorm.includes('combo') ||
    textoNorm.includes('promo') ||
    textoNorm.includes('oferta')
  ) {
    respostaTexto = `🎁 *Combos & Ofertas VIP com Desconto:*\n\n• COMBO VIP: Cabelo + Barba + Sobrancelha - R$ 85,00 (Economia de R$ 25)\n• COMBO GLAMOUR: Escova + Manicure + Pedicure - R$ 115,00 (Economia de R$ 30)\n• COMBO LASH VIP: 1 Aplicação + 2 Manutenções - R$ 310,00\n• COMBO SPA DAY: Massagem + Pés + Facial - R$ 219,00 (Economia de R$ 71)\n\nQual desses combos você deseja aproveitar? Me avise para reservarmos seu horário! 🌟`;
  } else if (
    textoNorm.includes('amanha') ||
    textoNorm.includes('amanhã') ||
    textoNorm.includes('hoje') ||
    textoNorm.includes('horas') ||
    textoNorm.includes('hora') ||
    textoNorm.includes('h') ||
    textoNorm.includes(':') ||
    textoNorm.includes('segunda') ||
    textoNorm.includes('terça') ||
    textoNorm.includes('quarta') ||
    textoNorm.includes('quinta') ||
    textoNorm.includes('sexta') ||
    textoNorm.includes('sabado') ||
    textoNorm.includes('sábado')
  ) {
    // Cliente indicou dia e horário
    respostaTexto = `Perfeito, ${nomeCliente}! 🗓️✨\n\nRecebi sua solicitação de agendamento: "${textoRecebido}".\n\nNossa equipe já está reservando a sua vaga no sistema. Em instantes você receberá a confirmação aqui mesmo no WhatsApp! Muito obrigado(a) pela preferência! 💖`;
  } else {
    // Saudação Padrão e Apresentação do Menu de Procedimentos
    respostaTexto = `✨ *Olá, ${nomeCliente}! Seja muito bem-vindo(a) ao nosso espaço de Beleza & Bem-Estar!* 💖\n\nSou a assistente virtual e estou aqui para facilitar o seu agendamento e atendimento.\n\n📋 *Conheça nossos procedimentos e especialidades:*\n1️⃣ 👁️ *Cílios & Lash Design* (Fio a Fio, Russo, Brasileiro, Híbrido, Manutenção)\n2️⃣ 💇‍♀️ *Cabelos & Visagismo* (Cortes, Mechas Iluminadas, Hidratação, Escova)\n3️⃣ 💈 *Barbearia & Barber Shop* (Corte Fade Degradê, Barboterapia Toalha Quente)\n4️⃣ 💅 *Nails & Spa dos Pés* (Alongamento Gel, Esmaltação, Spa dos Pés)\n5️⃣ 🧖‍♀️ *Estética Facial, Corporal & Spa* (Limpeza de Pele, Massagem Relaxante)\n6️⃣ 💄 *Makers & Maquiagem Social* (Produção para Festas, Cílios Postiços)\n7️⃣ 🎁 *Combos & Ofertas VIP* (Pacotes completos com desconto exclusivo)\n\n💬 *Como posso te ajudar hoje?*\nDigite o *número da opção* desejada (ex: 1) ou me diga qual procedimento você gostaria de realizar e sua preferência de dia e horário! 🗓️✨`;
  }

  if (respostaTexto) {
    try {
      ultimasRespostasBotPorTelefone.set(telefoneNormalizado, agora);
      const targetJid = remoteJid.includes('@') ? remoteJid : `${telefoneNormalizado}@s.whatsapp.net`;
      await userSock.sendMessage(targetJid, { text: respostaTexto });

      const agoraD = new Date();
      const horarioStr = agoraD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const dataIso = agoraD.toISOString();
      const msgBotId = `bot_proc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

      // Salva no histórico de conversas
      const convs = lerConversas();
      if (!convs[telefoneNormalizado]) convs[telefoneNormalizado] = [];
      convs[telefoneNormalizado].push({
        id: msgBotId,
        remetente: 'ia',
        texto: respostaTexto,
        horario: horarioStr,
        timestamp: dataIso,
        origem: 'bot_salao',
      });
      salvarConversas(convs);

      // Notifica interface
      ultimasNotificacoes.push({
        id: msgBotId,
        telefone: telefoneNormalizado,
        texto: respostaTexto,
        remetente: 'ia',
        tipo: 'enviada_pelo_bot_salao',
        horario: horarioStr,
        timestamp: dataIso,
      });
      if (ultimasNotificacoes.length > 100) ultimasNotificacoes.shift();

      registrarLogBot(
        'bot_salao_procedimento',
        `Bot respondeu procedimento para ${telefoneNormalizado} (${nomeCliente})`,
        telefoneNormalizado
      );
    } catch (errBot) {
      console.warn(`[whatsappService] Erro ao enviar resposta do Bot de procedimentos para ${telefoneNormalizado}:`, errBot.message);
    }
  }
}

// Helpers para o Bot de Automação
export function obterBotConfig() {
  try {
    if (fs.existsSync(BOT_CONFIG_FILE)) {
      const raw = fs.readFileSync(BOT_CONFIG_FILE, 'utf-8');
      return { ...BOT_CONFIG_PADRAO, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('[whatsappService] Erro ao ler config do bot:', e.message);
  }
  return BOT_CONFIG_PADRAO;
}

export function atualizarBotConfig(novosDados = {}) {
  try {
    const atual = obterBotConfig();
    const atualizado = { ...atual, ...novosDados };
    fs.writeFileSync(BOT_CONFIG_FILE, JSON.stringify(atualizado, null, 2), 'utf-8');
    return atualizado;
  } catch (e) {
    console.error('[whatsappService] Erro ao atualizar config do bot:', e.message);
    return BOT_CONFIG_PADRAO;
  }
}

export function registrarLogBot(tipo, descricao, telefone = '') {
  try {
    const cfg = obterBotConfig();
    const logs = Array.isArray(cfg.logs) ? cfg.logs : [];
    const novoLog = {
      id: `bot_log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      tipo, // 'auto_resposta' | 'disparo_lembrete' | 'cobranca_doc' | 'mensagem_manual'
      descricao,
      telefone,
      horario: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dataIso: new Date().toISOString(),
    };
    const novosLogs = [novoLog, ...logs].slice(0, 100); // Mantém os 100 mais recentes
    atualizarBotConfig({ logs: novosLogs });
    return novoLog;
  } catch (e) {
    console.error('[whatsappService] Erro ao registrar log do bot:', e.message);
    return null;
  }
}

/**
 * Padroniza qualquer número brasileiro (DDI 55 + DDD + 9 dígitos móveis)
 * Garante que chaves com e sem o nono dígito (ex: 556584027342 vs 5565984027342)
 * sempre coincidam perfeitamente nas conversas e no banco de dados.
 */
export function padronizarTelefoneBR(tel = '') {
  let clean = String(tel || '').replace(/\D/g, '');
  if (!clean) return '';
  if (clean.startsWith('0')) clean = clean.slice(1);

  // Número oficial do Admin/Bot: unifica todas as variantes (com/sem 9, com/sem DDI) no formato canônico
  if (ADMIN_BOT_VARIANTES.has(clean)) return ADMIN_BOT_NUMERO;

  // Se tiver 10 dígitos: DDD (2) + 8 dígitos móveis (iniciando com 6, 7, 8, 9) -> adiciona 9 e DDI 55
  if (clean.length === 10) {
    const ddd = clean.slice(0, 2);
    const num = clean.slice(2);
    if (['6', '7', '8', '9'].includes(num[0])) {
      clean = `55${ddd}9${num}`;
    } else {
      clean = `55${clean}`;
    }
  } else if (clean.length === 11) {
    // DDD (2) + 9 dígitos -> adiciona DDI 55
    clean = `55${clean}`;
  } else if (clean.length === 12 && clean.startsWith('55')) {
    // DDI 55 + DDD (2) + 8 dígitos móveis (iniciando com 6, 7, 8, 9) -> insere o 9
    const ddd = clean.slice(2, 4);
    const num = clean.slice(4);
    if (['6', '7', '8', '9'].includes(num[0])) {
      clean = `55${ddd}9${num}`;
    }
  }

  return clean;
}

export function normalizarNumero(num = '') {
  return padronizarTelefoneBR(num);
}

/**
 * Extrai texto ou descrição legível de qualquer tipo de mensagem Baileys
 * (texto, respostas citadas, mensagens temporárias, fotos, áudios, documentos)
 */
export function extrairTextoMensagemBaileys(msg) {
  if (!msg || !msg.message) return '';
  const m = msg.message;
  const inner =
    m.ephemeralMessage?.message ||
    m.viewOnceMessage?.message ||
    m.viewOnceMessageV2?.message ||
    m.documentWithCaptionMessage?.message ||
    m;

  return (
    inner.conversation ||
    inner.extendedTextMessage?.text ||
    inner.imageMessage?.caption ||
    inner.videoMessage?.caption ||
    inner.documentMessage?.caption ||
    inner.buttonsResponseMessage?.selectedDisplayText ||
    inner.templateButtonReplyMessage?.selectedDisplayText ||
    inner.listResponseMessage?.title ||
    (inner.audioMessage ? '🎤 [Áudio gravado]' : '') ||
    (inner.imageMessage ? '📷 [Imagem/Foto]' : '') ||
    (inner.documentMessage ? '📄 [Documento/Arquivo]' : '') ||
    (inner.stickerMessage ? '🎭 [Figurinha]' : '') ||
    (inner.locationMessage ? '📍 [Localização]' : '') ||
    (inner.contactMessage ? '👤 [Contato compartilhado]' : '') ||
    ''
  );
}

/**
 * Inicializa a conexão com o WhatsApp via Baileys (com suporte a multi-usuário isolado)
 */
export async function inicializarWhatsApp(forcarNovo = false, userKey = '') {
  const norm = normalizarUserKey(userKey);
  const entry = getOrCreateUserEntry(norm);

  const isWsOpen = entry.sock && (entry.sock.ws?.readyState === 1 || entry.sock.ws?.isOpen);
  if (entry.sock && entry.sessionStatus.conectada && isWsOpen && !forcarNovo) {
    return entry.sessionStatus;
  }

  if (entry.sock && !isWsOpen) {
    try {
      entry.sock.end(undefined);
    } catch (e) { }
    entry.sock = null;
    if (norm === 'admin') sock = null;
  }

  if (entry.isConnecting && !forcarNovo) {
    return entry.sessionStatus;
  }

  try {
    entry.isConnecting = true;
    if (norm === 'admin') isConnecting = true;

    const userDir = getAuthDirForUser(norm);

    if (forcarNovo) {
      try {
        if (entry.sock) {
          entry.sock.end(undefined);
          entry.sock = null;
        }
        if (norm === 'admin') sock = null;
        fs.rmSync(userDir, { recursive: true, force: true });
      } catch (e) { }
    }

    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }

    // Se as credenciais salvas estão corrompidas ou não registradas, limpa ANTES de carregar o estado
    const credsFile = path.join(userDir, 'creds.json');
    if (fs.existsSync(credsFile)) {
      try {
        const c = JSON.parse(fs.readFileSync(credsFile, 'utf8'));
        if (c && !c.registered) {
          console.log(`[WhatsApp Web - ${norm}] Limpando credenciais não registradas para novo QR Code autêntico.`);
          fs.rmSync(userDir, { recursive: true, force: true });
          fs.mkdirSync(userDir, { recursive: true });
        }
      } catch (_) { }
    }

    const { state, saveCreds } = await useMultiFileAuthState(userDir);
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307] }));

    const userSock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      browser: ['JSA Gestão Financeira', 'Chrome', '122.0.6261.94'],
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 25000,
    });

    entry.sock = userSock;
    if (norm === 'admin') sock = userSock;

    userSock.ev.on('creds.update', async () => {
      if (entry.desconectandoManualmente || entry.sock !== userSock) return;
      try {
        await saveCreds();
      } catch (_) { }
    });

    userSock.ev.on('connection.update', async (update) => {
      if (entry.desconectandoManualmente || entry.sock !== userSock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        entry.isNovoPareamento = true;
        entry.qrCodeRaw = qr;
        entry.qrGeradoEm = Date.now();
        try {
          entry.qrCodeDataUrl = await QRCode.toDataURL(qr, {
            width: 320,
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
            errorCorrectionLevel: 'M',
          });
          if (norm === 'admin') {
            qrCodeRaw = qr;
            qrCodeDataUrl = entry.qrCodeDataUrl;
            qrGeradoEm = entry.qrGeradoEm;
          }
          console.log(`[WhatsApp Web - ${norm}] ✅ Novo QR Code autêntico gerado com sucesso.`);
        } catch (err) {
          console.error(`[WhatsApp Web - ${norm}] Erro ao converter QR Code:`, err.message);
        }
      }

      if (connection === 'open') {
        const userId = userSock?.user?.id || '';
        const cleanNumber = userId.split(':')[0].split('@')[0];
        let pushName = userSock?.user?.name || (norm === 'admin' ? 'JSA Admin' : `Usuário (${norm})`);

        // Tenta buscar o nome real cadastrado do usuário no MySQL
        try {
          const [uRows] = await pool.query(
            'SELECT name, surname FROM users WHERE id = ? OR LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1',
            [norm, norm, norm]
          );
          if (uRows && uRows[0]) {
            const nomeCompleto = [uRows[0].name, uRows[0].surname].filter(Boolean).join(' ');
            if (nomeCompleto) pushName = nomeCompleto;
          }
        } catch (_) { }

        if (!pushName || pushName.startsWith('Usuário (')) {
          pushName = norm === 'admin' ? 'JSA Admin' : 'Usuário';
        }

        entry.sessionStatus = {
          conectada: true,
          numero: cleanNumber,
          nomeUsuario: pushName,
          dispositivo: 'WhatsApp Web Multi-Device (Pareado)',
          bateria: 98,
          conectadoEm: new Date().toISOString(),
        };

        entry.qrCodeRaw = null;
        entry.qrCodeDataUrl = null;
        entry.pairingCode = null;
        entry.isConnecting = false;

        if (norm === 'admin') {
          sessionStatus = entry.sessionStatus;
          qrCodeRaw = null;
          qrCodeDataUrl = null;
          pairingCode = null;
          isConnecting = false;
        }

        console.log(`[WhatsApp Web - ${norm}] ✅ Conectado com sucesso! Número: ${cleanNumber} (${pushName})`);

        // Salva a sessão do usuário no registro multi-usuário e no MySQL
        await salvarSessaoUsuario({
          userKey: norm,
          userId: norm !== 'admin' ? norm : '',
          nomeUsuario: pushName,
          numero: cleanNumber,
          conectada: true,
          dispositivo: 'WhatsApp Web Multi-Device (Pareado)',
          conectadoEm: entry.sessionStatus.conectadoEm,
        });

        // Envia mensagem de boas-vindas personalizada APENAS se foi um NOVO pareamento (scan de QR Code / código)
        // NUNCA envia em reconexões rotineiras do socket ou restaurações de sessão para não incomodar o usuário
        const foiNovoPareamento = Boolean(entry.isNovoPareamento);
        entry.isNovoPareamento = false;

        const agora = Date.now();
        const jaEnviouRecentemente = (agora - (entry.ultimaBoasVindasEm || 0)) < (24 * 60 * 60 * 1000);

        if (foiNovoPareamento && !jaEnviouRecentemente) {
          entry.ultimaBoasVindasEm = agora;
          const msgBoasVindas = gerarMensagemBoasVindasConexao(pushName);
          try {
            const selfJid = `${cleanNumber}@s.whatsapp.net`;
            await userSock.sendMessage(selfJid, { text: msgBoasVindas });
          } catch (_) { }

          // Se o usuário conectado não for o Admin, o Bot Central do Admin (65920040409) também dispara a confirmação direta
          if (norm !== 'admin' && cleanNumber) {
            try {
              const adminSock = userSockets['admin']?.sock || sock;
              if (adminSock && (adminSock.ws?.readyState === 1 || adminSock.ws?.isOpen)) {
                const targetJid = `${cleanNumber}@s.whatsapp.net`;
                await adminSock.sendMessage(targetJid, { text: msgBoasVindas });
              }
            } catch (_) { }
          }
        }
      }

      if (connection === 'close') {
        entry.isConnecting = false;
        entry.sessionStatus.conectada = false;
        if (norm === 'admin') {
          isConnecting = false;
          sessionStatus.conectada = false;
        }

        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isReplaced = statusCode === DisconnectReason.connectionReplaced || statusCode === 440;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut && !isReplaced;

        if (isReplaced) {
          console.warn(`[WhatsApp Web - ${norm}] ⚠️ Conexão substituída por outra sessão ativa (440). Conexão em espera sem reconexão em loop.`);
        } else {
          console.log(`[WhatsApp Web - ${norm}] Conexão fechada. Motivo: ${statusCode}. Reconectar: ${shouldReconnect}`);
        }

        try {
          if (entry.sock) entry.sock.end(undefined);
        } catch (_) { }
        entry.sock = null;
        if (norm === 'admin') sock = null;

        if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
          entry.sessionStatus = {
            conectada: false,
            numero: '',
            nomeUsuario: '',
            dispositivo: 'WhatsApp Web Multi-Device (JSA)',
            bateria: 0,
            conectadoEm: null,
          };
          entry.qrCodeRaw = null;
          entry.qrCodeDataUrl = null;
          entry.pairingCode = null;

          if (norm === 'admin') {
            sessionStatus = entry.sessionStatus;
            qrCodeRaw = null;
            qrCodeDataUrl = null;
            pairingCode = null;
          }

          try {
            fs.rmSync(userDir, { recursive: true, force: true });
          } catch (_) { }

          setTimeout(() => {
            inicializarWhatsApp(true, norm).catch(() => { });
          }, 1500);
        } else if (shouldReconnect) {
          setTimeout(() => {
            inicializarWhatsApp(false, norm).catch((err) => {
              console.error(`[WhatsApp Web - ${norm}] Erro ao reconectar automaticamente:`, err.message);
            });
          }, 2500);
        }
      }
    });

    // Escuta sincronização de contatos do WhatsApp (Baileys contacts)
    userSock.ev.on('contacts.upsert', (contacts) => {
      if (Array.isArray(contacts) && contacts.length > 0) {
        console.log(`[WhatsApp Web - ${norm}] 👥 Sincronizando ${contacts.length} contatos recebidos do WhatsApp...`);
        sincronizarContatosBaileys(contacts, norm);
      }
    });

    userSock.ev.on('contacts.update', (updates) => {
      if (Array.isArray(updates) && updates.length > 0) {
        sincronizarContatosBaileys(updates, norm);
      }
    });

    // Escuta mensagens recebidas e enviadas (sincronização bidirecional em tempo real)
    userSock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (!messages || messages.length === 0) return;

      for (const msg of messages) {
        const remoteJid = msg.key?.remoteJid || '';
        if (!remoteJid || remoteJid.includes('@g.us') || remoteJid === 'status@broadcast') continue;

        const rawNum = remoteJid.replace('@s.whatsapp.net', '').replace('@c.us', '');
        const telefoneNormalizado = padronizarTelefoneBR(rawNum);
        if (!telefoneNormalizado || telefoneNormalizado.length < 10) continue;

        const textoRecebido = extrairTextoMensagemBaileys(msg);
        if (!textoRecebido && !msg.message) continue;

        const isFromMe = Boolean(msg.key?.fromMe);
        const agora = new Date();
        const horarioStr = agora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dataIso = agora.toISOString();
        const msgId = msg.key?.id || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

        console.log(`[WhatsApp Web - ${norm}] 💬 Mensagem (${isFromMe ? 'Enviada pelo Celular' : 'Recebida do Candidato'}) ${telefoneNormalizado}: "${textoRecebido || '[Mídia]'}"`);

        const conversas = lerConversas();
        // Garante a existência do array na chave padronizada
        if (!conversas[telefoneNormalizado]) {
          // Procura chave similar sem 9 ou com 9 legada para unificar
          const chavesExistentes = Object.keys(conversas);
          const chaveSimilar = chavesExistentes.find(
            (k) => padronizarTelefoneBR(k) === telefoneNormalizado ||
              (k.length >= 10 && telefoneNormalizado.length >= 10 && k.slice(-8) === telefoneNormalizado.slice(-8) && k.slice(-10, -8) === telefoneNormalizado.slice(-10, -8))
          );
          if (chaveSimilar && conversas[chaveSimilar]) {
            conversas[telefoneNormalizado] = conversas[chaveSimilar];
            if (chaveSimilar !== telefoneNormalizado) delete conversas[chaveSimilar];
          } else {
            conversas[telefoneNormalizado] = [];
          }
        }

        // Evita duplicar se a mensagem já foi salva (por id ou texto recente)
        const jaExiste = conversas[telefoneNormalizado].some(
          (m) => m.id === msgId || (m.texto === textoRecebido && Math.abs(new Date(m.timestamp || m.dataIso || 0).getTime() - agora.getTime()) < 4000)
        );

        if (!jaExiste) {
          conversas[telefoneNormalizado].push({
            id: msgId,
            remetente: isFromMe ? 'usuario' : 'candidato',
            texto: textoRecebido || '[Mídia]',
            horario: horarioStr,
            timestamp: dataIso,
            origem: isFromMe ? 'whatsapp_mobile' : 'whatsapp_candidato',
          });
        }

        // Registra notificação para sincronização em tempo real na tela do operador
        const novaNotificacao = {
          id: msgId,
          telefone: telefoneNormalizado,
          texto: textoRecebido || '[Mídia]',
          remetente: isFromMe ? 'usuario' : 'candidato',
          tipo: isFromMe ? 'enviada_pelo_whats' : 'recebida_do_candidato',
          horario: horarioStr,
          timestamp: dataIso,
        };
        ultimasNotificacoes.push(novaNotificacao);
        if (ultimasNotificacoes.length > 100) ultimasNotificacoes.shift();

        // Se a mensagem foi recebida do candidato/contato (não foi enviada por mim):
        if (!isFromMe) {
          // NOTA: Mensagens de transferência para atendente NUNCA são enviadas automaticamente
          // para evitar disparos indevidos em contatos pessoais/gerais.
          // Elas devem ser enviadas exclusivamente quando o atendente selecionar o envio no sistema.

          // Verificação inteligente de resposta ao Desafio do Admin ("SIM")
          const textoNorm = String(textoRecebido || '').trim().toLowerCase();
          if (textoNorm === 'sim' || textoNorm === 'sim, estou conectado' || textoNorm.startsWith('sim')) {
            const challenges = lerChallenges();
            for (const [k, c] of Object.entries(challenges)) {
              if (c && c.status === 'pendente' && (padronizarTelefoneBR(c.numero) === telefoneNormalizado || (c.numero && c.numero.endsWith(telefoneNormalizado.slice(-8))))) {
                responderDesafio({ challengeId: c.id, userKey: k, resposta: 'sim' });
                try {
                  const targetJid = remoteJid.includes('@') ? remoteJid : `${telefoneNormalizado}@s.whatsapp.net`;
                  await userSock.sendMessage(targetJid, {
                    text: '✅ *Conexão confirmada com sucesso!*\n\nSua sessão do WhatsApp e seu acesso ao sistema continuam ativos normalmente. A JSA Soluções Tecnológicas agradece!',
                  });
                } catch (_) { }
                break;
              }
            }
          }

          // Dispara Bot de Atendimento, Saudação e Menu de Procedimentos apenas se estiver explicitamente ativado na config
          const botConfigAtual = obterBotConfig();
          if (botConfigAtual?.botSalaoAtivo && botConfigAtual?.botAtivo && botConfigAtual?.autoResponder) {
            processarBotProcedimentosSalao({
              userKey: norm,
              userSock,
              remoteJid,
              telefoneNormalizado,
              textoRecebido,
              pushNameSender: msg.pushName || '',
            }).catch((e) => console.warn('[whatsappService] Erro no bot de procedimentos:', e.message));
          }
        }

        salvarConversas(conversas);
      }
    });

    return entry.sessionStatus;
  } catch (err) {
    entry.isConnecting = false;
    if (norm === 'admin') isConnecting = false;
    console.error(`[WhatsApp Web - ${norm}] Erro fatal ao inicializar Baileys:`, err.message);
    throw err;
  }
}

/**
 * Helper para verificar credenciais salvas em disco do Baileys
 */
export function obterCredenciaisBaileysSalvas(userKey = '') {
  try {
    const userDir = getAuthDirForUser(userKey);
    const credsPath = path.resolve(userDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
      const raw = fs.readFileSync(credsPath, 'utf-8');
      const creds = JSON.parse(raw);
      if (creds && (creds.registered || creds.me?.id) && creds.me && creds.me.id) {
        const cleanNumber = creds.me.id.split(':')[0].split('@')[0];
        return {
          conectada: true,
          numero: cleanNumber,
          nomeUsuario: creds.me.name || (normalizarUserKey(userKey) === 'admin' ? 'TI - Josafá Santos 🖥️⏳' : 'Usuário WhatsApp'),
          dispositivo: 'WhatsApp Web Multi-Device (Pareado)',
          bateria: 98,
          conectadoEm: new Date().toISOString(),
        };
      }
    }
  } catch (_) { }
  return null;
}

/**
 * Retorna o status atual da sessão e o QR Code autêntico gerado (isolado por usuário)
 */
export async function obterStatus(userKey = '') {
  const norm = normalizarUserKey(userKey);
  const entry = getOrCreateUserEntry(norm);

  // 1. Checa sessões salvas persistidas
  const userSessions = lerUserSessions();
  const userSess = userSessions[norm];
  const credsSalvas = obterCredenciaisBaileysSalvas(norm);

  const isWsOpen = entry.sock && (entry.sock.ws?.readyState === 1 || entry.sock.ws?.isOpen);
  const isConectado = (entry.sessionStatus.conectada && isWsOpen) || Boolean(credsSalvas) || Boolean(userSess && userSess.conectada);

  if (isConectado) {
    const num = entry.sessionStatus.numero || credsSalvas?.numero || userSess?.numero || (norm === 'admin' ? ADMIN_BOT_NUMERO : '');
    const nome = entry.sessionStatus.nomeUsuario || credsSalvas?.nomeUsuario || userSess?.nomeUsuario || (norm === 'admin' ? 'TI - Josafá Santos 🖥️⏳' : 'Usuário WhatsApp');

    return {
      conectada: true,
      numero: num,
      nomeUsuario: nome,
      dispositivo: 'WhatsApp Web Multi-Device (Pareado)',
      bateria: entry.sessionStatus.bateria || 98,
      conectadoEm: entry.sessionStatus.conectadoEm || credsSalvas?.conectadoEm || userSess?.conectadoEm || new Date().toISOString(),
      qrCodeDataUrl: null,
      pairingCode: null,
    };
  }

  // 2. Se desconectado, inicializa a sessão do Baileys para este usuário gerar o QR Code
  if (!entry.sock || !isWsOpen) {
    inicializarWhatsApp(false, norm).catch(() => { });
  }

  // 3. Aguarda ativamente até 3 segundos para que o primeiro evento de QR Code chegue
  if (!entry.qrCodeDataUrl) {
    const maxWait = Date.now() + 3000;
    while (!entry.qrCodeDataUrl && Date.now() < maxWait) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  return {
    conectada: false,
    numero: '',
    nomeUsuario: '',
    dispositivo: 'WhatsApp Web Multi-Device (JSA)',
    bateria: 0,
    conectadoEm: null,
    qrCodeDataUrl: entry.qrCodeDataUrl || null,
    pairingCode: entry.pairingCode || null,
  };
}

/**
 * Solicita código de pareamento oficial do WhatsApp (8 caracteres para "Conectar com número de telefone")
 */
export async function solicitarCodigoPareamento(telefone, userKey = '') {
  const cleanPhone = normalizarNumero(telefone);
  if (!cleanPhone || cleanPhone.length < 10) {
    throw new Error('Número de telefone inválido. Informe o DDD e o número completo.');
  }

  const norm = normalizarUserKey(userKey);
  const entry = getOrCreateUserEntry(norm);

  if (!entry.sock || !entry.sock.authState) {
    await inicializarWhatsApp(false, norm);
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  if (entry.sessionStatus.conectada) {
    return {
      conectada: true,
      mensagem: 'WhatsApp já está conectado!',
    };
  }

  try {
    const rawCode = await entry.sock.requestPairingCode(cleanPhone);
    const formatado = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
    entry.isNovoPareamento = true;
    entry.pairingCode = formatado;
    entry.pairingCodeExpiraEm = Date.now() + 60000;
    if (norm === 'admin') pairingCode = formatado;

    return {
      success: true,
      code: formatado,
      telefone: cleanPhone,
      expiraEm: entry.pairingCodeExpiraEm,
    };
  } catch (err) {
    console.error(`[WhatsApp Web - ${norm}] Erro ao solicitar código de pareamento:`, err.message);
    throw new Error(err.message || 'Falha ao solicitar código de pareamento.');
  }
}

/**
 * Garante que o socket do WhatsApp do usuário (ou fallback Admin) esteja ativo e pronto para envio
 */
export async function garantirConexaoAtiva(maxWaitMs = 15000, userKey = '') {
  const norm = normalizarUserKey(userKey);
  const entry = getOrCreateUserEntry(norm);

  const isWsOpen = entry.sock && (entry.sock.ws?.readyState === 1 || entry.sock.ws?.isOpen);
  if (entry.sock && entry.sessionStatus.conectada && isWsOpen) {
    return entry.sock;
  }

  // Fallback para admin se o usuário atual não tiver socket aberto
  if (norm !== 'admin') {
    const adminEntry = getOrCreateUserEntry('admin');
    const isAdminWsOpen = adminEntry.sock && (adminEntry.sock.ws?.readyState === 1 || adminEntry.sock.ws?.isOpen);
    if (adminEntry.sock && adminEntry.sessionStatus.conectada && isAdminWsOpen) {
      return adminEntry.sock;
    }
  }

  console.log(`[WhatsApp Web - ${norm}] Socket não conectado ou fechado. Tentando restabelecer conexão...`);
  entry.sessionStatus.conectada = false;
  if (entry.sock) {
    try {
      entry.sock.end(undefined);
    } catch (e) { }
    entry.sock = null;
  }

  entry.isConnecting = false;
  inicializarWhatsApp(false, norm).catch((e) =>
    console.error(`[WhatsApp Web - ${norm}] Erro ao reconectar em garantirConexaoAtiva:`, e.message)
  );

  const inicio = Date.now();
  while (Date.now() - inicio < maxWaitMs) {
    const pronto = entry.sock && entry.sessionStatus.conectada && (entry.sock.ws?.readyState === 1 || entry.sock.ws?.isOpen);
    if (pronto) {
      console.log(`[WhatsApp Web - ${norm}] ✅ Conexão restabelecida e pronta para uso!`);
      return entry.sock;
    }
    await new Promise((res) => setTimeout(res, 500));
  }

  if (!entry.sock || !entry.sessionStatus.conectada) {
    throw new Error('WhatsApp não está conectado no momento. Por favor abra o Portal/QR Code ou aguarde a reconexão.');
  }

  return entry.sock;
}

const _mensagensRecentesEnviadas = new Map(); // key: tel_texto -> { timestamp, result }

function limparDeduplicacaoMensagens() {
  const agora = Date.now();
  for (const [k, v] of _mensagensRecentesEnviadas.entries()) {
    if (agora - v.timestamp > 30000) {
      _mensagensRecentesEnviadas.delete(k);
    }
  }
}

/**
 * Envia uma mensagem via WhatsApp Web conectado (do usuário ou fallback)
 * Com proteção contra mensagens duplicadas em janela temporal
 */
export async function enviarMensagem(telefoneDestino, texto, userKey = '') {
  let activeSock = await garantirConexaoAtiva(15000, userKey);

  const cleanDest = normalizarNumero(telefoneDestino);
  if (!cleanDest) {
    throw new Error('Número de destinatário inválido.');
  }

  // Deduplicação estrita: bloqueia se a mesma mensagem for enviada para o mesmo destino em menos de 8 segundos
  limparDeduplicacaoMensagens();
  const textoLimpo = String(texto || '').trim();
  const dedupKey = `${cleanDest}_${textoLimpo}`;
  const registroRecente = _mensagensRecentesEnviadas.get(dedupKey);
  if (registroRecente && (Date.now() - registroRecente.timestamp < 8000)) {
    console.log(`[whatsappService] ⚠️ Mensagem duplicada interceptada e bloqueada para ${cleanDest} (enviada há ${Date.now() - registroRecente.timestamp}ms)`);
    return registroRecente.result || { success: true, duplicated: true };
  }

  let jid = `${cleanDest}@s.whatsapp.net`;

  // Resolução inteligente de JID no WhatsApp oficial
  try {
    if (activeSock.onWhatsApp) {
      const checks = [cleanDest];
      if (cleanDest.startsWith('55') && cleanDest.length === 13) {
        checks.push(cleanDest.slice(0, 4) + cleanDest.slice(5));
      } else if (cleanDest.startsWith('55') && cleanDest.length === 12) {
        checks.push(cleanDest.slice(0, 4) + '9' + cleanDest.slice(4));
      }

      const results = await activeSock.onWhatsApp(...checks);
      const existente = Array.isArray(results) ? results.find((r) => r.exists && r.jid) : null;
      if (existente && existente.jid) {
        jid = existente.jid;
        console.log(`[whatsappService] Destinatário validado no WhatsApp: ${jid}`);
      }
    }
  } catch (errCheck) {
    console.warn('[whatsappService] Aviso ao verificar onWhatsApp:', errCheck.message);
  }

  let result;
  try {
    result = await activeSock.sendMessage(jid, { text: texto });
  } catch (errSend) {
    console.warn('[whatsappService] Falha no primeiro envio:', errSend.message, '- tentando reconectar e reenviar...');
    activeSock = await garantirConexaoAtiva(10000, userKey);
    result = await activeSock.sendMessage(jid, { text: texto });
  }

  // Registra no cache de deduplicação
  _mensagensRecentesEnviadas.set(dedupKey, {
    timestamp: Date.now(),
    result: { success: true, jid, id: result?.key?.id },
  });

  // Salva no histórico da conversa
  const conversas = lerConversas();
  if (!conversas[cleanDest]) {
    conversas[cleanDest] = [];
  }
  const msgOutId = result?.key?.id || `out_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  conversas[cleanDest].push({
    id: msgOutId,
    remetente: 'usuario',
    texto,
    horario: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    timestamp: new Date().toISOString(),
    origem: 'sistema',
  });
  salvarConversas(conversas);

  // Registra notificação para sincronização em tempo real na tela do operador
  ultimasNotificacoes.push({
    id: msgOutId,
    telefone: cleanDest,
    texto,
    remetente: 'usuario',
    tipo: 'enviada_pelo_sistema',
    horario: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    timestamp: new Date().toISOString(),
  });
  if (ultimasNotificacoes.length > 100) ultimasNotificacoes.shift();

  return {
    success: true,
    messageId: result?.key?.id,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Envia mensagem identificada com o nome do atendente
 */
export async function enviarMensagemAtendente(telefoneDestino, texto, atendenteNome = '', userKey = '') {
  let nomeLimpo = atendenteNome?.trim() || '';
  if (
    !nomeLimpo ||
    nomeLimpo === 'Recursos Humanos Central' ||
    nomeLimpo === 'Recursos Humanos' ||
    nomeLimpo === 'Atendente RH'
  ) {
    const entry = getOrCreateUserEntry(userKey);
    nomeLimpo = (entry.sessionStatus.nomeUsuario || sessionStatus.nomeUsuario || '').replace(/[⚡✨🚀●]/g, '').trim();
  }
  const prefixo = nomeLimpo ? `*${nomeLimpo}:*\n` : '';
  const textoFinal = `${prefixo}${texto}`;
  return enviarMensagem(telefoneDestino, textoFinal, userKey);
}

/**
 * Desconecta a sessão e limpa os arquivos de autenticação do usuário
 */
export async function desconectar(userKey = '') {
  const norm = normalizarUserKey(userKey);
  const entry = getOrCreateUserEntry(norm);
  entry.desconectandoManualmente = true;

  const oldSock = entry.sock;
  entry.sock = null;
  if (norm === 'admin') sock = null;

  try {
    if (oldSock) {
      try { oldSock.ev.removeAllListeners('creds.update'); } catch (_) { }
      try { oldSock.ev.removeAllListeners('connection.update'); } catch (_) { }
      try { oldSock.ev.removeAllListeners('messages.upsert'); } catch (_) { }
      try { oldSock.ev.removeAllListeners('contacts.upsert'); } catch (_) { }
      await oldSock.logout().catch(() => { });
      try { oldSock.end(undefined); } catch (_) { }
    }
  } catch (e) { }

  // Pequena pausa para liberar handles de arquivos no Windows
  await new Promise((r) => setTimeout(r, 250));

  const limparPastaAuth = (dirPath) => {
    try {
      if (fs.existsSync(dirPath)) {
        const files = fs.readdirSync(dirPath);
        for (const f of files) {
          try {
            fs.rmSync(path.join(dirPath, f), { recursive: true, force: true });
          } catch (_) { }
        }
        fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      }
    } catch (_) { }
  };

  const userDir = getAuthDirForUser(norm);
  limparPastaAuth(userDir);

  // Se for admin, limpa também eventual pasta legada isolada (ex: user_16453)
  if (norm === 'admin') {
    for (const legacyId of ['user_16453', 'user_16413']) {
      limparPastaAuth(path.join(AUTH_USERS_DIR, legacyId));
    }
  }

  entry.sessionStatus = {
    conectada: false,
    numero: '',
    nomeUsuario: '',
    dispositivo: 'WhatsApp Web Multi-Device (JSA)',
    bateria: 0,
    conectadoEm: null,
  };
  entry.qrCodeRaw = null;
  entry.qrCodeDataUrl = null;
  entry.pairingCode = null;
  entry.isConnecting = false;

  if (norm === 'admin') {
    sock = null;
    isConnecting = false;
    sessionStatus = entry.sessionStatus;
    qrCodeRaw = null;
    qrCodeDataUrl = null;
    pairingCode = null;
  }

  // Remove do registro de sessões
  const sessions = lerUserSessions();
  delete sessions[norm];
  if (norm === 'admin') {
    delete sessions['16453'];
    delete sessions['16413'];
  }
  salvarUserSessions(sessions);

  // Atualiza banco de dados
  try {
    if (norm === 'admin') {
      await pool.query("UPDATE users SET whatsapp_conectado = 0 WHERE UPPER(role) = 'ADMIN' OR LOWER(username) = 'jsa.admin' OR LOWER(email) IN ('jsa@jsa.com', 'josafa.santos.jss@gmail.com')").catch(() => { });
    } else {
      const isNumId = !isNaN(Number(norm));
      if (isNumId) {
        await pool.query('UPDATE users SET whatsapp_conectado = 0 WHERE id = ?', [Number(norm)]).catch(() => { });
      } else {
        await pool.query('UPDATE users SET whatsapp_conectado = 0 WHERE LOWER(username) = ? OR LOWER(email) = ?', [norm, norm]).catch(() => { });
      }
    }
  } catch (_) { }

  // Libera trava manual e reinicia imediatamente para gerar um novo QR Code limpo
  entry.desconectandoManualmente = false;
  inicializarWhatsApp(true, norm).catch(() => { });

  // Aguarda brevemente (até 6s) o novo QR Code já ser emitido para devolver direto na resposta
  const maxWait = Date.now() + 6000;
  while (!entry.qrCodeDataUrl && !entry.sessionStatus.conectada && Date.now() < maxWait) {
    await new Promise((r) => setTimeout(r, 200));
  }

  return {
    success: true,
    conectada: false,
    qrCodeDataUrl: entry.qrCodeDataUrl || null,
    message: 'WhatsApp desconectado com sucesso. Escaneie o novo QR Code para reconectar.',
  };
}

/**
 * Retorna as conversas ativas salvas (padronizadas e unificadas)
 */
export function obterConversas() {
  const conversas = lerConversas();
  const padronizadas = {};

  Object.entries(conversas).forEach(([chave, msgs]) => {
    const padrao = padronizarTelefoneBR(chave) || chave;
    if (!padronizadas[padrao]) {
      padronizadas[padrao] = [];
    }
    if (Array.isArray(msgs)) {
      padronizadas[padrao].push(...msgs);
    }
  });

  // Remove duplicados e ordena por timestamp
  Object.keys(padronizadas).forEach((tel) => {
    const mapUnicos = new Map();
    padronizadas[tel].forEach((m) => {
      const uKey = m.id || `${m.timestamp}_${m.texto}`;
      if (!mapUnicos.has(uKey)) {
        mapUnicos.set(uKey, m);
      }
    });
    padronizadas[tel] = Array.from(mapUnicos.values()).sort(
      (a, b) => new Date(a.timestamp || a.dataIso || 0) - new Date(b.timestamp || b.dataIso || 0)
    );
  });

  return padronizadas;
}

/**
 * Retorna as mensagens de um número específico (com busca inteligente de 8/9 dígitos)
 */
export function obterHistoricoNumero(telefone) {
  const clean = padronizarTelefoneBR(telefone);
  const conversas = obterConversas();
  return conversas[clean] || [];
}

/**
 * Envia mensagens em lote / disparador em massa com delay seguro
 * @param {Array<{ telefone: string, texto: string, atendenteNome?: string, tipo?: string }>} itens
 */
export async function enviarMensagensEmLote(itens = []) {
  if (!Array.isArray(itens) || itens.length === 0) {
    return { total: 0, sucessos: 0, falhas: 0, resultados: [] };
  }

  const resultados = [];
  let sucessos = 0;
  let falhas = 0;

  for (let i = 0; i < itens.length; i++) {
    const item = itens[i];
    try {
      let res;
      if (item.atendenteNome) {
        res = await enviarMensagemAtendente(item.telefone, item.texto, item.atendenteNome);
      } else {
        res = await enviarMensagem(item.telefone, item.texto);
      }
      sucessos++;
      resultados.push({ telefone: item.telefone, status: 'enviado', messageId: res?.messageId });
      registrarLogBot(
        item.tipo || 'disparo_em_lote',
        `Disparo enviado com sucesso para ${item.telefone}`,
        item.telefone
      );
    } catch (err) {
      falhas++;
      resultados.push({ telefone: item.telefone, status: 'falha', erro: err.message });
      registrarLogBot(
        'falha_disparo',
        `Falha no disparo para ${item.telefone}: ${err.message}`,
        item.telefone
      );
    }

    // Delay de 1.5s entre disparos para respeitar os limites do WhatsApp
    if (i < itens.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  return {
    total: itens.length,
    sucessos,
    falhas,
    resultados,
  };
}

/**
 * Retorna as novas notificações de mensagens recebidas de candidatos
 */
export function obterNovasNotificacoes(desde = 0) {
  const tsNum = Number(desde) || 0;
  if (tsNum === 0) {
    return ultimasNotificacoes.slice(-20);
  }
  return ultimasNotificacoes.filter((n) => new Date(n.timestamp).getTime() > tsNum);
}

// =========================================================================
// MÉTODOS DE GESTÃO MULTI-USUÁRIO & VERIFICAÇÃO ATIVA DO ADMIN
// =========================================================================

/**
 * Salva ou sincroniza a conexão do WhatsApp específica de um usuário
 */
export async function salvarSessaoUsuario(dados = {}) {
  const cleanKey = String(dados.userKey || dados.userId || dados.username || dados.email || 'default').trim().toLowerCase();
  const sessions = lerUserSessions();
  const agora = new Date().toISOString();

  const sessaoAtualizada = {
    userKey: cleanKey,
    userId: dados.userId || '',
    username: dados.username || '',
    email: dados.email || '',
    nomeUsuario: dados.nomeUsuario || dados.name || 'Usuário',
    numero: dados.numero || '',
    conectada: dados.conectada !== false,
    dispositivo: dados.dispositivo || 'WhatsApp Web Multi-Device (Pareado)',
    bateria: dados.bateria || 95,
    conectadoEm: dados.conectadoEm || sessions[cleanKey]?.conectadoEm || agora,
    ultimoAcesso: agora,
  };

  sessions[cleanKey] = sessaoAtualizada;
  salvarUserSessions(sessions);

  // Também tenta salvar no MySQL
  try {
    const isConectada = sessaoAtualizada.conectada ? 1 : 0;
    if (sessaoAtualizada.userId) {
      await pool.query(
        'UPDATE users SET whatsapp_numero = ?, whatsapp_conectado = ?, whatsapp_conectado_em = ? WHERE id = ?',
        [sessaoAtualizada.numero, isConectada, sessaoAtualizada.conectadoEm, sessaoAtualizada.userId]
      ).catch(() => { });
    }
  } catch (_) { }

  return sessaoAtualizada;
}

/**
 * Retorna todas as conexões ativas de WhatsApp para a nova tela do Administrador
 */
export async function obterTodasConexoesAdmin() {
  const sessions = lerUserSessions();
  let dbUsers = [];
  try {
    const [rows] = await pool.query(
      'SELECT id, name, surname, email, username, role, last_seen_at, is_online, avatar, whatsapp_numero, whatsapp_conectado, whatsapp_conectado_em FROM users ORDER BY name ASC'
    );
    dbUsers = rows || [];
  } catch (err) {
    console.warn('[whatsappService] Aviso ao consultar users no banco:', err.message);
  }

  const formatarTempoAtividade = (conectadoEm) => {
    if (!conectadoEm) return 'Recente';
    try {
      const ms = Date.now() - new Date(conectadoEm).getTime();
      if (ms < 0) return 'Agora';
      const segundos = Math.floor(ms / 1000);
      if (segundos < 60) return `${segundos} seg`;
      const minutos = Math.floor(segundos / 60);
      if (minutos < 60) return `${minutos} min`;
      const horas = Math.floor(minutos / 60);
      const minRest = minutos % 60;
      if (horas < 24) return `${horas}h ${minRest}m`;
      const dias = Math.floor(horas / 24);
      const horasRest = horas % 24;
      return `${dias}d ${horasRest}h`;
    } catch {
      return 'Ativo';
    }
  };

  const listaFinal = [];
  const mapProcessados = new Set();

  // 1. Processa usuários de whatsapp_user_sessions
  for (const [key, sess] of Object.entries(sessions)) {
    if (!sess) continue;
    mapProcessados.add(key);

    const dbUser = dbUsers.find(
      (u) =>
        String(u.id) === String(sess.userId) ||
        (u.email && sess.email && u.email.toLowerCase() === sess.email.toLowerCase()) ||
        (u.username && sess.username && u.username.toLowerCase() === sess.username.toLowerCase())
    );

    const nome = sess.nomeUsuario || (dbUser ? `${dbUser.name || ''} ${dbUser.surname || ''}`.trim() : key);
    const email = sess.email || dbUser?.email || '';
    const username = sess.username || dbUser?.username || '';
    const userId = sess.userId || dbUser?.id || key;
    const isOnline = dbUser ? Boolean(dbUser.is_online) : true;

    listaFinal.push({
      userKey: key,
      userId,
      username,
      email,
      nomeUsuario: nome,
      numero: sess.numero || '',
      conectada: Boolean(sess.conectada),
      dispositivo: sess.dispositivo || 'WhatsApp Web (JSA)',
      bateria: sess.bateria || 95,
      conectadoEm: sess.conectadoEm || new Date().toISOString(),
      tempoAtividade: formatarTempoAtividade(sess.conectadoEm),
      ultimoAcesso: sess.ultimoAcesso || dbUser?.last_seen_at || new Date().toISOString(),
      isOnline,
      role: dbUser?.role || 'user',
      avatar: dbUser?.avatar || null,
    });
  }

  // 2. Processa todos os demais usuários do DB
  for (const u of dbUsers) {
    const key = String(u.id || u.username || u.email).toLowerCase();
    if (mapProcessados.has(key)) continue;
    mapProcessados.add(key);

    const nome = `${u.name || ''} ${u.surname || ''}`.trim() || u.username || 'Usuário';
    const isWppConectado = u.whatsapp_conectado === 1;
    listaFinal.push({
      userKey: key,
      userId: u.id,
      username: u.username || '',
      email: u.email || '',
      nomeUsuario: nome,
      numero: u.whatsapp_numero || '',
      conectada: isWppConectado,
      dispositivo: isWppConectado ? 'WhatsApp Web Multi-Device (JSA)' : 'Nenhum WhatsApp pareado',
      bateria: 95,
      conectadoEm: u.whatsapp_conectado_em || null,
      tempoAtividade: isWppConectado ? formatarTempoAtividade(u.whatsapp_conectado_em) : 'Desconectado',
      ultimoAcesso: u.last_seen_at || new Date().toISOString(),
      isOnline: Boolean(u.is_online),
      role: u.role || 'user',
      avatar: u.avatar || null,
    });
  }

  // 3. Fallback: Se a sessão padrão do Baileys está conectada ou há credenciais salvas em disco
  const credsSalvas = obterCredenciaisBaileysSalvas();
  const isWppAdminConectado = sessionStatus.conectada || Boolean(credsSalvas);
  const numAdmin = sessionStatus.numero || credsSalvas?.numero || ADMIN_BOT_NUMERO;
  const nomeAdmin = sessionStatus.nomeUsuario || credsSalvas?.nomeUsuario || 'JSA Admin';

  let adminExistente = listaFinal.find(
    (u) =>
      u.role === 'admin' ||
      u.userKey === 'default' ||
      u.userKey === 'usr_admin' ||
      u.email === 'josafa.santos.jss@gmail.com' ||
      u.email === 'jsa@jsa.com' ||
      u.username === 'jsa.admin' ||
      u.nomeUsuario?.includes('Admin')
  );

  if (adminExistente) {
    if (isWppAdminConectado) {
      adminExistente.conectada = true;
      adminExistente.numero = numAdmin;
      adminExistente.dispositivo = 'WhatsApp Web Multi-Device (Pareado)';
      adminExistente.tempoAtividade = formatarTempoAtividade(sessionStatus.conectadoEm || new Date(Date.now() - 3600000).toISOString());
      adminExistente.conectadoEm = sessionStatus.conectadoEm || new Date(Date.now() - 3600000).toISOString();
      adminExistente.isOnline = true;
    }
  } else {
    listaFinal.unshift({
      userKey: 'usr_admin',
      userId: 'usr_admin',
      username: 'jsa.admin',
      email: 'josafa.santos.jss@gmail.com',
      nomeUsuario: nomeAdmin,
      numero: isWppAdminConectado ? numAdmin : '',
      conectada: isWppAdminConectado,
      dispositivo: isWppAdminConectado ? 'WhatsApp Web Multi-Device (Pareado)' : 'Nenhum WhatsApp pareado',
      bateria: 98,
      conectadoEm: isWppAdminConectado ? (sessionStatus.conectadoEm || new Date(Date.now() - 3600000).toISOString()) : null,
      tempoAtividade: isWppAdminConectado ? formatarTempoAtividade(sessionStatus.conectadoEm) : 'Desconectado',
      ultimoAcesso: new Date().toISOString(),
      isOnline: true,
      role: 'admin',
      avatar: null,
    });
  }

  return listaFinal;
}

/**
 * Inicia o desafio de verificação de conexão pelo Admin
 */
export async function iniciarVerificacaoConexao(dados = {}) {
  const cleanKey = String(dados.userKey || dados.userId || dados.username || dados.email || '').trim().toLowerCase();
  if (!cleanKey) {
    throw new Error('Identificação do usuário é obrigatória para iniciar a verificação.');
  }

  const challenges = lerChallenges();
  const challengeId = `ch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  const challenge = {
    id: challengeId,
    userKey: cleanKey,
    userId: dados.userId || '',
    username: dados.username || '',
    email: dados.email || '',
    nomeUsuario: dados.nomeUsuario || 'Usuário',
    numero: dados.numero || '',
    criadoEm: Date.now(),
    tempoLimiteSegundos: 30,
    status: 'pendente', // 'pendente' | 'confirmado' | 'wpp_desconectado' | 'sistema_desconectado' | 'cancelado'
    etapa: 1, // 1 = aguardando resposta (30s), 2 = wpp desconectado aguardando logout (30s)
    mensagem: 'Você ainda está conectado ao sistema?',
    respondidoEm: null,
    resposta: null,
  };

  challenges[cleanKey] = challenge;
  salvarChallenges(challenges);

  console.log(`[whatsappService] 🔔 Desafio de verificação iniciado para ${dados.nomeUsuario || cleanKey} (${challengeId})`);

  // Tenta enviar mensagem de verificação via WhatsApp para o número do usuário
  if (dados.numero) {
    try {
      const textoMensagem = `⚠️ *Verificação de Conexão do Sistema JSA*\n\nOlá, *${dados.nomeUsuario || 'Usuário'}*!\n\nA administração solicitou a verificação da sua atividade no sistema.\n\n❓ *Você ainda está conectado?*\n\nPor favor, responda com *SIM* em até 30 segundos para manter seu WhatsApp e sua sessão ativos.`;
      enviarMensagem(dados.numero, textoMensagem).catch((e) => {
        console.warn('[whatsappService] Aviso ao enviar mensagem de verificação via WhatsApp:', e.message);
      });
    } catch (_) { }
  }

  return challenge;
}

/**
 * Retorna o desafio ativo pendente para um usuário específico
 */
export function obterDesafioAtivoUsuario(userKey = '') {
  const cleanKey = String(userKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  const challenges = lerChallenges();
  let ch = challenges[cleanKey];

  if (!ch) {
    // Procura por match parcial de username, userId ou email
    for (const [k, c] of Object.entries(challenges)) {
      if (
        c &&
        (c.userKey === cleanKey ||
          c.userId === cleanKey ||
          (c.username && c.username.toLowerCase() === cleanKey) ||
          (c.email && c.email.toLowerCase() === cleanKey))
      ) {
        ch = c;
        break;
      }
    }
  }

  if (!ch) return null;

  // Se já foi confirmado há mais de 1 minuto, remove
  if (ch.status === 'confirmado' && ch.respondidoEm && Date.now() - ch.respondidoEm > 60000) {
    delete challenges[cleanKey];
    salvarChallenges(challenges);
    return null;
  }

  return ch;
}

/**
 * Responde ao desafio de verificação de conexão
 */
export function responderDesafio({ challengeId, userKey, resposta = '' }) {
  const cleanKey = String(userKey || '').trim().toLowerCase();
  const challenges = lerChallenges();

  let targetKey = cleanKey;
  let targetCh = null;

  if (targetKey && challenges[targetKey]) {
    targetCh = challenges[targetKey];
  } else if (challengeId) {
    for (const [k, c] of Object.entries(challenges)) {
      if (c && c.id === challengeId) {
        targetKey = k;
        targetCh = c;
        break;
      }
    }
  }

  if (!targetCh) {
    return { ok: false, error: 'Desafio não encontrado ou expirado.' };
  }

  const respostaLimpa = String(resposta || '').trim().toLowerCase();
  const isSim = respostaLimpa === 'sim' || respostaLimpa.startsWith('sim') || respostaLimpa === 'sim, estou conectado';

  if (isSim) {
    targetCh.status = 'confirmado';
    targetCh.resposta = 'sim';
    targetCh.respondidoEm = Date.now();
    challenges[targetKey] = targetCh;
    salvarChallenges(challenges);
    console.log(`[whatsappService] ✅ Desafio ${targetCh.id} respondido com SIM por ${targetCh.nomeUsuario}! Conexão mantida.`);
    return { ok: true, status: 'confirmado', mensagem: 'Conexão confirmada com sucesso!' };
  } else {
    targetCh.status = 'recusado';
    targetCh.resposta = resposta;
    targetCh.respondidoEm = Date.now();
    challenges[targetKey] = targetCh;
    salvarChallenges(challenges);
    return { ok: true, status: 'recusado' };
  }
}

/**
 * Desconecta o WhatsApp de um usuário (acionado pelo Admin ou por timeout de 30s)
 */
export async function desconectarWhatsAppUsuarioAdmin(dados = {}) {
  const cleanKey = String(dados.userKey || dados.userId || dados.username || dados.email || '').trim().toLowerCase();
  if (!cleanKey) return { ok: false, error: 'Usuário não especificado.' };

  const sessions = lerUserSessions();
  if (sessions[cleanKey]) {
    sessions[cleanKey].conectada = false;
    sessions[cleanKey].desconectadoEm = new Date().toISOString();
    salvarUserSessions(sessions);
  }

  const challenges = lerChallenges();
  if (challenges[cleanKey]) {
    challenges[cleanKey].status = 'wpp_desconectado';
    challenges[cleanKey].etapa = 2; // Passa para contagem dos 30s de logout do sistema
    challenges[cleanKey].wppDesconectadoEm = Date.now();
    salvarChallenges(challenges);
  }

  // Atualiza banco
  try {
    if (dados.userId) {
      await pool.query('UPDATE users SET whatsapp_conectado = 0 WHERE id = ?', [dados.userId]).catch(() => { });
    }
    if (dados.email) {
      await pool.query('UPDATE users SET whatsapp_conectado = 0 WHERE LOWER(email) = LOWER(?)', [dados.email]).catch(() => { });
    }
  } catch (_) { }

  console.log(`[whatsappService] 🔌 WhatsApp do usuário ${cleanKey} desconectado pelo Admin.`);
  return { ok: true, message: 'WhatsApp desconectado com sucesso.' };
}

/**
 * Desconecta o usuário do sistema (acionado pelo Admin ou 30s após o WhatsApp ser desconectado)
 */
export async function desconectarSistemaUsuarioAdmin(dados = {}) {
  const cleanKey = String(dados.userKey || dados.userId || dados.username || dados.email || '').trim().toLowerCase();
  if (!cleanKey) return { ok: false, error: 'Usuário não especificado.' };

  const challenges = lerChallenges();
  if (challenges[cleanKey]) {
    challenges[cleanKey].status = 'sistema_desconectado';
    challenges[cleanKey].etapa = 3;
    challenges[cleanKey].sistemaDesconectadoEm = Date.now();
    salvarChallenges(challenges);
  }

  // Força desconexão no banco de dados via force_disconnect = 1
  try {
    const queries = [];
    if (dados.userId) {
      queries.push(pool.query('UPDATE users SET force_disconnect = 1, is_online = 0 WHERE id = ?', [dados.userId]));
    }
    if (dados.email) {
      queries.push(pool.query('UPDATE users SET force_disconnect = 1, is_online = 0 WHERE LOWER(email) = LOWER(?)', [dados.email]));
    }
    if (dados.username) {
      queries.push(pool.query('UPDATE users SET force_disconnect = 1, is_online = 0 WHERE LOWER(username) = LOWER(?)', [dados.username]));
    }
    await Promise.all(queries);
  } catch (err) {
    console.warn('[whatsappService] Aviso ao forçar desconexão do sistema:', err.message);
  }

  console.log(`[whatsappService] 🚪 Usuário ${cleanKey} desconectado do sistema pelo Admin.`);

  // Dispara mensagem de encerramento de sessão via WhatsApp pelo bot Admin
  enviarMensagemLogoutWhatsApp(
    { id: dados.userId, email: dados.email, username: dados.username, userKey: cleanKey },
    { motivo: 'Desconexão manual pelo Admin', expirada: false }
  ).catch(() => { });

  return { ok: true, message: 'Usuário desconectado do sistema com sucesso.' };
}

/* ===================================================== */
/* NOTIFICAÇÕES AUTOMÁTICAS DE LOGIN E LOGOUT DE USUÁRIOS */
/* DISPARADAS PELO BOT WHATSAPP DO ADMIN (65920040409)  */
/* ===================================================== */

const notificacoesSessaoDebounce = new Map();

export function gerarMensagemLoginSucesso(nomeUsuario = '') {
  let nomeLimpo = String(nomeUsuario || '').trim();
  if (
    !nomeLimpo ||
    nomeLimpo.toLowerCase() === 'usuário' ||
    nomeLimpo.toLowerCase() === 'usuario' ||
    nomeLimpo.startsWith('Usuário (')
  ) {
    nomeLimpo = '';
  }

  const saudacao = nomeLimpo
    ? `Olá, ${nomeLimpo}! Seja bem-vindo(a) ao ambiente da JSA Soluções Tecnológicas.`
    : 'Olá! Seja bem-vindo(a) ao ambiente da JSA Soluções Tecnológicas.';

  return (
    `${saudacao}\n` +
    'Acesso confirmado. Sua sessão permanecerá ativa pelas próximas 12 horas. Desejamos um excelente e produtivo trabalho!'
  );
}

export const MENSAGEM_LOGIN_SUCESSO = gerarMensagemLoginSucesso();

export const MENSAGEM_LOGOUT_EXPIRADO_12H =
  'Sessão expirada (limite de 12h atingido).\n' +
  'Conecte-se novamente para continuar utilizando a plataforma da JSA Soluções Tecnológicas.';

export const MENSAGEM_LOGOUT_MANUAL =
  'Sua sessão foi encerrada.\n' +
  'Obrigado por utilizar a plataforma da JSA Soluções Tecnológicas.';

/**
 * Envia mensagem automática pelo bot WhatsApp oficial do Admin (65920040409)
 * ao usuário que realizou login no sistema ou acabou de cadastrar o WhatsApp.
 */
export async function enviarMensagemLoginWhatsApp(usuario = {}, { force = false } = {}) {
  try {
    let rawTel = usuario.whatsapp || usuario.telefone;

    if (!rawTel && usuario.id) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE id = ? LIMIT 1', [usuario.id]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    if (!rawTel && usuario.email) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(usuario.email).trim()]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    if (!rawTel && usuario.username) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [String(usuario.username).trim()]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    const cleanDest = normalizarNumero(rawTel);
    if (!cleanDest || cleanDest.length < 10) {
      console.log(`[whatsappService] ℹ️ Usuário ${usuario.name || usuario.username || usuario.email || usuario.id} sem WhatsApp cadastrado para envio de boas-vindas.`);
      return { ok: false, error: 'Usuário sem número de WhatsApp.' };
    }

    // Debounce estrito de 60 segundos por número de destino para garantir envio ÚNICO (elimina duplicações de cliques duplos, React re-renders e chamadas simultâneas)
    const debounceKey = `login_${cleanDest}`;
    const now = Date.now();
    const lastSent = notificacoesSessaoDebounce.get(debounceKey) || 0;
    if (now - lastSent < 60 * 1000) {
      console.log(`[whatsappService] ⏳ Mensagem de acesso para ${cleanDest} ignorada pelo debounce (${Math.round((now - lastSent) / 1000)}s atrás). Envio único garantido.`);
      return { ok: true, debounced: true };
    }
    notificacoesSessaoDebounce.set(debounceKey, now);

    // Identifica o nome real do usuário para personalização
    let nomeDoUsuario = [usuario.name, usuario.surname].filter(Boolean).join(' ').trim();
    if (!nomeDoUsuario && usuario.id) {
      try {
        const [uRows] = await pool.query('SELECT name, surname, username FROM users WHERE id = ? LIMIT 1', [usuario.id]);
        if (uRows && uRows[0]) {
          nomeDoUsuario = [uRows[0].name, uRows[0].surname].filter(Boolean).join(' ').trim() || uRows[0].username;
        }
      } catch (_) { }
    }
    if (!nomeDoUsuario) {
      nomeDoUsuario = usuario.username || '';
    }

    const mensagemParaEnviar = gerarMensagemLoginSucesso(nomeDoUsuario);

    console.log(`[whatsappService] 📲 Disparando mensagem de boas-vindas para ${cleanDest} (${nomeDoUsuario || 'Usuário'}) pelo bot Admin (${ADMIN_BOT_NUMERO_LOCAL})...`);
    const res = await enviarMensagem(cleanDest, mensagemParaEnviar, 'admin');
    console.log(`[whatsappService] ✅ Mensagem de boas-vindas enviada para ${cleanDest}!`);
    return { ok: true, res };
  } catch (err) {
    console.warn('[whatsappService] ⚠️ Não foi possível enviar mensagem de login via WhatsApp:', err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Envia mensagem automática pelo bot WhatsApp oficial do Admin (65920040409)
 * ao usuário que se desconectou do sistema (por limite de 12h ou saída manual).
 */
export async function enviarMensagemLogoutWhatsApp(usuario = {}, { motivo = '', expirada = false } = {}) {
  try {
    let rawTel = usuario.whatsapp || usuario.telefone;

    if (!rawTel && usuario.id) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE id = ? LIMIT 1', [usuario.id]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    if (!rawTel && usuario.email) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(usuario.email).trim()]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    if (!rawTel && usuario.username) {
      try {
        const [rows] = await pool.query('SELECT whatsapp, telefone FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [String(usuario.username).trim()]);
        if (rows.length > 0) {
          rawTel = rows[0].whatsapp || rows[0].telefone;
        }
      } catch (_) { }
    }

    const cleanDest = normalizarNumero(rawTel);
    if (!cleanDest || cleanDest.length < 10) {
      console.log(`[whatsappService] ℹ️ Usuário ${usuario.name || usuario.username || usuario.email || usuario.id} sem WhatsApp cadastrado para envio de logout.`);
      return { ok: false, error: 'Usuário sem número de WhatsApp.' };
    }

    // Ignora logout silencioso/limpeza de sessão antiga
    if (/antiga|silent|silenciosa|limpeza|invalida/i.test(motivo)) {
      console.log(`[whatsappService] ℹ️ Logout silencioso/antigo ignorado para ${cleanDest} (${motivo}).`);
      return { ok: true, ignored: true };
    }

    const is12hExpired =
      expirada === true ||
      String(motivo).toLowerCase().includes('12h') ||
      String(motivo).toLowerCase().includes('expirad');

    // Se o motivo for expiração de 12h, valida se o usuário não logou há poucos minutos
    // (evita disparo indevido por token antigo de dias anteriores ao carregar a página)
    if (is12hExpired) {
      try {
        let lastLogin = null;
        if (usuario.id) {
          const [u] = await pool.query('SELECT last_login_at FROM users WHERE id = ? LIMIT 1', [usuario.id]);
          if (u && u[0]) lastLogin = u[0].last_login_at;
        } else if (usuario.email) {
          const [u] = await pool.query('SELECT last_login_at FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(usuario.email).trim()]);
          if (u && u[0]) lastLogin = u[0].last_login_at;
        }
        if (lastLogin) {
          const loginTime = new Date(lastLogin).getTime();
          const diferenca = Date.now() - loginTime;
          // Se logou há menos de 5 minutos, é impossível ter atingido 12h de sessão real
          if (diferenca < 5 * 60 * 1000) {
            console.log(`[whatsappService] ⚠️ Expiração de 12h ignorada para ${cleanDest} pois o usuário acabou de logar (${Math.round(diferenca / 1000)}s atrás).`);
            return { ok: true, ignored: true };
          }
        }
      } catch (_) { }
    }

    const texto = is12hExpired ? MENSAGEM_LOGOUT_EXPIRADO_12H : MENSAGEM_LOGOUT_MANUAL;
    const tipo = is12hExpired ? '12h_expired' : 'manual_logout';

    // Debounce de 10 segundos para logout
    const debounceKey = `logout_${cleanDest}`;
    const now = Date.now();
    const lastSent = notificacoesSessaoDebounce.get(debounceKey) || 0;
    if (now - lastSent < 10000) {
      return { ok: true, debounced: true };
    }
    notificacoesSessaoDebounce.set(debounceKey, now);

    console.log(`[whatsappService] 📲 Disparando mensagem de logout (${tipo}) para ${cleanDest} pelo bot Admin (${ADMIN_BOT_NUMERO_LOCAL})...`);
    const res = await enviarMensagem(cleanDest, texto, 'admin');
    console.log(`[whatsappService] ✅ Mensagem de logout enviada para ${cleanDest}!`);
    return { ok: true, res };
  } catch (err) {
    console.warn('[whatsappService] ⚠️ Não foi possível enviar mensagem de logout via WhatsApp:', err.message);
    return { ok: false, error: err.message };
  }
}
