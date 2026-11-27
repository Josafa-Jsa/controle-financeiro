// server/src/controllers/tecnicoController.js
import pool from '../config/db.js';

let tableCreated = false;

// Seed inicial em memória
let memoryTecnicos = [
  {
    id: 'tec-1',
    nome: 'Carlos Eduardo',
    especialidade: 'Redes / Fibra Óptica & Infraestrutura',
    telefone: '(11) 98765-4321',
    email: 'carlos.eduardo@jsa.com.br',
    cpf: '123.456.789-01',
    status: 'Ativo',
    filial: 'Todas',
    observacoes: 'Certificação Mikrotik MTCNA, NR-10 e NR-35.',
    criadoEm: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'tec-2',
    nome: 'Marcos Vinicius',
    especialidade: 'CFTV & Segurança Eletrônica',
    telefone: '(11) 97654-3210',
    email: 'marcos.vinicius@jsa.com.br',
    cpf: '234.567.890-12',
    status: 'Ativo',
    filial: 'Filial 1',
    observacoes: 'Especialista em câmeras IP Hikvision e Intelbras.',
    criadoEm: '2026-01-12T09:30:00.000Z',
  },
  {
    id: 'tec-3',
    nome: 'Roberto Souza',
    especialidade: 'Suporte Técnico N1/N2 & Hardware',
    telefone: '(11) 96543-2109',
    email: 'roberto.souza@jsa.com.br',
    cpf: '345.678.901-23',
    status: 'Ativo',
    filial: 'Filial 2',
    observacoes: 'Manutenção de computadores, impressoras e PDVs.',
    criadoEm: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'tec-4',
    nome: 'Equipe Suporte JSA',
    especialidade: 'Atendimento Geral & Plantão Emergencial',
    telefone: '(11) 95432-1098',
    email: 'suporte@jsa.com.br',
    cpf: '',
    status: 'Ativo',
    filial: 'Todas',
    observacoes: 'Equipe de plantão e revezamento.',
    criadoEm: '2026-01-01T00:00:00.000Z',
  },
];

async function ensureTable() {
  if (tableCreated) return;
  if (!pool) return;

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tecnicos (
        id VARCHAR(60) PRIMARY KEY,
        nome VARCHAR(150) NOT NULL,
        especialidade VARCHAR(150) NULL,
        telefone VARCHAR(50) NULL,
        email VARCHAR(150) NULL,
        cpf VARCHAR(30) NULL,
        status VARCHAR(50) DEFAULT 'Ativo',
        filial VARCHAR(100) NULL,
        observacoes TEXT NULL,
        foto LONGTEXT NULL,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_tec_nome (nome),
        INDEX idx_tec_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Verifica se já existem registros, caso vazio insere sementes iniciais
    const [rows] = await pool.query('SELECT COUNT(*) as total FROM tecnicos');
    if (rows && rows[0] && rows[0].total === 0) {
      for (const t of memoryTecnicos) {
        await pool.query(
          `INSERT INTO tecnicos (id, nome, especialidade, telefone, email, cpf, status, filial, observacoes, criado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [t.id, t.nome, t.especialidade, t.telefone, t.email, t.cpf, t.status, t.filial, t.observacoes, new Date(t.criadoEm)]
        );
      }
    }

    tableCreated = true;
  } catch (err) {
    console.error('[Tecnicos] Erro ao criar tabela tecnicos:', err.message);
  }
}

function mapRowToTecnico(r) {
  return {
    id: r.id,
    nome: r.nome,
    especialidade: r.especialidade || '',
    telefone: r.telefone || '',
    email: r.email || '',
    cpf: r.cpf || '',
    status: r.status || 'Ativo',
    filial: r.filial || 'Todas',
    observacoes: r.observacoes || '',
    foto: r.foto || null,
    criadoEm: r.criado_em ? new Date(r.criado_em).toISOString() : null,
    atualizadoEm: r.atualizado_em ? new Date(r.atualizado_em).toISOString() : null,
  };
}

export async function listTecnicos(req, res) {
  try {
    await ensureTable();

    if (pool) {
      const [rows] = await pool.query('SELECT * FROM tecnicos ORDER BY status = "Ativo" DESC, nome ASC');
      return res.json(rows.map(mapRowToTecnico));
    }

    return res.json(memoryTecnicos);
  } catch (err) {
    console.error('[Tecnicos] Erro ao listar técnicos:', err);
    return res.json(memoryTecnicos);
  }
}

export async function createTecnico(req, res) {
  try {
    await ensureTable();
    const {
      id = `tec-${Date.now()}`,
      nome,
      especialidade = '',
      telefone = '',
      email = '',
      cpf = '',
      status = 'Ativo',
      filial = 'Todas',
      observacoes = '',
      foto = null,
    } = req.body;

    if (!nome || !nome.trim()) {
      return res.status(400).json({ error: 'O nome do técnico é obrigatório.' });
    }

    const novoTecnico = {
      id,
      nome: nome.trim(),
      especialidade: especialidade.trim(),
      telefone: telefone.trim(),
      email: email.trim(),
      cpf: cpf.trim(),
      status,
      filial,
      observacoes: observacoes.trim(),
      foto,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    };

    if (pool) {
      await pool.query(
        `INSERT INTO tecnicos (id, nome, especialidade, telefone, email, cpf, status, filial, observacoes, foto, criado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          novoTecnico.id,
          novoTecnico.nome,
          novoTecnico.especialidade,
          novoTecnico.telefone,
          novoTecnico.email,
          novoTecnico.cpf,
          novoTecnico.status,
          novoTecnico.filial,
          novoTecnico.observacoes,
          novoTecnico.foto,
        ]
      );
    } else {
      memoryTecnicos.unshift(novoTecnico);
    }

    return res.status(201).json(novoTecnico);
  } catch (err) {
    console.error('[Tecnicos] Erro ao criar técnico:', err);
    return res.status(500).json({ error: 'Erro ao salvar técnico no banco de dados.' });
  }
}

export async function updateTecnico(req, res) {
  try {
    await ensureTable();
    const { id } = req.params;
    const {
      nome,
      especialidade = '',
      telefone = '',
      email = '',
      cpf = '',
      status = 'Ativo',
      filial = 'Todas',
      observacoes = '',
      foto = null,
    } = req.body;

    if (!nome || !nome.trim()) {
      return res.status(400).json({ error: 'O nome do técnico é obrigatório.' });
    }

    if (pool) {
      const [rows] = await pool.query('SELECT * FROM tecnicos WHERE id = ?', [id]);
      if (!rows.length) {
        return res.status(404).json({ error: 'Técnico não encontrado.' });
      }

      await pool.query(
        `UPDATE tecnicos
         SET nome=?, especialidade=?, telefone=?, email=?, cpf=?, status=?, filial=?, observacoes=?, foto=COALESCE(?, foto), atualizado_em=NOW()
         WHERE id=?`,
        [nome.trim(), especialidade.trim(), telefone.trim(), email.trim(), cpf.trim(), status, filial, observacoes.trim(), foto, id]
      );

      const [updated] = await pool.query('SELECT * FROM tecnicos WHERE id = ?', [id]);
      return res.json(mapRowToTecnico(updated[0]));
    } else {
      const idx = memoryTecnicos.findIndex((t) => t.id === id);
      if (idx === -1) {
        return res.status(404).json({ error: 'Técnico não encontrado.' });
      }
      memoryTecnicos[idx] = {
        ...memoryTecnicos[idx],
        nome: nome.trim(),
        especialidade: especialidade.trim(),
        telefone: telefone.trim(),
        email: email.trim(),
        cpf: cpf.trim(),
        status,
        filial,
        observacoes: observacoes.trim(),
        foto: foto !== undefined ? foto : memoryTecnicos[idx].foto,
        atualizadoEm: new Date().toISOString(),
      };
      return res.json(memoryTecnicos[idx]);
    }
  } catch (err) {
    console.error('[Tecnicos] Erro ao atualizar técnico:', err);
    return res.status(500).json({ error: 'Erro ao atualizar técnico no banco de dados.' });
  }
}

export async function deleteTecnico(req, res) {
  try {
    await ensureTable();
    const { id } = req.params;

    if (pool) {
      const [result] = await pool.query('DELETE FROM tecnicos WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Técnico não encontrado.' });
      }
    } else {
      const idx = memoryTecnicos.findIndex((t) => t.id === id);
      if (idx === -1) {
        return res.status(404).json({ error: 'Técnico não encontrado.' });
      }
      memoryTecnicos.splice(idx, 1);
    }

    return res.json({ success: true, message: 'Técnico excluído com sucesso.' });
  } catch (err) {
    console.error('[Tecnicos] Erro ao excluir técnico:', err);
    return res.status(500).json({ error: 'Erro ao excluir técnico no banco de dados.' });
  }
}
