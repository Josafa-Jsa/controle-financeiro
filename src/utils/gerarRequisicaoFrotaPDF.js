// src/utils/gerarRequisicaoFrotaPDF.js
import jsPDF from 'jspdf';
import { gerarQRCodeDataURL } from './qrCodeService';

const CORES_TIPO = {
  abastecimento: {
    titulo: 'REQUISICAO DE ABASTECIMENTO DE FROTA',
    subtitulo: 'Autorizacao oficial para fornecimento de combustivel / insumo',
    r: 217,
    g: 119,
    b: 6,
  },
  manutencao: {
    titulo: 'REQUISICAO DE MANUTENCAO DE VEICULO',
    subtitulo: 'Autorizacao oficial para servicos mecanicos, eletricos ou corretivos',
    r: 37,
    g: 99,
    b: 235,
  },
  troca_oleo: {
    titulo: 'REQUISICAO DE TROCA DE OLEO E FILTROS',
    subtitulo: 'Autorizacao oficial para lubrificacao e substituicao de filtros',
    r: 13,
    g: 148,
    b: 136,
  },
};

function formatarDataBR(dataIso = '') {
  if (!dataIso) return new Date().toLocaleDateString('pt-BR');
  const p = String(dataIso).slice(0, 10).split('-');
  if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
  return dataIso;
}

function formatarMoeda(valor) {
  const num = Number(valor);
  if (!num || isNaN(num)) return 'A definir / Conforme cupom';
  return `R$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function gerarRequisicaoFrotaPDF(dados = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const tipo = dados.tipo || 'abastecimento';
  const cfg = CORES_TIPO[tipo] || CORES_TIPO.abastecimento;

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 14;

  // 1. Cabeçalho Corporativo
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, 28, 3, 3, 'F');

  doc.setFillColor(cfg.r, cfg.g, cfg.b);
  doc.rect(margin, y, 4, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(cfg.titulo, margin + 8, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(cfg.subtitulo, margin + 8, y + 16);
  doc.text(
    `Unidade / Filial: ${dados.filial || 'Filial 1'}   |   Emissao: ${formatarDataBR(dados.data)} as ${dados.hora || '--:--'}`,
    margin + 8,
    y + 22.5
  );

  // Badge número da requisição
  const numeroReq = dados.numero || `REQ-${new Date().getFullYear()}-0001`;
  doc.setFillColor(cfg.r, cfg.g, cfg.b);
  doc.roundedRect(pageW - margin - 44, y + 5, 40, 11, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(numeroReq, pageW - margin - 24, y + 12, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('JSA Solucoes Tecnologicas', pageW - margin - 24, y + 22.5, { align: 'center' });

  y += 34;

  // Helper de seção
  const desenharTituloSecao = (titulo) => {
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y, contentW, 7.5, 1.5, 1.5, 'F');
    doc.setFillColor(cfg.r, cfg.g, cfg.b);
    doc.rect(margin, y, 2.5, 7.5, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(titulo, margin + 5, y + 5.2);
    y += 10;
  };

  const desenharLinhaCampos = (campos = []) => {
    const colW = contentW / campos.length;
    campos.forEach((c, idx) => {
      const x = margin + idx * colW;
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(x, y, colW - 2, 13, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(String(c.label || '').toUpperCase(), x + 2.5, y + 4.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      const val = String(c.value || '-').slice(0, 42);
      doc.text(val, x + 2.5, y + 10);
    });
    y += 15.5;
  };

  // 2. Identificação do Veículo e Condutor
  desenharTituloSecao('1. DADOS DO VEICULO E SOLICITACAO');
  desenharLinhaCampos([
    { label: 'Placa / Patrimonio', value: dados.placa || 'Nao informada' },
    { label: 'Modelo / Veiculo', value: dados.modeloVeiculo || 'Nao informado' },
    { label: 'KM / Horimetro Atual', value: dados.km ? `${Number(dados.km).toLocaleString('pt-BR')} km` : '-' },
  ]);
  desenharLinhaCampos([
    { label: 'Motorista / Condutor', value: dados.motorista || '-' },
    { label: 'Autorizado Por', value: dados.autorizadoPor || '-' },
    { label: 'Posto / Oficina / Fornecedor', value: dados.fornecedor || 'A definir' },
  ]);

  y += 2;

  // 3. Detalhes Específicos por Tipo
  if (tipo === 'abastecimento') {
    desenharTituloSecao('2. DETALHES DO ABASTECIMENTO AUTORIZADO');
    const qtdTxt = dados.completarTanque
      ? 'COMPLETAR TANQUE'
      : dados.litros
        ? `${Number(dados.litros).toLocaleString('pt-BR')} Litros`
        : 'Conforme necessidade';
    desenharLinhaCampos([
      { label: 'Combustivel / Insumo', value: dados.tipoCombustivel || 'Diesel S10' },
      { label: 'Quantidade Autorizada', value: qtdTxt },
      { label: 'Valor Limite / Estimado', value: formatarMoeda(dados.valorEstimado) },
    ]);
  } else if (tipo === 'manutencao') {
    desenharTituloSecao('2. DETALHES DA MANUTENCAO SOLICITADA');
    desenharLinhaCampos([
      { label: 'Tipo de Manutencao', value: dados.categoriaManutencao || 'Corretiva / Mecanica' },
      { label: 'Nivel de Urgencia', value: dados.urgencia || 'Normal' },
      { label: 'Valor Orcado / Limite', value: formatarMoeda(dados.valorEstimado) },
    ]);

    // Caixa de descrição do serviço / peças
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    const descLinhas = doc.splitTextToSize(
      String(dados.descricaoServico || 'Sem descricao detalhada informada.'),
      contentW - 6
    );
    const alturaDesc = Math.max(20, descLinhas.length * 4.8 + 9);
    doc.roundedRect(margin, y, contentW, alturaDesc, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('DESCRICAO DO PROBLEMA / SERVICOS E PECAS AUTORIZADAS', margin + 3, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(descLinhas, margin + 3, y + 9.5);
    y += alturaDesc + 4;
  } else {
    desenharTituloSecao('2. DETALHES DA TROCA DE OLEO E FILTROS');
    desenharLinhaCampos([
      { label: 'Tipo / Viscosidade do Oleo', value: dados.tipoOleo || '15W40' },
      { label: 'Quantidade de Oleo', value: dados.litrosOleo ? `${Number(dados.litrosOleo).toLocaleString('pt-BR')} Litros` : '-' },
      { label: 'Proxima Troca (KM)', value: dados.proximaTrocaKm ? `${Number(dados.proximaTrocaKm).toLocaleString('pt-BR')} km` : '-' },
    ]);

    const filtros = Array.isArray(dados.filtrosSelecionados) && dados.filtrosSelecionados.length > 0
      ? dados.filtrosSelecionados.join('  •  ')
      : 'Somente troca de oleo (nenhum filtro selecionado)';

    desenharLinhaCampos([
      { label: 'Filtros Autorizados para Substituicao', value: filtros },
      { label: 'Valor Estimado / Limite', value: formatarMoeda(dados.valorEstimado) },
    ]);
  }

  // 4. Observações Gerais
  desenharTituloSecao('3. OBSERVACOES / INSTRUCOES ADICIONAIS');
  const obsTexto = String(dados.observacoes || '').trim() || 'Apresentar nota fiscal / cupom fiscal ao financeiro apos a execucao.';
  const obsLinhas = doc.splitTextToSize(obsTexto, contentW - 6);
  const alturaObs = Math.max(16, obsLinhas.length * 4.5 + 8);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, contentW, alturaObs, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(obsLinhas, margin + 3, y + 6);
  y += alturaObs + 6;

  // 5. QR Code de Autenticidade + Carimbo (inclui litragem ou serviço conforme o tipo da requisição)
  try {
    const qrObj = {
      req: numeroReq,
      tipo,
      filial: dados.filial || 'Filial 1',
      placa: dados.placa || '',
      motorista: dados.motorista || '',
      data: dados.data || '',
    };

    if (tipo === 'abastecimento') {
      qrObj.combustivel = dados.tipoCombustivel || 'Diesel S10';
      qrObj.litros = dados.completarTanque
        ? 'Completar Tanque'
        : dados.litros
          ? `${Number(dados.litros)} L`
          : 'Conforme necessidade';
    } else if (tipo === 'manutencao') {
      qrObj.categoria = dados.categoriaManutencao || 'Manutencao';
      qrObj.servico = String(dados.descricaoServico || '').trim().slice(0, 180);
      if (dados.urgencia) qrObj.urgencia = dados.urgencia;
    } else if (tipo === 'troca_oleo') {
      qrObj.oleo = dados.tipoOleo || '15W40';
      qrObj.litros = dados.litrosOleo ? `${Number(dados.litrosOleo)} L` : '-';
      qrObj.servico =
        Array.isArray(dados.filtrosSelecionados) && dados.filtrosSelecionados.length > 0
          ? `Troca de oleo + ${dados.filtrosSelecionados.join(', ')}`
          : 'Troca de oleo';
      if (dados.proximaTrocaKm) qrObj.proximaTrocaKm = `${Number(dados.proximaTrocaKm)} km`;
    }

    if (Number(dados.valorEstimado) > 0) {
      qrObj.valor = `R$ ${Number(dados.valorEstimado).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }

    qrObj.Autorizado = dados.autorizadoPor || 'Gestor';

    const qrPayload = JSON.stringify(qrObj);
    const qrDataUrl = await gerarQRCodeDataURL(qrPayload);
    if (qrDataUrl) {
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(margin, y, contentW, 28, 2, 2, 'FD');
      doc.addImage(qrDataUrl, 'PNG', margin + 3, y + 2, 24, 24, undefined, 'NONE');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('VALIDACAO DIGITAL DA REQUISICAO', margin + 31, y + 8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Protocolo: ${numeroReq}   •   Unidade: ${dados.filial || 'Filial 1'}`, margin + 31, y + 14);
      doc.text('Documento valido exclusivamente mediante assinatura do autorizador e apresentacao no posto/oficina.', margin + 31, y + 20);
      y += 34;
    }
  } catch (_) {
    y += 4;
  }

  // 6. Assinaturas
  const assY = Math.max(y + 12, 248);
  const sigW = (contentW - 14) / 3;
  const assinaturas = [
    { titulo: 'Motorista / Solicitante', sub: dados.motorista || 'Assinatura' },
    { titulo: 'Gestor / Autorizador', sub: dados.autorizadoPor || 'Assinatura' },
    { titulo: 'Posto / Oficina Executora', sub: dados.fornecedor || 'Carimbo e Assinatura' },
  ];

  assinaturas.forEach((a, i) => {
    const x = margin + i * (sigW + 7);
    doc.setDrawColor(100, 116, 139);
    doc.line(x, assY, x + sigW, assY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(a.titulo, x + sigW / 2, assY + 4.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(a.sub).slice(0, 28), x + sigW / 2, assY + 8.5, { align: 'center' });
  });

  // Rodapé
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Emitido via JSA Gestao Financeira & Frota • ${new Date().toLocaleString('pt-BR')}`,
    pageW / 2,
    288,
    { align: 'center' }
  );

  return doc;
}

export async function gerarRequisicaoFrotaBlob(dados = {}) {
  const doc = await gerarRequisicaoFrotaPDF(dados);
  return doc.output('blob');
}
