// server/src/controllers/admissaoController.js
import pool from '../config/db.js';
import crypto from 'crypto';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Diretório seguro para armazenamento dos documentos de admissão
const uploadsAdmissoesDir = path.resolve(__dirname, '../../uploads/admissoes');
if (!fs.existsSync(uploadsAdmissoesDir)) {
  fs.mkdirSync(uploadsAdmissoesDir, { recursive: true });
}

// -------------------------------------------------------------
// Configuração do Multer com Validação Estrita de MimeType e Tamanho
// -------------------------------------------------------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsAdmissoesDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const cleanExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.bin';
    const uuid = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
    const safeName = `doc_${Date.now()}_${uuid}${cleanExt}`;
    cb(null, safeName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
  ];
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

  if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Tipo de arquivo não permitido. Apenas imagens (JPG, PNG, WEBP) e documentos PDF são aceitos.'), false);
  }
};

export const uploadAdmissaoMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // Limite de 20MB por documento
  },
});

// -------------------------------------------------------------
// Garantir a Existência das Tabelas no Banco de Dados MySQL
// -------------------------------------------------------------
let tabelasCriadas = false;
export async function checarTabelasAdmissao() {
  if (tabelasCriadas) return;
  try {
    // 1. Tabela Principal de Admissões / Candidatos
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admissoes (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        token VARCHAR(64) NOT NULL UNIQUE,
        nome_candidato VARCHAR(255) NOT NULL,
        email_candidato VARCHAR(255) NULL,
        telefone_candidato VARCHAR(50) NULL,
        cpf VARCHAR(30) NULL,
        rg VARCHAR(30) NULL,
        data_nascimento DATE NULL,
        cargo_pretendido VARCHAR(150) NULL,
        setor_pretendido VARCHAR(150) NULL,
        filial VARCHAR(150) NULL DEFAULT 'Matriz',
        status VARCHAR(50) NOT NULL DEFAULT 'pendente_envio',
        expira_em DATETIME NOT NULL,
        finalizado_em DATETIME NULL,
        dados_pessoais_json LONGTEXT NULL,
        observacoes_rh TEXT NULL,
        criado_por VARCHAR(150) NULL,
        origem_agendamento_id BIGINT NULL,
        agendamento_protocolo VARCHAR(50) NULL,
        candidato_apto TINYINT(1) DEFAULT 0,
        contrato_firmado_em DATETIME NULL,
        contrato_firmado_por VARCHAR(150) NULL,
        observacoes_contrato TEXT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admissoes_token (token),
        INDEX idx_admissoes_status (status),
        INDEX idx_admissoes_origem_agd (origem_agendamento_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Tabela de Documentos Anexados
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admissoes_documentos (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        admissao_id BIGINT NOT NULL,
        tipo_documento VARCHAR(60) NOT NULL,
        nome_arquivo_original VARCHAR(255) NOT NULL,
        nome_arquivo_salvo VARCHAR(255) NOT NULL,
        caminho_arquivo VARCHAR(500) NOT NULL,
        mimetype VARCHAR(100) NOT NULL,
        tamanho_bytes BIGINT NOT NULL,
        status VARCHAR(40) NOT NULL DEFAULT 'pendente',
        motivo_recusa TEXT NULL,
        revisado_por VARCHAR(150) NULL,
        revisado_em DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_doc_admissao (admissao_id),
        INDEX idx_doc_tipo (tipo_documento)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Tabela de Histórico e Auditoria de Status
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admissoes_historico_status (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        admissao_id BIGINT NOT NULL,
        status_anterior VARCHAR(50) NULL,
        status_novo VARCHAR(50) NOT NULL,
        descricao TEXT NULL,
        autor VARCHAR(150) NULL DEFAULT 'Sistema',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_hist_admissao (admissao_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migração de colunas na tabela admissoes se já existir
    const colunasAdmissao = [
      { nome: 'origem_agendamento_id', tipo: 'BIGINT NULL' },
      { nome: 'agendamento_protocolo', tipo: 'VARCHAR(50) NULL' },
      { nome: 'candidato_apto', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'contrato_firmado_em', tipo: 'DATETIME NULL' },
      { nome: 'contrato_firmado_por', tipo: 'VARCHAR(150) NULL' },
      { nome: 'observacoes_contrato', tipo: 'TEXT NULL' },
    ];
    for (const col of colunasAdmissao) {
      try {
        await pool.query(`ALTER TABLE admissoes ADD COLUMN \`${col.nome}\` ${col.tipo}`);
      } catch (_) {}
    }

    tabelasCriadas = true;
  } catch (err) {
    console.error('❌ Erro ao criar/verificar tabelas de admissão digital:', err.message);
  }
}

// -------------------------------------------------------------
// ROTAS DE API PÚBLICAS (Para o Candidato com Token)
// -------------------------------------------------------------

/**
 * GET /api/admissao/public/candidato/:token
 * Valida o token e retorna os dados para o formulário do candidato
 */
export async function getAdmissaoPorToken(req, res) {
  try {
    await checarTabelasAdmissao();
    const { token } = req.params;

    if (!token || token.length < 16) {
      return res.status(400).json({ error: 'Token de admissão inválido.' });
    }

    const [rows] = await pool.query(
      `SELECT * FROM admissoes WHERE token = ? LIMIT 1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Convite de admissão não encontrado ou inexistente.' });
    }

    const adm = rows[0];
    const agora = new Date();
    const expiraEm = new Date(adm.expira_em);

    const isExpirado = expiraEm < agora;

    // Buscar documentos já enviados para este candidato
    const [docs] = await pool.query(
      `SELECT id, tipo_documento, nome_arquivo_original, nome_arquivo_salvo, 
              caminho_arquivo, mimetype, tamanho_bytes, status, motivo_recusa, created_at 
       FROM admissoes_documentos 
       WHERE admissao_id = ? 
       ORDER BY created_at ASC`,
      [adm.id]
    );

    let dadosPessoais = {};
    try {
      if (adm.dados_pessoais_json) {
        dadosPessoais = JSON.parse(adm.dados_pessoais_json);
      }
    } catch (_) {}

    res.json({
      id: adm.id,
      token: adm.token,
      nomeCandidato: adm.nome_candidato,
      emailCandidato: adm.email_candidato,
      telefoneCandidato: adm.telefone_candidato,
      cpf: adm.cpf,
      rg: adm.rg,
      dataNascimento: adm.data_nascimento ? String(adm.data_nascimento).slice(0, 10) : '',
      cargoPretendido: adm.cargo_pretendido,
      setorPretendido: adm.setor_pretendido,
      filial: adm.filial,
      status: isExpirado && adm.status === 'pendente_envio' ? 'expirado' : adm.status,
      expiraEm: adm.expira_em,
      isExpirado,
      finalizadoEm: adm.finalizado_em,
      dadosPessoais,
      documentos: docs.map((d) => ({
        id: d.id,
        tipoDocumento: d.tipo_documento,
        nomeOriginal: d.nome_arquivo_original,
        nomeSalvo: d.nome_arquivo_salvo,
        urlArquivo: `/api/uploads/admissoes/${d.nome_arquivo_salvo}`,
        mimetype: d.mimetype,
        tamanhoBytes: d.tamanho_bytes,
        status: d.status,
        motivoRecusa: d.motivo_recusa,
        enviadoEm: d.created_at,
      })),
    });
  } catch (error) {
    console.error('Erro ao buscar admissão por token:', error);
    res.status(500).json({ error: 'Erro interno ao validar convite de admissão.', details: error.message });
  }
}

/**
 * POST /api/admissao/public/candidato/:token/dados
 * Salva/atualiza os dados pessoais do candidato
 */
export async function salvarDadosPessoaisCandidato(req, res) {
  try {
    await checarTabelasAdmissao();
    const { token } = req.params;
    const body = req.body || {};

    const [rows] = await pool.query(
      `SELECT * FROM admissoes WHERE token = ? LIMIT 1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Convite de admissão não encontrado.' });
    }

    const adm = rows[0];
    const expiraEm = new Date(adm.expira_em);
    if (expiraEm < new Date() && adm.status === 'pendente_envio') {
      return res.status(410).json({ error: 'Este link de admissão expirou. Entre em contato com o RH.' });
    }

    const cpf = body.cpf || adm.cpf || null;
    const rg = body.rg || adm.rg || null;
    const dataNascimento = body.dataNascimento || adm.data_nascimento || null;
    const emailCandidato = body.email || adm.email_candidato || null;
    const telefoneCandidato = body.telefone || adm.telefone_candidato || null;

    const dadosPessoaisJson = JSON.stringify(body);

    await pool.query(
      `UPDATE admissoes 
       SET cpf = ?, rg = ?, data_nascimento = ?, email_candidato = ?, telefone_candidato = ?, dados_pessoais_json = ? 
       WHERE id = ?`,
      [cpf, rg, dataNascimento, emailCandidato, telefoneCandidato, dadosPessoaisJson, adm.id]
    );

    // Registro de Histórico
    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [adm.id, adm.status, adm.status, 'Candidato atualizou seus dados pessoais.', 'Candidato']
    );

    res.json({ success: true, message: 'Dados pessoais salvos com sucesso.' });
  } catch (error) {
    console.error('Erro ao salvar dados pessoais do candidato:', error);
    res.status(500).json({ error: 'Erro ao salvar dados pessoais.', details: error.message });
  }
}

/**
 * POST /api/admissao/public/candidato/:token/documentos
 * Upload individual de documento do candidato com validação e substituição
 */
export async function uploadDocumentoCandidato(req, res) {
  try {
    await checarTabelasAdmissao();
    const { token } = req.params;
    const { tipoDocumento } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado ou formato incompatível.' });
    }

    if (!tipoDocumento) {
      return res.status(400).json({ error: 'Tipo de documento não informado.' });
    }

    const [rows] = await pool.query(
      `SELECT * FROM admissoes WHERE token = ? LIMIT 1`,
      [token]
    );

    if (rows.length === 0) {
      // Remove arquivo se o token não existir
      if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(404).json({ error: 'Convite de admissão não encontrado.' });
    }

    const adm = rows[0];
    const expiraEm = new Date(adm.expira_em);
    if (expiraEm < new Date() && adm.status === 'pendente_envio') {
      if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(410).json({ error: 'Este link de admissão expirou.' });
    }

    // Se já existia um documento desse tipo anteriormente, removemos o arquivo antigo para não lotar o disco
    const [docsAntigos] = await pool.query(
      `SELECT * FROM admissoes_documentos WHERE admissao_id = ? AND tipo_documento = ?`,
      [adm.id, tipoDocumento]
    );

    for (const docAnt of docsAntigos) {
      const arquivoAntigo = path.join(uploadsAdmissoesDir, docAnt.nome_arquivo_salvo);
      if (fs.existsSync(arquivoAntigo)) {
        try {
          fs.unlinkSync(arquivoAntigo);
        } catch (_) {}
      }
    }

    // Exclui registros anteriores do mesmo tipo
    await pool.query(
      `DELETE FROM admissoes_documentos WHERE admissao_id = ? AND tipo_documento = ?`,
      [adm.id, tipoDocumento]
    );

    // Insere o novo documento
    const [result] = await pool.query(
      `INSERT INTO admissoes_documentos 
        (admissao_id, tipo_documento, nome_arquivo_original, nome_arquivo_salvo, caminho_arquivo, mimetype, tamanho_bytes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pendente')`,
      [
        adm.id,
        tipoDocumento,
        file.originalname || 'documento',
        file.filename,
        `/uploads/admissoes/${file.filename}`,
        file.mimetype,
        file.size,
      ]
    );

    // Registra no histórico
    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [adm.id, adm.status, adm.status, `Documento anexado: ${tipoDocumento} (${file.originalname})`, 'Candidato']
    );

    res.json({
      success: true,
      documento: {
        id: result.insertId,
        tipoDocumento,
        nomeOriginal: file.originalname,
        nomeSalvo: file.filename,
        urlArquivo: `/api/uploads/admissoes/${file.filename}`,
        mimetype: file.mimetype,
        tamanhoBytes: file.size,
        status: 'pendente',
      },
    });
  } catch (error) {
    console.error('Erro no upload de documento de admissão:', error);
    res.status(500).json({ error: 'Falha ao processar upload do documento.', details: error.message });
  }
}

/**
 * POST /api/admissao/public/candidato/:token/finalizar
 * Candidato conclui e envia todos os documentos para análise do RH
 */
export async function finalizarEnvioCandidato(req, res) {
  try {
    await checarTabelasAdmissao();
    const { token } = req.params;

    const [rows] = await pool.query(
      `SELECT * FROM admissoes WHERE token = ? LIMIT 1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Convite de admissão não encontrado.' });
    }

    const adm = rows[0];

    // Validação de documentos mínimos exigidos
    const [docs] = await pool.query(
      `SELECT tipo_documento FROM admissoes_documentos WHERE admissao_id = ?`,
      [adm.id]
    );

    const tiposEnviados = docs.map((d) => d.tipo_documento);

    // Requisitos mínimos: RG/CNH frente, RG/CNH verso (ou CNH completa), CPF, Residência, Selfie
    const obrigatorios = ['rg_cnh_frente', 'comprovante_residencia', 'selfie'];
    const faltantes = obrigatorios.filter((obr) => !tiposEnviados.includes(obr));

    if (faltantes.length > 0) {
      return res.status(400).json({
        error: 'Ainda há documentos obrigatórios pendentes de envio.',
        faltantes,
      });
    }

    const novoStatus = 'em_analise';
    const agora = new Date();

    await pool.query(
      `UPDATE admissoes 
       SET status = ?, finalizado_em = ? 
       WHERE id = ?`,
      [novoStatus, agora, adm.id]
    );

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [adm.id, adm.status, novoStatus, 'Candidato finalizou o envio completo de documentos.', 'Candidato']
    );

    res.json({
      success: true,
      message: 'Documentos enviados com sucesso para a equipe de Recursos Humanos!',
      status: novoStatus,
      finalizadoEm: agora,
    });
  } catch (error) {
    console.error('Erro ao finalizar envio de admissão:', error);
    res.status(500).json({ error: 'Erro ao finalizar envio de admissão.', details: error.message });
  }
}

// -------------------------------------------------------------
// ROTAS AUTENTICADAS DO RH (Gestão de Convites & Validação)
// -------------------------------------------------------------

/**
 * POST /api/admissao/upload-arquivo
 * Upload avulso de arquivo para pré-anexação no Agendamento ou no formulário do RH
 */
export async function uploadArquivoAvulso(req, res) {
  try {
    await checarTabelasAdmissao();
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado ou formato incompatível.' });
    }
    const { tipoDocumento } = req.body;
    res.json({
      success: true,
      documento: {
        tipoDocumento: tipoDocumento || 'documento_admissao',
        nomeOriginal: file.originalname,
        nomeSalvo: file.filename,
        caminhoArquivo: `/uploads/admissoes/${file.filename}`,
        urlArquivo: `/api/uploads/admissoes/${file.filename}`,
        mimetype: file.mimetype,
        tamanhoBytes: file.size,
      },
    });
  } catch (error) {
    console.error('Erro no upload avulso de admissão:', error);
    res.status(500).json({ error: 'Erro ao fazer upload do documento.', details: error.message });
  }
}

/**
 * Cria ou atualiza uma admissão digital originada diretamente do Agendamento (Entrevista / Seleção)
 */
export async function criarOuAtualizarAdmissaoDeAgendamento({
  agendamentoId,
  protocolo,
  clienteNome,
  clienteDocumento,
  clienteTelefone,
  emailCandidato,
  cargoPretendido,
  setorPretendido,
  filial,
  candidatoApto,
  documentos = [],
  observacoes,
  criadoPor = 'Agendamento / RH',
}) {
  await checarTabelasAdmissao();
  const nomeCandidato = String(clienteNome || '').trim();
  if (!nomeCandidato) return null;

  // Verifica se já existe admissão vinculada a este agendamento
  const [existentes] = await pool.query(
    `SELECT * FROM admissoes WHERE origem_agendamento_id = ? LIMIT 1`,
    [agendamentoId]
  );

  const statusInicial = candidatoApto ? 'aguardando_gestao' : 'pendente_envio';

  let admissaoId;
  let token;

  if (existentes.length > 0) {
    const atual = existentes[0];
    admissaoId = atual.id;
    token = atual.token;

    // Se agora está apto e o status era pendente_envio ou anterior, avança para aguardando_gestao
    let novoStatus = atual.status;
    if (candidatoApto && (atual.status === 'pendente_envio' || atual.status === 'em_analise')) {
      novoStatus = 'aguardando_gestao';
    }

    await pool.query(
      `UPDATE admissoes SET 
         nome_candidato = ?,
         cpf = COALESCE(?, cpf),
         telefone_candidato = COALESCE(?, telefone_candidato),
         email_candidato = COALESCE(?, email_candidato),
         cargo_pretendido = COALESCE(?, cargo_pretendido),
         setor_pretendido = COALESCE(?, setor_pretendido),
         filial = COALESCE(?, filial),
         candidato_apto = ?,
         status = ?,
         observacoes_rh = COALESCE(?, observacoes_rh)
       WHERE id = ?`,
      [
        nomeCandidato,
        clienteDocumento || null,
        clienteTelefone || null,
        emailCandidato || null,
        cargoPretendido || null,
        setorPretendido || null,
        filial || null,
        candidatoApto ? 1 : 0,
        novoStatus,
        observacoes || null,
        admissaoId,
      ]
    );

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [
        admissaoId,
        atual.status,
        novoStatus,
        candidatoApto
          ? `Candidato apontado como APTO para trabalhar via Agendamento ${protocolo}. Aguardando retorno da coordenação/gestora para firmar contrato.`
          : `Atualização de dados via Agendamento ${protocolo}.`,
        criadoPor,
      ]
    );
  } else {
    token = crypto.randomBytes(32).toString('hex');
    const expiraEm = new Date();
    expiraEm.setDate(expiraEm.getDate() + 30); // 30 dias de validade para entrevistas agendadas

    const [result] = await pool.query(
      `INSERT INTO admissoes (
         token, nome_candidato, email_candidato, telefone_candidato, cpf,
         cargo_pretendido, setor_pretendido, filial, status, expira_em,
         observacoes_rh, criado_por, origem_agendamento_id, agendamento_protocolo, candidato_apto
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        token,
        nomeCandidato,
        emailCandidato || null,
        clienteTelefone || null,
        clienteDocumento || null,
        cargoPretendido || 'Entrevista de Emprego',
        setorPretendido || 'Recursos Humanos',
        filial || 'Matriz',
        statusInicial,
        expiraEm,
        observacoes || `Pré-cadastro automático via Agendamento ${protocolo}`,
        criadoPor,
        agendamentoId,
        protocolo,
        candidatoApto ? 1 : 0,
      ]
    );

    admissaoId = result.insertId;

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, NULL, ?, ?, ?)`,
      [
        admissaoId,
        statusInicial,
        candidatoApto
          ? `Candidato cadastrado e marcado como APTO no Agendamento ${protocolo}. Aguardando retorno da coordenação/gestora para firmar contrato.`
          : `Pré-cadastro de admissão criado via Agendamento ${protocolo}.`,
        criadoPor,
      ]
    );
  }

  // Se foram enviados documentos, insere-os em admissoes_documentos se ainda não constarem
  if (Array.isArray(documentos) && documentos.length > 0) {
    for (const doc of documentos) {
      if (!doc || !doc.nomeSalvo) continue;

      const [docExistente] = await pool.query(
        `SELECT id FROM admissoes_documentos WHERE admissao_id = ? AND nome_arquivo_salvo = ? LIMIT 1`,
        [admissaoId, doc.nomeSalvo]
      );

      if (docExistente.length === 0) {
        await pool.query(
          `INSERT INTO admissoes_documentos (
             admissao_id, tipo_documento, nome_arquivo_original, nome_arquivo_salvo,
             caminho_arquivo, mimetype, tamanho_bytes, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pendente')`,
          [
            admissaoId,
            doc.tipoDocumento || 'documento_admissao',
            doc.nomeOriginal || doc.nomeSalvo,
            doc.nomeSalvo,
            doc.caminhoArquivo || `/uploads/admissoes/${doc.nomeSalvo}`,
            doc.mimetype || 'application/octet-stream',
            doc.tamanhoBytes || 0,
          ]
        );
      }
    }
  }

  return { admissaoId, token, status: statusInicial };
}

/**
 * POST /api/admissao/convites
 * RH gera um novo convite/token temporário para o candidato
 */
export async function criarConviteAdmissao(req, res) {
  try {
    await checarTabelasAdmissao();
    const body = req.body || {};

    const nomeCandidato = String(body.nomeCandidato || '').trim();
    if (!nomeCandidato) {
      return res.status(400).json({ error: 'Nome do candidato é obrigatório.' });
    }

    const emailCandidato = body.emailCandidato ? String(body.emailCandidato).trim() : null;
    const telefoneCandidato = body.telefoneCandidato ? String(body.telefoneCandidato).trim() : null;
    const cpf = body.cpf ? String(body.cpf).trim() : null;
    const rg = body.rg ? String(body.rg).trim() : null;
    const cargoPretendido = body.cargoPretendido ? String(body.cargoPretendido).trim() : null;
    const setorPretendido = body.setorPretendido ? String(body.setorPretendido).trim() : null;
    const filial = body.filial ? String(body.filial).trim() : 'Matriz';
    const observacoesRh = body.observacoesRh || null;
    const criadoPor = req.headers['x-user-email'] || req.body.criadoPor || 'RH';
    const candidatoApto = Boolean(body.candidatoApto);
    const documentos = Array.isArray(body.documentos) ? body.documentos : [];

    // Status inicial: se já foi marcado como apto pelo RH, fica 'aguardando_gestao'
    const statusInicial = candidatoApto ? 'aguardando_gestao' : 'pendente_envio';

    // Validade configurável (padrão 2 dias = 48 horas)
    const validadeDias = Number(body.validadeDias) || (candidatoApto ? 30 : 2);
    const expiraEm = new Date();
    expiraEm.setDate(expiraEm.getDate() + validadeDias);

    // Geração de token criptográfico de 64 caracteres hexadecimais
    const token = crypto.randomBytes(32).toString('hex');

    const [result] = await pool.query(
      `INSERT INTO admissoes 
        (token, nome_candidato, email_candidato, telefone_candidato, cpf, rg, cargo_pretendido, setor_pretendido, filial, status, expira_em, observacoes_rh, criado_por, candidato_apto)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [token, nomeCandidato, emailCandidato, telefoneCandidato, cpf, rg, cargoPretendido, setorPretendido, filial, statusInicial, expiraEm, observacoesRh, criadoPor, candidatoApto ? 1 : 0]
    );

    const admissaoId = result.insertId;

    // Registra documentos pré-anexados, se houver
    for (const doc of documentos) {
      if (doc && doc.nomeSalvo) {
        await pool.query(
          `INSERT INTO admissoes_documentos 
            (admissao_id, tipo_documento, nome_arquivo_original, nome_arquivo_salvo, caminho_arquivo, mimetype, tamanho_bytes, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pendente')`,
          [
            admissaoId,
            doc.tipoDocumento || 'documento_admissao',
            doc.nomeOriginal || doc.nomeSalvo,
            doc.nomeSalvo,
            doc.caminhoArquivo || `/uploads/admissoes/${doc.nomeSalvo}`,
            doc.mimetype || 'application/octet-stream',
            doc.tamanhoBytes || 0,
          ]
        );
      }
    }

    // Registra histórico
    const descHistorico = candidatoApto
      ? `Pré-cadastro criado com indicação de APTO para trabalhar. Aguardando retorno da coordenação/gestora para firmar contrato.`
      : `Convite gerado pelo RH com validade de ${validadeDias} dias.`;

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, NULL, ?, ?, ?)`,
      [admissaoId, statusInicial, descHistorico, criadoPor]
    );

    res.status(201).json({
      success: true,
      id: admissaoId,
      token,
      nomeCandidato,
      emailCandidato,
      telefoneCandidato,
      cpf,
      rg,
      cargoPretendido,
      setorPretendido,
      filial,
      candidatoApto,
      status: statusInicial,
      expiraEm,
      linkAcesso: `/admissao/${token}`,
    });
  } catch (error) {
    console.error('Erro ao gerar convite de admissão:', error);
    res.status(500).json({ error: 'Erro ao gerar convite de admissão.', details: error.message });
  }
}

/**
 * GET /api/admissao/candidatos
 * RH lista todos os candidatos em processo de admissão com filtros e contadores
 */
export async function listarCandidatosAdmissao(req, res) {
  try {
    await checarTabelasAdmissao();
    const { status, busca, filial } = req.query;

    let query = `
      SELECT a.*, 
        (SELECT COUNT(*) FROM admissoes_documentos d WHERE d.admissao_id = a.id) as total_documentos,
        (SELECT COUNT(*) FROM admissoes_documentos d WHERE d.admissao_id = a.id AND d.status = 'aprovado') as docs_aprovados,
        (SELECT COUNT(*) FROM admissoes_documentos d WHERE d.admissao_id = a.id AND d.status = 'reprovado') as docs_reprovados,
        (SELECT COUNT(*) FROM admissoes_documentos d WHERE d.admissao_id = a.id AND d.status = 'pendente') as docs_pendentes
      FROM admissoes a
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'todos') {
      query += ` AND a.status = ?`;
      params.push(status);
    }

    if (filial && filial !== 'todas') {
      query += ` AND a.filial = ?`;
      params.push(filial);
    }

    if (busca) {
      query += ` AND (a.nome_candidato LIKE ? OR a.cpf LIKE ? OR a.email_candidato LIKE ? OR a.cargo_pretendido LIKE ?)`;
      const termo = `%${busca}%`;
      params.push(termo, termo, termo, termo);
    }

    query += ` ORDER BY a.created_at DESC LIMIT 200`;

    const [rows] = await pool.query(query, params);
    const agora = new Date();

    const candidatos = rows.map((r) => {
      const expiraEm = new Date(r.expira_em);
      const isExpirado = expiraEm < agora;

      let statusReal = r.status;
      if (isExpirado && r.status === 'pendente_envio') {
        statusReal = 'expirado';
      }

      return {
        id: r.id,
        token: r.token,
        nomeCandidato: r.nome_candidato,
        emailCandidato: r.email_candidato,
        telefoneCandidato: r.telefone_candidato,
        cpf: r.cpf,
        rg: r.rg,
        cargoPretendido: r.cargo_pretendido,
        setorPretendido: r.setor_pretendido,
        filial: r.filial,
        status: statusReal,
        expiraEm: r.expira_em,
        isExpirado,
        finalizadoEm: r.finalizado_em,
        criadoPor: r.criado_por,
        origemAgendamentoId: r.origem_agendamento_id,
        agendamentoProtocolo: r.agendamento_protocolo,
        candidatoApto: Boolean(r.candidato_apto),
        contratoFirmadoEm: r.contrato_firmado_em,
        contratoFirmadoPor: r.contrato_firmado_por,
        observacoesContrato: r.observacoes_contrato,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        totalDocumentos: Number(r.total_documentos) || 0,
        docsAprovados: Number(r.docs_aprovados) || 0,
        docsReprovados: Number(r.docs_reprovados) || 0,
        docsPendentes: Number(r.docs_pendentes) || 0,
      };
    });

    res.json(candidatos);
  } catch (error) {
    console.error('Erro ao listar candidatos de admissão:', error);
    res.status(500).json({ error: 'Erro ao listar candidatos.', details: error.message });
  }
}

/**
 * GET /api/admissao/candidatos/:id
 * Retorna os detalhes completos de um candidato, seus documentos e histórico
 */
export async function getCandidatoAdmissaoDetalhes(req, res) {
  try {
    await checarTabelasAdmissao();
    const { id } = req.params;

    const [rows] = await pool.query(`SELECT * FROM admissoes WHERE id = ? LIMIT 1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidato não encontrado.' });
    }

    const adm = rows[0];

    // Documentos
    const [docs] = await pool.query(
      `SELECT * FROM admissoes_documentos WHERE admissao_id = ? ORDER BY created_at ASC`,
      [adm.id]
    );

    // Histórico
    const [historico] = await pool.query(
      `SELECT * FROM admissoes_historico_status WHERE admissao_id = ? ORDER BY created_at DESC`,
      [adm.id]
    );

    let dadosPessoais = {};
    try {
      if (adm.dados_pessoais_json) {
        dadosPessoais = JSON.parse(adm.dados_pessoais_json);
      }
    } catch (_) {}

    res.json({
      id: adm.id,
      token: adm.token,
      nomeCandidato: adm.nome_candidato,
      emailCandidato: adm.email_candidato,
      telefoneCandidato: adm.telefone_candidato,
      cpf: adm.cpf,
      rg: adm.rg,
      dataNascimento: adm.data_nascimento ? String(adm.data_nascimento).slice(0, 10) : '',
      cargoPretendido: adm.cargo_pretendido,
      setorPretendido: adm.setor_pretendido,
      filial: adm.filial,
      status: adm.status,
      expiraEm: adm.expira_em,
      finalizadoEm: adm.finalizado_em,
      observacoesRh: adm.observacoes_rh,
      origemAgendamentoId: adm.origem_agendamento_id,
      agendamentoProtocolo: adm.agendamento_protocolo,
      candidatoApto: Boolean(adm.candidato_apto),
      contratoFirmadoEm: adm.contrato_firmado_em,
      contratoFirmadoPor: adm.contrato_firmado_por,
      observacoesContrato: adm.observacoes_contrato,
      dadosPessoais,
      criadoPor: adm.criado_por,
      createdAt: adm.created_at,
      documentos: docs.map((d) => ({
        id: d.id,
        tipoDocumento: d.tipo_documento,
        nomeOriginal: d.nome_arquivo_original,
        nomeSalvo: d.nome_arquivo_salvo,
        urlArquivo: `/api/uploads/admissoes/${d.nome_arquivo_salvo}`,
        mimetype: d.mimetype,
        tamanhoBytes: d.tamanho_bytes,
        status: d.status,
        motivoRecusa: d.motivo_recusa,
        revisadoPor: d.revisado_por,
        revisadoEm: d.revisado_em,
        createdAt: d.created_at,
      })),
      historico: historico.map((h) => ({
        id: h.id,
        statusAnterior: h.status_anterior,
        statusNovo: h.status_novo,
        descricao: h.descricao,
        autor: h.autor,
        createdAt: h.created_at,
      })),
    });
  } catch (error) {
    console.error('Erro ao obter detalhes do candidato:', error);
    res.status(500).json({ error: 'Erro ao carregar detalhes.', details: error.message });
  }
}

/**
 * PATCH /api/admissao/candidatos/:id/firmar-contrato
 * Coordenação / Gestora do departamento valida os documentos e firma o contrato de trabalho
 */
export async function firmarContratoAdmissao(req, res) {
  try {
    await checarTabelasAdmissao();
    const { id } = req.params;
    const { aprovadoPor, observacoesContrato } = req.body || {};
    const gestor = aprovadoPor || req.headers['x-user-email'] || 'Coordenação / Gestora RH';

    const [rows] = await pool.query(`SELECT * FROM admissoes WHERE id = ? LIMIT 1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidato não encontrado.' });
    }

    const adm = rows[0];
    const agora = new Date();

    await pool.query(
      `UPDATE admissoes 
       SET status = 'contrato_firmado', 
           candidato_apto = 1,
           contrato_firmado_em = ?, 
           contrato_firmado_por = ?, 
           observacoes_contrato = ? 
       WHERE id = ?`,
      [agora, gestor, observacoesContrato || null, adm.id]
    );

    // Aprova documentos pendentes automaticamente
    await pool.query(
      `UPDATE admissoes_documentos 
       SET status = 'aprovado', revisado_por = ?, revisado_em = ? 
       WHERE admissao_id = ? AND status = 'pendente'`,
      [gestor, agora, adm.id]
    );

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, 'contrato_firmado', ?, ?)`,
      [
        adm.id,
        adm.status,
        `Contrato de trabalho firmado e validado com sucesso pela Coordenação / Gestora. Colaborador pronto para contratação. ${observacoesContrato ? `Obs: ${observacoesContrato}` : ''}`,
        gestor,
      ]
    );

    res.json({
      success: true,
      message: 'Contrato de trabalho firmado com sucesso! O colaborador foi efetivado.',
      status: 'contrato_firmado',
      contratoFirmadoEm: agora,
      contratoFirmadoPor: gestor,
    });
  } catch (error) {
    console.error('Erro ao firmar contrato de admissão:', error);
    res.status(500).json({ error: 'Erro ao firmar contrato de trabalho.', details: error.message });
  }
}

/**
 * PATCH /api/admissao/documentos/:docId/status
 * RH aprova ou reprova um documento específico com motivo de recusa
 */
export async function atualizarStatusDocumento(req, res) {
  try {
    await checarTabelasAdmissao();
    const { docId } = req.params;
    const { status, motivoRecusa } = req.body;
    const revisadoPor = req.headers['x-user-email'] || req.body.revisadoPor || 'RH';

    if (!['aprovado', 'reprovado', 'pendente'].includes(status)) {
      return res.status(400).json({ error: 'Status inválido. Use "aprovado", "reprovado" ou "pendente".' });
    }

    if (status === 'reprovado' && !motivoRecusa?.trim()) {
      return res.status(400).json({ error: 'É obrigatório informar o motivo da recusa do documento para reenvio pelo candidato.' });
    }

    const [docs] = await pool.query(
      `SELECT * FROM admissoes_documentos WHERE id = ? LIMIT 1`,
      [docId]
    );

    if (docs.length === 0) {
      return res.status(404).json({ error: 'Documento não localizado.' });
    }

    const doc = docs[0];
    const agora = new Date();

    await pool.query(
      `UPDATE admissoes_documentos 
       SET status = ?, motivo_recusa = ?, revisado_por = ?, revisado_em = ?
       WHERE id = ?`,
      [status, status === 'reprovado' ? motivoRecusa : null, revisadoPor, agora, doc.id]
    );

    // Recalibra o status global da admissão
    const [todosDocs] = await pool.query(
      `SELECT status FROM admissoes_documentos WHERE admissao_id = ?`,
      [doc.admissao_id]
    );

    const temReprovado = todosDocs.some((d) => d.status === 'reprovado');
    const todosAprovados = todosDocs.length > 0 && todosDocs.every((d) => d.status === 'aprovado');

    let novoStatusAdmissao = 'em_analise';
    if (temReprovado) {
      novoStatusAdmissao = 'reprovado_parcial';
    } else if (todosAprovados) {
      novoStatusAdmissao = 'aprovado';
    }

    await pool.query(
      `UPDATE admissoes SET status = ? WHERE id = ?`,
      [novoStatusAdmissao, doc.admissao_id]
    );

    // Registra no histórico
    const desc = status === 'aprovado'
      ? `Documento ${doc.tipo_documento} APROVADO.`
      : `Documento ${doc.tipo_documento} REPROVADO. Motivo: ${motivoRecusa}`;

    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [doc.admissao_id, null, novoStatusAdmissao, desc, revisadoPor]
    );

    res.json({
      success: true,
      documentoId: doc.id,
      status,
      motivoRecusa: status === 'reprovado' ? motivoRecusa : null,
      statusGeralAdmissao: novoStatusAdmissao,
    });
  } catch (error) {
    console.error('Erro ao atualizar status do documento:', error);
    res.status(500).json({ error: 'Erro ao avaliar documento.', details: error.message });
  }
}

/**
 * DELETE /api/admissao/candidatos/:id
 * Exclui o convite de admissão e remove todos os arquivos salvos em disco
 */
export async function excluirCandidatoAdmissao(req, res) {
  try {
    await checarTabelasAdmissao();
    const { id } = req.params;

    // Localizar documentos para remoção de disco
    const [docs] = await pool.query(
      `SELECT nome_arquivo_salvo FROM admissoes_documentos WHERE admissao_id = ?`,
      [id]
    );

    for (const d of docs) {
      if (d.nome_arquivo_salvo) {
        const filePath = path.join(uploadsAdmissoesDir, d.nome_arquivo_salvo);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (_) {}
        }
      }
    }

    await pool.query(`DELETE FROM admissoes_documentos WHERE admissao_id = ?`, [id]);
    await pool.query(`DELETE FROM admissoes_historico_status WHERE admissao_id = ?`, [id]);
    const [result] = await pool.query(`DELETE FROM admissoes WHERE id = ?`, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Candidato não encontrado para exclusão.' });
    }

    res.json({ success: true, message: 'Processo de admissão e arquivos excluídos com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir processo de admissão:', error);
    res.status(500).json({ error: 'Erro ao excluir admissão.', details: error.message });
  }
}

/**
 * POST /api/admissao/candidatos/:id/documentos
 * Anexa um documento (ex: Certidão de Antecedentes Criminais em PDF) diretamente a um candidato pelo RH
 */
export async function anexarDocumentoCandidatoRH(req, res) {
  try {
    await checarTabelasAdmissao();
    const { id } = req.params;
    const file = req.file;
    const { tipoDocumento = 'antecedentes_criminais', status = 'aprovado' } = req.body;

    if (!file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    }

    const [candRows] = await pool.query(`SELECT id, nome_candidato FROM admissoes WHERE id = ?`, [id]);
    if (candRows.length === 0) {
      return res.status(404).json({ error: 'Candidato não encontrado.' });
    }

    // Se já existia esse tipo de documento, substitui o anterior
    const [existente] = await pool.query(
      `SELECT id, nome_arquivo_salvo FROM admissoes_documentos WHERE admissao_id = ? AND tipo_documento = ?`,
      [id, tipoDocumento]
    );

    if (existente.length > 0) {
      const oldPath = path.join(uploadsAdmissoesDir, existente[0].nome_arquivo_salvo);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (_) {}
      }
      await pool.query(
        `DELETE FROM admissoes_documentos WHERE id = ?`,
        [existente[0].id]
      );
    }

    const [insRes] = await pool.query(
      `INSERT INTO admissoes_documentos (admissao_id, tipo_documento, nome_arquivo_original, nome_arquivo_salvo, caminho_arquivo, mimetype, tamanho_bytes, status, criado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tipoDocumento,
        file.originalname,
        file.filename,
        `/uploads/admissoes/${file.filename}`,
        file.mimetype,
        file.size,
        status,
        'Recursos Humanos',
      ]
    );

    // Registra no histórico
    await pool.query(
      `INSERT INTO admissoes_historico_status (admissao_id, status_anterior, status_novo, descricao, autor)
       VALUES (?, null, null, ?, ?)`,
      [id, `Documento ${tipoDocumento} anexado pelo RH (Certidão Polícia Federal).`, 'Recursos Humanos']
    );

    res.json({
      success: true,
      documento: {
        id: insRes.insertId,
        admissaoId: id,
        tipoDocumento,
        nomeOriginal: file.originalname,
        nomeSalvo: file.filename,
        caminhoArquivo: `/uploads/admissoes/${file.filename}`,
        urlArquivo: `/api/uploads/admissoes/${file.filename}`,
        mimetype: file.mimetype,
        tamanhoBytes: file.size,
        status,
      },
    });
  } catch (error) {
    console.error('Erro ao anexar documento ao candidato no RH:', error);
    res.status(500).json({ error: 'Erro ao anexar documento.', details: error.message });
  }
}


