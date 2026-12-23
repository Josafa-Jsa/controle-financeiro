// server/src/controllers/whatsappController.js
import pool from '../config/db.js';
import * as whatsappService from '../services/whatsappService.js';
import * as feriadosNotificacaoService from '../services/feriadosNotificacaoService.js';
import { detectarFeriadoHoje, listarTodosFeriadosAno } from '../../../src/utils/calendarioFeriados.js';

function extrairUserKey(req) {
  const roleHeader = String(req.headers['x-user-role'] || req.body?.userRole || '').toUpperCase().trim();
  const email = String(req.headers['x-user-email'] || req.query?.email || req.body?.email || '').trim().toLowerCase();
  const username = String(req.headers['x-user-username'] || req.query?.username || req.body?.username || '').trim().toLowerCase();
  const userId = String(req.headers['x-user-id'] || req.query?.userId || req.body?.userId || '').trim().toLowerCase();

  if (
    roleHeader === 'ADMIN' ||
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com' ||
    username === 'jsa.admin' ||
    username === 'jsaadmin'
  ) {
    return 'admin';
  }

  return String(userId || username || email || '').trim().toLowerCase();
}

/**
 * Valida se o usuário da requisição possui privilégios de ADMINISTRADOR
 */
export async function verificarSeAdmin(req) {
  const roleHeader = String(req.headers['x-user-role'] || req.body?.userRole || '').toUpperCase().trim();
  const email = String(req.headers['x-user-email'] || req.body?.userEmail || req.query?.email || '').toLowerCase().trim();
  const userId = req.headers['x-user-id'] || req.body?.userId;

  // Se o papel for explicitamente ADMIN ou e-mail oficial do Administrador JSA
  if (
    roleHeader === 'ADMIN' ||
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com'
  ) {
    return true;
  }

  // Validação no banco de dados
  try {
    if (email) {
      const [rows] = await pool.query('SELECT role, email FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
      if (rows.length > 0 && (String(rows[0].role).toUpperCase() === 'ADMIN' || rows[0].email === 'jsa@jsa.com')) {
        return true;
      }
    }
    if (userId) {
      const [rows] = await pool.query('SELECT role, email FROM users WHERE id = ? LIMIT 1', [userId]);
      if (rows.length > 0 && (String(rows[0].role).toUpperCase() === 'ADMIN' || rows[0].email === 'jsa@jsa.com')) {
        return true;
      }
    }
  } catch (err) {
    console.warn('[whatsappController] Erro ao validar admin no banco:', err.message);
  }

  return false;
}

export async function getStatus(req, res) {
  try {
    const userKey = extrairUserKey(req);
    const status = await whatsappService.obterStatus(userKey);
    res.json(status);
  } catch (err) {
    console.error('[whatsappController] Erro ao obter status:', err);
    res.status(500).json({ error: 'Erro ao obter status do WhatsApp.', details: err.message });
  }
}

export async function getQRCode(req, res) {
  try {
    const userKey = extrairUserKey(req);
    const status = await whatsappService.obterStatus(userKey);
    res.json({
      conectada: status.conectada,
      qrCodeDataUrl: status.qrCodeDataUrl,
      pairingCode: status.pairingCode,
    });
  } catch (err) {
    console.error('[whatsappController] Erro ao obter QRCode:', err);
    res.status(500).json({ error: 'Erro ao obter QRCode.', details: err.message });
  }
}

export async function reiniciarSessao(req, res) {
  try {
    const userKey = extrairUserKey(req);
    const resultado = await whatsappService.desconectar(userKey);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao reiniciar:', err);
    res.status(500).json({ error: 'Erro ao reiniciar sessão.' });
  }
}

export async function solicitarCodigoPareamento(req, res) {
  try {
    const { telefone } = req.body;
    const userKey = extrairUserKey(req);
    if (!telefone) {
      return res.status(400).json({ error: 'Telefone é obrigatório para gerar o código de pareamento.' });
    }
    const resultado = await whatsappService.solicitarCodigoPareamento(telefone, userKey);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao solicitar código:', err);
    res.status(500).json({ error: err.message || 'Erro ao gerar código de pareamento.' });
  }
}

export async function enviarMensagem(req, res) {
  try {
    const { telefone, texto, atendenteNome } = req.body;
    const userKey = extrairUserKey(req);
    if (!telefone || !texto) {
      return res.status(400).json({ error: 'Telefone e texto são obrigatórios.' });
    }
    let resultado;
    if (atendenteNome) {
      resultado = await whatsappService.enviarMensagemAtendente(telefone, texto, atendenteNome, userKey);
    } else {
      resultado = await whatsappService.enviarMensagem(telefone, texto, userKey);
    }
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao enviar mensagem:', err);
    res.status(500).json({ error: err.message || 'Erro ao enviar mensagem pelo WhatsApp.' });
  }
}

export async function desconectar(req, res) {
  try {
    const userKey = extrairUserKey(req);
    if (userKey) {
      await whatsappService.desconectarWhatsAppUsuarioAdmin({ userKey });
    }
    const resultado = await whatsappService.desconectar(userKey);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao desconectar:', err);
    res.status(500).json({ error: 'Erro ao desconectar WhatsApp.', details: err.message });
  }
}

export async function listarConversas(req, res) {
  try {
    const conversas = whatsappService.obterConversas();
    res.json(conversas);
  } catch (err) {
    console.error('[whatsappController] Erro ao listar conversas:', err);
    res.status(500).json({ error: 'Erro ao listar conversas.' });
  }
}

export async function obterHistorico(req, res) {
  try {
    const { telefone } = req.params;
    const historico = whatsappService.obterHistoricoNumero(telefone);
    res.json(historico);
  } catch (err) {
    console.error('[whatsappController] Erro ao obter histórico:', err);
    res.status(500).json({ error: 'Erro ao obter histórico da conversa.' });
  }
}

export async function getBotConfig(req, res) {
  try {
    const config = whatsappService.obterBotConfig();
    res.json(config);
  } catch (err) {
    console.error('[whatsappController] Erro ao obter config do bot:', err);
    res.status(500).json({ error: 'Erro ao obter configuração do bot.' });
  }
}

export async function updateBotConfig(req, res) {
  try {
    const novosDados = req.body || {};
    const atualizado = whatsappService.atualizarBotConfig(novosDados);
    res.json(atualizado);
  } catch (err) {
    console.error('[whatsappController] Erro ao atualizar config do bot:', err);
    res.status(500).json({ error: 'Erro ao atualizar configuração do bot.' });
  }
}

export async function enviarLote(req, res) {
  try {
    const { itens } = req.body;
    if (!Array.isArray(itens) || itens.length === 0) {
      return res.status(400).json({ error: 'A lista de itens para disparo é obrigatória.' });
    }
    const resultado = await whatsappService.enviarMensagensEmLote(itens);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro no envio em lote:', err);
    res.status(500).json({ error: err.message || 'Erro ao processar envio em lote.' });
  }
}

export async function obterNotificacoes(req, res) {
  try {
    const { desde } = req.query;
    const notificacoes = whatsappService.obterNovasNotificacoes(desde);
    res.json(notificacoes);
  } catch (err) {
    console.error('[whatsappController] Erro ao obter notificações:', err);
    res.status(500).json({ error: 'Erro ao obter notificações de mensagens.' });
  }
}

// =========================================================================
// NOVOS ENDPOINTS: GESTÃO ADMIN & VERIFICAÇÃO ATIVA DO WHATSAPP
// =========================================================================

export async function listarConexoesUsuarios(req, res) {
  try {
    const conexoes = await whatsappService.obterTodasConexoesAdmin();
    res.json(conexoes);
  } catch (err) {
    console.error('[whatsappController] Erro ao listar conexões:', err);
    res.status(500).json({ error: 'Erro ao listar conexões do WhatsApp.' });
  }
}

export async function iniciarVerificacaoConexao(req, res) {
  try {
    const challenge = await whatsappService.iniciarVerificacaoConexao(req.body);
    res.json(challenge);
  } catch (err) {
    console.error('[whatsappController] Erro ao iniciar verificação:', err);
    res.status(500).json({ error: err.message || 'Erro ao iniciar verificação de conexão.' });
  }
}

export async function responderDesafio(req, res) {
  try {
    const resultado = whatsappService.responderDesafio(req.body);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao responder desafio:', err);
    res.status(500).json({ error: 'Erro ao responder desafio.' });
  }
}

export async function obterMeuDesafioAtivo(req, res) {
  try {
    const userKey = extrairUserKey(req);
    const desafio = whatsappService.obterDesafioAtivoUsuario(userKey);
    res.json({ desafio: desafio || null });
  } catch (err) {
    console.error('[whatsappController] Erro ao obter desafio ativo:', err);
    res.status(500).json({ error: 'Erro ao verificar desafio.' });
  }
}

export async function desconectarWhatsAppUsuarioAdmin(req, res) {
  try {
    const resultado = await whatsappService.desconectarWhatsAppUsuarioAdmin(req.body);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao desconectar whatsapp de usuario:', err);
    res.status(500).json({ error: 'Erro ao desconectar WhatsApp do usuário.' });
  }
}

export async function desconectarSistemaUsuarioAdmin(req, res) {
  try {
    const resultado = await whatsappService.desconectarSistemaUsuarioAdmin(req.body);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao desconectar sistema de usuario:', err);
    res.status(500).json({ error: 'Erro ao desconectar usuário do sistema.' });
  }
}

export async function salvarSessaoUsuario(req, res) {
  try {
    const resultado = await whatsappService.salvarSessaoUsuario(req.body);
    res.json(resultado);
  } catch (err) {
    console.error('[whatsappController] Erro ao salvar sessão de usuário:', err);
    res.status(500).json({ error: 'Erro ao salvar sessão.' });
  }
}

/**
 * Retorna o status atual dos disparos educativos de feriados, feriado de hoje e contatos
 */
export async function getStatusDisparosFeriados(req, res) {
  try {
    const status = await feriadosNotificacaoService.obterStatusDisparosFeriados();
    res.json({ ok: true, ...status });
  } catch (err) {
    console.error('[whatsappController] Erro ao obter status de disparos de feriados:', err);
    res.status(500).json({ error: 'Erro ao consultar status de disparos de feriados.', details: err.message });
  }
}

/**
 * Força o disparo das mensagens do feriado de hoje para todos os contatos cadastrados (Exclusivo Administrador)
 */
export async function dispararFeriadoHoje(req, res) {
  try {
    const ehAdmin = await verificarSeAdmin(req);
    if (!ehAdmin) {
      return res.status(403).json({
        error: 'Acesso negado: Somente o Administrador tem permissão para realizar disparos de datas comemorativas.',
      });
    }

    const resultado = await feriadosNotificacaoService.verificarEEnviarMensagensFeriadoDoDia(true);
    if (!resultado) {
      return res.json({
        ok: true,
        enviado: false,
        message: 'Hoje não é feriado ou ponto facultativo oficial no calendário.',
      });
    }
    res.json({ ok: true, enviado: true, resultado });
  } catch (err) {
    console.error('[whatsappController] Erro ao disparar feriado de hoje:', err);
    res.status(500).json({ error: 'Falha ao disparar mensagens do feriado de hoje.', details: err.message });
  }
}

/**
 * Dispara a mensagem explicativa de um feriado/data comemorativa específica
 * para todos os contatos (ou apenas para o Admin se testarApenasAdmin for true) (Exclusivo Administrador)
 */
export async function dispararEventoFeriado(req, res) {
  try {
    const ehAdmin = await verificarSeAdmin(req);
    if (!ehAdmin) {
      return res.status(403).json({
        error: 'Acesso negado: Somente o Administrador tem permissão para realizar disparos de datas comemorativas.',
      });
    }

    const { eventoNome, dataIso, testarApenasAdmin = false } = req.body || {};
    if (!eventoNome) {
      return res.status(400).json({ error: 'Nome do evento/feriado é obrigatório.' });
    }

    const ano = dataIso ? Number(dataIso.slice(0, 4)) : new Date().getFullYear();
    const todosDoAno = listarTodosFeriadosAno(ano);
    let eventoEncontrado = todosDoAno.find(
      (e) => e.nome.toLowerCase() === eventoNome.toLowerCase() || (dataIso && e.dataIso === dataIso)
    );

    if (!eventoEncontrado) {
      eventoEncontrado = {
        nome: eventoNome,
        dataIso: dataIso || new Date().toISOString().slice(0, 10),
        tipo: 'feriado_nacional',
        tipoRotulo: 'Feriado Oficial',
        descricao: 'Data comemorativa e feriado registrado no sistema JSA.',
        icone: '🎉',
      };
    }

    const resultado = await feriadosNotificacaoService.dispararMensagemFeriadoParaTodos(eventoEncontrado, {
      testarApenasAdmin: Boolean(testarApenasAdmin),
    });

    res.json({ ok: true, ...resultado });
  } catch (err) {
    console.error('[whatsappController] Erro ao disparar evento de feriado:', err);
    res.status(500).json({ error: 'Falha ao disparar evento de feriado.', details: err.message });
  }
}

/**
 * Envia uma mensagem de demonstração do feriado diretamente para o WhatsApp do Admin (Exclusivo Administrador)
 */
export async function testarDisparoFeriadoAdmin(req, res) {
  try {
    const ehAdmin = await verificarSeAdmin(req);
    if (!ehAdmin) {
      return res.status(403).json({
        error: 'Acesso negado: Somente o Administrador tem permissão para testar disparos de datas comemorativas.',
      });
    }

    const { eventoNome, dataIso } = req.body || {};
    const ano = dataIso ? Number(dataIso.slice(0, 4)) : new Date().getFullYear();
    const todosDoAno = listarTodosFeriadosAno(ano);
    let eventoEncontrado = todosDoAno.find(
      (e) => (eventoNome && e.nome.toLowerCase() === eventoNome.toLowerCase()) || (dataIso && e.dataIso === dataIso)
    );

    if (!eventoEncontrado) {
      const hoje = detectarFeriadoHoje(new Date());
      eventoEncontrado = hoje.isFeriado
        ? hoje
        : {
            nome: eventoNome || 'Confraternização Universal / Ano Novo',
            dataIso: dataIso || new Date().toISOString().slice(0, 10),
            tipo: 'feriado_nacional',
            tipoRotulo: 'Feriado Nacional',
            descricao: 'Celebração oficial e feriado no Brasil.',
            icone: '🎉',
          };
    }

    const resultado = await feriadosNotificacaoService.dispararMensagemFeriadoParaTodos(eventoEncontrado, {
      testarApenasAdmin: true,
    });

    res.json({ ok: true, message: 'Mensagem de teste enviada com sucesso para o WhatsApp do Admin!', ...resultado });
  } catch (err) {
    console.error('[whatsappController] Erro ao testar envio no WhatsApp do Admin:', err);
    res.status(500).json({ error: 'Falha ao enviar teste para o Admin.', details: err.message });
  }
}

export async function getContatos(req, res) {
  try {
    const userKey = extrairUserKey(req);
    const contatos = await whatsappService.listarContatosUsuario(userKey);
    res.json(contatos);
  } catch (err) {
    console.error('[whatsappController] Erro ao obter contatos:', err);
    res.status(500).json({ error: 'Erro ao listar contatos do WhatsApp.', details: err.message });
  }
}

