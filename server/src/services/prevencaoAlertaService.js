// server/src/services/prevencaoAlertaService.js
import pool from '../config/db.js';
import * as whatsappService from './whatsappService.js';

let columnsChecked = false;

/**
 * Garante a criação das colunas de controle de alertas na tabela prevencao
 */
export async function ensurePrevencaoAlertColumns() {
  if (columnsChecked) return;
  try {
    const colunas = [
      { nome: 'alerta_5dias_enviado', tipo: 'TINYINT(1) NOT NULL DEFAULT 0' },
      { nome: 'ultimo_alerta_pendente_em', tipo: 'DATE NULL' },
      { nome: 'alerta_finalizacao_enviado', tipo: 'TINYINT(1) NOT NULL DEFAULT 0' },
      { nome: 'total_alertas_pendentes', tipo: 'INT NOT NULL DEFAULT 0' },
    ];

    const [cols] = await pool.query('SHOW COLUMNS FROM prevencao');
    const existingColNames = cols.map((c) => c.Field);

    for (const c of colunas) {
      if (!existingColNames.includes(c.nome)) {
        try {
          await pool.query(`ALTER TABLE prevencao ADD COLUMN \`${c.nome}\` ${c.tipo}`);
          console.log(`✔ [prevencaoAlertaService] Coluna adicionada: ${c.nome}`);
        } catch (err) {
          console.warn(`[prevencaoAlertaService] Falha ao adicionar coluna ${c.nome}:`, err.message);
        }
      }
    }
    columnsChecked = true;
  } catch (err) {
    console.warn('[prevencaoAlertaService] Aviso ao verificar colunas de alertas na prevencao:', err.message);
  }
}

/**
 * Formata data no padrão brasileiro DD/MM/AAAA
 */
function formatarDataBR(data) {
  if (!data) return '';
  try {
    if (data instanceof Date && !isNaN(data.getTime())) {
      const dia = String(data.getDate()).padStart(2, '0');
      const mes = String(data.getMonth() + 1).padStart(2, '0');
      const ano = data.getFullYear();
      return `${dia}/${mes}/${ano}`;
    }
    const str = String(data).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [ano, mes, dia] = str.split('-');
      return `${dia}/${mes}/${ano}`;
    }
    return str;
  } catch {
    return String(data);
  }
}

/**
 * Localiza os dados e telefone WhatsApp do usuário responsável pelo cadastro da ocorrência
 */
export async function obterDadosUsuarioOcorrencia(ocorrencia) {
  if (!ocorrencia) return null;

  // 1. Tentar localizar por user_id
  if (ocorrencia.user_id) {
    try {
      const [uRows] = await pool.query(
        'SELECT id, name, surname, username, email, whatsapp, telefone, whatsapp_numero FROM users WHERE id = ? LIMIT 1',
        [ocorrencia.user_id]
      );
      if (uRows.length > 0) {
        const u = uRows[0];
        const tel = u.whatsapp || u.whatsapp_numero || u.telefone;
        if (tel) {
          return {
            nome: [u.name, u.surname].filter(Boolean).join(' ') || u.username || 'Colaborador',
            telefone: tel,
            userId: u.id,
            userEmail: u.email,
          };
        }
      }
    } catch (e) {
      console.warn('[prevencaoAlertaService] Erro ao buscar usuário por user_id:', e.message);
    }
  }

  // 2. Tentar por user_email
  if (ocorrencia.user_email) {
    try {
      const [uRows] = await pool.query(
        'SELECT id, name, surname, username, email, whatsapp, telefone, whatsapp_numero FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
        [String(ocorrencia.user_email).trim()]
      );
      if (uRows.length > 0) {
        const u = uRows[0];
        const tel = u.whatsapp || u.whatsapp_numero || u.telefone;
        if (tel) {
          return {
            nome: [u.name, u.surname].filter(Boolean).join(' ') || u.username || 'Colaborador',
            telefone: tel,
            userId: u.id,
            userEmail: u.email,
          };
        }
      }
    } catch (e) {
      console.warn('[prevencaoAlertaService] Erro ao buscar usuário por email:', e.message);
    }
  }

  // 3. Tentar por user_login
  if (ocorrencia.user_login) {
    try {
      const [uRows] = await pool.query(
        'SELECT id, name, surname, username, email, whatsapp, telefone, whatsapp_numero FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1',
        [String(ocorrencia.user_login).trim()]
      );
      if (uRows.length > 0) {
        const u = uRows[0];
        const tel = u.whatsapp || u.whatsapp_numero || u.telefone;
        if (tel) {
          return {
            nome: [u.name, u.surname].filter(Boolean).join(' ') || u.username || 'Colaborador',
            telefone: tel,
            userId: u.id,
            userEmail: u.email,
          };
        }
      }
    } catch (e) {
      console.warn('[prevencaoAlertaService] Erro ao buscar usuário por login:', e.message);
    }
  }

  // 4. Tentar por registrado_por (que pode conter nome e username, ex: "Denise mourão dos Santos (@denise.santos)")
  if (ocorrencia.registrado_por) {
    const reg = String(ocorrencia.registrado_por).trim();
    const usernameMatch = reg.match(/@([a-zA-Z0-9._-]+)/);
    const usernameCandidate = usernameMatch ? usernameMatch[1] : null;
    const nomeLimpo = reg.replace(/\(@[^\)]+\)/g, '').trim();

    try {
      const [uRows] = await pool.query(
        `SELECT id, name, surname, username, email, whatsapp, telefone, whatsapp_numero 
         FROM users 
         WHERE LOWER(username) = LOWER(?) 
            OR LOWER(username) = LOWER(?) 
            OR LOWER(email) = LOWER(?) 
            OR LOWER(name) = LOWER(?) 
            OR LOWER(CONCAT(name, ' ', surname)) = LOWER(?)
         LIMIT 1`,
        [reg, usernameCandidate || reg, reg, nomeLimpo, nomeLimpo]
      );
      if (uRows.length > 0) {
        const u = uRows[0];
        const tel = u.whatsapp || u.whatsapp_numero || u.telefone;
        if (tel) {
          return {
            nome: [u.name, u.surname].filter(Boolean).join(' ') || u.username || nomeLimpo,
            telefone: tel,
            userId: u.id,
            userEmail: u.email,
          };
        }
      }
    } catch (e) {
      console.warn('[prevencaoAlertaService] Erro ao buscar usuário por registrado_por:', e.message);
    }
  }

  return null;
}

/**
 * Mensagem do Bot: Alerta de Ocorrência Pendente há 5 dias ou mais
 */
export function formatarMensagemAlertaPendente(ocorrencia, dadosUsuario, diasPassados) {
  const nomeUser = dadosUsuario?.nome || 'Colaborador';
  const numero = ocorrencia.numero || `#OC-${ocorrencia.id}`;
  const titulo = ocorrencia.nome || 'Ocorrência de Prevenção';
  const filial = ocorrencia.filial || 'Filial Principal';
  const dataRegistro = formatarDataBR(ocorrencia.data || ocorrencia.created_at);
  const status = ocorrencia.status || 'Em Aberto';
  const gravidade = ocorrencia.classificacao || 'Média';
  const tipo = ocorrencia.tipo || 'Geral';

  return (
    `⚠️ *LEMBRETE DE OCORRÊNCIA PENDENTE — PREVENÇÃO DE PERDAS* ⚠️\n\n` +
    `Olá, *${nomeUser}*! 👋\n\n` +
    `Identificamos no sistema que a ocorrência abaixo, registrada por você, está pendente há *${diasPassados} dias* e ainda não foi finalizada:\n\n` +
    `📋 *Nº Ocorrência:* \`${numero}\`\n` +
    `🏷️ *Título:* ${titulo}\n` +
    `🏢 *Filial:* ${filial}\n` +
    `📌 *Tipo:* ${tipo} | *Gravidade:* ${gravidade}\n` +
    `📅 *Data de Registro:* ${dataRegistro}\n` +
    `⏳ *Status Atual:* *${status}*\n\n` +
    `🔔 *Ação Necessária:*\n` +
    `Para que a ocorrência saia da lista de pendências e os indicadores da sua unidade permaneçam em conformidade, é necessário concluir as etapas e *Finalizar* o registro no sistema.\n\n` +
    `👉 Por gentileza, acesse o módulo *Prevenção de Perdas*, revise o caso e altere o status para *Finalizada*.\n\n` +
    `_Lembrete diário automático a partir das 08:00h — JSA Soluções Tecnológicas_`
  );
}

/**
 * Mensagem do Bot: Parabéns pela Finalização da Ocorrência após Alertas
 */
export function formatarMensagemParabensFinalizacao(ocorrencia, dadosUsuario) {
  const nomeUser = dadosUsuario?.nome || 'Colaborador';
  const numero = ocorrencia.numero || `#OC-${ocorrencia.id}`;
  const titulo = ocorrencia.nome || 'Ocorrência de Prevenção';
  const filial = ocorrencia.filial || 'Filial Principal';
  const dataRegistro = formatarDataBR(ocorrencia.data || ocorrencia.created_at);

  return (
    `🎉 *PARABÉNS! OCORRÊNCIA FINALIZADA COM SUCESSO!* 👏✨\n\n` +
    `Olá, *${nomeUser}*! 👋\n\n` +
    `Confirmamos no sistema que a ocorrência abaixo foi *FINALIZADA* com êxito:\n\n` +
    `✅ *Nº Ocorrência:* \`${numero}\`\n` +
    `🏷️ *Título:* ${titulo}\n` +
    `🏢 *Filial:* ${filial}\n` +
    `📅 *Data de Abertura:* ${dataRegistro}\n` +
    `🟢 *Status:* *Finalizada*\n\n` +
    `Parabéns pela dedicação, conclusão de todas as etapas e por manter os registros da *Prevenção de Perdas* 100% atualizados! 🚀👏\n\n` +
    `_JSA Soluções Tecnológicas — Gestão & Prevenção de Perdas_`
  );
}

/**
 * Processa a verificação diária de ocorrências pendentes (>= 5 dias)
 * Regra: Todos os dias a partir das 08:00 da manhã, sem duplicidade no mesmo dia.
 */
export async function processarAlertasPrevencao(forceHourCheck = false) {
  try {
    await ensurePrevencaoAlertColumns();

    const agora = new Date();
    const horaAtual = agora.getHours();

    // Regra: Somente a partir das 08:00 da manhã
    if (!forceHourCheck && horaAtual < 8) {
      console.log(`[prevencaoAlertaService] Horário atual (${horaAtual}h) anterior às 08:00. Alertas diários aguardarão a janela das 08:00.`);
      return { skipped: true, motivo: 'Aguardando 08:00 da manhã' };
    }

    // Busca ocorrências pendentes (não finalizadas e não canceladas) há 5 dias ou mais,
    // que ainda NÃO receberam alerta na data de hoje (CURDATE())
    const query = `
      SELECT 
        id, numero, nome, status, data, hora_inicio, tipo, classificacao,
        filial, user_id, user_email, user_login, registrado_por, created_at,
        COALESCE(alerta_5dias_enviado, 0) AS alerta_5dias_enviado,
        ultimo_alerta_pendente_em,
        COALESCE(alerta_finalizacao_enviado, 0) AS alerta_finalizacao_enviado,
        COALESCE(total_alertas_pendentes, 0) AS total_alertas_pendentes,
        DATEDIFF(CURDATE(), COALESCE(data, DATE(created_at))) AS dias_passados
      FROM prevencao
      WHERE LOWER(status) NOT IN ('finalizada', 'cancelada')
        AND DATEDIFF(CURDATE(), COALESCE(data, DATE(created_at))) >= 5
        AND (ultimo_alerta_pendente_em IS NULL OR ultimo_alerta_pendente_em < CURDATE())
      ORDER BY data ASC
    `;

    const [ocorrencias] = await pool.query(query);

    if (ocorrencias.length === 0) {
      // Também verifica se há alguma ocorrência que foi finalizada e precisa de parabéns
      await verificarOcorrenciasFinalizadasSemParabens();
      return { total: 0, enviados: 0, mensagem: 'Nenhuma ocorrência pendente elegível para alerta hoje.' };
    }

    console.log(`[prevencaoAlertaService] 📢 Encontradas ${ocorrencias.length} ocorrência(s) pendente(s) há 5+ dias para alertar hoje.`);

    let enviados = 0;
    let semContato = 0;
    let erros = 0;

    for (const oc of ocorrencias) {
      try {
        const dadosUser = await obterDadosUsuarioOcorrencia(oc);
        if (!dadosUser || !dadosUser.telefone) {
          console.warn(`[prevencaoAlertaService] ⚠️ Ocorrência #${oc.numero} (${oc.nome}) - Usuário '${oc.registrado_por || oc.user_login || oc.user_id}' não possui telefone cadastrado.`);
          semContato++;
          continue;
        }

        const dias = oc.dias_passados >= 5 ? oc.dias_passados : 5;
        const texto = formatarMensagemAlertaPendente(oc, dadosUser, dias);

        console.log(`[prevencaoAlertaService] 🚀 Enviando alerta de 5+ dias para ${dadosUser.nome} (${dadosUser.telefone}) ref. Ocorrência #${oc.numero}...`);
        
        await whatsappService.enviarMensagem(dadosUser.telefone, texto, 'admin');

        // Atualiza controle na tabela: marca alerta_5dias_enviado = 1, ultimo_alerta_pendente_em = CURDATE(), incrementa total
        await pool.query(
          `UPDATE prevencao 
           SET alerta_5dias_enviado = 1,
               ultimo_alerta_pendente_em = CURDATE(),
               total_alertas_pendentes = COALESCE(total_alertas_pendentes, 0) + 1,
               updated_at = NOW()
           WHERE id = ?`,
          [oc.id]
        );

        enviados++;

        // Pausa preventiva de 1.5s entre disparos
        await new Promise((resolve) => setTimeout(resolve, 1500));
      } catch (errOc) {
        console.error(`[prevencaoAlertaService] ❌ Erro ao enviar alerta para ocorrência #${oc.numero}:`, errOc.message);
        erros++;
      }
    }

    // Após processar os alertas pendentes, confere se há finalizações pendentes de parabéns
    await verificarOcorrenciasFinalizadasSemParabens();

    return {
      total: ocorrencias.length,
      enviados,
      semContato,
      erros,
    };
  } catch (error) {
    console.error('[prevencaoAlertaService] ❌ Erro no processamento de alertas da prevenção:', error);
    return { error: error.message };
  }
}

/**
 * Dispara mensagem de parabéns quando uma ocorrência que recebeu alerta de 5 dias é finalizada
 */
export async function verificarEEnviarParabensFinalizacao(ocorrenciaIdOuNumero) {
  try {
    await ensurePrevencaoAlertColumns();

    const [rows] = await pool.query(
      `SELECT id, numero, nome, status, data, hora_inicio, tipo, classificacao,
              filial, user_id, user_email, user_login, registrado_por, created_at,
              COALESCE(alerta_5dias_enviado, 0) AS alerta_5dias_enviado,
              COALESCE(alerta_finalizacao_enviado, 0) AS alerta_finalizacao_enviado
       FROM prevencao 
       WHERE (id = ? OR numero = ?)
       LIMIT 1`,
      [ocorrenciaIdOuNumero, ocorrenciaIdOuNumero]
    );

    if (rows.length === 0) return { skipped: true, motivo: 'Ocorrência não encontrada' };

    const oc = rows[0];

    // Regra: Enviar parabéns se tiver recebido alertas prévios (alerta_5dias_enviado = 1)
    // e ainda não tiver sido enviado o parabéns (alerta_finalizacao_enviado = 0)
    // e status for 'Finalizada'
    if (
      String(oc.status).toLowerCase() === 'finalizada' &&
      Number(oc.alerta_5dias_enviado) === 1 &&
      Number(oc.alerta_finalizacao_enviado) === 0
    ) {
      const dadosUser = await obterDadosUsuarioOcorrencia(oc);
      if (dadosUser && dadosUser.telefone) {
        const texto = formatarMensagemParabensFinalizacao(oc, dadosUser);
        console.log(`[prevencaoAlertaService] 🎉 Enviando mensagem de parabéns para ${dadosUser.nome} (${dadosUser.telefone}) ref. Ocorrência #${oc.numero}...`);
        
        await whatsappService.enviarMensagem(dadosUser.telefone, texto, 'admin');

        await pool.query(
          `UPDATE prevencao 
           SET alerta_finalizacao_enviado = 1,
               updated_at = NOW()
           WHERE id = ?`,
          [oc.id]
        );

        return { success: true, numero: oc.numero, destinatario: dadosUser.telefone };
      }
    }

    return { skipped: true, motivo: 'Critérios de parabéns não aplicáveis para esta ocorrência.' };
  } catch (error) {
    console.error(`[prevencaoAlertaService] ❌ Erro ao verificar parabéns da ocorrência ${ocorrenciaIdOuNumero}:`, error);
    return { error: error.message };
  }
}

/**
 * Varre o banco em busca de ocorrências que foram finalizadas após receber alertas e ainda não receberam parabéns
 */
export async function verificarOcorrenciasFinalizadasSemParabens() {
  try {
    const [rows] = await pool.query(
      `SELECT id, numero, nome, status, data, hora_inicio, tipo, classificacao,
              filial, user_id, user_email, user_login, registrado_por, created_at,
              COALESCE(alerta_5dias_enviado, 0) AS alerta_5dias_enviado,
              COALESCE(alerta_finalizacao_enviado, 0) AS alerta_finalizacao_enviado
       FROM prevencao 
       WHERE LOWER(status) = 'finalizada'
         AND alerta_5dias_enviado = 1
         AND (alerta_finalizacao_enviado IS NULL OR alerta_finalizacao_enviado = 0)
       LIMIT 20`
    );

    for (const oc of rows) {
      await verificarEEnviarParabensFinalizacao(oc.id);
      await new Promise((r) => setTimeout(r, 1000));
    }
  } catch (e) {
    console.warn('[prevencaoAlertaService] Aviso ao verificar ocorrências finalizadas sem parabéns:', e.message);
  }
}
