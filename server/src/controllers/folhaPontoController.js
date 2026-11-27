// server/src/controllers/folhaPontoController.js
import pool from '../config/db.js';

let tabelaCriada = false;

/**
 * Garante que a tabela 'folhas_ponto' e todas as suas colunas existam no MySQL
 */
export async function checarTabelaFolhaPonto() {
  if (tabelaCriada) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS folhas_ponto (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        codigo_folha VARCHAR(60) NULL,
        colaborador_id VARCHAR(100) NOT NULL,
        colaborador_nome VARCHAR(255) NOT NULL,
        colaborador_cpf VARCHAR(30) NULL,
        colaborador_matricula VARCHAR(50) NULL,
        fazenda VARCHAR(150) NOT NULL DEFAULT 'Fazenda Triunfo',
        filial VARCHAR(150) NULL,
        setor VARCHAR(150) NULL,
        cargo VARCHAR(150) NULL,
        funcao VARCHAR(150) NULL,
        mes_ano VARCHAR(10) NOT NULL,
        total_dias_trabalhados INT DEFAULT 0,
        total_horas_trabalhadas VARCHAR(20) DEFAULT '00:00',
        total_horas_extras_60 VARCHAR(20) DEFAULT '00:00',
        total_horas_extras_110 VARCHAR(20) DEFAULT '00:00',
        total_horas_extras_geral VARCHAR(20) DEFAULT '00:00',
        valor_he_60 DECIMAL(12, 2) DEFAULT 0.00,
        valor_he_110 DECIMAL(12, 2) DEFAULT 0.00,
        valor_total_he DECIMAL(12, 2) DEFAULT 0.00,
        salario_base DECIMAL(12, 2) DEFAULT 0.00,
        turno VARCHAR(100) NULL,
        carga_horaria VARCHAR(50) NULL,
        linhas_registros_json LONGTEXT NULL,
        totais_json LONGTEXT NULL,
        dados_fazenda_json TEXT NULL,
        assinatura_base64 LONGTEXT NULL,
        status VARCHAR(50) DEFAULT 'Gerada',
        gerado_por VARCHAR(150) NULL,
        pdf_nome VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_fp_colaborador (colaborador_id),
        INDEX idx_fp_fazenda (fazenda),
        INDEX idx_fp_mes_ano (mes_ano),
        INDEX idx_fp_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Migrações preventivas para colunas
    const colunasParaVerificar = [
      'ALTER TABLE folhas_ponto ADD COLUMN codigo_folha VARCHAR(60) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN colaborador_cpf VARCHAR(30) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN colaborador_matricula VARCHAR(50) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN fazenda VARCHAR(150) NOT NULL DEFAULT "Fazenda Triunfo";',
      'ALTER TABLE folhas_ponto ADD COLUMN filial VARCHAR(150) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN setor VARCHAR(150) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN cargo VARCHAR(150) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN funcao VARCHAR(150) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN total_dias_trabalhados INT DEFAULT 0;',
      'ALTER TABLE folhas_ponto ADD COLUMN total_horas_trabalhadas VARCHAR(20) DEFAULT "00:00";',
      'ALTER TABLE folhas_ponto ADD COLUMN total_horas_extras_60 VARCHAR(20) DEFAULT "00:00";',
      'ALTER TABLE folhas_ponto ADD COLUMN total_horas_extras_110 VARCHAR(20) DEFAULT "00:00";',
      'ALTER TABLE folhas_ponto ADD COLUMN total_horas_extras_geral VARCHAR(20) DEFAULT "00:00";',
      'ALTER TABLE folhas_ponto ADD COLUMN valor_he_60 DECIMAL(12, 2) DEFAULT 0.00;',
      'ALTER TABLE folhas_ponto ADD COLUMN valor_he_110 DECIMAL(12, 2) DEFAULT 0.00;',
      'ALTER TABLE folhas_ponto ADD COLUMN valor_total_he DECIMAL(12, 2) DEFAULT 0.00;',
      'ALTER TABLE folhas_ponto ADD COLUMN salario_base DECIMAL(12, 2) DEFAULT 0.00;',
      'ALTER TABLE folhas_ponto ADD COLUMN turno VARCHAR(100) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN carga_horaria VARCHAR(50) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN linhas_registros_json LONGTEXT NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN totais_json LONGTEXT NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN dados_fazenda_json TEXT NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN assinatura_base64 LONGTEXT NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN status VARCHAR(50) DEFAULT "Gerada";',
      'ALTER TABLE folhas_ponto ADD COLUMN gerado_por VARCHAR(150) NULL;',
      'ALTER TABLE folhas_ponto ADD COLUMN pdf_nome VARCHAR(255) NULL;',
    ];

    for (const sql of colunasParaVerificar) {
      try {
        await pool.query(sql);
      } catch (_) {
        // Coluna já existe, ignora erro silenciosamente
      }
    }

    tabelaCriada = true;
  } catch (err) {
    console.error('❌ [FolhaPontoController] Erro ao checar/criar tabela folhas_ponto:', err.message);
  }
}

/**
 * Lista folhas de ponto com múltiplos filtros de pesquisa para relatórios
 */
export async function listFolhasPonto(req, res) {
  try {
    await checarTabelaFolhaPonto();
    const { fazenda, colaborador_id, mes_ano, search, status, limit = 100, offset = 0 } = req.query;

    let sql = 'SELECT * FROM folhas_ponto WHERE 1=1';
    const params = [];

    if (fazenda && fazenda !== 'TODAS') {
      sql += ' AND (LOWER(fazenda) LIKE ? OR LOWER(filial) LIKE ?)';
      params.push(`%${fazenda.toLowerCase()}%`, `%${fazenda.toLowerCase()}%`);
    }

    if (colaborador_id) {
      sql += ' AND colaborador_id = ?';
      params.push(colaborador_id);
    }

    if (mes_ano) {
      sql += ' AND mes_ano = ?';
      params.push(mes_ano);
    }

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (search && search.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      sql += ` AND (
        LOWER(colaborador_nome) LIKE ? OR 
        colaborador_cpf LIKE ? OR 
        colaborador_matricula LIKE ? OR 
        LOWER(cargo) LIKE ? OR 
        LOWER(setor) LIKE ? OR 
        LOWER(fazenda) LIKE ?
      )`;
      params.push(term, term, term, term, term, term);
    }

    sql += ' ORDER BY mes_ano DESC, created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));

    const [rows] = await pool.query(sql, params);

    // Converte os campos JSON armazenados
    const formatadas = rows.map((r) => {
      let registros = [];
      let totais = {};
      let dadosFazenda = {};
      try {
        if (r.linhas_registros_json) registros = JSON.parse(r.linhas_registros_json);
      } catch (_) {}
      try {
        if (r.totais_json) totais = JSON.parse(r.totais_json);
      } catch (_) {}
      try {
        if (r.dados_fazenda_json) dadosFazenda = JSON.parse(r.dados_fazenda_json);
      } catch (_) {}

      return {
        ...r,
        linhasCalculadas: registros,
        totais,
        dadosFazenda,
      };
    });

    res.json(formatadas);
  } catch (error) {
    console.error('❌ Erro ao listar folhas de ponto:', error);
    res.status(500).json({ error: 'Erro ao listar folhas de ponto', details: error.message });
  }
}

/**
 * Obtém os detalhes completos de uma Folha de Ponto por ID
 */
export async function getFolhaPontoById(req, res) {
  try {
    await checarTabelaFolhaPonto();
    const { id } = req.params;

    const [rows] = await pool.query('SELECT * FROM folhas_ponto WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Folha de ponto não encontrada' });
    }

    const r = rows[0];
    let registros = [];
    let totais = {};
    let dadosFazenda = {};
    try {
      if (r.linhas_registros_json) registros = JSON.parse(r.linhas_registros_json);
    } catch (_) {}
    try {
      if (r.totais_json) totais = JSON.parse(r.totais_json);
    } catch (_) {}
    try {
      if (r.dados_fazenda_json) dadosFazenda = JSON.parse(r.dados_fazenda_json);
    } catch (_) {}

    res.json({
      ...r,
      linhasCalculadas: registros,
      totais,
      dadosFazenda,
    });
  } catch (error) {
    console.error('❌ Erro ao obter folha de ponto:', error);
    res.status(500).json({ error: 'Erro ao obter folha de ponto', details: error.message });
  }
}

/**
 * Salva uma nova Folha de Ponto gerada ou atualiza existente
 */
export async function saveFolhaPonto(req, res) {
  try {
    await checarTabelaFolhaPonto();
    const b = req.body;

    if (!b.colaborador_id || !b.colaborador_nome || !b.mes_ano) {
      return res.status(400).json({ error: 'Campos obrigatórios: colaborador_id, colaborador_nome, mes_ano' });
    }

    const codigo = b.codigo_folha || `FP-${b.mes_ano}-${b.colaborador_id}`;
    const fazendaNome = b.fazenda || b.filial || 'Fazenda Triunfo';

    const linhasJson = typeof b.linhas_registros_json === 'string'
      ? b.linhas_registros_json
      : JSON.stringify(b.linhas_registros_json || b.linhasCalculadas || []);

    const totaisJson = typeof b.totais_json === 'string'
      ? b.totais_json
      : JSON.stringify(b.totais_json || b.totais || {});

    const dadosFazendaJson = typeof b.dados_fazenda_json === 'string'
      ? b.dados_fazenda_json
      : JSON.stringify(b.dados_fazenda_json || b.dadosFazenda || {});

    // Verifica se já existe folha para este colaborador neste mês
    const [existentes] = await pool.query(
      'SELECT id FROM folhas_ponto WHERE colaborador_id = ? AND mes_ano = ?',
      [b.colaborador_id, b.mes_ano]
    );

    let resultId = null;

    if (existentes.length > 0) {
      resultId = existentes[0].id;
      await pool.query(
        `UPDATE folhas_ponto SET 
          codigo_folha = ?,
          colaborador_nome = ?,
          colaborador_cpf = ?,
          colaborador_matricula = ?,
          fazenda = ?,
          filial = ?,
          setor = ?,
          cargo = ?,
          funcao = ?,
          total_dias_trabalhados = ?,
          total_horas_trabalhadas = ?,
          total_horas_extras_60 = ?,
          total_horas_extras_110 = ?,
          total_horas_extras_geral = ?,
          valor_he_60 = ?,
          valor_he_110 = ?,
          valor_total_he = ?,
          salario_base = ?,
          turno = ?,
          carga_horaria = ?,
          linhas_registros_json = ?,
          totais_json = ?,
          dados_fazenda_json = ?,
          assinatura_base64 = COALESCE(?, assinatura_base64),
          status = ?,
          gerado_por = ?,
          pdf_nome = ?
        WHERE id = ?`,
        [
          codigo,
          b.colaborador_nome,
          b.colaborador_cpf || null,
          b.colaborador_matricula || null,
          fazendaNome,
          b.filial || fazendaNome,
          b.setor || null,
          b.cargo || null,
          b.funcao || null,
          Number(b.total_dias_trabalhados || 0),
          b.total_horas_trabalhadas || '00:00',
          b.total_horas_extras_60 || '00:00',
          b.total_horas_extras_110 || '00:00',
          b.total_horas_extras_geral || '00:00',
          parseFloat(b.valor_he_60 || 0),
          parseFloat(b.valor_he_110 || 0),
          parseFloat(b.valor_total_he || 0),
          parseFloat(b.salario_base || 0),
          b.turno || null,
          b.carga_horaria || null,
          linhasJson,
          totaisJson,
          dadosFazendaJson,
          b.assinatura_base64 || null,
          b.status || 'Gerada',
          b.gerado_por || 'Sistema',
          b.pdf_nome || null,
          resultId,
        ]
      );
    } else {
      const [insertResult] = await pool.query(
        `INSERT INTO folhas_ponto (
          codigo_folha,
          colaborador_id,
          colaborador_nome,
          colaborador_cpf,
          colaborador_matricula,
          fazenda,
          filial,
          setor,
          cargo,
          funcao,
          mes_ano,
          total_dias_trabalhados,
          total_horas_trabalhadas,
          total_horas_extras_60,
          total_horas_extras_110,
          total_horas_extras_geral,
          valor_he_60,
          valor_he_110,
          valor_total_he,
          salario_base,
          turno,
          carga_horaria,
          linhas_registros_json,
          totais_json,
          dados_fazenda_json,
          assinatura_base64,
          status,
          gerado_por,
          pdf_nome
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          codigo,
          b.colaborador_id,
          b.colaborador_nome,
          b.colaborador_cpf || null,
          b.colaborador_matricula || null,
          fazendaNome,
          b.filial || fazendaNome,
          b.setor || null,
          b.cargo || null,
          b.funcao || null,
          b.mes_ano,
          Number(b.total_dias_trabalhados || 0),
          b.total_horas_trabalhadas || '00:00',
          b.total_horas_extras_60 || '00:00',
          b.total_horas_extras_110 || '00:00',
          b.total_horas_extras_geral || '00:00',
          parseFloat(b.valor_he_60 || 0),
          parseFloat(b.valor_he_110 || 0),
          parseFloat(b.valor_total_he || 0),
          parseFloat(b.salario_base || 0),
          b.turno || null,
          b.carga_horaria || null,
          linhasJson,
          totaisJson,
          dadosFazendaJson,
          b.assinatura_base64 || null,
          b.status || 'Gerada',
          b.gerado_por || 'Sistema',
          b.pdf_nome || null,
        ]
      );
      resultId = insertResult.insertId;
    }

    res.status(201).json({
      success: true,
      message: 'Folha de ponto salva no banco de dados com sucesso!',
      id: resultId,
      codigo_folha: codigo,
      fazenda: fazendaNome,
    });
  } catch (error) {
    console.error('❌ Erro ao salvar folha de ponto:', error);
    res.status(500).json({ error: 'Erro ao salvar folha de ponto', details: error.message });
  }
}

/**
 * Remove um registro de folha de ponto
 */
export async function deleteFolhaPonto(req, res) {
  try {
    await checarTabelaFolhaPonto();
    const { id } = req.params;
    await pool.query('DELETE FROM folhas_ponto WHERE id = ?', [id]);
    res.json({ success: true, message: 'Folha de ponto excluída com sucesso' });
  } catch (error) {
    console.error('❌ Erro ao excluir folha de ponto:', error);
    res.status(500).json({ error: 'Erro ao excluir folha de ponto', details: error.message });
  }
}

/**
 * Relatório consolidado de horas extras e folhas geradas por Fazenda e Competência
 */
export async function relatorioFolhasPonto(req, res) {
  try {
    await checarTabelaFolhaPonto();
    const { mes_ano, fazenda } = req.query;

    let sql = `
      SELECT 
        fazenda,
        mes_ano,
        COUNT(id) AS total_folhas_geradas,
        SUM(total_dias_trabalhados) AS total_dias_cumpridos,
        SUM(valor_total_he) AS custo_total_horas_extras,
        SUM(valor_he_60) AS custo_he_60,
        SUM(valor_he_110) AS custo_he_110
      FROM folhas_ponto
      WHERE 1=1
    `;
    const params = [];

    if (mes_ano) {
      sql += ' AND mes_ano = ?';
      params.push(mes_ano);
    }
    if (fazenda && fazenda !== 'TODAS') {
      sql += ' AND LOWER(fazenda) LIKE ?';
      params.push(`%${fazenda.toLowerCase()}%`);
    }

    sql += ' GROUP BY fazenda, mes_ano ORDER BY mes_ano DESC, fazenda ASC';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error('❌ Erro ao gerar relatório consolidado:', error);
    res.status(500).json({ error: 'Erro ao gerar relatório', details: error.message });
  }
}
