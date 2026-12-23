import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { gerarProximoNumeroUniforme } from '../services/uniformesService.js';

export async function gerarComprovanteUniformePDF(dadosEntrega = {}, qrDataUrlParam = null) {
  const modoEmBranco = Boolean(dadosEntrega.modoEmBranco);
  let qrCodeDataUrl = qrDataUrlParam;
  const docId = (dadosEntrega.numero && String(dadosEntrega.numero).toUpperCase().startsWith('UNIFI-'))
    ? dadosEntrega.numero
    : (dadosEntrega.id && String(dadosEntrega.id).toUpperCase().startsWith('UNIFI-'))
    ? dadosEntrega.id
    : gerarProximoNumeroUniforme();

  const protocoloDoc = dadosEntrega.protocoloFicha || dadosEntrega.protocolo || `FU-${new Date().getFullYear()}-00001`;

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'uniformes',
        tipo: 'entrega',
        id: docId,
        numero: docId,
        extra: {
          protocolo: protocoloDoc,
          registro: docId,
          modoEmBranco,
          colaborador: dadosEntrega.nome,
          matricula: dadosEntrega.matricula,
          departamento: dadosEntrega.departamento,
          tamanho: dadosEntrega.tamanho,
          quantidade: dadosEntrega.quantidade,
          trocaDevolucao: Boolean(dadosEntrega.trocaDevolucao || dadosEntrega.trocaComDevolucao),
          filial: dadosEntrega.filial || 'Filial 1',
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para comprovante de uniforme:', e);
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

  const nomeEmpresa = dadosEntrega.empresa || 'BIG MASTER';

  // 1. Cabeçalho Oficial Big Master com QR Code Otimizado e Alta Legibilidade
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 26, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${String(nomeEmpresa).toUpperCase()} • GESTÃO OPERACIONAL`, margin + 6, currentY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('TERMO OFICIAL DE ENTREGA E RETIRADA DE UNIFORME PROFISSIONAL', margin + 6, currentY + 13.5);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(`PROTOCOLO FICHA: ${protocoloDoc}  |  REGISTRO: ${docId}  |  EMISSÃO: ${dataAtual}`, margin + 6, currentY + 21);

  // QR Code de Autenticação com moldura branca expandida (22x22mm)
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 24, currentY + 2, 22, 22, 1.5, 1.5, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 23, currentY + 3, 20, 20);
    } catch (e) {
      console.warn('Erro ao inserir QR Code:', e);
    }
  }

  currentY += 31;

  // 2. Título do Documento
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('RECIBO E DECLARAÇÃO DE RETIRADA DE UNIFORME', pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // Extração limpa dos dados (se modoEmBranco ou campo vazio, mantém completamente limpo para preenchimento à caneta)
  const valorNome = !modoEmBranco && dadosEntrega.nome && dadosEntrega.nome.trim() ? String(dadosEntrega.nome).toUpperCase() : '';
  const valorFilial = !modoEmBranco && dadosEntrega.filial && dadosEntrega.filial.trim() ? String(dadosEntrega.filial) : '';
  const valorMatricula = !modoEmBranco && dadosEntrega.matricula && dadosEntrega.matricula.trim() ? String(dadosEntrega.matricula) : '';
  const valorFuncao = !modoEmBranco && dadosEntrega.funcao && dadosEntrega.funcao.trim() ? String(dadosEntrega.funcao) : '';
  const valorDepartamento = !modoEmBranco && dadosEntrega.departamento && dadosEntrega.departamento.trim() ? String(dadosEntrega.departamento) : '';
  const valorTamanho = !modoEmBranco && dadosEntrega.tamanho && dadosEntrega.tamanho.trim() ? String(dadosEntrega.tamanho) : '';
  const valorEstado = modoEmBranco
    ? '(   ) Novo     (   ) Usado'
    : String(dadosEntrega.estado || 'Novo').toUpperCase();
  const valorQuantidade = modoEmBranco
    ? '_______ peça(s)'
    : `${dadosEntrega.quantidade || 1} peça(s)`;
  const valorTipoOp = modoEmBranco
    ? '(   ) 1ª Entrega   (   ) Troca c/ Devolução'
    : dadosEntrega.trocaDevolucao
      ? 'TROCA COM DEVOLUÇÃO DO USADO'
      : 'PRIMEIRA ENTREGA / REPOSIÇÃO';
  const valorResponsavel = modoEmBranco
    ? ''
    : String(dadosEntrega.responsavel || 'Operador / Encarregado');

  // 3. Tabela com Dados do Colaborador (Larguras exatas evitando qualquer quebra de palavra)
  // Colunas: Label (38mm) + Valor (55mm) + Label (35mm) + Valor (58mm) = 186mm
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '1. QUALIFICAÇÃO DO COLABORADOR BENEFICIÁRIO',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Nome Completo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorNome, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 } },
        { content: 'Protocolo Ficha:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: protocoloDoc, styles: { textColor: [2, 132, 199], fontStyle: 'bold', fontSize: 9 } },
      ],
      [
        { content: 'Matrícula:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorMatricula, styles: { textColor: [15, 23, 42], fontSize: 8.5 } },
        { content: 'Unidade / Filial:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorFilial, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 } },
      ],
      [
        { content: 'Departamento / Setor:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorDepartamento, styles: { textColor: [2, 132, 199], fontStyle: 'bold', fontSize: 8.5 } },
        { content: 'Função / Cargo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorFuncao, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
      ],
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: { top: 2.5, bottom: 2.5, left: 2.5, right: 2.5 },
      valign: 'middle',
      minCellHeight: 8,
    },
    columnStyles: {
      0: { cellWidth: 38 },
      1: { cellWidth: 55 },
      2: { cellWidth: 35 },
      3: { cellWidth: 58 },
    },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 4. Tabela com Dados do Uniforme Entregue (Larguras exatas evitando quebra de palavra)
  // Colunas: Label (42mm) + Valor (51mm) + Label (35mm) + Valor (58mm) = 186mm
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '2. ESPECIFICAÇÕES DO UNIFORME ENTREGUE',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Tamanho:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorTamanho, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 } },
        { content: 'Estado da Peça:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorEstado, styles: { textColor: modoEmBranco ? [51, 65, 85] : (dadosEntrega.estado === 'Novo' ? [16, 185, 129] : [217, 119, 6]), fontStyle: 'bold', fontSize: modoEmBranco ? 8.2 : 9 } },
      ],
      [
        { content: 'Quantidade Entregue:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorQuantidade, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
        { content: 'Tipo de Operação:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorTipoOp, styles: { textColor: [15, 23, 42], fontSize: modoEmBranco ? 7.8 : 8.5 } },
      ],
      [
        { content: 'Responsável pela Entrega:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: valorResponsavel, colSpan: 3, styles: { textColor: [15, 23, 42], fontSize: 8.5 } },
      ],
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: { top: 2.5, bottom: 2.5, left: 2.5, right: 2.5 },
      valign: 'middle',
      minCellHeight: 8,
    },
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 51 },
      2: { cellWidth: 35 },
      3: { cellWidth: 58 },
    },
  });

  currentY = doc.lastAutoTable.finalY + 4;

  // 5. Regulamento Interno & Diretrizes de Uso
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, contentWidth, 29, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 83, 9);
  doc.text('REGULAMENTO INTERNO & DIRETRIZES DE USO:', margin + 4, currentY + 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  const textoTermo = [
    '1. Declaro que recebi da empresa o(s) uniforme(s) acima discriminado(s) em perfeitas condições de uso e higiene.',
    '2. Comprometo-me a zelar pela guarda e conservação do mesmo, utilizando-o exclusivamente no desempenho de minhas funções.',
    '3. REGRA DE TROCA OBRIGATÓRIA: A troca ou substituição de uniforme somente será realizada mediante a DEVOLUÇÃO DO UNIFORME USADO (VELHO).',
    '4. Em caso de rescisão de contrato de trabalho, comprometo-me a devolver todos os uniformes sob minha posse no ato do desligamento.',
  ];

  let lineY = currentY + 9;
  textoTermo.forEach((txt) => {
    doc.text(txt, margin + 4, lineY);
    lineY += 4.5;
  });

  currentY += 33;

  // 6. Termo de Compromisso (Abaixo do Regulamento Interno)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, contentWidth, 22, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('TERMO DE COMPROMISSO', margin + 4, currentY + 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  const textoCompromisso =
    'Declaro ter recebido, nesta data, para o meu conhecimento e arquivo, uma cópia do Manual de REGULAMENTO INTERNO DO COLABORADOR, que declaro ter lido e estar ciente do seu teor e ter tirado minhas dúvidas. Comprometo-me a cumpri-lo fiel e integralmente sob as penas da lei.';

  const splitCompromisso = doc.splitTextToSize(textoCompromisso, contentWidth - 8);
  doc.text(splitCompromisso, margin + 4, currentY + 9.5);

  currentY += 26;

  // 6.1. Declaração do Recebido (Exibida quando selecionada a opção Troca com Devolução)
  const isTrocaDevolucao = Boolean(dadosEntrega.trocaDevolucao || dadosEntrega.trocaComDevolucao);
  if (isTrocaDevolucao) {
    const nomeColab = String(dadosEntrega.nome || 'COLABORADOR').trim().toUpperCase();
    const matriculaColab = String(dadosEntrega.matricula || '---').trim();

    const textoDeclaracao = `Eu, ${nomeColab}, inscrito na matrícula nº ${matriculaColab}, declaro ter solicitado a substituição do meu uniforme de trabalho por desgaste de uso, tendo realizado nesta data a devolução das peças antigas e recebido de imediato os novos itens em perfeitas condições de uso, firmando o presente termo para os devidos fins.`;

    const splitDeclaracao = doc.splitTextToSize(textoDeclaracao, contentWidth - 8);
    const boxHeightDeclaracao = 10 + splitDeclaracao.length * 4;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, currentY, contentWidth, boxHeightDeclaracao, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text('DECLARAÇÃO DO RECEBIDO (SUBSTITUIÇÃO & DEVOLUÇÃO)', margin + 4, currentY + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(51, 65, 85);
    doc.text(splitDeclaracao, margin + 4, currentY + 9.5);

    currentY += boxHeightDeclaracao + 4;
  }

  // 6.2. Termo de Responsabilidade (Troca SEM a Devolução do Danificado/Antigo)
  const isTrocaSemDevolucao = Boolean(
    dadosEntrega.trocaSemDevolucao ||
    (dadosEntrega.isTroca && dadosEntrega.recolheuVelho === false)
  );

  if (isTrocaSemDevolucao) {
    const nomeColab = String(dadosEntrega.nome || dadosEntrega.colaborador || 'COLABORADOR').trim().toUpperCase();
    const matriculaColab = String(dadosEntrega.matricula || '---').trim();
    const motivo = dadosEntrega.motivoNaoDevolucao || 'Peça não apresentada no ato da substituição';

    const textoTermoResp = `Eu, ${nomeColab}, inscrito na matrícula nº ${matriculaColab}, declaro ter solicitado a substituição de uniforme de trabalho SEM A DEVOLUÇÃO da peça anterior danificada/usada, em virtude de: "${motivo}". Assumo integral responsabilidade pela guarda e zelo do novo uniforme entregue nesta data, ciente de que a não apresentação da peça antiga ou seu extravio culposo sujeita o colaborador às sanções previstas no Regulamento Interno da Empresa e ressarcimento dos custos materiais correspondentes.`;

    const splitTermo = doc.splitTextToSize(textoTermoResp, contentWidth - 8);
    const boxHeightTermo = 10 + splitTermo.length * 3.8;

    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(margin, currentY, contentWidth, boxHeightTermo, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28);
    doc.text('⚠️ TERMO DE RESPONSABILIDADE & EXTRAVIO DE UNIFORME', margin + 4, currentY + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(127, 29, 29);
    doc.text(splitTermo, margin + 4, currentY + 9.5);

    currentY += boxHeightTermo + 4;
  }

  // 6.3. Informativo Manual / Observações Administrativas (ou espaço pautado em branco para caneta)
  const infoManualTexto = String(dadosEntrega.informativoManual || dadosEntrega.observacoes || '').trim();
  if (modoEmBranco) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(148, 163, 184);
    doc.roundedRect(margin, currentY, contentWidth, 24, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('OBSERVAÇÕES / ANOTAÇÕES MANUAIS:', margin + 4, currentY + 4.8);

    doc.setDrawColor(203, 213, 225);
    doc.line(margin + 4, currentY + 12, margin + contentWidth - 4, currentY + 12);
    doc.line(margin + 4, currentY + 19, margin + contentWidth - 4, currentY + 19);

    currentY += 28;
  } else if (infoManualTexto && infoManualTexto.length > 0) {
    const splitInfo = doc.splitTextToSize(infoManualTexto, contentWidth - 8);
    const boxHeightInfo = 8 + splitInfo.length * 3.6;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, currentY, contentWidth, boxHeightInfo, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('📝 INFORMATIVO MANUAL / OBSERVAÇÕES:', margin + 4, currentY + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(splitInfo, margin + 4, currentY + 8.5);

    currentY += boxHeightInfo + 4;
  }

  // Quebra de página automática caso o conteúdo exceda a folha antes das assinaturas
  if (currentY + 42 > 280) {
    doc.addPage();
    currentY = 16;
  }

  // 7. Bloco de Assinaturas Lado a Lado (Colaborador e Analista de RH)
  const colGap = 6;
  const colWidth = (contentWidth - colGap) / 2;
  const leftX = margin;
  const rightX = margin + colWidth + colGap;
  const boxHeight = 38;

  // Caixa 1: Assinatura do Colaborador
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(leftX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('ASSINATURA DO COLABORADOR', leftX + colWidth / 2, currentY + 5.5, { align: 'center' });

  if (dadosEntrega.assinatura && typeof dadosEntrega.assinatura === 'string' && dadosEntrega.assinatura.startsWith('data:image')) {
    try {
      doc.addImage(dadosEntrega.assinatura, 'PNG', leftX + (colWidth - 50) / 2, currentY + 7, 50, 15);
    } catch (err) {
      console.warn('Erro ao inserir imagem de assinatura:', err);
    }
  }

  // Linha de assinatura do Colaborador
  const lineYAssinatura = currentY + 23.5;
  doc.setDrawColor(71, 85, 105);
  doc.line(leftX + 8, lineYAssinatura, leftX + colWidth - 8, lineYAssinatura);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    modoEmBranco ? 'COLABORADOR BENEFICIÁRIO' : String(dadosEntrega.nome || 'Colaborador Beneficiário').toUpperCase(),
    leftX + colWidth / 2,
    currentY + 28,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  const infoMatricula = dadosEntrega.matricula && dadosEntrega.matricula.trim() ? `Matrícula: ${dadosEntrega.matricula} • ` : '';
  doc.text(
    `${infoMatricula}Data: ____/____/________`,
    leftX + colWidth / 2,
    currentY + 33,
    { align: 'center' }
  );

  // Caixa 2: Assinatura da Analista de Recursos Humanos
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(rightX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('RECURSOS HUMANOS / RH', rightX + colWidth / 2, currentY + 5.5, { align: 'center' });

  // Linha de assinatura da Analista
  doc.setDrawColor(71, 85, 105);
  doc.line(rightX + 8, lineYAssinatura, rightX + colWidth - 8, lineYAssinatura);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('ANALISTA DE RECURSOS HUMANOS', rightX + colWidth / 2, currentY + 28, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Visto / Carimbo • Data: ____/____/________',
    rightX + colWidth / 2,
    currentY + 33,
    { align: 'center' }
  );

  // 8. Rodapé Institucional
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
    margin,
    pageHeight - 6
  );
  doc.text(
    'BIG MASTER SUPERMERCADOS • Controle de Patrimônio e Uniformes • Documento Oficial',
    pageWidth - margin,
    pageHeight - 6,
    { align: 'right' }
  );

  return doc;
}

export async function gerarComprovanteUniformeBlob(dadosEntrega, qrDataUrl = null) {
  const doc = await gerarComprovanteUniformePDF(dadosEntrega, qrDataUrl);
  return doc.output('blob');
}
