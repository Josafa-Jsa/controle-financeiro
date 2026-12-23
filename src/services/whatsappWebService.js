// src/services/whatsappWebService.js
import QRCode from 'qrcode';
import { toast } from 'react-toastify';
import { getUser, isAdmin } from '../auth/auth';

const STORAGE_SESSION_KEY_LEGACY = 'jsa_whatsapp_session';
const STORAGE_ALL_SESSIONS_KEY = 'jsa_whatsapp_all_sessions';
const STORAGE_DESAFIO_KEY = 'jsa_desafio_conexao_whatsapp';
const STORAGE_CONVERSAS_KEY = 'jsa_whatsapp_conversas';
const STORAGE_ATENDENTES_KEY = 'jsa_whatsapp_atendentes';

/**
 * Retorna o identificador único do usuário ativo (id, username ou email)
 */
export function getUsuarioIdentificador(u = null) {
  const user = u || getUser();
  if (!user) return 'default';
  const id = user.id ? String(user.id).trim().toLowerCase() : null;
  const username = user.username ? String(user.username).trim().toLowerCase() : null;
  const email = user.email ? String(user.email).trim().toLowerCase() : null;
  return id || username || email || 'default';
}

/**
 * Retorna a chave isolada no localStorage para o WhatsApp do usuário especificado
 */
export function getStorageSessionKey(u = null) {
  const key = getUsuarioIdentificador(u);
  return `jsa_whatsapp_session_user_${key}`;
}

// Mensagem oficial exigida quando o candidato responder ao bot
export const MENSAGEM_TRANSFERENCIA_PADRAO =
  'Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!';

// Mensagem oficial enviada pelo Bot quando o WhatsApp do usuário é conectado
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

// =========================================================================
// 1. GERENCIAMENTO DA SESSÃO DO WHATSAPP DO USUÁRIO (CONEXÃO VIA QR CODE)
// =========================================================================

/**
 * Helper resiliente para chamadas à API do WhatsApp.
 * Injeta headers com a identificação do usuário logado (x-user-id, x-user-email, etc)
 * para garantir total isolamento de conexões multi-usuário.
 */
export async function fetchWhatsAppApi(endpoint, options = {}) {
  const cleanPath = endpoint.startsWith('/api')
    ? endpoint
    : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  // Injeta cabeçalhos do usuário atual para isolamento (ADMIN sempre resolve para a sessão oficial 'admin')
  const curUser = getUser();
  const userHeaders = {};
  if (curUser) {
    const ehAdminAtual = isAdmin(curUser);
    if (ehAdminAtual) {
      userHeaders['x-user-id'] = 'admin';
    } else if (curUser.id) {
      userHeaders['x-user-id'] = String(curUser.id);
    }
    if (curUser.username) userHeaders['x-user-username'] = String(curUser.username);
    if (curUser.email) userHeaders['x-user-email'] = String(curUser.email);
    if (curUser.role) userHeaders['x-user-role'] = String(curUser.role);
    if (curUser.name || curUser.nome) {
      userHeaders['x-user-name'] = encodeURIComponent(String(curUser.name || curUser.nome));
    }
  }

  const mergedOptions = {
    ...options,
    headers: {
      ...userHeaders,
      ...(options.headers || {}),
    },
  };

  // Se o navegador já está acessando diretamente a porta 4000
  if (typeof window !== 'undefined' && window.location.port === '4000') {
    const res = await fetch(cleanPath, mergedOptions);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Erro HTTP ${res.status}`);
    }
    return await res.json();
  }

  // Tenta primeira chamada via rota relativa
  try {
    const res = await fetch(cleanPath, mergedOptions);
    if (res.ok) {
      return await res.json();
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Erro HTTP ${res.status}`);
  } catch (err) {
    const isNetworkError =
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('NetworkError') ||
      err.message?.includes('Load failed') ||
      err.name === 'TypeError';

    if (!isNetworkError || typeof window === 'undefined') {
      throw err;
    }

    // Fallback 1: Conectar diretamente na porta 4000 no mesmo hostname da janela
    const host = window.location.hostname || 'localhost';
    const fallbackUrl = `http://${host}:4000${cleanPath}`;

    try {
      console.warn(`[whatsappWebService] Rede relativa indisponível, usando fallback direto: ${fallbackUrl}`);
      const resFallback = await fetch(fallbackUrl, mergedOptions);
      if (resFallback.ok) {
        return await resFallback.json();
      }
      const errData = await resFallback.json().catch(() => ({}));
      throw new Error(errData.error || `Erro HTTP ${resFallback.status}`);
    } catch (errFallback) {
      // Fallback 2: Se host não for localhost/127.0.0.1, tenta localhost:4000
      if (host !== 'localhost' && host !== '127.0.0.1') {
        try {
          const resLocal = await fetch(`http://localhost:4000${cleanPath}`, mergedOptions);
          if (resLocal.ok) {
            return await resLocal.json();
          }
          const errData = await resLocal.json().catch(() => ({}));
          throw new Error(errData.error || `Erro HTTP ${resLocal.status}`);
        } catch (_) {}
      }
      throw new Error(`Falha de comunicação com o WhatsApp Server (porta 4000): ${errFallback.message || 'Servidor offline'}`);
    }
  }
}

/**
 * Obtém os dados da sessão conectada do usuário logado atual (com isolamento estrito)
 */
export function obterSessaoWhatsApp(targetUser = null) {
  try {
    const u = targetUser || getUser();
    if (!u) return { conectada: false };

    const key = getStorageSessionKey(u);
    const raw = localStorage.getItem(key);
    if (!raw) {
      // Se não tem chave isolada desse usuário, ele NÃO está conectado
      return { conectada: false };
    }
    const sessao = JSON.parse(raw);
    return sessao && sessao.conectada ? sessao : { conectada: false };
  } catch (err) {
    console.error('[whatsappWebService] Erro ao ler sessão do usuário:', err);
    return { conectada: false };
  }
}

/**
 * Sincroniza o status do WhatsApp Web em tempo real com o backend Baileys (específico deste usuário)
 */
export async function sincronizarStatusBackend() {
  try {
    const curUser = getUser();
    if (!curUser) return null;

    const data = await fetchWhatsAppApi('/api/whatsapp/status').catch(() => null);
    if (!data) return null;

    const sessaoLocal = obterSessaoWhatsApp(curUser);
    if (data.conectada) {
      // Sessão conectada (via QR Code, pareamento ou Baileys autenticado)
      const payload = {
        conectada: true,
        userKey: getUsuarioIdentificador(curUser),
        userId: curUser.id || '',
        username: curUser.username || '',
        email: curUser.email || '',
        numero: data.numero,
        nomeUsuario: data.nomeUsuario || curUser.name || curUser.nome || 'Usuário WhatsApp',
        conectadoEm: sessaoLocal.conectadoEm || data.conectadoEm || new Date().toISOString(),
        dispositivo: data.dispositivo || 'WhatsApp Web Multi-Device (Pareado)',
        bateria: data.bateria || 95,
        status: 'ativo',
      };
      
      const key = getStorageSessionKey(curUser);
      localStorage.setItem(key, JSON.stringify(payload));
      localStorage.setItem(STORAGE_SESSION_KEY_LEGACY, JSON.stringify(payload));
      
      // Registra no mapa central de conexões de todos os usuários
      try {
        const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY) || '{}';
        const all = JSON.parse(rawAll);
        all[payload.userKey] = payload;
        if (isAdmin(curUser)) {
          all['usr_admin'] = payload;
          all['admin'] = payload;
          all['default'] = payload;
        }
        if (curUser.email) all[curUser.email.toLowerCase()] = payload;
        if (curUser.username) all[curUser.username.toLowerCase()] = payload;
        localStorage.setItem(STORAGE_ALL_SESSIONS_KEY, JSON.stringify(all));
      } catch (_) {}

      if (!sessaoLocal.conectada) {
        const nomeDest = payload.nomeUsuario || curUser?.name || curUser?.nome || 'Usuário';
        const msgPersonalizada = gerarMensagemBoasVindasConexao(nomeDest);

        window.dispatchEvent(new CustomEvent('jsa:whatsapp_status_alterado', { detail: payload }));
        window.dispatchEvent(
          new CustomEvent('jsa:whatsapp_sessao_conectada', {
            detail: {
              sessao: payload,
              mensagem: msgPersonalizada,
            },
          })
        );
        toast.success('🎉 WhatsApp conectado com sucesso via WhatsApp Web Multi-Device!');
      }
    } else if (!data.conectada && sessaoLocal.conectada && data.dispositivo) {
      // Desconectado no backend
      const key = getStorageSessionKey(curUser);
      localStorage.removeItem(key);
      try {
        const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY) || '{}';
        const all = JSON.parse(rawAll);
        delete all[getUsuarioIdentificador(curUser)];
        localStorage.setItem(STORAGE_ALL_SESSIONS_KEY, JSON.stringify(all));
      } catch (_) {}

      window.dispatchEvent(new CustomEvent('jsa:whatsapp_status_alterado', { detail: { conectada: false } }));
    }

    return data;
  } catch (err) {
    return null;
  }
}

/**
 * Salva e ativa a sessão conectada via QR Code exclusivamente para o usuário logado
 */
export function salvarSessaoWhatsApp(dadosSessao, targetUser = null) {
  try {
    const curUser = targetUser || getUser();
    const userKey = getUsuarioIdentificador(curUser);
    const payload = {
      conectada: true,
      userKey,
      userId: curUser?.id || '',
      username: curUser?.username || '',
      email: curUser?.email || '',
      numero: dadosSessao.numero || '',
      nomeUsuario: dadosSessao.nomeUsuario || curUser?.name || curUser?.nome || 'Usuário JSA',
      conectadoEm: dadosSessao.conectadoEm || new Date().toISOString(),
      dispositivo: dadosSessao.dispositivo || 'WhatsApp Web (Navegador)',
      bateria: dadosSessao.bateria || 88,
      status: 'ativo',
    };

    const key = getStorageSessionKey(curUser);
    localStorage.setItem(key, JSON.stringify(payload));

    // Salva no mapa central de conexões ativas
    try {
      const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY) || '{}';
      const all = JSON.parse(rawAll);
      all[userKey] = payload;
      localStorage.setItem(STORAGE_ALL_SESSIONS_KEY, JSON.stringify(all));
    } catch (_) {}

    // Sincroniza com o backend para aparecer imediatamente no painel Admin
    fetchWhatsAppApi('/api/whatsapp/salvar-sessao-usuario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});

    window.dispatchEvent(new CustomEvent('jsa:whatsapp_status_alterado', { detail: payload }));

    const nomeDest = payload.nomeUsuario || curUser?.name || curUser?.nome || 'Usuário';
    const msgPersonalizada = gerarMensagemBoasVindasConexao(nomeDest);

    // Registra a mensagem de boas-vindas do Bot no histórico da conversa
    if (payload.numero) {
      registrarMensagemEnviadaBot(payload.numero, msgPersonalizada, {
        nome: payload.nomeUsuario || 'Você (WhatsApp Conectado)',
      });
    }

    // Dispara evento para o Assistente JSA (Bot) enviar a mensagem em tempo real
    window.dispatchEvent(
      new CustomEvent('jsa:whatsapp_sessao_conectada', {
        detail: {
          sessao: payload,
          mensagem: msgPersonalizada,
        },
      })
    );

    return payload;
  } catch (err) {
    console.error('[whatsappWebService] Erro ao salvar sessão:', err);
    return null;
  }
}

/**
 * Desconecta a sessão de WhatsApp exclusivamente do usuário logado
 */
export async function desconectarSessaoWhatsApp(targetUser = null) {
  const curUser = targetUser || getUser();
  const ehAdminAtual = isAdmin(curUser);
  const userKey = ehAdminAtual ? 'admin' : getUsuarioIdentificador(curUser);
  const key = getStorageSessionKey(curUser);

  let backendRes = null;
  try {
    backendRes = await fetchWhatsAppApi('/api/whatsapp/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userKey,
        userId: ehAdminAtual ? 'admin' : curUser?.id,
        username: curUser?.username,
        email: curUser?.email,
      }),
    });
  } catch (e) {
    console.warn('[whatsappWebService] Aviso ao desconectar no backend:', e?.message);
  }

  try {
    localStorage.removeItem(key);
    localStorage.removeItem(STORAGE_SESSION_KEY_LEGACY);
    try {
      const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY) || '{}';
      const all = JSON.parse(rawAll);
      delete all[userKey];
      localStorage.setItem(STORAGE_ALL_SESSIONS_KEY, JSON.stringify(all));
    } catch (_) {}

    window.dispatchEvent(
      new CustomEvent('jsa:whatsapp_status_alterado', {
        detail: {
          conectada: false,
          userKey,
          qrCodeDataUrl: backendRes?.qrCodeDataUrl || null,
        },
      })
    );
    toast.info('Sessão do WhatsApp desconectada. Escaneie o novo QR Code para reconectar.');
    return {
      ok: true,
      conectada: false,
      qrCodeDataUrl: backendRes?.qrCodeDataUrl || null,
    };
  } catch (err) {
    console.error('[whatsappWebService] Erro ao desconectar:', err);
    return { ok: false, conectada: false, qrCodeDataUrl: null };
  }
}

/**
 * Solicita código de pareamento oficial do WhatsApp (8 caracteres para "Conectar com número de telefone")
 */
export async function solicitarCodigoPareamentoBackend(telefone) {
  try {
    return await fetchWhatsAppApi('/api/whatsapp/pairing-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefone }),
    });
  } catch (err) {
    console.error('[whatsappWebService] Erro ao solicitar código de pareamento:', err);
    throw err;
  }
}

/**
 * Gera um QR Code autêntico do WhatsApp Web (conectado ao backend Baileys)
 */
export async function gerarQRCodeConexao(identificador = '') {
  try {
    // 1. Tenta obter o QR Code oficial do WhatsApp Web gerado pela sessão ativa no backend
    const data = await fetchWhatsAppApi('/api/whatsapp/qr').catch(() => null);
    if (data?.qrCodeDataUrl) {
      return { dataUrl: data.qrCodeDataUrl, raw: data.qrCodeRaw };
    }
    if (data?.conectada) {
      return { conectada: true };
    }
    const status = await sincronizarStatusBackend();
    if (status?.qrCodeDataUrl) {
      return { dataUrl: status.qrCodeDataUrl, raw: status.qrCodeRaw };
    }
    if (status?.conectada) {
      return { conectada: true };
    }
  } catch (err) {
    console.warn('[whatsappWebService] Backend Baileys offline:', err.message);
  }

  // Retorna nulo se o QR autêntico ainda estiver sendo gerado pelo servidor oficial,
  // evitando que o aplicativo do WhatsApp acuse 'QR code inválido' com dados simulados
  return { aguardando: true, dataUrl: null };
}

/**
 * Retorna os contatos sincronizados via WhatsApp Web do usuário
 */
export async function listarContatosWhatsApp(targetUser = null) {
  try {
    const contatos = await fetchWhatsAppApi('/api/whatsapp/contatos').catch(() => []);
    return Array.isArray(contatos) ? contatos : [];
  } catch (err) {
    console.warn('[whatsappWebService] Erro ao listar contatos:', err.message);
    return [];
  }
}

const _recentOutgoingDispatches = new Map(); // key -> { timestamp, promise }

/**
 * Envia mensagem real via WhatsApp Web conectado no backend com proteção anti-duplicação
 */
export async function enviarMensagemWhatsAppReal(telefone, texto, atendenteNome = '') {
  const telKey = normalizarTelefoneKey(telefone) || String(telefone || '').replace(/\D/g, '');
  const textoLimpo = String(texto || '').trim();
  if (!telKey || !textoLimpo) return null;

  const dedupKey = `${telKey}_${textoLimpo}`;
  const agora = Date.now();
  const registro = _recentOutgoingDispatches.get(dedupKey);

  // Se a mesma mensagem foi enviada para o mesmo telefone nos últimos 6 segundos, reutiliza a promise existente
  if (registro && (agora - registro.timestamp < 6000)) {
    console.warn(`[whatsappWebService] ⚠️ Envio duplicado evitado no frontend para ${telKey} (${agora - registro.timestamp}ms)`);
    return registro.promise;
  }

  const dispatchPromise = (async () => {
    try {
      return await fetchWhatsAppApi('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telefone, texto, atendenteNome }),
      });
    } catch (e) {
      console.warn('[whatsappWebService] Envio real pelo backend falhou:', e.message);
      throw e;
    }
  })();

  _recentOutgoingDispatches.set(dedupKey, {
    timestamp: agora,
    promise: dispatchPromise,
  });

  // Limpeza de cache após 20 segundos
  for (const [k, v] of _recentOutgoingDispatches.entries()) {
    if (agora - v.timestamp > 20000) {
      _recentOutgoingDispatches.delete(k);
    }
  }

  return dispatchPromise;
}

/**
 * Obtém as configurações e logs do Bot de Automação do WhatsApp
 */
export async function obterBotConfigAPI() {
  try {
    const data = await fetchWhatsAppApi('/api/whatsapp/bot-config').catch(() => null);
    if (data) {
      return data;
    }
  } catch (e) {
    console.warn('[whatsappWebService] Falha ao carregar config do bot:', e.message);
  }
  return {
    botAtivo: false,
    autoResponder: false,
    mensagemTransferencia: MENSAGEM_TRANSFERENCIA_PADRAO,
    autoLembreteEntrevista: true,
    autoCobrancaDocumentos: true,
    logs: [],
  };
}

/**
 * Salva as configurações do Bot de Automação do WhatsApp
 */
export async function salvarBotConfigAPI(novosDados = {}) {
  try {
    return await fetchWhatsAppApi('/api/whatsapp/bot-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(novosDados),
    });
  } catch (e) {
    console.error('[whatsappWebService] Erro ao salvar config do bot:', e);
  }
  return null;
}

/**
 * Disparo em lote de mensagens pelo WhatsApp Web
 */
export async function dispararEmLoteAPI(itens = []) {
  try {
    return await fetchWhatsAppApi('/api/whatsapp/batch-send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itens }),
    });
  } catch (e) {
    console.error('[whatsappWebService] Erro no disparo em lote:', e);
    throw e;
  }
}

/**
 * Modelos Oficiais de Mensagens para Candidatos
 */
export function gerarModeloConfirmacaoEntrevista(dados = {}) {
  const nome = dados.clienteNome || dados.nome || dados.nomeCandidato || 'Candidato(a)';
  const protocolo = dados.protocolo || 'AGD-BIGMASTER';
  const cargo = dados.cargoPretendido || dados.servicoTipo || 'Entrevista de Emprego / Admissão';
  const data = dados.dataAgendamento || new Date().toLocaleDateString('pt-BR');
  const horario = dados.horario || '09:00';
  const local = dados.local || 'Recursos Humanos - BIG MASTER DA RUA 1';

  return `👋 Olá, *${nome}*!

Aqui é da equipe de *Recursos Humanos do Grupo BIG MASTER!*.

Confirmamos o seu agendamento para *Entrevista de Emprego*! 🎉

📌 *Protocolo:* \`#${protocolo}\`
💼 *Vaga / Cargo:* ${cargo}
📅 *Data:* ${data}
⏰ *Horário:* ${horario}
🏢 *Local / Setor:* ${local}
👤 *Entrevistador(a):* Recrutamento / RH

📎 *Documentos recomendados:*
• Documento com foto (RG ou CNH)
• CPF e Carteira de Trabalho (física ou digital)
• Comprovante de Residência recente
• Histórico Escolar / Certificado

Caso precise reagendar ou tenha qualquer imprevisto, por gentileza nos avise por este canal com antecedência.

Te aguardamos e desejamos boa sorte! 🚀`;
}

export function gerarModeloCobrancaDocumentos(dados = {}) {
  const nome = dados.nomeCandidato || dados.nome || 'Candidato(a)';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const link = dados.linkAcesso || `${origin}/admissao/${dados.token || ''}`;

  return `👋 Olá, *${nome}*!

Aqui é da equipe de *Recursos Humanos do Grupo BIG MASTER!*.

Verificamos que ainda constam *documentos pendentes* para a conclusão do seu processo de *Admissão Digital*. 📄

Para agilizar o fechamento do seu contrato, por favor acesse o link seguro abaixo pelo celular e anexe os documentos faltantes:

🔗 *Acessar Admissão Digital:*
${link}

Em caso de dúvidas sobre algum documento, pode responder diretamente a esta mensagem que nossa equipe de RH irá te auxiliar!

Atenciosamente,
*Recursos Humanos • Big Master*`;
}

export function gerarModeloCandidatoAprovado(dados = {}) {
  const nome = dados.nomeCandidato || dados.nome || dados.clienteNome || 'Candidato(a)';
  const vaga = dados.cargoPretendido || dados.cargo || 'sua vaga pretendida';

  return `🎉 *Parabéns, ${nome}!*

Temos uma excelente notícia! Você foi *APROVADO(A)* no processo seletivo do *Grupo BIG MASTER!* para a vaga de *${vaga}*. 🚀

Em breve, nossa equipe entrará em contato para os próximos passos da sua contratação e integração.

Seja bem-vindo(a) à nossa equipe! 🌟`;
}

// =========================================================================
// 2. CADASTRO E GESTÃO DE ATENDENTES
// =========================================================================

/**
 * Obtém o nome real do usuário conectado/logado no sistema
 */
export function obterNomeUsuarioAtual() {
  const user = getUser();
  if (user?.name && user.name.trim()) return user.name.trim();
  if (user?.nome && user.nome.trim()) return user.nome.trim();
  if (user?.username && user.username.trim() && user.username.toLowerCase() !== 'admin') {
    return user.username.trim();
  }

  // Se tiver email cadastrado, formata o identificador
  if (user?.email && user.email.includes('@')) {
    const parte = user.email.split('@')[0];
    if (parte && parte.toLowerCase() !== 'admin' && parte.toLowerCase() !== 'jsa') {
      return parte.charAt(0).toUpperCase() + parte.slice(1);
    }
  }

  // Fallback para o nome pareado da conta do WhatsApp
  const sessao = obterSessaoWhatsApp();
  if (sessao?.nomeUsuario && sessao.nomeUsuario.trim()) {
    const limpo = sessao.nomeUsuario.replace(/[⚡✨🚀●]/g, '').trim();
    if (limpo && limpo.toLowerCase() !== 'whatsapp') return limpo;
  }

  return 'Josafá Santos';
}

const ATENDENTES_INICIAIS = [
  {
    id: 'atd_coord',
    nome: 'Coordenação e Recrutamento',
    telefone: '(65) 99981-1234',
    departamento: 'Recrutamento & Seleção',
    status: 'Disponível',
    email: 'recrutamento@jsa.com.br',
  },
  {
    id: 'atd_triagem',
    nome: 'Atendimento e Triagem',
    telefone: '(65) 99876-5432',
    departamento: 'Recepção / Triagem',
    status: 'Disponível',
    email: 'triagem@jsa.com.br',
  },
];

export function listarAtendentes() {
  const nomeUsuario = obterNomeUsuarioAtual();
  const user = getUser();
  const atendenteUsuario = {
    id: 'atd_usuario_logado',
    nome: nomeUsuario,
    telefone: user?.whatsapp || user?.telefone || '(65) 92004-0409',
    departamento: 'Recrutamento & Gestão RH',
    status: 'Disponível',
    email: user?.email || 'usuario@jsa.com.br',
    isUsuarioAtual: true,
  };

  try {
    const raw = localStorage.getItem(STORAGE_ATENDENTES_KEY);
    let lista = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(lista) || lista.length === 0) {
      lista = ATENDENTES_INICIAIS;
    }

    // Remove qualquer atendente genérico "Recursos Humanos Central" ou duplicação do nome do usuário
    lista = lista.filter(
      (a) =>
        a.id !== 'atd_usuario_logado' &&
        a.nome !== 'Recursos Humanos Central' &&
        a.nome !== 'Recursos Humanos' &&
        a.nome !== 'Atendente RH' &&
        a.nome !== nomeUsuario
    );

    // O usuário logado é sempre o atendente ativo padrão no topo da lista
    return [atendenteUsuario, ...lista];
  } catch (err) {
    console.error('[whatsappWebService] Erro ao listar atendentes:', err);
    return [atendenteUsuario];
  }
}

export function salvarAtendente(dadosAtendente) {
  try {
    const lista = listarAtendentes();
    let atualizada = [];

    if (dadosAtendente.id) {
      atualizada = lista.map((a) => (String(a.id) === String(dadosAtendente.id) ? { ...a, ...dadosAtendente } : a));
      toast.success(`Atendente "${dadosAtendente.nome}" atualizado!`);
    } else {
      const novo = {
        ...dadosAtendente,
        id: `atd_${Date.now()}`,
        status: dadosAtendente.status || 'Disponível',
        criadoEm: new Date().toISOString(),
      };
      atualizada = [novo, ...lista];
      toast.success(`Atendente "${novo.nome}" cadastrado com sucesso!`);
    }

    localStorage.setItem(STORAGE_ATENDENTES_KEY, JSON.stringify(atualizada));
    window.dispatchEvent(new CustomEvent('jsa:atendentes_atualizados', { detail: atualizada }));
    return atualizada;
  } catch (err) {
    console.error('[whatsappWebService] Erro ao salvar atendente:', err);
    toast.error('Erro ao salvar atendente.');
    return null;
  }
}

export function excluirAtendente(id) {
  try {
    const lista = listarAtendentes().filter((a) => String(a.id) !== String(id));
    localStorage.setItem(STORAGE_ATENDENTES_KEY, JSON.stringify(lista));
    window.dispatchEvent(new CustomEvent('jsa:atendentes_atualizados', { detail: lista }));
    toast.info('Atendente removido.');
    return lista;
  } catch (err) {
    console.error('[whatsappWebService] Erro ao excluir atendente:', err);
    return null;
  }
}

// =========================================================================
// 3. CONVERSAS E TRANSMISSÃO DO CHAT EM TEMPO REAL
// =========================================================================

function lerConversasLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_CONVERSAS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const nomeUsuario = obterNomeUsuarioAtual();
      let houveAjuste = false;

      // Atualiza retroativamente mensagens que exibiam "Recursos Humanos Central" ou caracteres com encoding corrompido
      Object.values(parsed).forEach((conv) => {
        if (Array.isArray(conv.mensagens)) {
          conv.mensagens.forEach((m) => {
            if (
              m.atendenteNome === 'Recursos Humanos Central' ||
              m.atendenteNome === 'Recursos Humanos' ||
              m.atendenteNome === 'Atendente RH'
            ) {
              m.atendenteNome = nomeUsuario;
              houveAjuste = true;
            }
            if (typeof m.texto === 'string' && (m.texto.includes('\uFFFD') || m.texto.includes('validao') || m.texto.includes('identificao'))) {
              m.texto = m.texto
                .replace(/\uFFFD+/g, 'çã')
                .replace(/valida+o/g, 'validação')
                .replace(/identifica+o/g, 'identificação')
                .replace(/Josaf/g, 'Josafá')
                .replace(/Ol/g, 'Olá');
              houveAjuste = true;
            }
          });
        }
        if (
          conv.atendenteNome === 'Recursos Humanos Central' ||
          conv.atendenteNome === 'Recursos Humanos' ||
          conv.atendenteNome === 'Atendente RH'
        ) {
          conv.atendenteNome = nomeUsuario;
          houveAjuste = true;
        }
      });

      if (houveAjuste) {
        localStorage.setItem(STORAGE_CONVERSAS_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
  } catch (err) {
    console.error('[whatsappWebService] Erro ao ler conversas:', err);
  }
  return {};
}

function salvarConversasLocal(conversas) {
  try {
    localStorage.setItem(STORAGE_CONVERSAS_KEY, JSON.stringify(conversas));
    window.dispatchEvent(new CustomEvent('jsa:whatsapp_conversas_atualizadas', { detail: conversas }));
  } catch (err) {
    console.error('[whatsappWebService] Erro ao salvar conversas:', err);
  }
}

/**
 * Emite som de notificação sonoro (chime) via Web Audio API nativa
 */
export function playNotificationBeep() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (_) {}
}

export function normalizarTelefoneKey(tel) {
  let clean = String(tel || '').replace(/\D/g, '');
  if (!clean) return '';
  if (clean.startsWith('0')) clean = clean.slice(1);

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

/**
 * Obtém ou inicializa a conversa do candidato pelo telefone (com busca flexível de 8/9 dígitos)
 */
export function obterConversaCandidato(telefone, dadosFallback = {}) {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey) return null;

  const todas = lerConversasLocal();
  let conversa = todas[telKey];

  // Se não encontrou pela chave exata, busca por similaridade de DDD + últimos 8 dígitos
  if (!conversa) {
    const chaves = Object.keys(todas);
    const chaveSimilar = chaves.find((k) => {
      const kNorm = normalizarTelefoneKey(k);
      return kNorm === telKey ||
        (k.length >= 10 && telKey.length >= 10 && k.slice(-8) === telKey.slice(-8) && k.slice(-10, -8) === telKey.slice(-10, -8));
    });
    if (chaveSimilar && todas[chaveSimilar]) {
      conversa = todas[chaveSimilar];
      todas[telKey] = { ...conversa, telefone: telKey };
      salvarConversasLocal(todas);
    }
  }

  if (!conversa) {
    todas[telKey] = {
      telefone: telKey,
      telefoneFormatado: dadosFallback.telefoneFormatado || formatarTelefoneExibicao(telKey) || telefone,
      nome: dadosFallback.nome || dadosFallback.clienteNome || dadosFallback.nomeCandidato || 'Candidato(a)',
      cargo: dadosFallback.cargo || dadosFallback.cargoPretendido || dadosFallback.servicoTipo || 'Processo Seletivo',
      filial: dadosFallback.filial || 'Big Master',
      candidatoApto: Boolean(dadosFallback.candidatoApto),
      status: dadosFallback.status || 'ativo', // 'ativo' | 'aguardando_atendente' | 'em_atendimento' | 'finalizado'
      tipo: dadosFallback.tipo || (dadosFallback.origemAgendamento ? 'agendamento' : 'conversa'),
      origemAgendamento: dadosFallback.origemAgendamento || null,
      origemAdmissao: dadosFallback.origemAdmissao || null,
      dataEntrevista: dadosFallback.dataEntrevista || null,
      horarioEntrevista: dadosFallback.horarioEntrevista || null,
      protocolo: dadosFallback.protocolo || null,
      local: dadosFallback.local || null,
      atendenteId: null,
      atendenteNome: null,
      naoLidas: 0,
      atualizadoEm: new Date().toISOString(),
      mensagens: [],
    };
    salvarConversasLocal(todas);
  } else {
    let alterou = false;
    if (dadosFallback.tipo && todas[telKey].tipo !== dadosFallback.tipo) {
      todas[telKey].tipo = dadosFallback.tipo;
      alterou = true;
    }
    if (dadosFallback.origemAgendamento) {
      todas[telKey].origemAgendamento = dadosFallback.origemAgendamento;
      todas[telKey].tipo = 'agendamento';
      alterou = true;
    }
    if (dadosFallback.origemAdmissao) {
      todas[telKey].origemAdmissao = dadosFallback.origemAdmissao;
      alterou = true;
    }
    if (dadosFallback.nome && (todas[telKey].nome === 'Candidato(a)' || todas[telKey].nome === 'Candidato' || todas[telKey].nome === 'Novo Candidato')) {
      todas[telKey].nome = dadosFallback.nome;
      alterou = true;
    }
    if (dadosFallback.cargo && todas[telKey].cargo === 'Processo Seletivo') {
      todas[telKey].cargo = dadosFallback.cargo;
      alterou = true;
    }
    if (dadosFallback.filial && todas[telKey].filial === 'Matriz') {
      todas[telKey].filial = dadosFallback.filial;
      alterou = true;
    }
    if (dadosFallback.dataEntrevista && !todas[telKey].dataEntrevista) {
      todas[telKey].dataEntrevista = dadosFallback.dataEntrevista;
      alterou = true;
    }
    if (dadosFallback.horarioEntrevista && !todas[telKey].horarioEntrevista) {
      todas[telKey].horarioEntrevista = dadosFallback.horarioEntrevista;
      alterou = true;
    }
    if (dadosFallback.protocolo && !todas[telKey].protocolo) {
      todas[telKey].protocolo = dadosFallback.protocolo;
      alterou = true;
    }
    if (dadosFallback.local && !todas[telKey].local) {
      todas[telKey].local = dadosFallback.local;
      alterou = true;
    }
    if (alterou) {
      salvarConversasLocal(todas);
    }
  }
  return todas[telKey];
}

/**
 * Lista todas as conversas salvas no sistema
 */
export function listarTodasConversas() {
  const todas = lerConversasLocal();
  return Object.values(todas).sort((a, b) => new Date(b.atualizadoEm) - new Date(a.atualizadoEm));
}

/**
 * O BOT envia uma mensagem para o candidato
 */
export function registrarMensagemEnviadaBot(telefone, texto, dadosContexto = {}, dispararReal = true) {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey || !texto) return null;

  const todas = lerConversasLocal();
  const conversa = todas[telKey] || {
    telefone: telKey,
    telefoneFormatado: telefone,
    nome: dadosContexto.nome || dadosContexto.clienteNome || 'Candidato',
    cargo: dadosContexto.cargo || dadosContexto.cargoPretendido || 'Processo Seletivo',
    filial: dadosContexto.filial || 'Matriz',
    candidatoApto: Boolean(dadosContexto.candidatoApto),
    status: 'ativo',
    atendenteId: null,
    atendenteNome: null,
    naoLidas: 0,
    mensagens: [],
  };

  const novaMsg = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    remetente: 'bot',
    tipo: 'bot',
    texto,
    horario: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    dataIso: new Date().toISOString(),
    status: 'entregue', // 'enviado' | 'entregue' | 'lido'
  };

  conversa.mensagens.push(novaMsg);
  conversa.ultimaMensagem = texto;
  conversa.atualizadoEm = new Date().toISOString();
  todas[telKey] = conversa;
  salvarConversasLocal(todas);

  // Dispara envio real via WhatsApp Web conectado somente se dispararReal for true
  if (dispararReal && dadosContexto.dispararReal !== false) {
    enviarMensagemWhatsAppReal(telKey, texto);
  }

  window.dispatchEvent(
    new CustomEvent('jsa:whatsapp_mensagem_enviada', {
      detail: { telefone: telKey, mensagem: novaMsg, conversa },
    })
  );

  return conversa;
}

/**
 * O ATENDENTE envia uma mensagem em tempo real para o candidato no chat
 */
export function enviarMensagemAtendente(telefone, texto, atendente = null, dispararBackend = true, status = 'entregue') {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey || !texto?.trim()) return null;

  const todas = lerConversasLocal();
  const conversa = todas[telKey] || obterConversaCandidato(telefone);

  const nomeUsuario = obterNomeUsuarioAtual();
  let nomeAtendente = atendente?.nome?.trim() || '';
  if (
    !nomeAtendente ||
    nomeAtendente === 'Recursos Humanos Central' ||
    nomeAtendente === 'Recursos Humanos' ||
    nomeAtendente === 'Atendente RH'
  ) {
    nomeAtendente = nomeUsuario;
  }

  const novaMsg = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    remetente: 'atendente',
    tipo: 'atendente',
    atendenteNome: nomeAtendente,
    texto: texto.trim(),
    horario: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    dataIso: new Date().toISOString(),
    status,
  };

  conversa.mensagens.push(novaMsg);
  conversa.ultimaMensagem = texto.trim();
  conversa.status = 'em_atendimento';
  conversa.atendenteNome = nomeAtendente;
  conversa.atualizadoEm = new Date().toISOString();
  todas[telKey] = conversa;
  salvarConversasLocal(todas);

  // Dispara envio real via WhatsApp Web conectado (se ativo e habilitado)
  if (dispararBackend) {
    enviarMensagemWhatsAppReal(telKey, texto, nomeAtendente).catch(() => {});
  }

  window.dispatchEvent(
    new CustomEvent('jsa:whatsapp_mensagem_enviada', {
      detail: { telefone: telKey, mensagem: novaMsg, conversa },
    })
  );

  return conversa;
}

/**
 * RECEBIMENTO DE RESPOSTA DO CANDIDATO
 * E AUTO-RESPOSTA OBRIGATÓRIA DO BOT:
 * "Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!"
 */
export function receberMensagemCandidato(telefone, texto, dadosCandidato = {}) {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey || !texto?.trim()) return null;

  const todas = lerConversasLocal();
  const conversa = todas[telKey] || obterConversaCandidato(telefone, dadosCandidato);

  // Evita duplicar se a mesma mensagem já estiver na conversa (últimos 5s)
  const jaExiste = Array.isArray(conversa.mensagens) && conversa.mensagens.some(
    (m) => m.texto === texto.trim() && Math.abs(new Date(m.dataIso || m.timestamp || 0).getTime() - Date.now()) < 5000
  );
  if (jaExiste) return conversa;

  const horarioAgora = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // 1. Registra a mensagem que o candidato enviou
  const msgCandidato = {
    id: `msg_cand_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    remetente: 'candidato',
    tipo: 'candidato',
    texto: texto.trim(),
    horario: horarioAgora,
    dataIso: new Date().toISOString(),
    status: 'recebido',
  };
  conversa.mensagens.push(msgCandidato);

  // 2. Atualiza estado da conversa para "Aguardando Atendente" (SEM auto-resposta para não disparar involuntariamente)
  conversa.status = 'aguardando_atendente';
  conversa.naoLidas = (conversa.naoLidas || 0) + 1;
  conversa.ultimaMensagem = texto.trim();
  conversa.atualizadoEm = new Date().toISOString();
  todas[telKey] = conversa;
  salvarConversasLocal(todas);

  // 4. Notificações globais e toast para o operador com o NÚMERO DO CANDIDATO
  const telExibicao = formatarTelefoneExibicao(telKey) || telKey;
  toast.info(
    `📲 Candidato ${telExibicao}${conversa.nome ? ` (${conversa.nome})` : ''} respondeu à mensagem:\n"${texto.trim()}"`,
    {
      autoClose: 7000,
      toastId: `toast_reply_${telKey}`,
      icon: '💬',
      style: {
        background: '#111827',
        border: '1.5px solid #25d366',
        color: '#ffffff',
        boxShadow: '0 8px 24px rgba(37, 211, 102, 0.4)',
      },
    }
  );

  window.dispatchEvent(
    new CustomEvent('jsa:whatsapp_mensagem_recebida', {
      detail: {
        telefone: telKey,
        mensagemCandidato: msgCandidato,
        autoRespostaBot: msgAutoTransferencia,
        conversa,
      },
    })
  );

  window.dispatchEvent(
    new CustomEvent('jsa:solicitar_envio_whatsapp', {
      detail: {
        telefone: telKey,
        nome: conversa.nome,
        tipo: 'Resposta do Candidato (Aguardando Atendente)',
        mensagem: texto.trim(),
        contexto: `${conversa.cargo} • ${conversa.filial}`,
      },
    })
  );

  return conversa;
}

/**
 * Atribui atendente responsável pela conversa e zera não lidas
 */
export function atribuirAtendenteConversa(telefone, atendente) {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey) return null;

  const todas = lerConversasLocal();
  const conversa = todas[telKey];
  if (!conversa) return null;

  conversa.atendenteId = atendente.id;
  conversa.atendenteNome = atendente.nome;
  conversa.status = 'em_atendimento';
  conversa.naoLidas = 0;
  conversa.atualizadoEm = new Date().toISOString();

  todas[telKey] = conversa;
  salvarConversasLocal(todas);
  return conversa;
}

/**
 * Marca mensagens da conversa como lidas
 */
export function marcarConversaComoLida(telefone) {
  const telKey = normalizarTelefoneKey(telefone);
  if (!telKey) return;

  const todas = lerConversasLocal();
  const conversa = todas[telKey];
  if (conversa) {
    conversa.naoLidas = 0;
    salvarConversasLocal(todas);
  }
}

/**
 * Sincroniza todas as conversas do backend Baileys com o armazenamento local
 */
export async function sincronizarConversasBackend() {
  try {
    const conversasBackend = await fetchWhatsAppApi('/api/whatsapp/conversas').catch(() => null);
    if (conversasBackend && typeof conversasBackend === 'object') {
      const locais = lerConversasLocal();
      let houveMudanca = false;

      Object.entries(conversasBackend).forEach(([tel, msgs]) => {
        const telKey = normalizarTelefoneKey(tel);
        if (!locais[telKey]) {
          locais[telKey] = {
            telefone: telKey,
            telefoneFormatado: formatarTelefoneExibicao(telKey),
            nome: 'Candidato(a)',
            cargo: 'Processo Seletivo',
            filial: 'Big Master',
            status: 'ativo',
            naoLidas: 0,
            atualizadoEm: new Date().toISOString(),
            mensagens: [],
          };
          houveMudanca = true;
        }

        if (Array.isArray(msgs) && msgs.length > 0) {
          const idsExistentes = new Set(
            locais[telKey].mensagens.map((m) => m.id || `${m.timestamp}_${m.texto}`)
          );
          msgs.forEach((m) => {
            const mId = m.id || `${m.timestamp}_${m.texto}`;
            if (!idsExistentes.has(mId)) {
              locais[telKey].mensagens.push(m);
              locais[telKey].ultimaMensagem = m.texto;
              locais[telKey].atualizadoEm = m.timestamp || new Date().toISOString();
              if (m.remetente === 'candidato') {
                locais[telKey].naoLidas = (locais[telKey].naoLidas || 0) + 1;
                locais[telKey].status = 'aguardando_atendente';
              }
              houveMudanca = true;
            }
          });

          // Mantém as mensagens sempre em ordem cronológica
          locais[telKey].mensagens.sort(
            (a, b) => new Date(a.timestamp || a.dataIso || 0) - new Date(b.timestamp || b.dataIso || 0)
          );
        }
      });

      if (houveMudanca) {
        salvarConversasLocal(locais);
        window.dispatchEvent(new CustomEvent('jsa:whatsapp_conversas_atualizadas'));
      }
      return locais;
    }
  } catch (e) {
    console.warn('[whatsappWebService] Falha ao sincronizar conversas do backend:', e.message);
  }
  return null;
}

// =========================================================================
// 4. MONITORAMENTO EM TEMPO REAL E NOTIFICAÇÃO VIA TOAST
// =========================================================================

let monitorandoAtivo = false;
let monitorDesafiosIniciado = false;
let ultimoTimestampNotificacao = Date.now();

export function iniciarMonitoramentoMensagensWhatsApp() {
  if (typeof window === 'undefined' || monitorandoAtivo) return;
  monitorandoAtivo = true;

  // Sincronização inicial imediata ao abrir o sistema
  sincronizarConversasBackend().catch(() => {});

  const verificarNovasMensagens = async () => {
    try {
      // 1. Sincroniza notificações recentes do Baileys
      const notificacoes = await fetchWhatsAppApi(
        `/api/whatsapp/notificacoes?desde=${ultimoTimestampNotificacao}`
      ).catch(() => null);

      if (Array.isArray(notificacoes) && notificacoes.length > 0) {
        const maiorTs = Math.max(
          ...notificacoes.map((n) => new Date(n.timestamp).getTime())
        );
        if (maiorTs > ultimoTimestampNotificacao) {
          ultimoTimestampNotificacao = maiorTs;
        }

        notificacoes.forEach((n) => {
          const telPadrao = normalizarTelefoneKey(n.telefone);
          const telFormatado = formatarTelefoneExibicao(telPadrao) || telPadrao;

          if (n.remetente === 'candidato' || n.tipo === 'recebida_do_candidato') {
            // Emite aviso sonoro e toast vibrante com o número do candidato
            playNotificationBeep();
            toast.info(
              `📲 Candidato ${telFormatado} respondeu à mensagem:\n"${n.texto}"`,
              {
                toastId: `toast_notif_${n.id}`,
                autoClose: 7000,
                icon: '💬',
                style: {
                  background: '#111827',
                  border: '1.5px solid #25d366',
                  color: '#ffffff',
                  boxShadow: '0 8px 24px rgba(37, 211, 102, 0.4)',
                },
              }
            );

            // Registra na conversa local e atualiza os chats na tela
            receberMensagemCandidato(telPadrao, n.texto);
          } else if (n.tipo === 'enviada_pelo_whats') {
            // Mensagem que o atendente enviou diretamente do WhatsApp pelo celular
            enviarMensagemAtendente(telPadrao, n.texto, { nome: 'Você (WhatsApp Celular)' }, false);
          }
        });

        window.dispatchEvent(new CustomEvent('jsa:whatsapp_conversas_atualizadas'));
      }

      // 2. Sincroniza conversas completas do backend para manter a tela sempre espelhada
      await sincronizarConversasBackend();
    } catch (_) {}
  };

  // Checa e sincroniza novas respostas a cada 2.5 segundos
  setInterval(verificarNovasMensagens, 2500);
}

// =========================================================================
// 5. GESTÃO DE CONEXÕES DO ADMIN & DESAFIO DE ATIVIDADE DO WHATSAPP
// =========================================================================

/**
 * Retorna a lista de todas as conexões de WhatsApp ativas para o painel Admin
 */
export async function listarConexoesWhatsAppAdmin() {
  try {
    const data = await fetchWhatsAppApi('/api/whatsapp/admin/conexoes').catch(() => null);
    if (Array.isArray(data) && data.length > 0) {
      return data;
    }
  } catch (err) {
    console.warn('[whatsappWebService] Falha ao consultar conexões admin via API:', err);
  }

  // Fallback para mapa local de sessões
  try {
    const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY);
    if (rawAll) {
      const all = JSON.parse(rawAll);
      return Object.values(all).filter((s) => s && s.conectada);
    }
  } catch (_) {}

  return [];
}

/**
 * Inicia a verificação de atividade com o usuário (Admin clica no botão)
 */
export async function iniciarVerificacaoConexao(usuario) {
  const payload = {
    userKey: usuario.userKey || usuario.userId || usuario.username || usuario.email,
    userId: usuario.userId || '',
    username: usuario.username || '',
    email: usuario.email || '',
    nomeUsuario: usuario.nomeUsuario || usuario.name || 'Usuário',
    numero: usuario.numero || '',
  };

  let challenge = null;

  try {
    challenge = await fetchWhatsAppApi('/api/whatsapp/admin/verificar-conexao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('[whatsappWebService] Falha ao iniciar verificação via API, usando fallback local:', err);
  }

  if (!challenge || !challenge.id) {
    challenge = {
      id: `ch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      ...payload,
      criadoEm: Date.now(),
      tempoLimiteSegundos: 30,
      status: 'pendente',
      etapa: 1,
      mensagem: 'Você ainda está conectado ao sistema?',
    };
  }

  // Notifica todas as abas locais via localStorage e BroadcastChannel
  try {
    localStorage.setItem(STORAGE_DESAFIO_KEY, JSON.stringify(challenge));
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('jsa_whatsapp_channel');
      channel.postMessage({ type: 'NOVO_DESAFIO', challenge });
      channel.close();
    }
  } catch (_) {}

  // Dispara evento local
  window.dispatchEvent(new CustomEvent('jsa:desafio_conexao_whatsapp', { detail: challenge }));

  return challenge;
}

/**
 * Envia a resposta do usuário ao desafio de verificação
 */
export async function responderDesafioConexao(challengeId, resposta = 'sim', userKey = '') {
  const payload = {
    challengeId,
    userKey: userKey || getUsuarioIdentificador(),
    resposta,
  };

  try {
    await fetchWhatsAppApi('/api/whatsapp/admin/responder-desafio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_) {}

  // Atualiza localmente
  try {
    const raw = localStorage.getItem(STORAGE_DESAFIO_KEY);
    if (raw) {
      const ch = JSON.parse(raw);
      if (ch.id === challengeId || String(resposta).toLowerCase().includes('sim')) {
        ch.status = 'confirmado';
        ch.resposta = 'sim';
        ch.respondidoEm = Date.now();
        localStorage.setItem(STORAGE_DESAFIO_KEY, JSON.stringify(ch));
      }
    }

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('jsa_whatsapp_channel');
      channel.postMessage({ type: 'DESAFIO_RESPONDIDO', challengeId, resposta: 'sim' });
      channel.close();
    }
  } catch (_) {}

  window.dispatchEvent(new CustomEvent('jsa:desafio_respondido_whatsapp', { detail: payload }));
  return { ok: true, status: 'confirmado' };
}

/**
 * Desconecta o WhatsApp do usuário (solicitado pelo Admin ou pelo timeout de 30s)
 */
export async function desconectarWhatsAppUsuarioAdmin(usuario) {
  const payload = {
    userKey: usuario.userKey || usuario.userId || usuario.username || usuario.email,
    userId: usuario.userId || '',
    username: usuario.username || '',
    email: usuario.email || '',
  };

  try {
    await fetchWhatsAppApi('/api/whatsapp/admin/desconectar-usuario-whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_) {}

  // Remove da lista local de sessões
  try {
    const rawAll = localStorage.getItem(STORAGE_ALL_SESSIONS_KEY) || '{}';
    const all = JSON.parse(rawAll);
    delete all[payload.userKey];
    localStorage.setItem(STORAGE_ALL_SESSIONS_KEY, JSON.stringify(all));

    // Se é o próprio usuário logado
    const curUser = getUser();
    if (curUser && (curUser.id === payload.userId || curUser.username === payload.username)) {
      localStorage.removeItem(getStorageSessionKey(curUser));
      window.dispatchEvent(new CustomEvent('jsa:whatsapp_status_alterado', { detail: { conectada: false } }));
    }
  } catch (_) {}

  return { ok: true, message: 'WhatsApp desconectado com sucesso.' };
}

/**
 * Desconecta o usuário do sistema (solicitado pelo Admin ou 30s após o WhatsApp ser desconectado)
 */
export async function desconectarSistemaUsuarioAdmin(usuario) {
  const payload = {
    userKey: usuario.userKey || usuario.userId || usuario.username || usuario.email,
    userId: usuario.userId || '',
    username: usuario.username || '',
    email: usuario.email || '',
  };

  try {
    await fetchWhatsAppApi('/api/whatsapp/admin/desconectar-usuario-sistema', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_) {}

  // Notifica o sistema inteiro para forçar o logout do usuário
  try {
    localStorage.setItem('usuario_desconectado_admin', JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('force_user_logout', { detail: payload }));
  } catch (_) {}

  return { ok: true, message: 'Usuário desconectado do sistema.' };
}

/**
 * Monitoramento contínuo em segundo plano para o usuário receber os desafios do Admin
 */
export function iniciarMonitoramentoDesafiosWhatsApp() {
  if (typeof window === 'undefined' || monitorDesafiosIniciado) return;
  monitorDesafiosIniciado = true;

  const verificarDesafio = async () => {
    try {
      const curUser = getUser();
      if (!curUser) return;

      // 1. Checa no backend se há um desafio pendente
      const res = await fetchWhatsAppApi('/api/whatsapp/meu-desafio-ativo').catch(() => null);
      if (res?.desafio && res.desafio.status === 'pendente') {
        window.dispatchEvent(new CustomEvent('jsa:desafio_conexao_whatsapp', { detail: res.desafio }));
        return;
      }

      // 2. Checa via localStorage
      const raw = localStorage.getItem(STORAGE_DESAFIO_KEY);
      if (raw) {
        const ch = JSON.parse(raw);
        if (ch && ch.status === 'pendente') {
          const myKey = getUsuarioIdentificador(curUser);
          const targetKey = String(ch.userKey || ch.userId || ch.username || ch.email || '').toLowerCase();
          if (targetKey && (targetKey === myKey || myKey.includes(targetKey) || targetKey.includes(myKey))) {
            window.dispatchEvent(new CustomEvent('jsa:desafio_conexao_whatsapp', { detail: ch }));
          }
        }
      }
    } catch (_) {}
  };

  setInterval(verificarDesafio, 3000);

  // Escuta no storage event para disparo entre abas
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_DESAFIO_KEY && e.newValue) {
      try {
        const ch = JSON.parse(e.newValue);
        if (ch && ch.status === 'pendente') {
          const curUser = getUser();
          const myKey = getUsuarioIdentificador(curUser);
          const targetKey = String(ch.userKey || ch.userId || ch.username || ch.email || '').toLowerCase();
          if (targetKey && (targetKey === myKey || myKey.includes(targetKey) || targetKey.includes(myKey))) {
            window.dispatchEvent(new CustomEvent('jsa:desafio_conexao_whatsapp', { detail: ch }));
          }
        }
      } catch (_) {}
    }
  });

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel('jsa_whatsapp_channel');
      channel.onmessage = (event) => {
        if (event.data?.type === 'NOVO_DESAFIO' && event.data?.challenge) {
          const ch = event.data.challenge;
          const curUser = getUser();
          const myKey = getUsuarioIdentificador(curUser);
          const targetKey = String(ch.userKey || ch.userId || ch.username || ch.email || '').toLowerCase();
          if (targetKey && (targetKey === myKey || myKey.includes(targetKey) || targetKey.includes(myKey))) {
            window.dispatchEvent(new CustomEvent('jsa:desafio_conexao_whatsapp', { detail: ch }));
          }
        }
      };
    } catch (_) {}
  }
}

// =========================================================================
// INICIALIZAÇÃO AUTOMÁTICA EM SEGUNDO PLANO (CLIENTE NAVEGADOR)
// =========================================================================
if (typeof window !== 'undefined') {
  try {
    iniciarMonitoramentoMensagensWhatsApp();

    // Escuta mensagens encaminhadas ou enviadas em qualquer tela do sistema
    window.addEventListener('jsa:registrar_mensagem_enviada', (e) => {
      if (e.detail?.telefone && e.detail?.mensagem) {
        registrarMensagemEnviadaBot(
          e.detail.telefone,
          e.detail.mensagem,
          e.detail.dadosContexto || { nome: e.detail.nomeDestinatario }
        );
      }
    });

    // Inicia o monitoramento de desafios de verificação de conexão
    iniciarMonitoramentoDesafiosWhatsApp();
  } catch (err) {
    console.warn('[whatsappWebService] Falha ao auto-inicializar monitoramento:', err);
  }
}


