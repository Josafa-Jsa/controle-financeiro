// src/utils/gerarRelatorioControleNotasPDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrencyBRL, formatDateBR } from './telegram';

// Helper para formatar data e hora de chegada
function formatarDataHora(dtStr) {
  if (!dtStr) return '-';
  try {
    const dt = new Date(dtStr);
    if (isNaN(dt.getTime())) return dtStr;
    const dia = String(dt.getDate()).padStart(2, '0');
    const mes = String(dt.getMonth() + 1).padStart(2, '0');
    const ano = dt.getFullYear();
    const hora = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return `${dia}/${mes}/${ano} ${hora}:${min}`;
  } catch {
    return dtStr;
  }
}

export function montarTextoQrCodeRelatorioNotas({
  notas = [],
  responsavel = 'Operador do Sistema',
  filial = 'Todas as Filiais',
  filtroPeriodo = 'Geral',
}) {
  const filialLabel = !filial || String(filial).toLowerCase() === 'todas' ? 'Todas as Filiais' : filial;
  const totalNotas = notas.length;
  const totalExcluidas = notas.filter((n) => n.excluida || n.status === 'Excluída').length;
  const valorTotal = notas.reduce((acc, n) => acc + (n.excluida || n.status === 'Excluída' ? 0 : (Number(n.valor) || 0)), 0);
  const comDanfe = notas.filter((n) => !!n.anexoDanfe).length;
  const emissao = new Date().toLocaleString('pt-BR');

  const cabecalho = [
    'RELATORIO DE CONTROLE DE NOTAS - JSA',
    `Periodo: ${filtroPeriodo || 'Geral'}`,
    `Filial: ${filialLabel}`,
    `Emissao: ${emissao} | Resp: ${responsavel}`,
    `Resumo: ${totalNotas} nota(s) (${totalExcluidas} excluida(s)) | Total Ativo: ${formatCurrencyBRL(valorTotal)} | DANFE: ${comDanfe}/${totalNotas}`,
    '--- NOTAS ---',
  ].join('\n');

  const MAX_CHARS = 1800;
  let texto = cabecalho;
  let incluidas = 0;

  for (let i = 0; i < notas.length; i++) {
    const n = notas[i];
    const ehExcluida = Boolean(n.excluida || n.status === 'Excluída');
    const num = n.numero ? `NF #${n.numero}` : `NF #${n.id}`;
    const fil = n.filial || filialLabel;
    const sit = ehExcluida ? 'EXCLUIDA' : (n.situacaoNota || 'Recebida');
    const dt = formatarDataHora(n.dataHoraEntrega || n.createdAt);
    const forn = n.fornecedor || '-';
    const val = formatCurrencyBRL(n.valor || 0);
    const rec = n.quemRecebeu || '-';
    const ins = n.usuarioInseriu || n.usuarioNome || n.operador || rec;
    const infoExcl = ehExcluida
      ? ` | Excl. por: ${n.excluidaPor || '-'} | Motivo: ${n.motivoExclusao || '-'}`
      : '';
    const linha = `\n${i + 1}) ${num} [${fil}] [${sit}] | ${dt} | ${forn} | ${val} | Rec: ${rec} | Ins: ${ins}${infoExcl}`;

    if (texto.length + linha.length > MAX_CHARS - 40) {
      const restantes = notas.length - incluidas;
      texto += `\n... (+${restantes} nota(s) no relatorio)`;
      break;
    }
    texto += linha;
    incluidas++;
  }

  return texto;
}

/**
 * Constrói o documento jsPDF com o relatório completo de Controle de Notas
 * ordenado pela hora de chegada/entrega da nota no sistema.
 */
export function construirDocumentoRelatorioControleNotas({
  notas = [],
  responsavel = 'Operador do Sistema',
  filial = 'Filial 1',
  tituloPersonalizado = 'RELATÓRIO CONSOLIDADO DE CONTROLE DE NOTAS FISCAIS',
  filtroPeriodo = 'Geral',
  qrCodeDataUrl = '',
}) {
  const filialHeader =
    !filial || String(filial).trim().toLowerCase() === 'todas'
      ? 'TODAS AS FILIAIS'
      : String(filial).toUpperCase();
  // Ordena as notas pela data/hora de chegada (dataHoraEntrega)
  const notasOrdenadas = [...notas].sort((a, b) => {
    const timeA = new Date(a.dataHoraEntrega || a.createdAt || 0).getTime();
    const timeB = new Date(b.dataHoraEntrega || b.createdAt || 0).getTime();
    return timeB - timeA; // Mais recente primeiro
  });

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let currentY = 10;

  // 1. Cabeçalho Oficial no padrão Uniformes (com QR Code em moldura branca à direita)
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 21, 1.5, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`BIG MASTER SUPERMERCADOS • ${filialHeader} • CONTROLE DE NOTAS FISCAIS`, margin + 5, currentY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${tituloPersonalizado} • Ordenado por Ordem Cronológica de Chegada`,
    margin + 5,
    currentY + 11.5
  );

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(
    `EMISSÃO: ${dataAtual}  |  RESP: ${responsavel} (${filialHeader})`,
    margin + 5,
    currentY + 17
  );

  // QR Code de Autenticação Digital na ponta direita com moldura branca compacta (18x18mm), igual ao Uniformes
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 20.5, currentY + 1.5, 18, 18, 1, 1, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 19.5, currentY + 2.5, 16, 16);
    } catch (_) {}
  }

  currentY += 24.5;

  // 2. Totais e Métricas (KPIs)
  const totalNotas = notasOrdenadas.length;
  const totalExcluidas = notasOrdenadas.filter((n) => n.excluida || n.status === 'Excluída').length;
  const valorTotal = notasOrdenadas.reduce((acc, n) => acc + (n.excluida || n.status === 'Excluída' ? 0 : (Number(n.valor) || 0)), 0);
  const fornecedoresUnicos = new Set(
    notasOrdenadas.map((n) => n.fornecedor?.trim() || n.cnpj?.trim()).filter(Boolean)
  ).size;
  const comDanfe = notasOrdenadas.filter((n) => !!n.anexoDanfe).length;

  const cardW = (contentWidth - 9) / 4;
  const cardH = 14;

  const kpis = [
    { label: 'TOTAL DE NOTAS', val: `${totalNotas} nota(s)`, bg: [240, 249, 255], border: [186, 230, 253], text: [2, 132, 199] },
    { label: 'FORNECEDORES ATENDIDOS', val: `${fornecedoresUnicos} cadastrado(s)`, bg: [250, 245, 255], border: [233, 213, 255], text: [126, 34, 206] },
    { label: 'XML / DANFE ANEXADA', val: `${comDanfe} de ${totalNotas}`, bg: [255, 251, 235], border: [253, 230, 138], text: [180, 83, 9] },
    { label: 'NOTAS EXCLUÍDAS', val: `${totalExcluidas} excluída(s)`, bg: [254, 242, 242], border: [254, 202, 202], text: [220, 38, 38] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + 3);
    doc.setFillColor(...kpi.bg);
    doc.setDrawColor(...kpi.border);
    doc.roundedRect(x, currentY, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + cardW / 2, currentY + 5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...kpi.text);
    doc.text(kpi.val, x + cardW / 2, currentY + 10.8, { align: 'center' });
  });

  currentY += cardH + 5;

  // 3. Tabela de Notas Fiscais (incluindo notas excluídas com auditoria completa)
  const linhasExcluidasIdx = new Set();
  const corpoTabela = notasOrdenadas.map((n, i) => {
    const ehExcluida = Boolean(n.excluida || n.status === 'Excluída');
    if (ehExcluida) linhasExcluidasIdx.add(i);

    const situacaoStr = ehExcluida ? '\n[EXCLUÍDA]' : (n.situacaoNota ? `\n[${n.situacaoNota}]` : '');
    const numNf = (n.numero ? `NF #${n.numero}` : `NF #${n.id}`) + situacaoStr;
    const filialNota = n.filial || (filialHeader !== 'TODAS AS FILIAIS' ? filial : '-');
    let fornecedorLinha = n.fornecedor
      ? `${n.fornecedor}${n.cnpj ? `\nCNPJ: ${n.cnpj}` : ''}`
      : (n.cnpj || '-');
    if (ehExcluida) {
      fornecedorLinha += `\nMOTIVO EXCL.: ${n.motivoExclusao || 'Não informado'}`;
    }
    const chaveFormatada = n.chavedeacesso || 'NÃO REGISTRADA';
    const horaChegada = formatarDataHora(n.dataHoraEntrega);
    const quemRec = ehExcluida
      ? `EXCLUÍDA POR:\n${n.excluidaPor || 'Usuário'}${n.excluidaEm ? `\n(${formatarDataHora(n.excluidaEm)})` : ''}`
      : (n.quemRecebeu || 'Não especificado');
    const inseridoPor = n.usuarioInseriu || n.usuarioNome || n.operador || n.userEmail || n.quemRecebeu || '-';
    const valorStr = ehExcluida ? `${formatCurrencyBRL(n.valor || 0)}\n(Excluída)` : formatCurrencyBRL(n.valor || 0);
    const danfeStatus = ehExcluida ? 'EXCLUÍDA' : (n.anexoDanfe ? 'SIM (OK)' : 'PENDENTE');

    return [
      String(i + 1),
      horaChegada,
      numNf,
      filialNota,
      fornecedorLinha,
      chaveFormatada,
      quemRec,
      inseridoPor,
      danfeStatus,
      valorStr,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin, bottom: 16 },
    head: [
      [
        '#',
        'CHEGADA / ENTREGA',
        'NÚMERO',
        'FILIAL',
        'FORNECEDOR / CNPJ',
        'CHAVE DE ACESSO DA NOTA FISCAL',
        'QUEM RECEBEU',
        'INSERIDO POR',
        'DANFE',
        'VALOR TOTAL',
      ],
    ],
    body: corpoTabela,
    foot: [
      [
        {
          content: `TOTAL GERAL ATIVO: ${totalNotas - totalExcluidas} ATIVA(S) • ${totalExcluidas} EXCLUÍDA(S)`,
          colSpan: 9,
          styles: { halign: 'right', fontStyle: 'bold', fontSize: 8.5, fillColor: [15, 23, 42], textColor: [255, 255, 255] },
        },
        {
          content: formatCurrencyBRL(valorTotal),
          styles: { halign: 'right', fontStyle: 'bold', fontSize: 9, fillColor: [15, 23, 42], textColor: [74, 222, 128] },
        },
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 7.1,
      cellPadding: 1.7,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { halign: 'center', cellWidth: 25, fontStyle: 'bold', textColor: [180, 83, 9] },
      2: { halign: 'center', cellWidth: 19, fontStyle: 'bold', textColor: [2, 132, 199] },
      3: { halign: 'center', cellWidth: 18, fontStyle: 'bold', textColor: [15, 23, 42] },
      4: { halign: 'left', cellWidth: 44, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 65, font: 'helvetica', fontStyle: 'bold', fontSize: 6.9, textColor: [15, 23, 42] },
      6: { halign: 'left', cellWidth: 27 },
      7: { halign: 'left', cellWidth: 28, fontStyle: 'bold', textColor: [2, 132, 199] },
      8: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
      9: { halign: 'right', cellWidth: 24, fontStyle: 'bold', textColor: [5, 150, 105] },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && linhasExcluidasIdx.has(data.row.index)) {
        data.cell.styles.fillColor = [254, 242, 242];
        if (data.column.index === 2 || data.column.index === 6 || data.column.index === 8 || data.column.index === 9) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawPage: (data) => {
      // Rodapé Obrigatório em todas as páginas: Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.
      const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
      const totalPages = doc.internal.getNumberOfPages();

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);

      // Copyright à esquerda/centro
      doc.text(
        'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
        margin,
        pageHeight - 6
      );

      // Numeração de página à direita
      doc.text(
        `Página ${pageNum} de ${totalPages}`,
        pageWidth - margin,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  return doc;
}

/**
 * Retorna o Blob do PDF para visualização ou impressão no navegador
 */
export function gerarRelatorioControleNotasBlob(dados) {
  const doc = construirDocumentoRelatorioControleNotas(dados);
  return doc.output('blob');
}

/**
 * Realiza o download direto do arquivo PDF
 */
export function baixarRelatorioControleNotasPDF(dados, nomeArquivo = 'Relatorio_Controle_Notas.pdf') {
  const doc = construirDocumentoRelatorioControleNotas(dados);
  doc.save(nomeArquivo);
}
