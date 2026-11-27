// src/utils/gerarComprovanteAtestadoPDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';
import { obterDadosFazenda } from './fazendasData';

/**
 * Gera o Comprovante Oficial de Entrega de Atestado Médico para arquivo do RH e cópia do colaborador
 */
export async function gerarComprovanteAtestadoPDF(atestado, qrDataUrlParam = null) {
  let qrCodeDataUrl = qrDataUrlParam;
  const docId = atestado.id ? `ATEST-${atestado.id}` : `ATEST-${atestado.matricula || 'COLAB'}-${Date.now().toString().slice(-4)}`;

  if (!qrCodeDataUrl) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'rh',
        tipo: 'atestado',
        id: docId,
        numero: docId,
        titulo: `Comprovante de Atestado: ${docId}`,
        subtitulo: `Colaborador: ${atestado.colaboradorNome || atestado.colaborador || '-'} • CID: ${atestado.cid || '-'}`,
        extra: {
          colaborador: atestado.colaboradorNome || atestado.colaborador,
          matricula: atestado.matricula,
          cid: atestado.cid,
          diasAfastamento: atestado.diasAfastamento,
          dataInicio: atestado.dataInicio,
          medico: atestado.nomeMedico,
          crm: atestado.crm,
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para comprovante de atestado:', e);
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

  const filialNome = atestado.fazenda || atestado.filial || 'Fazenda Triunfo';
  const dadosFazenda = obterDadosFazenda(filialNome);
  const nomeEmpresa = dadosFazenda?.nomeFantasia || dadosFazenda?.nome || 'FAZENDA TRIUNFO';

  // 1. Cabeçalho Oficial Big Master com QR Code
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 22, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${String(nomeEmpresa).toUpperCase()} • DEPARTAMENTO DE RECURSOS HUMANOS`, margin + 6, currentY + 6.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text('COMPROVANTE OFICIAL DE ENTREGA E RECEBIMENTO DE ATESTADO MÉDICO', margin + 6, currentY + 12);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(6.8);
  doc.setTextColor(56, 189, 248);
  doc.text(`AUTENTICAÇÃO DIGITAL: ${docId}  |  EMISSÃO: ${dataAtual}`, margin + 6, currentY + 17.5);

  // QR Code de Autenticação Digital na ponta direita
  if (qrCodeDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 22, currentY + 1.5, 19, 19, 1, 1, 'F');
      doc.addImage(qrCodeDataUrl, 'PNG', pageWidth - margin - 21, currentY + 2.5, 17, 17);
    } catch (_) {}
  }

  currentY += 26;

  // 2. Título Central do Documento
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('RECIBO DE ENTREGA DE ATESTADO MÉDICO / DECLARAÇÃO', pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // 3. Tabela de Dados do Colaborador e Empregador
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '1. DADOS DE IDENTIFICAÇÃO DO COLABORADOR E EMPREGADOR',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        },
      ],
    ],
    body: [
      [
        { content: 'Colaborador:', styles: { fontStyle: 'bold', cellWidth: 28 } },
        { content: String(atestado.colaboradorNome || '---').toUpperCase(), styles: { fontStyle: 'bold', cellWidth: 70 } },
        { content: 'Matrícula:', styles: { fontStyle: 'bold', cellWidth: 24 } },
        { content: `#${atestado.colaboradorMatricula || '---'}`, styles: { cellWidth: 'auto' } },
      ],
      [
        { content: 'Cargo / Função:', styles: { fontStyle: 'bold' } },
        { content: [atestado.colaboradorCargo, atestado.colaboradorFuncao].filter(Boolean).join(' • ') || 'Operacional' },
        { content: 'Setor:', styles: { fontStyle: 'bold' } },
        { content: atestado.colaboradorSetor || 'Geral' },
      ],
      [
        { content: 'Unidade / Fazenda:', styles: { fontStyle: 'bold' } },
        { content: dadosFazenda.nomeFantasia || atestado.fazenda || '---' },
        { content: 'CNPJ/CEI:', styles: { fontStyle: 'bold' } },
        { content: dadosFazenda.cnpjCei || '---' },
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 4. Detalhamento do Atestado
  const periodoTexto = atestado.tipoAtestado === 'DIAS'
    ? `Período: ${atestado.dataInicio ? new Date(atestado.dataInicio + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} até ${atestado.dataFim ? new Date(atestado.dataFim + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} (${atestado.diasQtd || 1} dia${(atestado.diasQtd || 1) > 1 ? 's' : ''})`
    : `Data: ${atestado.data ? new Date(atestado.data + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} (Horário: ${atestado.horaInicio || '00:00'} às ${atestado.horaFim || '00:00'})`;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '2. ESPECIFICAÇÕES DO ATESTADO / DECLARAÇÃO APRESENTADA',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        },
      ],
    ],
    body: [
      [
        { content: 'Tipo de Atestado:', styles: { fontStyle: 'bold', cellWidth: 32 } },
        { content: atestado.tipoAtestado === 'DIAS' ? 'Afastamento Integral por Dia(s)' : 'Declaração Parcial de Horas', styles: { fontStyle: 'bold', cellWidth: 66 } },
        { content: 'Duração / Abono:', styles: { fontStyle: 'bold', cellWidth: 30 } },
        { content: atestado.tipoAtestado === 'DIAS' ? `${atestado.diasQtd || 1} dia(s)` : `${atestado.horasAbonadas || '---'} horas`, styles: { cellWidth: 'auto', fontStyle: 'bold' } },
      ],
      [
        { content: 'Período Abonado:', styles: { fontStyle: 'bold' } },
        { content: periodoTexto, colSpan: 3, styles: { fontStyle: 'bold', textColor: [2, 132, 199] } },
      ],
      [
        { content: 'Médico / Profissional:', styles: { fontStyle: 'bold' } },
        { content: atestado.medicoNome || 'Não especificado' },
        { content: 'CRM / CRO / Registro:', styles: { fontStyle: 'bold' } },
        { content: atestado.crmCro || '---' },
      ],
      [
        { content: 'Motivo / Diagnóstico:', styles: { fontStyle: 'bold' } },
        { content: atestado.motivo || 'Consulta / Tratamento de Saúde' },
        { content: 'Código CID-10:', styles: { fontStyle: 'bold' } },
        { content: atestado.cid || 'Não informado (Sigilo Médico)' },
      ],
      [
        { content: 'Estabelecimento de Saúde:', styles: { fontStyle: 'bold' } },
        { content: atestado.instituicao || 'Posto de Saúde / Hospital / Clínica', colSpan: 3 },
      ],
      [
        { content: 'Observações do RH:', styles: { fontStyle: 'bold' } },
        { content: atestado.observacoes || 'Atestado entregue dentro do prazo legal e lançado na Folha de Ponto.', colSpan: 3 },
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // 5. Termo de Declaração e Recebimento
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  const textoDeclaracao =
    'Declaro que entreguei ao Departamento de Recursos Humanos o documento original de atestado médico/declaração supramencionada, ' +
    'com as devidas informações de atendimento e afastamento, ciente de que as informações prestadas são verídicas e inseridas ' +
    'no sistema de frequência e folha ponto da empresa para os devidos fins legais (Art. 473 da CLT).';
  doc.text(textoDeclaracao, margin, currentY, { maxWidth: contentWidth, align: 'justify' });

  currentY += 18;

  // 6. Bloco de Assinaturas
  const colW = (contentWidth - 16) / 2;

  // Assinatura do Colaborador
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.line(margin, currentY, margin + colW, currentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('ASSINATURA DO COLABORADOR', margin + colW / 2, currentY + 3.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(String(atestado.colaboradorNome || 'Colaborador').toUpperCase(), margin + colW / 2, currentY + 7.5, { align: 'center', maxWidth: colW - 4 });
  doc.text(`CPF: ${atestado.colaboradorCpf || '---'} • Matrícula: #${atestado.colaboradorMatricula || '---'}`, margin + colW / 2, currentY + 11, { align: 'center' });

  // Assinatura do RH
  const col2X = margin + colW + 16;
  doc.line(col2X, currentY, col2X + colW, currentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('RECURSOS HUMANOS / RECEBIDO POR', col2X + colW / 2, currentY + 3.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(atestado.criadoPor || 'Gestão de RH', col2X + colW / 2, currentY + 7.5, { align: 'center', maxWidth: colW - 4 });
  doc.text(`Data do Recebimento: ${new Date().toLocaleDateString('pt-BR')}`, col2X + colW / 2, currentY + 11, { align: 'center' });

  // Salva o PDF
  const nomeArquivo = `Comprovante_Atestado_${String(atestado.colaboradorNome || 'Colaborador').replace(/\s+/g, '_')}_${atestado.dataInicio || atestado.data || 'Data'}.pdf`;
  doc.save(nomeArquivo);
}
