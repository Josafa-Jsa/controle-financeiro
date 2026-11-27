import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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
