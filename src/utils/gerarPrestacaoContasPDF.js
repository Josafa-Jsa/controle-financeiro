// src/utils/gerarPrestacaoContasPDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatFrontendCurrency } from './numberUtils';

/**
 * Constrói o PDF de Prestação de Conta no formato ultra simples e justo,
 * exatamente conforme a tabela de conferência (DATA | VALOR | TOTAL).
 */
export function gerarPrestacaoContasPDF({
  titulo = 'PRESTAÇÃO DE CONTA',
  itens = [], // [{ data, valor, descricao }]
  filial = '',
}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const tableWidth = 140; // largura justa centralizada
  const startX = (pageWidth - tableWidth) / 2;
  let currentY = 22;

  // Cabeçalho / Título Centralizado
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text(titulo, pageWidth / 2, currentY, { align: 'center' });
  currentY += 8;

  // Cálculo do total
  const valorTotal = itens.reduce((acc, it) => acc + (Number(it.valor) || 0), 0);

  // Formatação das linhas: DATA | VALOR
  const bodyRows = itens.map((item) => {
    let dataFormatada = item.data || '-';
    if (dataFormatada.includes('-')) {
      const p = dataFormatada.split('-');
      if (p.length === 3) dataFormatada = `${p[2]}/${p[1]}/${p[0]}`;
    }

    return [
      dataFormatada,
      formatFrontendCurrency(item.valor || 0),
    ];
  });

  autoTable(doc, {
    startY: currentY,
    margin: { left: startX, right: startX },
    tableWidth: tableWidth,
    theme: 'grid',
    styles: {
      lineColor: [0, 0, 0],
      lineWidth: 0.35,
      textColor: [0, 0, 0],
      fontSize: 10,
      cellPadding: 3,
    },
    head: [
      [
        { content: 'DATA', styles: { halign: 'center', fontStyle: 'bold', fillColor: [255, 255, 255], cellWidth: tableWidth / 2 } },
        { content: 'VALOR', styles: { halign: 'center', fontStyle: 'bold', fillColor: [255, 255, 255], cellWidth: tableWidth / 2 } },
      ],
    ],
    body: bodyRows.length ? bodyRows : [
      [{ content: 'Sem lançamentos', colSpan: 2, styles: { halign: 'center', textColor: [100, 100, 100] } }]
    ],
    foot: [
      [
        {
          content: 'TOTAL',
          styles: {
            halign: 'center',
            fontStyle: 'bold',
            fontSize: 11,
            fillColor: [254, 240, 138], // Amarelo suave idêntico ao Excel
            textColor: [0, 0, 0],
          },
        },
        {
          content: formatFrontendCurrency(valorTotal),
          styles: {
            halign: 'center',
            fontStyle: 'bold',
            fontSize: 11,
            fillColor: [254, 240, 138], // Amarelo suave idêntico ao Excel
            textColor: [0, 0, 0],
          },
        },
      ],
    ],
    columnStyles: {
      0: { halign: 'center', cellWidth: tableWidth / 2 },
      1: { halign: 'center', cellWidth: tableWidth / 2, fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255],
    },
  });

  return doc;
}

export function gerarPrestacaoContasBlob(dados) {
  const doc = gerarPrestacaoContasPDF(dados);
  return doc.output('blob');
}
