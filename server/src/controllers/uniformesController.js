import pool from '../config/db.js';

let tablesInitialized = false;

async function ensureTablesExist() {
  if (tablesInitialized) return;
  try {
    // Tabela de Estoque Consolidado de Uniformes por Filial
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_estoque (
        id INT AUTO_INCREMENT PRIMARY KEY,
        filial VARCHAR(100) NOT NULL DEFAULT 'Filial 1',
        departamento VARCHAR(100) NOT NULL,
        tamanho VARCHAR(30) NOT NULL,
        estado_novo_qtd INT NOT NULL DEFAULT 0,
        estado_usado_qtd INT NOT NULL DEFAULT 0,
        total_qtd INT NOT NULL DEFAULT 0,
        fabricante_principal VARCHAR(100) DEFAULT 'Jucicler',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_filial_dep_tam (filial, departamento, tamanho)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migração da tabela uniformes_estoque caso já exista sem filial
    try {
      const [colsEstoque] = await pool.query("SHOW COLUMNS FROM uniformes_estoque LIKE 'filial'");
      if (!colsEstoque || colsEstoque.length === 0) {
        await pool.query("ALTER TABLE uniformes_estoque ADD COLUMN filial VARCHAR(100) NOT NULL DEFAULT 'Filial 1' AFTER id");
      }
    } catch (migErr) {
      console.warn('[Uniformes Mig Col Filial Estoque]', migErr.message);
    }

    try {
      const [idxAntigo] = await pool.query("SHOW INDEX FROM uniformes_estoque WHERE Key_name = 'uk_dep_tam'");
      if (idxAntigo && idxAntigo.length > 0) {
        await pool.query("ALTER TABLE uniformes_estoque DROP INDEX uk_dep_tam");
      }
      const [idxNovo] = await pool.query("SHOW INDEX FROM uniformes_estoque WHERE Key_name = 'uk_filial_dep_tam'");
      if (!idxNovo || idxNovo.length === 0) {
        await pool.query("ALTER TABLE uniformes_estoque ADD UNIQUE KEY uk_filial_dep_tam (filial, departamento, tamanho)");
      }
    } catch (idxErr) {
      console.warn('[Uniformes Mig Index Estoque]', idxErr.message);
    }

    // Unifica no banco qualquer saldo de Filial 4 ou Filial 6 na Filial 1 (estoque único consolidado)
    try {
      const [residuos] = await pool.query("SELECT * FROM uniformes_estoque WHERE filial IN ('Filial 4', 'Filial 6')");
      if (residuos && residuos.length > 0) {
        for (const row of residuos) {
          await pool.query(
            `INSERT INTO uniformes_estoque 
              (filial, departamento, tamanho, estado_novo_qtd, estado_usado_qtd, total_qtd, fabricante_principal)
             VALUES ('Filial 1', ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
              estado_novo_qtd = estado_novo_qtd + VALUES(estado_novo_qtd),
              estado_usado_qtd = estado_usado_qtd + VALUES(estado_usado_qtd),
              total_qtd = total_qtd + VALUES(total_qtd)`,
            [row.departamento, row.tamanho, row.estado_novo_qtd, row.estado_usado_qtd, row.total_qtd, row.fabricante_principal || 'Jucicler']
          );
        }
        await pool.query("DELETE FROM uniformes_estoque WHERE filial IN ('Filial 4', 'Filial 6')");
      }
    } catch (uniErr) {
      console.warn('[Uniformes Mig Unificar Estoque 1, 4 e 6]', uniErr.message);
    }

    // Tabela de Movimentações (Entradas e Saídas) por Filial
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_movimentacoes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        tipo VARCHAR(20) NOT NULL DEFAULT 'ENTRADA',
        filial VARCHAR(100) NOT NULL DEFAULT 'Filial 1',
        departamento VARCHAR(100) NOT NULL,
        tamanho VARCHAR(30) NOT NULL,
        quantidade INT NOT NULL,
        estado VARCHAR(20) NOT NULL DEFAULT 'Novo',
        fabricante VARCHAR(100) DEFAULT 'Jucicler',
        responsavel VARCHAR(150) DEFAULT 'Operador',
        motivo VARCHAR(255) DEFAULT 'Entrada de Estoque',
        observacoes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Tabela de Envios em Massa entre Filiais
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_envios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        numero_envio VARCHAR(50) NOT NULL,
        filial_origem VARCHAR(100) NOT NULL DEFAULT 'Filial 1',
        filial_destino VARCHAR(100) NOT NULL DEFAULT 'Filial 2',
        enviado_por VARCHAR(150) DEFAULT 'Operador',
        quem_ira_receber VARCHAR(150) DEFAULT '',
        funcao_recebedor VARCHAR(100) DEFAULT '',
        motorista VARCHAR(150) DEFAULT '',
        total_pecas INT NOT NULL DEFAULT 0,
        itens JSON,
        status VARCHAR(30) NOT NULL DEFAULT 'A_CAMINHO',
        observacoes TEXT,
        recebido_por VARCHAR(150) NULL,
        recebido_em DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_numero_envio (numero_envio)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migração da tabela uniformes_movimentacoes caso já exista sem filial
    try {
      const [colsMov] = await pool.query("SHOW COLUMNS FROM uniformes_movimentacoes LIKE 'filial'");
      if (!colsMov || colsMov.length === 0) {
        await pool.query("ALTER TABLE uniformes_movimentacoes ADD COLUMN filial VARCHAR(100) NOT NULL DEFAULT 'Filial 1' AFTER tipo");
      }
    } catch (migMovErr) {
      console.warn('[Uniformes Mig Col Filial Mov]', migMovErr.message);
    }

    // Tabela Oficial de Fichas de Uniformes por Colaborador
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_fichas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        protocolo VARCHAR(50) NOT NULL,
        colaborador_chave VARCHAR(120) NOT NULL,
        colaborador_nome VARCHAR(200) NOT NULL,
        cpf VARCHAR(30) DEFAULT '',
        matricula VARCHAR(50) DEFAULT '',
        funcao VARCHAR(100) DEFAULT '',
        filial VARCHAR(100) NOT NULL DEFAULT 'Filial 1',
        total_entregues INT NOT NULL DEFAULT 0,
        total_devolvidos INT NOT NULL DEFAULT 0,
        total_extraviados INT NOT NULL DEFAULT 0,
        total_danificados INT NOT NULL DEFAULT 0,
        saldo_em_uso INT NOT NULL DEFAULT 0,
        trocas_realizadas INT NOT NULL DEFAULT 0,
        termo_extravio_ativo TINYINT(1) NOT NULL DEFAULT 0,
        itens_detalhados JSON NULL,
        historico_movimentacoes JSON NULL,
        ultima_movimentacao DATETIME NULL,
        ultimo_responsavel VARCHAR(150) DEFAULT 'Operador',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_colaborador_chave (colaborador_chave),
        INDEX idx_protocolo (protocolo),
        INDEX idx_filial (filial),
        INDEX idx_colaborador_nome (colaborador_nome)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migração da tabela uniformes_movimentacoes para adicionar coluna protocolo se não existir
    try {
      const [colsProto] = await pool.query("SHOW COLUMNS FROM uniformes_movimentacoes LIKE 'protocolo'");
      if (!colsProto || colsProto.length === 0) {
        await pool.query("ALTER TABLE uniformes_movimentacoes ADD COLUMN protocolo VARCHAR(50) DEFAULT '' AFTER id");
      }
    } catch (migProtoErr) {
      console.warn('[Uniformes Mig Col Protocolo Mov]', migProtoErr.message);
    }

    // Tabela Oficial de Rascunhos de Uniformes (Entregas, Entradas, Baixas, Envios)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_rascunhos (
        id VARCHAR(100) PRIMARY KEY,
        tipo VARCHAR(50) NOT NULL DEFAULT 'ENTREGA',
        identificador VARCHAR(255) DEFAULT '',
        detalhes TEXT,
        filial VARCHAR(100) DEFAULT '',
        criado_por VARCHAR(150) DEFAULT 'Operador',
        dados JSON,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_rascunho_tipo (tipo),
        INDEX idx_rascunho_filial (filial)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migração: adicionar coluna criado_por em uniformes_rascunhos se não existir
    try {
      const [colsCriadoPor] = await pool.query("SHOW COLUMNS FROM uniformes_rascunhos LIKE 'criado_por'");
      if (!colsCriadoPor || colsCriadoPor.length === 0) {
        await pool.query("ALTER TABLE uniformes_rascunhos ADD COLUMN criado_por VARCHAR(150) DEFAULT 'Operador' AFTER filial");
      }
    } catch (migRascErr) {
      console.warn('[Uniformes Mig Col criado_por Rascunhos]', migRascErr.message);
    }

    // Tabela de Sequência Oficial de Protocolos de Uniformes (FU-YYYY-XXXXX e Unifi-YYYY-XXXX)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_protocolos_seq (
        chave VARCHAR(60) PRIMARY KEY,
        ultimo_numero INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Tabela de Controle de Fichas Impressas em Branco (para leitura posterior por QR Code ou Protocolo)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS uniformes_fichas_impressas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        protocolo VARCHAR(60) NOT NULL UNIQUE,
        codigo_registro VARCHAR(60) NOT NULL,
        tipo VARCHAR(30) NOT NULL DEFAULT 'ENTREGA',
        filial VARCHAR(100) DEFAULT 'Filial 1',
        status VARCHAR(30) NOT NULL DEFAULT 'PENDENTE',
        impresso_por VARCHAR(150) DEFAULT 'Operador',
        impresso_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        concluido_por VARCHAR(150) DEFAULT NULL,
        concluido_em TIMESTAMP NULL DEFAULT NULL,
        dados_lancamento JSON NULL,
        INDEX idx_fi_codigo (codigo_registro),
        INDEX idx_fi_status (status),
        INDEX idx_fi_filial (filial)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    tablesInitialized = true;
  } catch (err) {
    console.error('[Uniformes DB Init Error]', err.message);
  }
}

// Cluster de Filiais com Estoque, Rascunhos e Edições Compartilhados de Uniformes:
// Regra Oficial:
// - Usuários das Filiais 1, 4 e 6 compartilham TUDO entre si (estoques, movimentações, rascunhos, edições, fichas e envios).
// - Demais filiais (Filial 2, 3, 5, 7, Fazendas, Filial Particular, RH, etc.) NÃO compartilham NADA com nenhuma outra filial.
// - Somente ADMIN visualiza tudo (todas as filiais).
const FILIAIS_COMPARTILHADAS = ['Filial 1', 'Filial 4', 'Filial 6'];

function normalizarFilialUniforme(valor) {
  if (!valor) return '';
  const limpo = String(valor).trim();
  if (!limpo) return '';
  const low = limpo.toLowerCase();
  if (low === 'todas' || low === 'todos' || low.includes('branco')) return '';
  if (/particular/i.test(limpo)) return 'Filial Particular';
  if (/^rh$/i.test(limpo) || /recursos\s*humanos/i.test(limpo)) return 'RH';
  if (/fazenda/i.test(limpo)) {
    if (/triunfo/i.test(limpo)) return 'Fazenda Triunfo';
    if (/água boa|agua boa/i.test(limpo)) return 'Fazenda Água Boa';
    if (/nego velho/i.test(limpo)) return 'Fazenda Nego Velho';
    return 'Fazendas';
  }
  if (low.includes('1, 4 e 6') || low.includes('1, 4, 6') || low.includes('compartilhad')) {
    return 'Filiais 1, 4 e 6';
  }
  const matchNum = limpo.match(/^filial\s*(\d+)$/i) || limpo.match(/^(\d+)$/);
  if (matchNum) return `Filial ${parseInt(matchNum[1], 10)}`;
  return limpo;
}

function ehCompartilhadaUniformes(filial) {
  if (!filial) return false;
  const f = String(filial).trim().toLowerCase();
  return (
    f === 'filial 1' ||
    f === 'filial 4' ||
    f === 'filial 6' ||
    f === '1' ||
    f === '4' ||
    f === '6' ||
    f.includes('compartilhad') ||
    f.includes('1, 4 e 6') ||
    f.includes('1, 4, 6') ||
    f === 'filiais 1, 4 e 6' ||
    f === 'filiais 1, 4, 6'
  );
}

function ehRequisicaoAdmin(req) {
  const headers = req?.headers || {};
  const role = String(headers['x-user-role'] || req?.user?.role || '').trim().toUpperCase();
  const email = String(headers['x-user-email'] || req?.user?.email || '').trim().toLowerCase();
  return (
    role === 'ADMIN' ||
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com'
  );
}

// Resolve o escopo oficial de visibilidade para qualquer consulta de Uniformes:
// - Usuário comum com header x-user-filial: SEMPRE restrito ao próprio escopo (Cluster 1/4/6 ou Filial isolada)
// - ADMIN (ou chamada interna sem header de usuário): pode ver 'TODAS' ou filtrar qualquer filial/cluster
function resolverEscopoUniformes(req, filialQuery = '') {
  const headers = req?.headers || {};
  const isAdminReq = ehRequisicaoAdmin(req);
  const headerFilial = normalizarFilialUniforme(headers['x-user-filial'] || '');

  // Usuário não-admin: trava obrigatoriamente na filial cadastrada do usuário
  if (!isAdminReq && headerFilial) {
    if (ehCompartilhadaUniformes(headerFilial)) {
      return { modo: 'COMPARTILHADA_146', filial: 'Filiais 1, 4 e 6', isAdmin: false, headerFilial };
    }
    return { modo: 'ISOLADA', filial: headerFilial, isAdmin: false, headerFilial };
  }

  // Admin ou chamada filtrada diretamente por query
  const qNorm = normalizarFilialUniforme(filialQuery);
  if (!qNorm) {
    return { modo: 'TODAS', filial: '', isAdmin: isAdminReq, headerFilial };
  }
  if (ehCompartilhadaUniformes(qNorm)) {
    return { modo: 'COMPARTILHADA_146', filial: 'Filiais 1, 4 e 6', isAdmin: isAdminReq, headerFilial };
  }
  return { modo: 'ISOLADA', filial: qNorm, isAdmin: isAdminReq, headerFilial };
}

function clausulaSqlCompartilhada(coluna = 'filial') {
  return `(
    LOWER(TRIM(${coluna})) IN ('filial 1', 'filial 4', 'filial 6', '1', '4', '6')
    OR LOWER(TRIM(${coluna})) LIKE '%1, 4 e 6%'
    OR LOWER(TRIM(${coluna})) LIKE '%1, 4, 6%'
    OR LOWER(TRIM(${coluna})) LIKE '%compartilhad%'
  )`;
}

// Lista estoque consolidado (respeitando rigorosamente Cluster 1/4/6, Isolamento das demais e Visão Global apenas ADMIN)
export async function listEstoque(req, res) {
  try {
    await ensureTablesExist();
    const escopo = resolverEscopoUniformes(req, req.query?.filial);

    if (escopo.modo === 'COMPARTILHADA_146') {
      const sqlCompartilhado = `
        SELECT 
          MIN(id) AS id,
          'Filial 1' AS filial,
          departamento,
          tamanho,
          CAST(SUM(estado_novo_qtd) AS SIGNED) AS estado_novo_qtd,
          CAST(SUM(estado_usado_qtd) AS SIGNED) AS estado_usado_qtd,
          CAST(SUM(total_qtd) AS SIGNED) AS total_qtd,
          MAX(fabricante_principal) AS fabricante_principal,
          MIN(created_at) AS created_at,
          MAX(updated_at) AS updated_at
        FROM uniformes_estoque
        WHERE ${clausulaSqlCompartilhada('filial')}
        GROUP BY departamento, tamanho
        ORDER BY departamento ASC, tamanho ASC
      `;
      const [rows] = await pool.query(sqlCompartilhado);
      return res.json(rows);
    }

    if (escopo.modo === 'ISOLADA') {
      // Demais filiais totalmente isoladas (não compartilham nada com nenhuma outra filial)
      const sql = `SELECT * FROM uniformes_estoque WHERE LOWER(TRIM(filial)) = LOWER(TRIM(?)) ORDER BY departamento ASC, tamanho ASC`;
      const [rows] = await pool.query(sql, [escopo.filial]);
      return res.json(rows);
    }

    // Apenas ADMIN visualiza todas as filiais
    const sql = `SELECT * FROM uniformes_estoque ORDER BY filial ASC, departamento ASC, tamanho ASC`;
    const [rows] = await pool.query(sql);
    res.json(rows);
  } catch (error) {
    console.error('Erro ao listar estoque de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar estoque de uniformes.', details: error.message });
  }
}

// Lista histórico de movimentações (respeitando rigorosamente Cluster 1/4/6, Isolamento das demais e Visão Global apenas ADMIN)
export async function listMovimentacoes(req, res) {
  try {
    await ensureTablesExist();
    const escopo = resolverEscopoUniformes(req, req.query?.filial);

    if (escopo.modo === 'COMPARTILHADA_146') {
      const sql = `
        SELECT * FROM uniformes_movimentacoes 
        WHERE ${clausulaSqlCompartilhada('filial')}
        ORDER BY created_at DESC LIMIT 500
      `;
      const [rows] = await pool.query(sql);
      return res.json(rows);
    }

    if (escopo.modo === 'ISOLADA') {
      const sql = `SELECT * FROM uniformes_movimentacoes WHERE LOWER(TRIM(filial)) = LOWER(TRIM(?)) ORDER BY created_at DESC LIMIT 500`;
      const [rows] = await pool.query(sql, [escopo.filial]);
      return res.json(rows);
    }

    // Apenas ADMIN visualiza todas as filiais
    const sql = `SELECT * FROM uniformes_movimentacoes ORDER BY created_at DESC LIMIT 500`;
    const [rows] = await pool.query(sql);
    res.json(rows);
  } catch (error) {
    console.error('Erro ao listar movimentações de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar movimentações.', details: error.message });
  }
}

// Cadastrar Entrada de Uniforme (Novo ou Usado)
export async function cadastrarEntrada(req, res) {
  try {
    await ensureTablesExist();
    const {
      filial = '',
      filialUsuario = '',
      departamento,
      tamanho,
      quantidade,
      estado = 'Novo',
      fabricante = 'Jucicler',
      responsavel = 'Operador',
      observacoes = '',
      protocolo = '',
      protocoloFicha = '',
    } = req.body || {};

    if (!departamento || !quantidade || Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Departamento e quantidade válida são obrigatórios.' });
    }

    const escopo = resolverEscopoUniformes(req, filial || filialUsuario);
    const filialOperador =
      normalizarFilialUniforme(req?.headers?.['x-user-filial']) ||
      normalizarFilialUniforme(filialUsuario) ||
      'Filial 1';

    const filialInformada = normalizarFilialUniforme(filial);
    // Para usuários de filiais isoladas (não ADMIN), a entrada pertence estritamente à própria filial
    let filialFinal = filialInformada || filialOperador;
    if (!escopo.isAdmin && escopo.modo === 'ISOLADA') {
      filialFinal = escopo.filial;
    } else if (!escopo.isAdmin && escopo.modo === 'COMPARTILHADA_146' && !ehCompartilhadaUniformes(filialFinal)) {
      filialFinal = filialOperador;
    }

    const tamanhoFinal = String(tamanho || '').trim() || 'Único';
    const filialEstoque = ehCompartilhadaUniformes(filialFinal) ? 'Filial 1' : filialFinal;
    const qtd = parseInt(quantidade, 10);
    const estadoUniforme = String(estado).toLowerCase() === 'usado' ? 'Usado' : 'Novo';
    const fab = fabricante || 'Jucicler';
    const resp = responsavel || 'Operador';

    let protoEntrada = String(protocoloFicha || protocolo || '').trim();
    if (!protoEntrada) {
      const anoAtual = new Date().getFullYear();
      const { maxFu } = await obterMaioresSequenciasBanco(anoAtual);
      protoEntrada = `FU-${anoAtual}-${String(maxFu + 1).padStart(5, '0')}`;
    }
    await sincronizarContadorGlobalProtocolo(protoEntrada, '');
    // 1. Registra a movimentação de Entrada (com protocolo global sequencial e filial do operador para rastreabilidade)
    let movResult;
    try {
      const [resMov] = await pool.query(
        `INSERT INTO uniformes_movimentacoes 
          (protocolo, tipo, filial, departamento, tamanho, quantidade, estado, fabricante, responsavel, motivo, observacoes)
         VALUES (?, 'ENTRADA', ?, ?, ?, ?, ?, ?, ?, 'Entrada de Estoque', ?)`,
        [protoEntrada, filialFinal, departamento, tamanhoFinal, qtd, estadoUniforme, fab, resp, observacoes]
      );
      movResult = resMov;
    } catch (_) {
      const [resMov] = await pool.query(
        `INSERT INTO uniformes_movimentacoes 
          (tipo, filial, departamento, tamanho, quantidade, estado, fabricante, responsavel, motivo, observacoes)
         VALUES ('ENTRADA', ?, ?, ?, ?, ?, ?, ?, 'Entrada de Estoque', ?)`,
        [filialFinal, departamento, tamanhoFinal, qtd, estadoUniforme, fab, resp, observacoes]
      );
      movResult = resMov;
    }

    // 2. Atualiza ou insere no estoque consolidado (centralizado em 'Filial 1' para filiais 1, 4 e 6)
    const isNovo = estadoUniforme === 'Novo';
    const sqlEstoque = `
      INSERT INTO uniformes_estoque 
        (filial, departamento, tamanho, estado_novo_qtd, estado_usado_qtd, total_qtd, fabricante_principal)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        estado_novo_qtd = estado_novo_qtd + VALUES(estado_novo_qtd),
        estado_usado_qtd = estado_usado_qtd + VALUES(estado_usado_qtd),
        total_qtd = total_qtd + VALUES(total_qtd),
        fabricante_principal = VALUES(fabricante_principal)
    `;

    const novoQtd = isNovo ? qtd : 0;
    const usadoQtd = isNovo ? 0 : qtd;

    await pool.query(sqlEstoque, [
      filialEstoque,
      departamento,
      tamanhoFinal,
      novoQtd,
      usadoQtd,
      qtd,
      fab,
    ]);

    res.status(201).json({
      success: true,
      message: 'Entrada de uniforme cadastrada com sucesso!',
      movimentacaoId: movResult.insertId,
      protocolo: protoEntrada,
    });
  } catch (error) {
    console.error('Erro ao cadastrar entrada de uniforme:', error);
    res.status(500).json({ error: 'Erro ao cadastrar entrada de uniforme.', details: error.message });
  }
}

// Cadastrar Saída / Entrega de Uniforme
export async function cadastrarSaida(req, res) {
  try {
    await ensureTablesExist();
    const {
      filial = '',
      filialUsuario = '',
      departamento,
      tamanho,
      quantidade,
      estado = 'Novo',
      colaborador = '',
      cpf = '',
      matricula = '',
      funcao = '',
      protocoloFicha = '',
      protocolo = '',
      trocaDevolucao = false,
      responsavel = 'Operador',
      observacoes = '',
    } = req.body || {};

    if (!departamento || !quantidade || Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Departamento e quantidade válida são obrigatórios.' });
    }

    const escopo = resolverEscopoUniformes(req, filial || filialUsuario);
    const filialOperador =
      normalizarFilialUniforme(req?.headers?.['x-user-filial']) ||
      normalizarFilialUniforme(filialUsuario) ||
      'Filial 1';

    const filialInformada = normalizarFilialUniforme(filial);
    const filialEmBrancoNoForm = !filialInformada;

    // Garante que cada saída fique registrada e debite da filial correta do escopo (nunca vaza para Filial 1)
    let filialFinal = filialInformada || filialOperador;
    if (!escopo.isAdmin && escopo.modo === 'ISOLADA') {
      filialFinal = escopo.filial;
    } else if (!escopo.isAdmin && escopo.modo === 'COMPARTILHADA_146' && !ehCompartilhadaUniformes(filialFinal)) {
      filialFinal = filialOperador;
    }

    const tamanhoFinal = String(tamanho || '').trim() || 'Em branco (À caneta)';
    const filialNome = filialFinal;
    const qtd = parseInt(quantidade, 10);
    const estadoUniforme = String(estado).toLowerCase() === 'usado' ? 'Usado' : 'Novo';
    const isNovo = estadoUniforme === 'Novo';
    let protoFinal = String(protocoloFicha || protocolo || '').trim();
    if (!protoFinal) {
      const anoAtual = new Date().getFullYear();
      const { maxFu } = await obterMaioresSequenciasBanco(anoAtual);
      protoFinal = `FU-${anoAtual}-${String(maxFu + 1).padStart(5, '0')}`;
    }
    await sincronizarContadorGlobalProtocolo(protoFinal, '');

    // 1. Registra a movimentação de Saída (com a filial de registro para auditoria)
    const infoColaborador = [
      colaborador ? `Colaborador: ${colaborador}` : '',
      cpf ? `CPF: ${cpf}` : '',
      matricula ? `Matrícula: ${matricula}` : '',
      funcao ? `Função: ${funcao}` : '',
      protoFinal ? `Protocolo: ${protoFinal}` : '',
      filialEmBrancoNoForm ? '[Filial em branco no recibo]' : '',
      trocaDevolucao ? '[Troca c/ Devolução de Usado]' : '[Entrega Regular]',
    ].filter(Boolean).join(' • ');

    const motivoSaida = infoColaborador || 'Saída de Estoque';
    const obsFinal = observacoes ? `${observacoes} | ${infoColaborador}` : infoColaborador;

    let movInsertId = null;
    try {
      const [movResult] = await pool.query(
        `INSERT INTO uniformes_movimentacoes 
          (protocolo, tipo, filial, departamento, tamanho, quantidade, estado, responsavel, motivo, observacoes)
         VALUES (?, 'SAIDA', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [protoFinal, filialFinal, departamento, tamanhoFinal, qtd, estadoUniforme, responsavel || 'Operador', motivoSaida, obsFinal]
      );
      movInsertId = movResult.insertId;
    } catch (eMov) {
      const [movResult] = await pool.query(
        `INSERT INTO uniformes_movimentacoes 
          (tipo, filial, departamento, tamanho, quantidade, estado, responsavel, motivo, observacoes)
         VALUES ('SAIDA', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [filialFinal, departamento, tamanhoFinal, qtd, estadoUniforme, responsavel || 'Operador', motivoSaida, obsFinal]
      );
      movInsertId = movResult.insertId;
    }

    // 2. Determina de qual filial debitar o estoque físico
    let filialDebito = filialNome;
    if (ehCompartilhadaUniformes(filialNome)) {
      filialDebito = 'Filial 1';
    }

    // 3. Subtrai do estoque consolidado
    const colQtd = isNovo ? 'estado_novo_qtd' : 'estado_usado_qtd';
    if (tamanho && tamanho.trim() && tamanho.trim() !== 'Em branco (À caneta)') {
      const sqlSubtrai = isNovo
        ? `UPDATE uniformes_estoque 
           SET estado_novo_qtd = GREATEST(0, estado_novo_qtd - ?), 
               total_qtd = GREATEST(0, total_qtd - ?) 
           WHERE (filial = ? OR (filial IN ('Filial 1', 'Filial 4', 'Filial 6') AND ? IN ('Filial 1', 'Filial 4', 'Filial 6'))) 
             AND departamento = ? AND tamanho = ?`
        : `UPDATE uniformes_estoque 
           SET estado_usado_qtd = GREATEST(0, estado_usado_qtd - ?), 
               total_qtd = GREATEST(0, total_qtd - ?) 
           WHERE (filial = ? OR (filial IN ('Filial 1', 'Filial 4', 'Filial 6') AND ? IN ('Filial 1', 'Filial 4', 'Filial 6'))) 
             AND departamento = ? AND tamanho = ?`;
      await pool.query(sqlSubtrai, [qtd, qtd, filialDebito, filialDebito, departamento, tamanho.trim()]);
    } else {
      // Tamanho em branco: busca no estoque do departamento a linha que possua saldo disponível
      const [linhasEstoque] = await pool.query(
        `SELECT id, ${colQtd} AS saldo 
         FROM uniformes_estoque 
         WHERE (filial = ? OR (filial IN ('Filial 1', 'Filial 4', 'Filial 6') AND ? IN ('Filial 1', 'Filial 4', 'Filial 6')))
           AND departamento = ? 
           AND ${colQtd} > 0 
         ORDER BY ${colQtd} DESC LIMIT 1`,
        [filialDebito, filialDebito, departamento]
      );
      if (linhasEstoque && linhasEstoque.length > 0) {
        const sqlSubtraiId = isNovo
          ? `UPDATE uniformes_estoque 
             SET estado_novo_qtd = GREATEST(0, estado_novo_qtd - ?), 
                 total_qtd = GREATEST(0, total_qtd - ?) 
             WHERE id = ?`
          : `UPDATE uniformes_estoque 
             SET estado_usado_qtd = GREATEST(0, estado_usado_qtd - ?), 
                 total_qtd = GREATEST(0, total_qtd - ?) 
             WHERE id = ?`;
        await pool.query(sqlSubtraiId, [qtd, qtd, linhasEstoque[0].id]);
      }
    }

    // 4. Grava / Atualiza automaticamente a Ficha do Colaborador no Banco de Dados
    let fichaAtualizada = null;
    if (colaborador && String(colaborador).trim() && String(colaborador).trim() !== 'Em branco (À caneta)') {
      try {
        fichaAtualizada = await atualizarFichaColaboradorNoBanco({
          ...req.body,
          filial: filialFinal,
          tamanho: tamanhoFinal,
          protocolo: protoFinal,
          protocoloFicha: protoFinal,
          movimentacaoId: movInsertId,
        });
      } catch (errFicha) {
        console.warn('[Uniformes Fichas] Aviso ao atualizar ficha do colaborador:', errFicha.message);
      }
    }

    res.json({
      success: true,
      message: 'Saída de uniforme registrada com sucesso!',
      movimentacaoId: movInsertId,
      ficha: fichaAtualizada,
    });
  } catch (error) {
    console.error('Erro ao cadastrar saída de uniforme:', error);
    res.status(500).json({ error: 'Erro ao cadastrar saída.', details: error.message });
  }
}

// Excluir ou Estornar Movimentação
export async function deleteMovimentacao(req, res) {
  try {
    await ensureTablesExist();
    const { id } = req.params;
    await pool.query('DELETE FROM uniformes_movimentacoes WHERE id = ?', [id]);
    res.json({ success: true, message: 'Movimentação removida.' });
  } catch (error) {
    console.error('Erro ao excluir movimentação:', error);
    res.status(500).json({ error: 'Erro ao excluir movimentação.' });
  }
}

// Lista envios de uniformes (respeitando Cluster 1/4/6, Isolamento das demais e Visão Global apenas ADMIN)
export async function listEnvios(req, res) {
  try {
    await ensureTablesExist();
    const { filialDestino, status } = req.query;
    const escopo = resolverEscopoUniformes(req, filialDestino);
    let sql = `SELECT * FROM uniformes_envios WHERE 1=1`;
    const params = [];

    if (escopo.modo === 'COMPARTILHADA_146') {
      sql += ` AND ${clausulaSqlCompartilhada('filial_destino')}`;
    } else if (escopo.modo === 'ISOLADA') {
      sql += ` AND LOWER(TRIM(filial_destino)) = LOWER(TRIM(?))`;
      params.push(escopo.filial);
    }

    if (status && status.trim() && status.toLowerCase() !== 'todos') {
      sql += ` AND status = ?`;
      params.push(status.trim());
    }

    sql += ` ORDER BY created_at DESC LIMIT 200`;
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error('Erro ao listar envios de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar envios.', details: error.message });
  }
}

// Cadastrar Envio em Massa (Status A_CAMINHO)
export async function cadastrarEnvio(req, res) {
  try {
    await ensureTablesExist();
    const {
      numeroEnvio,
      filialOrigem = 'Filial 1',
      filialDestino = 'Filial 2',
      enviadoPor = 'Operador',
      quemIraReceber = '',
      funcaoRecebedor = '',
      motorista = '',
      totalPecas = 0,
      itens = [],
      observacoes = '',
    } = req.body || {};

    if (!numeroEnvio || !filialDestino) {
      return res.status(400).json({ error: 'Número de envio e filial de destino são obrigatórios.' });
    }

    const [result] = await pool.query(
      `INSERT INTO uniformes_envios 
        (numero_envio, filial_origem, filial_destino, enviado_por, quem_ira_receber, funcao_recebedor, motorista, total_pecas, itens, status, observacoes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'A_CAMINHO', ?)
       ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        itens = VALUES(itens),
        total_pecas = VALUES(total_pecas)`,
      [
        numeroEnvio.trim(),
        filialOrigem.trim(),
        filialDestino.trim(),
        enviadoPor.trim(),
        quemIraReceber.trim(),
        funcaoRecebedor.trim(),
        motorista.trim(),
        parseInt(totalPecas || 0, 10),
        JSON.stringify(itens || []),
        observacoes.trim(),
      ]
    );

    await sincronizarContadorGlobalProtocolo('', numeroEnvio.trim());

    res.json({
      success: true,
      message: 'Envio registrado com sucesso!',
      id: result.insertId,
      numeroEnvio,
    });
  } catch (error) {
    console.error('Erro ao cadastrar envio de uniformes:', error);
    res.status(500).json({ error: 'Erro ao cadastrar envio.', details: error.message });
  }
}

// Receber Envio e Integrar Itens ao Estoque da Filial de Destino
export async function receberEnvio(req, res) {
  try {
    await ensureTablesExist();
    const { envioId, numeroEnvio, numeroDigitado, responsavel = 'Operador' } = req.body || {};

    let envio = null;
    if (envioId) {
      const [rows] = await pool.query('SELECT * FROM uniformes_envios WHERE id = ?', [envioId]);
      if (rows && rows.length > 0) envio = rows[0];
    } else if (numeroEnvio) {
      const [rows] = await pool.query('SELECT * FROM uniformes_envios WHERE numero_envio = ?', [numeroEnvio.trim()]);
      if (rows && rows.length > 0) envio = rows[0];
    }

    if (!envio) {
      return res.status(404).json({ error: 'Remessa de envio não encontrada.' });
    }

    // Validação estrita: o número digitado DEVE coincidir com o número oficial da Guia
    const esperado = String(envio.numero_envio || '').trim().toUpperCase();
    const informado = String(numeroDigitado || '').trim().toUpperCase();

    if (!informado || esperado !== informado) {
      return res.status(400).json({
        error: `Número de envio inválido! O número informado (${informado || 'vazio'}) não confere com o romaneio oficial (${esperado}).`,
      });
    }

    if (envio.status === 'RECEBIDO') {
      return res.status(400).json({ error: 'Esta remessa já foi recebida e integrada anteriormente.' });
    }

    // Integra cada item ao estoque da filial de destino
    const itens = typeof envio.itens === 'string' ? JSON.parse(envio.itens) : (envio.itens || []);
    const filialDestino = envio.filial_destino || 'Filial 1';

    for (const item of itens) {
      const qtd = parseInt(item.quantidade || 0, 10);
      if (qtd <= 0) continue;
      const estadoUniforme = String(item.estado || 'Novo').toLowerCase() === 'usado' ? 'Usado' : 'Novo';
      const isNovo = estadoUniforme === 'Novo';
      const fab = item.fabricante || 'Jucicler';

      // 1. Registra movimentação de ENTRADA na filial de destino
      await pool.query(
        `INSERT INTO uniformes_movimentacoes 
          (tipo, filial, departamento, tamanho, quantidade, estado, fabricante, responsavel, motivo, observacoes)
         VALUES ('ENTRADA', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          filialDestino,
          item.departamento,
          item.tamanho,
          qtd,
          estadoUniforme,
          fab,
          responsavel,
          `Recebimento de Transferência #${esperado}`,
          `[Recebido de ${envio.filial_origem}] Remessa oficial #${esperado}`,
        ]
      );

      // 2. Atualiza ou insere no estoque consolidado
      await pool.query(
        `INSERT INTO uniformes_estoque 
          (filial, departamento, tamanho, estado_novo_qtd, estado_usado_qtd, total_qtd, fabricante_principal)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          estado_novo_qtd = estado_novo_qtd + VALUES(estado_novo_qtd),
          estado_usado_qtd = estado_usado_qtd + VALUES(estado_usado_qtd),
          total_qtd = total_qtd + VALUES(total_qtd),
          fabricante_principal = VALUES(fabricante_principal)`,
        [
          filialDestino,
          item.departamento,
          item.tamanho,
          isNovo ? qtd : 0,
          isNovo ? 0 : qtd,
          qtd,
          fab,
        ]
      );
    }

    // Atualiza status da remessa para RECEBIDO
    await pool.query(
      `UPDATE uniformes_envios 
       SET status = 'RECEBIDO', recebido_por = ?, recebido_em = NOW() 
       WHERE id = ?`,
      [responsavel, envio.id]
    );

    res.json({
      success: true,
      message: `Remessa ${esperado} recebida com sucesso! ${itens.length} itens integrados ao estoque de ${filialDestino}.`,
      numeroEnvio: esperado,
    });
  } catch (error) {
    console.error('Erro ao processar recebimento de envio de uniformes:', error);
    res.status(500).json({ error: 'Erro ao processar recebimento.', details: error.message });
  }
}

/**
 * Atualiza ou insere a ficha individual do colaborador no banco de dados
 * computando totais de entregues, devolvidos, extraviados e danificados.
 */
export async function atualizarFichaColaboradorNoBanco(dados) {
  await ensureTablesExist();
  const nomeColab = String(dados.colaborador || dados.nome || '').trim();
  if (!nomeColab) return null;

  const rawCpf = String(dados.cpf || '').replace(/\D/g, '');
  const chave = rawCpf && rawCpf.length >= 6
    ? `cpf_${rawCpf}`
    : (dados.matricula && String(dados.matricula).trim()
      ? `mat_${String(dados.matricula).trim().toLowerCase()}_${nomeColab.toLowerCase()}`
      : `nome_${nomeColab.toLowerCase()}`);

  const protocolo = dados.protocoloFicha || dados.protocolo || `FU-${new Date().getFullYear()}-00001`;
  const filial = dados.filial || 'Filial 1';
  const funcao = dados.funcao || '';
  const matricula = dados.matricula || '';
  const cpf = dados.cpf || '';
  const qtd = parseInt(dados.quantidade || 1, 10);
  const resp = dados.responsavel || 'Operador';
  const obs = dados.observacoes || '';

  const isTroca = Boolean(dados.isTroca || dados.trocaDevolucao);
  const recolheuVelho = dados.recolheuVelho !== undefined ? Boolean(dados.recolheuVelho) : (dados.trocaDevolucao ? true : !dados.trocaSemDevolucao);
  const ehTrocaComDevolucao = isTroca && recolheuVelho;
  const ehTrocaSemDevolucao = isTroca && !recolheuVelho;

  // Busca ficha atual do colaborador no banco caso já exista
  const [existentes] = await pool.query('SELECT * FROM uniformes_fichas WHERE colaborador_chave = ?', [chave]);
  let ficha = existentes && existentes.length > 0 ? existentes[0] : null;

  let totalEntregues = ficha ? Number(ficha.total_entregues || 0) : 0;
  let totalDevolvidos = ficha ? Number(ficha.total_devolvidos || 0) : 0;
  let totalExtraviados = ficha ? Number(ficha.total_extraviados || 0) : 0;
  let totalDanificados = ficha ? Number(ficha.total_danificados || 0) : 0;
  let trocasRealizadas = ficha ? Number(ficha.trocas_realizadas || 0) : 0;
  let termoExtravioAtivo = ficha ? Boolean(ficha.termo_extravio_ativo) : false;

  let itensDetalhados = [];
  try {
    itensDetalhados = ficha && ficha.itens_detalhados
      ? (typeof ficha.itens_detalhados === 'string' ? JSON.parse(ficha.itens_detalhados) : ficha.itens_detalhados)
      : [];
  } catch (_) {
    itensDetalhados = [];
  }

  let historicoMovs = [];
  try {
    historicoMovs = ficha && ficha.historico_movimentacoes
      ? (typeof ficha.historico_movimentacoes === 'string' ? JSON.parse(ficha.historico_movimentacoes) : ficha.historico_movimentacoes)
      : [];
  } catch (_) {
    historicoMovs = [];
  }

  // Incrementos da operação atual
  totalEntregues += qtd;

  if (ehTrocaComDevolucao) {
    totalDevolvidos += qtd; // Peça velha devolvida
    totalDanificados += qtd; // Peça velha danificada substituída
    trocasRealizadas += 1;
  } else if (ehTrocaSemDevolucao) {
    totalExtraviados += qtd; // Peça extraviada / não devolvida
    trocasRealizadas += 1;
    termoExtravioAtivo = true;
  }

  const saldoEmUso = Math.max(0, totalEntregues - totalDevolvidos - totalExtraviados);

  // Atualiza item específico na lista detalhada
  const descItem = `${dados.departamento || 'Uniforme'} (${dados.tamanho || 'U'})`;
  const idxItem = itensDetalhados.findIndex(
    (it) => it.descricao === descItem || (it.departamento === dados.departamento && it.tamanho === dados.tamanho)
  );

  if (idxItem !== -1) {
    itensDetalhados[idxItem].entregues = (itensDetalhados[idxItem].entregues || 0) + qtd;
    if (ehTrocaComDevolucao) {
      itensDetalhados[idxItem].devolvidos = (itensDetalhados[idxItem].devolvidos || 0) + qtd;
      itensDetalhados[idxItem].danificados = (itensDetalhados[idxItem].danificados || 0) + qtd;
    }
    if (ehTrocaSemDevolucao) {
      itensDetalhados[idxItem].extraviados = (itensDetalhados[idxItem].extraviados || 0) + qtd;
    }
    itensDetalhados[idxItem].saldo = Math.max(
      0,
      (itensDetalhados[idxItem].entregues || 0) -
      (itensDetalhados[idxItem].devolvidos || 0) -
      (itensDetalhados[idxItem].extraviados || 0)
    );
  } else {
    itensDetalhados.push({
      descricao: descItem,
      departamento: dados.departamento || 'Uniforme',
      tamanho: dados.tamanho || 'U',
      entregues: qtd,
      devolvidos: ehTrocaComDevolucao ? qtd : 0,
      extraviados: ehTrocaSemDevolucao ? qtd : 0,
      danificados: ehTrocaComDevolucao ? qtd : 0,
      saldo: ehTrocaComDevolucao ? 0 : qtd,
    });
  }

  // Registra no histórico de movimentações da ficha
  const novoEventoHistorico = {
    id: Date.now(),
    tipo: isTroca ? (recolheuVelho ? 'TROCA_COM_DEVOLUCAO' : 'TROCA_SEM_DEVOLUCAO_EXTRAVIO') : 'ENTREGA',
    protocolo: protocolo,
    departamento: dados.departamento,
    tamanho: dados.tamanho,
    quantidade: qtd,
    estado: dados.estado || 'Novo',
    recolheuVelho,
    motivoNaoDevolucao: dados.motivoNaoDevolucao || '',
    informativoManual: dados.informativoManual || '',
    observacoes: obs,
    responsavel: resp,
    filial: filial,
    data: new Date().toISOString(),
  };
  historicoMovs.unshift(novoEventoHistorico);

  const sqlUpsert = `
    INSERT INTO uniformes_fichas 
      (protocolo, colaborador_chave, colaborador_nome, cpf, matricula, funcao, filial, 
       total_entregues, total_devolvidos, total_extraviados, total_danificados, saldo_em_uso, 
       trocas_realizadas, termo_extravio_ativo, itens_detalhados, historico_movimentacoes, 
       ultima_movimentacao, ultimo_responsavel)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
    ON DUPLICATE KEY UPDATE
      protocolo = VALUES(protocolo),
      colaborador_nome = VALUES(colaborador_nome),
      cpf = COALESCE(NULLIF(VALUES(cpf), ''), cpf),
      matricula = COALESCE(NULLIF(VALUES(matricula), ''), matricula),
      funcao = COALESCE(NULLIF(VALUES(funcao), ''), funcao),
      filial = VALUES(filial),
      total_entregues = VALUES(total_entregues),
      total_devolvidos = VALUES(total_devolvidos),
      total_extraviados = VALUES(total_extraviados),
      total_danificados = VALUES(total_danificados),
      saldo_em_uso = VALUES(saldo_em_uso),
      trocas_realizadas = VALUES(trocas_realizadas),
      termo_extravio_ativo = VALUES(termo_extravio_ativo),
      itens_detalhados = VALUES(itens_detalhados),
      historico_movimentacoes = VALUES(historico_movimentacoes),
      ultima_movimentacao = NOW(),
      ultimo_responsavel = VALUES(ultimo_responsavel)
  `;

  await pool.query(sqlUpsert, [
    protocolo,
    chave,
    nomeColab,
    cpf,
    matricula,
    funcao,
    filial,
    totalEntregues,
    totalDevolvidos,
    totalExtraviados,
    totalDanificados,
    saldoEmUso,
    trocasRealizadas,
    termoExtravioAtivo ? 1 : 0,
    JSON.stringify(itensDetalhados),
    JSON.stringify(historicoMovs),
    resp,
  ]);

  return {
    chave,
    protocolo,
    nome: nomeColab,
    totalEntregues,
    totalDevolvidos,
    totalExtraviados,
    totalDanificados,
    saldoEmUso,
    trocasRealizadas,
    termoExtravioAtivo,
  };
}

// Lista todas as fichas de colaboradores (respeitando Cluster 1/4/6, Isolamento das demais e Visão Global apenas ADMIN)
export async function listFichas(req, res) {
  try {
    await ensureTablesExist();
    const escopo = resolverEscopoUniformes(req, req.query?.filial);
    let sql = 'SELECT * FROM uniformes_fichas WHERE 1=1';
    const params = [];

    if (escopo.modo === 'COMPARTILHADA_146') {
      sql += ` AND ${clausulaSqlCompartilhada('filial')}`;
    } else if (escopo.modo === 'ISOLADA') {
      sql += ' AND LOWER(TRIM(filial)) = LOWER(TRIM(?))';
      params.push(escopo.filial);
    }

    sql += ' ORDER BY ultima_movimentacao DESC, updated_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error('Erro ao listar fichas de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar fichas de uniformes.', details: error.message });
  }
}

// Endpoint para gravar ou atualizar a ficha de um colaborador
export async function gravarFichaColaborador(req, res) {
  try {
    await ensureTablesExist();
    const dados = req.body || {};
    const resultado = await atualizarFichaColaboradorNoBanco(dados);
    res.json({ success: true, resultado });
  } catch (error) {
    console.error('Erro ao gravar ficha no banco:', error);
    res.status(500).json({ error: 'Erro ao gravar ficha no banco.', details: error.message });
  }
}

// Sincroniza em lote a lista completa de fichas de colaboradores com o banco de dados
export async function sincronizarFichas(req, res) {
  try {
    await ensureTablesExist();
    const { fichas } = req.body || {};
    if (!Array.isArray(fichas) || fichas.length === 0) {
      return res.json({ success: true, count: 0 });
    }

    let sincronizados = 0;
    for (const f of fichas) {
      const nomeColab = String(f.nome || f.colaborador || '').trim();
      if (!nomeColab) continue;

      const rawCpf = String(f.cpf || '').replace(/\D/g, '');
      const chave =
        f.key ||
        (rawCpf && rawCpf.length >= 6
          ? `cpf_${rawCpf}`
          : f.matricula && String(f.matricula).trim()
            ? `mat_${String(f.matricula).trim().toLowerCase()}_${nomeColab.toLowerCase()}`
            : `nome_${nomeColab.toLowerCase()}`);

      const protocolo = f.protocoloFicha || f.protocolo || `FU-${new Date().getFullYear()}-00001`;
      const filial = f.filial || 'Filial 1';
      const funcao = f.funcao || '';
      const matricula = f.matricula || '';
      const cpf = f.cpf || '';
      const totalEntregues = Number(f.total_entregues || f.totalItens || 0);
      const totalDevolvidos = Number(f.total_devolvidos || 0);
      const totalExtraviados = Number(f.total_extraviados || f.trocasSemDevolucao || 0);
      const totalDanificados = Number(f.total_danificados || 0);
      const trocasRealizadas = Number(f.trocas_realizadas || f.trocasRealizadas || 0);
      const saldoEmUso = Number(f.saldo_em_uso || Math.max(0, totalEntregues - totalDevolvidos - totalExtraviados));
      const termoAtivo = Boolean(f.termo_extravio_ativo || f.trocasSemDevolucao > 0);
      const resp = f.ultimoResponsavel || 'Operador';

      const sqlUpsert = `
        INSERT INTO uniformes_fichas 
          (protocolo, colaborador_chave, colaborador_nome, cpf, matricula, funcao, filial, 
           total_entregues, total_devolvidos, total_extraviados, total_danificados, saldo_em_uso, 
           trocas_realizadas, termo_extravio_ativo, itens_detalhados, historico_movimentacoes, 
           ultima_movimentacao, ultimo_responsavel)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          protocolo = VALUES(protocolo),
          colaborador_nome = VALUES(colaborador_nome),
          cpf = COALESCE(NULLIF(VALUES(cpf), ''), cpf),
          matricula = COALESCE(NULLIF(VALUES(matricula), ''), matricula),
          funcao = COALESCE(NULLIF(VALUES(funcao), ''), funcao),
          filial = VALUES(filial),
          total_entregues = VALUES(total_entregues),
          total_devolvidos = VALUES(total_devolvidos),
          total_extraviados = VALUES(total_extraviados),
          total_danificados = VALUES(total_danificados),
          saldo_em_uso = VALUES(saldo_em_uso),
          trocas_realizadas = VALUES(trocas_realizadas),
          termo_extravio_ativo = VALUES(termo_extravio_ativo),
          itens_detalhados = VALUES(itens_detalhados),
          historico_movimentacoes = VALUES(historico_movimentacoes),
          ultima_movimentacao = VALUES(ultima_movimentacao),
          ultimo_responsavel = VALUES(ultimo_responsavel)
      `;

      await pool.query(sqlUpsert, [
        protocolo,
        chave,
        nomeColab,
        cpf,
        matricula,
        funcao,
        filial,
        totalEntregues,
        totalDevolvidos,
        totalExtraviados,
        totalDanificados,
        saldoEmUso,
        trocasRealizadas,
        termoAtivo ? 1 : 0,
        JSON.stringify(f.itensAtivos || f.itens_detalhados || []),
        JSON.stringify(f.historico || f.historico_movimentacoes || []),
        f.ultimaMovimentacao ? new Date(f.ultimaMovimentacao) : new Date(),
        resp,
      ]);
      sincronizados += 1;
    }

    res.json({ success: true, sincronizados });
  } catch (error) {
    console.error('Erro ao sincronizar fichas no banco:', error);
    res.status(500).json({ error: 'Erro ao sincronizar fichas no banco.', details: error.message });
  }
}

// ==========================================
// RASCUNHOS DE UNIFORMES NO BANCO DE DADOS
// ==========================================

// Listar Rascunhos de Uniformes (Cluster 1/4/6 compartilha entre si; demais filiais 100% isoladas; somente ADMIN vê tudo)
export async function listRascunhos(req, res) {
  try {
    await ensureTablesExist();
    const { tipo, filial, escopo: escopoParam } = req.query;
    const isAdminReq = ehRequisicaoAdmin(req);
    // Somente ADMIN pode requisitar a visão global irrestrita (escopo=admin_global)
    const escopo =
      isAdminReq && escopoParam === 'admin_global'
        ? { modo: 'TODAS', filial: '', isAdmin: true }
        : resolverEscopoUniformes(req, filial);
    let sql = 'SELECT * FROM uniformes_rascunhos WHERE 1=1';
    const params = [];
    if (tipo && tipo !== 'TODOS') {
      sql += ' AND tipo = ?';
      params.push(tipo);
    }

    if (escopo.modo === 'COMPARTILHADA_146') {
      // Filiais 1, 4 e 6 compartilham estoque, rascunhos e edições entre todos os usuários dessas 3 filiais
      sql += ` AND ${clausulaSqlCompartilhada('filial')}`;
    } else if (escopo.modo === 'ISOLADA') {
      // Demais filiais NÃO compartilham nada com nenhuma outra filial
      sql += ' AND LOWER(TRIM(filial)) = LOWER(TRIM(?))';
      params.push(escopo.filial);
    }

    sql += ' ORDER BY atualizado_em DESC';
    const [rows] = await pool.query(sql, params);
    const rascunhos = rows.map((r) => {
      const dadosParsed = typeof r.dados === 'string' ? JSON.parse(r.dados) : (r.dados || {});
      return {
        id: r.id,
        tipo: r.tipo,
        identificador: r.identificador,
        detalhes: r.detalhes,
        filial: r.filial || dadosParsed.filialUsuario || dadosParsed.filial || '',
        criadoPor: r.criado_por || dadosParsed.criadoPor || 'Operador',
        atualizadoPor: dadosParsed.atualizadoPor || r.criado_por || dadosParsed.criadoPor || 'Operador',
        dados: dadosParsed,
        criadoEm: r.criado_em,
        atualizadoEm: r.atualizado_em,
      };
    });
    res.json(rascunhos);
  } catch (error) {
    console.error('Erro ao listar rascunhos de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar rascunhos.', details: error.message });
  }
}

// Salvar / Atualizar Rascunho de Uniformes (sempre vinculado à filial do operador)
export async function salvarRascunho(req, res) {
  try {
    await ensureTablesExist();
    const {
      id,
      tipo = 'ENTREGA',
      identificador = '',
      detalhes = '',
      filial = '',
      filialUsuario = '',
      criadoPor = '',
      dados = {},
    } = req.body || {};
    if (!id) {
      return res.status(400).json({ error: 'ID do rascunho é obrigatório.' });
    }

    const escopo = resolverEscopoUniformes(req, filialUsuario || filial);
    const filialHeader = normalizarFilialUniforme(req?.headers?.['x-user-filial']);

    // Prioriza sempre a filial cadastrada do operador; para não-admin de filial isolada, força sua própria filial
    let filialFinal =
      filialHeader ||
      normalizarFilialUniforme(filialUsuario) ||
      normalizarFilialUniforme(filial) ||
      normalizarFilialUniforme(dados?.filialUsuario) ||
      normalizarFilialUniforme(dados?.filial) ||
      'Filial 1';

    if (!escopo.isAdmin && escopo.modo === 'ISOLADA') {
      filialFinal = escopo.filial;
    } else if (escopo.isAdmin) {
      filialFinal =
        normalizarFilialUniforme(filial) ||
        normalizarFilialUniforme(filialUsuario) ||
        normalizarFilialUniforme(dados?.filial) ||
        filialFinal;
    }

    const autorFinal = String(criadoPor || dados?.criadoPor || 'Operador').trim() || 'Operador';
    const dadosEnriquecidos = {
      ...(dados || {}),
      filialUsuario: filialFinal,
      criadoPor: dados?.criadoPor || autorFinal,
      atualizadoPor: autorFinal,
    };

    const sql = `
      INSERT INTO uniformes_rascunhos (id, tipo, identificador, detalhes, filial, criado_por, dados, atualizado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        tipo = VALUES(tipo),
        identificador = VALUES(identificador),
        detalhes = VALUES(detalhes),
        filial = VALUES(filial),
        criado_por = COALESCE(NULLIF(criado_por, ''), VALUES(criado_por)),
        dados = VALUES(dados),
        atualizado_em = NOW()
    `;
    await pool.query(sql, [
      String(id),
      String(tipo),
      String(identificador),
      String(detalhes),
      filialFinal,
      autorFinal,
      JSON.stringify(dadosEnriquecidos),
    ]);

    res.json({
      success: true,
      filial: filialFinal,
      criadoPor: autorFinal,
      message: 'Rascunho salvo no banco com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao salvar rascunho de uniforme:', error);
    res.status(500).json({ error: 'Erro ao salvar rascunho.', details: error.message });
  }
}

// Excluir Rascunho de Uniforme (restrito ao escopo da filial do usuário ou ADMIN)
export async function deleteRascunho(req, res) {
  try {
    await ensureTablesExist();
    const { id } = req.params;
    const escopo = resolverEscopoUniformes(req);
    if (escopo.modo === 'COMPARTILHADA_146') {
      await pool.query(`DELETE FROM uniformes_rascunhos WHERE id = ? AND ${clausulaSqlCompartilhada('filial')}`, [id]);
    } else if (escopo.modo === 'ISOLADA') {
      await pool.query('DELETE FROM uniformes_rascunhos WHERE id = ? AND LOWER(TRIM(filial)) = LOWER(TRIM(?))', [id, escopo.filial]);
    } else {
      await pool.query('DELETE FROM uniformes_rascunhos WHERE id = ?', [id]);
    }
    res.json({ success: true, message: 'Rascunho removido do banco.' });
  } catch (error) {
    console.error('Erro ao excluir rascunho de uniforme:', error);
    res.status(500).json({ error: 'Erro ao excluir rascunho.' });
  }
}

// Limpar Rascunhos de Uniformes (apenas dentro do escopo do usuário; ADMIN limpa tudo)
export async function clearRascunhos(req, res) {
  try {
    await ensureTablesExist();
    const escopo = resolverEscopoUniformes(req, req.query?.filial);
    if (escopo.modo === 'COMPARTILHADA_146') {
      await pool.query(`DELETE FROM uniformes_rascunhos WHERE ${clausulaSqlCompartilhada('filial')}`);
    } else if (escopo.modo === 'ISOLADA') {
      await pool.query('DELETE FROM uniformes_rascunhos WHERE LOWER(TRIM(filial)) = LOWER(TRIM(?))', [escopo.filial]);
    } else {
      await pool.query('DELETE FROM uniformes_rascunhos');
    }
    res.json({ success: true, message: 'Rascunhos do escopo foram limpos.' });
  } catch (error) {
    console.error('Erro ao limpar rascunhos de uniformes:', error);
    res.status(500).json({ error: 'Erro ao limpar rascunhos.' });
  }
}

// ==========================================
// SEQUÊNCIA OFICIAL DE PROTOCOLOS (FU & UNIFI)
// ==========================================

async function obterMaioresSequenciasBanco(ano, pisoLocalFu = 0, pisoLocalUnifi = 0) {
  let maxFu = Math.max(0, parseInt(pisoLocalFu, 10) || 0);
  let maxUnifi = Math.max(0, parseInt(pisoLocalUnifi, 10) || 0);

  const regexFu = new RegExp(`FU-${ano}-(\\d+)`, 'i');
  const regexUnifi = new RegExp(`(?:Unifi|ENV)-${ano}-(\\d+)`, 'i');

  const extrair = (texto) => {
    if (!texto) return;
    const str = String(texto);
    const mFu = str.match(regexFu);
    if (mFu && mFu[1]) {
      const v = parseInt(mFu[1], 10);
      if (v > maxFu) maxFu = v;
    }
    const mUnifi = str.match(regexUnifi);
    if (mUnifi && mUnifi[1]) {
      const v = parseInt(mUnifi[1], 10);
      if (v > maxUnifi) maxUnifi = v;
    }
  };

  // 1. Lê contadores salvos em uniformes_protocolos_seq
  const [seqRows] = await pool.query(
    'SELECT chave, ultimo_numero FROM uniformes_protocolos_seq WHERE chave IN (?, ?)',
    [`FU_${ano}`, `UNIFI_${ano}`]
  );
  (seqRows || []).forEach((r) => {
    if (r.chave === `FU_${ano}`) maxFu = Math.max(maxFu, Number(r.ultimo_numero) || 0);
    if (r.chave === `UNIFI_${ano}`) maxUnifi = Math.max(maxUnifi, Number(r.ultimo_numero) || 0);
  });

  // 2. Varre protocolos existentes em uniformes_fichas
  try {
    const [fRows] = await pool.query('SELECT protocolo FROM uniformes_fichas WHERE protocolo LIKE ?', [`%-${ano}-%`]);
    (fRows || []).forEach((r) => extrair(r.protocolo));
  } catch (_) { }

  // 3. Varre protocolos existentes em uniformes_movimentacoes
  try {
    const [mRows] = await pool.query('SELECT protocolo, observacoes FROM uniformes_movimentacoes WHERE protocolo LIKE ? OR observacoes LIKE ?', [`%-${ano}-%`, `%-${ano}-%`]);
    (mRows || []).forEach((r) => {
      extrair(r.protocolo);
      extrair(r.observacoes);
    });
  } catch (_) { }

  // 4. Varre números existentes em uniformes_envios
  try {
    const [eRows] = await pool.query('SELECT numero_envio FROM uniformes_envios WHERE numero_envio LIKE ?', [`%-${ano}-%`]);
    (eRows || []).forEach((r) => extrair(r.numero_envio));
  } catch (_) { }

  // 5. Varre protocolos existentes em uniformes_fichas_impressas (GLOBAL, todas as filiais)
  try {
    const [fiRows] = await pool.query(
      'SELECT protocolo, codigo_registro FROM uniformes_fichas_impressas WHERE protocolo LIKE ? OR codigo_registro LIKE ?',
      [`%-${ano}-%`, `%-${ano}-%`]
    );
    (fiRows || []).forEach((r) => {
      extrair(r.protocolo);
      extrair(r.codigo_registro);
    });
  } catch (_) {}

  // 6. Valida também a quantidade real de movimentações, fichas, envios e fichas impressas já registradas no ano
  // (garante continuidade mesmo para movimentações históricas gravadas sem protocolo explícito)
  let totalMovsAno = 0;
  try {
    const [cntMovs] = await pool.query(
      'SELECT COUNT(*) AS total FROM uniformes_movimentacoes WHERE YEAR(created_at) = ?',
      [ano]
    );
    totalMovsAno = Number(cntMovs?.[0]?.total) || 0;
  } catch (_) {}

  let totalFichasAno = 0;
  try {
    const [cntFichas] = await pool.query(
      'SELECT COUNT(*) AS total FROM uniformes_fichas WHERE YEAR(created_at) = ?',
      [ano]
    );
    totalFichasAno = Number(cntFichas?.[0]?.total) || 0;
  } catch (_) {}

  let totalEnviosAno = 0;
  try {
    const [cntEnvios] = await pool.query(
      'SELECT COUNT(*) AS total FROM uniformes_envios WHERE YEAR(created_at) = ?',
      [ano]
    );
    totalEnviosAno = Number(cntEnvios?.[0]?.total) || 0;
  } catch (_) {}

  let totalFichasImpressasAno = 0;
  try {
    const [cntFi] = await pool.query(
      'SELECT COUNT(*) AS total FROM uniformes_fichas_impressas WHERE YEAR(created_at) = ?',
      [ano]
    );
    totalFichasImpressasAno = Number(cntFi?.[0]?.total) || 0;
  } catch (_) {}

  maxFu = Math.max(maxFu, totalMovsAno, totalFichasAno, totalFichasImpressasAno);
  maxUnifi = Math.max(maxUnifi, totalMovsAno, totalEnviosAno, totalFichasImpressasAno);

  // Mantém a tabela uniformes_protocolos_seq sincronizada com o piso validado do banco
  try {
    if (maxFu > 0 || maxUnifi > 0) {
      await pool.query(
        `INSERT INTO uniformes_protocolos_seq (chave, ultimo_numero)
         VALUES (?, ?), (?, ?)
         ON DUPLICATE KEY UPDATE ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero))`,
        [`FU_${ano}`, maxFu, `UNIFI_${ano}`, maxUnifi]
      );
    }
  } catch (_) {}

  return { maxFu, maxUnifi, totalMovsAno };
}

// Atualiza o contador global de protocolos no MySQL sempre que uma operação ou ficha usa um número
async function sincronizarContadorGlobalProtocolo(textoProtocolo = '', textoRegistro = '') {
  try {
    const ano = new Date().getFullYear();
    const regexFu = new RegExp(`FU-${ano}-(\\d+)`, 'i');
    const regexUnifi = new RegExp(`(?:Unifi|ENV)-${ano}-(\\d+)`, 'i');
    const combined = `${textoProtocolo || ''} ${textoRegistro || ''}`;
    const mFu = combined.match(regexFu);
    const mUn = combined.match(regexUnifi);
    const valFu = mFu && mFu[1] ? parseInt(mFu[1], 10) : 0;
    const valUn = mUn && mUn[1] ? parseInt(mUn[1], 10) : 0;
    if (valFu > 0) {
      await pool.query(
        `INSERT INTO uniformes_protocolos_seq (chave, ultimo_numero) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero))`,
        [`FU_${ano}`, valFu]
      );
    }
    const unifiSync = Math.max(valUn, valFu);
    if (unifiSync > 0) {
      await pool.query(
        `INSERT INTO uniformes_protocolos_seq (chave, ultimo_numero) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero))`,
        [`UNIFI_${ano}`, unifiSync]
      );
    }
  } catch (_) {}
}

// Consulta o próximo número de protocolo sem incrementar (preview)
export async function consultarProtocoloAtual(req, res) {
  try {
    await ensureTablesExist();
    const ano = parseInt(req.query?.ano, 10) || new Date().getFullYear();
    const pisoLocalFu = parseInt(req.query?.pisoLocalFu, 10) || 0;
    const pisoLocalUnifi = parseInt(req.query?.pisoLocalUnifi, 10) || 0;

    const { maxFu, maxUnifi, totalMovsAno } = await obterMaioresSequenciasBanco(ano, pisoLocalFu, pisoLocalUnifi);
    const proxFu = maxFu + 1;
    const proxUnifi = maxUnifi + 1;

    res.json({
      success: true,
      ano,
      atualFu: maxFu,
      atualUnifi: maxUnifi,
      totalMovimentacoesAno: totalMovsAno,
      proximoSeqFu: proxFu,
      proximoSeqUnifi: proxUnifi,
      proximoProtocoloFicha: `FU-${ano}-${String(proxFu).padStart(5, '0')}`,
      proximoCodigoRegistro: `Unifi-${ano}-${String(proxUnifi).padStart(4, '0')}`,
    });
  } catch (error) {
    console.error('Erro ao consultar sequência de protocolo de uniformes:', error);
    res.status(500).json({ error: 'Erro ao consultar protocolo.', details: error.message });
  }
}

// Reserva e incrementa a sequência oficial de protocolo no MySQL (garante unicidade em todas as impressões)
export async function reservarProximoProtocolo(req, res) {
  try {
    await ensureTablesExist();
    const {
      ano: anoBody,
      pisoLocalFu = 0,
      pisoLocalUnifi = 0,
      tipo = 'FICHA_IMPRESSA',
    } = req.body || {};
    const ano = parseInt(anoBody, 10) || new Date().getFullYear();

    const { maxFu, maxUnifi } = await obterMaioresSequenciasBanco(ano, pisoLocalFu, pisoLocalUnifi);
    const novoSeqFu = maxFu + 1;
    const novoSeqUnifi = maxUnifi + 1;

    await pool.query(
      `INSERT INTO uniformes_protocolos_seq (chave, ultimo_numero)
       VALUES (?, ?), (?, ?)
       ON DUPLICATE KEY UPDATE ultimo_numero = GREATEST(ultimo_numero, VALUES(ultimo_numero))`,
      [`FU_${ano}`, novoSeqFu, `UNIFI_${ano}`, novoSeqUnifi]
    );

    res.json({
      success: true,
      ano,
      tipo,
      seqFu: novoSeqFu,
      seqUnifi: novoSeqUnifi,
      protocoloFicha: `FU-${ano}-${String(novoSeqFu).padStart(5, '0')}`,
      codigoRegistro: `Unifi-${ano}-${String(novoSeqUnifi).padStart(4, '0')}`,
    });
  } catch (error) {
    console.error('Erro ao reservar próximo protocolo de uniformes:', error);
    res.status(500).json({ error: 'Erro ao reservar protocolo.', details: error.message });
  }
}

// ==========================================
// CONTROLE DE FICHAS IMPRESSAS EM BRANCO
// ==========================================

// Registra uma ficha impressa em branco (para posterior lançamento via Protocolo ou QR Code)
export async function registrarFichaImpressa(req, res) {
  try {
    await ensureTablesExist();
    const {
      protocolo = '',
      codigoRegistro = '',
      tipo = 'ENTREGA',
      filial = '',
      impressoPor = 'Operador',
    } = req.body || {};

    const protoLimpo = String(protocolo).trim();
    const regLimpo = String(codigoRegistro || protocolo).trim();
    const tipoNorm = String(tipo || 'ENTREGA').trim().toUpperCase();

    if (!protoLimpo) {
      return res.status(400).json({ error: 'Protocolo da ficha impressa é obrigatório.' });
    }

    const filialFinal =
      normalizarFilialUniforme(req?.headers?.['x-user-filial']) ||
      normalizarFilialUniforme(filial) ||
      'Filial 1';

    await pool.query(
      `INSERT INTO uniformes_fichas_impressas (protocolo, codigo_registro, tipo, filial, status, impresso_por)
       VALUES (?, ?, ?, ?, 'PENDENTE', ?)
       ON DUPLICATE KEY UPDATE
         codigo_registro = VALUES(codigo_registro),
         tipo = VALUES(tipo),
         filial = VALUES(filial)`,
      [protoLimpo, regLimpo, tipoNorm, filialFinal, String(impressoPor || 'Operador').trim()]
    );

    // Garante também o rascunho correspondente na tabela uniformes_rascunhos (aguardando finalização)
    const tipoRascunho =
      tipoNorm === 'ENTRADA'
        ? 'ENTRADA'
        : tipoNorm === 'BAIXA' || tipoNorm === 'DESCARTE'
          ? 'BAIXA'
          : tipoNorm === 'ENVIO' || tipoNorm === 'ENVIO_MASSA' || tipoNorm === 'TRANSFERENCIA'
            ? 'ENVIO_MASSA'
            : 'ENTREGA';
    const rotuloTipo =
      tipoRascunho === 'ENTRADA'
        ? 'Ficha Impressa • Cadastro/Entrada'
        : tipoRascunho === 'BAIXA'
          ? 'Ficha Impressa • Saída/Descarte'
          : tipoRascunho === 'ENVIO_MASSA'
            ? 'Ficha Impressa • Envio'
            : 'Ficha Impressa • Entrega';
    const draftId = `draft_ficha_${protoLimpo}`;
    const autorLimpo = String(impressoPor || 'Operador').trim() || 'Operador';
    const dadosDraft = {
      isFichaImpressa: true,
      protocolo: protoLimpo,
      codigoRegistro: regLimpo,
      tipoFichaImpressa: tipoNorm,
      filial: '',
      filialUsuario: filialFinal,
      departamento: '',
      tamanho: '',
      estado: '',
      quantidade: '',
      nome: '',
      matricula: '',
      funcao: '',
      motivo: '',
      fabricante: '',
      numeroEnvio: regLimpo,
      itens: [],
      criadoPor: autorLimpo,
      atualizadoPor: autorLimpo,
    };
    await pool.query(
      `INSERT INTO uniformes_rascunhos (id, tipo, identificador, detalhes, filial, criado_por, dados, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE atualizado_em = NOW()`,
      [
        draftId,
        tipoRascunho,
        `🖨️ ${protoLimpo} (${rotuloTipo})`,
        `Aguardando preenchimento dos campos manuais • Reg: ${regLimpo}`,
        filialFinal,
        autorLimpo,
        JSON.stringify(dadosDraft),
      ]
    );
    await sincronizarContadorGlobalProtocolo(protoLimpo, regLimpo);

    res.status(201).json({
      success: true,
      fichaImpressa: {
        protocolo: protoLimpo,
        codigoRegistro: regLimpo,
        tipo: tipoNorm,
        filial: filialFinal,
        status: 'PENDENTE',
        impressoPor: String(impressoPor || 'Operador').trim(),
      },
    });
  } catch (error) {
    console.error('Erro ao registrar ficha impressa:', error);
    res.status(500).json({ error: 'Erro ao registrar ficha impressa.', details: error.message });
  }
}

// Lista fichas impressas pendentes no escopo do usuário (Cluster 1/4/6, Isolada ou ADMIN)
export async function listFichasImpressas(req, res) {
  try {
    await ensureTablesExist();
    const { status = 'PENDENTE', filial } = req.query;
    const escopo = resolverEscopoUniformes(req, filial);
    let sql = 'SELECT * FROM uniformes_fichas_impressas WHERE 1=1';
    const params = [];

    if (status && status !== 'TODOS') {
      sql += ' AND status = ?';
      params.push(String(status).toUpperCase());
    }

    if (escopo.modo === 'COMPARTILHADA_146') {
      sql += ` AND ${clausulaSqlCompartilhada('filial')}`;
    } else if (escopo.modo === 'ISOLADA') {
      sql += ' AND LOWER(TRIM(filial)) = LOWER(TRIM(?))';
      params.push(escopo.filial);
    }

    sql += ' ORDER BY impresso_em DESC LIMIT 200';
    const [rows] = await pool.query(sql, params);
    res.json(
      rows.map((r) => ({
        id: r.id,
        protocolo: r.protocolo,
        codigoRegistro: r.codigo_registro,
        tipo: r.tipo,
        filial: r.filial,
        status: r.status,
        impressoPor: r.impresso_por,
        impressoEm: r.impresso_em,
        concluidoPor: r.concluido_por,
        concluidoEm: r.concluido_em,
      }))
    );
  } catch (error) {
    console.error('Erro ao listar fichas impressas:', error);
    res.status(500).json({ error: 'Erro ao listar fichas impressas.', details: error.message });
  }
}

// Busca uma ficha impressa pelo número de Protocolo (FU-...) OU Código de Registro (Unifi-...)
export async function buscarFichaImpressaPorCodigo(req, res) {
  try {
    await ensureTablesExist();
    const codigo = String(req.params?.codigo || '').trim();
    if (!codigo) {
      return res.status(400).json({ error: 'Informe o número do protocolo ou código de registro.' });
    }

    const [rows] = await pool.query(
      `SELECT * FROM uniformes_fichas_impressas
       WHERE UPPER(TRIM(protocolo)) = UPPER(TRIM(?))
          OR UPPER(TRIM(codigo_registro)) = UPPER(TRIM(?))
       LIMIT 1`,
      [codigo, codigo]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ encontrado: false, error: 'Ficha impressa não encontrada para este protocolo.' });
    }

    const r = rows[0];
    res.json({
      encontrado: true,
      ficha: {
        id: r.id,
        protocolo: r.protocolo,
        codigoRegistro: r.codigo_registro,
        tipo: r.tipo,
        filial: r.filial,
        status: r.status,
        impressoPor: r.impresso_por,
        impressoEm: r.impresso_em,
        concluidoPor: r.concluido_por,
        concluidoEm: r.concluido_em,
      },
    });
  } catch (error) {
    console.error('Erro ao buscar ficha impressa por código:', error);
    res.status(500).json({ error: 'Erro ao buscar ficha impressa.', details: error.message });
  }
}

// Marca uma ficha impressa como CONCLUIDA após o lançamento no sistema
export async function concluirFichaImpressa(req, res) {
  try {
    await ensureTablesExist();
    const codigo = String(req.params?.codigo || '').trim();
    const { concluidoPor = 'Operador', dadosLancamento = null } = req.body || {};
    if (!codigo) {
      return res.status(400).json({ error: 'Protocolo é obrigatório.' });
    }

    await pool.query(
      `UPDATE uniformes_fichas_impressas
       SET status = 'CONCLUIDA',
           concluido_por = ?,
           concluido_em = NOW(),
           dados_lancamento = ?
       WHERE UPPER(TRIM(protocolo)) = UPPER(TRIM(?))
          OR UPPER(TRIM(codigo_registro)) = UPPER(TRIM(?))`,
      [String(concluidoPor || 'Operador').trim(), dadosLancamento ? JSON.stringify(dadosLancamento) : null, codigo, codigo]
    );

    // Remove o rascunho correspondente à ficha impressa concluída
    try {
      const [fRows] = await pool.query(
        `SELECT protocolo, codigo_registro FROM uniformes_fichas_impressas
         WHERE UPPER(TRIM(protocolo)) = UPPER(TRIM(?)) OR UPPER(TRIM(codigo_registro)) = UPPER(TRIM(?))
         LIMIT 1`,
        [codigo, codigo]
      );
      const idsParaRemover = [`draft_ficha_${codigo}`];
      if (fRows && fRows[0]?.protocolo) {
        idsParaRemover.push(`draft_ficha_${fRows[0].protocolo}`);
      }
      await pool.query('DELETE FROM uniformes_rascunhos WHERE id IN (?)', [idsParaRemover]);
    } catch (_) {}

    res.json({ success: true, message: 'Ficha impressa marcada como concluída!' });
  } catch (error) {
    console.error('Erro ao concluir ficha impressa:', error);
    res.status(500).json({ error: 'Erro ao concluir ficha impressa.', details: error.message });
  }
}
