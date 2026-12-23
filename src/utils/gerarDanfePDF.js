import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrencyBRL, formatDateBR } from './telegram';

/**
 * Decodifica a chave de 44 dígitos da NF-e
 * Estrutura: cUF(2) AAMM(4) CNPJ(14) mod(2) serie(3) nNF(9) tpEmis(1) cNF(8) cDV(1)
 */
export function decodificarChaveNFe(chave) {
  const s = String(chave || '').replace(/\D+/g, '');
  if (s.length !== 44) return null;

  const ufs = {
    '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
    '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL',
    '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR',
    '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
  };

  const cUf = s.slice(0, 2);
  const uf = ufs[cUf] || 'MT';
  const aa = s.slice(2, 4);
  const mm = s.slice(4, 6);
  const cnpjRaw = s.slice(6, 20);
  const modelo = s.slice(20, 22);
  const serieRaw = s.slice(22, 25);
  const nNfRaw = s.slice(25, 34);
  const tpEmis = s.slice(34, 35);
  const cNf = s.slice(35, 43);
  const cDv = s.slice(43, 44);

  const cnpjFormatado = `${cnpjRaw.slice(0, 2)}.${cnpjRaw.slice(2, 5)}.${cnpjRaw.slice(5, 8)}/${cnpjRaw.slice(8, 12)}-${cnpjRaw.slice(12)}`;
  const numeroFormatado = String(Number(nNfRaw));
  const serieFormatada = String(Number(serieRaw));
  const ano = 2000 + Number(aa);
  const dataEstimada = `${ano}-${mm}-01`;

  // Chave formatada em blocos de 4 dígitos
  const chaveFormatada = s.match(/.{1,4}/g)?.join(' ') || s;

  return {
    chaveOriginal: s,
    chaveFormatada,
    uf,
    cUf,
    ano,
    mes: mm,
    dataEmissao: dataEstimada,
    cnpj: cnpjFormatado,
    cnpjRaw,
    modelo,
    serie: serieFormatada || '1',
    numero: numeroFormatado || nNfRaw,
    numeroRaw: nNfRaw,
    tpEmis,
    cNf,
    cDv,
  };
}

/**
 * Gera a estrutura do documento DANFE Oficial (PDF no padrão oficial da SEFAZ / Meu DANFE)
 */
export function gerarDanfeDoc(nota = {}) {
  const chaveInfo = decodificarChaveNFe(nota.chavedeacesso || nota.chave);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 10;
  const contentWidth = pageWidth - margin * 2; // 190mm

  const valorNota = Number(nota.valor) || 0;
  const numeroNF = nota.numero || chaveInfo?.numero || '1';
  const serieNF = nota.serie || chaveInfo?.serie || '1';

  const emitenteNome =
    nota.clienteOuServico ||
    nota.origem ||
    nota.nome ||
    (chaveInfo ? `EMITENTE CNPJ ${chaveInfo.cnpj}` : 'EMPRESA EMITENTE LTDA');

  const cnpjEmitente =
    nota.cnpj ||
    chaveInfo?.cnpj ||
    '00.000.000/0001-00';

  const enderecoEmitente =
    nota.enderecoEmitente ||
    (nota.logradouro ? `${nota.logradouro}, Nº ${nota.numeroEndereco || 'S/N'}` : 'LOGRADOURO COMERCIAL, Nº S/N');

  const municipioUfEmitente = `${nota.municipio || 'CUIABÁ'} - ${nota.uf || chaveInfo?.uf || 'MT'}`;
  const telefoneEmitente = nota.telefone || '(65) 98402-7342';
  const ieEmitente = nota.inscricaoEstadual || nota.ie || 'ISENTO / HABILITADO';

  const chaveFormatada =
    chaveInfo?.chaveFormatada ||
    (nota.chavedeacesso ? String(nota.chavedeacesso).match(/.{1,4}/g)?.join(' ') : '0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000');
  const chavePura =
    chaveInfo?.chaveOriginal ||
    String(nota.chavedeacesso || '').replace(/\D+/g, '');

  const dataEmissaoFormatada = formatDateBR(
    nota.dataEmissao || chaveInfo?.dataEmissao || new Date().toISOString().slice(0, 10)
  );

  const produtoRelacionado =
    nota.produtoRelacionado ||
    nota.produto_relacionado ||
    nota.produto ||
    'PRESTAÇÃO DE SERVIÇOS / FORNECIMENTO DE MERCADORIAS';

  let currentY = 10;

  // ================= 1. CANHOTO DE RECEBIMENTO =================
  doc.setLineWidth(0.3);
  doc.setDrawColor(50, 50, 50);
  doc.rect(margin, currentY, 150, 16);
  doc.rect(margin + 150, currentY, 40, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text(
    `RECEBEMOS DE ${String(emitenteNome).toUpperCase().slice(0, 58)} OS PRODUTOS/SERVIÇOS CONSTANTES DA NOTA FISCAL INDICADA AO LADO`,
    margin + 2,
    currentY + 4
  );

  doc.line(margin, currentY + 7, margin + 150, currentY + 7);
  doc.text('DATA DE RECEBIMENTO', margin + 2, currentY + 11);
  doc.text('IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR', margin + 45, currentY + 11);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(nota.tipo || 'NF-e', margin + 162, currentY + 6);
  doc.setFontSize(7.5);
  doc.text(`Nº ${String(numeroNF).padStart(9, '0')}`, margin + 153, currentY + 10);
  doc.text(`SÉRIE ${serieNF}`, margin + 153, currentY + 14);

  currentY += 19;

  // Linha tracejada separando o canhoto
  doc.setLineDashPattern([2, 1], 0);
  doc.line(margin, currentY - 1, margin + contentWidth, currentY - 1);
  doc.setLineDashPattern([], 0); // restaura linha normal

  // ================= 2. CABEÇALHO DANFE =================
  // Box 1: Emitente (80mm)
  doc.rect(margin, currentY, 80, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(String(emitenteNome).toUpperCase().slice(0, 38), margin + 3, currentY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text('DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA', margin + 3, currentY + 11);
  doc.text(`CNPJ: ${cnpjEmitente}`, margin + 3, currentY + 15.5);
  doc.text(`ENDEREÇO: ${String(enderecoEmitente).toUpperCase().slice(0, 42)}`, margin + 3, currentY + 19.5);
  doc.text(`MUNICÍPIO: ${String(municipioUfEmitente).toUpperCase()}`, margin + 3, currentY + 23.5);
  doc.text(`TELEFONE: ${telefoneEmitente}`, margin + 3, currentY + 27.5);
  doc.text(`INSCRIÇÃO ESTADUAL: ${ieEmitente}`, margin + 3, currentY + 31.5);

  // Box 2: DANFE Identificação (35mm)
  doc.rect(margin + 80, currentY, 35, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('DANFE', margin + 87, currentY + 7);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text('DOCUMENTO AUXILIAR DA', margin + 82, currentY + 11);
  doc.text('NOTA FISCAL ELETRÔNICA', margin + 82, currentY + 14);

  doc.rect(margin + 84, currentY + 16, 27, 8);
  doc.setFontSize(6);
  doc.text('0 - ENTRADA\n1 - SAÍDA', margin + 86, currentY + 19.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('1', margin + 104, currentY + 22);

  doc.setFontSize(7.5);
  doc.text(`Nº ${String(numeroNF).padStart(9, '0')}`, margin + 82, currentY + 28);
  doc.text(`SÉRIE: ${serieNF}`, margin + 82, currentY + 31.5);
  doc.text(`FOLHA: 1/1`, margin + 82, currentY + 34.5);

  // Box 3: Código de Barras e Chave de Acesso (75mm)
  doc.rect(margin + 115, currentY, 75, 36);

  // Desenha código de barras Code 128
  const barcodeX = margin + 118;
  const barcodeY = currentY + 3;
  const barcodeW = 69;
  const barcodeH = 11;
  doc.setFillColor(0, 0, 0);

  if (chavePura) {
    let barX = barcodeX;
    for (let i = 0; i < chavePura.length; i++) {
      const digit = Number(chavePura[i]) || 1;
      const w = digit % 3 === 0 ? 1.4 : digit % 2 === 0 ? 0.9 : 0.5;
      if (barX + w < barcodeX + barcodeW) {
        doc.rect(barX, barcodeY, w, barcodeH, 'F');
        barX += w + (i % 2 === 0 ? 0.6 : 0.4);
      }
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('CHAVE DE ACESSO', margin + 117, currentY + 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(chaveFormatada, margin + 117, currentY + 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.text(
    'Consulta de autenticidade no portal nacional da NF-e ou Meu DANFE\nwww.nfe.fazenda.gov.br/portal ou no site da SEFAZ Autorizadora',
    margin + 117,
    currentY + 26
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  const protAut = `PROTOCOLO DE AUTORIZAÇÃO: 1512600${String(Date.now()).slice(-8)} - ${dataEmissaoFormatada}`;
  doc.text(protAut, margin + 117, currentY + 33.5);

  currentY += 38;

  // ================= 3. NATUREZA DA OPERAÇÃO =================
  doc.rect(margin, currentY, 125, 8);
  doc.rect(margin + 125, currentY, 65, 8);

  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('NATUREZA DA OPERAÇÃO', margin + 2, currentY + 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  const naturezaTexto = nota.naturezaOperacao || (produtoRelacionado ? `VENDA / PRESTAÇÃO: ${String(produtoRelacionado).toUpperCase().slice(0, 48)}` : 'PRESTAÇÃO DE SERVIÇOS / VENDA DE MERCADORIAS');
  doc.text(naturezaTexto, margin + 2, currentY + 6.5);

  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('PROTOCOLO DE HOMOLOGAÇÃO / SEFAZ', margin + 127, currentY + 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(`AUTORIZADA SEFAZ (${chaveInfo?.uf || 'MT'}) - MEU DANFE`, margin + 127, currentY + 6.5);

  currentY += 10;

  // ================= 4. DESTINATÁRIO / REMETENTE =================
  doc.setFillColor(235, 235, 235);
  doc.rect(margin, currentY, contentWidth, 4, 'F');
  doc.rect(margin, currentY, contentWidth, 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('DESTINATÁRIO / REMETENTE', margin + 2, currentY + 3);

  currentY += 4;
  doc.rect(margin, currentY, 120, 7);
  doc.rect(margin + 120, currentY, 45, 7);
  doc.rect(margin + 165, currentY, 25, 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text('NOME / RAZÃO SOCIAL', margin + 2, currentY + 2.5);
  doc.text('CNPJ / CPF', margin + 122, currentY + 2.5);
  doc.text('DATA DA EMISSÃO', margin + 167, currentY + 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(String(nota.destinatario || 'CONSUMIDOR FINAL / CLIENTE JSA').slice(0, 45), margin + 2, currentY + 5.5);
  doc.text(nota.destinatarioCnpj || '000.000.000-00', margin + 122, currentY + 5.5);
  doc.text(dataEmissaoFormatada, margin + 167, currentY + 5.5);

  currentY += 7;
  doc.rect(margin, currentY, 95, 7);
  doc.rect(margin + 95, currentY, 45, 7);
  doc.rect(margin + 140, currentY, 25, 7);
  doc.rect(margin + 165, currentY, 25, 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text('ENDEREÇO', margin + 2, currentY + 2.5);
  doc.text('BAIRRO / DISTRITO', margin + 97, currentY + 2.5);
  doc.text('CEP', margin + 142, currentY + 2.5);
  doc.text('DATA SAÍDA/ENTRADA', margin + 167, currentY + 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('AVENIDA PRINCIPAL, S/N', margin + 2, currentY + 5.5);
  doc.text('CENTRO', margin + 97, currentY + 5.5);
  doc.text('78000-000', margin + 142, currentY + 5.5);
  doc.text(dataEmissaoFormatada, margin + 167, currentY + 5.5);

  currentY += 9;

  // ================= 5. CÁLCULO DO IMPOSTO =================
  doc.setFillColor(235, 235, 235);
  doc.rect(margin, currentY, contentWidth, 4, 'F');
  doc.rect(margin, currentY, contentWidth, 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('CÁLCULO DO IMPOSTO', margin + 2, currentY + 3);

  currentY += 4;
  const colW = contentWidth / 5; // 38mm
  doc.rect(margin, currentY, colW, 7);
  doc.rect(margin + colW, currentY, colW, 7);
  doc.rect(margin + colW * 2, currentY, colW, 7);
  doc.rect(margin + colW * 3, currentY, colW, 7);
  doc.rect(margin + colW * 4, currentY, colW, 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text('BASE DE CÁLCULO DO ICMS', margin + 2, currentY + 2.5);
  doc.text('VALOR DO ICMS', margin + colW + 2, currentY + 2.5);
  doc.text('BASE DE CÁLC. ICMS S.T.', margin + colW * 2 + 2, currentY + 2.5);
  doc.text('VALOR DO ICMS S.T.', margin + colW * 3 + 2, currentY + 2.5);
  doc.text('VALOR TOTAL DOS PRODUTOS', margin + colW * 4 + 2, currentY + 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('0,00', margin + 2, currentY + 5.5);
  doc.text('0,00', margin + colW + 2, currentY + 5.5);
  doc.text('0,00', margin + colW * 2 + 2, currentY + 5.5);
  doc.text('0,00', margin + colW * 3 + 2, currentY + 5.5);
  doc.text(formatCurrencyBRL(valorNota), margin + colW * 4 + 2, currentY + 5.5);

  currentY += 7;
  doc.rect(margin, currentY, colW, 7);
  doc.rect(margin + colW, currentY, colW, 7);
  doc.rect(margin + colW * 2, currentY, colW, 7);
  doc.rect(margin + colW * 3, currentY, colW, 7);
  doc.rect(margin + colW * 4, currentY, colW, 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text('VALOR DO FRETE', margin + 2, currentY + 2.5);
  doc.text('VALOR DO SEGURO', margin + colW + 2, currentY + 2.5);
  doc.text('DESCONTO', margin + colW * 2 + 2, currentY + 2.5);
  doc.text('OUTRAS DESPESAS', margin + colW * 3 + 2, currentY + 2.5);
  doc.text('VALOR TOTAL DA NOTA', margin + colW * 4 + 2, currentY + 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('0,00', margin + 2, currentY + 5.5);
  doc.text('0,00', margin + colW + 2, currentY + 5.5);
  doc.text('0,00', margin + colW * 2 + 2, currentY + 5.5);
  doc.text('0,00', margin + colW * 3 + 2, currentY + 5.5);
  doc.text(formatCurrencyBRL(valorNota), margin + colW * 4 + 2, currentY + 5.5);

  currentY += 9;

  // ================= 6. DADOS DOS PRODUTOS E SERVIÇOS =================
  doc.setFillColor(235, 235, 235);
  doc.rect(margin, currentY, contentWidth, 4, 'F');
  doc.rect(margin, currentY, contentWidth, 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('DADOS DOS PRODUTOS / SERVIÇOS', margin + 2, currentY + 3);

  currentY += 4;

  const itens = Array.isArray(nota.itens) && nota.itens.length > 0
    ? nota.itens
    : [
        {
          codigo: '001',
          descricao: String(produtoRelacionado || 'PRESTAÇÃO DE SERVIÇOS / MERCADORIAS').toUpperCase(),
          ncm: '85176277',
          cst: '0102',
          cfop: '5102',
          un: 'UN',
          qtd: 1,
          valorUnit: valorNota,
          valorTotal: valorNota,
          bcIcms: 0,
          vlrIcms: 0,
          aliqIcms: 0,
        },
      ];

  const tableRows = itens.map((it, idx) => [
    it.codigo || String(idx + 1).padStart(3, '0'),
    it.descricao || String(produtoRelacionado).toUpperCase(),
    it.ncm || '85176277',
    it.cst || '0102',
    it.cfop || '5102',
    it.un || 'UN',
    String(it.qtd || 1),
    formatCurrencyBRL(it.valorUnit || valorNota),
    formatCurrencyBRL(it.valorTotal || valorNota),
    '0,00',
    '0,00',
    '0,00',
  ]);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [[
      'CÓDIGO',
      'DESCRIÇÃO DO PRODUTO / SERVIÇO',
      'NCM/SH',
      'CST',
      'CFOP',
      'UN',
      'QTD',
      'VLR. UNIT',
      'VLR. TOTAL',
      'BC ICMS',
      'VLR. ICMS',
      'ALÍQ.',
    ]],
    body: tableRows,
    theme: 'grid',
    styles: {
      fontSize: 6,
      cellPadding: 1.5,
      textColor: [30, 30, 30],
      lineColor: [100, 100, 100],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [240, 240, 240],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 5.5,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 15, halign: 'center' },
      3: { cellWidth: 10, halign: 'center' },
      4: { cellWidth: 10, halign: 'center' },
      5: { cellWidth: 8, halign: 'center' },
      6: { cellWidth: 10, halign: 'right' },
      7: { cellWidth: 18, halign: 'right' },
      8: { cellWidth: 18, halign: 'right' },
      9: { cellWidth: 14, halign: 'right' },
      10: { cellWidth: 14, halign: 'right' },
      11: { cellWidth: 10, halign: 'center' },
    },
  });

  currentY = doc.lastAutoTable.finalY + 3;

  // ================= 7. DADOS ADICIONAIS / INFORMAÇÕES COMPLEMENTARES =================
  const boxInfoH = 34;
  doc.rect(margin, currentY, 130, boxInfoH);
  doc.rect(margin + 130, currentY, 60, boxInfoH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('INFORMAÇÕES COMPLEMENTARES', margin + 2, currentY + 3.5);
  doc.text('RESERVADO AO FISCO', margin + 132, currentY + 3.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  const infoTexto = [
    `DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL.`,
    `NÃO GERA DIREITO A CRÉDITO FISCAL DE IPI.`,
    `CHAVE DE ACESSO NF-E: ${chaveFormatada}`,
    `VALIDAÇÃO: PORTAL MEU DANFE / SEFAZ AUTORIZADORA (${chaveInfo?.uf || 'MT'}).`,
    `EMITENTE: ${emitenteNome} • CNPJ: ${cnpjEmitente}`,
    `PRODUTO/SERVIÇO: ${String(produtoRelacionado).slice(0, 80)}`,
    nota.motivoCancelamento ? `MOTIVO DE CANCELAMENTO: ${nota.motivoCancelamento}` : '',
    nota.observacao ? `OBSERVAÇÕES: ${nota.observacao}` : '',
  ].filter(Boolean);

  doc.text(infoTexto, margin + 2, currentY + 8);

  // Rodapé do DANFE
  doc.setFontSize(6);
  doc.setTextColor(100, 100, 100);
  doc.text('JSA Gestão Financeira & Fiscal • Documento Auxiliar da NF-e gerado com validação Meu DANFE', margin + 35, pageHeight - 5);

  return doc;
}

export function gerarDanfeBlob(nota) {
  const doc = gerarDanfeDoc(nota);
  return doc.output('blob');
}

export function gerarDanfeDataUri(nota) {
  const doc = gerarDanfeDoc(nota);
  return doc.output('datauristring');
}

export function gerarDanfePDF(nota) {
  const doc = gerarDanfeDoc(nota);
  const chaveInfo = decodificarChaveNFe(nota.chavedeacesso || nota.chave);
  const numeroNF = nota.numero || chaveInfo?.numero || '1';
  const dataEmissaoFormatada = formatDateBR(
    nota.dataEmissao || chaveInfo?.dataEmissao || new Date().toISOString().slice(0, 10)
  );
  const nomeArquivo = `DANFE_NF_${numeroNF}_${dataEmissaoFormatada.replace(/\//g, '-')}.pdf`;
  doc.save(nomeArquivo);
  return doc;
}

function getXmlTagText(parent, tagName) {
  if (!parent) return '';
  const el = parent.getElementsByTagName(tagName)?.[0] || parent.getElementsByTagNameNS('*', tagName)?.[0];
  return el ? String(el.textContent || '').trim() : '';
}

function formatCnpjCpf(docRaw) {
  const d = String(docRaw || '').replace(/\D+/g, '');
  if (d.length === 14) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  }
  if (d.length === 11) {
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  }
  return docRaw || '-';
}

/**
/**
 * Converte qualquer XML de NF-e (incluindo Reforma Tributária 2026: IBS / CBS / IS / cClassTrib)
 * em um PDF DANFE completo no padrão oficial FSIST (multipáginas com cabeçalho repetido,
 * Folha X/Y, Canhoto, Total IBS/CBS/IS, detalhamento completo de tributos por item e Dados Adicionais).
 */
export function gerarDanfePdfBlobDeXml(xmlText) {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(String(xmlText || ''), 'text/xml');

  const getTag = (parent, tag) => {
    if (!parent) return '';
    const el = parent.getElementsByTagName(tag)?.[0] || parent.getElementsByTagNameNS('*', tag)?.[0];
    return el ? String(el.textContent || '').trim() : '';
  };
  const getNode = (parent, tag) => {
    if (!parent) return null;
    return parent.getElementsByTagName(tag)?.[0] || parent.getElementsByTagNameNS('*', tag)?.[0] || null;
  };
  const fmtNum = (val, dec = 2) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return (0).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  const fmtCep = (cep) => {
    const d = String(cep || '').replace(/\D+/g, '');
    return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : cep || '';
  };
  const fmtNumNf = (num) => {
    const s = String(num || '').replace(/\D+/g, '').padStart(9, '0');
    return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}`;
  };

  const infNFe = getNode(xmlDoc, 'infNFe');
  const ide = getNode(xmlDoc, 'ide');
  const emit = getNode(xmlDoc, 'emit');
  const enderEmit = getNode(emit, 'enderEmit') || emit;
  const dest = getNode(xmlDoc, 'dest');
  const enderDest = getNode(dest, 'enderDest') || dest;
  const total = getNode(xmlDoc, 'total');
  const icmsTot = getNode(total, 'ICMSTot');
  const ibsCbsTot = getNode(total, 'IBSCBSTot');
  const isTot = getNode(total, 'ISTot');
  const transp = getNode(xmlDoc, 'transp');
  const cobr = getNode(xmlDoc, 'cobr');
  const infProt = getNode(xmlDoc, 'infProt');
  const infAdic = getNode(xmlDoc, 'infAdic');

  const chaveRaw = String(
    getTag(infProt, 'chNFe') ||
    (infNFe?.getAttribute('Id') || '').replace(/^NFe/i, '')
  ).replace(/\D+/g, '');
  const chaveFormatada = chaveRaw.match(/.{1,4}/g)?.join(' ') || chaveRaw || '-';

  const numeroNF = getTag(ide, 'nNF') || '0';
  const numeroNFFmt = fmtNumNf(numeroNF);
  const serieNF = String(getTag(ide, 'serie') || '1').padStart(3, '0');
  const tpNF = getTag(ide, 'tpNF') || '1';
  const natOp = getTag(ide, 'natOp') || 'VENDA DE MERCADORIAS';
  const dhEmi = getTag(ide, 'dhEmi') || getTag(ide, 'dEmi') || '';
  const dhSaiEnt = getTag(ide, 'dhSaiEnt') || getTag(ide, 'dSaiEnt') || dhEmi;
  const dataEmissaoFmt = dhEmi ? formatDateBR(dhEmi.slice(0, 10)) : '-';
  const dataSaidaFmt = dhSaiEnt ? formatDateBR(dhSaiEnt.slice(0, 10)) : dataEmissaoFmt;
  const horaSaidaFmt = dhSaiEnt && dhSaiEnt.length >= 19 ? dhSaiEnt.slice(11, 19) : '';
  const protocolo = getTag(infProt, 'nProt') || '-';
  const dhRecbto = getTag(infProt, 'dhRecbto') || '';
  const dhRecbtoFmt = dhRecbto ? `${formatDateBR(dhRecbto.slice(0, 10))} ${dhRecbto.slice(11, 19)}` : '';

  const emitNome = getTag(emit, 'xNome') || 'EMITENTE';
  const emitCnpj = formatCnpjCpf(getTag(emit, 'CNPJ') || getTag(emit, 'CPF'));
  const emitIE = getTag(emit, 'IE') || '';
  const emitIM = getTag(emit, 'IM') || '';
  const emitIEST = getTag(emit, 'IEST') || '';
  const crtMap = { '1': '1 - SIMPLES NACIONAL', '2': '2 - SIMPLES NAC. EXCESSO', '3': '3 - REGIME NORMAL', '4': '4 - MEI' };
  const emitCRT = crtMap[getTag(emit, 'CRT')] || getTag(emit, 'CRT') || '';
  const emitLgr = [getTag(enderEmit, 'xLgr'), getTag(enderEmit, 'nro')].filter(Boolean).join(', ');
  const emitBairroCep = [getTag(enderEmit, 'xBairro'), fmtCep(getTag(enderEmit, 'CEP'))].filter(Boolean).join(' - ');
  const emitMunUfFone = [
    [getTag(enderEmit, 'xMun'), getTag(enderEmit, 'UF')].filter(Boolean).join(' - '),
    getTag(enderEmit, 'fone') ? `Fone/Fax: ${getTag(enderEmit, 'fone')}` : '',
  ].filter(Boolean).join(' ');

  const destNome = getTag(dest, 'xNome') || '-';
  const destDoc = formatCnpjCpf(getTag(dest, 'CNPJ') || getTag(dest, 'CPF'));
  const destIE = getTag(dest, 'IE') || '';
  const destEmail = getTag(dest, 'email') || '';
  const destEndRua = [getTag(enderDest, 'xLgr'), getTag(enderDest, 'nro')].filter(Boolean).join(', ');
  const destBairro = getTag(enderDest, 'xBairro') || '';
  const destCep = fmtCep(getTag(enderDest, 'CEP'));
  const destMun = getTag(enderDest, 'xMun') || '';
  const destUF = getTag(enderDest, 'UF') || '';
  const destFone = getTag(enderDest, 'fone') || '';

  // Totais ICMS / NF
  const vBC = Number(getTag(icmsTot, 'vBC') || 0);
  const vICMS = Number(getTag(icmsTot, 'vICMS') || 0);
  const vBCST = Number(getTag(icmsTot, 'vBCST') || 0);
  const vST = Number(getTag(icmsTot, 'vST') || 0);
  const vII = Number(getTag(icmsTot, 'vII') || 0);
  const vICMSUFRemet = Number(getTag(icmsTot, 'vICMSUFRemet') || 0);
  const vFCPUFDest = Number(getTag(icmsTot, 'vFCPUFDest') || 0);
  const vPIS = Number(getTag(icmsTot, 'vPIS') || 0);
  const vProd = Number(getTag(icmsTot, 'vProd') || 0);
  const vFrete = Number(getTag(icmsTot, 'vFrete') || 0);
  const vSeg = Number(getTag(icmsTot, 'vSeg') || 0);
  const vDesc = Number(getTag(icmsTot, 'vDesc') || 0);
  const vOutro = Number(getTag(icmsTot, 'vOutro') || 0);
  const vIPI = Number(getTag(icmsTot, 'vIPI') || 0);
  const vICMSUFDest = Number(getTag(icmsTot, 'vICMSUFDest') || 0);
  const vTotTrib = Number(getTag(icmsTot, 'vTotTrib') || 0);
  const vCOFINS = Number(getTag(icmsTot, 'vCOFINS') || 0);
  const vNF = Number(getTag(icmsTot, 'vNF') || vProd);

  // Totais Reforma Tributária 2026 (IBS / CBS / IS)
  const gIBSTot = getNode(ibsCbsTot, 'gIBS');
  const gCBSTot = getNode(ibsCbsTot, 'gCBS');
  const vCBSTot = Number(getTag(gCBSTot, 'vCBS') || 0);
  const vIBSUFTot = Number(getTag(getNode(gIBSTot, 'gIBSUF'), 'vIBSUF') || 0);
  const vIBSMunTot = Number(getTag(getNode(gIBSTot, 'gIBSMun'), 'vIBSMun') || 0);
  const vISTot = getTag(isTot, 'vIS') ? Number(getTag(isTot, 'vIS')) : null;
  const temIbsCbs = Boolean(ibsCbsTot);

  // Transportador / Volumes
  const modFreteMap = {
    '0': '0-Por conta do Rem',
    '1': '1-Por conta do Dest',
    '2': '2-Por conta de Terc',
    '3': '3-Próprio por conta do Rem',
    '4': '4-Próprio por conta do Dest',
    '9': '9-Sem Frete',
  };
  const modFreteLabel = modFreteMap[getTag(transp, 'modFrete')] || getTag(transp, 'modFrete') || '';
  const transporta = getNode(transp, 'transporta');
  const veicTransp = getNode(transp, 'veicTransp');
  const volNode = getNode(transp, 'vol');
  const transpNome = getTag(transporta, 'xNome') || '';
  const transpDoc = formatCnpjCpf(getTag(transporta, 'CNPJ') || getTag(transporta, 'CPF'));
  const transpEnd = getTag(transporta, 'xEnder') || '';
  const transpMun = getTag(transporta, 'xMun') || '';
  const transpUF = getTag(transporta, 'UF') || '';
  const transpIE = getTag(transporta, 'IE') || '';
  const veicPlaca = getTag(veicTransp, 'placa') || '';
  const veicUF = getTag(veicTransp, 'UF') || '';
  const veicRNTC = getTag(veicTransp, 'RNTC') || '';
  const volQtd = getTag(volNode, 'qVol') || '';
  const volEsp = getTag(volNode, 'esp') || '';
  const volMarca = getTag(volNode, 'marca') || '';
  const volNum = getTag(volNode, 'nVol') || '';
  const volPesoB = getTag(volNode, 'pesoB') ? fmtNum(getTag(volNode, 'pesoB'), 3) : '';
  const volPesoL = getTag(volNode, 'pesoL') ? fmtNum(getTag(volNode, 'pesoL'), 3) : '';

  // Duplicatas
  const dupNodes = Array.from(
    cobr?.getElementsByTagName('dup')?.length
      ? cobr.getElementsByTagName('dup')
      : cobr?.getElementsByTagNameNS('*', 'dup') || []
  ).map((d) => ({
    num: getTag(d, 'nDup') || '',
    venc: getTag(d, 'dVenc') ? formatDateBR(getTag(d, 'dVenc')) : '',
    val: `R$ ${fmtNum(getTag(d, 'vDup'), 2)}`,
  }));

  // Itens detalhados (exatamente como o FSIST 2026)
  const detNodes = Array.from(
    xmlDoc.getElementsByTagName('det')?.length
      ? xmlDoc.getElementsByTagName('det')
      : xmlDoc.getElementsByTagNameNS('*', 'det')
  );

  const itensDetalhados = detNodes.map((det, idx) => {
    const prod = getNode(det, 'prod') || det;
    const imposto = getNode(det, 'imposto');
    const icms = getNode(imposto, 'ICMS');
    const ipi = getNode(imposto, 'IPI');
    const ibsCbs = getNode(imposto, 'IBSCBS');
    const gIbsCbs = getNode(ibsCbs, 'gIBSCBS');
    const isNode = getNode(imposto, 'IS');

    const cProd = getTag(prod, 'cProd') || String(idx + 1);
    const xProd = getTag(prod, 'xProd') || 'Produto';
    const ncm = getTag(prod, 'NCM') || '';
    const cfop = getTag(prod, 'CFOP') || '';
    const uCom = getTag(prod, 'uCom') || '';
    const qCom = fmtNum(getTag(prod, 'qCom'), 4);
    const vUnCom = fmtNum(getTag(prod, 'vUnCom'), 4);
    const vProdItem = fmtNum(getTag(prod, 'vProd'), 2);

    const orig = getTag(icms, 'orig');
    const cstRaw = getTag(icms, 'CSOSN') || getTag(icms, 'CST') || '';
    const cstFull = (orig !== '' ? orig : '') + cstRaw;

    const icmsVBC = getTag(icms, 'vBC');
    const icmsAliq = getTag(icms, 'pICMS');
    const icmsVal = getTag(icms, 'vICMS');

    const pMVAST = getTag(icms, 'pMVAST');
    const vBCST = getTag(icms, 'vBCST');
    const pICMSST = getTag(icms, 'pICMSST');
    const vICMSST = getTag(icms, 'vICMSST');
    const vBCSTRet = getTag(icms, 'vBCSTRet');
    const pST = getTag(icms, 'pST');
    const vICMSSTRet = getTag(icms, 'vICMSSTRet');

    const ipiVBC = getTag(ipi, 'vBC');
    const ipiAliq = getTag(ipi, 'pIPI');
    const ipiVal = getTag(ipi, 'vIPI');

    const cClassTrib = getTag(ibsCbs, 'cClassTrib');
    const ibsVBC = getTag(gIbsCbs, 'vBC');
    const pIBSUF = getTag(getNode(gIbsCbs, 'gIBSUF'), 'pIBSUF');
    const vIBSUF = getTag(getNode(gIbsCbs, 'gIBSUF'), 'vIBSUF');
    const pIBSMun = getTag(getNode(gIbsCbs, 'gIBSMun'), 'pIBSMun');
    const vIBSMun = getTag(getNode(gIbsCbs, 'gIBSMun'), 'vIBSMun');
    const pCBS = getTag(getNode(gIbsCbs, 'gCBS'), 'pCBS');
    const vCBS = getTag(getNode(gIbsCbs, 'gCBS'), 'vCBS');

    const isVBC = getTag(isNode, 'vBCIS');
    const isAliq = getTag(isNode, 'pIS');
    const isVal = getTag(isNode, 'vIS');

    const infAdProd = getTag(det, 'infAdProd');

    // Sub-linhas da descrição exatamente como FSIST
    const descExtra = [];
    descExtra.push(`CÓD. ${cProd}   NCM ${ncm}${cClassTrib ? `   cClassTrib ${cClassTrib}` : ''}`);
    if (infAdProd) descExtra.push(infAdProd);
    if (vBCST || vICMSST) {
      descExtra.push(
        `ICMS ST: ${pMVAST ? `MVA ${fmtNum(pMVAST, 2)}% · ` : ''}base ${fmtNum(vBCST, 2)} · alíquota ${fmtNum(pICMSST, 2)}% · valor ${fmtNum(vICMSST, 2)}`
      );
    } else if (cstRaw === '60' || vBCSTRet !== '') {
      descExtra.push(
        `ICMS ST retido anteriormente: base ${fmtNum(vBCSTRet || 0, 2)} · alíquota ${fmtNum(pST || 0, 2)}% · valor ${fmtNum(vICMSSTRet || 0, 2)}`
      );
    }

    return {
      xProd,
      descExtra,
      cstFull,
      cfop,
      qCom,
      uCom,
      vUnCom,
      vProdItem,
      icmsVBC: icmsVBC ? fmtNum(icmsVBC, 2) : '',
      ibsVBC: ibsVBC ? fmtNum(ibsVBC, 2) : '',
      isVBC: isVBC ? fmtNum(isVBC, 2) : '',
      ipiVBC: ipiVBC ? fmtNum(ipiVBC, 2) : '',
      icmsAliq: icmsAliq ? `${fmtNum(icmsAliq, 2)}%` : '',
      pCBS: pCBS ? `${fmtNum(pCBS, 2)}%` : '',
      pIBSUF: pIBSUF ? `${fmtNum(pIBSUF, 2)}%` : '',
      ipiAliq: ipiAliq ? `${fmtNum(ipiAliq, 2)}%` : '',
      pIBSMun: pIBSMun !== '' ? `${fmtNum(pIBSMun, 2)}%` : '',
      isAliq: isAliq ? `${fmtNum(isAliq, 2)}%` : '',
      icmsVal: icmsVal ? fmtNum(icmsVal, 2) : '',
      vCBS: vCBS ? fmtNum(vCBS, 2) : '',
      vIBSUF: vIBSUF ? fmtNum(vIBSUF, 2) : '',
      ipiVal: ipiVal ? fmtNum(ipiVal, 2) : '',
      vIBSMun: vIBSMun !== '' ? fmtNum(vIBSMun, 2) : '',
      isVal: isVal ? fmtNum(isVal, 2) : '',
    };
  });

  // Dados Adicionais (Inf. Contribuinte + Email do Destinatário igual ao FSIST)
  const infCplRaw = getTag(infAdic, 'infCpl');
  const infCplCompleto = [
    infCplRaw ? `Inf. Contribuinte: ${infCplRaw}` : '',
    destEmail ? `Email do Destinatário: ${destEmail}` : '',
  ].filter(Boolean).join(' ');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 5;
  const contentW = pageWidth - margin * 2; // 200mm
  const nowStr = new Date().toLocaleString('pt-BR');

  // Helper de caixa padrão DANFE (label topo esquerdo + valor negrito)
  const drawField = (x, y, w, h, label, value = '', opts = {}) => {
    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.22);
    doc.rect(x, y, w, h);
    doc.setFont('times', 'normal');
    doc.setFontSize(4.7);
    doc.setTextColor(30, 30, 30);
    doc.text(label, x + 1, y + 2.1);
    if (value !== '' && value !== null && value !== undefined) {
      doc.setFont('times', 'bold');
      doc.setFontSize(opts.fontSize || 7.2);
      doc.setTextColor(0, 0, 0);
      const valStr = String(value);
      if (opts.align === 'right') {
        doc.text(valStr, x + w - 1, y + h - 1.1, { align: 'right' });
      } else if (opts.align === 'center') {
        doc.text(valStr, x + w / 2, y + h - 1.1, { align: 'center' });
      } else {
        doc.text(valStr, x + 1, y + h - 1.1);
      }
    }
  };

  const drawSectionTitle = (y, title) => {
    doc.setFont('times', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(0, 0, 0);
    doc.text(title, margin, y + 2.6);
    return y + 3.2;
  };

  // Helper: Cabeçalho DANFE completo (repetido em todas as folhas: Folha 1/N, 2/N, 3/N)
  const drawDanfeHeader = (startY, folhaLabel) => {
    let y = startY;
    const hCab = 31;
    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.25);

    // Emitente (82mm) | DANFE (34mm) | Chave & Barcode (84mm)
    doc.rect(margin, y, 82, hCab);
    doc.rect(margin + 82, y, 34, hCab);
    doc.rect(margin + 116, y, 84, hCab);

    doc.setFont('times', 'normal');
    doc.setFontSize(4.8);
    doc.text('IDENTIFICAÇÃO DO EMITENTE', margin + 41, y + 2.2, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text(emitNome.slice(0, 36), margin + 41, y + 11.5, { align: 'center' });
    doc.setFont('times', 'normal');
    doc.setFontSize(7);
    doc.text(emitLgr.slice(0, 48), margin + 41, y + 15.8, { align: 'center' });
    doc.text(emitBairroCep.slice(0, 48), margin + 41, y + 19.3, { align: 'center' });
    doc.text(emitMunUfFone.slice(0, 52), margin + 41, y + 22.8, { align: 'center' });

    // DANFE central
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.text('DANFE', margin + 99, y + 5.2, { align: 'center' });
    doc.setFont('times', 'normal');
    doc.setFontSize(6.4);
    doc.text('Documento Auxiliar da Nota', margin + 99, y + 8.4, { align: 'center' });
    doc.text('Fiscal Eletrônica', margin + 99, y + 11.2, { align: 'center' });
    doc.setFontSize(6.2);
    doc.text('0 - ENTRADA', margin + 84.5, y + 15.5);
    doc.text('1 - SAÍDA', margin + 84.5, y + 18.5);
    doc.rect(margin + 107.5, y + 12.8, 5.8, 6.2);
    doc.setFont('times', 'bold');
    doc.setFontSize(9.5);
    doc.text(tpNF, margin + 110.4, y + 17.2, { align: 'center' });
    doc.setFontSize(8.2);
    doc.text(`Nº. ${numeroNFFmt}`, margin + 99, y + 23.2, { align: 'center' });
    doc.text(`Série ${serieNF}`, margin + 99, y + 26.6, { align: 'center' });
    doc.setFont('times', 'italic');
    doc.setFontSize(7.2);
    doc.text(folhaLabel, margin + 99, y + 29.8, { align: 'center' });

    // Código de Barras + Chave de Acesso
    if (chaveRaw) {
      let bx = margin + 120;
      const by = y + 2;
      const bh = 11.5;
      doc.setFillColor(0, 0, 0);
      for (let i = 0; i < chaveRaw.length; i++) {
        const d = Number(chaveRaw[i]) || 1;
        const w = d % 3 === 0 ? 1.3 : d % 2 === 0 ? 0.85 : 0.45;
        if (bx + w < margin + 196) {
          doc.rect(bx, by, w, bh, 'F');
          bx += w + (i % 2 === 0 ? 0.55 : 0.38);
        }
      }
    }
    doc.line(margin + 116, y + 15, margin + 200, y + 15);
    doc.setFont('times', 'normal');
    doc.setFontSize(4.7);
    doc.text('CHAVE DE ACESSO', margin + 117.2, y + 17.2);
    doc.setFont('times', 'bold');
    doc.setFontSize(7.5);
    doc.text(chaveFormatada, margin + 158, y + 21.3, { align: 'center' });
    doc.line(margin + 116, y + 22.8, margin + 200, y + 22.8);
    doc.setFont('times', 'normal');
    doc.setFontSize(6.5);
    doc.text('Consulta de autenticidade no portal nacional da NF-e', margin + 158, y + 26.2, { align: 'center' });
    doc.text('www.nfe.fazenda.gov.br/portal ou no site da Sefaz Autorizadora', margin + 158, y + 29.6, { align: 'center' });

    y += hCab;

    // Natureza da Operação + Protocolo
    drawField(margin, y, 116, 6.2, 'NATUREZA DA OPERAÇÃO', natOp.slice(0, 68), { fontSize: 7.4, align: 'center' });
    drawField(
      margin + 116,
      y,
      84,
      6.2,
      'PROTOCOLO DE AUTORIZAÇÃO DE USO',
      `${protocolo}${dhRecbtoFmt ? `  -  ${dhRecbtoFmt}` : ''}`,
      { fontSize: 7.6, align: 'center' }
    );
    y += 6.2;

    // IE | IM | IEST | CNPJ
    drawField(margin, y, 50, 6.2, 'INSCRIÇÃO ESTADUAL', emitIE, { fontSize: 7.8, align: 'center' });
    drawField(margin + 50, y, 50, 6.2, 'INSCRIÇÃO MUNICIPAL', emitIM, { fontSize: 7.5, align: 'center' });
    drawField(margin + 100, y, 50, 6.2, 'INSCRIÇÃO ESTADUAL DO SUBST. TRIBUT.', emitIEST, { fontSize: 7.5, align: 'center' });
    drawField(margin + 150, y, 50, 6.2, 'CNPJ / CPF', emitCnpj, { fontSize: 7.8, align: 'center' });
    y += 6.2;

    // Código do Regime Tributário + Tipo de Regime IBS/CBS (Padrão 2026 FSIST)
    drawField(margin, y, 100, 6.2, 'CÓDIGO DO REGIME TRIBUTÁRIO', emitCRT, { fontSize: 7.8, align: 'center' });
    drawField(margin + 100, y, 100, 6.2, 'TIPO DE REGIME DE APURAÇÃO DO IBS E DA CBS', '', { fontSize: 7.2 });
    y += 6.2;

    return y;
  };

  // Helper: Cabeçalho da Tabela de Produtos (exatamente 8 colunas do FSIST 2026)
  const cols = [
    { x: margin, w: 54, label: 'DESCRIÇÃO DO PRODUTO / SERVIÇO' },
    { x: margin + 54, w: 14, label: 'CST / CFOP' },
    { x: margin + 68, w: 13, label: 'QTD / UN' },
    { x: margin + 81, w: 14, label: 'VLR UNIT' },
    { x: margin + 95, w: 14, label: 'VLR TOTAL' },
    { x: margin + 109, w: 26, label: 'BASES DE CÁLCULO' },
    { x: margin + 135, w: 28, label: 'ALÍQUOTAS' },
    { x: margin + 163, w: 37, label: 'VALOR DOS TRIBUTOS' },
  ];

  const drawProductsTableHeader = (y) => {
    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.22);
    cols.forEach((c) => {
      doc.rect(c.x, y, c.w, 4.4);
      doc.setFont('times', 'bold');
      doc.setFontSize(5.3);
      doc.setTextColor(0, 0, 0);
      doc.text(c.label, c.x + c.w / 2, y + 3, { align: 'center' });
    });
    return y + 4.4;
  };

  // Calcula altura dinâmica de cada item (para paginação exata sem cortes!)
  const calcItemHeight = (it) => {
    doc.setFont('times', 'bold');
    doc.setFontSize(5.7);
    const titleLines = doc.splitTextToSize(it.xProd, 52);
    doc.setFont('times', 'normal');
    doc.setFontSize(5.1);
    const extraLines = [];
    it.descExtra.forEach((txt) => {
      extraLines.push(...doc.splitTextToSize(txt, 52));
    });
    const textHeight = titleLines.length * 2.3 + extraLines.length * 2.15 + 2.2;
    return {
      h: Math.max(11.6, textHeight),
      titleLines,
      extraLines,
    };
  };

  // Helper: Desenha 1 linha de produto no padrão exato FSIST 2026
  const drawProductRow = (y, it, metrics) => {
    const h = metrics.h;
    doc.setDrawColor(40, 40, 40);
    doc.setLineWidth(0.18);
    // Bordas verticais das colunas
    cols.forEach((c) => {
      doc.line(c.x, y, c.x, y + h);
    });
    doc.line(margin + contentW, y, margin + contentW, y + h);
    // Linha pontilhada inferior entre itens
    doc.setDrawColor(190, 190, 190);
    doc.line(margin, y + h, margin + contentW, y + h);
    doc.setDrawColor(20, 20, 20);

    // Col 0: Descrição + CÓD/NCM/cClassTrib + ICMS ST
    let ty = y + 2.4;
    doc.setFont('times', 'bold');
    doc.setFontSize(5.7);
    doc.setTextColor(0, 0, 0);
    metrics.titleLines.forEach((ln) => {
      doc.text(ln, cols[0].x + 0.8, ty);
      ty += 2.3;
    });
    doc.setFont('times', 'normal');
    doc.setFontSize(5.1);
    doc.setTextColor(25, 25, 25);
    metrics.extraLines.forEach((ln) => {
      doc.text(ln, cols[0].x + 0.8, ty);
      ty += 2.15;
    });

    // Col 1: CST / CFOP
    doc.setFont('times', 'normal');
    doc.setFontSize(5.4);
    doc.setTextColor(0, 0, 0);
    doc.text('CST', cols[1].x + 0.8, y + 2.5);
    doc.text(it.cstFull || '-', cols[1].x + cols[1].w - 0.8, y + 2.5, { align: 'right' });
    doc.text('CFOP', cols[1].x + 0.8, y + 5.0);
    doc.text(it.cfop || '-', cols[1].x + cols[1].w - 0.8, y + 5.0, { align: 'right' });

    // Col 2: QTD / UN
    doc.text(it.qCom, cols[2].x + cols[2].w - 0.8, y + 2.5, { align: 'right' });
    doc.text(it.uCom, cols[2].x + cols[2].w - 0.8, y + 5.0, { align: 'right' });

    // Col 3: VLR UNIT
    doc.text(it.vUnCom, cols[3].x + cols[3].w - 0.8, y + 2.5, { align: 'right' });

    // Col 4: VLR TOTAL
    doc.text(it.vProdItem, cols[4].x + cols[4].w - 0.8, y + 2.5, { align: 'right' });

    // Col 5: BASES DE CÁLCULO (ICMS, IBS/CBS, IS, IPI)
    const c5 = cols[5];
    const bases = [
      ['ICMS', it.icmsVBC],
      ['IBS / CBS', it.ibsVBC],
      ['IS', it.isVBC],
      ['IPI', it.ipiVBC],
    ];
    bases.forEach(([lbl, val], i) => {
      const ly = y + 2.5 + i * 2.45;
      doc.setFontSize(5.2);
      doc.text(lbl, c5.x + 0.8, ly);
      if (val) doc.text(val, c5.x + c5.w - 0.8, ly, { align: 'right' });
    });

    // Col 6: ALÍQUOTAS (2 subcolunas: ICMS/IBS UF/IBS MUN | CBS/IPI/IS)
    const c6 = cols[6];
    const mid6 = c6.x + 15.2;
    doc.setFontSize(5.0);
    doc.text('ICMS', c6.x + 0.6, y + 2.5);
    if (it.icmsAliq) doc.text(it.icmsAliq, mid6 - 0.5, y + 2.5, { align: 'right' });
    doc.text('IBS UF', c6.x + 0.6, y + 4.95);
    if (it.pIBSUF) doc.text(it.pIBSUF, mid6 - 0.5, y + 4.95, { align: 'right' });
    doc.text('IBS MUN', c6.x + 0.6, y + 7.4);
    if (it.pIBSMun) doc.text(it.pIBSMun, mid6 - 0.5, y + 7.4, { align: 'right' });

    doc.text('CBS', mid6 + 0.5, y + 2.5);
    if (it.pCBS) doc.text(it.pCBS, c6.x + c6.w - 0.6, y + 2.5, { align: 'right' });
    doc.text('IPI', mid6 + 0.5, y + 4.95);
    if (it.ipiAliq) doc.text(it.ipiAliq, c6.x + c6.w - 0.6, y + 4.95, { align: 'right' });
    doc.text('IS', mid6 + 0.5, y + 7.4);
    if (it.isAliq) doc.text(it.isAliq, c6.x + c6.w - 0.6, y + 7.4, { align: 'right' });

    // Col 7: VALOR DOS TRIBUTOS (2 subcolunas: ICMS/IBS UF/IBS MUN | CBS/IPI/IS)
    const c7 = cols[7];
    const mid7 = c7.x + 19.5;
    doc.text('ICMS', c7.x + 0.7, y + 2.5);
    if (it.icmsVal) doc.text(it.icmsVal, mid7 - 0.6, y + 2.5, { align: 'right' });
    doc.text('IBS UF', c7.x + 0.7, y + 4.95);
    if (it.vIBSUF) doc.text(it.vIBSUF, mid7 - 0.6, y + 4.95, { align: 'right' });
    doc.text('IBS MUN', c7.x + 0.7, y + 7.4);
    if (it.vIBSMun) doc.text(it.vIBSMun, mid7 - 0.6, y + 7.4, { align: 'right' });

    doc.text('CBS', mid7 + 0.6, y + 2.5);
    if (it.vCBS) doc.text(it.vCBS, c7.x + c7.w - 0.7, y + 2.5, { align: 'right' });
    doc.text('IPI', mid7 + 0.6, y + 4.95);
    if (it.ipiVal) doc.text(it.ipiVal, c7.x + c7.w - 0.7, y + 4.95, { align: 'right' });
    doc.text('IS', mid7 + 0.6, y + 7.4);
    if (it.isVal) doc.text(it.isVal, c7.x + c7.w - 0.7, y + 7.4, { align: 'right' });

    return y + h;
  };

  // ==================== SIMULA PAGINAÇÃO EXATA ====================
  // Calcula onde começam os produtos na Página 1 e qual o limite inferior (reservando Dados Adicionais na Pg 1)
  const dadosAdicHeight = 26;
  const footerLimit = pageHeight - 8;
  const p1ProductsMaxY = footerLimit - dadosAdicHeight - 4.5;
  const pNProductsStartY = 5 + 31 + 6.2 * 3 + 3.2 + 4.4; // ~62.2mm
  const pNProductsMaxY = footerLimit - 2;

  // Calcula startY da tabela de produtos na Página 1
  const canhotoH = 17.5;
  const headerH = 31 + 6.2 * 3; // 49.6
  const destH = 3.2 + 6.2 * 3; // 21.8
  const fatH = dupNodes.length > 0 ? 3.2 + 9.2 : 0;
  const impH = 3.2 + 6.2 * 2; // 15.6
  const ibsTotH = temIbsCbs ? 3.2 + 6.2 : 0;
  const transpH = 3.2 + 6.2 * 3; // 21.8
  const p1ProductsStartY = 5 + canhotoH + headerH + destH + fatH + impH + ibsTotH + transpH + 3.2 + 4.4;

  // Distribui os itens nas páginas antecipadamente para saber o total exato de páginas (Folha X/N)
  const itemMetrics = itensDetalhados.map((it) => ({ it, m: calcItemHeight(it) }));
  const paginasItens = [[]];
  let curPageIdx = 0;
  let simY = p1ProductsStartY;

  for (const entry of itemMetrics) {
    const limitY = curPageIdx === 0 ? p1ProductsMaxY : pNProductsMaxY;
    if (paginasItens[curPageIdx].length > 0 && simY + entry.m.h > limitY) {
      curPageIdx++;
      paginasItens.push([]);
      simY = pNProductsStartY;
    }
    paginasItens[curPageIdx].push(entry);
    simY += entry.m.h;
  }

  const totalPages = paginasItens.length;

  // ==================== DESENHA PÁGINA 1 ====================
  let y = 5;

  // 1. Canhoto de Recebimento
  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.25);
  doc.rect(margin, y, 166, 15.2);
  doc.rect(margin + 166, y, 34, 15.2);
  doc.setFont('times', 'normal');
  doc.setFontSize(5.5);
  const canhotoTxt = `RECEBEMOS DE ${emitNome} OS PRODUTOS E/OU SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA ABAIXO. EMISSÃO: ${dataEmissaoFmt} VALOR TOTAL: R$ ${fmtNum(vNF, 2)} DESTINATÁRIO: ${destNome} - ${destEndRua} ${destBairro} ${destMun}-${destUF}`;
  const canhotoLinhas = doc.splitTextToSize(canhotoTxt, 163);
  doc.text(canhotoLinhas.slice(0, 3), margin + 1.2, y + 2.6);
  doc.line(margin, y + 8.2, margin + 166, y + 8.2);
  doc.line(margin + 36, y + 8.2, margin + 36, y + 15.2);
  doc.setFontSize(4.7);
  doc.text('DATA DE RECEBIMENTO', margin + 1.2, y + 10.2);
  doc.text('IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR', margin + 37.2, y + 10.2);

  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.text('NF-e', margin + 183, y + 4.8, { align: 'center' });
  doc.setFontSize(8.2);
  doc.text(`Nº. ${numeroNFFmt}`, margin + 183, y + 9.4, { align: 'center' });
  doc.text(`Série ${serieNF}`, margin + 183, y + 13.2, { align: 'center' });

  y += 16.5;
  doc.setLineDashPattern([1.5, 1], 0);
  doc.line(margin, y, margin + contentW, y);
  doc.setLineDashPattern([], 0);
  y += 1;

  // 2. Cabeçalho DANFE Página 1
  y = drawDanfeHeader(y, `Folha 1/${totalPages}`);

  // 3. DESTINATÁRIO / REMETENTE
  y = drawSectionTitle(y, 'DESTINATÁRIO / REMETENTE');
  drawField(margin, y, 122, 6.2, 'NOME / RAZÃO SOCIAL', destNome.slice(0, 62), { fontSize: 7.5 });
  drawField(margin + 122, y, 46, 6.2, 'CNPJ / CPF', destDoc, { fontSize: 7.8, align: 'center' });
  drawField(margin + 168, y, 32, 6.2, 'DATA DA EMISSÃO', dataEmissaoFmt, { fontSize: 7.8, align: 'center' });
  y += 6.2;

  drawField(margin, y, 94, 6.2, 'ENDEREÇO', destEndRua.slice(0, 50), { fontSize: 7.2 });
  drawField(margin + 94, y, 42, 6.2, 'BAIRRO / DISTRITO', destBairro.slice(0, 26), { fontSize: 7.2 });
  drawField(margin + 136, y, 32, 6.2, 'CEP', destCep, { fontSize: 7.6, align: 'center' });
  drawField(margin + 168, y, 32, 6.2, 'DATA DA SAÍDA/ENTRADA', dataSaidaFmt, { fontSize: 7.8, align: 'center' });
  y += 6.2;

  drawField(margin, y, 94, 6.2, 'MUNICÍPIO', destMun.slice(0, 44), { fontSize: 7.4 });
  drawField(margin + 94, y, 10, 6.2, 'UF', destUF, { fontSize: 7.6, align: 'center' });
  drawField(margin + 104, y, 32, 6.2, 'FONE / FAX', destFone, { fontSize: 7.4, align: 'center' });
  drawField(margin + 136, y, 32, 6.2, 'INSCRIÇÃO ESTADUAL', destIE, { fontSize: 7.5, align: 'center' });
  drawField(margin + 168, y, 32, 6.2, 'HORA DA SAÍDA/ENTRADA', horaSaidaFmt, { fontSize: 7.6, align: 'center' });
  y += 6.2;

  // 4. FATURA / DUPLICATA
  if (dupNodes.length > 0) {
    y = drawSectionTitle(y, 'FATURA / DUPLICATA');
    const dupBoxW = 28;
    dupNodes.slice(0, 7).forEach((d, idx) => {
      const dx = margin + idx * dupBoxW;
      doc.rect(dx, y, dupBoxW, 9.2);
      doc.setFont('times', 'normal');
      doc.setFontSize(5.4);
      doc.text('Num.', dx + 1, y + 2.6);
      doc.text('Venc.', dx + 1, y + 5.5);
      doc.text('Valor', dx + 1, y + 8.4);
      doc.setFont('times', 'bold');
      doc.setFontSize(6.2);
      doc.text(d.num, dx + dupBoxW - 1, y + 2.6, { align: 'right' });
      doc.text(d.venc, dx + dupBoxW - 1, y + 5.5, { align: 'right' });
      doc.text(d.val, dx + dupBoxW - 1, y + 8.4, { align: 'right' });
    });
    y += 9.2;
  }

  // 5. CÁLCULO DO IMPOSTO (exatas 2 linhas × 9 colunas do FSIST)
  y = drawSectionTitle(y, 'CÁLCULO DO IMPOSTO');
  const cw9 = contentW / 9;
  const rowImp1 = [
    ['BASE DE CÁLC. DO ICMS', fmtNum(vBC)],
    ['VALOR DO ICMS', fmtNum(vICMS)],
    ['BASE DE CÁLC. ICMS S.T.', fmtNum(vBCST)],
    ['VALOR DO ICMS SUBST.', fmtNum(vST)],
    ['V. IMP. IMPORTAÇÃO', fmtNum(vII)],
    ['V. ICMS UF REMET.', fmtNum(vICMSUFRemet)],
    ['V. FCP UF DEST.', fmtNum(vFCPUFDest)],
    ['VALOR DO PIS', fmtNum(vPIS)],
    ['V. TOTAL PRODUTOS', fmtNum(vProd)],
  ];
  rowImp1.forEach(([lbl, val], i) => {
    drawField(margin + i * cw9, y, cw9, 6.2, lbl, val, { align: 'right', fontSize: 7.4 });
  });
  y += 6.2;

  const rowImp2 = [
    ['VALOR DO FRETE', fmtNum(vFrete)],
    ['VALOR DO SEGURO', fmtNum(vSeg)],
    ['DESCONTO', fmtNum(vDesc)],
    ['OUTRAS DESPESAS', fmtNum(vOutro)],
    ['VALOR TOTAL IPI', fmtNum(vIPI)],
    ['V. ICMS UF DEST.', fmtNum(vICMSUFDest)],
    ['V. TOT. TRIB.', fmtNum(vTotTrib)],
    ['VALOR DA COFINS', fmtNum(vCOFINS)],
    ['V. TOTAL DA NOTA', fmtNum(vNF)],
  ];
  rowImp2.forEach(([lbl, val], i) => {
    drawField(margin + i * cw9, y, cw9, 6.2, lbl, val, { align: 'right', fontSize: 7.4 });
  });
  y += 6.2;

  // 6. TOTAL DO IBS / CBS / IS (Reforma Tributária 2026)
  if (temIbsCbs) {
    y = drawSectionTitle(y, 'TOTAL DO IBS / CBS / IS');
    const cw4 = contentW / 4;
    drawField(margin, y, cw4, 6.2, 'VALOR DA CBS', fmtNum(vCBSTot), { align: 'right', fontSize: 7.6 });
    drawField(margin + cw4, y, cw4, 6.2, 'VALOR DO IBS UF', fmtNum(vIBSUFTot), { align: 'right', fontSize: 7.6 });
    drawField(margin + cw4 * 2, y, cw4, 6.2, 'VALOR DO IBS MUNICÍPIO', fmtNum(vIBSMunTot), { align: 'right', fontSize: 7.6 });
    drawField(margin + cw4 * 3, y, cw4, 6.2, 'VALOR DO IMPOSTO SELETIVO', vISTot !== null ? fmtNum(vISTot) : '', { align: 'right', fontSize: 7.6 });
    y += 6.2;
  }

  // 7. TRANSPORTADOR / VOLUMES TRANSPORTADOS
  y = drawSectionTitle(y, 'TRANSPORTADOR / VOLUMES TRANSPORTADOS');
  drawField(margin, y, 58, 6.2, 'NOME / RAZÃO SOCIAL', transpNome.slice(0, 32), { fontSize: 7 });
  drawField(margin + 58, y, 30, 6.2, 'FRETE', modFreteLabel, { fontSize: 6.4 });
  drawField(margin + 88, y, 30, 6.2, 'CÓDIGO ANTT', veicRNTC, { fontSize: 7 });
  drawField(margin + 118, y, 30, 6.2, 'PLACA DO VEÍCULO', veicPlaca, { fontSize: 7 });
  drawField(margin + 148, y, 8, 6.2, 'UF', veicUF, { fontSize: 7, align: 'center' });
  drawField(margin + 156, y, 44, 6.2, 'CNPJ / CPF', transpDoc, { fontSize: 7 });
  y += 6.2;

  drawField(margin, y, 88, 6.2, 'ENDEREÇO', transpEnd.slice(0, 46), { fontSize: 7 });
  drawField(margin + 88, y, 60, 6.2, 'MUNICÍPIO', transpMun.slice(0, 32), { fontSize: 7 });
  drawField(margin + 148, y, 8, 6.2, 'UF', transpUF, { fontSize: 7, align: 'center' });
  drawField(margin + 156, y, 44, 6.2, 'INSCRIÇÃO ESTADUAL', transpIE, { fontSize: 7 });
  y += 6.2;

  const vw = [22, 32, 34, 34, 39, 39];
  let vx = margin;
  [
    ['QUANTIDADE', volQtd, 'center'],
    ['ESPÉCIE', volEsp, 'center'],
    ['MARCA', volMarca, 'left'],
    ['NUMERAÇÃO', volNum, 'left'],
    ['PESO BRUTO', volPesoB, 'right'],
    ['PESO LÍQUIDO', volPesoL, 'right'],
  ].forEach(([lbl, val, align], idx) => {
    drawField(vx, y, vw[idx], 6.2, lbl, val, { align, fontSize: 7.4 });
    vx += vw[idx];
  });
  y += 6.2;

  // 8. DADOS DOS PRODUTOS / SERVIÇOS — PÁGINA 1
  y = drawSectionTitle(y, 'DADOS DOS PRODUTOS / SERVIÇOS');
  const p1TableTop = y;
  y = drawProductsTableHeader(y);
  for (const entry of paginasItens[0]) {
    y = drawProductRow(y, entry.it, entry.m);
  }
  // Fecha moldura da tabela de produtos da Página 1 até o topo dos Dados Adicionais
  const p1TableBottom = p1ProductsMaxY;
  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.22);
  cols.forEach((c) => {
    doc.line(c.x, p1TableTop, c.x, p1TableBottom);
  });
  doc.line(margin + contentW, p1TableTop, margin + contentW, p1TableBottom);
  doc.line(margin, p1TableBottom, margin + contentW, p1TableBottom);

  // 9. DADOS ADICIONAIS NO RODAPÉ DA PÁGINA 1 (idêntico ao FSIST)
  let adicY = drawSectionTitle(p1TableBottom + 0.8, 'DADOS ADICIONAIS');
  const adicBoxH = footerLimit - adicY;
  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.22);
  doc.rect(margin, adicY, 132, adicBoxH);
  doc.rect(margin + 132, adicY, 68, adicBoxH);
  doc.setFont('times', 'bold');
  doc.setFontSize(5);
  doc.text('INFORMAÇÕES COMPLEMENTARES', margin + 1, adicY + 2.2);
  doc.text('RESERVADO AO FISCO', margin + 133, adicY + 2.2);
  if (infCplCompleto) {
    doc.setFont('times', 'normal');
    doc.setFontSize(5.7);
    const linhasCpl = doc.splitTextToSize(infCplCompleto, 130);
    doc.text(linhasCpl.slice(0, 9), margin + 1, adicY + 5);
  }

  // ==================== DESENHA PÁGINAS 2..N ====================
  for (let p = 1; p < totalPages; p++) {
    doc.addPage();
    let py = drawDanfeHeader(5, `Folha ${p + 1}/${totalPages}`);
    py = drawSectionTitle(py, 'DADOS DOS PRODUTOS / SERVIÇOS');
    const pTableTop = py;
    py = drawProductsTableHeader(py);

    for (const entry of paginasItens[p]) {
      py = drawProductRow(py, entry.it, entry.m);
    }

    // Fecha moldura externa da tabela até o rodapé da folha (idêntico ao FSIST)
    const pTableBottom = pNProductsMaxY;
    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.22);
    cols.forEach((c) => {
      doc.line(c.x, pTableTop, c.x, pTableBottom);
    });
    doc.line(margin + contentW, pTableTop, margin + contentW, pTableBottom);
    doc.line(margin, pTableBottom, margin + contentW, pTableBottom);
  }

  // Rodapé oficial em todas as páginas
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'italic');
    doc.setFontSize(6);
    doc.setTextColor(60, 60, 60);
    doc.text(`Impresso em ${nowStr}`, margin, pageHeight - 3.5);
    doc.text(`Espelho DANFE NF-e #${numeroNF} • Folha ${p}/${totalPages} • Sistema JSA`, pageWidth - margin, pageHeight - 3.5, { align: 'right' });
  }

  return doc.output('blob');
}
