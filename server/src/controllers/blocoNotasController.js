// server/src/controllers/blocoNotasController.js
import pool from '../config/db.js';

let tabelaGarantida = false;

async function garantirTabelaBlocoNotas() {
  if (tabelaGarantida) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bloco_notas (
      id VARCHAR(120) PRIMARY KEY,
      titulo VARCHAR(255) NOT NULL,
      conteudo LONGTEXT NOT NULL,
      gravidade VARCHAR(40) NOT NULL DEFAULT 'mediana',
      cor VARCHAR(32) NOT NULL DEFAULT '#f59e0b',
      fixada TINYINT(1) NOT NULL DEFAULT 0,
      filial VARCHAR(120) DEFAULT '',
      usuario_nome VARCHAR(180) DEFAULT '',
      usuario_email VARCHAR(180) DEFAULT '',
      compartilhado_com LONGTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_bloco_notas_email (usuario_email),
      INDEX idx_bloco_notas_gravidade (gravidade)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaGarantida = true;
}

export async function listarBlocoNotas(req, res) {
  try {
    await garantirTabelaBlocoNotas();
    const role = String(req.headers['x-user-role'] || '').toUpperCase();
    const emailHeader = String(req.headers['x-user-email'] || '').trim().toLowerCase();
    const isAdminReq = role === 'ADMIN';

    let rows;
    if (isAdminReq) {
      [rows] = await pool.query(
        'SELECT * FROM bloco_notas ORDER BY fixada DESC, updated_at DESC LIMIT 1000'
      );
    } else if (emailHeader) {
      [rows] = await pool.query(
        `SELECT * FROM bloco_notas
         WHERE LOWER(usuario_email) = ?
            OR LOWER(COALESCE(compartilhado_com, '')) LIKE ?
         ORDER BY fixada DESC, updated_at DESC LIMIT 1000`,
        [emailHeader, `%${emailHeader}%`]
      );
    } else {
      rows = [];
    }

    const itens = rows.map((r) => {
      let comp = [];
      try {
        comp = JSON.parse(r.compartilhado_com || '[]');
        if (!Array.isArray(comp)) comp = [];
      } catch {
        comp = [];
      }
      return {
        id: r.id,
        titulo: r.titulo,
        conteudo: r.conteudo,
        gravidade: r.gravidade || 'mediana',
        cor: r.cor || '#f59e0b',
        fixada: Boolean(r.fixada),
        filial: r.filial || '',
        usuarioNome: r.usuario_nome || '',
        usuarioEmail: r.usuario_email || '',
        compartilhadoCom: comp,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });

    return res.json(itens);
  } catch (err) {
    console.error('❌ [BlocoNotas] Erro ao listar:', err);
    return res.status(500).json({ error: 'Erro ao listar anotações.' });
  }
}

export async function salvarBlocoNota(req, res) {
  try {
    await garantirTabelaBlocoNotas();
    const body = req.body || {};
    const id = String(body.id || `nota_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const titulo = String(body.titulo || 'Sem título').trim().slice(0, 255);
    const conteudo = String(body.conteudo || '');
    const gravidade = String(body.gravidade || 'mediana').slice(0, 40);
    const cor = String(body.cor || '#f59e0b').slice(0, 32);
    const fixada = body.fixada ? 1 : 0;
    const filial = String(body.filial || req.headers['x-user-filial'] || '').trim().slice(0, 120);
    const usuarioNome = String(body.usuarioNome || req.headers['x-user-name'] || '').slice(0, 180);
    const usuarioEmail = String(body.usuarioEmail || req.headers['x-user-email'] || '').trim().toLowerCase().slice(0, 180);
    const compartilhadoCom = Array.isArray(body.compartilhadoCom) ? body.compartilhadoCom : [];

    await pool.query(
      `INSERT INTO bloco_notas
        (id, titulo, conteudo, gravidade, cor, fixada, filial, usuario_nome, usuario_email, compartilhado_com)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         titulo = VALUES(titulo),
         conteudo = VALUES(conteudo),
         gravidade = VALUES(gravidade),
         cor = VALUES(cor),
         fixada = VALUES(fixada),
         compartilhado_com = VALUES(compartilhado_com)`,
      [
        id,
        titulo,
        conteudo,
        gravidade,
        cor,
        fixada,
        filial,
        usuarioNome,
        usuarioEmail,
        JSON.stringify(compartilhadoCom),
      ]
    );

    return res.status(201).json({
      id,
      titulo,
      conteudo,
      gravidade,
      cor,
      fixada: Boolean(fixada),
      filial,
      usuarioNome,
      usuarioEmail,
      compartilhadoCom,
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('❌ [BlocoNotas] Erro ao salvar:', err);
    return res.status(500).json({ error: 'Erro ao salvar anotação.' });
  }
}

export async function excluirBlocoNota(req, res) {
  try {
    await garantirTabelaBlocoNotas();
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
    await pool.query('DELETE FROM bloco_notas WHERE id = ?', [id]);
    return res.json({ ok: true, id });
  } catch (err) {
    console.error('❌ [BlocoNotas] Erro ao excluir:', err);
    return res.status(500).json({ error: 'Erro ao excluir anotação.' });
  }
}
