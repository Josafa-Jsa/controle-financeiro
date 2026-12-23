// server/src/controllers/agroController.js
import pool from '../config/db.js';

let tabelaGarantida = false;

async function garantirTabelaAgro() {
  if (tabelaGarantida) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jsa_agro_registros (
      id VARCHAR(120) PRIMARY KEY,
      modulo VARCHAR(80) NOT NULL,
      subtopico VARCHAR(80) NOT NULL,
      filial VARCHAR(120) DEFAULT 'Fazendas',
      payload_json LONGTEXT NOT NULL,
      usuario_nome VARCHAR(180) DEFAULT '',
      usuario_email VARCHAR(180) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_agro_modulo (modulo),
      INDEX idx_agro_subtopico (subtopico),
      INDEX idx_agro_filial (filial)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaGarantida = true;
}

export async function listarAgro(req, res) {
  try {
    await garantirTabelaAgro();
    const role = String(req.headers['x-user-role'] || '').toUpperCase();
    const emailHeader = String(req.headers['x-user-email'] || '').trim().toLowerCase();
    const filialHeader = String(req.headers['x-user-filial'] || '').trim();
    const isAdminReq = role === 'ADMIN';
    const isTodasFiliais =
      filialHeader.toLowerCase().includes('todas') ||
      String(req.query.todasFiliais || '').toLowerCase() === 'true';

    let rows;
    if (isAdminReq || isTodasFiliais) {
      [rows] = await pool.query(
        'SELECT id, modulo, subtopico, filial, payload_json, usuario_nome, usuario_email, created_at, updated_at FROM jsa_agro_registros ORDER BY updated_at DESC LIMIT 3000'
      );
    } else if (emailHeader || filialHeader) {
      [rows] = await pool.query(
        `SELECT id, modulo, subtopico, filial, payload_json, usuario_nome, usuario_email, created_at, updated_at
         FROM jsa_agro_registros
         WHERE LOWER(usuario_email) = ?
            OR subtopico = 'permissoes_usuario'
            OR filial = ?
            OR filial = ''
            OR filial IS NULL
         ORDER BY updated_at DESC LIMIT 3000`,
        [emailHeader, filialHeader]
      );
    } else {
      rows = [];
    }

    const itens = rows.map((r) => {
      let parsed = {};
      try {
        parsed = JSON.parse(r.payload_json || '{}');
      } catch {}
      return {
        ...parsed,
        id: r.id,
        modulo: r.modulo || parsed.modulo || '',
        subtopico: r.subtopico || parsed.subtopico || '',
        filial: r.filial || parsed.filial || '',
        usuarioNome: parsed.usuarioNome || r.usuario_nome || '',
        usuarioEmail: parsed.usuarioEmail || r.usuario_email || '',
        createdAt: parsed.createdAt || r.created_at,
        updatedAt: parsed.updatedAt || r.updated_at,
      };
    });

    return res.json(itens);
  } catch (err) {
    console.error('❌ [JSA-AGRO] Erro ao listar registros:', err);
    return res.status(500).json({ error: 'Erro ao listar registros do JSA-AGRO.' });
  }
}

export async function salvarRegistroAgro(req, res) {
  try {
    await garantirTabelaAgro();
    const body = req.body || {};
    const id = String(body.id || `agro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const modulo = String(body.modulo || 'geral').slice(0, 80);
    const subtopico = String(body.subtopico || 'geral').slice(0, 80);
    const filial = String(body.filial || req.headers['x-user-filial'] || 'Fazendas').trim().slice(0, 120);
    const usuarioNome = String(body.usuarioNome || req.headers['x-user-name'] || '').slice(0, 180);
    const usuarioEmail = String(body.usuarioEmail || req.headers['x-user-email'] || '').slice(0, 180);

    const payloadFinal = {
      ...body,
      id,
      modulo,
      subtopico,
      filial,
      usuarioNome,
      usuarioEmail,
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await pool.query(
      `INSERT INTO jsa_agro_registros (id, modulo, subtopico, filial, payload_json, usuario_nome, usuario_email)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         modulo = VALUES(modulo),
         subtopico = VALUES(subtopico),
         filial = VALUES(filial),
         payload_json = VALUES(payload_json),
         usuario_nome = VALUES(usuario_nome),
         usuario_email = VALUES(usuario_email)`,
      [id, modulo, subtopico, filial, JSON.stringify(payloadFinal), usuarioNome, usuarioEmail]
    );

    return res.status(201).json(payloadFinal);
  } catch (err) {
    console.error('❌ [JSA-AGRO] Erro ao salvar registro:', err);
    return res.status(500).json({ error: 'Erro ao salvar registro do JSA-AGRO.' });
  }
}

export async function excluirRegistroAgro(req, res) {
  try {
    await garantirTabelaAgro();
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'ID obrigatório para exclusão.' });
    }
    await pool.query('DELETE FROM jsa_agro_registros WHERE id = ?', [id]);
    return res.json({ ok: true, id });
  } catch (err) {
    console.error('❌ [JSA-AGRO] Erro ao excluir registro:', err);
    return res.status(500).json({ error: 'Erro ao excluir registro do JSA-AGRO.' });
  }
}
