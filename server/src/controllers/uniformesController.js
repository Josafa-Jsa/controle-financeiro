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

    tablesInitialized = true;
  } catch (err) {
    console.error('[Uniformes DB Init Error]', err.message);
  }
}

// Cluster de Filiais com Estoque Compartilhado de Uniformes:
// Filiais 1, 4, 6 e 7 compartilham exatamente o mesmo estoque de uniformes
const FILIAIS_COMPARTILHADAS = ['Filial 1', 'Filial 4', 'Filial 6', 'Filial 7'];

function ehCompartilhadaUniformes(filial) {
  if (!filial) return false;
  const f = String(filial).trim().toLowerCase();
  return (
    f === 'filial 1' ||
    f === 'filial 4' ||
    f === 'filial 6' ||
    f === 'filial 7' ||
    f === '1' ||
    f === '4' ||
    f === '6' ||
    f === '7' ||
    f.includes('compartilhad') ||
    f.includes('1, 4, 6') ||
    f === 'filiais 1, 4, 6 e 7'
  );
}

// Lista estoque consolidado (com filtro opcional de filial)
export async function listEstoque(req, res) {
  try {
    await ensureTablesExist();
    const { filial } = req.query;

    if (filial && filial.trim() && filial.toLowerCase() !== 'todas') {
      const filialLimpa = filial.trim();

      // Cluster unificado: Filiais 1, 4, 6 e 7 compartilham o mesmo estoque
      if (ehCompartilhadaUniformes(filialLimpa)) {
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
          WHERE filial IN ('Filial 1', 'Filial 4', 'Filial 6', 'Filial 7')
          GROUP BY departamento, tamanho
          ORDER BY departamento ASC, tamanho ASC
        `;
        const [rows] = await pool.query(sqlCompartilhado);
        return res.json(rows);
      }

      // Demais filiais isoladas (ex: Filial 2, Filial 3, Filial 5, Fazendas)
      const sql = `SELECT * FROM uniformes_estoque WHERE filial = ? ORDER BY departamento ASC, tamanho ASC`;
      const [rows] = await pool.query(sql, [filialLimpa]);
      return res.json(rows);
    }

    // Sem filtro ou 'Todas': retorna todos os registros
    const sql = `SELECT * FROM uniformes_estoque ORDER BY filial ASC, departamento ASC, tamanho ASC`;
    const [rows] = await pool.query(sql);
    res.json(rows);
  } catch (error) {
    console.error('Erro ao listar estoque de uniformes:', error);
    res.status(500).json({ error: 'Erro ao listar estoque de uniformes.', details: error.message });
  }
}

// Lista histórico de movimentações (com filtro opcional de filial)
export async function listMovimentacoes(req, res) {
  try {
    await ensureTablesExist();
    const { filial } = req.query;

    if (filial && filial.trim() && filial.toLowerCase() !== 'todas') {
      const filialLimpa = filial.trim();

      // Cluster unificado: Filiais 1, 4, 6 e 7 visualizam o histórico consolidado do grupo
      if (ehCompartilhadaUniformes(filialLimpa)) {
        const sql = `
          SELECT * FROM uniformes_movimentacoes 
          WHERE filial IN ('Filial 1', 'Filial 4', 'Filial 6', 'Filial 7')
          ORDER BY created_at DESC LIMIT 500
        `;
        const [rows] = await pool.query(sql);
        return res.json(rows);
      }

      const sql = `SELECT * FROM uniformes_movimentacoes WHERE filial = ? ORDER BY created_at DESC LIMIT 500`;
      const [rows] = await pool.query(sql, [filialLimpa]);
      return res.json(rows);
    }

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
      filial = 'Filial 1',
      departamento,
      tamanho,
      quantidade,
      estado = 'Novo',
      fabricante = 'Jucicler',
      responsavel = 'Operador',
      observacoes = '',
    } = req.body || {};

    if (!departamento || !tamanho || !quantidade || Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Departamento, tamanho e quantidade válida são obrigatórios.' });
    }

    const filialNome = String(filial || 'Filial 1').trim();
    const filialEstoque = ehCompartilhadaUniformes(filialNome) ? 'Filial 1' : filialNome;
    const qtd = parseInt(quantidade, 10);
    const estadoUniforme = String(estado).toLowerCase() === 'usado' ? 'Usado' : 'Novo';
    const fab = fabricante || 'Jucicler';
    const resp = responsavel || 'Operador';

    // 1. Registra a movimentação de Entrada (com a filial do operador para rastreabilidade)
    const [movResult] = await pool.query(
      `INSERT INTO uniformes_movimentacoes 
        (tipo, filial, departamento, tamanho, quantidade, estado, fabricante, responsavel, motivo, observacoes)
       VALUES ('ENTRADA', ?, ?, ?, ?, ?, ?, ?, 'Entrada de Estoque', ?)`,
      [filialNome, departamento, tamanho, qtd, estadoUniforme, fab, resp, observacoes]
    );

    // 2. Atualiza ou insere no estoque consolidado (centralizado em 'Filial 1' para filiais 1, 4, 6 e 7)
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
      tamanho,
      novoQtd,
      usadoQtd,
      qtd,
      fab,
    ]);

    res.status(201).json({
      success: true,
      message: 'Entrada de uniforme cadastrada com sucesso!',
      movimentacaoId: movResult.insertId,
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
      filial = 'Filial 1',
      departamento,
      tamanho,
      quantidade,
      estado = 'Novo',
      colaborador = '',
      cpf = '',
      matricula = '',
      trocaDevolucao = false,
      responsavel = 'Operador',
      observacoes = '',
    } = req.body || {};

    if (!departamento || !tamanho || !quantidade || Number(quantidade) <= 0) {
      return res.status(400).json({ error: 'Departamento, tamanho e quantidade válida são obrigatórios.' });
    }

    const filialNome = String(filial || 'Filial 1').trim();
    const qtd = parseInt(quantidade, 10);
    const estadoUniforme = String(estado).toLowerCase() === 'usado' ? 'Usado' : 'Novo';
    const isNovo = estadoUniforme === 'Novo';

    // 1. Registra a movimentação de Saída (com a filial de registro para auditoria)
    const infoColaborador = [
      colaborador ? `Colaborador: ${colaborador}` : '',
      cpf ? `CPF: ${cpf}` : '',
      matricula ? `Matrícula: ${matricula}` : '',
      trocaDevolucao ? '[Troca c/ Devolução de Usado]' : '[Entrega Regular]',
    ].filter(Boolean).join(' • ');

    const motivoSaida = infoColaborador || 'Saída de Estoque';
    const obsFinal = observacoes ? `${observacoes} | ${infoColaborador}` : infoColaborador;

    const [movResult] = await pool.query(
      `INSERT INTO uniformes_movimentacoes 
        (tipo, filial, departamento, tamanho, quantidade, estado, responsavel, motivo, observacoes)
       VALUES ('SAIDA', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [filialNome, departamento, tamanho, qtd, estadoUniforme, responsavel || 'Operador', motivoSaida, obsFinal]
    );

    // 2. Determina de qual filial debitar o estoque físico
    let filialDebito = filialNome;
    if (ehCompartilhadaUniformes(filialNome)) {
      // Se for do cluster 1, 4, 6 e 7, verifica se há saldo na filial do operador; se não houver, debita do saldo central de Filial 1
      const [rowsLocal] = await pool.query(
        `SELECT id, total_qtd, estado_novo_qtd, estado_usado_qtd FROM uniformes_estoque WHERE filial = ? AND departamento = ? AND tamanho = ?`,
        [filialNome, departamento, tamanho]
      );
      if (rowsLocal && rowsLocal.length > 0 && Number(rowsLocal[0].total_qtd) > 0) {
        filialDebito = filialNome;
      } else {
        filialDebito = 'Filial 1';
      }
    }

    // 3. Subtrai do estoque consolidado
    const sqlSubtrai = isNovo
      ? `UPDATE uniformes_estoque 
         SET estado_novo_qtd = GREATEST(0, estado_novo_qtd - ?), 
             total_qtd = GREATEST(0, total_qtd - ?) 
         WHERE filial = ? AND departamento = ? AND tamanho = ?`
      : `UPDATE uniformes_estoque 
         SET estado_usado_qtd = GREATEST(0, estado_usado_qtd - ?), 
             total_qtd = GREATEST(0, total_qtd - ?) 
         WHERE filial = ? AND departamento = ? AND tamanho = ?`;

    await pool.query(sqlSubtrai, [qtd, qtd, filialDebito, departamento, tamanho]);

    // 4. Grava / Atualiza automaticamente a Ficha do Colaborador no Banco de Dados (relacionando entregues, devolvidos, extraviados e danificados)
    let fichaAtualizada = null;
    if (colaborador && String(colaborador).trim()) {
      try {
        fichaAtualizada = await atualizarFichaColaboradorNoBanco({
          ...req.body,
          movimentacaoId: movResult.insertId,
        });
      } catch (errFicha) {
        console.warn('[Uniformes Fichas] Aviso ao atualizar ficha do colaborador:', errFicha.message);
      }
    }

    res.json({
      success: true,
      message: 'Saída de uniforme registrada com sucesso!',
      movimentacaoId: movResult.insertId,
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

// Lista envios de uniformes (opcionalmente filtrando por filial de destino ou status)
export async function listEnvios(req, res) {
  try {
    await ensureTablesExist();
    const { filialDestino, status } = req.query;
    let sql = `SELECT * FROM uniformes_envios WHERE 1=1`;
    const params = [];

    if (filialDestino && filialDestino.trim() && filialDestino.toLowerCase() !== 'todas') {
      sql += ` AND (filial_destino = ? OR filial_destino = 'Todas')`;
      params.push(filialDestino.trim());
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

// Lista todas as fichas de colaboradores cadastradas no banco de dados
export async function listFichas(req, res) {
  try {
    await ensureTablesExist();
    const { filial } = req.query;
    let sql = 'SELECT * FROM uniformes_fichas WHERE 1=1';
    const params = [];

    if (filial && filial.trim() && filial.toLowerCase() !== 'todas') {
      if (ehCompartilhadaUniformes(filial.trim())) {
        sql += " AND filial IN ('Filial 1', 'Filial 4', 'Filial 6', 'Filial 7')";
      } else {
        sql += ' AND filial = ?';
        params.push(filial.trim());
      }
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
