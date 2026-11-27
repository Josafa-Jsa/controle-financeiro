import pool from '../config/db.js';
import { ensureLogsTable, registrarLogSistema } from '../services/logService.js';

export async function listLogs(req, res) {
  try {
    await ensureLogsTable();

    const [rows] = await pool.query(`
      SELECT 
        l.id,
        l.user_id AS userId,
        COALESCE(l.user_name, u.name, 'Usuário do Sistema') AS userName,
        COALESCE(l.user_email, u.email, 'sem_email@sistema.com') AS userEmail,
        COALESCE(l.user_login, u.username, 'usuario') AS userLogin,
        COALESCE(l.filial, u.filial, 'Filial 1') AS filial,
        COALESCE(l.modulo, l.type, 'Sistema') AS modulo,
        COALESCE(l.tela, l.screen, 'Geral') AS tela,
        COALESCE(l.acao, 'Ação') AS acao,
        COALESCE(l.descricao, l.title) AS descricao,
        l.type,
        l.title,
        l.screen,
        l.details,
        l.ip,
        l.dispositivo,
        l.created_at AS createdAt
      FROM app_logs l
      LEFT JOIN users u ON l.user_id = u.id OR (l.user_email IS NOT NULL AND LOWER(l.user_email) = LOWER(u.email))
      ORDER BY l.created_at DESC
      LIMIT 2000
    `);

    const logs = rows.map((l) => {
      let parsedDetails = l.details;
      if (typeof l.details === 'string') {
        try {
          parsedDetails = JSON.parse(l.details);
        } catch {
          parsedDetails = l.details;
        }
      }
      return {
        id: l.id,
        userId: l.userId,
        userName: l.userName,
        userEmail: l.userEmail,
        userLogin: l.userLogin,
        filial: l.filial,
        modulo: l.modulo,
        tela: l.tela,
        acao: l.acao,
        title: l.title,
        descricao: l.descricao,
        type: l.modulo || l.type || 'Sistema',
        screen: l.tela || l.screen || 'Geral',
        details: parsedDetails,
        ip: l.ip,
        dispositivo: l.dispositivo,
        ts: l.createdAt,
        formattedDate: new Date(l.createdAt).toLocaleString('pt-BR'),
        createdAt: l.createdAt,
      };
    });

    res.json(logs);
  } catch (error) {
    console.error('Erro ao listar logs:', error);
    res.status(500).json({ error: 'Erro ao buscar logs.', details: error.message });
  }
}

export async function createLog(req, res) {
  try {
    const {
      userId,
      userName,
      userEmail,
      userLogin,
      filial,
      modulo,
      tela,
      acao,
      title,
      descricao,
      type,
      screen,
      details,
      ip,
      dispositivo,
    } = req.body || {};

    const tituloFinal = title || descricao || `${acao || 'Ação'} em ${tela || screen || 'Sistema'}`;
    const descFinal = descricao || title || tituloFinal;
    const moduloFinal = modulo || type || 'Sistema';
    const telaFinal = tela || screen || 'Geral';
    const acaoFinal = acao || 'Ação';

    const result = await registrarLogSistema({
      req,
      userId,
      userName,
      userEmail,
      userLogin,
      filial,
      modulo: moduloFinal,
      tela: telaFinal,
      acao: acaoFinal,
      title: tituloFinal,
      descricao: descFinal,
      details,
      ip,
      dispositivo,
    });

    if (!result.ok) {
      return res.status(500).json({ error: 'Erro ao registrar log.', details: result.error });
    }

    res.status(201).json({ id: result.id, ok: true });
  } catch (error) {
    console.error('Erro ao registrar log:', error);
    res.status(500).json({ error: 'Erro ao registrar log.' });
  }
}

export async function clearAllLogs(req, res) {
  try {
    await pool.query('TRUNCATE TABLE app_logs');
    res.json({ ok: true, message: 'Todos os logs foram apagados com sucesso.' });
  } catch (error) {
    console.error('Erro ao limpar logs:', error);
    res.status(500).json({ error: 'Erro ao limpar logs.', details: error.message });
  }
}
