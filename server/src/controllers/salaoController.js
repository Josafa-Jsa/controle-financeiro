import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SALOES_FILE = path.resolve(__dirname, '../../data/catalogo_saloes.json');

function normalizarTexto(txt) {
  if (!txt) return '';
  return String(txt)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function normalizarTelefone(tel) {
  if (!tel) return '';
  return String(tel).replace(/\D/g, '');
}

function carregarSaloes() {
  try {
    if (fs.existsSync(SALOES_FILE)) {
      const raw = fs.readFileSync(SALOES_FILE, 'utf8');
      const data = JSON.parse(raw);
      if (Array.isArray(data) && data.length > 0) return data;
    }
  } catch (err) {
    console.error('Erro ao ler catalogo_saloes.json:', err);
  }

  // Padrão com salão principal e salão da Cristina
  return [
    {
      id: 'salao_principal',
      nome: 'JSA Studio & Spa de Beleza',
      slogan: 'Realçando sua beleza natural com tecnologia e sofisticação',
      responsavel: 'Josafá Santos',
      cidade: 'Tangará da Serra - MT',
      telefone: '(66) 99654-1120',
      whatsapp: '(66) 99654-1120',
      cnpj: '12.345.678/0001-90',
      email: 'contato@salao.com.br',
      criadoPor: 'admin',
      criadoEm: '2026-01-01T00:00:00.000Z',
      membros: ['admin', '1', 'josafa', 'jsa'],
      ramosAtivos: ['cilios', 'esmaltacao', 'cabelo', 'barbearia', 'botox', 'spa'],
      ramoPrincipal: 'cilios',
      fotoEstabelecimento: null,
    },
    {
      id: 'salao_studio_cristina_candido',
      nome: 'STUDIO CRISCANDIDOLASH',
      slogan: 'Realçando sua beleza natural com sofisticação e excelência',
      responsavel: 'Cristina Candido',
      cidade: 'Tangará da Serra - MT',
      endereco: 'Av. Ismael José do Nascimento n 970-W Jd. Santa Lúcia',
      telefone: '(65) 99623-0943',
      whatsapp: '(65) 99623-0943',
      cnpj: '020.652.801-90',
      cpf: '020.652.801-90',
      email: 'cristinacandido2014@gmail.com',
      chavePix: '020.652.801-90',
      criadoPor: 'admin',
      criadoEm: '2026-11-27T00:00:00.000Z',
      membros: [
        'cristina',
        'cristina candido',
        'cristina cândido',
        'cristina cândido cândido',
        'cristinacandido',
        'cristina.candido',
        'cristinacandido2014@gmail.com',
        '(65) 99623-0943',
        '65996230943',
        '996230943',
      ],
      ramosAtivos: ['cilios'],
      ramoPrincipal: 'cilios',
      fotoEstabelecimento: null,
    },
  ];
}

function salvarSaloesArquivo(saloes) {
  try {
    const dir = path.dirname(SALOES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SALOES_FILE, JSON.stringify(saloes, null, 2), 'utf8');
  } catch (err) {
    console.error('Erro ao salvar catalogo_saloes.json:', err);
  }
}

export function listSaloes(req, res) {
  const saloes = carregarSaloes();
  return res.json({ success: true, saloes });
}

export function saveSaloes(req, res) {
  const { saloes } = req.body;
  if (!Array.isArray(saloes) || saloes.length === 0) {
    return res.status(400).json({ success: false, error: 'Lista de salões inválida' });
  }

  const existentes = carregarSaloes();
  const mapaNovos = new Map(saloes.map((s) => [s.id, s]));

  const listaFinal = saloes.map((s) => ({
    ...s,
    atualizadoEm: s.atualizadoEm || new Date().toISOString(),
  }));

  // Preserva outros salões existentes que não tenham vindo no payload
  existentes.forEach((e) => {
    if (!mapaNovos.has(e.id)) {
      listaFinal.push(e);
    }
  });

  salvarSaloesArquivo(listaFinal);
  return res.json({ success: true, saloes: listaFinal });
}

export function atualizarSalao(req, res) {
  const { salaoId, campos } = req.body;
  if (!salaoId || !campos) {
    return res.status(400).json({ success: false, error: 'salaoId e campos são obrigatórios' });
  }

  const saloes = carregarSaloes();
  const idx = saloes.findIndex((s) => s.id === salaoId);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Salão não encontrado' });
  }

  saloes[idx] = {
    ...saloes[idx],
    ...campos,
    atualizadoEm: new Date().toISOString(),
  };

  salvarSaloesArquivo(saloes);
  return res.json({ success: true, salao: saloes[idx], saloes });
}

export function vincularUsuario(req, res) {
  const { salaoId, userKey, dadosUsuario } = req.body;
  if (!salaoId || !userKey) {
    return res.status(400).json({ success: false, error: 'salaoId e userKey são obrigatórios' });
  }

  const saloes = carregarSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (!salao) {
    return res.status(404).json({ success: false, error: 'Salão não encontrado' });
  }

  if (!Array.isArray(salao.membros)) salao.membros = [];
  const keyNorm = String(userKey).trim().toLowerCase();
  if (!salao.membros.includes(keyNorm)) {
    salao.membros.push(keyNorm);
  }

  if (dadosUsuario) {
    const nomeNorm = normalizarTexto(dadosUsuario.name || dadosUsuario.nome);
    const telNorm = normalizarTelefone(dadosUsuario.whatsapp || dadosUsuario.telefone);
    const emailNorm = String(dadosUsuario.email || '').trim().toLowerCase();
    [nomeNorm, telNorm, emailNorm].forEach((k) => {
      if (k && !salao.membros.includes(k)) salao.membros.push(k);
    });
  }

  salvarSaloesArquivo(saloes);
  return res.json({ success: true, salao });
}

export function getSalaoUsuario(req, res) {
  const { userKey, name, whatsapp, email } = req.query;
  const saloes = carregarSaloes();

  const uKey = String(userKey || '').trim().toLowerCase();
  const uName = normalizarTexto(name);
  const uTel = normalizarTelefone(whatsapp);
  const uEmail = String(email || '').trim().toLowerCase();

  // Verifica se o usuário tem vínculo com algum salão
  for (const s of saloes) {
    const membrosLower = Array.isArray(s.membros)
      ? s.membros.map((m) => String(m).trim().toLowerCase())
      : [];

    if (uKey && membrosLower.includes(uKey)) return res.json({ success: true, salao: s });
    if (uEmail && membrosLower.includes(uEmail)) return res.json({ success: true, salao: s });
    if (uTel && membrosLower.some((m) => normalizarTelefone(m) === uTel)) return res.json({ success: true, salao: s });

    const respNorm = normalizarTexto(s.responsavel);
    const nomeNorm = normalizarTexto(s.nome);

    if (uName && respNorm && (uName === respNorm || uName.includes(respNorm) || respNorm.includes(uName))) {
      return res.json({ success: true, salao: s });
    }
    if (uName && nomeNorm && (nomeNorm.includes(uName) || uName.includes(nomeNorm))) {
      return res.json({ success: true, salao: s });
    }
  }

  return res.json({ success: true, salao: null });
}

// =========================================================================
// AGENDAMENTOS COMPARTILHADOS POR SALÃO (MySQL + fallback JSON)
// Todos os usuários vinculados ao mesmo salão veem todos os agendamentos
// =========================================================================
const AGENDAMENTOS_SALAO_FILE = path.resolve(__dirname, '../../data/salao_agendamentos.json');
let tabelaSalaoAgdGarantida = false;

async function garantirTabelaSalaoAgendamentos() {
  if (tabelaSalaoAgdGarantida) return true;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS salao_agendamentos (
        id VARCHAR(120) PRIMARY KEY,
        salao_id VARCHAR(120) NOT NULL,
        payload_json LONGTEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_salao_agd_salao (salao_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    tabelaSalaoAgdGarantida = true;
    return true;
  } catch {
    return false;
  }
}

function lerAgdArquivo() {
  try {
    if (fs.existsSync(AGENDAMENTOS_SALAO_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AGENDAMENTOS_SALAO_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function salvarAgdArquivo(mapa) {
  try {
    const dir = path.dirname(AGENDAMENTOS_SALAO_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(AGENDAMENTOS_SALAO_FILE, JSON.stringify(mapa, null, 2), 'utf8');
  } catch {}
}

export async function listarAgendamentosSalao(req, res) {
  const salaoId = String(req.params.salaoId || 'salao_principal').trim();
  const dbOk = await garantirTabelaSalaoAgendamentos();
  if (dbOk) {
    try {
      const [rows] = await pool.query(
        'SELECT id, payload_json FROM salao_agendamentos WHERE salao_id = ? ORDER BY updated_at DESC LIMIT 2000',
        [salaoId]
      );
      const lista = rows.map((r) => {
        try {
          return { ...JSON.parse(r.payload_json || '{}'), id: r.id, salaoId };
        } catch {
          return { id: r.id, salaoId };
        }
      });
      return res.json({ success: true, agendamentos: lista });
    } catch (err) {
      console.warn('[SalaoAgd] Fallback arquivo ao listar:', err.message);
    }
  }
  const mapa = lerAgdArquivo();
  return res.json({ success: true, agendamentos: Array.isArray(mapa[salaoId]) ? mapa[salaoId] : [] });
}

export async function salvarAgendamentoSalao(req, res) {
  const salaoId = String(req.params.salaoId || req.body?.salaoId || 'salao_principal').trim();
  const itens = Array.isArray(req.body?.agendamentos)
    ? req.body.agendamentos
    : req.body && typeof req.body === 'object'
    ? [req.body]
    : [];

  if (itens.length === 0) {
    return res.status(400).json({ success: false, error: 'Agendamento inválido.' });
  }

  const normalizados = itens.map((it) => ({
    ...it,
    id: String(it.id || `AGD-${Date.now()}-${Math.floor(Math.random() * 1000)}`),
    salaoId,
    atualizadoEm: new Date().toISOString(),
  }));

  const dbOk = await garantirTabelaSalaoAgendamentos();
  if (dbOk) {
    try {
      for (const item of normalizados) {
        await pool.query(
          `INSERT INTO salao_agendamentos (id, salao_id, payload_json)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE salao_id = VALUES(salao_id), payload_json = VALUES(payload_json)`,
          [item.id, salaoId, JSON.stringify(item)]
        );
      }
      return res.status(201).json({ success: true, agendamento: normalizados[0], agendamentos: normalizados });
    } catch (err) {
      console.warn('[SalaoAgd] Fallback arquivo ao salvar:', err.message);
    }
  }

  const mapa = lerAgdArquivo();
  const atual = Array.isArray(mapa[salaoId]) ? mapa[salaoId] : [];
  const byId = new Map(atual.map((a) => [a.id, a]));
  normalizados.forEach((n) => byId.set(n.id, n));
  mapa[salaoId] = Array.from(byId.values());
  salvarAgdArquivo(mapa);
  return res.status(201).json({ success: true, agendamento: normalizados[0], agendamentos: normalizados });
}

export async function excluirAgendamentoSalao(req, res) {
  const salaoId = String(req.params.salaoId || 'salao_principal').trim();
  const id = String(req.params.id || '').trim();
  if (!id) return res.status(400).json({ success: false, error: 'ID obrigatório.' });

  const dbOk = await garantirTabelaSalaoAgendamentos();
  if (dbOk) {
    try {
      await pool.query('DELETE FROM salao_agendamentos WHERE id = ? AND salao_id = ?', [id, salaoId]);
      return res.json({ success: true, id });
    } catch (err) {
      console.warn('[SalaoAgd] Fallback arquivo ao excluir:', err.message);
    }
  }

  const mapa = lerAgdArquivo();
  if (Array.isArray(mapa[salaoId])) {
    mapa[salaoId] = mapa[salaoId].filter((a) => a.id !== id);
    salvarAgdArquivo(mapa);
  }
  return res.json({ success: true, id });
}
