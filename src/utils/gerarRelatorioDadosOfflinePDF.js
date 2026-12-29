// src/utils/gerarRelatorioDadosOfflinePDF.js
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';

function fmtDataHora(iso) {
  if (!iso) return '-';
  try {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return String(iso);
    return dt.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export async function gerarRelatorioDadosOfflinePDF({
  registros = [],
  responsavel = 'Operador',
  filial = 'Filial',
} = {}) {
  const lista = Array.isArray(registros) ? registros : [];
  const pendentes = lista.filter((r) => r.statusSync !== 'Sincronizado').length;
  const sincronizados = lista.length - pendentes;
  const modulosUnicos = new Set(lista.map((r) => r.modulo).filter(Boolean)).size;
  const emissao = new Date().toLocaleString('pt-BR');

  // Monta QR Code conciso para matriz aberta e leitura instantânea
  const linhasQr = [
    'JSA REGISTROS OFFLINE',
    `Filial: ${filial} | Resp: ${responsavel}`,
    `Total: ${lista.length} | Pend: ${pendentes} | Sinc: ${sincronizados}`,
    `Emissao: ${emissao}`,
  ].join('\n');

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(linhasQr, {
      errorCorrectionLevel: 'L',
      margin: 2,
      width: 640,
      color: { dark: '#000000', light: '#ffffff' },
    });
  } catch {}

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentW = pageWidth - margin * 2;
  let y = 10;

  // Cabeçalho padrão JSA / Uniformes com QR Code nítido
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, 25, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `BIG MASTER SUPERMERCADOS • ${String(filial || 'GERAL').toUpperCase()} • RELATÓRIO DE REGISTROS OFFLINE`,
    margin + 5,
    y + 7
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Auditoria completa de inserções, alterações e exclusões registradas offline no aplicativo',
    margin + 5,
    y + 13
  );
  doc.setFontSize(7.4);
  doc.setTextColor(56, 189, 248);
  doc.text(`EMISSÃO: ${emissao}  |  RESP: ${responsavel} (${filial})`, margin + 5, y + 19.5);

  if (qrDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageWidth - margin - 23.5, y + 1.5, 22, 22, 1.2, 1.2, 'F');
      doc.addImage(qrDataUrl, 'PNG', pageWidth - margin - 22.5, y + 2.5, 20, 20, undefined, 'NONE');
    } catch {}
  }

  y += 28.5;

  // KPIs
  const cardW = (contentW - 9) / 4;
  const cardH = 14;
  const kpis = [
    { label: 'TOTAL REGISTRADO OFFLINE', val: `${lista.length} registro(s)`, bg: [240, 249, 255], border: [186, 230, 253], text: [2, 132, 199] },
    { label: 'PENDENTES DE ENVIO', val: `${pendentes} pendente(s)`, bg: [255, 251, 235], border: [253, 230, 138], text: [180, 83, 9] },
    { label: 'JÁ SINCRONIZADOS', val: `${sincronizados} enviado(s)`, bg: [240, 253, 244], border: [187, 247, 208], text: [5, 150, 105] },
    { label: 'MÓDULOS UTILIZADOS', val: `${modulosUnicos} módulo(s)`, bg: [250, 245, 255], border: [233, 213, 255], text: [126, 34, 206] },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (cardW + 3);
    doc.setFillColor(...k.bg);
    doc.setDrawColor(...k.border);
    doc.roundedRect(x, y, cardW, cardH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + cardW / 2, y + 5, { align: 'center' });
    doc.setFontSize(10);
    doc.setTextColor(...k.text);
    doc.text(k.val, x + cardW / 2, y + 10.8, { align: 'center' });
  });

  y += cardH + 5;

  const body = lista.map((r, i) => [
    String(i + 1),
    fmtDataHora(r.createdAt),
    r.modulo || 'Sistema',
    r.acao || r.method || '-',
    r.userFilial || '-',
    r.userName || r.userEmail || '-',
    r.resumo || '-',
    r.statusSync === 'Sincronizado'
      ? `SINCRONIZADO\n(${fmtDataHora(r.sincronizadoEm)})`
      : 'PENDENTE OFFLINE',
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [['#', 'DATA / HORA', 'MÓDULO', 'AÇÃO', 'FILIAL', 'USUÁRIO', 'RESUMO DO REGISTRO', 'STATUS SYNC']],
    body: body.length > 0 ? body : [['-', '-', '-', '-', '-', '-', 'Nenhum registro offline encontrado.', '-']],
    theme: 'grid',
    styles: {
      fontSize: 7.4,
      cellPadding: 2,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.4,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 34, fontStyle: 'bold', textColor: [2, 132, 199] },
      3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 36 },
      6: { cellWidth: 90 },
      7: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const txt = String(data.cell.raw || '');
        if (txt.includes('SINCRONIZADO')) {
          data.cell.styles.textColor = [5, 150, 105];
          data.cell.styles.fillColor = [240, 253, 244];
        } else if (txt.includes('PENDENTE')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [255, 251, 235];
        }
      }
    },
    didDrawPage: () => {
      const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
      const totalPages = doc.internal.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.', margin, pageHeight - 6);
      doc.text(`Página ${pageNum} de ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
    },
  });

  const dataArq = new Date().toISOString().slice(0, 10);
  doc.save(`Relatorio_Registros_Offline_${String(filial || 'JSA').replace(/\s+/g, '_')}_${dataArq}.pdf`);
}
