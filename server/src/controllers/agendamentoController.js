// server/src/controllers/agendamentoController.js
import pool from '../config/db.js';
import { criarOuAtualizarAdmissaoDeAgendamento } from './admissaoController.js';
import { ensureReminderColumns, dispararLembreteCriacao } from '../services/agendamentoLembreteService.js';

let tableCreated = false;

async function ensureTable() {
  if (tableCreated) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS agendamentos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        protocolo VARCHAR(50) UNIQUE,
        cliente_nome VARCHAR(255) NOT NULL,
        cliente_documento VARCHAR(50),
        cliente_telefone VARCHAR(50),
        servico_tipo VARCHAR(100) NOT NULL,
        tecnico_responsavel VARCHAR(100),
        filial VARCHAR(100) DEFAULT 'Filial 1',
        data_agendamento DATE NOT NULL,
        horario VARCHAR(20) DEFAULT '09:00',
        turno VARCHAR(30) DEFAULT 'Manhã',
        endereco VARCHAR(255),
        status VARCHAR(50) DEFAULT 'Agendado',
        observacoes TEXT,
        prazo_estimado DATETIME NULL,
        relato_resolucao TEXT,
        foto_antes LONGTEXT,
        foto_depois LONGTEXT,
        concluido_em TIMESTAMP NULL,
        tecnico_finalizador VARCHAR(100),
        criado_por VARCHAR(100),
        candidato_apto TINYINT(1) DEFAULT 0,
        cargo_pretendido VARCHAR(150) NULL,
        setor_pretendido VARCHAR(150) NULL,
        email_candidato VARCHAR(255) NULL,
        documentos_admissao LONGTEXT NULL,
        admissao_id BIGINT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Adiciona colunas caso a tabela já tenha sido criada anteriormente
    const colunasNovas = [
      { nome: 'prazo_estimado', tipo: 'DATETIME NULL' },
      { nome: 'relato_resolucao', tipo: 'TEXT NULL' },
      { nome: 'foto_antes', tipo: 'LONGTEXT NULL' },
      { nome: 'foto_depois', tipo: 'LONGTEXT NULL' },
      { nome: 'concluido_em', tipo: 'TIMESTAMP NULL' },
      { nome: 'tecnico_finalizador', tipo: 'VARCHAR(100) NULL' },
      { nome: 'candidato_apto', tipo: 'TINYINT(1) DEFAULT 0' },
      { nome: 'cargo_pretendido', tipo: 'VARCHAR(150) NULL' },
      { nome: 'setor_pretendido', tipo: 'VARCHAR(150) NULL' },
      { nome: 'email_candidato', tipo: 'VARCHAR(255) NULL' },
      { nome: 'documentos_admissao', tipo: 'LONGTEXT NULL' },
      { nome: 'admissao_id', tipo: 'BIGINT NULL' },
    ];
    for (const col of colunasNovas) {
      try {
        await pool.query(`ALTER TABLE agendamentos ADD COLUMN \`${col.nome}\` ${col.tipo}`);
      } catch (e) {
        // Ignora se coluna já existir
      }
    }
    await ensureReminderColumns();
    tableCreated = true;
  } catch (err) {
    console.warn('[agendamentoController] Aviso ao verificar tabela agendamentos:', err.message);
  }
}

function formatRow(r) {
  let documentosAdmissao = [];
  try {
    if (r.documentos_admissao) {
      documentosAdmissao = typeof r.documentos_admissao === 'string'
        ? JSON.parse(r.documentos_admissao)
        : r.documentos_admissao;
    }
  } catch (_) {}

  return {
    id: r.id,
    protocolo: r.protocolo || `#AGD-${String(r.id).padStart(4, '0')}`,
    clienteNome: r.cliente_nome,
    clienteDocumento: r.cliente_documento,
    clienteTelefone: r.cliente_telefone,
    servicoTipo: r.servico_tipo,
    tecnicoResponsavel: r.tecnico_responsavel,
    filial: r.filial || 'Filial 1',
    dataAgendamento: r.data_agendamento ? (r.data_agendamento.toISOString ? r.data_agendamento.toISOString().slice(0, 10) : String(r.data_agendamento).slice(0, 10)) : null,
    horario: r.horario || '09:00',
    turno: r.turno || 'Manhã',
    endereco: r.endereco,
    status: r.status || 'Agendado',
    observacoes: r.observacoes,
    prazoEstimado: r.prazo_estimado ? (r.prazo_estimado.toISOString ? r.prazo_estimado.toISOString() : String(r.prazo_estimado).replace(' ', 'T')) : null,
    relatoResolucao: r.relato_resolucao,
    fotoAntes: r.foto_antes,
    fotoDepois: r.foto_depois,
    concluidoEm: r.concluido_em,
    tecnicoFinalizador: r.tecnico_finalizador,
    criadoPor: r.criado_por,
    candidatoApto: Boolean(r.candidato_apto),
    cargoPretendido: r.cargo_pretendido,
    setorPretendido: r.setor_pretendido,
    emailCandidato: r.email_candidato,
    documentosAdmissao,
    admissaoId: r.admissao_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listAgendamentos(req, res) {
  await ensureTable();
  try {
    const [rows] = await pool.query(`
      SELECT * FROM agendamentos 
      ORDER BY data_agendamento ASC, horario ASC, id DESC
    `);
    res.json(rows.map(formatRow));
  } catch (error) {
    console.error('Erro ao listar agendamentos:', error);
    res.status(500).json({ error: 'Erro ao listar agendamentos do banco de dados.' });
  }
}

export async function createAgendamento(req, res) {
  await ensureTable();
  try {
    const {
      clienteNome,
      clienteDocumento,
      clienteTelefone,
      servicoTipo,
      tecnicoResponsavel,
      filial,
      dataAgendamento,
      horario,
      turno,
      endereco,
      status,
      observacoes,
      prazoEstimado,
      criadoPor,
      candidatoApto,
      cargoPretendido,
      setorPretendido,
      emailCandidato,
      documentosAdmissao,
      usuarioWhatsapp,
      usuarioNome,
    } = req.body;

    const protocoloGerado = `#AGD-${Date.now().toString().slice(-6)}`;
    const docsJson = Array.isArray(documentosAdmissao)
      ? JSON.stringify(documentosAdmissao)
      : (typeof documentosAdmissao === 'string' ? documentosAdmissao : null);

    const [result] = await pool.query(
      `INSERT INTO agendamentos (
        protocolo, cliente_nome, cliente_documento, cliente_telefone,
        servico_tipo, tecnico_responsavel, filial, data_agendamento,
        horario, turno, endereco, status, observacoes, prazo_estimado, criado_por,
        candidato_apto, cargo_pretendido, setor_pretendido, email_candidato, documentos_admissao,
        usuario_whatsapp, usuario_nome
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        protocoloGerado,
        clienteNome || 'Cliente Não Informado',
        clienteDocumento || null,
        clienteTelefone || null,
        servicoTipo || 'Suporte Técnico',
        tecnicoResponsavel || 'Técnico JSA',
        filial || 'Filial 1',
        dataAgendamento ? new Date(dataAgendamento).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        horario || '09:00',
        turno || 'Manhã',
        endereco || null,
        status || 'Agendado',
        observacoes || null,
        prazoEstimado ? new Date(prazoEstimado).toISOString().slice(0, 19).replace('T', ' ') : null,
        criadoPor || 'Sistema',
        candidatoApto ? 1 : 0,
        cargoPretendido || null,
        setorPretendido || null,
        emailCandidato || null,
        docsJson,
        usuarioWhatsapp || null,
        usuarioNome || null,
      ]
    );

    const agendamentoId = result.insertId;
    let admissaoIdVinculada = null;

    // Se o serviço for entrevista, ou se tiver documentos ou for marcado como Apto:
    const docsArray = Array.isArray(documentosAdmissao) ? documentosAdmissao : [];
    const isEntrevistaOuAdmissao = servicoTipo === 'Entrevista de Emprego / Admissão' || Boolean(candidatoApto) || docsArray.length > 0;

    if (isEntrevistaOuAdmissao) {
      try {
        const admResult = await criarOuAtualizarAdmissaoDeAgendamento({
          agendamentoId,
          protocolo: protocoloGerado,
          clienteNome,
          clienteDocumento,
          clienteTelefone,
          emailCandidato,
          cargoPretendido: cargoPretendido || (servicoTipo === 'Entrevista de Emprego / Admissão' ? 'Candidato Seleção' : null),
          setorPretendido,
          filial: filial || 'Matriz',
          candidatoApto: Boolean(candidatoApto),
          documentos: docsArray,
          observacoes,
          criadoPor: criadoPor || 'Recrutamento / Agendamento',
        });

        if (admResult?.admissaoId) {
          admissaoIdVinculada = admResult.admissaoId;
          await pool.query('UPDATE agendamentos SET admissao_id = ? WHERE id = ?', [admissaoIdVinculada, agendamentoId]);
        }
      } catch (errAdm) {
        console.error('Erro ao integrar admissão digital:', errAdm);
      }
    }

    const novo = {
      id: agendamentoId,
      protocolo: protocoloGerado,
      clienteNome,
      clienteDocumento,
      clienteTelefone,
      servicoTipo,
      tecnicoResponsavel,
      filial: filial || 'Filial 1',
      dataAgendamento,
      horario: horario || '09:00',
      turno: turno || 'Manhã',
      endereco,
      status: status || 'Agendado',
      observacoes,
      prazoEstimado: prazoEstimado || null,
      criadoPor: criadoPor || 'Sistema',
      candidatoApto: Boolean(candidatoApto),
      cargoPretendido,
      setorPretendido,
      emailCandidato,
      documentosAdmissao: docsArray,
      admissaoId: admissaoIdVinculada,
      usuarioWhatsapp: usuarioWhatsapp || null,
      usuarioNome: usuarioNome || null,
      createdAt: new Date().toISOString(),
    };

    // Dispara automaticamente os lembretes oficiais de WhatsApp para o Candidato e para o Usuário
    dispararLembreteCriacao(novo).catch((errLembrete) => {
      console.warn('[agendamentoController] Falha ao disparar lembrete de criação:', errLembrete.message);
    });

    res.status(201).json(novo);
  } catch (error) {
    console.error('Erro ao criar agendamento:', error);
    res.status(500).json({ error: 'Erro ao registrar agendamento.' });
  }
}

export async function updateAgendamento(req, res) {
  await ensureTable();
  try {
    const { id } = req.params;
    const {
      clienteNome,
      clienteDocumento,
      clienteTelefone,
      servicoTipo,
      tecnicoResponsavel,
      filial,
      dataAgendamento,
      horario,
      turno,
      endereco,
      status,
      observacoes,
      prazoEstimado,
      relatoResolucao,
      fotoAntes,
      fotoDepois,
      concluidoEm,
      tecnicoFinalizador,
      candidatoApto,
      cargoPretendido,
      setorPretendido,
      emailCandidato,
      documentosAdmissao,
    } = req.body;

    const docsJson = documentosAdmissao !== undefined
      ? (Array.isArray(documentosAdmissao) ? JSON.stringify(documentosAdmissao) : (typeof documentosAdmissao === 'string' ? documentosAdmissao : null))
      : undefined;

    await pool.query(
      `UPDATE agendamentos SET 
         cliente_nome = COALESCE(?, cliente_nome),
         cliente_documento = COALESCE(?, cliente_documento),
         cliente_telefone = COALESCE(?, cliente_telefone),
         servico_tipo = COALESCE(?, servico_tipo),
         tecnico_responsavel = COALESCE(?, tecnico_responsavel),
         filial = COALESCE(?, filial),
         data_agendamento = COALESCE(?, data_agendamento),
         horario = COALESCE(?, horario),
         turno = COALESCE(?, turno),
         endereco = COALESCE(?, endereco),
         status = COALESCE(?, status),
         observacoes = COALESCE(?, observacoes),
         prazo_estimado = COALESCE(?, prazo_estimado),
         relato_resolucao = COALESCE(?, relato_resolucao),
         foto_antes = COALESCE(?, foto_antes),
         foto_depois = COALESCE(?, foto_depois),
         concluido_em = COALESCE(?, concluido_em),
         tecnico_finalizador = COALESCE(?, tecnico_finalizador),
         candidato_apto = COALESCE(?, candidato_apto),
         cargo_pretendido = COALESCE(?, cargo_pretendido),
         setor_pretendido = COALESCE(?, setor_pretendido),
         email_candidato = COALESCE(?, email_candidato),
         documentos_admissao = COALESCE(?, documentos_admissao)
       WHERE id = ?`,
      [
        clienteNome ?? null,
        clienteDocumento ?? null,
        clienteTelefone ?? null,
        servicoTipo ?? null,
        tecnicoResponsavel ?? null,
        filial ?? null,
        dataAgendamento ? new Date(dataAgendamento).toISOString().slice(0, 10) : null,
        horario ?? null,
        turno ?? null,
        endereco ?? null,
        status ?? null,
        observacoes ?? null,
        prazoEstimado ? new Date(prazoEstimado).toISOString().slice(0, 19).replace('T', ' ') : null,
        relatoResolucao ?? null,
        fotoAntes ?? null,
        fotoDepois ?? null,
        concluidoEm ? new Date(concluidoEm).toISOString().slice(0, 19).replace('T', ' ') : null,
        tecnicoFinalizador ?? null,
        candidatoApto !== undefined ? (candidatoApto ? 1 : 0) : null,
        cargoPretendido ?? null,
        setorPretendido ?? null,
        emailCandidato ?? null,
        docsJson ?? null,
        id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM agendamentos WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Agendamento não encontrado.' });
    }

    const row = rows[0];

    // Sincroniza com Admissão Digital se aplicável
    const docsArray = Array.isArray(documentosAdmissao)
      ? documentosAdmissao
      : (row.documentos_admissao ? (() => { try { return JSON.parse(row.documentos_admissao); } catch { return []; } })() : []);

    const isEntrevistaOuAdmissao = row.servico_tipo === 'Entrevista de Emprego / Admissão' || Boolean(row.candidato_apto) || docsArray.length > 0;

    if (isEntrevistaOuAdmissao) {
      try {
        const admResult = await criarOuAtualizarAdmissaoDeAgendamento({
          agendamentoId: row.id,
          protocolo: row.protocolo,
          clienteNome: row.cliente_nome,
          clienteDocumento: row.cliente_documento,
          clienteTelefone: row.cliente_telefone,
          emailCandidato: row.email_candidato,
          cargoPretendido: row.cargo_pretendido,
          setorPretendido: row.setor_pretendido,
          filial: row.filial || 'Matriz',
          candidatoApto: Boolean(row.candidato_apto),
          documentos: docsArray,
          observacoes: row.observacoes,
          criadoPor: 'Agendamento / RH',
        });

        if (admResult?.admissaoId && !row.admissao_id) {
          await pool.query('UPDATE agendamentos SET admissao_id = ? WHERE id = ?', [admResult.admissaoId, row.id]);
          row.admissao_id = admResult.admissaoId;
        }
      } catch (errAdm) {
        console.error('Erro ao sincronizar admissão no update:', errAdm);
      }
    }

    res.json(formatRow(row));
  } catch (error) {
    console.error('Erro ao atualizar agendamento:', error);
    res.status(500).json({ error: 'Erro ao atualizar agendamento.' });
  }
}

export async function deleteAgendamento(req, res) {
  await ensureTable();
  try {
    const { id } = req.params;
    const [result] = await pool.query('DELETE FROM agendamentos WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Agendamento não encontrado para exclusão.' });
    }
    res.json({ success: true, message: 'Agendamento excluído com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir agendamento:', error);
    res.status(500).json({ error: 'Erro ao remover agendamento.' });
  }
}
