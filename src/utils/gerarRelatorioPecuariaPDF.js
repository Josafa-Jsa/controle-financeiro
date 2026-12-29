// src/utils/gerarRelatorioPecuariaPDF.js
// Gerador oficial de Relatórios PDF da Pecuária (Geral Completo + Por Tópico) com QR Code
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';

const TITULOS_TOPICO = {
  geral: 'RELATÓRIO GERAL DA PECUÁRIA (CONSOLIDADO)',
  resumo: 'RELATÓRIO GERAL DA PECUÁRIA (CONSOLIDADO)',
  pastos: 'RELATÓRIO DE MAPA E OCUPAÇÃO DE PASTOS (UA/ha)',
  rastreabilidade: 'RELATÓRIO DE RASTREABILIDADE COMPLETA E SISBOV',
  sanitario: 'RELATÓRIO DE VACINAS, MEDICAMENTOS E CARÊNCIA SANITÁRIA',
  desempenho: 'RELATÓRIO DE DESEMPENHO, PESAGEM E GMD',
  baixas: 'RELATÓRIO DE BAIXAS (MORTES) E ENFERMARIA',
  abate: 'RELATÓRIO DE CONTROLE DE ABATE E ROMANEIOS',
  inventario: 'RELATÓRIO DE CONFERÊNCIA DE INVENTÁRIO (SOBRA / FALTA)',
  auditoria: 'RELATÓRIO DE AUDITORIA E MOVIMENTAÇÕES DE USUÁRIOS',
  cadastros: 'RELATÓRIO DE CADASTROS BASE DA PECUÁRIA',
};

function fmtDataHora(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR');
  } catch {
    return String(iso);
  }
}

export async function gerarRelatorioPecuariaPDF({
  tipo = 'geral',
  filial = 'Fazendas',
  responsavel = 'Gestor',
  resumo = {},
  pastos = [],
  animais = [],
  contagens = [],
  transferencias = [],
  pesagens = [],
  vacinas = [],
  mortes = [],
  enfermaria = [],
  abates = [],
  campanhas = [],
  desempenhoPorAnimal = [],
  alertasSanitarios = [],
  logsAuditoria = [],
  lotesBase = [],
  racasDisponiveis = [],
  medsBase = [],
  usuariosBase = [],
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const titulo = TITULOS_TOPICO[tipo] || TITULOS_TOPICO.geral;
  const agora = new Date();
  const dataHoraStr = agora.toLocaleString('pt-BR');
  const ehGeral = tipo === 'geral' || tipo === 'resumo';

  // Cabeçalho executivo escuro (padrão JSA / Uniformes)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 34, 'F');
  doc.setFillColor(34, 197, 94);
  doc.rect(0, 34, pageW, 1.5, 'F');

  // QR Code no canto superior direito (conciso e nítido para leitura imediata)
  try {
    const qrTexto = [
      `JSA PECUARIA - ${tipo.toUpperCase()}`,
      `Filial: ${filial} | Resp: ${responsavel}`,
      `Cab: ${resumo.totalCabecas ?? 0} | @: ${resumo.arrobasEstimadas ?? 0} | Peso: ${resumo.pesoMedioRebanho ?? 0}kg`,
      `Mortes: ${mortes.length} | Enf: ${enfermaria.length} | Abates: ${abates.length}`,
      `${dataHoraStr}`,
    ].join('\n');
    const qrDataUrl = await QRCode.toDataURL(qrTexto, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: 'L',
      color: { dark: '#000000', light: '#ffffff' },
    });
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageW - 31, 4, 26, 26, 2, 2, 'F');
    doc.addImage(qrDataUrl, 'PNG', pageW - 29.8, 5.2, 23.6, 23.6, undefined, 'NONE');
  } catch {}

  doc.setTextColor(74, 222, 128);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('JSA SOLUÇÕES TECNOLÓGICAS • GESTÃO DE PECUÁRIA', 12, 11);

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(10.5);
  doc.text(titulo, 12, 18.5);

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`Filial / Fazenda: ${filial}   •   Emitido por: ${responsavel}`, 12, 24.5);
  doc.text(`Data/Hora de Emissão: ${dataHoraStr}`, 12, 29.5);

  let cursorY = 41;

  const adicionarTituloSecao = (texto) => {
    if (cursorY > pageH - 28) {
      doc.addPage();
      cursorY = 16;
    }
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(12, cursorY, pageW - 24, 7.5, 1.5, 1.5, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(texto, 15, cursorY + 5.2);
    cursorY += 10;
  };

  const renderTabela = (head, body, vazioMsg = 'Nenhum registro encontrado neste tópico.') => {
    if (!body || body.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(vazioMsg, 14, cursorY + 3);
      cursorY += 10;
      return;
    }
    autoTable(doc, {
      startY: cursorY,
      head: [head],
      body,
      margin: { left: 12, right: 12 },
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252], fontSize: 7.8, fontStyle: 'bold' },
      bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59], cellPadding: 2.2 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
    cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;
  };

  // KPIs Consolidados (no Geral e no Resumo)
  if (ehGeral) {
    adicionarTituloSecao('1. RESUMO EXECUTIVO DO REBANHO');
    renderTabela(
      ['Indicador', 'Valor', 'Indicador', 'Valor'],
      [
        ['Total de Cabeças Ativas', `${resumo.totalCabecas ?? 0} cab.`, '@ Estimadas', `${resumo.arrobasEstimadas ?? 0} @ (${resumo.rendimentoPadrao ?? 52}%)`],
        ['Peso Médio do Rebanho', `${resumo.pesoMedioRebanho ?? 420} kg`, 'Lotação Média (UA/ha)', `${resumo.uaPorHaGeral ?? 0} UA/ha (${resumo.uaTotal ?? 0} UA)`],
        ['GMD Médio Real', resumo.gmdMedioRebanho ? `${resumo.gmdMedioRebanho} kg/dia` : '—', 'Taxa de Mortalidade', `${resumo.taxaMortalidade ?? 0}% (${mortes.length} mortes)`],
        ['Em Enfermaria', `${resumo.enfermariaAtivos ?? 0} ativo(s)`, 'Abates / Romaneios', `${abates.length} embarque(s)`],
        ['Contagens / Transferências', `${contagens.length} / ${transferencias.length}`, 'Pesagens / Vacinações', `${pesagens.length} / ${vacinas.length}`],
      ]
    );
  }

  // PASTOS
  if (ehGeral || tipo === 'pastos') {
    adicionarTituloSecao('MAPA E OCUPAÇÃO DE PASTOS (QUANTIDADE E UA/ha)');
    const pesoMed = Number(resumo.pesoMedioRebanho) || 420;
    const rend = Number(resumo.rendimentoPadrao) || 52;
    renderTabela(
      ['Pasto', 'Lote', 'Cabeças', 'Capacidade', 'Área (ha)', 'UA/ha', '@ Estimadas'],
      pastos.map((p) => {
        const qtd = Number(p.quantidadeAtual) || 0;
        const area = Number(p.areaHa) || 0;
        const ua = (qtd * pesoMed) / 450;
        const uaHa = area > 0 ? (ua / area).toFixed(2) : '0.00';
        const arr = ((qtd * pesoMed * (rend / 100)) / 15).toFixed(1);
        return [p.nome || '—', p.lote || '—', String(qtd), String(p.capacidade || 100), area ? `${area}` : '—', uaHa, `${arr} @`];
      })
    );
  }

  // RASTREABILIDADE / SISBOV
  if (ehGeral || tipo === 'rastreabilidade') {
    adicionarTituloSecao('RASTREABILIDADE COMPLETA (ANIMAIS, ORIGEM E SISBOV)');
    renderTabela(
      ['Brinco', 'SISBOV', 'RFID', 'Raça / Sexo', 'Origem / GTA', 'Pasto Atual', 'Peso (kg)', 'Status'],
      animais.map((a) => [
        a.brinco || '—',
        a.sisbov || '—',
        a.rfid || '—',
        `${a.raca || '—'} / ${a.sexo || '—'}`,
        `${a.origem || 'Fazenda'}${a.gta ? ` (${a.gta})` : ''}`,
        a.pastoNome || '—',
        a.ultimoPesoKg ? `${a.ultimoPesoKg}` : '—',
        a.status || 'Ativo',
      ])
    );
  }

  // SANITÁRIO / VACINAS
  if (ehGeral || tipo === 'sanitario') {
    adicionarTituloSecao('VACINAS, MEDICAMENTOS E CARÊNCIA SANITÁRIA');
    if (alertasSanitarios.length > 0) {
      renderTabela(
        ['Alerta / Carência', 'Alvo', 'Detalhe'],
        alertasSanitarios.map((a) => [a.titulo, a.alvo, a.detalhe])
      );
    }
    renderTabela(
      ['Medicamento / Vacina', 'Modo / Alvo', 'Dose / Via', 'Próx. Dose', 'Aplicado por', 'Data/Hora'],
      vacinas.map((v) => [
        v.medicamento || '—',
        v.modo === 'individual' ? `Brinco ${v.brinco}` : `${v.pastoNome} (${v.quantidadeCabecas} cab.)`,
        `${v.doseMl || '—'} / ${v.via || '—'}`,
        v.proximaDose || '—',
        v.usuarioNome || '—',
        fmtDataHora(v.createdAt),
      ])
    );
    if (campanhas.length > 0) {
      renderTabela(
        ['Campanha Sanitária', 'Medicamento', 'Pasto Alvo', 'Carência (d)', 'Data Prevista'],
        campanhas.map((c) => [c.nome, c.medicamento, c.pastoNome, String(c.carenciaDias || 0), c.dataPrevista || '—'])
      );
    }
  }

  // DESEMPENHO / PESAGENS / GMD
  if (ehGeral || tipo === 'desempenho') {
    adicionarTituloSecao('DESEMPENHO, PESAGEM (GMD) E PROJEÇÃO DE ABATE');
    renderTabela(
      ['Brinco', 'Pasto', 'Categoria', 'Pesagens', 'Peso Atual', '@ Atuais', 'GMD (kg/d)', 'Projeção Abate'],
      desempenhoPorAnimal.map((d) => [
        d.brinco,
        d.pastoNome,
        d.categoria,
        String(d.qtdPesagens),
        `${d.pesoAtual} kg`,
        `${d.arrobasAtuais} @`,
        d.gmdReal !== null ? `${d.gmdReal}` : 'Est. 0.85',
        d.dataProjecao,
      ])
    );
  }

  // BAIXAS (MORTES) E ENFERMARIA
  if (ehGeral || tipo === 'baixas') {
    adicionarTituloSecao('BAIXAS (MORTES) E ENFERMARIA (MACHUCADOS)');
    renderTabela(
      ['Brinco', 'Motivo da Morte', 'Local / Pasto', 'Observações', 'Peão / Responsável', 'Data/Hora'],
      mortes.map((m) => [
        m.brinco || 'Sem brinco',
        m.motivo || '—',
        m.pastoNome || '—',
        m.observacoes || '—',
        m.usuarioNome || '—',
        fmtDataHora(m.createdAt),
      ]),
      'Nenhuma morte registrada.'
    );
    renderTabela(
      ['Brinco', 'Lesão / Ocorrência', 'Gravidade', 'Tratamento', 'Status', 'Peão', 'Data/Hora'],
      enfermaria.map((e) => [
        e.brinco || '—',
        e.lesao || '—',
        e.gravidade || '—',
        e.tratamento || '—',
        e.status || 'Em Tratamento',
        e.usuarioNome || '—',
        fmtDataHora(e.createdAt),
      ]),
      'Nenhum animal registrado na enfermaria.'
    );
  }

  // ABATE / ROMANEIO
  if (ehGeral || tipo === 'abate') {
    adicionarTituloSecao('CONTROLE DE ABATE, ROMANEIOS E RENDIMENTO DE CARCAÇA');
    renderTabela(
      ['Romaneio', 'Frigorífico', 'Data', 'Pasto / Qtd', 'Peso Vivo', 'Carcaça', 'Rend. (%)', 'Total (@)', 'Valor Total'],
      abates.map((ab) => [
        ab.romaneio || '—',
        ab.frigorifico || '—',
        ab.dataEmbarque || '—',
        `${ab.pastoNome || '—'} (${ab.quantidadeCabecas})`,
        `${ab.pesoVivoTotalKg} kg`,
        `${ab.pesoCarcacaKg} kg`,
        `${ab.rendimentoPct}%`,
        `${ab.arrobasTotais} @`,
        `R$ ${Number(ab.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      ])
    );
  }

  // INVENTÁRIO (CONTAGENS — SOBRA / FALTA)
  if (ehGeral || tipo === 'inventario') {
    adicionarTituloSecao('CONFERÊNCIA DE INVENTÁRIO (CONTAGENS — SOBRA / FALTA)');
    renderTabela(
      ['Pasto', 'Esperado', 'Contado', 'Diferença', 'Status', 'Peão / Operador', 'Data/Hora'],
      contagens.map((c) => [
        c.pastoNome || '—',
        String(c.quantidadeAnterior ?? 0),
        String(c.quantidadeContada ?? 0),
        Number(c.diferenca) > 0 ? `+${c.diferenca}` : String(c.diferenca ?? 0),
        c.auditado ? 'Auditado' : 'Pendente',
        c.usuarioNome || '—',
        fmtDataHora(c.createdAt),
      ])
    );
  }

  // TRANSFERÊNCIAS (incluso no Geral)
  if (ehGeral && transferencias.length > 0) {
    adicionarTituloSecao('TRANSFERÊNCIAS DE LOTE / TROCA DE PASTO');
    renderTabela(
      ['Origem', 'Destino', 'Modo / Alvo', 'Motivo', 'Peão / Operador', 'Data/Hora'],
      transferencias.map((t) => [
        t.origemNome || '—',
        t.destinoNome || '—',
        t.modo === 'individual' ? `Brinco ${t.brinco}` : `${t.quantidade} cab.`,
        t.motivo || '—',
        t.usuarioNome || '—',
        fmtDataHora(t.createdAt),
      ])
    );
  }

  // CADASTROS BASE
  if (tipo === 'cadastros') {
    adicionarTituloSecao('CADASTROS BASE — PASTOS, LOTES, RAÇAS, MEDICAMENTOS E USUÁRIOS');
    renderTabela(
      ['Categoria', 'Nome / Descrição', 'Detalhes'],
      [
        ...pastos.map((p) => ['Pasto', p.nome, `Lote: ${p.lote || '—'} • ${p.areaHa || 0} ha • Cap: ${p.capacidade || 100}`]),
        ...lotesBase.map((l) => ['Lote', l.nome, l.detalhe || 'Manejo Geral']),
        ...racasDisponiveis.map((r) => ['Raça', r, 'Disponível no rebanho']),
        ...medsBase.map((m) => ['Medicamento', m.nome, `Carência: ${m.carenciaDias || 0}d • Via: ${m.via || '—'}`]),
        ...usuariosBase.map((u) => ['Usuário Pecuária', u.nome, `${u.email} • Perfil: ${u.perfil}`]),
      ]
    );
  }

  // AUDITORIA COMPLETA DE TODOS OS PEÕES E AÇÕES
  if (ehGeral || tipo === 'auditoria') {
    adicionarTituloSecao('HISTÓRICO COMPLETO DE MOVIMENTAÇÕES E AUDITORIA (TODOS OS PEÕES / USUÁRIOS)');
    renderTabela(
      ['Tipo', 'Descrição / Alvo', 'Peão / Usuário', 'Filial', 'Data/Hora'],
      logsAuditoria.slice(0, 200).map((log) => [
        String(log.tipo || '').toUpperCase(),
        [
          log.nome || log.pastoNome || log.origemNome || log.romaneio || (log.brinco ? `Brinco ${log.brinco}` : 'Registro'),
          log.medicamento ? log.medicamento : null,
          log.pesoKg ? `${log.pesoKg} kg` : null,
          log.motivo ? log.motivo : null,
        ].filter(Boolean).join(' • '),
        log.usuarioNome || 'Operador',
        log.filial || filial,
        fmtDataHora(log.updatedAt || log.createdAt),
      ])
    );
  }

  // Rodapé em todas as páginas
  const totalPaginas = doc.getNumberOfPages();
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(12, pageH - 12, pageW - 12, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('JSA Soluções Tecnológicas • Módulo Pecuária (Gestão de Campo e Escritório)', 12, pageH - 7.5);
    doc.text(`Página ${i} de ${totalPaginas}`, pageW - 12, pageH - 7.5, { align: 'right' });
  }

  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const filename = `Relatorio_Pecuaria_${tipo}_${agora.toISOString().slice(0, 10)}.pdf`;
  return { blob, blobUrl, filename, title: titulo };
}
