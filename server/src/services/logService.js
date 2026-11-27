// server/src/services/logService.js
import pool from '../config/db.js';

let tableChecked = false;

/**
 * Garante que a tabela app_logs possua todas as colunas da nova arquitetura de auditoria
 */
export async function ensureLogsTable() {
  if (tableChecked) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        user_name VARCHAR(255) NULL,
        user_email VARCHAR(255) NULL,
        user_login VARCHAR(100) NULL,
        filial VARCHAR(100) NULL DEFAULT 'Filial 1',
        modulo VARCHAR(100) NULL DEFAULT 'Sistema',
        tela VARCHAR(100) NULL DEFAULT 'Geral',
        acao VARCHAR(100) NULL DEFAULT 'Ação',
        title VARCHAR(255) NOT NULL,
        descricao TEXT NULL,
        screen VARCHAR(100) NULL,
        type VARCHAR(100) DEFAULT 'Sistema',
        details LONGTEXT NULL,
        ip VARCHAR(45) NULL,
        dispositivo VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_logs_modulo (modulo),
        INDEX idx_logs_tela (tela),
        INDEX idx_logs_filial (filial),
        INDEX idx_logs_acao (acao),
        INDEX idx_logs_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [cols] = await pool.query('SHOW COLUMNS FROM app_logs');
    const existing = cols.map((c) => c.Field);

    const novasColunas = [
      { nome: 'user_name', tipo: 'VARCHAR(255) NULL' },
      { nome: 'user_email', tipo: 'VARCHAR(255) NULL' },
      { nome: 'user_login', tipo: 'VARCHAR(100) NULL' },
      { nome: 'filial', tipo: "VARCHAR(100) NULL DEFAULT 'Filial 1'" },
      { nome: 'modulo', tipo: "VARCHAR(100) NULL DEFAULT 'Sistema'" },
      { nome: 'tela', tipo: "VARCHAR(100) NULL DEFAULT 'Geral'" },
      { nome: 'acao', tipo: "VARCHAR(100) NULL DEFAULT 'Ação'" },
      { nome: 'descricao', tipo: 'TEXT NULL' },
      { nome: 'ip', tipo: 'VARCHAR(45) NULL' },
      { nome: 'dispositivo', tipo: 'VARCHAR(255) NULL' },
    ];

    for (const c of novasColunas) {
      if (!existing.includes(c.nome)) {
        try {
          await pool.query(`ALTER TABLE app_logs ADD COLUMN \`${c.nome}\` ${c.tipo}`);
        } catch (_) {}
      }
    }

    tableChecked = true;
  } catch (err) {
    console.warn('Aviso ao inicializar estrutura de app_logs:', err.message);
  }
}

/**
 * Registra um evento no log do sistema (MySQL) de forma assíncrona e resiliente
 */
export async function registrarLogSistema({
  req = null,
  userId = null,
  userName = null,
  userEmail = null,
  userLogin = null,
  filial = null,
  modulo = 'Sistema',
  tela = 'Geral',
  acao = 'Ação',
  title = '',
  descricao = '',
  details = null,
  ip = null,
  dispositivo = null,
} = {}) {
  try {
    await ensureLogsTable();

    // Extrai IP e Dispositivo se req estiver presente
    let clientIp = ip;
    let clientAgent = dispositivo;

    if (req) {
      if (!clientIp) {
        clientIp =
          req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
          req.socket?.remoteAddress ||
          req.ip ||
          '127.0.0.1';
      }
      if (!clientAgent) {
        clientAgent = req.headers['user-agent'] || 'Web Client';
      }
      if (!userEmail && req.user?.email) userEmail = req.user.email;
      if (!userName && req.user?.name) userName = req.user.name;
      if (!userId && req.user?.id) userId = req.user.id;
      if (!userLogin && req.user?.username) userLogin = req.user.username;
      if (!filial && req.user?.filial) filial = req.user.filial;
    }

    // Fallback de título e descrição
    const tituloFinal = title || `${acao} em ${tela}`;
    const descFinal = descricao || tituloFinal;
    const moduloFinal = modulo || 'Sistema';
    const telaFinal = tela || 'Geral';
    const acaoFinal = acao || 'Ação';
    const filialFinal = filial || 'Filial 1';

    let strDetails = null;
    if (details !== null && details !== undefined) {
      strDetails = typeof details === 'object' ? JSON.stringify(details) : String(details);
    }

    const sql = `
      INSERT INTO app_logs (
        user_id, user_name, user_email, user_login, filial,
        modulo, tela, acao, title, descricao, screen, type,
        details, ip, dispositivo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      userId || null,
      userName || 'Usuário do Sistema',
      userEmail || 'sem_email@sistema.com',
      userLogin || null,
      filialFinal,
      moduloFinal,
      telaFinal,
      acaoFinal,
      tituloFinal,
      descFinal,
      telaFinal,
      moduloFinal,
      strDetails,
      clientIp ? String(clientIp).slice(0, 45) : null,
      clientAgent ? String(clientAgent).slice(0, 255) : null,
    ];

    const [result] = await pool.query(sql, params);
    return { ok: true, id: result.insertId };
  } catch (error) {
    console.warn('[logService] Falha ao registrar log:', error.message);
    return { ok: false, error: error.message };
  }
}
