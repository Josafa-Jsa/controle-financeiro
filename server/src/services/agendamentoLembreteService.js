// server/src/services/agendamentoLembreteService.js
import pool from '../config/db.js';
import * as whatsappService from './whatsappService.js';

let columnsChecked = false;

/**
 * Garante que as colunas de controle de envio de lembretes existem na tabela agendamentos
 */
export async function ensureReminderColumns() {
  if (columnsChecked) return;
  try {
    const colunas = [
      { nome: 'lembrete_criacao_enviado', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'lembrete_1dia_enviado', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'lembrete_2horas_enviado', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'lembrete_10min_enviado', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'lembrete_exato_enviado', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'usuario_whatsapp', tipo: 'VARCHAR(50) NULL' },
      { nome: 'usuario_nome', tipo: 'VARCHAR(100) NULL' },
    ];

    for (const c of colunas) {
      try {
        await pool.query(`ALTER TABLE agendamentos ADD COLUMN \`${c.nome}\` ${c.tipo}`);
      } catch (_) {
        // Coluna já existente
      }
    }
    columnsChecked = true;
  } catch (err) {
    console.warn('[agendamentoLembreteService] Aviso ao verificar colunas de lembretes:', err.message);
  }
}

/**
 * Formata data no padrão brasileiro DD/MM/AAAA
 */
function formatarDataBR(data) {
  if (!data) return '';
  try {
    const str = data.toISOString ? data.toISOString().slice(0, 10) : String(data).slice(0, 10);
    const [ano, mes, dia] = str.split('-');
    return `${dia}/${mes}/${ano}`;
  } catch {
    return String(data);
  }
}

/**
 * Localiza o número de WhatsApp e Nome do Usuário responsável pelo agendamento
 */
async function obterDadosUsuario(agendamento) {
  // 1. Se já veio salvo diretamente no registro
  if (agendamento.usuario_whatsapp) {
    const dig = String(agendamento.usuario_whatsapp).replace(/\D/g, '');
    if (dig.length >= 10) {
      return {
        nome: agendamento.usuario_nome || agendamento.criado_por || 'Usuário Responsável',
        telefone: agendamento.usuario_whatsapp,
      };
    }
  }

  // 2. Busca na tabela de usuários pelo criado_por (username, email ou nome)
  const criadoPor = agendamento.criado_por || agendamento.criadoPor;
  if (criadoPor && criadoPor !== 'Sistema') {
    try {
      const [uRows] = await pool.query(
        'SELECT name, surname, username, whatsapp, telefone FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) OR LOWER(name) = LOWER(?) LIMIT 1',
        [String(criadoPor).trim(), String(criadoPor).trim(), String(criadoPor).trim()]
      );
      if (uRows.length > 0) {
        const u = uRows[0];
        const tel = u.whatsapp || u.telefone;
        if (tel) {
          const digits = String(tel).replace(/\D/g, '');
          if (digits.length === 10 || digits.length === 11) {
            return {
              nome: [u.name, u.surname].filter(Boolean).join(' ') || u.username || criadoPor,
              telefone: tel,
            };
          }
        }
      }
    } catch (e) {
      console.warn('[agendamentoLembreteService] Falha ao consultar user para criado_por:', e.message);
    }
  }

  // 3. Busca pelo técnico responsável
  const tec = agendamento.tecnico_responsavel || agendamento.tecnicoResponsavel;
  if (tec && tec !== 'Técnico JSA' && tec !== 'Recrutamento / RH') {
    try {
      const [tRows] = await pool.query(
        'SELECT nome, telefone FROM tecnicos WHERE LOWER(nome) = LOWER(?) LIMIT 1',
        [String(tec).trim()]
      );
      if (tRows.length > 0 && tRows[0].telefone) {
        return { nome: tRows[0].nome, telefone: tRows[0].telefone };
      }
    } catch (_) {}
  }

  // 4. Fallback: Usuário Admin oficial do bot (TI Josafá Santos / 5565920040409)
  return {
    nome: 'TI - Josafá Santos (Admin JSA)',
    telefone: '5565920040409',
  };
}

/**
 * Modelos de mensagens para cada uma das 5 etapas solicitadas
 */

// 1. No Momento do Agendamento (Confirmação Imediata)
function msgCriacaoCandidato(ag) {
  const nome = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista / Atendimento';
  const dataFmt = formatarDataBR(ag.data_agendamento || ag.dataAgendamento);
  const hora = ag.horario || '09:00';
  const turno = ag.turno ? ` (${ag.turno})` : '';
  const filial = ag.filial || 'Filial 1';
  const endereco = ag.endereco ? `\n🏢 *Endereço:* ${ag.endereco}` : '';
  const responsavel = ag.tecnico_responsavel || ag.tecnicoResponsavel || 'Recrutamento / RH';
  const protocolo = ag.protocolo || `#AGD-${ag.id}`;

  return (
    `👋 Olá, *${nome}*!\n\n` +
    `Aqui é da equipe do *Grupo BIG MASTER / JSA Soluções Tecnológicas*.\n\n` +
    `Confirmamos que o seu agendamento foi *REALIZADO COM SUCESSO*! 📅✨\n\n` +
    `📌 *Protocolo:* \`${protocolo}\`\n` +
    `💼 *Vaga / Serviço:* ${servico}\n` +
    `📅 *Data:* ${dataFmt}\n` +
    `⏰ *Horário:* ${hora}${turno}\n` +
    `📍 *Unidade:* ${filial}${endereco}\n` +
    `👤 *Responsável / Entrevistador:* ${responsavel}\n\n` +
    `🔔 *Lembretes Automáticos:*\n` +
    `Você receberá lembretes por aqui 1 dia antes, 2 horas antes e 10 minutos antes do seu horário.\n\n` +
    `Caso precise reagendar ou tenha qualquer imprevisto, por gentileza nos avise respondendo esta mensagem.\n\n` +
    `Te aguardamos e desejamos muito sucesso! 🚀`
  );
}

function msgCriacaoUsuario(ag, usuarioNome) {
  const candidato = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const telCandidato = ag.cliente_telefone || ag.clienteTelefone || 'Não informado';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista / Atendimento';
  const dataFmt = formatarDataBR(ag.data_agendamento || ag.dataAgendamento);
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';
  const protocolo = ag.protocolo || `#AGD-${ag.id}`;

  return (
    `📋 *NOVO AGENDAMENTO REALIZADO NO SISTEMA*\n\n` +
    `Olá, *${usuarioNome}*!\n` +
    `Um novo agendamento foi registrado com sucesso:\n\n` +
    `📌 *Protocolo:* \`${protocolo}\`\n` +
    `👤 *Candidato / Solicitante:* ${candidato}\n` +
    `📞 *WhatsApp do Candidato:* ${telCandidato}\n` +
    `💼 *Vaga / Serviço:* ${servico}\n` +
    `📅 *Data:* ${dataFmt} às ${hora}\n` +
    `🏢 *Unidade:* ${filial}\n\n` +
    `🤖 _O robô já disparou a confirmação para o candidato e enviará lembretes automáticos na véspera, 2h antes, 10min antes e no horário exato._`
  );
}

// 2. Um Dia Antes (Véspera / 24h antes)
function msg1DiaCandidato(ag) {
  const nome = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista de Emprego';
  const dataFmt = formatarDataBR(ag.data_agendamento || ag.dataAgendamento);
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';
  const endereco = ag.endereco ? ` (${ag.endereco})` : '';

  return (
    `⏰ *LEMBRETE: SEU AGENDAMENTO É AMANHÃ!*\n\n` +
    `Olá, *${nome}*! Tudo bem?\n\n` +
    `Passando para lembrar que o seu agendamento de *${servico}* está confirmado para *AMANHÃ*:\n\n` +
    `📅 *Data:* Amanhã, ${dataFmt}\n` +
    `⏰ *Horário:* ${hora}\n` +
    `🏢 *Local:* ${filial}${endereco}\n\n` +
    `📌 *Dica:* Separe seus documentos com foto e chegue com 10 minutos de antecedência.\n` +
    `Caso tenha algum imprevisto, favor nos avisar por aqui com antecedência. Nos vemos amanhã! 👍`
  );
}

function msg1DiaUsuario(ag, usuarioNome) {
  const candidato = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista de Emprego';
  const dataFmt = formatarDataBR(ag.data_agendamento || ag.dataAgendamento);
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';
  const tel = ag.cliente_telefone || ag.clienteTelefone || '';

  return (
    `⏰ *LEMBRETE (1 DIA ANTES): AGENDAMENTO AMANHÃ*\n\n` +
    `Olá, *${usuarioNome}*!\n` +
    `Lembramos que amanhã você possui agendamento programado:\n\n` +
    `👤 *Candidato / Solicitante:* ${candidato}\n` +
    `💼 *Vaga / Serviço:* ${servico}\n` +
    `📅 *Data:* Amanhã, ${dataFmt} às ${hora}\n` +
    `🏢 *Unidade:* ${filial}\n` +
    (tel ? `📞 *WhatsApp do Candidato:* ${tel}\n` : '')
  );
}

// 3. No Dia, 2 Horas Antes
function msg2HorasCandidato(ag) {
  const nome = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista';
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';
  const endereco = ag.endereco ? ` • ${ag.endereco}` : '';

  return (
    `⏳ *LEMBRETE: FALTAM 2 HORAS PARA SEU AGENDAMENTO!*\n\n` +
    `Olá, *${nome}*!\n\n` +
    `Faltam apenas *2 horas* para o seu agendamento de *${servico}* hoje às *${hora}*.\n\n` +
    `🏢 *Local de Apresentação:* ${filial}${endereco}\n\n` +
    `Recomendamos sair com antecedência para evitar imprevistos de trânsito. Desejamos uma excelente entrevista! 🚀`
  );
}

function msg2HorasUsuario(ag, usuarioNome) {
  const candidato = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const servico = ag.cargo_pretendido || ag.servico_tipo || ag.servicoTipo || 'Entrevista';
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';

  return (
    `⏳ *LEMBRETE: AGENDAMENTO EM 2 HORAS*\n\n` +
    `Olá, *${usuarioNome}*!\n` +
    `O agendamento com o(a) candidato(a) *${candidato}* (${servico}) acontecerá hoje em *2 horas*, às *${hora}*, na *${filial}*.`
  );
}

// 4. 10 Minutos Antes
function msg10MinCandidato(ag) {
  const nome = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';

  return (
    `🚨 *ATENÇÃO: SEU AGENDAMENTO INICIA EM 10 MINUTOS!*\n\n` +
    `Olá, *${nome}*!\n\n` +
    `O seu agendamento iniciará em *10 minutos* (às *${hora}*).\n\n` +
    `Por favor, apresente-se na recepção / Recursos Humanos da *${filial}*.\n` +
    `Estamos te aguardando! ✨`
  );
}

function msg10MinUsuario(ag, usuarioNome) {
  const candidato = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const hora = ag.horario || '09:00';

  return (
    `🚨 *ATENÇÃO: AGENDAMENTO EM 10 MINUTOS!*\n\n` +
    `Olá, *${usuarioNome}*!\n` +
    `O agendamento com *${candidato}* iniciará em *10 minutos* (às *${hora}*). Prepare-se para o início do atendimento.`
  );
}

// 5. Na Hora Exata do Agendamento
function msgExataCandidato(ag) {
  const nome = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const hora = ag.horario || '09:00';
  const filial = ag.filial || 'Filial 1';
  const responsavel = ag.tecnico_responsavel || ag.tecnicoResponsavel || 'Recrutamento / RH';

  return (
    `🔔 *HORÁRIO DO AGENDAMENTO INICIADO!*\n\n` +
    `Olá, *${nome}*!\n\n` +
    `Chegou o momento! O horário do seu agendamento (*${hora}*) está iniciando agora na *${filial}* com *${responsavel}*.\n\n` +
    `Desejamos uma ótima entrevista e um excelente trabalho! 🤝✨`
  );
}

function msgExataUsuario(ag, usuarioNome) {
  const candidato = ag.cliente_nome || ag.clienteNome || 'Candidato(a)';
  const hora = ag.horario || '09:00';
  const tel = ag.cliente_telefone || ag.clienteTelefone || '';

  return (
    `🔔 *HORÁRIO DO AGENDAMENTO INICIADO!*\n\n` +
    `Olá, *${usuarioNome}*!\n` +
    `O horário do agendamento com *${candidato}* (*${hora}*) está iniciando agora.\n` +
    (tel ? `📞 *Contato do Candidato:* ${tel}\n` : '') +
    `Bom atendimento! 🚀`
  );
}

/**
 * Envia as mensagens para o candidato e para o usuário
 */
async function enviarParaAmbos(ag, msgCandidato, msgUsuario, etiquetaEtapa) {
  const candidatoTel = ag.cliente_telefone || ag.clienteTelefone;
  const candidatoNome = ag.cliente_nome || ag.clienteNome || 'Candidato';

  // 1. Envio para o Candidato
  if (candidatoTel) {
    try {
      console.log(`[agendamentoLembretes] 📲 Disparando lembrete (${etiquetaEtapa}) para Candidato ${candidatoNome} (${candidatoTel})...`);
      await whatsappService.enviarMensagem(candidatoTel, msgCandidato);
    } catch (errC) {
      console.warn(`[agendamentoLembretes] Aviso ao enviar para candidato (${candidatoTel}):`, errC.message);
    }
  } else {
    console.log(`[agendamentoLembretes] ℹ️ Agendamento #${ag.id} sem telefone de candidato.`);
  }

  // 2. Envio para o Usuário
  try {
    const dadosUsuario = await obterDadosUsuario(ag);
    if (dadosUsuario && dadosUsuario.telefone) {
      // Evita mandar mensagem duplicada se o telefone do usuário for o mesmo do candidato
      const digUser = String(dadosUsuario.telefone).replace(/\D/g, '');
      const digCand = String(candidatoTel || '').replace(/\D/g, '');
      if (digUser !== digCand) {
        console.log(`[agendamentoLembretes] 📲 Disparando lembrete (${etiquetaEtapa}) para Usuário ${dadosUsuario.nome} (${dadosUsuario.telefone})...`);
        await whatsappService.enviarMensagem(dadosUsuario.telefone, msgUsuario);
      }
    }
  } catch (errU) {
    console.warn(`[agendamentoLembretes] Aviso ao enviar para usuário:`, errU.message);
  }
}

/**
 * Disparo imediato quando um agendamento é criado no sistema
 */
export async function dispararLembreteCriacao(agendamento) {
  await ensureReminderColumns();
  try {
    const dadosUsuario = await obterDadosUsuario(agendamento);
    const uNome = dadosUsuario?.nome || 'Usuário';

    const textoCandidato = msgCriacaoCandidato(agendamento);
    const textoUsuario = msgCriacaoUsuario(agendamento, uNome);

    await enviarParaAmbos(agendamento, textoCandidato, textoUsuario, 'Criação Imediata');

    if (agendamento.id) {
      await pool.query('UPDATE agendamentos SET lembrete_criacao_enviado = 1 WHERE id = ?', [agendamento.id]);
    }
    return true;
  } catch (err) {
    console.warn('[agendamentoLembretes] Erro ao disparar lembrete de criação:', err.message);
    return false;
  }
}

/**
 * Processamento periódico em background das etapas de lembrete:
 * - 1 dia antes
 * - 2 horas antes
 * - 10 minutos antes
 * - Na hora exata
 */
export async function processarLembretesAgendamentos() {
  await ensureReminderColumns();

  try {
    // Busca agendamentos ativos dos últimos 2 dias até os próximos 3 dias
    const [rows] = await pool.query(`
      SELECT * FROM agendamentos 
      WHERE status NOT IN ('Concluído', 'Cancelado')
        AND data_agendamento >= DATE_SUB(CURDATE(), INTERVAL 1 DAY)
        AND data_agendamento <= DATE_ADD(CURDATE(), INTERVAL 4 DAY)
      ORDER BY data_agendamento ASC, horario ASC
    `);

    if (!rows || rows.length === 0) return;

    const agora = new Date();

    for (const ag of rows) {
      if (!ag.data_agendamento) continue;

      const dataStr = ag.data_agendamento.toISOString
        ? ag.data_agendamento.toISOString().slice(0, 10)
        : String(ag.data_agendamento).slice(0, 10);

      const horaStr = ag.horario || '09:00';
      const [h, m] = horaStr.split(':').map(Number);
      const [ano, mes, dia] = dataStr.split('-').map(Number);

      // Data e hora do agendamento no relógio local
      const dataHoraAgendamento = new Date(ano, mes - 1, dia, h || 9, m || 0, 0);
      const diffMs = dataHoraAgendamento.getTime() - agora.getTime();
      const diffMinutos = Math.round(diffMs / 60000);

      const dadosUsuario = await obterDadosUsuario(ag);
      const uNome = dadosUsuario?.nome || 'Usuário';

      // 1. Etapa: 1 Dia Antes (entre 26 horas e 2 horas antes)
      if (!ag.lembrete_1dia_enviado && diffMinutos <= 26 * 60 && diffMinutos > 2 * 60) {
        console.log(`[agendamentoLembretes] ⏰ Disparando lembrete de 1 DIA ANTES para Agendamento #${ag.id} (${ag.cliente_nome})`);
        const msgC = msg1DiaCandidato(ag);
        const msgU = msg1DiaUsuario(ag, uNome);
        await enviarParaAmbos(ag, msgC, msgU, '1 Dia Antes');
        await pool.query('UPDATE agendamentos SET lembrete_1dia_enviado = 1 WHERE id = ?', [ag.id]);
        ag.lembrete_1dia_enviado = 1;
      }

      // 2. Etapa: 2 Horas Antes (entre 130 minutos e 15 minutos antes)
      if (!ag.lembrete_2horas_enviado && diffMinutos <= 130 && diffMinutos > 15) {
        console.log(`[agendamentoLembretes] ⏳ Disparando lembrete de 2 HORAS ANTES para Agendamento #${ag.id} (${ag.cliente_nome})`);
        const msgC = msg2HorasCandidato(ag);
        const msgU = msg2HorasUsuario(ag, uNome);
        await enviarParaAmbos(ag, msgC, msgU, '2 Horas Antes');
        await pool.query('UPDATE agendamentos SET lembrete_2horas_enviado = 1 WHERE id = ?', [ag.id]);
        ag.lembrete_2horas_enviado = 1;
      }

      // 3. Etapa: 10 Minutos Antes (entre 12 minutos e 1 minuto antes)
      if (!ag.lembrete_10min_enviado && diffMinutos <= 12 && diffMinutos >= 1) {
        console.log(`[agendamentoLembretes] 🚨 Disparando lembrete de 10 MINUTOS ANTES para Agendamento #${ag.id} (${ag.cliente_nome})`);
        const msgC = msg10MinCandidato(ag);
        const msgU = msg10MinUsuario(ag, uNome);
        await enviarParaAmbos(ag, msgC, msgU, '10 Minutos Antes');
        await pool.query('UPDATE agendamentos SET lembrete_10min_enviado = 1 WHERE id = ?', [ag.id]);
        ag.lembrete_10min_enviado = 1;
      }

      // 4. Etapa: Na Hora Exata (entre 0 minutos e até 30 minutos após o início)
      if (!ag.lembrete_exato_enviado && diffMinutos <= 0 && diffMinutos >= -30) {
        console.log(`[agendamentoLembretes] 🔔 Disparando aviso de HORA EXATA para Agendamento #${ag.id} (${ag.cliente_nome})`);
        const msgC = msgExataCandidato(ag);
        const msgU = msgExataUsuario(ag, uNome);
        await enviarParaAmbos(ag, msgC, msgU, 'Hora Exata');
        await pool.query('UPDATE agendamentos SET lembrete_exato_enviado = 1 WHERE id = ?', [ag.id]);
        ag.lembrete_exato_enviado = 1;
      }
    }
  } catch (err) {
    console.warn('[agendamentoLembretes] Erro durante o processamento de lembretes:', err.message);
  }
}
