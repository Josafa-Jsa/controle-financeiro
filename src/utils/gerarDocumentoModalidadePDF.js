// src/utils/gerarDocumentoModalidadePDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { obterDadosFazenda } from './fazendasData';

/**
 * Gera Documento Formal em PDF para Advertência, Suspensão, Aviso Prévio e Desligamento
 */
export function gerarDocumentoModalidadePDF(modalidadeData) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let currentY = 12;

  const filialNome = modalidadeData.fazenda || modalidadeData.filial || 'Fazenda Triunfo';
  const dadosFazenda = obterDadosFazenda(filialNome);
  const nomeEmpresa = dadosFazenda?.nomeFantasia || dadosFazenda?.nome || 'FAZENDA TRIUNFO';

  // Configurações por tipo de modalidade
  let tituloDoc = '';
  let subtituloDoc = '';
  let tagColor = [225, 29, 72]; // Rose/Vermelho

  switch (modalidadeData.modalidade) {
    case 'ADVERTENCIA':
      tituloDoc = 'TERMO DE ADVERTÊNCIA DISCIPLINAR';
      subtituloDoc = 'MEDIDA DISCIPLINAR ORIENTATIVA - REGIME CLT (ART. 482)';
      tagColor = [217, 119, 6]; // Âmbar
      break;
    case 'SUSPENSAO':
      tituloDoc = 'NOTIFICAÇÃO DE SUSPENSÃO DISCIPLINAR';
      subtituloDoc = 'MEDIDA DISCIPLINAR COM PREJUÍZO DE REMUNERAÇÃO - CLT (ART. 474 E 482)';
      tagColor = [225, 29, 72]; // Carmim
      break;
    case 'AVISO_PREVIO':
      tituloDoc = 'COMUNICAÇÃO FORMAL DE AVISO PRÉVIO';
      subtituloDoc = 'COMUNICAÇÃO DE RESCISÃO CONTRATUAL - LEI Nº 12.506/2011 E ART. 487 CLT';
      tagColor = [2, 132, 199]; // Azul
      break;
    case 'DESLIGAMENTO':
      tituloDoc = 'NOTIFICAÇÃO DE DESLIGAMENTO / RESCISÃO CONTRATUAL';
      subtituloDoc = 'ENCERRAMENTO DE CONTRATO DE TRABALHO - CONSOLIDAÇÃO DAS LEIS DO TRABALHO';
      tagColor = [100, 116, 139]; // Slate
      break;
    default:
      tituloDoc = 'TERMO DE OCORRÊNCIA E REGISTRO CONTRATUAL';
      subtituloDoc = 'DEPARTAMENTO DE RECURSOS HUMANOS';
  }

  // 1. Cabeçalho Oficial
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.roundedRect(margin, currentY, contentWidth, 18, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`${String(nomeEmpresa).toUpperCase()} • GESTÃO DE RECURSOS HUMANOS`, margin + 6, currentY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(subtituloDoc, margin + 6, currentY + 13);

  const dataAtual = new Date().toLocaleString('pt-BR');
  doc.setFontSize(7.2);
  doc.setTextColor(148, 163, 184);
  doc.text(`Emissão: ${dataAtual}`, pageWidth - margin - 6, currentY + 10, { align: 'right' });

  currentY += 23;

  // 2. Título Central
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(tituloDoc, pageWidth / 2, currentY, { align: 'center' });
  currentY += 6;

  // 3. Tabela de Dados do Colaborador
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
        { content: String(modalidadeData.colaboradorNome || '---').toUpperCase(), styles: { fontStyle: 'bold', cellWidth: 70 } },
        { content: 'Matrícula:', styles: { fontStyle: 'bold', cellWidth: 24 } },
        { content: `#${modalidadeData.colaboradorMatricula || '---'}`, styles: { cellWidth: 'auto' } },
      ],
      [
        { content: 'Cargo / Função:', styles: { fontStyle: 'bold' } },
        { content: [modalidadeData.colaboradorCargo, modalidadeData.colaboradorFuncao].filter(Boolean).join(' • ') || 'Operacional' },
        { content: 'Setor:', styles: { fontStyle: 'bold' } },
        { content: modalidadeData.colaboradorSetor || 'Geral' },
      ],
      [
        { content: 'Fazenda / Empregador:', styles: { fontStyle: 'bold' } },
        { content: dadosFazenda.nomeFantasia || modalidadeData.fazenda || '---' },
        { content: 'CNPJ/CEI:', styles: { fontStyle: 'bold' } },
        { content: dadosFazenda.cnpjCei || '---' },
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
  });

  currentY = doc.lastAutoTable.finalY + 5;

  // 4. Detalhamento Específico da Modalidade
  const especificacoesBody = [];

  if (modalidadeData.modalidade === 'ADVERTENCIA') {
    especificacoesBody.push([
      { content: 'Modalidade:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: modalidadeData.tipoAdvertencia || 'Advertência Escrita', styles: { fontStyle: 'bold', cellWidth: 66, textColor: [217, 119, 6] } },
      { content: 'Data da Ocorrência:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: modalidadeData.dataEvento ? new Date(modalidadeData.dataEvento + 'T00:00:00').toLocaleDateString('pt-BR') : '---' },
    ]);
    especificacoesBody.push([
      { content: 'Motivo / Falta:', styles: { fontStyle: 'bold' } },
      { content: modalidadeData.motivo || 'Descumprimento de Normas Internas', colSpan: 3, styles: { fontStyle: 'bold' } },
    ]);
    if (modalidadeData.fundamentacaoCLT) {
      especificacoesBody.push([
        { content: 'Enquadramento CLT:', styles: { fontStyle: 'bold' } },
        { content: modalidadeData.fundamentacaoCLT, colSpan: 3 },
      ]);
    }
  } else if (modalidadeData.modalidade === 'SUSPENSAO') {
    especificacoesBody.push([
      { content: 'Modalidade:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: 'Suspensão Disciplinar', styles: { fontStyle: 'bold', cellWidth: 66, textColor: [225, 29, 72] } },
      { content: 'Duração da Medida:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: `${modalidadeData.diasSuspensao || 1} dia(s) consecutivo(s)`, styles: { fontStyle: 'bold' } },
    ]);
    especificacoesBody.push([
      { content: 'Período de Afastamento:', styles: { fontStyle: 'bold' } },
      {
        content: `Início em ${modalidadeData.dataInicio ? new Date(modalidadeData.dataInicio + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} e Retorno previsto para ${modalidadeData.dataRetorno ? new Date(modalidadeData.dataRetorno + 'T00:00:00').toLocaleDateString('pt-BR') : '---'}`,
        colSpan: 3,
        styles: { fontStyle: 'bold', textColor: [180, 83, 9] },
      },
    ]);
    especificacoesBody.push([
      { content: 'Motivo da Suspensão:', styles: { fontStyle: 'bold' } },
      { content: modalidadeData.motivo || 'Reincidência / Falta Grave', colSpan: 3, styles: { fontStyle: 'bold' } },
    ]);
  } else if (modalidadeData.modalidade === 'AVISO_PREVIO') {
    especificacoesBody.push([
      { content: 'Modalidade:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: `Aviso Prévio (${modalidadeData.tipoAviso || 'Trabalhado'})`, styles: { fontStyle: 'bold', cellWidth: 66, textColor: [2, 132, 199] } },
      { content: 'Data da Notificação:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: modalidadeData.dataNotificacao ? new Date(modalidadeData.dataNotificacao + 'T00:00:00').toLocaleDateString('pt-BR') : '---' },
    ]);
    especificacoesBody.push([
      { content: 'Período do Aviso:', styles: { fontStyle: 'bold' } },
      {
        content: `De ${modalidadeData.dataInicioAviso ? new Date(modalidadeData.dataInicioAviso + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} até ${modalidadeData.dataFimAviso ? new Date(modalidadeData.dataFimAviso + 'T00:00:00').toLocaleDateString('pt-BR') : '---'} (${modalidadeData.diasAviso || 30} dias)`,
        colSpan: 3,
        styles: { fontStyle: 'bold' },
      },
    ]);
    if (modalidadeData.opcaoReducao) {
      especificacoesBody.push([
        { content: 'Opção do Colaborador:', styles: { fontStyle: 'bold' } },
        { content: modalidadeData.opcaoReducao, colSpan: 3, styles: { fontStyle: 'bold' } },
      ]);
    }
  } else if (modalidadeData.modalidade === 'DESLIGAMENTO') {
    especificacoesBody.push([
      { content: 'Tipo de Rescisão:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: modalidadeData.tipoDesligamento || 'Demissão Sem Justa Causa', styles: { fontStyle: 'bold', cellWidth: 66, textColor: [225, 29, 72] } },
      { content: 'Data de Desligamento:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: modalidadeData.dataDesligamento ? new Date(modalidadeData.dataDesligamento + 'T00:00:00').toLocaleDateString('pt-BR') : '---', styles: { fontStyle: 'bold' } },
    ]);
    especificacoesBody.push([
      { content: 'Motivo / Justificativa:', styles: { fontStyle: 'bold' } },
      { content: modalidadeData.motivo || 'Término de Vínculo Empregatício', colSpan: 3 },
    ]);
  }

  // Descrição do Fato / Observações
  especificacoesBody.push([
    { content: 'Descrição dos Fatos / Detalhes:', styles: { fontStyle: 'bold' } },
    { content: modalidadeData.descricao || modalidadeData.observacoes || 'Conforme apurado internamente pelo Recursos Humanos e Liderança imediata.', colSpan: 3 },
  ]);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [
      [
        {
          content: '2. CARACTERIZAÇÃO DA MEDIDA / MODALIDADE CONTRATUAL',
          colSpan: 4,
          styles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        },
      ],
    ],
    body: especificacoesBody,
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
  });

  currentY = doc.lastAutoTable.finalY + 6;

  // 5. Termo Legal de Ciência
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  const textoCiente =
    'Declaro ter tomado conhecimento e recebido a segunda via deste documento, estando ciente dos seus termos, datas e consequências ' +
    'disciplinares e legais previstas na Consolidação das Leis do Trabalho (CLT) e no Regulamento Interno da Empresa.';
  doc.text(textoCiente, margin, currentY, { maxWidth: contentWidth, align: 'justify' });

  currentY += 16;

  // 6. Bloco de Assinaturas (Empregado e Empregador)
  const colW = (contentWidth - 16) / 2;

  // Assinatura do Colaborador
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.line(margin, currentY, margin + colW, currentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('CIÊNCIA DO EMPREGADO', margin + colW / 2, currentY + 3.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(String(modalidadeData.colaboradorNome || 'Colaborador').toUpperCase(), margin + colW / 2, currentY + 7.5, { align: 'center', maxWidth: colW - 4 });
  doc.text(`CPF: ${modalidadeData.colaboradorCpf || '---'} • Matrícula: #${modalidadeData.colaboradorMatricula || '---'}`, margin + colW / 2, currentY + 11, { align: 'center' });

  // Assinatura da Empresa / RH
  const col2X = margin + colW + 16;
  doc.line(col2X, currentY, col2X + colW, currentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text(`${dadosFazenda.nomeFantasia.toUpperCase()} / GESTÃO DE RH`, col2X + colW / 2, currentY + 3.8, { align: 'center', maxWidth: colW - 4 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(modalidadeData.criadoPor || 'Departamento Pessoal', col2X + colW / 2, currentY + 7.5, { align: 'center', maxWidth: colW - 4 });
  doc.text(`Data: _____ / _____ / _________`, col2X + colW / 2, currentY + 11, { align: 'center' });

  currentY += 19;

  // 7. Testemunhas (Caso de recusa ou formalidade legal)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('TESTEMUNHAS (Em caso de recusa na assinatura ou formalidade):', margin, currentY);

  currentY += 8;
  const colTestW = (contentWidth - 16) / 2;

  doc.line(margin, currentY, margin + colTestW, currentY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(71, 85, 105);
  doc.text('1ª Testemunha: Nome / CPF / Assinatura', margin + colTestW / 2, currentY + 3.5, { align: 'center' });

  const colTest2X = margin + colTestW + 16;
  doc.line(colTest2X, currentY, colTest2X + colTestW, currentY);
  doc.text('2ª Testemunha: Nome / CPF / Assinatura', colTest2X + colTestW / 2, currentY + 3.5, { align: 'center' });

  // Salva o PDF
  const nomeArquivo = `${modalidadeData.modalidade}_${String(modalidadeData.colaboradorNome || 'Colaborador').replace(/\s+/g, '_')}_${modalidadeData.dataEvento || 'Data'}.pdf`;
  doc.save(nomeArquivo);
}
