// src/utils/gerarFichaEntradaUniformePDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { gerarProximoNumeroUniforme } from '../services/uniformesService.js';

export async function gerarFichaEntradaUniformePDF(dadosEntrada = {}, qrDataUrlParam = null) {
  const modoEmBranco = Boolean(dadosEntrada.modoEmBranco);
  let qrCodeDataUrl = qrDataUrlParam;

  const numReg = dadosEntrada.numero || dadosEntrada.id;
  const docId =
    numReg && String(numReg).toUpperCase().startsWith('UNIFI-')
      ? numReg
      : gerarProximoNumeroUniforme();

  const protocoloDoc =
    dadosEntrada.protocoloFicha ||
    dadosEntrada.protocolo ||
    `FU-${new Date().getFullYear()}-00001`;

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento(
        {
          modulo: 'uniformes',
          tipo: 'entrada',
          id: docId,
          numero: docId,
          titulo: `Ficha de Cadastro/Entrada de Uniformes: ${protocoloDoc}`,
          subtitulo: modoEmBranco
            ? 'Ficha em branco para preenchimento manual'
            : `${dadosEntrada.filial || 'Filial 1'} • ${dadosEntrada.departamento || ''}`,
          extra: {
            protocolo: protocoloDoc,
            registro: docId,
            modoEmBranco,
            dataEmissao: new Date().toISOString(),
          },
        },
        { width: 512, margin: 2 }
      );
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para ficha de entrada de uniforme:', e);
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm
  let currentY = 12;

  // 1. Cabeçalho Oficial Big Master com QR Code e Protocolo Sequencial
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, currentY, contentWidth, 26, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('BIG MASTER SUPERMERCADOS • GESTÃO DE ESTOQUE', margin + 6, currentY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('FICHA OFICIAL DE CADASTRO E ENTRADA DE UNIFORMES NO ESTOQUE', margin + 6, currentY + 13.5);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(
    `PROTOCOLO FICHA: ${protocoloDoc}  |  REGISTRO: ${docId}  |  EMISSÃO: ${dataAtual}`,
    margin + 6,
    currentY + 21
  );

  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 24, currentY + 2, 22, 22, 1.5, 1.5, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 23, currentY + 3, 20, 20);
    } catch (_) {}
  }

  currentY += 31;

  // 2. Título
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('FICHA DE CADASTRO / ENTRADA DE UNIFORMES', pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // 3. Dados Gerais da Entrada
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '1. IDENTIFICAÇÃO DA ENTRADA E ORIGEM DO LOTE',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Unidade / Filial:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEntrada.filial || ''), styles: { textColor: [15, 23, 42], fontStyle: 'bold' } },
        { content: 'Protocolo Oficial:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: protocoloDoc, styles: { textColor: [2, 132, 199], fontStyle: 'bold' } },
      ],
      [
        { content: 'Fabricante / Fornecedor:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEntrada.fabricante || ''), styles: { textColor: [15, 23, 42] } },
        { content: 'Data de Recebimento:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '____/____/________' : new Date().toLocaleDateString('pt-BR'), styles: { textColor: [71, 85, 105] } },
      ],
      [
        { content: 'Nota Fiscal / Pedido:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEntrada.notaFiscal || ''), styles: { textColor: [15, 23, 42] } },
        { content: 'Estado Geral:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        {
          content: modoEmBranco
            ? '(   ) Novo      (   ) Usado'
            : String(dadosEntrada.estado || 'Novo').toUpperCase(),
          styles: { textColor: [15, 23, 42], fontStyle: 'bold' },
        },
      ],
      [
        { content: 'Responsável Conferência:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEntrada.responsavel || ''), colSpan: 3, styles: { textColor: [15, 23, 42] } },
      ],
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      valign: 'middle',
      minCellHeight: 9,
    },
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 51 },
      2: { cellWidth: 38 },
      3: { cellWidth: 55 },
    },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 4. Tabela de Itens de Entrada (10 linhas em branco para preenchimento à caneta)
  const itensFornecidos = Array.isArray(dadosEntrada.itens) ? dadosEntrada.itens : [];
  const bodyItens = modoEmBranco
    ? Array.from({ length: 10 }, (_, idx) => [String(idx + 1), '', '', '', '', ''])
    : itensFornecidos.length > 0
      ? itensFornecidos.map((item, idx) => [
          String(idx + 1),
          item.departamento || '',
          item.tamanho || '',
          item.estado || 'Novo',
          item.fabricante || dadosEntrada.fabricante || '',
          `${item.quantidade || 0} un`,
        ])
      : [
          [
            '1',
            dadosEntrada.departamento || '',
            dadosEntrada.tamanho || '',
            dadosEntrada.estado || 'Novo',
            dadosEntrada.fabricante || '',
            dadosEntrada.quantidade ? `${dadosEntrada.quantidade} un` : '',
          ],
        ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '2. RELAÇÃO DE UNIFORMES RECEBIDOS / CADASTRADOS NO ESTOQUE',
          colSpan: 6,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
      ['#', 'Departamento / Setor', 'Tamanho', 'Estado (Novo/Usado)', 'Fabricante', 'Quantidade'],
    ],
    body: [
      ...bodyItens,
      [
        { content: 'TOTAL GERAL DE PEÇAS RECEBIDAS:', colSpan: 5, styles: { fontStyle: 'bold', halign: 'right', fillColor: [248, 250, 252], textColor: [30, 41, 59] } },
        {
          content: modoEmBranco
            ? ''
            : `${(itensFornecidos.length > 0
                ? itensFornecidos.reduce((a, b) => a + (Number(b.quantidade) || 0), 0)
                : Number(dadosEntrada.quantidade) || 0)} un`,
          styles: { fontStyle: 'bold', halign: 'center', textColor: [2, 132, 199] },
        },
      ],
    ],
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.2 },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.2,
      valign: 'middle',
      minCellHeight: modoEmBranco ? 9 : 8,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 58 },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 34, halign: 'center' },
      4: { cellWidth: 36 },
      5: { cellWidth: 24, halign: 'center' },
    },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 5. Observações / Anotações Manuais
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(margin, currentY, contentWidth, 24, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('3. OBSERVAÇÕES / CONFERÊNCIA DO LOTE:', margin + 4, currentY + 5);

  if (modoEmBranco || !dadosEntrada.observacoes) {
    doc.setDrawColor(203, 213, 225);
    doc.line(margin + 4, currentY + 12, margin + contentWidth - 4, currentY + 12);
    doc.line(margin + 4, currentY + 19, margin + contentWidth - 4, currentY + 19);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    const splitObs = doc.splitTextToSize(String(dadosEntrada.observacoes), contentWidth - 8);
    doc.text(splitObs, margin + 4, currentY + 10);
  }

  currentY += 29;

  if (currentY + 38 > 282) {
    doc.addPage();
    currentY = 18;
  }

  // 6. Assinaturas Lado a Lado
  const colGap = 6;
  const colWidth = (contentWidth - colGap) / 2;
  const leftX = margin;
  const rightX = margin + colWidth + colGap;
  const boxHeight = 34;

  // Conferente / Estoquista
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(leftX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('CONFERENTE / ESTOQUISTA', leftX + colWidth / 2, currentY + 5.5, { align: 'center' });

  doc.setDrawColor(71, 85, 105);
  doc.line(leftX + 8, currentY + 21, leftX + colWidth - 8, currentY + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('Assinatura • Data: ____/____/________', leftX + colWidth / 2, currentY + 28, { align: 'center' });

  // Gerência / RH
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(rightX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('GERÊNCIA / RECURSOS HUMANOS', rightX + colWidth / 2, currentY + 5.5, { align: 'center' });

  doc.setDrawColor(71, 85, 105);
  doc.line(rightX + 8, currentY + 21, rightX + colWidth - 8, currentY + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('Visto / Carimbo • Data: ____/____/________', rightX + colWidth / 2, currentY + 28, { align: 'center' });

  // Rodapé Institucional
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.', margin, pageHeight - 6);
  doc.text(
    'BIG MASTER SUPERMERCADOS • Controle de Estoque de Uniformes • Documento Oficial',
    pageWidth - margin,
    pageHeight - 6,
    { align: 'right' }
  );

  return doc;
}

export async function gerarFichaEntradaUniformeBlob(dadosEntrada = {}, qrDataUrl = null) {
  const doc = await gerarFichaEntradaUniformePDF(dadosEntrada, qrDataUrl);
  return doc.output('blob');
}
