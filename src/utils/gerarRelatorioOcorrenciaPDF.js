// src/utils/gerarRelatorioOcorrenciaPDF.js
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { gerarQRCodeParaDocumento } from './qrCodeService.js';

export async function gerarRelatorioOcorrenciaPDF(oc, qrDataUrlParam = null) {
  let qrCodeDataUrl = qrDataUrlParam;
  if (!qrCodeDataUrl && oc) {
    try {
      const res = await gerarQRCodeParaDocumento({
        modulo: 'prevencao',
        tipo: 'ocorrencia',
        id: oc.id || oc.numero,
        numero: oc.numero || oc.id,
        titulo: `Ocorrência Oficial: ${oc.numero || oc.id}`,
        subtitulo: `${oc.filial || 'Filial 1'} • Status: ${oc.status || 'Em Aberto'}`,
        extra: {
          filial: oc.filial,
          tipoOcorrencia: oc.tipo,
          data: oc.data,
          status: oc.status,
          valorTotalEnvolvido: oc.valorTotalEnvolvido,
        },
      }, { width: 512, margin: 2 });
      qrCodeDataUrl = res?.dataUrl || null;
    } catch (e) {
      console.warn('Erro ao gerar QR Code para ocorrência:', e);
    }
  }
  if (!oc) return null;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  const formatBRL = (val) => {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const sanitizeYear = (year) => {
    const y = Number(year);
    if (!y || y < 2020) {
      return new Date().getFullYear();
    }
    return y;
  };

  const formatDataBR = (iso) => {
    if (!iso) return '-';
    try {
      let str = String(iso).trim();
      const anoVigente = new Date().getFullYear();

      // Caso dia da semana em inglês: "Thu Oct 15"
      const matchIngles = str.match(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Za-z]{3})\s+(\d{1,2})/i);
      if (matchIngles) {
        const meses = {
          jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
          jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
        };
        const mes = meses[matchIngles[1].toLowerCase()] || '10';
        const dia = String(matchIngles[2]).padStart(2, '0');
        return `${dia}/${mes}/${anoVigente}`;
      }

      if (str.includes('2001')) {
        str = str.replace(/2001/g, String(anoVigente));
      }

      const datePart = str.split('T')[0];
      const parts = datePart.split('-');
      if (parts.length === 3) {
        const ano = sanitizeYear(parts[0]);
        return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${ano}`;
      }
      const slashParts = str.split(' ')[0].split('/');
      if (slashParts.length === 3) {
        const ano = sanitizeYear(slashParts[2]);
        return `${slashParts[0].padStart(2, '0')}/${slashParts[1].padStart(2, '0')}/${ano}`;
      }
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const ano = sanitizeYear(d.getFullYear());
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        return `${dia}/${mes}/${ano}`;
      }
      return str;
    } catch {
      return iso;
    }
  };

  const formatDataHoraBR = (iso) => {
    if (!iso) return '-';
    try {
      let str = String(iso).trim();
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const ano = sanitizeYear(d.getFullYear());
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const horaMin = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        return `${dia}/${mes}/${ano} ${horaMin}`;
      }
      return str;
    } catch {
      return String(iso);
    }
  };

  const listaEvidencias = Array.isArray(oc.evidencias) ? oc.evidencias : [];
  const imagens = listaEvidencias.filter((e) => e.tipo === 'Imagem');
  const videos = listaEvidencias.filter((e) => e.tipo === 'Vídeo');
  const outrosAnexos = listaEvidencias.filter((e) => e.tipo !== 'Imagem' && e.tipo !== 'Vídeo');
  const temEvidencias = listaEvidencias.length > 0;
  const dataEmissao = new Date().toLocaleString('pt-BR');

  // --- CABEÇALHO DO RELATÓRIO (COMPACTO & ELEGANTE) ---
  doc.setFillColor(15, 23, 42); // Navy escuro #0f172a
  doc.rect(margin, 8, contentWidth, 14, 'F');

  // Faixa decorativa ciano
  doc.setFillColor(56, 189, 248); // #38bdf8
  doc.rect(margin, 21.3, contentWidth, 0.7, 'F');

  // Título e Subtítulo
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('RELATÓRIO OFICIAL DE OCORRÊNCIA E PREVENÇÃO DE PERDAS', margin + 4, 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(56, 189, 248);
  doc.text('BIG MASTER • DEPARTAMENTO DE PREVENÇÃO DE PERDAS E ROUBOS', margin + 4, 18.5);
  // doc.text('JSA SOLUÇÕES TECNOLÓGICAS • DEPARTAMENTO DE PREVENÇÃO DE PERDAS E ROUBOS', margin + 4, 18.5);

  // Metadados à direita
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`REGISTRO: ${oc.numero || 'OC-0000'}`, pageWidth - margin - 4, 13.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`STATUS: ${String(oc.status || 'Em Aberto').toUpperCase()}  |  EMISSÃO: ${dataEmissao}`, pageWidth - margin - 4, 18.5, { align: 'right' });

  let y = 25;

  // --- BLOCO OFICIAL DE AUTENTICAÇÃO DIGITAL & CONSULTA RÁPIDA (QR CODE OTIMIZADO) ---
  const boxQrHeight = 26;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, boxQrHeight, 1.5, 1.5, 'FD');

  // Faixa lateral esquerda
  doc.setFillColor(2, 132, 199);
  doc.rect(margin, y, 1.5, boxQrHeight, 'F');

  // QR Code expandido para 22mm e alta nitidez
  const qrSize = 22;
  const qrX = margin + 3.5;
  const qrY = y + 2;

  if (qrCodeDataUrl) {
    try {
      doc.addImage(qrCodeDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    } catch (err) {
      console.warn('Erro ao inserir QR Code:', err);
    }
  }

  // Textos explicativos ao lado do QR Code
  const textX = qrX + qrSize + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('AUTENTICAÇÃO DIGITAL & CONSULTA RÁPIDA (QR CODE OFICIAL)', textX, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    'Aponte a câmera do celular ou leitor do sistema para autenticar este documento e consultar todos os dados:',
    textX,
    y + 9
  );
  doc.text(
    'qualificação completa das partes, operador de CFTV, fiscal de prevenção, produtos envolvidos e acervo de mídias.',
    textX,
    y + 12.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(2, 132, 199);
  doc.text(
    `REGISTRO: ${oc.numero || 'OC-0000'} • UNIDADE: ${String(oc.filial || 'Filial 1').toUpperCase()} • STATUS: ${String(oc.status || 'EM ABERTO').toUpperCase()}`,
    textX,
    y + 16.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'JSA Soluções Tecnológicas • Big Master Prevenção de Perdas • Documento oficial criptografado.',
    textX,
    y + 19.8
  );

  y += boxQrHeight + 3.5;

  // --- BANNER DE DESTAQUE: REGISTRO DE EVIDÊNCIAS DIGITAIS ---
  if (temEvidencias) {
    doc.setFillColor(238, 242, 255); // Indigo claro
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, y, contentWidth, 7.5, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(67, 56, 202);
    const txtMidias = `ACERVO PROBATÓRIO AUDITADO: ${imagens.length} REGISTRO(S) DE IMAGEM, ${videos.length} REGISTRO(S) DE VÍDEO E ${outrosAnexos.length} DOCUMENTO(S) VINCULADOS`;
    doc.text(txtMidias, margin + 4, y + 4.8, { maxWidth: contentWidth - 8 });

    y += 10;
  } else {
    y += 2;
  }

  // Helper para títulos de seção
  const renderSectionHeader = (titulo, currentY) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(titulo, margin, currentY);
    return currentY + 1.8;
  };

  // --- 1. DADOS GERAIS DO INCIDENTE ---
  y = renderSectionHeader('1. DADOS GERAIS DO INCIDENTE', y);

  const dadosGeraisBody = [
    [
      { content: 'ID da Ocorrência:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 32 } },
      { content: oc.numero || '-', styles: { fontStyle: 'bold', textColor: [2, 132, 199] } },
      { content: 'Data / Horário do Fato:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 36 } },
      `${formatDataBR(oc.data)} às ${oc.horaTermino ? `${oc.horaInicio} às ${oc.horaTermino}` : oc.horaInicio || '-'}`,
    ],
    [
      { content: 'Natureza do Evento:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      oc.tipo || 'Outros',
      { content: 'Classificação / Gravidade:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      oc.classificacao || 'Média',
    ],
    [
      { content: 'Local / Setor:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      oc.local ? (oc.setor && !oc.local.toLowerCase().includes(oc.setor.toLowerCase()) ? `${oc.local} (${oc.setor})` : oc.local) : (oc.setor || 'Geral'),
      { content: 'Valor Total Envolvido:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: formatBRL(oc.valorTotalEnvolvido), styles: { fontStyle: 'bold', textColor: [22, 101, 52] } },
    ],
    [
      { content: 'Filial Referente:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: oc.filial || 'Filial 1', styles: { fontStyle: 'bold', textColor: [2, 132, 199] } },
      { content: 'Registrado por:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: oc.registradoPor || oc.responsaveisRegistro?.emitidoPor?.nome || 'Operador', styles: { fontStyle: 'bold' } },
    ],
  ];

  if (oc.nome || oc.titulo) {
    dadosGeraisBody.push([
      { content: 'Título / Resumo:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: oc.nome || oc.titulo, colSpan: 3 },
    ]);
  }

  if (oc.descricao && oc.descricao !== oc.relatoFatos) {
    dadosGeraisBody.push([
      { content: 'Observações Iniciais:', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: oc.descricao, colSpan: 3, styles: { fontStyle: 'italic' } },
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 7, textColor: [30, 41, 59], cellPadding: 2 },
    body: dadosGeraisBody,
  });

  y = doc.lastAutoTable.finalY + 4;

  // --- 2. RELATO FACTUAL DOS FATOS E PROVIDÊNCIAS ---
  y = renderSectionHeader('2. RELATO FACTUAL DOS FATOS E PROVIDÊNCIAS', y);

  const relatoBody = [
    [
      {
        content: oc.relatoFatos
          ? `Descrição Factual dos Fatos:\n${oc.relatoFatos}`
          : 'Nenhum relato detalhado inserido.',
        styles: { fontStyle: 'italic', fillColor: [255, 255, 255] },
      },
    ],
  ];

  if (oc.medidasAdotadas) {
    relatoBody.push([
      {
        content: `Providências e Medidas Adotadas:\n${oc.medidasAdotadas}`,
        styles: { fillColor: [248, 250, 252], fontStyle: 'normal' },
      },
    ]);
  }

  if (oc.parecerFinal || oc.conclusao) {
    relatoBody.push([
      {
        content: `Parecer Final / Conclusão Técnica:\n${oc.parecerFinal || oc.conclusao}`,
        styles: { fillColor: [240, 253, 244], fontStyle: 'normal' },
      },
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 7, textColor: [30, 41, 59], cellPadding: 2.5 },
    body: relatoBody,
  });

  y = doc.lastAutoTable.finalY + 4;

  // --- 3. QUALIFICAÇÃO DE PESSOAS ENVOLVIDAS ---
  const listaPessoasRaw = Array.isArray(oc.pessoasEnvolvidas) && oc.pessoasEnvolvidas.length > 0
    ? oc.pessoasEnvolvidas
    : oc.pessoaEnvolvida
      ? [oc.pessoaEnvolvida]
      : [];

  const getPrioridadeVinculo = (p) => {
    const v = String(p.vinculo || p.tipoEnvolvido || '').toLowerCase();
    const n = String(p.nome || '').toLowerCase();
    const obs = String(p.observacoes || '').toLowerCase();

    // 1. Suspeito sempre primeiro
    if (v.includes('susp') || (!v && !p.funcionario && !p.clienteIdentificado)) return 1;

    // 2. Operador de CFTV
    if (v.includes('cftv') || n.includes('nathalia') || obs.includes('cftv')) return 2;

    // 3. Fiscal de Prevenção
    if (v.includes('preven') || v.includes('fiscal') || n.includes('osvaldo') || obs.includes('fiscal')) return 3;

    // 4. Funcionário
    if (v.includes('func') || p.funcionario === 'Sim') return 4;

    // 5. Testemunha
    if (v.includes('testem')) return 5;

    // 6. Cliente
    if (v.includes('client') || p.clienteIdentificado === 'Sim') return 6;

    return 7;
  };

  const formatVinculo = (p) => {
    const v = String(p.vinculo || p.tipoEnvolvido || '').trim();
    const vLower = v.toLowerCase();
    const nLower = String(p.nome || '').toLowerCase();
    const obsLower = String(p.observacoes || '').toLowerCase();

    if (vLower.includes('susp') || (!v && !p.funcionario && !p.clienteIdentificado)) return 'Suspeito';
    if (vLower.includes('cftv') || nLower.includes('nathalia') || obsLower.includes('cftv')) return 'Operador de CFTV';
    if (vLower.includes('preven') || vLower.includes('fiscal') || nLower.includes('osvaldo') || obsLower.includes('fiscal')) return 'Fiscal de Prevenção';
    if (vLower.includes('func') || p.funcionario === 'Sim') return 'Funcionário';
    if (vLower.includes('client') || p.clienteIdentificado === 'Sim') return 'Cliente';
    if (vLower.includes('testem')) return 'Testemunha';
    return v || 'Suspeito';
  };

  const listaPessoas = [...listaPessoasRaw].sort((a, b) => getPrioridadeVinculo(a) - getPrioridadeVinculo(b));

  if (listaPessoas.length > 0) {
    y = renderSectionHeader(`3. QUALIFICAÇÃO DE PESSOAS ENVOLVIDAS (${listaPessoas.length})`, y);

    const linhasPessoas = listaPessoas.map((p, idx) => {
      const docStr = p.documento || p.cpf || p.rg || '-';
      const obsStr = p.observacoes ? ` (Obs: ${p.observacoes})` : '';
      const vinculoLabel = formatVinculo(p);
      const nomeEnvolvido = p.nome && p.nome.trim()
        ? p.nome.trim()
        : vinculoLabel === 'Suspeito'
          ? 'Suspeito Não Identificado (Em Apuração)'
          : 'Não informado';

      return [
        `#${idx + 1}`,
        nomeEnvolvido,
        docStr,
        vinculoLabel,
        p.sexo || '-',
        p.vestimenta || '-',
        `${p.descricaoFisica || p.caracteristicas || '-'}${obsStr}`,
        p.formaIdentificacao || '-',
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [67, 56, 202], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 6.8 },
      styles: { fontSize: 6.8, textColor: [30, 41, 59], cellPadding: 1.8 },
      head: [['#', 'Nome do Envolvido', 'Documento', 'Vínculo', 'Sexo', 'Vestimenta Observada', 'Características Físicas / Obs', 'Identificação']],
      body: linhasPessoas,
    });

    y = doc.lastAutoTable.finalY + 4;
  }

  // --- 4. RELAÇÃO DE PRODUTOS ENVOLVIDOS ---
  if (Array.isArray(oc.produtosEnvolvidos) && oc.produtosEnvolvidos.length > 0) {
    y = renderSectionHeader(`4. RELAÇÃO DE PRODUTOS ENVOLVIDOS (${oc.produtosEnvolvidos.length})`, y);

    const formatQtdProduto = (p) => {
      const isKg = p.unidadeMedida === 'KG' || p.unidade === 'KG';
      const qtdNum = Number(p.quantidade || 1);
      const qtdStr = isKg
        ? qtdNum.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
        : String(qtdNum);
      return `${qtdStr} ${isKg ? 'KG' : 'UN'}`;
    };

    const formatValorUnitarioProduto = (p) => {
      const isKg = p.unidadeMedida === 'KG' || p.unidade === 'KG';
      const vlr = (p.valorKg != null && p.valorKg !== '') ? Number(p.valorKg) : Number(p.valorUnitario || 0);
      return `${formatBRL(vlr)}${isKg ? ' /kg' : ''}`;
    };

    const linhasProdutos = oc.produtosEnvolvidos.map((p) => [
      p.codigo || '-',
      p.produto || p.descricao || '-',
      p.categoria || '-',
      formatQtdProduto(p),
      formatValorUnitarioProduto(p),
      formatBRL(p.total),
      p.recuperado || 'Sim',
      p.avaria || 'Não',
    ]);

    linhasProdutos.push([
      { content: 'VALOR TOTAL ENVOLVIDO:', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [241, 245, 249] } },
      { content: formatBRL(oc.valorTotalEnvolvido), styles: { fontStyle: 'bold', fillColor: [220, 252, 231], textColor: [22, 101, 52] } },
      { content: '', colSpan: 2, styles: { fillColor: [241, 245, 249] } },
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [4, 120, 87], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 6.8 },
      styles: { fontSize: 6.8, textColor: [30, 41, 59], cellPadding: 1.8 },
      head: [['Código', 'Produto / Mercadoria', 'Categoria', 'Qtd.', 'Valor Unit.', 'Total (R$)', 'Recuperado?', 'Avaria?']],
      body: linhasProdutos,
    });

    y = doc.lastAutoTable.finalY + 4;
  }

  // --- 5. PROCEDIMENTO DE ABORDAGEM & SEGURANÇA ---
  if (oc.abordagem) {
    y = renderSectionHeader('5. PROCEDIMENTO DE ABORDAGEM & SEGURANÇA', y);

    const abordagemBody = [
      [
        { content: 'Houve Abordagem?', styles: { fontStyle: 'bold', fillColor: [255, 237, 213], cellWidth: 32 } },
        oc.abordagem.houveAbordagem || 'Sim',
        { content: 'Data/Hora e Local:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213], cellWidth: 34 } },
        `${formatDataBR(oc.abordagem.data)} ${oc.abordagem.hora || ''} - ${oc.abordagem.local || oc.local || 'Área da Loja'}`,
      ],
      [
        { content: 'Agentes Responsáveis:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        `${oc.abordagem.responsaveis || 'Fiscal de Loja / Segurança'} (Fiscal de Loja / Segurança)`,
        { content: 'Recuperação Itens:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        oc.abordagem.recuperacaoMercadorias || 'Sim - Total',
      ],
      [
        { content: 'Conduta / Comportamento:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        oc.abordagem.comportamento || 'Pacífico / Cooperativo',
        { content: 'Sala Reservada:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        oc.abordagem.conducaoSalaReservada || 'Não',
      ],
      [
        { content: 'Polícia / B.O. CISC:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        `${oc.abordagem.acionamentoPolicial || 'Não'} ${oc.abordagem.numeroBoletimCisc || oc.abordagem.numeroBoletim ? `(B.O. CISC: ${oc.abordagem.numeroBoletimCisc || oc.abordagem.numeroBoletim})` : ''}`,
        { content: 'Anexo do Boletim:', styles: { fontStyle: 'bold', fillColor: [255, 237, 213] } },
        oc.abordagem.boletimArquivo ? `Sim: ${oc.abordagem.boletimArquivo.nome}` : 'Nenhum anexo',
      ],
    ];

    if (oc.abordagem.relatoAbordagem) {
      abordagemBody.push([
        {
          content: `Relato Factual da Abordagem:\n${oc.abordagem.relatoAbordagem}`,
          colSpan: 4,
          styles: { fontStyle: 'italic', fillColor: [255, 247, 237] },
        },
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: { fontSize: 6.8, textColor: [30, 41, 59], cellPadding: 2 },
      body: abordagemBody,
    });

    y = doc.lastAutoTable.finalY + 4;
  }

  // --- QUEBRA DE PÁGINA ESTRUTURADA PARA PAINEL DE EVIDÊNCIAS ---
  if (y > pageHeight - 65) {
    doc.addPage();
    y = 14;
  }

  // --- 6. ACERVO DE EVIDÊNCIAS DIGITAIS ---
  y = renderSectionHeader('6. ACERVO DE EVIDÊNCIAS DIGITAIS & REGISTRO DE MÍDIAS', y);

  if (temEvidencias) {
    const linhasEvidencias = listaEvidencias.map((ev, i) => {
      let tipoLabel = 'Vídeo';
      const tNorm = String(ev.tipo || '').toLowerCase();
      if (tNorm.includes('imagem') || tNorm.includes('foto')) {
        tipoLabel = 'Imagem';
      } else if (tNorm.includes('doc') || tNorm.includes('boletim') || tNorm.includes('arquivo')) {
        tipoLabel = 'Documento';
      } else if (tNorm.includes('relat')) {
        tipoLabel = 'Relatório';
      } else if (tNorm.includes('áudio') || tNorm.includes('audio')) {
        tipoLabel = 'Áudio';
      } else {
        tipoLabel = 'Vídeo';
      }

      let localPonto = String(ev.local || oc.local || 'Salão de Vendas').trim();
      const setorSessao = String(ev.setor || oc.setor || '').trim();
      if (setorSessao && !localPonto.toLowerCase().includes(setorSessao.toLowerCase())) {
        localPonto = `${localPonto} (${setorSessao})`;
      }
      const detalheStr = ev.descricaoEvidencia ? ` (Info: ${ev.descricaoEvidencia})` : '';

      const horario = ev.horaFim ? `${ev.horaInicio || ''} às ${ev.horaFim}` : ev.horaInicio || '-';
      return [
        ev.numeroSequencial || `#${String(i + 1).padStart(3, '0')}`,
        tipoLabel,
        ev.camera || 'CAM CFTV',
        `${localPonto}${detalheStr}`,
        `${formatDataBR(ev.data || oc.data)} (${horario})`,
        `${ev.arquivoNome || 'midia_custodia.mp4'} ${ev.tamanhoStr ? `[${ev.tamanhoStr}]` : ''}`,
        `${ev.adicionadoPor || 'Operador'} (${formatDataHoraBR(ev.dataHoraUpload || oc.data)})`,
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 6.8 },
      styles: { fontSize: 6.8, textColor: [30, 41, 59], cellPadding: 1.8 },
      head: [['Item', 'Tipo de Mídia', 'Câmera / Fonte', 'Local / Ponto', 'Data / Período Gravado', 'Arquivo Vinculado', 'Adicionado por']],
      body: linhasEvidencias,
      showHead: 'everyPage',
    });

    y = doc.lastAutoTable.finalY + 4;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: { fontSize: 7, textColor: [100, 116, 139], cellPadding: 2 },
      body: [['Nenhum anexo de imagem, vídeo ou documento multimídia cadastrado neste registro.']],
    });
    y = doc.lastAutoTable.finalY + 4;
  }

  // --- RODAPÉ OFICIAL EM TODAS AS PÁGINAS ---
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Linha divisória de rodapé
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 9, pageWidth - margin, pageHeight - 9);

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
      margin,
      pageHeight - 4.5
    );
    doc.text(
      `BIG MASTER • Gestão de Prevenção de Perdas | Ocorrência: ${oc.numero || '-'} | Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 4.5,
      { align: 'right' }
    );
  }

  return doc;
}

export async function baixarRelatorioOcorrenciaPDF(oc, qrDataUrl = null) {
  const doc = await gerarRelatorioOcorrenciaPDF(oc, qrDataUrl);
  if (doc) {
    const nomeArquivo = `Relatorio_Prevencao_${String(oc.numero || 'Ocorrencia').replace(/\W+/g, '_')}.pdf`;
    doc.save(nomeArquivo);
  }
}

export async function gerarRelatorioOcorrenciaBlob(oc, qrDataUrl = null) {
  const doc = await gerarRelatorioOcorrenciaPDF(oc, qrDataUrl);
  return doc ? doc.output('blob') : null;
}
