import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { obterDadosFazenda } from './fazendasData';

const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

/**
 * Converte 'YYYY-MM' em 'SETEMBRO / 2026'
 */
function formatarMesAnoExtenso(mesAnoStr) {
  if (!mesAnoStr) return '';
  const [ano, mes] = mesAnoStr.split('-');
  const idx = parseInt(mes, 10) - 1;
  const nomeMes = MESES_NOMES[idx] || mes;
  return `${nomeMes.toUpperCase()} DE ${ano}`;
}

/**
 * Gera o documento PDF oficial do Cartão de Ponto com controle de horas extras e campo de assinatura
 */
export async function gerarFolhaPontoPDF({
  colaborador,
  mesAno,
  linhasCalculadas = [],
  totais = {},
}, qrDataUrlParam = null) {
  let qrCodeDataUrl = qrDataUrlParam;
  const docId = `FOLHA-${colaborador?.matricula || 'COLAB'}-${String(mesAno || '').replace('-', '')}`;

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'rh',
        tipo: 'folha_ponto',
        id: docId,
        numero: docId,
        titulo: `Espelho de Folha de Ponto: ${docId}`,
        subtitulo: `Colaborador: ${colaborador?.nome || '-'} • Matrícula: ${colaborador?.matricula || '-'} • Mês/Ano: ${mesAno || '-'}`,
        extra: {
          colaborador: colaborador?.nome,
          matricula: colaborador?.matricula,
          mesAno,
          fazenda: colaborador?.fazenda || colaborador?.filial,
          cargo: colaborador?.cargo || colaborador?.funcao,
          totalHE: totais?.totalGeralHE || '00h00',
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para folha de ponto:', e);
    }
  }
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;

  // Identificação dinâmica da Fazenda onde o colaborador está cadastrado
  const dadosFazenda = obterDadosFazenda(colaborador?.fazenda || colaborador?.filial || 'Fazenda Triunfo');
  const nomeEmpresa = dadosFazenda.nomeFantasia.toUpperCase();
  const mesAnoExtenso = formatarMesAnoExtenso(mesAno);
  const dataGeracao = new Date().toLocaleString('pt-BR');

  // --- CABEÇALHO SUPERIOR ---
  // Top Banner
  doc.setFillColor(15, 23, 42); // Navy Escuro #0f172a
  doc.rect(margin, 7, contentWidth, 18, 'F');

  // Faixa decorativa âmbar/dourada
  doc.setFillColor(245, 158, 11); // #f59e0b
  doc.rect(margin, 24.5, contentWidth, 0.8, 'F');

  // Título e Subtítulo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(255, 255, 255);
  doc.text(nomeEmpresa, margin + 4, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`${dadosFazenda.razaoSocial} • CNPJ/CEI: ${dadosFazenda.cnpjCei}`, margin + 4, 17.5);
  doc.text('CARTÃO DE PONTO & REGISTRO DE HORAS EXTRAS (CLT - ART. 74 §2º)', margin + 4, 21.5);

  // Mês / Ano no canto direito & QR Code
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(251, 191, 36);
  doc.text(`COMPETÊNCIA: ${mesAnoExtenso}`, pageWidth - margin - 22, 13.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Emissão: ${dataGeracao}`, pageWidth - margin - 22, 18, { align: 'right' });
  doc.text(`Unidade: ${dadosFazenda.nome}`, pageWidth - margin - 22, 22.5, { align: 'right' });

  // QR Code Oficial de Autenticação Digital CLT
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 19, 8, 16, 16, 1, 1, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 18, 9, 14, 14);
    } catch (_) {}
  }

  // --- BOX DE DADOS DO COLABORADOR E EMPREGADOR ---
  const boxTop = 27;
  const boxHeight = 22;
  doc.setFillColor(248, 250, 252); // Fundo cinza bem claro
  doc.rect(margin, boxTop, contentWidth, boxHeight, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, boxTop, contentWidth, boxHeight, 'S');

  // Configuração das 3 colunas do cabeçalho
  const col1X = margin + 3;
  const col2X = margin + 94;
  const col3X = margin + 144;

  // Linha 1 de dados: Empregador / Fazenda, CNPJ e Inscrição Estadual
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(30, 41, 59);
  doc.text('Fazenda / Empregador:', col1X, boxTop + 4.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text(dadosFazenda.nomeFantasia, col1X + 31, boxTop + 4.2, { maxWidth: 58 });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('CNPJ/CEI:', col2X, boxTop + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.text(dadosFazenda.cnpjCei, col2X + 15, boxTop + 4.2);

  doc.setFont('helvetica', 'bold');
  doc.text('Insc. Estadual:', col3X, boxTop + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.text(dadosFazenda.inscricaoEstadual, col3X + 20, boxTop + 4.2);

  // Linha 2 de dados: Colaborador, Matrícula, CPF
  doc.setFont('helvetica', 'bold');
  doc.text('Colaborador:', col1X, boxTop + 9);
  doc.setFont('helvetica', 'normal');
  doc.text(String(colaborador?.nome || 'Não informado').toUpperCase(), col1X + 19, boxTop + 9, { maxWidth: 70 });

  doc.setFont('helvetica', 'bold');
  doc.text('Matrícula:', col2X, boxTop + 9);
  doc.setFont('helvetica', 'normal');
  doc.text(`#${colaborador?.matricula || '---'}`, col2X + 15, boxTop + 9);

  doc.setFont('helvetica', 'bold');
  doc.text('CPF:', col3X, boxTop + 9);
  doc.setFont('helvetica', 'normal');
  doc.text(colaborador?.cpf || '---', col3X + 9, boxTop + 9);

  // Linha 3 de dados: Cargo / Função e Setor
  doc.setFont('helvetica', 'bold');
  doc.text('Cargo / Função:', col1X, boxTop + 13.8);
  doc.setFont('helvetica', 'normal');
  const cargoFuncao = [colaborador?.cargo, colaborador?.funcao].filter(Boolean).join(' • ') || 'Operações Rurais';
  doc.text(cargoFuncao, col1X + 23, boxTop + 13.8, { maxWidth: 116 });

  doc.setFont('helvetica', 'bold');
  doc.text('Setor:', col3X, boxTop + 13.8);
  doc.setFont('helvetica', 'normal');
  doc.text(colaborador?.setor || 'Geral', col3X + 10, boxTop + 13.8, { maxWidth: 38 });

  // Linha 4 de dados: Jornada Base, Turno, Regime
  doc.setFont('helvetica', 'bold');
  doc.text('Jornada Base:', col1X, boxTop + 18.5);
  doc.setFont('helvetica', 'normal');
  doc.text('8h diárias (40h sem. • Escala 5x2)', col1X + 20, boxTop + 18.5);

  doc.setFont('helvetica', 'bold');
  doc.text('Turno:', col2X, boxTop + 18.5);
  doc.setFont('helvetica', 'normal');
  const turnoTexto = colaborador?.turno === 'Personalizado' && colaborador?.cargaHoraria
    ? `Personalizado (${colaborador.cargaHoraria})`
    : colaborador?.turno || 'Padrão 8h (5x2)';
  doc.text(turnoTexto, col2X + 11, boxTop + 18.5, { maxWidth: 38 });

  doc.setFont('helvetica', 'bold');
  doc.text('Regime:', col3X, boxTop + 18.5);
  doc.setFont('helvetica', 'normal');
  doc.text('CLT (Art. 74 §2º)', col3X + 13, boxTop + 18.5);

  // --- TABELA DO CARTÃO DE PONTO (autoTable) ---
  const head = [
    [
      { content: 'Dia', styles: { halign: 'center' } },
      { content: 'Sem', styles: { halign: 'center' } },
      { content: 'Tipo', styles: { halign: 'left' } },
      { content: 'Entrada 1', styles: { halign: 'center' } },
      { content: 'Saída Int.', styles: { halign: 'center' } },
      { content: 'Ret. Int.', styles: { halign: 'center' } },
      { content: 'Saída 2', styles: { halign: 'center' } },
      { content: 'Total', styles: { halign: 'center' } },
      { content: 'Base', styles: { halign: 'center' } },
      { content: 'H.E. 60%', styles: { halign: 'center' } },
      { content: 'H.E. 110%', styles: { halign: 'center' } },
      { content: 'Justificativa H.E. / Obs', styles: { halign: 'left' } },
      { content: 'Rubrica', styles: { halign: 'center' } },
    ],
  ];

  const body = linhasCalculadas.map((l) => {
    let tipoLabel = 'Normal';
    if (l.tipoDia === 'DOMINGO') tipoLabel = 'Domingo (DSR)';
    else if (l.tipoDia === 'SABADO') tipoLabel = 'Sáb (Folga 5x2)';
    else if (l.tipoDia === 'FERIADO') tipoLabel = 'Feriado';
    else if (l.tipoDia === 'FOLGA') tipoLabel = 'Folga';
    else if (l.tipoDia === 'ATESTADO') tipoLabel = 'Atestado';
    else if (l.tipoDia === 'FALTA') tipoLabel = 'Falta';

    const baseDia = (l.tipoDia === 'SABADO' || l.tipoDia === 'DOMINGO' || l.tipoDia === 'FERIADO' || l.tipoDia === 'FOLGA') ? '-' : '8h00';

    return [
      String(l.dia).padStart(2, '0'),
      l.diaSemana,
      tipoLabel,
      l.entrada || '-',
      l.saidaAlmoco || '-',
      l.retornoAlmoco || '-',
      l.saidaExpediente || '-',
      l.horasTrabalhadasFmt !== '00h00' ? l.horasTrabalhadasFmt : '-',
      baseDia,
      l.he60 > 0 ? `+${l.he60Fmt}` : '-',
      l.he110 > 0 ? `+${l.he110Fmt}` : '-',
      l.motivoHE || l.observacao || '-',
      '', // Espaço para visto/rubrica do empregado
    ];
  });

  autoTable(doc, {
    startY: boxTop + boxHeight + 2,
    head,
    body,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 6.5,
      cellPadding: 0.7,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.15,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42], // Slate escuro #0f172a
      textColor: [255, 255, 255],
      fontSize: 6.8,
      fontStyle: 'bold',
      lineColor: [51, 65, 85],
      lineWidth: 0.2,
      halign: 'center',
      cellPadding: 0.9,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 8, halign: 'center' },
      2: { cellWidth: 13, halign: 'left' },
      3: { cellWidth: 13, halign: 'center' },
      4: { cellWidth: 13, halign: 'center' },
      5: { cellWidth: 13, halign: 'center' },
      6: { cellWidth: 13, halign: 'center' },
      7: { cellWidth: 11.5, halign: 'center', fontStyle: 'bold' },
      8: { cellWidth: 11, halign: 'center' },
      9: { cellWidth: 14, halign: 'center', fontStyle: 'bold', textColor: [2, 132, 199] },
      10: { cellWidth: 14.5, halign: 'center', fontStyle: 'bold', textColor: [180, 83, 9] },
      11: { cellWidth: 42, halign: 'left' }, // Justificativa H.E. / Obs
      12: { cellWidth: 23, halign: 'center' }, // Rubrica do Empregado
    },
    didParseCell: (data) => {
      // Destaque visual suave para domingos e sábados
      if (data.section === 'body') {
        const diaIndex = linhasCalculadas[data.row.index]?.diaSemanaIndex;
        if (diaIndex === 0) {
          data.cell.styles.fillColor = [254, 242, 242]; // Tom avermelhado suave para domingos
        } else if (diaIndex === 6) {
          data.cell.styles.fillColor = [254, 252, 232]; // Tom âmbar suave para sábados
        }
      }
    },
  });

  const finalY = doc.lastAutoTable.finalY + 3;

  // --- BOX DE TOTAIS E HORAS EXTRAS COM QUEBRA DE LINHA E DIVISÓRIAS ---
  const totaisHeight = 15.5;
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, finalY, contentWidth, totaisHeight, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, finalY, contentWidth, totaisHeight, 'S');

  const colW = contentWidth / 4; // 48.5mm por compartimento

  // Divisórias verticais entre as 4 colunas de totais
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.line(margin + colW, finalY + 1.5, margin + colW, finalY + totaisHeight - 1.5);
  doc.line(margin + colW * 2, finalY + 1.5, margin + colW * 2, finalY + totaisHeight - 1.5);
  doc.line(margin + colW * 3, finalY + 1.5, margin + colW * 3, finalY + totaisHeight - 1.5);

  // Bloco 1: Horas Normais
  const b1X = margin + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(51, 65, 85);
  doc.text('TOTAL HORAS NORMAIS', b1X, finalY + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(100, 116, 139);
  doc.text('(Base 8h diárias • 5x2)', b1X, finalY + 7.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(totais?.totalNormaisFmt || '00h00', b1X, finalY + 12.6);

  // Bloco 2: Horas Extras 60%
  const b2X = margin + colW + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(2, 132, 199); // Azul Sky
  doc.text('HORAS EXTRAS 60%', b2X, finalY + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text('(Dias Úteis)', b2X, finalY + 7.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(totais?.totalHE60Fmt || '00h00', b2X, finalY + 12.6);

  // Bloco 3: Horas Extras 110%
  const b3X = margin + colW * 2 + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(180, 83, 9); // Âmbar Dourado
  doc.text('HORAS EXTRAS 110%', b3X, finalY + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text('(Sáb/Dom e Feriados)', b3X, finalY + 7.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(totais?.totalHE110Fmt || '00h00', b3X, finalY + 12.6);

  // Bloco 4: Total Geral de Horas Extras
  const b4X = margin + colW * 3 + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(5, 150, 105); // Verde
  doc.text('TOTAL GERAL H.E.', b4X, finalY + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text('(60% + 110%)', b4X, finalY + 7.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(totais?.totalHEGeralFmt || '00h00', b4X, finalY + 12.6);

  // --- TERMO DE RECONHECIMENTO CLT ---
  const termoY = finalY + totaisHeight + 4;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  const textoTermo =
    'Declaro para os devidos fins e efeitos da CLT que os horários de entrada, saídas para refeição e repouso, e encerramento de expediente ' +
    'constantes neste cartão de ponto correspondem fielmente à verdade e ao trabalho efetivamente prestado durante o período aqui consignado.';
  doc.text(textoTermo, margin, termoY, { maxWidth: contentWidth, align: 'justify' });

  // --- CAMPOS DE ASSINATURA ---
  const assinaturasY = termoY + 13;
  const colLargura = (contentWidth - 16) / 2;

  // Linha e Assinatura do Colaborador
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(margin, assinaturasY, margin + colLargura, assinaturasY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('ASSINATURA DO COLABORADOR', margin + colLargura / 2, assinaturasY + 3.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(String(colaborador?.nome || '').toUpperCase(), margin + colLargura / 2, assinaturasY + 7.5, { align: 'center', maxWidth: colLargura - 4 });
  doc.text(`CPF: ${colaborador?.cpf || '---'} • Matrícula: #${colaborador?.matricula || '---'}`, margin + colLargura / 2, assinaturasY + 10.8, { align: 'center', maxWidth: colLargura - 4 });

  // Linha e Assinatura do Empregador / RH
  const colAssinatura2X = margin + colLargura + 16;
  doc.line(colAssinatura2X, assinaturasY, colAssinatura2X + colLargura, assinaturasY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`${dadosFazenda.nomeFantasia.toUpperCase()} / GESTÃO DE RH`, colAssinatura2X + colLargura / 2, assinaturasY + 3.8, { align: 'center', maxWidth: colLargura - 4 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(71, 85, 105);
  doc.text(dadosFazenda.razaoSocial, colAssinatura2X + colLargura / 2, assinaturasY + 7.3, { align: 'center', maxWidth: colLargura - 4 });
  doc.text(`CNPJ/CEI: ${dadosFazenda.cnpjCei} • Inscrição: ${dadosFazenda.inscricaoEstadual}`, colAssinatura2X + colLargura / 2, assinaturasY + 10.5, { align: 'center', maxWidth: colLargura - 4 });
  doc.text('Data: _____ / _____ / _________', colAssinatura2X + colLargura / 2, assinaturasY + 13.8, { align: 'center' });

  // Salva e faz o download automático do PDF
  const nomeArquivo = `Cartao_Ponto_${String(dadosFazenda.nome || 'Fazenda').replace(/\s+/g, '_')}_${String(colaborador?.nome || 'Colaborador').replace(/\s+/g, '_')}_${mesAno}.pdf`;
  doc.save(nomeArquivo);

  return doc;
}
