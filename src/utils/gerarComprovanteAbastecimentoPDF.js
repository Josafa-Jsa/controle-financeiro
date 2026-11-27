// src/utils/gerarComprovanteAbastecimentoPDF.js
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

function formatarProtocolo(id, ehEntrada) {
  if (!id) {
    const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    return ehEntrada ? `ENT-${sufixo}` : `SD-${sufixo}`;
  }
  const limpo = String(id).trim();
  if (ehEntrada) {
    if (limpo.startsWith('ENT-')) return limpo;
    if (limpo.startsWith('ENTR-')) return limpo.replace(/^ENTR-/i, 'ENT-');
    return `ENT-${limpo.replace(/^(BAIXA-|ABAST-|HERB-|COMP-ABAST-)/i, '')}`;
  } else {
    if (limpo.startsWith('SD-')) return limpo;
    if (limpo.startsWith('BAIXA-')) return limpo.replace(/^BAIXA-/i, 'SD-');
    if (limpo.startsWith('ABAST-')) return limpo.replace(/^ABAST-/i, 'SD-');
    if (limpo.startsWith('HERB-')) return limpo.replace(/^HERB-/i, 'SD-HERB-');
    return `SD-${limpo.replace(/^(ENTR-|ENT-|COMP-ABAST-)/i, '')}`;
  }
}

function formatarDataHoraEmissao(dataStr, horaStr) {
  let diaMesAno = '';
  if (dataStr) {
    const limpo = String(dataStr).trim();
    const partes = limpo.split(/[-/]/);
    if (partes.length === 3) {
      if (partes[0].length === 4) {
        diaMesAno = `${partes[2].padStart(2, '0')}/${partes[1].padStart(2, '0')}/${partes[0]}`;
      } else {
        diaMesAno = `${partes[0].padStart(2, '0')}/${partes[1].padStart(2, '0')}/${partes[2]}`;
      }
    } else {
      diaMesAno = limpo;
    }
  } else {
    const agora = new Date();
    diaMesAno = `${String(agora.getDate()).padStart(2, '0')}/${String(agora.getMonth() + 1).padStart(2, '0')}/${agora.getFullYear()}`;
  }

  const horaFormatada = horaStr ? String(horaStr).trim() : new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${diaMesAno} às ${horaFormatada}`;
}

/**
 * Constrói o documento jsPDF para o Comprovante Oficial de Abastecimento / Movimentação
 * seguindo exatamente o mesmo modelo visual institucional do Relatório de Abastecimento:
 * - Cabeçalho escuro com identidade da empresa e filial
 * - QR Code integrado para validação eletrônica
 * - Cards de resumo da operação
 * - Tabelas de auditoria de saldo do reservatório e dados cadastrais
 * - Assinatura oficial exclusiva do motorista
 * - Rodapé com copyright e numeração
 */
export async function construirDocumentoComprovanteAbastecimento(dados, qrCodeParam = null) {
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

  const tipo = dados?.tipoOperacao || 'abastecimento';
  const ehEntrada = tipo === 'entrada';
  const ehAbastecimento = tipo === 'abastecimento';
  const ehHerbicida = tipo === 'herbicida';
  const ehBaixa = tipo === 'baixa';

  const docId = formatarProtocolo(dados?.id, ehEntrada);
  const dataAtual = formatarDataHoraEmissao(dados?.data, dados?.hora);
  const filial = dados?.filial || 'Filial 1';

  let badgeTexto = 'ABASTECIMENTO DE VEÍCULO / FROTA';
  let badgeCor = [220, 38, 38]; // vermelho

  if (ehEntrada) {
    badgeTexto = 'ENTRADA / REABASTECIMENTO NO TANQUE';
    badgeCor = [5, 150, 105]; // verde
  } else if (ehHerbicida) {
    badgeTexto = 'APLICAÇÃO DE DEFENSIVO / HERBICIDA';
    badgeCor = [16, 185, 129];
  } else if (ehBaixa) {
    badgeTexto = 'BAIXA / SAÍDA DIRETA DO RESERVATÓRIO';
    badgeCor = [220, 38, 38];
  }

  const litrosNum = Number(dados?.litros) || 0;
  const saldoAnt = Number(dados?.saldoAnterior);
  const novoS = Number(dados?.novoSaldo);
  const cap = Number(dados?.capacidade) || 1;
  const percOcupacao = !isNaN(novoS) && cap > 0 ? Math.min(100, Math.max(0, Math.round((novoS / cap) * 100))) : 0;

  const motoristaNome = String(dados?.motorista || dados?.fornecedor || dados?.aplicador || 'Motorista / Condutor').trim();
  const responsavelNome = String(dados?.responsavel || dados?.colaborador || dados?.usuarioRegistro || 'Operador JSA').trim();

  // 1. Gera ou utiliza o QR Code em alta resolução com os dados da operação
  let qrCodeDataUrl = qrCodeParam;
  if (!qrCodeDataUrl) {
    try {
      const qrPayload = {
        documento: 'COMPROVANTE OFICIAL DE ABASTECIMENTO',
        protocolo: docId,
        filial,
        operacao: badgeTexto,
        volume: `${ehEntrada ? '+' : '-'} ${litrosNum.toLocaleString('pt-BR')} L`,
        tanque: dados?.tanqueNome || dados?.tipoCombustivel || 'Tanque Central',
        veiculo: dados?.placa || 'Frota Interna',
        km: dados?.km ? `${Number(dados.km).toLocaleString('pt-BR')} km` : 'N/I',
        motorista: motoristaNome,
        responsavel: responsavelNome,
        emissao: dataAtual,
        sistema: 'JSA Gestão Financeira & Frotas',
      };
      qrCodeDataUrl = await gerarQRCodeDataURL(qrPayload, { width: 512, margin: 1 });
    } catch (e) {
      console.warn('Erro ao gerar QR Code para o comprovante:', e);
    }
  }

  // 2. Cabeçalho Oficial Idêntico ao do Relatório
  const headerHeight = 25;
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, headerHeight, 2, 2, 'F');

  // Textos à esquerda do cabeçalho
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    `BIG MASTER SUPERMERCADOS • ${String(filial).toUpperCase()} • COMPROVANTE OFICIAL DE ABASTECIMENTO`,
    margin + 6,
    currentY + 6.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Comprovante Eletrônico de Movimentação • Operação: ${badgeTexto}`,
    margin + 6,
    currentY + 11.5
  );

  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text(`Emissão: ${dataAtual} • Operador: ${responsavelNome} (${filial})`, margin + 6, currentY + 16);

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
      console.warn('Erro ao estampar QR Code no comprovante:', errQr);
    }
  }

  currentY += headerHeight + 5;

  // 3. Três Cards de Resumo Proporcionais (Idênticos ao modelo do relatório)
  const cardW = (contentWidth - 8) / 3;
  const cardH = 14;

  const kpis = [
    {
      label: ehEntrada ? 'VOLUME DE ENTRADA REGISTRADO' : 'VOLUME DO ABASTECIMENTO / SAÍDA',
      val: `${ehEntrada ? '+' : '-'} ${litrosNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`,
      sub: `Operação autorizada • ${dados?.data || 'Hoje'} às ${dados?.hora || '00:00'}`,
      bg: ehEntrada ? [236, 253, 245] : [254, 242, 242],
      border: ehEntrada ? [167, 243, 208] : [254, 202, 202],
      text: ehEntrada ? [5, 150, 105] : [220, 38, 38],
    },
    {
      label: 'RESERVATÓRIO / PRODUTO UTILIZADO',
      val: String(dados?.tanqueNome || dados?.tipoCombustivel || 'Tanque Central').slice(0, 35),
      sub: !isNaN(novoS) ? `Novo Saldo: ${novoS.toLocaleString('pt-BR')} L (${percOcupacao}% ocupação)` : 'Estoque monitorado',
      bg: [240, 249, 255],
      border: [186, 230, 253],
      text: [2, 132, 199],
    },
    {
      label: 'VEÍCULO & MOTORISTA / CONDUTOR',
      val: dados?.placa ? `🚚 ${dados.placa}` : (dados?.fornecedor || 'Frota / Equipamento'),
      sub: `Condutor: ${motoristaNome}${dados?.km ? ' • KM: ' + Number(dados.km).toLocaleString('pt-BR') : ''}`,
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

  // 4. Tabela 1: Situação do Reservatório e Balanço do Estoque
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('1. SITUAÇÃO DO RESERVATÓRIO & BALANÇO DE ESTOQUE', margin, currentY);
  currentY += 2;

  let statusNivel = 'Normal';
  if (percOcupacao <= 15) statusNivel = 'Crítico';
  else if (percOcupacao <= 30) statusNivel = 'Atenção';

  const corpoTanque = [
    [
      dados?.tanqueNome || dados?.tipoCombustivel || 'Tanque Central',
      dados?.tipoCombustivel || dados?.produto || 'Combustível / Insumo',
      !isNaN(saldoAnt) ? `${saldoAnt.toLocaleString('pt-BR')} L` : '-',
      `${ehEntrada ? '+' : '-'} ${litrosNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} L`,
      !isNaN(novoS) ? `${novoS.toLocaleString('pt-BR')} L` : '-',
      cap > 0 ? `${cap.toLocaleString('pt-BR')} L` : '-',
      `${percOcupacao}%`,
      statusNivel,
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [
      [
        'RESERVATÓRIO / TANQUE',
        'TIPO / INSUMO',
        'SALDO ANTERIOR',
        'MOVIMENTAÇÃO',
        'NOVO SALDO ATUAL',
        'CAPACIDADE MÁXIMA',
        '% OCUPAÇÃO',
        'STATUS',
      ],
    ],
    body: corpoTanque,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      halign: 'left',
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7.2,
      textColor: [15, 23, 42],
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: 38 },
      2: { halign: 'right', cellWidth: 26 },
      3: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
      4: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 28 },
      6: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      7: { halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.column.index === 3) {
          data.cell.styles.textColor = ehEntrada ? [5, 150, 105] : [220, 38, 38];
        }
        if (data.column.index === 4) {
          data.cell.styles.textColor = [2, 132, 199];
        }
        if (data.column.index === 7) {
          if (data.cell.raw === 'Normal') data.cell.styles.textColor = [5, 150, 105];
          else if (data.cell.raw === 'Atenção') data.cell.styles.textColor = [217, 119, 6];
          else data.cell.styles.textColor = [220, 38, 38];
        }
      }
    },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // 5. Tabela 2: Detalhes Cadastrais da Operação Realizada
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('2. DETALHES CADASTRAIS DA OPERAÇÃO REALIZADA', margin, currentY);
  currentY += 2;

  const corpoDetalhes = [
    [
      formatarDataHora(dados?.data, dados?.hora),
      badgeTexto,
      dados?.placa ? dados.placa : (ehEntrada ? 'Distribuidora' : '-'),
      dados?.km ? `${Number(dados.km).toLocaleString('pt-BR')} km` : '-',
      motoristaNome,
      dados?.destino || dados?.notaFiscal || dados?.setorTalhao || dados?.motivo || '-',
      responsavelNome,
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [
      [
        'DATA / HORA',
        'OPERAÇÃO',
        'VEÍCULO / PLACA',
        'KM ATUAL',
        'MOTORISTA / CONDUTOR',
        'DESTINO / MOTIVO / NF',
        'RESPONSÁVEL / OPERADOR',
      ],
    ],
    body: corpoDetalhes,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      halign: 'left',
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7.2,
      textColor: [15, 23, 42],
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 55, fontStyle: 'bold' },
      2: { cellWidth: 30, fontStyle: 'bold', halign: 'center' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 42, fontStyle: 'bold' },
      5: { cellWidth: 45 },
      6: { halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.column.index === 1) {
          data.cell.styles.textColor = ehEntrada ? [5, 150, 105] : [220, 38, 38];
        }
      }
    },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // Caixa de Observações
  if (dados?.observacao) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, currentY, contentWidth, 8, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text('OBSERVAÇÕES:', margin + 3, currentY + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(15, 23, 42);
    doc.text(String(dados.observacao).slice(0, 140), margin + 26, currentY + 3.5);

    currentY += 12;
  } else {
    currentY += 4;
  }

  // 6. Linha de Assinatura Oficial: Exclusiva do Motorista / Condutor
  const sigBoxW = 90;
  const sigX = (pageWidth - sigBoxW) / 2;
  const sigY = Math.max(currentY + 6, pageHeight - 32);

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(sigX, sigY, sigX + sigBoxW, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(motoristaNome, pageWidth / 2, sigY + 4, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Assinatura do Motorista / Condutor', pageWidth / 2, sigY + 7.5, { align: 'center' });

  // 7. Rodapé Institucional
  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Copyright © ${new Date().getFullYear()} JSA Soluções Tecnológicas. All rights reserved. • Controle Integrado de Abastecimento`,
    margin,
    pageHeight - 6
  );

  doc.text('Página 1 de 1', pageWidth - margin, pageHeight - 6, { align: 'right' });

  return doc;
}

/**
 * Retorna o Blob do PDF do Comprovante de Abastecimento
 */
export async function gerarComprovanteAbastecimentoBlob(dados, qrCodeParam = null) {
  const doc = await construirDocumentoComprovanteAbastecimento(dados, qrCodeParam);
  return doc.output('blob');
}

/**
 * Realiza o download direto do Comprovante de Abastecimento em PDF
 */
export async function baixarComprovanteAbastecimentoPDF(dados, nomeArquivo = null, qrCodeParam = null) {
  const doc = await construirDocumentoComprovanteAbastecimento(dados, qrCodeParam);
  const nome = nomeArquivo || `Comprovante_Abastecimento_${dados?.id || 'JSA'}.pdf`;
  doc.save(nome);
}
