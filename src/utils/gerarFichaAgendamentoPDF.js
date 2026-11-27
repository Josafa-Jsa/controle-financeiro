// src/utils/gerarFichaAgendamentoPDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { getUser } from '../auth/auth.js';

/**
 * Constrói o documento jsPDF da Ficha Oficial de Agendamento
 */
export async function construirDocumentoFichaAgendamento(agendamento, qrDataUrlParam = null) {
  let qrCodeDataUrl = qrDataUrlParam;
  const protocolo = agendamento.protocolo || `#AGD-${agendamento.id || '000000'}`;

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'agendamento',
        tipo: 'ficha',
        id: protocolo,
        numero: protocolo,
        titulo: `Ficha Oficial de Agendamento: ${protocolo}`,
        subtitulo: `${agendamento.clienteNome || 'Cliente'} • ${agendamento.servicoTipo || 'Atendimento'}`,
        extra: {
          protocolo,
          cliente: agendamento.clienteNome,
          telefone: agendamento.clienteTelefone,
          servico: agendamento.servicoTipo,
          filial: agendamento.filial,
          data: agendamento.dataAgendamento,
          horario: agendamento.horario,
          status: agendamento.status,
          responsavel: agendamento.tecnicoResponsavel,
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para ficha de agendamento:', e);
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm
  let currentY = 12;

  const nomeEmpresa = agendamento.empresa || 'BIG MASTER SUPERMERCADOS';

  // 1. Cabeçalho Oficial com QR Code Otimizado
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 25, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${String(nomeEmpresa).toUpperCase()} • GESTÃO DE AGENDAMENTOS`, margin + 6, currentY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('ORDEM E FICHA OFICIAL DE AGENDAMENTO TÉCNICO & ATENDIMENTO', margin + 6, currentY + 13);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(56, 189, 248);
  doc.text(`PROTOCOLO: ${protocolo}  |  EMISSÃO: ${dataAtual}`, margin + 6, currentY + 20);

  // QR Code na ponta direita com moldura branca compacta (21x21mm)
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 23, currentY + 2, 21, 21, 1.5, 1.5, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 22, currentY + 3, 19, 19);
    } catch (_) {}
  }

  currentY += 30;

  // 2. Título Central do Documento
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('COMPROVANTE OFICIAL DE AGENDAMENTO', pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // Formatação de data
  const formatDateBR = (iso) => {
    if (!iso) return '-';
    try {
      const [ano, mes, dia] = iso.slice(0, 10).split('-');
      return `${dia}/${mes}/${ano}`;
    } catch {
      return iso;
    }
  };

  const dataFmt = formatDateBR(agendamento.dataAgendamento);

  // 3. Tabela 1: Qualificação e Dados Principais do Atendimento
  // Colunas: Label (38mm) + Valor (55mm) + Label (35mm) + Valor (58mm) = 186mm
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '1. INFORMAÇÕES GERAIS DO AGENDAMENTO',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        },
      ],
    ],
    body: [
      [
        { content: 'Protocolo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: protocolo, styles: { textColor: [2, 132, 199], fontStyle: 'bold', fontSize: 9 } },
        { content: 'Status:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.status || 'Agendado').toUpperCase(), styles: { textColor: agendamento.status === 'Concluído' ? [16, 185, 129] : [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
      ],
      [
        { content: 'Cliente / Solicitante:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.clienteNome || '-').toUpperCase(), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 } },
        { content: 'Telefone / Contato:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.clienteTelefone || '-'), styles: { textColor: [15, 23, 42], fontSize: 8.5 } },
      ],
      [
        { content: 'Serviço Solicitado:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.servicoTipo || '-'), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
        { content: 'Filial / Unidade:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.filial || 'Filial 1'), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
      ],
      [
        { content: 'Data & Horário:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: `${dataFmt} às ${agendamento.horario || '09:00'} (${agendamento.turno || 'Manhã'})`, styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
        { content: 'Responsável:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.tecnicoResponsavel || 'Técnico JSA'), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
      ],
      ...(agendamento.endereco ? [
        [
          { content: 'Endereço / Setor:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
          { content: String(agendamento.endereco), colSpan: 3, styles: { textColor: [15, 23, 42], fontSize: 8.5 } },
        ]
      ] : []),
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: { top: 2.6, bottom: 2.6, left: 2.5, right: 2.5 },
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

  // 4. Tabela 2: Especificações Técnicas e Recrutamento
  const temCargo = Boolean(agendamento.cargoPretendido || agendamento.setorPretendido);
  const temObs = Boolean(agendamento.observacoes && agendamento.observacoes.trim());

  if (temCargo || temObs) {
    const bodyEspecificacoes = [];

    if (temCargo) {
      bodyEspecificacoes.push([
        { content: 'Cargo Pretendido:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.cargoPretendido || '-'), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
        { content: 'Setor / Departamento:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.setorPretendido || '-'), styles: { textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 } },
      ]);
    }

    if (temObs) {
      bodyEspecificacoes.push([
        { content: 'Observações:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], fontSize: 8.5 } },
        { content: String(agendamento.observacoes), colSpan: 3, styles: { textColor: [30, 41, 59], fontSize: 8.2 } },
      ]);
    }

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      theme: 'grid',
      head: [
        [
          {
            content: '2. ESPECIFICAÇÕES DO ATENDIMENTO & OBSERVAÇÕES',
            colSpan: 4,
            styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
          },
        ],
      ],
      body: bodyEspecificacoes,
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 2.6, bottom: 2.6, left: 2.5, right: 2.5 },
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
  }

  // 5. Bloco de Diretrizes & Instruções
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, contentWidth, 27, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 83, 9);
  doc.text('INSTRUÇÕES IMPORTANTES PARA O ATENDIMENTO:', margin + 4, currentY + 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  const instrucoes = [
    '1. Favor comparecer com antecedência mínima de 10 minutos no local e endereço acima indicados.',
    '2. Apresentar documento oficial de identificação com foto (RG, CNH ou Carteira de Trabalho Digital).',
    '3. Caso necessite remarcar o atendimento, comunicar com no mínimo 2 horas de antecedência pelo canal oficial de WhatsApp.',
    '4. Documento gerado e validado eletronicamente pelo Sistema de Gestão Big Master.',
  ];

  let lineY = currentY + 9;
  instrucoes.forEach((txt) => {
    doc.text(txt, margin + 4, lineY);
    lineY += 4.5;
  });

  currentY += 32;

  // 6. Bloco de Assinaturas Lado a Lado
  const colGap = 6;
  const colWidth = (contentWidth - colGap) / 2;
  const leftX = margin;
  const rightX = margin + colWidth + colGap;
  const boxHeight = 36;

  // Caixa 1: Assinatura do Solicitante / Cliente / Candidato
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(leftX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('SOLICITANTE / CLIENTE / CANDIDATO', leftX + colWidth / 2, currentY + 5.5, { align: 'center' });

  const lineYAssinatura = currentY + 22;
  doc.setDrawColor(71, 85, 105);
  doc.line(leftX + 8, lineYAssinatura, leftX + colWidth - 8, lineYAssinatura);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(String(agendamento.clienteNome || 'Assinatura do Solicitante').toUpperCase(), leftX + colWidth / 2, currentY + 26.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Data: ____/____/________`, leftX + colWidth / 2, currentY + 31, { align: 'center' });

  // Caixa 2: Assinatura do Responsável Técnico / Atendente
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(rightX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('RESPONSÁVEL PELO ATENDIMENTO / RH', rightX + colWidth / 2, currentY + 5.5, { align: 'center' });

  doc.setDrawColor(71, 85, 105);
  doc.line(rightX + 8, lineYAssinatura, rightX + colWidth - 8, lineYAssinatura);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(String(agendamento.tecnicoResponsavel || 'Atendente Big Master').toUpperCase(), rightX + colWidth / 2, currentY + 26.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Visto / Carimbo • Data: ____/____/________`, rightX + colWidth / 2, currentY + 31, { align: 'center' });

  // 7. Rodapé Institucional em Todas as Páginas
  const totalPages = doc.internal.getNumberOfPages();
  const nomeUsuario = agendamento?.usuarioEmissor || (() => {
    try {
      const u = getUser();
      return u?.nome || u?.nomeCompleto || u?.name || u?.username || 'JSA Admin';
    } catch (_) {
      return 'JSA Admin';
    }
  })();
  const textoDireito = `Documento emitido em 17 de Novembro de 2026, por ${nomeUsuario}`;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);

    // Lado esquerdo: Copyright
    doc.text(
      'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
      margin,
      pageHeight - 6
    );

    // Lado direito: Documento emitido em...
    doc.text(
      textoDireito,
      pageWidth - margin,
      pageHeight - 6,
      { align: 'right' }
    );
  }

  return doc;
}

/**
 * Retorna o Blob do PDF da ficha para visualização nativa em modal/iframe
 */
export async function gerarFichaAgendamentoBlob(agendamento, qrDataUrl = null) {
  const doc = await construirDocumentoFichaAgendamento(agendamento, qrDataUrl);
  return doc.output('blob');
}

/**
 * Faz o download direto do PDF da Ficha
 */
export async function gerarFichaAgendamentoPDF(agendamento, qrDataUrl = null) {
  const doc = await construirDocumentoFichaAgendamento(agendamento, qrDataUrl);
  const protocolo = (agendamento.protocolo || 'agendamento').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Ficha_Agendamento_${protocolo}.pdf`);
}

