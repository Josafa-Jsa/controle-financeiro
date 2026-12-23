import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalReciboDiaria.jsx
import React, { useRef } from 'react';
import { jsPDF } from 'jspdf';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

/**
 * Converte valor numérico em extenso básico em português para recibos
 */
function valorPorExtenso(valor) {
  const v = parseFloat(valor);
  if (isNaN(v) || v <= 0) return 'zero reais';

  const unidades = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
  const dezenas1 = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const dezenas = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const centenas = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

  function converterCentena(n) {
    if (n === 100) return 'cem';
    let res = '';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;

    if (c > 0) res += centenas[c];

    if (d === 1) {
      if (res) res += ' e ';
      res += dezenas1[u];
      return res;
    }

    if (d > 1) {
      if (res) res += ' e ';
      res += dezenas[d];
    }

    if (u > 0) {
      if (res) res += ' e ';
      res += unidades[u];
    }

    return res;
  }

  const inteiro = Math.floor(v);
  const centavos = Math.round((v - inteiro) * 100);

  let texto = '';
  if (inteiro === 0) {
    texto = 'zero reais';
  } else if (inteiro < 1000) {
    texto = converterCentena(inteiro) + (inteiro === 1 ? ' real' : ' reais');
  } else if (inteiro < 1000000) {
    const milhares = Math.floor(inteiro / 1000);
    const resto = inteiro % 1000;
    const txtMil = milhares === 1 ? 'mil' : `${converterCentena(milhares)} mil`;
    const txtResto = resto > 0 ? (resto < 100 || resto % 100 === 0 ? ' e ' : ' ') + converterCentena(resto) : '';
    texto = `${txtMil}${txtResto} reais`;
  } else {
    texto = `${inteiro.toLocaleString('pt-BR')} reais`;
  }

  if (centavos > 0) {
    texto += ` e ${converterCentena(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`;
  }

  return texto;
}

export default function ModalReciboDiaria({
  isOpen,
  onClose,
  diaria = null,
}) {
  const reciboRef = useRef(null);

  if (!isOpen || !diaria) return null;

  const valorNum = parseFloat(diaria.valor) || 0;
  const valorFormatado = valorNum.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  const extenso = valorPorExtenso(valorNum);

  const dataExibicao = `${String(diaria.dia).padStart(2, '0')}/${String(diaria.mes).padStart(2, '0')}/${diaria.ano}`;
  const horaPeriodo = `${diaria.horaInicio || '08:00'} às ${diaria.horaTermino || '17:00'}`;

  // Impressão via navegador
  const handleImprimir = () => {
    window.print();
  };

  // Download do Recibo em PDF
  const handleGerarPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const margin = 14;
      const contentWidth = doc.internal.pageSize.getWidth() - margin * 2;

      // Top Header
      doc.setFillColor(15, 23, 42); // Navy Escuro
      doc.rect(margin, 12, contentWidth, 20, 'F');
      doc.setFillColor(245, 158, 11); // Âmbar
      doc.rect(margin, 31, contentWidth, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.text('BIG MASTER SUPERMERCADOS', margin + 6, 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text('RECIBO DE PAGAMENTO DE DIÁRIA DE PRESTAÇÃO DE SERVIÇO', margin + 6, 26);

      // Caixa de Valor
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(251, 191, 36);
      doc.text(valorFormatado, doc.internal.pageSize.getWidth() - margin - 6, 23, { align: 'right' });

      // Dados do Recibo
      const boxTop = 38;
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, boxTop, contentWidth, 38, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.rect(margin, boxTop, contentWidth, 38, 'S');

      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);

      doc.setFont('helvetica', 'bold');
      doc.text('Colaborador / Diarista:', margin + 5, boxTop + 8);
      doc.setFont('helvetica', 'normal');
      doc.text(String(diaria.colaboradorNome || 'Não informado').toUpperCase(), margin + 45, boxTop + 8);

      doc.setFont('helvetica', 'bold');
      doc.text('CPF:', margin + 125, boxTop + 8);
      doc.setFont('helvetica', 'normal');
      doc.text(diaria.colaboradorCpf || '---', margin + 135, boxTop + 8);

      doc.setFont('helvetica', 'bold');
      doc.text('Setor de Execução:', margin + 5, boxTop + 16);
      doc.setFont('helvetica', 'normal');
      doc.text(diaria.setor || 'Geral', margin + 40, boxTop + 16);

      doc.setFont('helvetica', 'bold');
      doc.text('Cargo / Função:', margin + 105, boxTop + 16);
      doc.setFont('helvetica', 'normal');
      doc.text(diaria.cargo || 'Operacional', margin + 133, boxTop + 16);

      doc.setFont('helvetica', 'bold');
      doc.text('Data do Serviço:', margin + 5, boxTop + 24);
      doc.setFont('helvetica', 'normal');
      doc.text(dataExibicao, margin + 35, boxTop + 24);

      doc.setFont('helvetica', 'bold');
      doc.text('Horário Cumprido:', margin + 80, boxTop + 24);
      doc.setFont('helvetica', 'normal');
      doc.text(horaPeriodo, margin + 112, boxTop + 24);

      doc.setFont('helvetica', 'bold');
      doc.text('Valor da Diária:', margin + 5, boxTop + 32);
      doc.setFont('helvetica', 'normal');
      doc.text(`${valorFormatado} (${extenso})`, margin + 33, boxTop + 32);

      // Texto de Declaração / Quitação
      const textoTop = boxTop + 48;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);

      const textoDeclaracao =
        `Recebi(emos) de BIG MASTER SUPERMERCADOS, a quantia líquida de ${valorFormatado} (${extenso}), ` +
        `referente ao pagamento da diária de serviços prestados no setor de ${diaria.setor || 'Geral'}, exercendo o cargo/função de ` +
        `${diaria.cargo || 'Operacional'}, realizada no dia ${dataExibicao}, no período das ${horaPeriodo}.\n\n` +
        `Pelo que firmo(amos) o presente recibo dando plena, rasa e irrevogável quitação de todos os valores e direitos decorrentes da referida diária.`;

      doc.text(textoDeclaracao, margin, textoTop, { maxWidth: contentWidth, align: 'justify', lineHeightFactor: 1.4 });

      // Seção de Assinaturas
      const assinaturasY = textoTop + 55;
      const colWidth = (contentWidth - 20) / 2;

      // Linha 1: Assinatura do Colaborador
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.4);
      doc.line(margin, assinaturasY, margin + colWidth, assinaturasY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('ASSINATURA DO COLABORADOR / PRESTADOR', margin + colWidth / 2, assinaturasY + 5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(String(diaria.colaboradorNome || '').toUpperCase(), margin + colWidth / 2, assinaturasY + 9.5, { align: 'center' });
      doc.text(`CPF: ${diaria.colaboradorCpf || '---'}`, margin + colWidth / 2, assinaturasY + 13.5, { align: 'center' });

      // Linha 2: Responsável pelo Pagamento / RH
      const col2X = margin + colWidth + 20;
      doc.line(col2X, assinaturasY, col2X + colWidth, assinaturasY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('RESPONSÁVEL PELO PAGAMENTO / RH', col2X + colWidth / 2, assinaturasY + 5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('BIG MASTER SUPERMERCADOS', col2X + colWidth / 2, assinaturasY + 9.5, { align: 'center' });
      doc.text(`Data: ${dataExibicao}`, col2X + colWidth / 2, assinaturasY + 13.5, { align: 'center' });

      const nomeArquivo = `Recibo_Diaria_${String(diaria.colaboradorNome || 'Colaborador').replace(/\s+/g, '_')}_${dataExibicao.replace(/\//g, '-')}.pdf`;
      doc.save(nomeArquivo);
      toast.success('Recibo de Diária baixado em PDF com sucesso!');
    } catch (e) {
      console.error('Erro ao gerar PDF do recibo:', e);
      toast.error('Erro ao gerar PDF: ' + (e.message || 'Erro inesperado'));
    }
  };

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 999999 }}>
      <div
        className="modal-box modal-lg rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          width: '94%',
          maxHeight: '92vh',
          background: '#0b1120',
          border: '1px solid #f59e0b',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(245, 158, 11, 0.25)',
        }}
      >
        {/* CABEÇALHO DO MODAL */}
        <div
          style={{
            background: 'linear-gradient(135deg, #451a03 0%, #0f172a 100%)',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #fbbf24',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '26px' }}>🧾</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                Recibo de Pagamento de Diária
              </h2>
              <span style={{ color: '#fde68a', fontSize: '12px', fontWeight: 600 }}>
                Comprovante oficial de quitação com campo de assinatura do colaborador
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleImprimir}
              style={{
                background: 'rgba(0, 0, 0, 0.35)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#ffffff',
                padding: '6px 12px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>🖨️</span> Imprimir
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(0, 0, 0, 0.35)',
                border: 'none',
                color: '#ffffff',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* CORPO DO RECIBO (VISUAL E IMPRESSÃO) */}
        <div
          ref={reciboRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px 28px',
            background: '#070c18',
            color: '#f8fafc',
          }}
        >
          {/* Card Formal do Recibo */}
          <div
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '14px',
              padding: '24px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
            }}
          >
            {/* Topo do Recibo */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '2px solid #334155',
                paddingBottom: '16px',
                marginBottom: '20px',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', color: '#f59e0b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Comprovante de Diária
                </span>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 900, color: '#ffffff' }}>
                  BIG MASTER SUPERMERCADOS
                </h3>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Gestão de Pessoas & Recursos Humanos
                </span>
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: '1px solid #f59e0b',
                  borderRadius: '10px',
                  padding: '10px 18px',
                  textAlign: 'right',
                }}
              >
                <span style={{ fontSize: '11px', color: '#fbbf24', textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                  Valor da Diária
                </span>
                <span style={{ fontSize: '22px', fontWeight: 900, color: '#fbbf24' }}>
                  {valorFormatado}
                </span>
              </div>
            </div>

            {/* Grid com Dados do Serviço */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                background: '#131d31',
                padding: '16px',
                borderRadius: '10px',
                border: '1px solid #1e293b',
                marginBottom: '20px',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Colaborador / Diarista</span>
                <strong style={{ fontSize: '13.5px', color: '#f8fafc' }}>{diaria.colaboradorNome}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>CPF / Documento</span>
                <strong style={{ fontSize: '13px', color: '#cbd5e1' }}>{diaria.colaboradorCpf || 'Não informado'}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Setor de Atuação</span>
                <strong style={{ fontSize: '13px', color: '#38bdf8' }}>{diaria.setor || 'Geral'}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Cargo / Função a Exercer</span>
                <strong style={{ fontSize: '13px', color: '#fbbf24' }}>{diaria.cargo || 'Operacional'}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Data da Diária (Dia/Mês/Ano)</span>
                <strong style={{ fontSize: '13px', color: '#f8fafc' }}>📅 {dataExibicao}</strong>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Horário (Início - Término)</span>
                <strong style={{ fontSize: '13px', color: '#34d399' }}>⏰ {horaPeriodo}</strong>
              </div>
            </div>

            {/* Texto Formal de Quitação */}
            <div
              style={{
                fontSize: '13px',
                lineHeight: 1.6,
                color: '#cbd5e1',
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '16px',
                borderRadius: '8px',
                borderLeft: '4px solid #f59e0b',
                marginBottom: '28px',
              }}
            >
              Recebi(emos) de <strong>BIG MASTER SUPERMERCADOS</strong> a quantia líquida de{' '}
              <strong style={{ color: '#fbbf24' }}>{valorFormatado}</strong> (<em>{extenso}</em>), referente à diária de
              serviço prestado no setor de <strong>{diaria.setor || 'Geral'}</strong>, desempenhando a função de{' '}
              <strong>{diaria.cargo || 'Operacional'}</strong> no dia <strong>{dataExibicao}</strong>, no horário das{' '}
              <strong>{horaPeriodo}</strong>, dando plena, geral e irrevogável quitação.
            </div>

            {/* SEÇÃO SOLICITADA: CAMPO PARA QUE O COLABORADOR ASSINE */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '24px',
                paddingTop: '16px',
                borderTop: '1px dashed #334155',
              }}
            >
              {/* Campo 1: Assinatura do Colaborador */}
              <div
                style={{
                  background: '#131d31',
                  border: '1px dashed #38bdf8',
                  borderRadius: '10px',
                  padding: '16px 20px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '22px' }}>
                  ✍️ Assinatura do Colaborador / Diarista
                </div>
                <div style={{ height: '36px', borderBottom: '2px solid #cbd5e1', margin: '0 20px 8px 20px' }}></div>
                <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '13px' }}>
                  {String(diaria.colaboradorNome || 'COLABORADOR').toUpperCase()}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                  CPF: {diaria.colaboradorCpf || 'Não informado'}
                </div>
              </div>

              {/* Campo 2: Visto do RH / Responsável */}
              <div
                style={{
                  background: '#131d31',
                  border: '1px dashed #f59e0b',
                  borderRadius: '10px',
                  padding: '16px 20px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 800, textTransform: 'uppercase', marginBottom: '22px' }}>
                  🏢 Responsável pelo Pagamento / RH
                </div>
                <div style={{ height: '36px', borderBottom: '2px solid #cbd5e1', margin: '0 20px 8px 20px' }}></div>
                <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '13px' }}>
                  BIG MASTER SUPERMERCADOS
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                  Data do Pagamento: {dataExibicao}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RODAPÉ DO MODAL */}
        <div
          style={{
            background: '#0f172a',
            padding: '14px 24px',
            borderTop: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>
            Recibo gerado para: <strong style={{ color: '#f8fafc' }}>{diaria.colaboradorNome}</strong> ({dataExibicao})
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#1e293b',
                border: '1px solid #475569',
                color: '#cbd5e1',
                padding: '9px 18px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Fechar
            </button>

            <button
              type="button"
              onClick={handleGerarPDF}
              style={{
                background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                border: '1px solid #f59e0b',
                color: '#ffffff',
                padding: '9px 22px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)',
              }}
            >
              <span>📄</span> Baixar Recibo em PDF
            </button>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
