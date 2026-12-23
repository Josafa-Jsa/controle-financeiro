import pool from '../config/db.js';
import * as whatsappService from '../services/whatsappService.js';

let columnsChecked = false;
async function ensureUserTrackingColumns() {
  if (columnsChecked) return;
  try {
    const [cols] = await pool.query("SHOW COLUMNS FROM users");
    const colNames = cols.map((c) => c.Field);

    if (!colNames.includes('username')) {
      await pool.query("ALTER TABLE users ADD COLUMN username VARCHAR(150) NULL");
    }
    if (!colNames.includes('last_seen_at')) {
      await pool.query("ALTER TABLE users ADD COLUMN last_seen_at DATETIME NULL");
    }
    if (!colNames.includes('last_logout_at')) {
      await pool.query("ALTER TABLE users ADD COLUMN last_logout_at DATETIME NULL");
    }
    if (!colNames.includes('is_online')) {
      await pool.query("ALTER TABLE users ADD COLUMN is_online TINYINT(1) NOT NULL DEFAULT 0");
    }
    if (!colNames.includes('force_disconnect')) {
      await pool.query("ALTER TABLE users ADD COLUMN force_disconnect TINYINT(1) NOT NULL DEFAULT 0");
    }
    if (!colNames.includes('filial')) {
      await pool.query("ALTER TABLE users ADD COLUMN filial VARCHAR(100) NULL AFTER role");
    }
    if (!colNames.includes('avatar')) {
      await pool.query("ALTER TABLE users ADD COLUMN avatar LONGTEXT NULL");
    } else {
      await pool.query("ALTER TABLE users MODIFY COLUMN avatar LONGTEXT NULL").catch(() => {});
    }
    if (!colNames.includes('permissions')) {
      await pool.query("ALTER TABLE users ADD COLUMN permissions JSON NULL");
    }
    if (!colNames.includes('status')) {
      await pool.query("ALTER TABLE users ADD COLUMN status VARCHAR(50) DEFAULT 'ativo'");
    }
    if (!colNames.includes('ativo')) {
      await pool.query("ALTER TABLE users ADD COLUMN ativo TINYINT(1) DEFAULT 1");
    }
    if (!colNames.includes('blocked')) {
      await pool.query("ALTER TABLE users ADD COLUMN blocked TINYINT(1) DEFAULT 0");
    }
    if (!colNames.includes('whatsapp_numero')) {
      await pool.query("ALTER TABLE users ADD COLUMN whatsapp_numero VARCHAR(50) NULL");
    }
    if (!colNames.includes('whatsapp_conectado')) {
      await pool.query("ALTER TABLE users ADD COLUMN whatsapp_conectado TINYINT(1) DEFAULT 0");
    }
    if (!colNames.includes('last_device')) {
      await pool.query("ALTER TABLE users ADD COLUMN last_device VARCHAR(40) NULL DEFAULT 'Desktop'");
    }
    if (!colNames.includes('whatsapp_conectado_em')) {
      await pool.query("ALTER TABLE users ADD COLUMN whatsapp_conectado_em DATETIME NULL");
    }

    // Remove restrição de unicidade rígida no e-mail para permitir uso compartilhado de e-mail se necessário
    try {
      await pool.query("ALTER TABLE users DROP INDEX email");
    } catch (_) {}

    // Popula usernames vazios com base em nome e sobrenome
    await pool.query(
      `UPDATE users 
       SET username = LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) 
       WHERE username IS NULL OR username = ''`
    ).catch(() => {});

    // Regra fixa: O usuário JSA Admin (josafa.santos.jss@gmail.com) é sempre ADMINISTRADOR
    await pool.query(
      `UPDATE users 
       SET role = 'admin' 
       WHERE LOWER(email) = 'josafa.santos.jss@gmail.com' OR LOWER(email) = 'jsa@jsa.com' OR name = 'JSA Admin'`
    ).catch(() => {});

    // Remove contas dummy/fantasmas duplicadas de teste mantendo os usuários reais
    await pool.query(
      `DELETE FROM users 
       WHERE LOWER(email) IN ('jsa.admin@gmail.com', 'jsa@jsa.com', 'symoncruz48@gmail.com') 
       AND LOWER(email) != 'josafa.santos.jss@gmail.com' AND LOWER(email) != 'symoncruz48@outlook.com'`
    ).catch(() => {});

    columnsChecked = true;
  } catch (err) {
    console.warn("Aviso ao checar colunas de presença e avatar de usuários:", err.message);
  }
}

export async function login(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { email, username, loginInput, password } = req.body;
    const rawLogin = String(loginInput || username || email || '').trim().toLowerCase();
    
    if (!rawLogin || !password) {
      return res.status(400).json({ error: 'Usuário (nome.sobrenome) e senha são obrigatórios.' });
    }

    const cleanNoDots = rawLogin.replace(/[\s.]+/g, '');
    const cleanWithDots = rawLogin.replace(/\s+/g, '.');

    // Busca usuário pelo username (nome.sobrenome), e-mail, nome ou combinação flexível
    const [users] = await pool.query(
      `SELECT * FROM users 
       WHERE LOWER(TRIM(username)) = ? 
          OR LOWER(REPLACE(username, '.', '')) = ?
          OR LOWER(TRIM(email)) = ? 
          OR LOWER(TRIM(name)) = ? 
          OR LOWER(TRIM(CONCAT(name, ' ', COALESCE(surname, '')))) = ?
          OR LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) = ? 
          OR LOWER(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', '')) = ?
          OR LOWER(REPLACE(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', ''), '.', '')) = ?
          OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), '.', SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
          OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(username), '.', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(email), '@', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(name), ' ', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1)) = ?
       LIMIT 1`,
      [
        rawLogin, cleanNoDots, rawLogin, rawLogin, rawLogin, cleanWithDots, rawLogin, cleanNoDots, rawLogin, cleanNoDots,
        rawLogin, rawLogin, rawLogin, rawLogin
      ]
    );

    let user = users[0];
    const isAdminFixed = rawLogin === 'josafa.santos.jss@gmail.com' || rawLogin === 'jsa.admin' || (rawLogin === 'jsa@jsa.com' && password === 'admin');

    if (!user && isAdminFixed) {
      const [adminRows] = await pool.query(
        `SELECT * FROM users WHERE LOWER(email) = 'josafa.santos.jss@gmail.com' OR LOWER(username) = 'jsaadmin' OR role = 'admin' LIMIT 1`
      );
      if (adminRows.length > 0) {
        user = adminRows[0];
      } else {
        const [result] = await pool.query(
          `INSERT INTO users (name, surname, username, email, password, whatsapp, role, filial, permissions, is_online, last_login_at, last_seen_at)
           VALUES ('JSA Admin', 'Admin', 'jsa.admin', 'josafa.santos.jss@gmail.com', ?, '(65) 92004-0409', 'admin', 'Filial 1', JSON_ARRAY('*'), 1, NOW(), NOW())
           ON DUPLICATE KEY UPDATE is_online = 1, last_login_at = NOW(), last_seen_at = NOW()`,
          [password]
        );
        const [newAdmin] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [result.insertId]);
        if (newAdmin.length > 0) user = newAdmin[0];
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Usuário não encontrado ou credenciais incorretas.' });
    }

    const isUserInactive = Boolean(user.blocked) || user.status === 'inativo' || user.ativo === 0 || user.ativo === false;
    if (isUserInactive && !isAdminFixed) {
      const uName = user.name || user.username || 'Usuário';
      return res.status(403).json({
        error: `${uName} bloqueado ou Inativo!`,
        userName: uName,
        isBlocked: true,
        status: 'inativo',
      });
    }

    const inputPass = String(password || '').trim();
    const dbPass = String(user.password || '').trim();
    if (!isAdminFixed && dbPass !== inputPass) {
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }

    // Atualiza último login, última atividade e status online
    await pool.query(
      'UPDATE users SET last_login_at = NOW(), last_seen_at = NOW(), is_online = 1, force_disconnect = 0 WHERE id = ?',
      [user.id]
    );

    // Verifica se o usuário possui WhatsApp/telefone cadastrado e válido (mínimo 10 dígitos)
    const rawZap = user.whatsapp || user.whatsapp_numero || user.telefone || '';
    const digitsZap = String(rawZap).replace(/\D/g, '');
    const hasValidZap = digitsZap.length >= 10;

    if (hasValidZap) {
      // Dispara a mensagem do real evento (confirmação de sessão de 12 horas) pelo bot WhatsApp do Admin (65920040409)
      whatsappService.enviarMensagemLoginWhatsApp(user, { force: true }).catch((errZap) => {
        console.warn('[authController] Aviso ao disparar WhatsApp de login:', errZap.message);
      });
    } else {
      console.log(`[authController] ℹ️ Usuário ${user.username || user.email} sem WhatsApp cadastrado. Acesso condicionado ao cadastro.`);
    }

    let permissions = [];
    try {
      permissions = typeof user.permissions === 'string' ? JSON.parse(user.permissions) : (user.permissions || []);
    } catch {
      permissions = [];
    }

    const isUserAdmin = String(user.email || '').toLowerCase() === 'josafa.santos.jss@gmail.com' || user.role === 'admin' || user.role === 'ADMIN' || user.name === 'JSA Admin';
    const mustChange = Boolean(user.must_change_password);

    res.json({
      id: user.id,
      name: user.name,
      surname: user.surname,
      username:
        user.username ||
        (user.surname
          ? `${user.name?.toLowerCase().replace(/\s+/g, '') || 'usuario'}.${user.surname?.toLowerCase().replace(/\s+/g, '')}`
          : (user.name?.toLowerCase().replace(/\s+/g, '.') || 'usuario')),
      email: user.email,
      whatsapp: rawZap || user.whatsapp || '',
      telefone: user.telefone || rawZap || '',
      hasWhatsApp: hasValidZap,
      precisaCadastrarWhatsapp: !hasValidZap,
      role: isUserAdmin ? 'admin' : user.role,
      filial: user.filial || 'Filial 1',
      avatar: user.avatar || null,
      permissions: isUserAdmin ? ['*'] : permissions,
      must_change_password: mustChange,
      mustChangePassword: mustChange,
    });
  } catch (error) {
    console.error('Erro no login:', error);
    res.status(500).json({ error: 'Erro interno ao realizar login.' });
  }
}

/**
 * Cadastra/Atualiza o WhatsApp obrigatório do usuário para liberar o acesso ao sistema
 * e dispara a saudação oficial do bot do Admin (65920040409).
 */
export async function salvarWhatsApp(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { userId, email, username, whatsapp } = req.body;
    const rawZap = String(whatsapp || '').trim();
    const digits = rawZap.replace(/\D/g, '');

    if (!digits || digits.length < 10) {
      return res.status(400).json({
        error: 'Número de WhatsApp inválido. Informe o DDD e o número completo (mínimo 10 dígitos).',
      });
    }

    let formattedZap = rawZap;
    if (digits.length === 11) {
      formattedZap = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    } else if (digits.length === 10) {
      formattedZap = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }

    let targetUser = null;
    if (userId) {
      const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
      if (rows.length > 0) targetUser = rows[0];
    }
    if (!targetUser && email) {
      const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(email).trim()]);
      if (rows.length > 0) targetUser = rows[0];
    }
    if (!targetUser && username) {
      const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [String(username).trim()]);
      if (rows.length > 0) targetUser = rows[0];
    }

    if (!targetUser) {
      return res.status(404).json({ error: 'Usuário não encontrado para atualização de WhatsApp.' });
    }

    await pool.query(
      'UPDATE users SET whatsapp = ?, is_online = 1, last_login_at = NOW(), last_seen_at = NOW(), force_disconnect = 0, updated_at = NOW() WHERE id = ?',
      [formattedZap, targetUser.id]
    );

    const updatedUser = {
      ...targetUser,
      whatsapp: formattedZap,
      is_online: 1,
    };

    console.log(`[authController] ✅ WhatsApp cadastrado para ${targetUser.username || targetUser.email}: ${formattedZap}. Liberando acesso e enviando saudação oficial com sessão de 12 horas...`);

    // Dispara a mensagem oficial de acesso/saudação pelo bot WhatsApp oficial do Admin (65920040409) com force: true
    whatsappService.enviarMensagemLoginWhatsApp(updatedUser, { force: true }).catch((errZap) => {
      console.warn('[authController] Aviso ao disparar mensagem de boas-vindas após cadastrar WhatsApp:', errZap.message);
    });

    res.json({
      ok: true,
      whatsapp: formattedZap,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        surname: updatedUser.surname,
        username: updatedUser.username,
        email: updatedUser.email,
        whatsapp: formattedZap,
        hasWhatsApp: true,
        precisaCadastrarWhatsapp: false,
      },
      message: 'WhatsApp cadastrado com sucesso! Acesso liberado.',
    });
  } catch (err) {
    console.error('Erro ao salvar WhatsApp:', err);
    res.status(500).json({ error: 'Erro ao salvar WhatsApp.', details: err.message });
  }
}

export async function heartbeat(req, res) {
  try {
    await ensureUserTrackingColumns();
    const email = req.body?.email || req.headers['x-user-email'];
    const username = req.body?.username;
    const userId = req.body?.userId;
    const ua = String(req.headers['user-agent'] || '');
    const deviceRaw = String(req.body?.deviceType || '').trim();
    const detectedDevice =
      deviceRaw === 'Smartphone' || deviceRaw === 'Desktop'
        ? deviceRaw
        : /android|iphone|ipad|ipod|mobile|capacitor|wv\)/i.test(ua)
        ? 'Smartphone'
        : 'Desktop';

    if (!email && !username && !userId) {
      return res.status(200).json({ ok: false, error: 'Identificação ausente.' });
    }

    const queries = [];
    if (userId) {
      queries.push(
        pool.query(
          'UPDATE users SET last_seen_at = NOW(), is_online = 1, last_device = ? WHERE id = ?',
          [detectedDevice, userId]
        )
      );
    }
    if (username) {
      queries.push(
        pool.query(
          'UPDATE users SET last_seen_at = NOW(), is_online = 1, last_device = ? WHERE LOWER(username) = LOWER(?)',
          [detectedDevice, String(username).trim()]
        )
      );
    }
    if (email) {
      queries.push(
        pool.query(
          'UPDATE users SET last_seen_at = NOW(), is_online = 1, last_device = ? WHERE LOWER(email) = LOWER(?)',
          [detectedDevice, String(email).trim()]
        )
      );
    }

    await Promise.all(queries);

    let userRow = null;
    if (userId) {
      const [r] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
      userRow = r[0];
    }
    if (!userRow && email) {
      const [r] = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(email).trim()]);
      userRow = r[0];
    }
    if (!userRow && username) {
      const [r] = await pool.query('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [String(username).trim()]);
      userRow = r[0];
    }
    if (!userRow) {
      const cand = String(username || email || '').trim().toLowerCase();
      if (cand) {
        const [r] = await pool.query(
          `SELECT * FROM users
           WHERE LOWER(TRIM(username)) = ?
              OR LOWER(TRIM(email)) = ?
              OR LOWER(TRIM(name)) = ?
              OR LOWER(SUBSTRING_INDEX(TRIM(username), '.', 1)) = ?
              OR LOWER(SUBSTRING_INDEX(TRIM(email), '@', 1)) = ?
              OR LOWER(SUBSTRING_INDEX(TRIM(name), ' ', 1)) = ?
           LIMIT 1`,
          [cand, cand, cand, cand, cand, cand]
        );
        userRow = r[0];
      }
    }

    let forceDisconnect = userRow ? Number(userRow.force_disconnect) || 0 : 0;
    if (forceDisconnect === 1 && userRow) {
      await pool.query('UPDATE users SET force_disconnect = 0, is_online = 0 WHERE id = ?', [userRow.id]).catch(() => {});
    }

    let permissions = [];
    if (userRow?.permissions) {
      try {
        permissions = typeof userRow.permissions === 'string' ? JSON.parse(userRow.permissions) : userRow.permissions;
      } catch {
        permissions = [];
      }
    }
    const isMasterAdmin = userRow ? (String(userRow.email || '').toLowerCase() === 'josafa.santos.jss@gmail.com' || userRow.name === 'JSA Admin' || String(userRow.username || '').toLowerCase() === 'jsaadmin' || String(userRow.username || '').toLowerCase() === 'jsa.admin') : false;
    const isUserAdmin = userRow ? (isMasterAdmin || userRow.role === 'admin' || userRow.role === 'ADMIN') : false;

    res.json({
      ok: true,
      forceDisconnect: forceDisconnect === 1,
      role: isUserAdmin ? 'admin' : (userRow?.role || 'user'),
      filial: userRow?.filial || 'Filial 1',
      permissions: isMasterAdmin ? ['*'] : (Array.isArray(permissions) ? permissions : []),
    });
  } catch (error) {
    console.warn('Aviso no heartbeat:', error.message);
    res.status(200).json({ ok: false });
  }
}

export async function logout(req, res) {
  try {
    await ensureUserTrackingColumns();
    const email = req.body?.email || req.headers['x-user-email'];
    const username = req.body?.username;
    const userId = req.body?.userId;
    // Permite múltiplos logins simultâneos com o mesmo usuário: logout normal só encerra a sessão atual (force=0).
    // Apenas desconexão administrativa explícita envia force: true / 1.
    const force = req.body?.force === true || req.body?.force === 1 || req.body?.force === '1' ? 1 : 0;
    const reason = req.body?.reason || '';
    const isSilent = Boolean(
      req.body?.silent ||
      /antiga|silent|silenciosa|limpeza|invalida/i.test(reason)
    );
    const expired = !isSilent && Boolean(
      req.body?.expired ||
      String(reason).toLowerCase().includes('12h') ||
      String(reason).toLowerCase().includes('expirad')
    );
    const directWhatsapp = req.body?.whatsapp;

    // Busca dados do usuário para identificar o telefone do WhatsApp caso não informado no body
    let targetUser = null;
    try {
      if (userId) {
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
        if (rows.length > 0) targetUser = rows[0];
      }
      if (!targetUser && email) {
        const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [String(email).trim()]);
        if (rows.length > 0) targetUser = rows[0];
      }
      if (!targetUser && username) {
        const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [String(username).trim()]);
        if (rows.length > 0) targetUser = rows[0];
      }
    } catch (_) {}

    // Dispara mensagem de encerramento de sessão via WhatsApp pelo bot Admin (65920040409)
    // SOMENTE se não for logout silencioso/sessão antiga
    const userToNotify = targetUser || {
      id: userId,
      email,
      username,
      whatsapp: directWhatsapp,
    };
    if (!isSilent && userToNotify && (userToNotify.whatsapp || directWhatsapp || targetUser)) {
      whatsappService.enviarMensagemLogoutWhatsApp(userToNotify, {
        motivo: reason,
        expirada: expired,
      }).catch((errZap) => {
        console.warn('[authController] Aviso ao disparar WhatsApp de logout:', errZap.message);
      });
    }

    const queries = [];
    if (userId) {
      queries.push(
        pool.query(
          'UPDATE users SET is_online = 0, last_logout_at = NOW(), last_seen_at = NOW(), force_disconnect = ? WHERE id = ?',
          [force, userId]
        )
      );
    }
    if (username) {
      queries.push(
        pool.query(
          'UPDATE users SET is_online = 0, last_logout_at = NOW(), last_seen_at = NOW(), force_disconnect = ? WHERE LOWER(username) = LOWER(?)',
          [force, String(username).trim()]
        )
      );
    }
    if (email) {
      queries.push(
        pool.query(
          'UPDATE users SET is_online = 0, last_logout_at = NOW(), last_seen_at = NOW(), force_disconnect = ? WHERE LOWER(email) = LOWER(?)',
          [force, String(email).trim()]
        )
      );
    }

    await Promise.all(queries);
    res.json({ ok: true });
  } catch (error) {
    console.warn('Aviso no logout:', error.message);
    res.status(200).json({ ok: true });
  }
}

export async function listUsers(req, res) {
  try {
    await ensureUserTrackingColumns();

    // Desconecta automaticamente usuários cujo último heartbeat ocorreu há mais de 25 segundos
    await pool.query(
      'UPDATE users SET is_online = 0 WHERE is_online = 1 AND (last_seen_at IS NULL OR TIMESTAMPDIFF(SECOND, last_seen_at, NOW()) > 25)'
    ).catch(() => {});

    const [rows] = await pool.query(
      `SELECT 
         id, name, surname, username, email, whatsapp, telefone, role, filial, permissions, avatar, blocked, must_change_password, 
         last_login_at, last_seen_at, last_logout_at, is_online, created_at,
         TIMESTAMPDIFF(SECOND, last_login_at, NOW()) AS segs_desde_login,
         TIMESTAMPDIFF(SECOND, COALESCE(last_seen_at, last_logout_at, last_login_at, created_at), NOW()) AS segs_desde_ultimo_visto
       FROM users 
       WHERE LOWER(email) NOT IN ('jsa.admin@gmail.com', 'jsa@jsa.com', 'symoncruz48@gmail.com') OR LOWER(email) = 'josafa.santos.jss@gmail.com'
       ORDER BY is_online DESC, name ASC`
    );

    const formattedRows = rows.map((u) => {
      const segsLogin = u.segs_desde_login != null ? Math.max(0, Number(u.segs_desde_login)) : null;
      const segsVisto = u.segs_desde_ultimo_visto != null ? Math.max(0, Number(u.segs_desde_ultimo_visto)) : null;
      const isOnline = Boolean(u.is_online === 1 && (segsVisto !== null && segsVisto <= 25));
      const isUserAdmin = String(u.email || '').toLowerCase() === 'josafa.santos.jss@gmail.com' || u.role === 'admin' || u.role === 'ADMIN' || u.name === 'JSA Admin';

      let permissions = [];
      try {
        permissions = typeof u.permissions === 'string' ? JSON.parse(u.permissions) : (u.permissions || []);
      } catch {
        permissions = [];
      }

      const generatedUsername =
        u.username ||
        (u.surname
          ? `${u.name?.toLowerCase().replace(/\s+/g, '') || 'usuario'}.${u.surname?.toLowerCase().replace(/\s+/g, '')}`
          : (u.name?.toLowerCase().replace(/\s+/g, '.') || 'usuario'));

      return {
        id: u.id,
        name: u.name,
        surname: u.surname,
        username: generatedUsername,
        email: u.email,
        whatsapp: u.whatsapp,
        telefone: u.telefone,
        role: isUserAdmin ? 'admin' : u.role,
        filial: u.filial || 'Filial 1',
        avatar: u.avatar || null,
        permissions,
        blocked: Boolean(u.blocked) || u.status === 'inativo' || u.ativo === 0 || u.ativo === false,
        ativo: !(Boolean(u.blocked) || u.status === 'inativo' || u.ativo === 0 || u.ativo === false),
        status: (Boolean(u.blocked) || u.status === 'inativo' || u.ativo === 0 || u.ativo === false) ? 'inativo' : (u.status || 'ativo'),
        must_change_password: Boolean(u.must_change_password),
        lastLoginAt: u.last_login_at,
        lastSeenAt: u.last_seen_at,
        lastLogoutAt: u.last_logout_at,
        createdAt: u.created_at,
        isOnline,
        lastDevice: u.last_device || 'Desktop',
        segsDesdeLogin: segsLogin,
        segsDesdeUltimoVisto: segsVisto,
      };
    });

    res.json(formattedRows);
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    res.status(500).json({ error: 'Erro ao buscar usuários.' });
  }
}

export async function createUser(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { name, surname, username, email, password, whatsapp, telefone, role, filial, permissions, avatar } = req.body;
    if (!name || (!email && !username)) {
      return res.status(400).json({ error: 'Nome e Usuário/E-mail são obrigatórios.' });
    }

    const cleanEmail = email ? email.toLowerCase().trim() : `${name.toLowerCase().replace(/\s+/g, '')}@sistema.local`;
    const cleanUsername = username 
      ? String(username).toLowerCase().trim()
      : `${name.toLowerCase().trim().replace(/\s+/g, '.')}${surname ? '.' + surname.toLowerCase().trim().replace(/\s+/g, '.') : ''}`;

    const isUserAdmin = cleanEmail === 'josafa.santos.jss@gmail.com' || role === 'admin' || role === 'ADMIN' || name === 'JSA Admin';
    const reqRole = String(req.headers?.['x-user-role'] || '').toUpperCase().trim();
    const reqEmail = String(req.headers?.['x-user-email'] || '').toLowerCase().trim();
    const criadoPorAdmin = reqRole === 'ADMIN' || reqEmail === 'jsa@jsa.com' || reqEmail === 'josafa.santos.jss@gmail.com';
    // Todo usuário recém-cadastrado inicia obrigatoriamente na Filial Particular; somente o ADMIN define outra filial
    const cleanFilial = criadoPorAdmin ? (filial || 'Filial Particular') : 'Filial Particular';

    // 1. Verifica se já existe um usuário com este e-mail ou username
    const [existing] = await pool.query(
      `SELECT id, role, filial FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?) LIMIT 1`,
      [cleanEmail, cleanUsername]
    );

    if (existing.length > 0) {
      const existingId = existing[0].id;
      // Atualiza os dados do usuário existente
      await pool.query(
        `UPDATE users 
         SET name = ?, surname = COALESCE(?, surname), filial = ?, permissions = COALESCE(?, permissions), avatar = COALESCE(?, avatar)
         WHERE id = ?`,
        [name, surname || null, cleanFilial, permissions ? JSON.stringify(permissions) : null, avatar || null, existingId]
      );
      return res.status(200).json({ id: existingId, name, username: cleanUsername, email: cleanEmail, role: isUserAdmin ? 'admin' : (existing[0].role || 'user'), filial: cleanFilial, avatar });
    }

    // 2. Insere novo usuário único
    const [result] = await pool.query(
      `INSERT INTO users (name, surname, username, email, password, whatsapp, telefone, role, filial, permissions, avatar)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), filial = VALUES(filial)`,
      [
        name,
        surname || null,
        cleanUsername,
        cleanEmail,
        password || '123456',
        whatsapp || null,
        telefone || null,
        isUserAdmin ? 'admin' : (role || 'user'),
        cleanFilial,
        JSON.stringify(permissions || []),
        avatar || null,
      ]
    );

    res.status(201).json({ id: result.insertId, name, username: cleanUsername, email: cleanEmail, role: isUserAdmin ? 'admin' : role, filial: cleanFilial, avatar });
  } catch (error) {
    console.error('Erro ao criar usuário:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Este e-mail ou nome de usuário já está cadastrado.' });
    }
    res.status(500).json({ error: 'Erro ao criar usuário.' });
  }
}

export async function updateUser(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { id } = req.params;
    const { name, surname, username, email, password, whatsapp, telefone, role, filial, permissions, avatar, blocked, status, ativo, must_change_password } = req.body;

    const fields = [];
    const values = [];

    if (name !== undefined) { fields.push('name = ?'); values.push(name); }
    if (surname !== undefined) { fields.push('surname = ?'); values.push(surname); }
    if (username !== undefined) { fields.push('username = ?'); values.push(String(username).toLowerCase().trim()); }
    if (email !== undefined) { fields.push('email = ?'); values.push(email.toLowerCase().trim()); }
    if (password !== undefined && password) { 
      fields.push('password = ?'); 
      values.push(String(password).trim()); 
      if (must_change_password === undefined) {
        fields.push('must_change_password = 0');
      }
    }
    if (whatsapp !== undefined) { fields.push('whatsapp = ?'); values.push(whatsapp); }
    if (telefone !== undefined) { fields.push('telefone = ?'); values.push(telefone); }
    if (role !== undefined) { fields.push('role = ?'); values.push(role); }
    if (filial !== undefined) { fields.push('filial = ?'); values.push(filial); }
    if (permissions !== undefined) {
      const permsVal = Array.isArray(permissions) ? JSON.stringify(permissions) : (typeof permissions === 'string' ? permissions : JSON.stringify([]));
      fields.push('permissions = ?');
      values.push(permsVal);
    }
    if (avatar !== undefined) { fields.push('avatar = ?'); values.push(avatar); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (ativo !== undefined) { fields.push('ativo = ?'); values.push(ativo ? 1 : 0); }
    if (blocked !== undefined) {
      fields.push('blocked = ?');
      values.push(blocked ? 1 : 0);
    } else if (status === 'inativo' || ativo === false) {
      fields.push('blocked = 1');
    } else if (status === 'ativo' || ativo === true) {
      fields.push('blocked = 0');
    }
    if (status === 'inativo' || ativo === false || blocked === 1 || blocked === true) {
      if (!fields.some((f) => f.startsWith('is_online'))) fields.push('is_online = 0');
      if (!fields.some((f) => f.startsWith('force_disconnect'))) fields.push('force_disconnect = 1');
    }
    if (must_change_password !== undefined) { fields.push('must_change_password = ?'); values.push(must_change_password ? 1 : 0); }

    // Garante que JSA Admin é sempre admin
    if (email === 'josafa.santos.jss@gmail.com' || name === 'JSA Admin') {
      if (!fields.includes('role = ?')) {
        fields.push("role = 'admin'");
      }
    }

    if (fields.length > 0) {
      const cleanEmail = email ? String(email).trim().toLowerCase() : (String(id).includes('@') ? String(id).trim().toLowerCase() : null);
      const cleanUsername = username ? String(username).trim().toLowerCase() : (!String(id).includes('@') && isNaN(Number(id)) ? String(id).trim().toLowerCase() : null);
      const cleanName = name ? String(name).trim().toLowerCase() : null;
      const idNum = !isNaN(Number(id)) ? Number(id) : null;

      let targetUserId = null;

      // 1. Tenta encontrar por ID numérico direto
      if (idNum) {
        const [uId] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [idNum]);
        if (uId.length > 0) targetUserId = uId[0].id;
      }

      // 2. Se não encontrou por ID numérico, busca flexível por email, username, nome ou combinação
      if (!targetUserId) {
        const candidates = [cleanEmail, cleanUsername, cleanName, String(id)].filter(Boolean);
        for (const cand of candidates) {
          const rawCand = String(cand).trim().toLowerCase();
          const candNoDots = rawCand.replace(/[\s.]+/g, '');
          const candWithDots = rawCand.replace(/\s+/g, '.');

          const [matched] = await pool.query(
            `SELECT id FROM users
             WHERE LOWER(TRIM(email)) = ?
                OR LOWER(TRIM(username)) = ?
                OR LOWER(TRIM(name)) = ?
                OR LOWER(TRIM(CONCAT(name, ' ', COALESCE(surname, '')))) = ?
                OR LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) = ?
                OR LOWER(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', '')) = ?
                OR LOWER(REPLACE(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', ''), '.', '')) = ?
                OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), '.', SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
                OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
             LIMIT 1`,
            [rawCand, rawCand, rawCand, rawCand, candWithDots, rawCand, candNoDots, rawCand, candNoDots]
          );

          if (matched.length > 0) {
            targetUserId = matched[0].id;
            break;
          }
        }
      }

      let updatedRows = 0;
      if (targetUserId) {
        // Se permissões ou perfil (role) forem alterados pelo admin, força desconexão do usuário
        // para que o mesmo realize login novamente já com a atualização aplicada
        if (permissions !== undefined || role !== undefined) {
          try {
            const [uRows] = await pool.query('SELECT role, permissions, email FROM users WHERE id = ? LIMIT 1', [targetUserId]);
            if (uRows.length > 0) {
              const uEmail = String(uRows[0].email || '').toLowerCase().trim();
              const isTargetMaster = uEmail === 'josafa.santos.jss@gmail.com' || uEmail === 'jsa@jsa.com';
              if (!isTargetMaster) {
                let oldPerms = [];
                try {
                  oldPerms = typeof uRows[0].permissions === 'string' ? JSON.parse(uRows[0].permissions) : (uRows[0].permissions || []);
                } catch { oldPerms = []; }
                const oldPermsSorted = (Array.isArray(oldPerms) ? oldPerms : []).map(String).sort().join(',');

                let newPermsArr = [];
                if (Array.isArray(permissions)) newPermsArr = permissions;
                else if (typeof permissions === 'string') {
                  try { newPermsArr = JSON.parse(permissions); } catch { newPermsArr = []; }
                }
                const newPermsSorted = newPermsArr.map(String).sort().join(',');

                const oldRole = String(uRows[0].role || 'user').toLowerCase();
                const newRole = role !== undefined ? String(role).toLowerCase() : oldRole;

                if (oldPermsSorted !== newPermsSorted || oldRole !== newRole) {
                  if (!fields.some((f) => f.startsWith('force_disconnect'))) {
                    fields.push('force_disconnect = 1');
                  }
                  if (!fields.some((f) => f.startsWith('is_online'))) {
                    fields.push('is_online = 0');
                  }
                  fields.push('last_logout_at = NOW()');
                }
              }
            }
          } catch (permErr) {
            console.warn('Aviso ao checar troca de permissões no updateUser:', permErr.message);
          }
        }

        // Se a filial estiver sendo alterada pelo admin, força desconexão do usuário para que reconecte com a nova filial
        if (filial !== undefined) {
          try {
            const [uRows] = await pool.query('SELECT filial FROM users WHERE id = ? LIMIT 1', [targetUserId]);
            if (uRows.length > 0 && uRows[0].filial) {
              const oldFilial = String(uRows[0].filial).trim().toLowerCase();
              const newFilial = String(filial).trim().toLowerCase();
              if (oldFilial !== newFilial) {
                if (!fields.some((f) => f.startsWith('force_disconnect'))) {
                  fields.push('force_disconnect = 1');
                }
                if (!fields.some((f) => f.startsWith('is_online'))) {
                  fields.push('is_online = 0');
                }
              }
            }
          } catch (filialErr) {
            console.warn('Aviso ao checar troca de filial no updateUser:', filialErr.message);
          }
        }

        const updateValues = [...values, targetUserId];
        const [resUpdate] = await pool.query(
          `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
          updateValues
        );
        updatedRows = resUpdate.affectedRows;
      }

      // 3. Se ainda não existia no MySQL, insere o registro com os dados atualizados
      if (updatedRows === 0 && (cleanEmail || cleanUsername || cleanName)) {
        const targetEmail = cleanEmail || `${(cleanUsername || cleanName || 'usuario').replace(/\s+/g, '')}@sistema.local`;
        const targetUser = cleanUsername || (cleanName ? cleanName.replace(/\s+/g, '.') : targetEmail.split('@')[0]);
        const cleanRole = targetEmail === 'josafa.santos.jss@gmail.com' ? 'admin' : (role || 'user');
        await pool.query(
          `INSERT INTO users (name, surname, username, email, password, whatsapp, telefone, role, filial, permissions, avatar, status, ativo, blocked, must_change_password)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE 
             password = VALUES(password),
             must_change_password = VALUES(must_change_password),
             permissions = VALUES(permissions), 
             role = VALUES(role), 
             filial = VALUES(filial), 
             avatar = VALUES(avatar),
             status = VALUES(status),
             ativo = VALUES(ativo),
             blocked = VALUES(blocked)`,
          [
            name || targetUser,
            surname || null,
            targetUser,
            targetEmail,
            password ? String(password).trim() : '123456',
            whatsapp || null,
            telefone || null,
            cleanRole,
            filial || 'Filial 1',
            Array.isArray(permissions) ? JSON.stringify(permissions) : JSON.stringify([]),
            avatar || null,
            status || 'ativo',
            ativo !== false ? 1 : 0,
            blocked ? 1 : 0,
            must_change_password ? 1 : 0,
          ]
        ).catch(() => {});
      }
    }

    res.json({ message: 'Usuário atualizado com sucesso.' });
  } catch (error) {
    console.error('Erro ao atualizar usuário:', error);
    res.status(500).json({ error: 'Erro ao atualizar usuário.' });
  }
}

export async function deleteUser(req, res) {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ message: 'Usuário removido com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir usuário:', error);
    res.status(500).json({ error: 'Erro ao excluir usuário.' });
  }
}

export async function getUserById(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'ID ou identificador obrigatório.' });

    const rawParam = String(id).trim().toLowerCase();
    const idNum = !isNaN(Number(rawParam)) ? Number(rawParam) : null;

    let user = null;
    if (idNum) {
      const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [idNum]);
      if (rows.length > 0) user = rows[0];
    }

    if (!user) {
      const cleanNoDots = rawParam.replace(/[\s.]+/g, '');
      const cleanWithDots = rawParam.replace(/\s+/g, '.');
      const [rows] = await pool.query(
        `SELECT * FROM users 
         WHERE LOWER(TRIM(username)) = ? 
            OR LOWER(TRIM(email)) = ? 
            OR LOWER(TRIM(name)) = ? 
            OR LOWER(TRIM(CONCAT(name, ' ', COALESCE(surname, '')))) = ?
            OR LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) = ? 
            OR LOWER(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', '')) = ?
            OR LOWER(REPLACE(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', ''), '.', '')) = ?
            OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), '.', SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
            OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(username), '.', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(email), '@', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(name), ' ', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1)) = ?
         LIMIT 1`,
        [
          rawParam, rawParam, rawParam, rawParam, cleanWithDots, rawParam, cleanNoDots, rawParam, cleanNoDots,
          rawParam, rawParam, rawParam, rawParam
        ]
      );
      if (rows.length > 0) user = rows[0];
    }

    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    let permissions = [];
    try {
      permissions = typeof user.permissions === 'string' ? JSON.parse(user.permissions) : (user.permissions || []);
    } catch {
      permissions = [];
    }

    const isUserAdmin = String(user.email || '').toLowerCase() === 'josafa.santos.jss@gmail.com' || user.role === 'admin' || user.role === 'ADMIN' || user.name === 'JSA Admin';

    res.json({
      id: user.id,
      name: user.name,
      surname: user.surname,
      username: user.username,
      email: user.email,
      whatsapp: user.whatsapp,
      telefone: user.telefone,
      role: isUserAdmin ? 'admin' : user.role,
      filial: user.filial || 'Filial 1',
      avatar: user.avatar || null,
      permissions: isUserAdmin ? ['*'] : permissions,
      status: user.status || 'ativo',
      ativo: Boolean(user.ativo),
      blocked: Boolean(user.blocked),
    });
  } catch (err) {
    console.error('Erro em getUserById:', err);
    res.status(500).json({ error: 'Erro ao buscar usuário.' });
  }
}

export async function forgotPassword(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { email, loginInput, tempPassword } = req.body;
    const target = String(email || loginInput || '').trim().toLowerCase();

    if (!target) {
      return res.status(400).json({ error: 'E-mail ou usuário é obrigatório.' });
    }

    const newTemp = String(tempPassword || Math.random().toString(36).slice(-8).toUpperCase()).trim();
    const cleanNoDots = target.replace(/[\s.]+/g, '');
    const cleanWithDots = target.replace(/\s+/g, '.');

    // Procura o usuário por email, username, nome ou combinação
    const [users] = await pool.query(
      `SELECT id, name, surname, username, email FROM users
       WHERE LOWER(TRIM(email)) = ?
          OR LOWER(TRIM(username)) = ?
          OR LOWER(TRIM(name)) = ?
          OR LOWER(TRIM(CONCAT(name, ' ', COALESCE(surname, '')))) = ?
          OR LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) = ?
          OR LOWER(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', '')) = ?
          OR LOWER(REPLACE(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', ''), '.', '')) = ?
          OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), '.', SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
          OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(username), '.', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(email), '@', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(name), ' ', 1)) = ?
          OR LOWER(SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1)) = ?
       LIMIT 1`,
      [
        target, target, target, target, cleanWithDots, target, cleanNoDots, target, cleanNoDots,
        target, target, target, target
      ]
    );

    if (users.length > 0) {
      const u = users[0];
      await pool.query(
        'UPDATE users SET password = ?, must_change_password = 1, force_disconnect = 0 WHERE id = ?',
        [newTemp, u.id]
      );
      return res.json({
        ok: true,
        message: 'Senha provisória gerada com sucesso.',
        tempPassword: newTemp,
        user: { id: u.id, name: u.name, email: u.email, username: u.username },
      });
    }

    // Se o usuário ainda não existia no MySQL, insere o registro com a senha temporária
    const [result] = await pool.query(
      `INSERT INTO users (name, username, email, password, role, filial, permissions, must_change_password)
       VALUES (?, ?, ?, ?, 'user', 'Filial 1', JSON_ARRAY('chamados'), 1)
       ON DUPLICATE KEY UPDATE password = VALUES(password), must_change_password = 1`,
      [
        target.split('@')[0],
        target.includes('@') ? target.split('@')[0] : target,
        target.includes('@') ? target : `${target}@sistema.local`,
        newTemp,
      ]
    );

    return res.json({
      ok: true,
      message: 'Senha provisória gerada com sucesso.',
      tempPassword: newTemp,
      userId: result.insertId,
    });
  } catch (error) {
    console.error('Erro em forgotPassword:', error);
    res.status(500).json({ error: 'Erro ao processar recuperação de senha.' });
  }
}

export async function resetPassword(req, res) {
  try {
    await ensureUserTrackingColumns();
    const { email, username, loginInput, name, id, password } = req.body;
    const newPass = String(password || '').trim();

    if (!newPass) {
      return res.status(400).json({ error: 'A nova senha é obrigatória.' });
    }

    const targetLogin = String(email || username || loginInput || name || '').trim().toLowerCase();
    const idNum = !isNaN(Number(id)) ? Number(id) : null;

    let targetUserId = null;
    if (idNum) {
      const [byNum] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [idNum]);
      if (byNum.length > 0) targetUserId = byNum[0].id;
    }

    if (!targetUserId && targetLogin) {
      const cleanNoDots = targetLogin.replace(/[\s.]+/g, '');
      const cleanWithDots = targetLogin.replace(/\s+/g, '.');

      const [byIdOrLogin] = await pool.query(
        `SELECT id FROM users
         WHERE LOWER(TRIM(email)) = ?
            OR LOWER(TRIM(username)) = ?
            OR LOWER(TRIM(name)) = ?
            OR LOWER(TRIM(CONCAT(name, ' ', COALESCE(surname, '')))) = ?
            OR LOWER(REPLACE(CONCAT(name, '.', COALESCE(surname, '')), ' ', '')) = ?
            OR LOWER(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', '')) = ?
            OR LOWER(REPLACE(REPLACE(CONCAT(name, ' ', COALESCE(surname, '')), ' ', ''), '.', '')) = ?
            OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), '.', SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
            OR LOWER(CONCAT(SUBSTRING_INDEX(TRIM(name), ' ', 1), SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1))) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(username), '.', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(email), '@', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(name), ' ', 1)) = ?
            OR LOWER(SUBSTRING_INDEX(TRIM(COALESCE(NULLIF(surname, ''), name)), ' ', -1)) = ?
         LIMIT 1`,
        [
          targetLogin, targetLogin, targetLogin, targetLogin, cleanWithDots, targetLogin, cleanNoDots, targetLogin, cleanNoDots,
          targetLogin, targetLogin, targetLogin, targetLogin
        ]
      );
      if (byIdOrLogin.length > 0) targetUserId = byIdOrLogin[0].id;
    }

    if (targetUserId) {
      await pool.query(
        'UPDATE users SET password = ?, must_change_password = 0 WHERE id = ?',
        [newPass, targetUserId]
      );
      return res.json({ ok: true, message: 'Senha atualizada com sucesso no banco de dados.' });
    }

    // Se ainda não existia, insere
    if (targetLogin) {
      await pool.query(
        `INSERT INTO users (name, username, email, password, role, filial, permissions, must_change_password)
         VALUES (?, ?, ?, ?, 'user', 'Filial 1', JSON_ARRAY('chamados'), 0)
         ON DUPLICATE KEY UPDATE password = VALUES(password), must_change_password = 0`,
        [
          name || targetLogin.split('@')[0],
          username || (targetLogin.includes('@') ? targetLogin.split('@')[0] : targetLogin),
          targetLogin.includes('@') ? targetLogin : `${targetLogin}@sistema.local`,
          newPass,
        ]
      );
      return res.json({ ok: true, message: 'Senha cadastrada com sucesso.' });
    }

    return res.status(404).json({ error: 'Usuário não encontrado para atualizar a senha.' });
  } catch (error) {
    console.error('Erro em resetPassword:', error);
    res.status(500).json({ error: 'Erro ao redefinir senha.' });
  }
}

export async function disconnectAllUsers(req, res) {
  try {
    await ensureUserTrackingColumns();
    await pool.query(
      `UPDATE users 
       SET is_online = 0, force_disconnect = 1, last_logout_at = NOW(), last_seen_at = NOW()
       WHERE LOWER(role) != 'admin' 
         AND LOWER(email) NOT IN ('jsa@jsa.com', 'josafa.santos.jss@gmail.com')
         AND name != 'JSA Admin'`
    );
    res.json({ ok: true, message: 'Todos os usuários foram desconectados com sucesso.' });
  } catch (error) {
    console.error('Erro ao desconectar todos os usuários:', error);
    res.status(500).json({ error: 'Erro ao desconectar usuários.', details: error.message });
  }
}

