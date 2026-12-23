// server/src/controllers/pecuariaController.js
import pool from '../config/db.js';

let tabelaGarantida = false;

async function garantirTabelaPecuaria() {
  if (tabelaGarantida) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pecuaria_registros (
      id VARCHAR(120) PRIMARY KEY,
      tipo VARCHAR(40) NOT NULL,
      filial VARCHAR(120) DEFAULT 'Fazendas',
      payload_json LONGTEXT NOT NULL,
      usuario_nome VARCHAR(180) DEFAULT '',
      usuario_email VARCHAR(180) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_pecuaria_tipo (tipo),
      INDEX idx_pecuaria_filial (filial)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaGarantida = true;
}

export async function listarPecuaria(req, res) {
  try {
    await garantirTabelaPecuaria();
    const role = String(req.headers['x-user-role'] || '').toUpperCase();
    const emailHeader = String(req.headers['x-user-email'] || '').trim().toLowerCase();
    const filialHeader = String(req.headers['x-user-filial'] || '').trim();
    const isAdminReq = role === 'ADMIN';

    let rows;
    if (isAdminReq) {
      // ADMIN visualiza todos os registros de todos os usuários e filiais
      [rows] = await pool.query(
        'SELECT id, tipo, filial, payload_json, usuario_nome, usuario_email, created_at, updated_at FROM pecuaria_registros ORDER BY updated_at DESC LIMIT 2000'
      );
    } else if (emailHeader) {
      // GESTOR e PEÃO da mesma filial compartilham 100% dos registros inseridos por ambos
      [rows] = await pool.query(
        `SELECT id, tipo, filial, payload_json, usuario_nome, usuario_email, created_at, updated_at
         FROM pecuaria_registros
         WHERE LOWER(usuario_email) = ?
            OR (tipo = 'usuario_perfil' AND LOWER(payload_json) LIKE ?)
            OR (
              tipo <> 'usuario_perfil'
              AND (filial = ? OR filial = '' OR filial IS NULL OR LOWER(payload_json) LIKE '%"compartilhado":true%')
            )
         ORDER BY updated_at DESC LIMIT 2000`,
        [emailHeader, `%${emailHeader}%`, filialHeader]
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
        tipo: r.tipo,
        filial: r.filial || parsed.filial || '',
        usuarioNome: parsed.usuarioNome || r.usuario_nome || '',
        usuarioEmail: parsed.usuarioEmail || r.usuario_email || '',
        createdAt: parsed.createdAt || r.created_at,
        updatedAt: parsed.updatedAt || r.updated_at,
      };
    });

    return res.json(itens);
  } catch (err) {
    console.error('❌ [Pecuaria] Erro ao listar registros:', err);
    return res.status(500).json({ error: 'Erro ao listar registros da pecuária.' });
  }
}

export async function salvarRegistroPecuaria(req, res) {
  try {
    await garantirTabelaPecuaria();
    const body = req.body || {};
    const id = String(body.id || `pec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const tipo = String(body.tipo || 'geral').slice(0, 40);
    const filial = String(body.filial || req.headers['x-user-filial'] || 'Fazendas').trim().slice(0, 120);
    const usuarioNome = String(body.usuarioNome || req.headers['x-user-name'] || '').slice(0, 180);
    const usuarioEmail = String(body.usuarioEmail || req.headers['x-user-email'] || '').slice(0, 180);

    const payloadFinal = {
      ...body,
      id,
      tipo,
      filial,
      usuarioNome,
      usuarioEmail,
      updatedAt: new Date().toISOString(),
    };

    await pool.query(
      `INSERT INTO pecuaria_registros (id, tipo, filial, payload_json, usuario_nome, usuario_email)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         tipo = VALUES(tipo),
         filial = VALUES(filial),
         payload_json = VALUES(payload_json),
         usuario_nome = VALUES(usuario_nome),
         usuario_email = VALUES(usuario_email)`,
      [id, tipo, filial, JSON.stringify(payloadFinal), usuarioNome, usuarioEmail]
    );

    return res.status(201).json(payloadFinal);
  } catch (err) {
    console.error('❌ [Pecuaria] Erro ao salvar registro:', err);
    return res.status(500).json({ error: 'Erro ao salvar registro da pecuária.' });
  }
}

export async function excluirRegistroPecuaria(req, res) {
  try {
    await garantirTabelaPecuaria();
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
    await pool.query('DELETE FROM pecuaria_registros WHERE id = ?', [id]);
    return res.json({ ok: true, id });
  } catch (err) {
    console.error('❌ [Pecuaria] Erro ao excluir registro:', err);
    return res.status(500).json({ error: 'Erro ao excluir registro da pecuária.' });
  }
}
