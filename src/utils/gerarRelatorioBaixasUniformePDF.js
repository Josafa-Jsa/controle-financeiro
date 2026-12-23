// src/utils/gerarRelatorioBaixasUniformePDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { gerarProximoNumeroUniforme } from '../services/uniformesService.js';

export async function gerarRelatorioBaixasUniformePDF(dadosBaixa = {}, qrDataUrlParam = null) {
  const modoEmBranco = Boolean(dadosBaixa.modoEmBranco);
  let qrCodeDataUrl = qrDataUrlParam;
  const numBaixa = dadosBaixa.numero || dadosBaixa.id;
  const docId = (numBaixa && String(numBaixa).toUpperCase().startsWith('UNIFI-'))
    ? numBaixa
    : gerarProximoNumeroUniforme();
  const protocoloDoc =
    dadosBaixa.protocoloFicha ||
    dadosBaixa.protocolo ||
    `FU-${new Date().getFullYear()}-00001`;

  if (!qrCodeDataUrl) {
    try {
      const totalPecas = (dadosBaixa.itens || []).reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
      const res = await gerarQRCodeParaDocumento({
        modulo: 'uniformes',
        tipo: 'baixa',
        id: docId,
        numero: docId,
        titulo: `Laudo de Baixa e Descarte: ${docId}`,
        subtitulo: `${dadosBaixa.filial || 'Todas as Unidades'} • Motivo: ${dadosBaixa.motivo || 'Avaria'}`,
        extra: {
          protocolo: protocoloDoc,
          registro: docId,
          modoEmBranco,
          filial: dadosBaixa.filial,
          motivo: dadosBaixa.motivo,
          responsavel: dadosBaixa.responsavel,
          totalPecas,
          dataBaixa: new Date().toISOString(),
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para laudo de baixa de uniformes:', e);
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
  doc.text('BIG MASTER SUPERMERCADOS • GESTÃO DE PATRIMÔNIO & CONTROLE', margin + 6, currentY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('LAUDO E RELATÓRIO OFICIAL DE BAIXA & DESCARTE DE UNIFORMES', margin + 6, currentY + 13.5);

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
  doc.text('RELATÓRIO DE BAIXA DE UNIFORMES POR AVARIA / DESCARTE', pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // 3. Tabela de Dados da Baixa
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '1. DADOS DA BAIXA & MOTIVO DO DESCARTE',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Motivo da Baixa:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        modoEmBranco
          ? {
              content: '(  ) Rasgado   (  ) Manchado   (  ) Impróprio   (  ) Desgaste   (  ) Defeito   (  ) Outro: _______________',
              colSpan: 3,
              styles: { textColor: [15, 23, 42], fontSize: 8.2 },
            }
          : { content: String(dadosBaixa.motivo || 'Rasgado / Manchado / Impróprio').toUpperCase(), styles: { textColor: [220, 38, 38], fontStyle: 'bold', fontSize: 9.5 } },
        ...(!modoEmBranco
          ? [
              { content: 'Departamento / Setor:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
              { content: String(dadosBaixa.departamento || '-'), styles: { textColor: [2, 132, 199], fontStyle: 'bold', fontSize: 9 } },
            ]
          : []),
      ],
      ...(modoEmBranco
        ? [
            [
              { content: 'Departamento / Setor:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
              { content: '', styles: { textColor: [15, 23, 42] } },
              { content: 'Protocolo Oficial:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
              { content: protocoloDoc, styles: { textColor: [2, 132, 199], fontStyle: 'bold' } },
            ],
          ]
        : []),
      [
        { content: 'Tamanho da Peça:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosBaixa.tamanho || '-'), styles: { fontStyle: 'bold', fontSize: 9 } },
        { content: 'Quantidade Baixada:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '_______ peça(s)' : `${dadosBaixa.quantidade || 1} peça(s)`, styles: { textColor: [220, 38, 38], fontStyle: 'bold', fontSize: 9.5 } },
      ],
      [
        { content: 'Estado no Momento da Baixa:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '(   ) Novo     (   ) Usado' : (dadosBaixa.estado === 'Novo' ? 'Novo (Defeito de Fábrica)' : 'Usado / Desgastado') },
        { content: 'Unidade / Filial:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosBaixa.filial || 'Filial 1') },
      ],
      [
        { content: 'Responsável pela Baixa:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        { content: modoEmBranco ? '' : String(dadosBaixa.responsavel || 'Operador / Encarregado'), colSpan: 3 },
      ],
      [
        { content: 'Descrição do Dano / Observações:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
        {
          content: modoEmBranco ? '\n\n' : String(dadosBaixa.observacoes || 'Peça inutilizada, sem condições de uso no ambiente de loja.'),
          colSpan: 3,
          styles: modoEmBranco ? { minCellHeight: 24 } : {},
        },
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5, minCellHeight: modoEmBranco ? 9 : 7.5 },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // 4. Parecer e Procedimento de Descarte
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, contentWidth, 30, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 38, 38);
  doc.text('PARECER TÉCNICO & DESTINAÇÃO FINAL:', margin + 4, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  const parecerTextos = [
    '1. Atesto que a(s) peça(s) acima discriminada(s) foi/foram inspecionada(s) e considerada(s) INAPTA(S) para uso profissional.',
    '2. O saldo em estoque do respectivo departamento foi abatido e atualizado no sistema de controle.',
    '3. A destinação final do material segue as normas de descarte têxtil / incineração / reciclagem da empresa.',
  ];

  let lineY = currentY + 10;
  parecerTextos.forEach((txt) => {
    doc.text(txt, margin + 4, lineY);
    lineY += 5;
  });

  currentY += 36;

  // 5. Assinaturas
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, currentY, contentWidth, 38, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('VALIDAÇÃO E AUTORIZAÇÃO DE DESCARTE', margin + 4, currentY + 5.5);

  const colW = (contentWidth - 10) / 2;

  // Responsável pela Baixa
  doc.setDrawColor(100, 116, 139);
  doc.line(margin + 6, currentY + 24, margin + colW, currentY + 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    modoEmBranco ? 'RESPONSÁVEL PELA BAIXA' : String(dadosBaixa.responsavel || 'OPERADOR / ESTOQUISTA').toUpperCase(),
    margin + colW / 2 + 3,
    currentY + 27.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Responsável pelo Laudo • Data: ___/___/______', margin + colW / 2 + 3, currentY + 31.5, { align: 'center' });

  // Gerência / Diretoria
  doc.line(margin + colW + 10, currentY + 24, margin + contentWidth - 6, currentY + 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text('GERÊNCIA / DIRETORIA', margin + colW + 10 + (colW - 16) / 2, currentY + 27.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Autorização de Baixa • Data: ___/___/______', margin + colW + 10 + (colW - 16) / 2, currentY + 31.5, { align: 'center' });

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
    'BIG MASTER SUPERMERCADOS • Departamento de Prevenção de Perdas e Patrimônio • Documento Oficial',
    pageWidth - margin,
    pageHeight - 6,
    { align: 'right' }
  );

  return doc;
}

export async function gerarRelatorioBaixasUniformeBlob(dadosBaixa, qrDataUrl = null) {
  const doc = await gerarRelatorioBaixasUniformePDF(dadosBaixa, qrDataUrl);
  return doc.output('blob');
}
