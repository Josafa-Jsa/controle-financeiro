// src/utils/gerarGuiaTransferenciaUniformePDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { gerarProximoNumeroUniforme } from '../services/uniformesService.js';

export async function gerarGuiaTransferenciaUniformePDF(dadosEnvio = {}, qrDataUrlParam = null) {
  const modoEmBranco = Boolean(dadosEnvio.modoEmBranco);
  let qrCodeDataUrl = qrDataUrlParam;
  const numEnvio = dadosEnvio.numeroEnvio || dadosEnvio.numero || dadosEnvio.id;
  const docId = (numEnvio && String(numEnvio).toUpperCase().startsWith('UNIFI-'))
    ? numEnvio
    : (numEnvio && String(numEnvio).toUpperCase().startsWith('ENV-'))
    ? numEnvio
    : gerarProximoNumeroUniforme();
  const protocoloDoc =
    dadosEnvio.protocoloFicha ||
    dadosEnvio.protocolo ||
    `FU-${new Date().getFullYear()}-00001`;

  if (!qrCodeDataUrl) {
    try {
      const totalPecas = (dadosEnvio.itens || []).reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
      const res = await gerarQRCodeParaDocumento({
        modulo: 'uniformes',
        tipo: 'transferencia',
        id: docId,
        numero: docId,
        titulo: `Guia de Remessa de Uniformes: ${docId}`,
        subtitulo: `${dadosEnvio.filial || 'Filial 1'} • Total: ${totalPecas} peças`,
        extra: {
          protocolo: protocoloDoc,
          registro: docId,
          modoEmBranco,
          filial: dadosEnvio.filial,
          enviadoPor: dadosEnvio.enviadoPor,
          quemIraReceber: dadosEnvio.quemIraReceber,
          motorista: dadosEnvio.motorista,
          totalPecas,
          dataEnvio: new Date().toISOString(),
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para transferência de uniformes:', e);
    }
  }
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let currentY = 12;

  // 1. Cabeçalho Oficial Big Master com QR Code Otimizado e Alta Legibilidade
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 28, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('BIG MASTER SUPERMERCADOS • LOGÍSTICA & ESTOQUE', margin + 6, currentY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('GUIA DE TRANSFERÊNCIA E REMESSA DE UNIFORMES EM MASSA', margin + 6, currentY + 13.5);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(`PROTOCOLO FICHA: ${protocoloDoc}  |  REGISTRO: ${docId}  |  EMISSÃO: ${dataAtual}`, margin + 6, currentY + 22.5);

  // QR Code de Autenticação Digital com moldura branca expandida (24x24mm)
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 26, currentY + 2, 24, 24, 1.5, 1.5, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 25, currentY + 3, 22, 22);
    } catch (_) {}
  }

  currentY += 33;

  // 2. Título
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    modoEmBranco
      ? 'FICHA / ROMANEIO DE ENVIO E TRANSFERÊNCIA DE UNIFORMES'
      : `ROMANEIO DE ENVIO • DESTINO: ${String(dadosEnvio.filial || 'FILIAL').toUpperCase()}`,
    pageWidth / 2,
    currentY,
    { align: 'center' }
  );
  currentY += 6;

  // 3. Metadados do Envio
  const totalPecas = (dadosEnvio.itens || []).reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: 'DADOS DO ENVIO & TRANSFERÊNCIA ENTRE UNIDADES',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Filial de Origem:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEnvio.filialOrigem || 'Filial 1').toUpperCase(), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 } },
        { content: 'Filial de Destino:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEnvio.filial || '-').toUpperCase(), styles: { textColor: [2, 132, 199], fontStyle: 'bold', fontSize: 9.5 } },
      ],
      [
        { content: 'Enviado por (Remetente):', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEnvio.enviadoPor || dadosEnvio.responsavel || '-').toUpperCase(), styles: { textColor: [15, 23, 42], fontStyle: 'bold' } },
        { content: 'Quem irá receber (Destinatário):', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        {
          content: modoEmBranco
            ? ''
            : `${String(dadosEnvio.quemIraReceber || '-').toUpperCase()}${dadosEnvio.funcaoRecebedor ? ` • Cargo/Função: ${dadosEnvio.funcaoRecebedor}` : ''}`,
          styles: { textColor: [15, 23, 42], fontStyle: 'bold' },
        },
      ],
      [
        { content: 'Transporte / Motorista:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEnvio.motorista || 'Próprio / Logística') },
        { content: 'Total de Peças:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '_______ uniforme(s)' : `${totalPecas} uniforme(s)`, styles: { textColor: [16, 185, 129], fontStyle: 'bold', fontSize: 9.5 } },
      ],
      [
        { content: 'Observações do Lote:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosEnvio.observacoes || 'Envio de reposição periódica de estoque de uniformes.'), colSpan: 3 },
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5, minCellHeight: modoEmBranco ? 9 : 7.5 },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 4. Relação Detalhada dos Uniformes (em branco: 10 linhas numeradas limpas para preenchimento à caneta)
  const bodyItens = modoEmBranco
    ? Array.from({ length: 10 }, (_, idx) => [String(idx + 1), '', '', '', '', ''])
    : (dadosEnvio.itens || []).map((item, idx) => [
        idx + 1,
        item.departamento || '-',
        item.tamanho || '-',
        item.estado === 'Novo' ? 'NOVO' : 'USADO',
        item.fabricante || 'Jucicler / Stamp',
        `${item.quantidade} un`,
      ]);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: modoEmBranco ? 'grid' : 'striped',
    head: [
      ['#', 'Departamento', 'Tamanho', 'Estado', 'Fabricante', 'Quantidade'],
    ],
    body: bodyItens.length > 0 ? bodyItens : [['-', 'Nenhum item adicionado', '-', '-', '-', '0 un']],
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5, minCellHeight: modoEmBranco ? 9 : 7.5 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 55, fontStyle: modoEmBranco ? 'normal' : 'bold' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 26, halign: 'center' },
      4: { cellWidth: 40 },
      5: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
    },
  });

  currentY = doc.lastAutoTable.finalY + 14;

  // 5. Bloco de Assinaturas de Conferência
  if (currentY > 240) {
    doc.addPage();
    currentY = 20;
  }

  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, currentY, contentWidth, 38, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('TERMO DE CONFERÊNCIA E RECEBIMENTO NA FILIAL DE DESTINO', margin + 4, currentY + 5.5);

  const colW = (contentWidth - 10) / 2;

  // Assinatura Expedição (Origem)
  const nomeExpedidor = modoEmBranco
    ? 'EXPEDIÇÃO / REMETENTE'
    : String(dadosEnvio.enviadoPor || dadosEnvio.responsavel || 'EXPEDIÇÃO (ORIGEM)').toUpperCase();
  doc.setDrawColor(100, 116, 139);
  doc.line(margin + 6, currentY + 24, margin + colW, currentY + 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(nomeExpedidor, margin + colW / 2 + 3, currentY + 27.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Expedição / Remetente • Data: ___/___/______`, margin + colW / 2 + 3, currentY + 31.5, { align: 'center' });

  // Assinatura Recebimento (Destino)
  const nomeRecebedor = modoEmBranco
    ? 'RESPONSÁVEL RECEBIMENTO (DESTINO)'
    : String(dadosEnvio.quemIraReceber || `RESPONSÁVEL RECEBIMENTO (${dadosEnvio.filial || 'DESTINO'})`).toUpperCase();
  doc.line(margin + colW + 10, currentY + 24, margin + contentWidth - 6, currentY + 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(nomeRecebedor, margin + colW + 10 + (colW - 16) / 2, currentY + 27.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Recebimento ${modoEmBranco ? '' : (dadosEnvio.filial || '')} • Data: ___/___/______`,
    margin + colW + 10 + (colW - 16) / 2,
    currentY + 31.5,
    { align: 'center' }
  );

  // Rodapé
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
    margin,
    pageHeight - 6
  );
  doc.text(
    'BIG MASTER SUPERMERCADOS • Logística de Patrimônio • Guia Oficial de Remessa',
    pageWidth - margin,
    pageHeight - 6,
    { align: 'right' }
  );

  return doc;
}

export async function gerarGuiaTransferenciaUniformeBlob(dadosEnvio = {}, qrDataUrl = null) {
  const doc = await gerarGuiaTransferenciaUniformePDF(dadosEnvio, qrDataUrl);
  return doc.output('blob');
}
