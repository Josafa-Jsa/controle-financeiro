import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { gerarProximoNumeroUniforme } from '../services/uniformesService.js';

// Helper para formatação de números em padrão pt-BR
function formatarQtd(val) {
  const n = Number(val) || 0;
  return `${n.toLocaleString('pt-BR')} un`;
}

/**
 * Gera o documento jsPDF com o relatório completo de uniformes por departamento,
 * com tipografia adaptável, legível e livre de artefatos de encoding/emojis.
 */
export async function construirDocumentoRelatorioUniformes(dadosRelatorio, qrDataUrlParam = null) {
  let qrCodeDataUrl = qrDataUrlParam;
  const docId = (dadosRelatorio?.numero && String(dadosRelatorio.numero).toUpperCase().startsWith('UNIFI-'))
    ? dadosRelatorio.numero
    : (dadosRelatorio?.id && String(dadosRelatorio.id).toUpperCase().startsWith('UNIFI-'))
    ? dadosRelatorio.id
    : gerarProximoNumeroUniforme();

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'uniformes',
        tipo: 'relatorio_geral',
        id: docId,
        numero: docId,
        titulo: `Relatório Consolidado de Uniformes: ${docId}`,
        subtitulo: `${dadosRelatorio?.filialFiltro || 'Todas as Unidades'} • Departamento: ${dadosRelatorio?.departamentoFiltro || 'Todos'}`,
        extra: {
          filial: dadosRelatorio?.filialFiltro || 'Todas',
          departamento: dadosRelatorio?.departamentoFiltro || 'Todos',
          responsavel: dadosRelatorio?.responsavel || 'Operador',
          totalEstoqueGeral: dadosRelatorio?.totais?.totalEstoqueAtual || 0,
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para relatório geral de uniformes:', e);
    }
  }
  const {
    linhasDepartamentos = [],
    totais = {},
    departamentoFiltro = 'Todos',
    filialFiltro = 'Todas',
    tamanhoFiltro = 'Todos',
    responsavel = 'Operador do Sistema',
  } = dadosRelatorio || {};

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  let currentY = 8;

  const nomeEmpresa = 'BIG MASTER SUPERMERCADOS';

  // 1. Cabeçalho Oficial Big Master com QR Code Otimizado e Alta Legibilidade (Compacto: 21mm)
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 21, 1.5, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${String(nomeEmpresa).toUpperCase()} • GESTÃO DE PATRIMÔNIO`, margin + 5, currentY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);

  let textoUnidade = '';
  if (filialFiltro === '') {
    textoUnidade = '';
  } else if (filialFiltro && filialFiltro !== 'Todas') {
    textoUnidade = `• UNIDADE: ${String(filialFiltro).toUpperCase()}`;
  } else {
    textoUnidade = '• TODAS AS UNIDADES';
  }

  let textoTamanho = '';
  if (tamanhoFiltro === '') {
    textoTamanho = '';
  } else if (tamanhoFiltro && tamanhoFiltro !== 'Todos') {
    textoTamanho = `  |  TAMANHO: ${String(tamanhoFiltro).toUpperCase()}`;
  }

  doc.text(`RELATÓRIO CONSOLIDADO DE UNIFORMES ${textoUnidade}${textoTamanho}`, margin + 5, currentY + 9.8);

  doc.setFontSize(6.8);
  doc.text('Estoque Anterior • Entregas • Descartes • Novos • Usados • Saldo Atual', margin + 5, currentY + 13.8);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(6.5);
  doc.setTextColor(56, 189, 248);
  doc.text(`CÓDIGO DE REGISTRO: ${docId} | EMISSÃO: ${dataAtual}`, margin + 5, currentY + 17.8);

  // QR Code de Autenticação Digital na ponta direita com moldura branca compacta (18x18mm)
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 20, currentY + 1.5, 18, 18, 1, 1, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 19, currentY + 2.5, 16, 16);
    } catch (_) {}
  }

  currentY += 21 + 3.5;

  // 2. Título da Seção Compacto
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('POSIÇÃO DE ESTOQUE & MOVIMENTAÇÃO DE UNIFORMES', pageWidth / 2, currentY, { align: 'center' });
  currentY += 4.2;

  if (departamentoFiltro && departamentoFiltro !== 'Todos') {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Departamento Selecionado: ${departamentoFiltro}`, pageWidth / 2, currentY, { align: 'center' });
    currentY += 3.5;
  }

  // 3. Mini Cards de Totais Compactos e Proporcionais (62mm de largura x 10mm de altura)
  const cardW = (contentWidth - 4) / 3;
  const cardH = 10;

  const kpisLinha1 = [
    { label: 'ESTOQUE ANTERIOR', val: formatarQtd(totais.estoqueAnterior), bg: [241, 245, 249], border: [203, 213, 225], text: [30, 41, 59] },
    { label: 'ENTREGUES (-)', val: formatarQtd(totais.entregues), bg: [236, 253, 245], border: [167, 243, 208], text: [5, 150, 105] },
    { label: 'DESCARTADOS (-)', val: formatarQtd(totais.descartados), bg: [254, 242, 242], border: [254, 202, 202], text: [220, 38, 38] },
  ];

  const kpisLinha2 = [
    { label: 'NOVOS (ATUAL)', val: formatarQtd(totais.novos), bg: [240, 249, 255], border: [186, 230, 253], text: [2, 132, 199] },
    { label: 'USADOS (ATUAL)', val: formatarQtd(totais.usados), bg: [255, 251, 235], border: [253, 230, 138], text: [217, 119, 6] },
    { label: 'SALDO ATUAL EM LOJA', val: formatarQtd(totais.estoqueAtual), bg: [245, 243, 255], border: [221, 214, 254], text: [109, 40, 217] },
  ];

  // Renderiza Linha 1 de KPIs
  kpisLinha1.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + 2);
    doc.setFillColor(...kpi.bg);
    doc.setDrawColor(...kpi.border);
    doc.roundedRect(x, currentY, cardW, cardH, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + cardW / 2, currentY + 3.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...kpi.text);
    doc.text(kpi.val, x + cardW / 2, currentY + 8.2, { align: 'center' });
  });

  currentY += cardH + 1.8;

  // Renderiza Linha 2 de KPIs
  kpisLinha2.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + 2);
    doc.setFillColor(...kpi.bg);
    doc.setDrawColor(...kpi.border);
    doc.roundedRect(x, currentY, cardW, cardH, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + cardW / 2, currentY + 3.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...kpi.text);
    doc.text(kpi.val, x + cardW / 2, currentY + 8.2, { align: 'center' });
  });

  currentY += cardH + 3.5;

  // 4. Tabela de Departamentos com Larguras Equilibradas (Soma: 190mm)
  const colWidths = {
    dep: 46,
    ant: 24,
    ent: 24,
    desc: 24,
    nov: 24,
    usd: 24,
    atu: 24,
  };

  const tableBody = linhasDepartamentos.map((l) => [
    l.departamento,
    formatarQtd(l.estoqueAnterior),
    l.entregues > 0 ? formatarQtd(l.entregues) : '-',
    l.descartados > 0 ? formatarQtd(l.descartados) : '-',
    l.novos > 0 ? formatarQtd(l.novos) : '-',
    l.usados > 0 ? formatarQtd(l.usados) : '-',
    formatarQtd(l.estoqueAtual),
  ]);

  const tableFoot = [
    [
      `TOTAL GERAL (${linhasDepartamentos.length} Setores)`,
      formatarQtd(totais.estoqueAnterior),
      formatarQtd(totais.entregues),
      formatarQtd(totais.descartados),
      formatarQtd(totais.novos),
      formatarQtd(totais.usados),
      formatarQtd(totais.estoqueAtual),
    ],
  ];

  // Ajuste inteligente da tipografia e padding da tabela para caber em 1 página
  const totalLinhas = linhasDepartamentos.length;
  let tableFontSize = 7.5;
  let cellPaddingY = 1.6;
  if (totalLinhas > 24) {
    tableFontSize = 6.8;
    cellPaddingY = 1.1;
  } else if (totalLinhas > 16) {
    tableFontSize = 7.2;
    cellPaddingY = 1.35;
  } else if (totalLinhas <= 10) {
    tableFontSize = 8.0;
    cellPaddingY = 2.0;
  }

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin, top: 10, bottom: 12 },
    theme: 'grid',
    showFoot: 'lastPage',
    head: [
      [
        { content: 'DEPARTAMENTO', styles: { halign: 'left', fillColor: [30, 41, 59] } },
        { content: 'ESTOQUE\nANTERIOR', styles: { halign: 'center', fillColor: [30, 41, 59] } },
        { content: 'ENTREGUES\n(-)', styles: { halign: 'center', fillColor: [5, 150, 105] } },
        { content: 'DESCARTES\n(-)', styles: { halign: 'center', fillColor: [185, 28, 28] } },
        { content: 'NOVOS\n(ATUAL)', styles: { halign: 'center', fillColor: [2, 132, 199] } },
        { content: 'USADOS\n(ATUAL)', styles: { halign: 'center', fillColor: [217, 119, 6] } },
        { content: 'ESTOQUE\nATUAL', styles: { halign: 'center', fillColor: [109, 40, 217] } },
      ],
    ],
    body: tableBody,
    foot: tableFoot,
    styles: {
      font: 'helvetica',
      fontSize: tableFontSize,
      cellPadding: { top: cellPaddingY, bottom: cellPaddingY, left: 2, right: 2 },
      textColor: [30, 41, 59],
      valign: 'middle',
      overflow: 'linebreak',
      lineWidth: 0.15,
      lineColor: [203, 213, 225],
    },
    headStyles: {
      font: 'helvetica',
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.0,
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 1.8, bottom: 1.8, left: 1, right: 1 },
    },
    columnStyles: {
      0: { cellWidth: colWidths.dep, halign: 'left', fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { cellWidth: colWidths.ant, halign: 'center', fontStyle: 'bold', textColor: [71, 85, 105] },
      2: { cellWidth: colWidths.ent, halign: 'center', textColor: [5, 150, 105], fontStyle: 'bold' },
      3: { cellWidth: colWidths.desc, halign: 'center', textColor: [220, 38, 38], fontStyle: 'bold' },
      4: { cellWidth: colWidths.nov, halign: 'center', textColor: [2, 132, 199], fontStyle: 'bold' },
      5: { cellWidth: colWidths.usd, halign: 'center', textColor: [217, 119, 6], fontStyle: 'bold' },
      6: { cellWidth: colWidths.atu, halign: 'center', textColor: [109, 40, 217], fontStyle: 'bold' },
    },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: tableFontSize + 0.3,
      halign: 'center',
      cellPadding: { top: 2.0, bottom: 2.0, left: 1.5, right: 1.5 },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  currentY = doc.lastAutoTable.finalY + 3.5;

  // 5. Bloco de Assinaturas e Observações (garantindo que caiba perfeitamente na mesma página)
  const alturaBlocoFinal = 20; // 20mm requeridos
  const espacoDisponivel = (pageHeight - margin) - currentY;

  // Só adiciona nova página se realmente ultrapassar a página atual
  if (alturaBlocoFinal > espacoDisponivel) {
    doc.addPage();
    currentY = margin + 6;
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    '* Observação: O Estoque Anterior é composto pelo Saldo Atual somado ao total de uniformes Entregues e Descartados.',
    margin,
    currentY
  );
  currentY += 4.5;

  // Linhas de Assinatura com Largura e Posicionamento Proporcional
  const signWidth = (contentWidth - 20) / 2;
  const signY = currentY + 6.5;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);

  // Assinatura 1: Conferência
  doc.line(margin, signY, margin + signWidth, signY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text('RESPONSÁVEL PELA EMISSÃO / CONFERÊNCIA', margin + signWidth / 2, signY + 3.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Almoxarifado & Estoque • ${responsavel}`, margin + signWidth / 2, signY + 7, { align: 'center' });

  // Assinatura 2: Gerência
  doc.line(margin + signWidth + 20, signY, margin + signWidth * 2 + 20, signY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text('GERÊNCIA GERAL / DIRETORIA OPERACIONAL', margin + signWidth + 20 + signWidth / 2, signY + 3.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Big Master Supermercados', margin + signWidth + 20 + signWidth / 2, signY + 7, { align: 'center' });

  // 6. Rodapé em Todas as Páginas (Numeração Adaptável 'Página X de Y' + Copyright)
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
      margin,
      pageHeight - 5
    );
    doc.text(
      `Big Master Supermercados • Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 5,
      { align: 'right' }
    );
  }

  return doc;
}

/**
 * Faz o download direto do PDF do Relatório de Uniformes
 */
export async function gerarRelatorioUniformesPDF(dadosRelatorio, qrDataUrl = null) {
  const doc = await construirDocumentoRelatorioUniformes(dadosRelatorio, qrDataUrl);
  const dataIso = new Date().toISOString().slice(0, 10);
  doc.save(`Relatorio_Uniformes_Departamentos_${dataIso}.pdf`);
}

/**
 * Retorna o Blob do PDF para visualização em modal/iframe
 */
export async function gerarRelatorioUniformesBlob(dadosRelatorio, qrDataUrl = null) {
  const doc = await construirDocumentoRelatorioUniformes(dadosRelatorio, qrDataUrl);
  return doc.output('blob');
}
