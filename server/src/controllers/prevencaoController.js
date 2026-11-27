import pool from '../config/db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { otimizarVideoParaWeb, isArquivoVideo, gerarVideoComMarcaDaguaJSA } from '../services/videoService.js';
import {
  ensurePrevencaoAlertColumns,
  verificarEEnviarParabensFinalizacao,
  processarAlertasPrevencao,
} from '../services/prevencaoAlertaService.js';
import { registrarLogSistema } from '../services/logService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsEvidenciasDir = path.resolve(__dirname, '../../uploads/evidencias');

let columnsChecked = false;
async function ensurePrevencaoColumns() {
  if (columnsChecked) return;
  try {
    const [cols] = await pool.query("SHOW COLUMNS FROM prevencao");
    const colNames = cols.map((c) => c.Field);
    if (!colNames.includes('filial')) {
      await pool.query("ALTER TABLE prevencao ADD COLUMN filial VARCHAR(100) NULL DEFAULT 'Filial 1' AFTER setor");
    }
    await ensurePrevencaoAlertColumns();
    columnsChecked = true;
  } catch (err) {
    console.warn("Aviso ao checar colunas da tabela prevencao:", err.message);
  }
}

export async function listPrevencao(req, res) {
  try {
    await ensurePrevencaoColumns();
    const query = 'SELECT *, DATE_FORMAT(data, "%Y-%m-%d") AS data_formatada FROM prevencao ORDER BY created_at DESC LIMIT 500';
    const [rows] = await pool.query(query);

    const anoAtual = new Date().getFullYear();

    const ocorrencias = rows.map((row) => {
      let dataFinal = row.data_formatada;
      if (!dataFinal && row.data) {
        if (row.data instanceof Date && !isNaN(row.data.getTime())) {
          const y = row.data.getFullYear();
          const m = String(row.data.getMonth() + 1).padStart(2, '0');
          const d = String(row.data.getDate()).padStart(2, '0');
          dataFinal = `${y}-${m}-${d}`;
        } else {
          dataFinal = String(row.data).slice(0, 10);
        }
      }
      if (!dataFinal) {
        dataFinal = new Date().toISOString().slice(0, 10);
      }

      // Garante que o ano seja o ano vigente se vier 2001 ou ano inválido (< 2020)
      if (/^2001-/.test(dataFinal) || /^(19\d\d|200\d|201\d)-/.test(dataFinal)) {
        dataFinal = dataFinal.replace(/^\d{4}-/, `${anoAtual}-`);
      }

      return {
        id: row.id,
        numero: row.numero,
        nome: row.nome,
        status: row.status || 'Em Aberto',
        data: dataFinal,
        horaInicio: row.hora_inicio || '',
        horaTermino: row.hora_termino || '',
        tipo: row.tipo || 'Geral',
        classificacao: row.classificacao || 'Média',
        local: row.local || '',
        setor: row.setor || '',
        filial: row.filial || 'Filial 1',
        descricao: row.descricao || '',
        relatoFatos: row.relato_fatos || '',
        medidasAdotadas: row.medidas_adotadas || '',
        pessoasEnvolvidas: typeof row.pessoas_envolvidas === 'string' ? JSON.parse(row.pessoas_envolvidas || '[]') : row.pessoas_envolvidas || [],
        pessoaEnvolvida: typeof row.pessoa_envolvida === 'string' ? JSON.parse(row.pessoa_envolvida || 'null') : row.pessoa_envolvida || null,
        produtosEnvolvidos: typeof row.produtos_envolvidos === 'string' ? JSON.parse(row.produtos_envolvidos || '[]') : row.produtos_envolvidos || [],
        valorTotalEnvolvido: Number(row.valor_total_envolvido) || 0,
        abordagem: typeof row.abordagem === 'string' ? JSON.parse(row.abordagem || 'null') : row.abordagem || null,
        evidencias: typeof row.evidencias === 'string' ? JSON.parse(row.evidencias || '[]') : row.evidencias || [],
        responsaveisRegistro: typeof row.responsaveis_registro === 'string' ? JSON.parse(row.responsaveis_registro || '{}') : row.responsaveis_registro || {},
        historicoCustodia: typeof row.historico_custodia === 'string' ? JSON.parse(row.historico_custodia || '[]') : row.historico_custodia || [],
        userId: row.user_id,
        userEmail: row.user_email,
        userLogin: row.user_login,
        registradoPor: row.registrado_por || 'Operador',
        alerta5DiasEnviado: !!row.alerta_5dias_enviado,
        ultimoAlertaPendenteEm: row.ultimo_alerta_pendente_em || null,
        alertaFinalizacaoEnviado: !!row.alerta_finalizacao_enviado,
        totalAlertasPendentes: Number(row.total_alertas_pendentes) || 0,
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
      };
    });

    res.json(ocorrencias);
  } catch (error) {
    console.error('Erro ao listar ocorrências de prevenção:', error);
    res.status(500).json({ error: 'Erro ao listar ocorrências.', details: error.message });
  }
}

export async function createPrevencao(req, res) {
  try {
    await ensurePrevencaoColumns();
    const d = req.body || {};
    const anoAtual = new Date().getFullYear();
    const numero = d.numero || `OC-${anoAtual}-${String(Date.now()).slice(-4)}`;
    const nome = d.nome || `Ocorrência - ${d.tipo || 'Geral'}`;
    const status = d.status || 'Em Aberto';
    let data = d.data ? String(d.data).slice(0, 10) : new Date().toISOString().slice(0, 10);
    if (/^2001-/.test(data) || /^(19\d\d|200\d|201\d)-/.test(data)) {
      data = data.replace(/^\d{4}-/, `${anoAtual}-`);
    }
    const horaInicio = d.horaInicio || '';
    const horaTermino = d.horaTermino || '';
    const tipo = d.tipo || 'Geral';
    const classificacao = d.classificacao || 'Média';
    const local = d.local || '';
    const setor = d.setor || '';
    const filial = d.filial || 'Filial 1';
    const descricao = d.descricao || '';
    const relatoFatos = d.relatoFatos || '';
    const medidasAdotadas = d.medidasAdotadas || '';
    const pessoasEnvolvidas = JSON.stringify(d.pessoasEnvolvidas || []);
    const pessoaEnvolvida = JSON.stringify(d.pessoaEnvolvida || null);
    const produtosEnvolvidos = JSON.stringify(d.produtosEnvolvidos || []);
    const valorTotalEnvolvido = Number(d.valorTotalEnvolvido) || 0;
    const abordagem = JSON.stringify(d.abordagem || null);
    const evidencias = JSON.stringify(d.evidencias || []);
    const responsaveisRegistro = JSON.stringify(d.responsaveisRegistro || {});
    const historicoCustodia = JSON.stringify(d.historicoCustodia || []);
    const userId = d.userId || null;
    const userEmail = d.userEmail || '';
    const userLogin = d.userLogin || '';
    const registradoPor = d.registradoPor || 'Operador';

    const sql = `
      INSERT INTO prevencao (
        numero, nome, status, data, hora_inicio, hora_termino,
        tipo, classificacao, local, setor, filial, descricao,
        relato_fatos, medidas_adotadas, pessoas_envolvidas, pessoa_envolvida,
        produtos_envolvidos, valor_total_envolvido, abordagem, evidencias,
        responsaveis_registro, historico_custodia, user_id, user_email,
        user_login, registrado_por
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        nome = VALUES(nome),
        status = VALUES(status),
        data = VALUES(data),
        hora_inicio = VALUES(hora_inicio),
        hora_termino = VALUES(hora_termino),
        tipo = VALUES(tipo),
        classificacao = VALUES(classificacao),
        local = VALUES(local),
        setor = VALUES(setor),
        filial = VALUES(filial),
        descricao = VALUES(descricao),
        relato_fatos = VALUES(relato_fatos),
        medidas_adotadas = VALUES(medidas_adotadas),
        pessoas_envolvidas = VALUES(pessoas_envolvidas),
        pessoa_envolvida = VALUES(pessoa_envolvida),
        produtos_envolvidos = VALUES(produtos_envolvidos),
        valor_total_envolvido = VALUES(valor_total_envolvido),
        abordagem = VALUES(abordagem),
        evidencias = VALUES(evidencias),
        responsaveis_registro = VALUES(responsaveis_registro),
        historico_custodia = VALUES(historico_custodia),
        registrado_por = VALUES(registrado_por),
        updated_at = NOW()
    `;

    const params = [
      numero, nome, status, data, horaInicio, horaTermino,
      tipo, classificacao, local, setor, filial, descricao,
      relatoFatos, medidasAdotadas, pessoasEnvolvidas, pessoaEnvolvida,
      produtosEnvolvidos, valorTotalEnvolvido, abordagem, evidencias,
      responsaveisRegistro, historicoCustodia, userId, userEmail,
      userLogin, registradoPor
    ];

    const [result] = await pool.query(sql, params);
    const newId = result.insertId || d.id;

    // Registra evento de auditoria no log do sistema
    registrarLogSistema({
      req,
      userId,
      userName: registradoPor,
      userEmail,
      userLogin,
      filial,
      modulo: 'Prevenção de Perdas',
      tela: 'Ocorrências',
      acao: 'Criação',
      title: `Registro de Ocorrência #${numero}`,
      descricao: `Ocorrência #${numero} cadastrada por ${registradoPor}: "${nome}" (${tipo} - Gravidade ${classificacao}, Filial: ${filial}).`,
      details: { numero, nome, tipo, classificacao, filial, valorTotalEnvolvido },
    }).catch(() => {});

    res.status(201).json({ ok: true, id: newId, numero, status, filial });
  } catch (error) {
    console.error('Erro ao criar/atualizar ocorrência:', error);
    res.status(500).json({ error: 'Erro ao salvar ocorrência.', details: error.message });
  }
}

export async function updatePrevencao(req, res) {
  try {
    await ensurePrevencaoColumns();
    const { id } = req.params;
    const d = req.body || {};

    const updates = [];
    const params = [];

    if (d.status !== undefined) { updates.push('status = ?'); params.push(d.status); }
    if (d.data !== undefined) {
      let dataUpdate = String(d.data).slice(0, 10);
      const anoAtual = new Date().getFullYear();
      if (/^2001-/.test(dataUpdate) || /^(19\d\d|200\d|201\d)-/.test(dataUpdate)) {
        dataUpdate = dataUpdate.replace(/^\d{4}-/, `${anoAtual}-`);
      }
      updates.push('data = ?');
      params.push(dataUpdate);
    }
    if (d.nome !== undefined) { updates.push('nome = ?'); params.push(d.nome); }
    if (d.tipo !== undefined) { updates.push('tipo = ?'); params.push(d.tipo); }
    if (d.classificacao !== undefined) { updates.push('classificacao = ?'); params.push(d.classificacao); }
    if (d.local !== undefined) { updates.push('local = ?'); params.push(d.local); }
    if (d.setor !== undefined) { updates.push('setor = ?'); params.push(d.setor); }
    if (d.filial !== undefined) { updates.push('filial = ?'); params.push(d.filial); }
    if (d.descricao !== undefined) { updates.push('descricao = ?'); params.push(d.descricao); }
    if (d.relatoFatos !== undefined) { updates.push('relato_fatos = ?'); params.push(d.relatoFatos); }
    if (d.medidasAdotadas !== undefined) { updates.push('medidas_adotadas = ?'); params.push(d.medidasAdotadas); }
    if (d.pessoasEnvolvidas !== undefined) { updates.push('pessoas_envolvidas = ?'); params.push(JSON.stringify(d.pessoasEnvolvidas)); }
    if (d.pessoaEnvolvida !== undefined) { updates.push('pessoa_envolvida = ?'); params.push(JSON.stringify(d.pessoaEnvolvida)); }
    if (d.produtosEnvolvidos !== undefined) { updates.push('produtos_envolvidos = ?'); params.push(JSON.stringify(d.produtosEnvolvidos)); }
    if (d.valorTotalEnvolvido !== undefined) { updates.push('valor_total_envolvido = ?'); params.push(Number(d.valorTotalEnvolvido) || 0); }
    if (d.abordagem !== undefined) { updates.push('abordagem = ?'); params.push(JSON.stringify(d.abordagem)); }
    if (d.evidencias !== undefined) { updates.push('evidencias = ?'); params.push(JSON.stringify(d.evidencias)); }
    if (d.responsaveisRegistro !== undefined) { updates.push('responsaveis_registro = ?'); params.push(JSON.stringify(d.responsaveisRegistro)); }
    if (d.historicoCustodia !== undefined) { updates.push('historico_custodia = ?'); params.push(JSON.stringify(d.historicoCustodia)); }

    if (updates.length === 0) {
      return res.json({ ok: true, message: 'Nenhum campo a atualizar.' });
    }

    updates.push('updated_at = NOW()');
    const sql = `UPDATE prevencao SET ${updates.join(', ')} WHERE id = ? OR numero = ?`;
    params.push(id, id);

    await pool.query(sql, params);

    // Se o status foi alterado para 'Finalizada', dispara envio do parabéns (se recebeu alertas de 5 dias prévios)
    if (d.status && String(d.status).trim().toLowerCase() === 'finalizada') {
      verificarEEnviarParabensFinalizacao(id).catch((e) => {
        console.warn(`[prevencaoController] Aviso ao disparar parabéns da ocorrência ${id}:`, e.message);
      });
    }

    // Registra evento de auditoria no log do sistema
    const camposModificados = Object.keys(d).filter((k) => d[k] !== undefined).join(', ');
    const isFinalizacao = d.status && String(d.status).trim().toLowerCase() === 'finalizada';
    registrarLogSistema({
      req,
      userId: d.userId,
      userName: d.registradoPor || req.user?.name,
      userEmail: d.userEmail || req.user?.email,
      userLogin: d.userLogin || req.user?.username,
      filial: d.filial,
      modulo: 'Prevenção de Perdas',
      tela: 'Edição de Ocorrência',
      acao: isFinalizacao ? 'Finalização' : 'Edição',
      title: isFinalizacao ? `Finalização da Ocorrência #${id}` : `Alteração da Ocorrência #${id}`,
      descricao: `Ocorrência #${id} atualizada no sistema.${isFinalizacao ? ' Status alterado para FINALIZADA.' : ''} Campos modificados: ${camposModificados || 'dados gerais'}.`,
      details: d,
    }).catch(() => {});

    res.json({ ok: true, id, message: 'Ocorrência atualizada com sucesso.' });
  } catch (error) {
    console.error('Erro ao atualizar ocorrência:', error);
    res.status(500).json({ error: 'Erro ao atualizar ocorrência.', details: error.message });
  }
}

export async function deletePrevencao(req, res) {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM prevencao WHERE id = ? OR numero = ?', [id, id]);

    registrarLogSistema({
      req,
      modulo: 'Prevenção de Perdas',
      tela: 'Ocorrências',
      acao: 'Exclusão',
      title: `Exclusão de Ocorrência #${id}`,
      descricao: `Ocorrência #${id} excluída do sistema.`,
      details: { id },
    }).catch(() => {});

    res.json({ ok: true, id, message: 'Ocorrência excluída com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir ocorrência:', error);
    res.status(500).json({ error: 'Erro ao excluir ocorrência.', details: error.message });
  }
}

export async function uploadEvidencia(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    }

    // Se for arquivo de vídeo (ex: câmeras Intelbras em H.265), converte automaticamente para H.264 Web
    if (isArquivoVideo(req.file.filename)) {
      await otimizarVideoParaWeb(req.file.path).catch((err) => {
        console.warn('[uploadEvidencia] Falha na conversão automática para H.264 Web:', err.message);
      });
    }

    const relativeUrl = `/api/uploads/evidencias/${req.file.filename}`;
    const streamUrl = `/api/prevencao/stream/${req.file.filename}`;
    const finalSize = fs.existsSync(req.file.path) ? fs.statSync(req.file.path).size : req.file.size;

    res.status(201).json({
      ok: true,
      url: relativeUrl,
      streamUrl,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: finalSize,
      mimetype: 'video/mp4',
    });
  } catch (err) {
    console.error('Erro ao fazer upload de evidência:', err);
    res.status(500).json({ error: 'Erro ao processar arquivo.', details: err.message });
  }
}

/**
 * Endpoint de streaming com suporte completo a Range (HTTP 206 Partial Content).
 * Permite que navegadores (Chrome, Edge, Firefox, Safari, Mobile) façam busca imediata
 * (scrubbing), exibam duração correta e reproduzam vídeos pesados sem travar a interface.
 * Quando o usuário clica em "Baixar" no menu de 3 pontos do player nativo, o cabeçalho
 * Content-Disposition força o salvamento com formato .mp4 e legenda JSA Soluções Tecnológicas.
 */
export async function streamVideoEvidencia(req, res) {
  try {
    const rawParam = req.params.filename || req.params[0] || '';
    const filename = path.basename(rawParam);
    if (!filename) {
      return res.status(400).json({ error: 'Nome de arquivo inválido.' });
    }

    // Se o cliente requisitar o download diretamente pela query
    if (req.query.download === '1' || req.query.download === 'true') {
      return downloadVideoEvidencia(req, res);
    }

    const filePath = path.resolve(uploadsEvidenciasDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Arquivo de vídeo não encontrado no servidor.' });
    }

    const baseName = path.parse(filename).name;
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const downloadFilename = `${baseName}_Prevencao_JSA.mp4`;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (start >= fileSize) {
        res.status(416).send(`Requested range not satisfiable: ${start} >= ${fileSize}`);
        return;
      }

      const chunksize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
        'Content-Disposition': `inline; filename="${downloadFilename}"`,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes',
        'Content-Type': 'video/mp4',
        'Content-Disposition': `inline; filename="${downloadFilename}"`,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
      };
      res.writeHead(200, head);
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    console.error('Erro no streaming de vídeo:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Falha no streaming do vídeo.', details: err.message });
    }
  }
}

/**
 * Endpoint de Download Oficial: baixa o vídeo estritamente no formato MP4
 * com a legenda "JSA Soluções Tecnológicas" estampada ao lado direito.
 */
export async function downloadVideoEvidencia(req, res) {
  try {
    const rawParam = req.params.filename || req.params[0] || req.query.filename || '';
    const filename = path.basename(rawParam);
    if (!filename) {
      return res.status(400).json({ error: 'Nome de arquivo inválido para download.' });
    }

    const filePath = path.resolve(uploadsEvidenciasDir, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Arquivo de vídeo não encontrado para download.' });
    }

    const baseName = path.parse(filename).name;
    const watermarkedDir = path.resolve(uploadsEvidenciasDir, 'watermarked');
    if (!fs.existsSync(watermarkedDir)) {
      fs.mkdirSync(watermarkedDir, { recursive: true });
    }
    const watermarkedPath = path.resolve(watermarkedDir, `${baseName}_JSA.mp4`);

    console.log(`[downloadVideoEvidencia] Preparando download MP4 com marca d'água JSA: ${filename}`);
    const finalPath = await gerarVideoComMarcaDaguaJSA(filePath, watermarkedPath);
    const downloadFilename = `${baseName}_JSA_Solucoes_Tecnologicas.mp4`;

    // Registra evento de download no log do sistema
    registrarLogSistema({
      req,
      modulo: 'Prevenção de Perdas',
      tela: 'Download de Evidências',
      acao: 'Download',
      title: `Download de Evidência: ${downloadFilename}`,
      descricao: `Download do arquivo de evidência em vídeo com marca d'água JSA: ${downloadFilename}`,
      details: { arquivoOriginal: filename, arquivoDownload: downloadFilename },
    }).catch(() => {});

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    return res.download(finalPath, downloadFilename);
  } catch (err) {
    console.error('Erro ao preparar download do vídeo:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Falha ao processar download do vídeo MP4.', details: err.message });
    }
  }
}

/**
 * Reotimiza qualquer arquivo de vídeo existente no servidor para garantir compatibilidade web imediata
 */
export async function reotimizarVideo(req, res) {
  try {
    const { filename, url } = req.body || {};
    const alvo = path.basename(filename || url || '');
    if (!alvo) {
      return res.status(400).json({ error: 'Arquivo não informado.' });
    }

    const filePath = path.resolve(uploadsEvidenciasDir, alvo);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Arquivo de vídeo não encontrado para otimização.' });
    }

    console.log(`[reotimizarVideo] Iniciando reprocessamento web para: ${alvo}`);
    const ok = await otimizarVideoParaWeb(filePath);

    res.json({
      ok: true,
      message: ok ? 'Vídeo otimizado com sucesso para reprodução web direta!' : 'Vídeo já compatível com reprodução web.',
      filename: alvo,
      url: `/api/uploads/evidencias/${alvo}`,
      streamUrl: `/api/prevencao/stream/${alvo}`,
    });
  } catch (err) {
    console.error('Erro ao reotimizar vídeo:', err);
    res.status(500).json({ error: 'Falha ao otimizar vídeo.', details: err.message });
  }
}

/**
 * Consulta status e contadores de alertas da Prevenção de Perdas
 */
export async function getAlertasStatus(req, res) {
  try {
    await ensurePrevencaoColumns();
    const [pendentes] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM prevencao
      WHERE LOWER(status) NOT IN ('finalizada', 'cancelada')
        AND DATEDIFF(CURDATE(), COALESCE(data, DATE(created_at))) >= 5
    `);
    const [alertadasHoje] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM prevencao
      WHERE ultimo_alerta_pendente_em = CURDATE()
    `);
    const [finalizadasComParabens] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM prevencao
      WHERE alerta_finalizacao_enviado = 1
    `);
    res.json({
      ok: true,
      pendentesCincoDias: pendentes[0]?.total || 0,
      alertadasHoje: alertadasHoje[0]?.total || 0,
      finalizadasComParabens: finalizadasComParabens[0]?.total || 0,
      horaAtualServidor: new Date().toLocaleTimeString('pt-BR'),
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao consultar status dos alertas.', details: error.message });
  }
}

/**
 * Executa manualmente ou sob demanda a checagem e disparo dos alertas da Prevenção
 */
export async function executarVerificacaoAlertas(req, res) {
  try {
    const force = req.body?.force === true;
    const resultado = await processarAlertasPrevencao(force);
    res.json({ ok: true, resultado });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao executar verificação de alertas.', details: error.message });
  }
}

