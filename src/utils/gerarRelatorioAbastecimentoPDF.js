// src/utils/gerarRelatorioAbastecimentoPDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeDataURL } from './qrCodeService';

function formatarMoeda(val) {
  const n = Number(val) || 0;
  return `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatarDataHora(data, hora) {
  if (!data) return '-';
  const partes = String(data).split('-');
  const dataFormatada = partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : data;
  return hora ? `${dataFormatada} ${hora}` : dataFormatada;
}

/**
 * Constrói o documento jsPDF com o relatório completo de abastecimento,
 * saídas, entradas, estoque atual, maquinários/frotas atendidas e QR Code de autenticação digital.
 */
export async function construirDocumentoRelatorioAbastecimento({
  id = null,
  tanques = [],
  acoes = [],
  metricas = {},
  responsavel = 'Operador do Sistema',
  filial = 'Filial 1',
  periodoTexto = 'Geral',
  filtrosAplicados = '',
  qrCodeParam = null,
}) {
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

  const dataAtual = new Date().toLocaleString('pt-BR');
  const docId = id || `REL-ABAST-${Date.now().toString().slice(-8)}`;

  // Gera o QR Code em alta resolução com os dados presentes no relatório
  let qrCodeDataUrl = qrCodeParam;
  if (!qrCodeDataUrl) {
    try {
      const qrPayload = {
        documento: 'RELATÓRIO DE ABASTECIMENTO & COMBUSTÍVEIS',
        protocolo: docId,
        filial: filial || 'Filial 1',
        periodo: periodoTexto || 'Geral',
        estoqueAtual: `${Number(metricas.estoqueTotal || 0).toLocaleString('pt-BR')} L`,
        totalSaidas: `-${Number(metricas.totalSaidas || 0).toLocaleString('pt-BR')} L`,
        maquinariosAtendidos: `${metricas.veiculosUnicos || 0} veículos (${metricas.totalAbastecimentos || 0} abastecimentos)`,
        totalEntradas: `+${Number(metricas.totalEntradas || 0).toLocaleString('pt-BR')} L`,
        totalAcoes: acoes.length,
        responsavel: responsavel || 'Operador',
        emissao: dataAtual,
        sistema: 'JSA Gestão Financeira & Frotas',
      };
      qrCodeDataUrl = await gerarQRCodeDataURL(qrPayload, { width: 512, margin: 1 });
    } catch (e) {
      console.warn('Erro ao gerar QR Code para relatório de abastecimento:', e);
    }
  }

  // 1. Cabeçalho Oficial com QR Code Integrado
  const headerHeight = 25;
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, headerHeight, 2, 2, 'F');

  // Textos à esquerda
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    `BIG MASTER SUPERMERCADOS • ${String(filial || 'FILIAL').toUpperCase()} • CONTROLE DE ABASTECIMENTO & COMBUSTÍVEIS`,
    margin + 6,
    currentY + 6.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Relatório Geral Consolidado • Período: ${periodoTexto}${filtrosAplicados ? ` • ${filtrosAplicados}` : ''}`,
    margin + 6,
    currentY + 11.5
  );

  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text(`Emissão: ${dataAtual} • Emitido por: ${responsavel} (${filial || 'Filial'})`, margin + 6, currentY + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(
    `PROTOCOLO DE AUTENTICAÇÃO: ${docId} • QR CODE DE VALIDAÇÃO DIGITAL INTEGRADO`,
    margin + 6,
    currentY + 20.8
  );

  // QR Code à direita com moldura branca
  if (qrCodeDataUrl) {
    try {
      const qrBoxSize = 21;
      const qrImgSize = 19;
      const qrX = pageWidth - margin - qrBoxSize - 2;
      const qrY = currentY + 2;

      doc.setFillColor(255, 255, 255);
      doc.roundedRect(qrX, qrY, qrBoxSize, qrBoxSize, 1.5, 1.5, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', qrX + 1, qrY + 1, qrImgSize, qrImgSize);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(148, 163, 184);
      doc.text('VALIDAÇÃO DIGITAL', qrX + qrBoxSize / 2, qrY + qrBoxSize + 2, { align: 'center' });
    } catch (errQr) {
      console.warn('Erro ao estampar QR Code no PDF:', errQr);
    }
  }

  currentY += headerHeight + 5;

  // 2. Cards de KPIs (Métricas Resumo)
  const estoqueTotal = Number(metricas.estoqueTotal || 0);
  const totalSaidas = Number(metricas.totalSaidas || 0);
  const totalEntradas = Number(metricas.totalEntradas || 0);
  const valorEntradas = Number(metricas.valorEntradas || 0);
  const veiculosUnicos = Number(metricas.veiculosUnicos || 0);
  const totalAbastecimentos = Number(metricas.totalAbastecimentos || 0);
  const totalAcoes = acoes.length;

  const cardW = (contentWidth - 8) / 3;
  const cardH = 14;

  const totalEntradasQtd = acoes.filter((a) => a.tipoOperacao === 'entrada').length;
  const totalSaidasQtd = acoes.filter((a) => a.tipoOperacao !== 'entrada').length;

  const kpis = [
    {
      label: 'ENTRADAS EM LITROS',
      val: `+${totalEntradas.toLocaleString('pt-BR')} L`,
      sub: valorEntradas > 0 ? `${totalEntradasQtd} entradas • ${formatarMoeda(valorEntradas)}` : `${totalEntradasQtd} entradas registradas`,
      bg: [236, 253, 245],
      border: [167, 243, 208],
      text: [5, 150, 105],
    },
    {
      label: 'SAÍDAS EM LITROS',
      val: `-${totalSaidas.toLocaleString('pt-BR')} L`,
      sub: `${totalSaidasQtd} saídas e abastecimentos`,
      bg: [254, 242, 242],
      border: [254, 202, 202],
      text: [220, 38, 38],
    },
    {
      label: 'MAQUINÁRIOS / FROTAS ATENDIDAS',
      val: `${veiculosUnicos} veículos`,
      sub: `${totalAbastecimentos} abastecimentos realizados`,
      bg: [254, 243, 199],
      border: [253, 230, 138],
      text: [217, 119, 6],
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + 4);
    doc.setFillColor(...kpi.bg);
    doc.setDrawColor(...kpi.border);
    doc.roundedRect(x, currentY, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, currentY + 4);

    doc.setFontSize(9);
    doc.setTextColor(...kpi.text);
    doc.text(kpi.val, x + 3, currentY + 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 3, currentY + 12);
  });

  currentY += 18;

  // 3. Tabela 1: Resumo do Estoque Atual dos Reservatórios (Pilhas)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('1. SITUAÇÃO ATUAL DOS RESERVATÓRIOS & TANQUES DE ESTOQUE', margin, currentY);
  currentY += 2;

  const corpoTanques = tanques.map((t) => {
    const cap = Number(t.capacidade) || 1;
    const saldo = Number(t.saldoAtual) || 0;
    const perc = Math.min(100, Math.max(0, Math.round((saldo / cap) * 100)));
    let status = 'Normal';
    if (perc <= 15) status = 'Crítico';
    else if (perc <= 30) status = 'Atenção';

    return [
      t.nome || t.id,
      t.subtipo || t.tipo || 'Combustível',
      `${saldo.toLocaleString('pt-BR')} L`,
      `${cap.toLocaleString('pt-BR')} L`,
      `${perc}%`,
      status,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [['RESERVATÓRIO / TANQUE', 'TIPO / INSUMO', 'SALDO ATUAL', 'CAPACIDADE MÁXIMA', '% OCUPAÇÃO', 'STATUS']],
    body: corpoTanques,
    theme: 'grid',
    styles: {
      fontSize: 7.2,
      cellPadding: 1.5,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 80, fontStyle: 'bold' },
      1: { halign: 'left', cellWidth: 55 },
      2: { halign: 'right', cellWidth: 35, fontStyle: 'bold', textColor: [2, 132, 199] },
      3: { halign: 'right', cellWidth: 35 },
      4: { halign: 'center', cellWidth: 28, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 30, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        if (data.cell.raw === 'Crítico') {
          data.cell.styles.textColor = [220, 38, 38];
        } else if (data.cell.raw === 'Atenção') {
          data.cell.styles.textColor = [217, 119, 6];
        } else {
          data.cell.styles.textColor = [5, 150, 105];
        }
      }
    },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // 4. Tabela 2: Relatório Cronológico de Todas as Ações Realizadas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`2. REGISTRO CRONOLÓGICO DE TODAS AS AÇÕES REALIZADAS (${totalAcoes} REGISTROS)`, margin, currentY);
  currentY += 2;

  const corpoAcoes = acoes.map((item, idx) => {
    let operacaoTexto = 'ABASTECIMENTO';
    if (item.tipoOperacao === 'entrada') operacaoTexto = 'ENTRADA (+)';
    else if (item.tipoOperacao === 'baixa') operacaoTexto = 'BAIXA (-)';
    else if (item.tipoOperacao === 'herbicida') operacaoTexto = 'HERBICIDA (-)';
    else operacaoTexto = 'ABASTECIMENTO (-)';

    const sinal = item.tipoOperacao === 'entrada' ? '+' : '-';
    const litrosFmt = `${sinal}${Number(item.litros || 0).toLocaleString('pt-BR')} L`;

    const veiculo = item.placa || (item.tipoOperacao === 'herbicida' ? 'Setor Lavoura' : 'Uso Geral / Tanque');
    const kmFmt = item.km ? `${Number(item.km).toLocaleString('pt-BR')} km` : '-';
    const motorista = item.motorista || item.aplicador || item.fornecedor || '-';
    const docOuDestino = item.notaFiscal ? `NF: ${item.notaFiscal}` : (item.setorTalhao || item.motivo || item.destino || '-');
    const responsavelFmt = item.responsavel || item.colaborador || item.usuarioRegistro || 'Operador';

    return [
      String(idx + 1).padStart(2, '0'),
      formatarDataHora(item.data, item.hora),
      operacaoTexto,
      item.tanqueNome || item.tipoCombustivel || item.produto || 'Tanque',
      litrosFmt,
      veiculo,
      kmFmt,
      motorista,
      docOuDestino,
      responsavelFmt,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [
      [
        '#',
        'DATA / HORA',
        'OPERAÇÃO',
        'RESERVATÓRIO / PRODUTO',
        'VOLUME',
        'VEÍCULO / MAQUINÁRIO',
        'KM',
        'MOTORISTA / OPERADOR',
        'DESTINO / NF',
        'RESPONSÁVEL',
      ],
    ],
    body: corpoAcoes.length > 0 ? corpoAcoes : [['-', '-', 'NENHUMA AÇÃO REGISTRADA', '-', '-', '-', '-', '-', '-', '-']],
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.5,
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
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'center', cellWidth: 26 },
      2: { halign: 'center', cellWidth: 28, fontStyle: 'bold' },
      3: { halign: 'left', cellWidth: 42 },
      4: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 32, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 20 },
      7: { halign: 'left', cellWidth: 36 },
      8: { halign: 'left', cellWidth: 34 },
      9: { halign: 'left', cellWidth: 25 },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.column.index === 2) {
          if (String(data.cell.raw).includes('ENTRADA')) {
            data.cell.styles.textColor = [5, 150, 105];
          } else if (String(data.cell.raw).includes('BAIXA')) {
            data.cell.styles.textColor = [220, 38, 38];
          } else if (String(data.cell.raw).includes('HERBICIDA')) {
            data.cell.styles.textColor = [16, 185, 129];
          } else {
            data.cell.styles.textColor = [217, 119, 6];
          }
        }
        if (data.column.index === 4) {
          if (String(data.cell.raw).startsWith('+')) {
            data.cell.styles.textColor = [5, 150, 105];
          } else {
            data.cell.styles.textColor = [220, 38, 38];
          }
        }
      }
    },
    didDrawPage: (data) => {
      const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
      const totalPages = doc.internal.getNumberOfPages();

      doc.setFontSize(7.2);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);

      doc.text(
        'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved. • Controle Integrado de Abastecimento',
        margin,
        pageHeight - 6
      );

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
 * Retorna o Blob do PDF para visualização no navegador
 */
export async function gerarRelatorioAbastecimentoBlob(dados, qrCodeParam = null) {
  const doc = await construirDocumentoRelatorioAbastecimento({ ...dados, qrCodeParam });
  return doc.output('blob');
}

/**
 * Realiza o download direto do PDF
 */
export async function baixarRelatorioAbastecimentoPDF(dados, nomeArquivo = 'Relatorio_Abastecimento_Combustivel.pdf', qrCodeParam = null) {
  const doc = await construirDocumentoRelatorioAbastecimento({ ...dados, qrCodeParam });
  doc.save(nomeArquivo);
}
