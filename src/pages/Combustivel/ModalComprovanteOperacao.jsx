// src/pages/Combustivel/ModalComprovanteOperacao.jsx
import React, { useState, useEffect, useRef } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import { gerarQRCodeDataURL } from '../../utils/qrCodeService';
import { baixarComprovanteAbastecimentoPDF } from '../../utils/gerarComprovanteAbastecimentoPDF';
import { listarTanques } from '../../services/combustivelHerbicidasService';
import '../../components/Visual Geral do Sistema/modal.css';

/**
 * Converte qualquer ID de protocolo para o padrão solicitado:
 * - ENT- para Entradas
 * - SD- para Saídas, Baixas, Abastecimentos e Aplicações
 */
export function formatarProtocolo(id, ehEntrada) {
  if (!id) {
    const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    return ehEntrada ? `ENT-${sufixo}` : `SD-${sufixo}`;
  }
  const limpo = String(id).trim();
  if (ehEntrada) {
    if (limpo.startsWith('ENT-')) return limpo;
    if (limpo.startsWith('ENTR-')) return limpo.replace(/^ENTR-/i, 'ENT-');
    return `ENT-${limpo.replace(/^(BAIXA-|ABAST-|HERB-|COMP-ABAST-)/i, '')}`;
  } else {
    if (limpo.startsWith('SD-')) return limpo;
    if (limpo.startsWith('BAIXA-')) return limpo.replace(/^BAIXA-/i, 'SD-');
    if (limpo.startsWith('ABAST-')) return limpo.replace(/^ABAST-/i, 'SD-');
    if (limpo.startsWith('HERB-')) return limpo.replace(/^HERB-/i, 'SD-HERB-');
    return `SD-${limpo.replace(/^(ENTR-|ENT-|COMP-ABAST-)/i, '')}`;
  }
}

/**
 * Formata a data e hora de emissão iniciando com dia, mês e ano e hora:
 * Ex: 24/11/2026 às 11:21
 */
export function formatarDataHoraEmissao(dataStr, horaStr) {
  let diaMesAno = '';
  if (dataStr) {
    const limpo = String(dataStr).trim();
    const partes = limpo.split(/[-/]/);
    if (partes.length === 3) {
      if (partes[0].length === 4) {
        // YYYY-MM-DD -> DD/MM/YYYY
        diaMesAno = `${partes[2].padStart(2, '0')}/${partes[1].padStart(2, '0')}/${partes[0]}`;
      } else {
        // DD/MM/YYYY
        diaMesAno = `${partes[0].padStart(2, '0')}/${partes[1].padStart(2, '0')}/${partes[2]}`;
      }
    } else {
      diaMesAno = limpo;
    }
  } else {
    const agora = new Date();
    diaMesAno = `${String(agora.getDate()).padStart(2, '0')}/${String(agora.getMonth() + 1).padStart(2, '0')}/${agora.getFullYear()}`;
  }

  const horaFormatada = horaStr ? String(horaStr).trim() : new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${diaMesAno} às ${horaFormatada}`;
}

export default function ModalComprovanteOperacao({ isOpen, onClose, dados }) {
  const [formatoImpressao, setFormatoImpressao] = useState('bobina'); // 'bobina' | 'a4'
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const tipo = dados?.tipoOperacao || 'abastecimento';
  const ehEntrada = tipo === 'entrada';
  const ehAbastecimento = tipo === 'abastecimento';
  const ehHerbicida = tipo === 'herbicida';
  const ehBaixa = tipo === 'baixa';

  let badgeTexto = 'ABASTECIMENTO DE VEÍCULO / FROTA (-)';
  let badgeTituloCupom = 'COMPROVANTE GERENCIAL DE ABASTECIMENTO';
  let badgeCor = '#f59e0b';

  if (ehEntrada) {
    badgeTexto = 'ENTRADA / REABASTECIMENTO NO TANQUE (+)';
    badgeTituloCupom = 'COMPROVANTE GERENCIAL DE ENTRADA NO TANQUE';
    badgeCor = '#10b981';
  } else if (ehHerbicida) {
    badgeTexto = 'APLICAÇÃO DE DEFENSIVO / HERBICIDA (-)';
    badgeTituloCupom = 'COMPROVANTE GERENCIAL DE APLICAÇÃO DE HERBICIDA';
    badgeCor = '#10b981';
  } else if (ehBaixa) {
    badgeTexto = 'BAIXA / SAÍDA DIRETA DO RESERVATÓRIO (-)';
    badgeTituloCupom = 'COMPROVANTE GERENCIAL DE BAIXA NO RESERVATÓRIO';
    badgeCor = '#ef4444';
  }

  const filial = String(dados?.filial || 'Filial 1').trim();
  const tanquesDisponiveis = listarTanques(filial);
  const tanqueEncontrado = (tanquesDisponiveis || []).find((t) =>
    (dados?.tanqueId && t.id === dados.tanqueId) ||
    (dados?.tipoCombustivel && t.nome.toLowerCase().includes(String(dados.tipoCombustivel).toLowerCase())) ||
    (t.id === 'diesel_s10')
  ) || tanquesDisponiveis[0] || {};

  const litrosNum = Number(dados?.litros) || 0;
  const tanqueNome = String(dados?.tanqueNome || tanqueEncontrado?.nome || dados?.tipoCombustivel || 'Tanque Central').trim();
  const cap = Number(dados?.capacidade) || Number(tanqueEncontrado?.capacidade) || 5000;
  const novoS = !isNaN(Number(dados?.novoSaldo)) ? Number(dados.novoSaldo) : (Number(tanqueEncontrado?.saldoAtual) || 0);
  const saldoAnt = !isNaN(Number(dados?.saldoAnterior))
    ? Number(dados.saldoAnterior)
    : (ehEntrada ? novoS - litrosNum : novoS + litrosNum);
  const percOcupacao = cap > 0 ? Math.min(100, Math.max(0, Math.round((novoS / cap) * 100))) : 0;

  const motoristaNome = String(dados?.motorista || dados?.fornecedor || dados?.aplicador || 'Motorista / Condutor').trim();
  const responsavelNome = String(dados?.responsavel || dados?.colaborador || dados?.usuarioRegistro || 'Operador JSA').trim();
  
  // Protocolo: ENT- para Entradas, SD- para Saídas/Baixas/Abastecimentos
  const docId = formatarProtocolo(dados?.id, ehEntrada);
  // Emissão: Inicia com dia, mês, ano e hora
  const dataHoraEmissao = formatarDataHoraEmissao(dados?.data, dados?.hora);

  // Status de ocupação do tanque
  let statusNivel = 'Normal';
  if (percOcupacao <= 15) statusNivel = 'Crítico';
  else if (percOcupacao <= 30) statusNivel = 'Atenção';

  // Geração de QR Code com dados autenticados da movimentação
  useEffect(() => {
    if (isOpen && dados) {
      const qrPayload = JSON.stringify({
        doc: 'COMPROVANTE GERENCIAL DE ABASTECIMENTO',
        filial,
        protocolo: docId,
        operacao: badgeTexto,
        volume: `${ehEntrada ? '+' : '-'} ${litrosNum.toLocaleString('pt-BR')} L`,
        tanque: tanqueNome,
        veiculo: dados?.placa || (ehEntrada ? 'Distribuidora' : 'Frota Interna'),
        km: dados?.km ? `${Number(dados.km).toLocaleString('pt-BR')} km` : 'N/I',
        condutor: motoristaNome,
        responsavel: responsavelNome,
        emissao: dataHoraEmissao,
        sistema: 'JSA Gestão Financeira & Frotas',
      });

      gerarQRCodeDataURL(qrPayload, { width: 512, margin: 1 })
        .then((url) => setQrCodeDataUrl(url))
        .catch(() => setQrCodeDataUrl(null));
    }
  }, [isOpen, dados, tipo, litrosNum, filial, docId, dataHoraEmissao]);

  if (!isOpen || !dados) return null;

  const handleBaixarPDF = async () => {
    try {
      setBaixandoPdf(true);
      await baixarComprovanteAbastecimentoPDF(dados, `Comprovante_${docId}.pdf`, qrCodeDataUrl);
    } catch (err) {
      console.error('Erro ao baixar PDF:', err);
    } finally {
      setBaixandoPdf(false);
    }
  };

  const handleImprimir = () => {
    try {
      const isBobina = formatoImpressao === 'bobina';
      const litrosFormatado = litrosNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const saldoAntFmt = !isNaN(saldoAnt) ? `${saldoAnt.toLocaleString('pt-BR')} L` : '-';
      const novoSFmt = !isNaN(novoS) ? `${novoS.toLocaleString('pt-BR')} L` : '-';

      const printableHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>Comprovante - ${docId}</title>
          <style>
            @page {
              size: ${isBobina ? '80mm auto' : 'A4 portrait'};
              margin: ${isBobina ? '2mm 3mm' : '8mm 12mm'};
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: ${isBobina ? "'Courier New', Courier, monospace" : 'Arial, Helvetica, sans-serif'};
              font-size: ${isBobina ? '10px' : '11px'};
              line-height: 1.38;
              color: #0f172a;
              background: #ffffff;
              width: ${isBobina ? '74mm' : '100%'};
              max-width: ${isBobina ? '74mm' : '650px'};
              margin: 0 auto;
              padding: ${isBobina ? '4mm 1mm' : '10px 14px'};
            }
            .cupom-header {
              text-align: center;
              border-bottom: 1.5px dashed #0f172a;
              padding-bottom: 8px;
              margin-bottom: 10px;
            }
            .cupom-title {
              font-size: ${isBobina ? '12px' : '13px'};
              font-weight: 900;
              letter-spacing: 0.5px;
            }
            .cupom-sub {
              font-size: ${isBobina ? '10.5px' : '11.5px'};
              font-weight: 800;
              margin-top: 2px;
            }
            .cupom-empresa {
              font-size: ${isBobina ? '11px' : '12px'};
              font-weight: 900;
              margin-top: 4px;
              text-transform: uppercase;
            }
            .cupom-meta {
              font-size: 9.5px;
              border-bottom: 1px dashed #cbd5e1;
              padding-bottom: 6px;
              margin-bottom: 8px;
            }
            .section-title {
              font-weight: 800;
              font-size: 10px;
              border-bottom: 1px solid #0f172a;
              padding-bottom: 2px;
              margin: 8px 0 4px 0;
              text-transform: uppercase;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 9.5px;
            }
            th {
              border-bottom: 1px dashed #64748b;
              text-align: left;
              padding: 3px 0;
              font-weight: 800;
            }
            td {
              padding: 2.5px 0;
              border-bottom: 1px dotted #e2e8f0;
            }
            .text-right {
              text-align: right;
            }
            .kpi-box {
              background: #f8fafc;
              border: 1px solid #cbd5e1;
              border-radius: 4px;
              padding: 6px 8px;
              margin: 8px 0;
              font-size: 10px;
            }
            .kpi-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 2px;
            }
            .detail-row {
              margin-bottom: 2px;
              font-size: 9.5px;
            }
            .qrcode-section {
              border-top: 1.5px solid #0f172a;
              padding-top: 10px;
              margin-top: 12px;
              text-align: center;
            }
            .qrcode-img {
              width: 135px;
              height: 135px;
              margin: 6px auto;
              display: block;
              border: 1px solid #0f172a;
              padding: 4px;
              border-radius: 4px;
            }
            .signature-box {
              margin-top: 22px;
              text-align: center;
            }
            .signature-line {
              border-bottom: 1px solid #0f172a;
              width: ${isBobina ? '200px' : '260px'};
              margin: 0 auto 4px auto;
            }
            .footer-legal {
              margin-top: 10px;
              border-top: 1px dashed #cbd5e1;
              padding-top: 6px;
              font-size: 7.5px;
              color: #64748b;
              text-align: center;
              line-height: 1.35;
            }
          </style>
        </head>
        <body>
          <div class="cupom-header">
            <div class="cupom-title">*** NÃO É DOCUMENTO FISCAL ***</div>
            <div class="cupom-sub">${badgeTituloCupom}</div>
            <div class="cupom-empresa">BIG MASTER SUPERMERCADOS • ${filial}</div>
            <div style="font-size: 8.5px; color: #475569; margin-top: 2px;">JSA SOLUÇÕES TECNOLÓGICAS • CONTROLE DE INSUMOS</div>
          </div>

          <div class="cupom-meta">
            <div><strong>PROTOCOLO:</strong> ${docId}</div>
            <div><strong>EMISSÃO  :</strong> ${dataHoraEmissao}</div>
            <div><strong>EMITENTE :</strong> ${responsavelNome}</div>
            <div><strong>OPERAÇÃO :</strong> ${badgeTexto}</div>
            <div><strong>TANQUE   :</strong> ${tanqueNome}</div>
          </div>

          <div class="section-title">1. SITUAÇÃO DO RESERVATÓRIO (TANQUE)</div>
          <table>
            <thead>
              <tr>
                <th>RESERVATÓRIO</th>
                <th class="text-right">SALDO</th>
                <th class="text-right">CAP.</th>
                <th class="text-right">%</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${tanqueNome}</td>
                <td class="text-right"><strong>${novoS.toLocaleString('pt-BR')}L</strong></td>
                <td class="text-right">${cap.toLocaleString('pt-BR')}L</td>
                <td class="text-right">${percOcupacao}%</td>
              </tr>
            </tbody>
          </table>

          <div class="kpi-box">
            <div style="font-weight: 800; border-bottom: 1px dashed #cbd5e1; padding-bottom: 2px; margin-bottom: 3px;">
              AUDITORIA DE ESTOQUE
            </div>
            <div class="kpi-row"><span>SALDO ANTERIOR :</span><strong>${saldoAntFmt}</strong></div>
            <div class="kpi-row"><span>MOVIMENTAÇÃO   :</span><strong style="color: ${ehEntrada ? '#047857' : '#b91c1c'};">${ehEntrada ? '+' : '-'} ${litrosFormatado} L</strong></div>
            <div class="kpi-row"><span>NOVO SALDO     :</span><strong style="color: #0284c7;">${novoSFmt} (${percOcupacao}%)</strong></div>
            <div class="kpi-row"><span>STATUS DO NÍVEL:</span><strong>${statusNivel}</strong></div>
          </div>

          <div class="section-title">2. DETALHES DO ABASTECIMENTO</div>
          <div style="margin: 6px 0 10px 0;">
            <div class="detail-row">
              <strong>VOLUME MOVIMENTADO:</strong> <span style="font-size: 11px; font-weight: 900; color: ${ehEntrada ? '#047857' : '#b91c1c'};">${ehEntrada ? '+' : '-'} ${litrosFormatado} Litros</span>
            </div>
            ${dados.placa ? `
              <div class="detail-row">
                <strong>VEÍCULO / PLACA   :</strong> <strong>${dados.placa}</strong> ${dados.km ? '• ' + Number(dados.km).toLocaleString('pt-BR') + ' km' : ''}
              </div>
            ` : ''}
            <div class="detail-row">
              <strong>CONDUTOR / MOTORISTA:</strong> <strong>${motoristaNome}</strong>
            </div>
            ${dados.destino || dados.motivo ? `
              <div class="detail-row">
                <strong>DESTINO / MOTIVO  :</strong> ${dados.destino || dados.motivo}
              </div>
            ` : ''}
            ${dados.fornecedor ? `
              <div class="detail-row">
                <strong>FORNECEDOR        :</strong> ${dados.fornecedor} ${dados.notaFiscal ? '• NF: ' + dados.notaFiscal : ''}
              </div>
            ` : ''}
            ${dados.valorTotal > 0 ? `
              <div class="detail-row">
                <strong>VALOR TOTAL DA NF :</strong> R$ ${Number(dados.valorTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            ` : ''}
            ${dados.setorTalhao ? `
              <div class="detail-row">
                <strong>SETOR / TALHÃO    :</strong> ${dados.setorTalhao} ${dados.alvoPraga ? '• Alvo: ' + dados.alvoPraga : ''}
              </div>
            ` : ''}
            <div class="detail-row">
              <strong>OBSERVAÇÕES       :</strong> ${dados.observacao || 'Nenhuma observação informada.'}
            </div>
          </div>

          <div class="qrcode-section">
            <div style="font-size: 10.5px; font-weight: 900; text-transform: uppercase;">
              AUTENTICAÇÃO DIGITAL & AUDITORIA
            </div>
            <div style="font-size: 8.5px; color: #475569; margin-top: 1px;">
              VALIDAÇÃO ELETRÔNICA DE DADOS EM CONFORMIDADE LEGAL
            </div>
            ${qrCodeDataUrl ? `<img class="qrcode-img" src="${qrCodeDataUrl}" alt="QR Code Oficial" />` : ''}
            <div style="font-size: 9px; font-weight: 800; font-family: monospace;">
              PROTOCOLO: ${docId} • FILIAL: ${filial}
            </div>
            <div style="font-size: 8px; color: #64748b; margin-top: 2px;">
              Aponte a câmera para validação instantânea dos dados consolidados no sistema.
            </div>

            <!-- Assinatura Única: Somente do Motorista -->
            <div class="signature-box">
              <div class="signature-line"></div>
              <div style="font-size: 10px; font-weight: 800; text-transform: uppercase;">
                ${motoristaNome}
              </div>
              <div style="font-size: 8.5px; color: #475569;">
                Assinatura do Motorista / Condutor
              </div>
            </div>

            <div class="footer-legal">
              <div>DOCUMENTO AUXILIAR DE CONTROLE INTERNO GERENCIAL</div>
              <div>PROIBIDA A VENDA OU COMERCIALIZAÇÃO DE INSUMOS</div>
              <div>JSA SOLUÇÕES TECNOLÓGICAS © ${new Date().getFullYear()}</div>
            </div>
          </div>
        </body>
        </html>
      `;

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.left = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = isBobina ? '380px' : '800px';
      iframe.style.height = '1000px';
      iframe.style.opacity = '0';
      iframe.style.border = 'none';
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow.document;
      frameDoc.open();
      frameDoc.write(printableHtml);
      frameDoc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (printErr) {
          console.warn('Erro ao disparar impressão no iframe:', printErr);
          window.print();
        } finally {
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 2500);
        }
      }, 400);
    } catch (err) {
      console.warn('Erro no processamento da impressão:', err);
      window.print();
    }
  };

  const litrosFormatado = litrosNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const saldoAntFmt = !isNaN(saldoAnt) ? `${saldoAnt.toLocaleString('pt-BR')} L` : '-';
  const novoSFmt = !isNaN(novoS) ? `${novoS.toLocaleString('pt-BR')} L` : '-';

  return (
    <ModalPortal>
      <div
        className="modal-overlay jsa-comprovante-overlay"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        style={{
          zIndex: 999999,
          background: 'rgba(0, 0, 0, 0.88)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        <div
          className="modal-card jsa-comprovante-modal-card"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '560px',
            width: '100%',
            background: '#0d131f',
            border: '1.5px solid rgba(56, 189, 248, 0.35)',
            borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(56, 189, 248, 0.15)',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '94vh',
            overflow: 'hidden',
          }}
        >
          {/* Header Superior da Barra de Ações (Não Imprime) */}
          <div
            className="no-print"
            style={{
              padding: '12px 18px',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(15, 23, 42, 0.8)',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '20px' }}>🧾</span>
              <div>
                <h3 style={{ margin: 0, fontSize: '14.5px', color: '#f8fafc', fontWeight: 800 }}>
                  Comprovante Gerencial de Abastecimento
                </h3>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Cupom não fiscal com QR Code de validação digital integrado
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {/* Seletor de Formato */}
              <div
                style={{
                  display: 'flex',
                  background: '#090e17',
                  borderRadius: '6px',
                  padding: '2px',
                  border: '1px solid #334155',
                }}
              >
                <button
                  type="button"
                  onClick={() => setFormatoImpressao('bobina')}
                  style={{
                    background: formatoImpressao === 'bobina' ? '#1e293b' : 'transparent',
                    color: formatoImpressao === 'bobina' ? '#38bdf8' : '#94a3b8',
                    border: 'none',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                  title="Cupom Térmico (Bobina 80mm)"
                >
                  🧾 Térmico
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoImpressao('a4')}
                  style={{
                    background: formatoImpressao === 'a4' ? '#1e293b' : 'transparent',
                    color: formatoImpressao === 'a4' ? '#38bdf8' : '#94a3b8',
                    border: 'none',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                  title="Formato Folha A4"
                >
                  📄 A4
                </button>
              </div>

              {/* Botão Imprimir */}
              <button
                type="button"
                onClick={handleImprimir}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  border: '1px solid #38bdf8',
                  padding: '7px 14px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                  transition: 'all 0.2s ease',
                }}
              >
                <span>🖨️</span> Imprimir
              </button>

              {/* Botão Baixar PDF */}
              <button
                type="button"
                onClick={handleBaixarPDF}
                disabled={baixandoPdf}
                style={{
                  background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                  color: '#ffffff',
                  border: '1px solid #34d399',
                  padding: '7px 12px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)',
                  transition: 'all 0.2s ease',
                  opacity: baixandoPdf ? 0.7 : 1,
                }}
                title="Baixar Comprovante Oficial em PDF"
              >
                <span>📥</span> {baixandoPdf ? 'Gerando...' : 'PDF'}
              </button>

              {/* Botão Fechar */}
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#cbd5e1',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  padding: '7px 12px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Área do Cupom Gerencial (Papel Térmico da Bobina) */}
          <div
            id="comprovante-imprimir"
            ref={printRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
              padding: '18px 10px',
              background: '#090e17',
            }}
          >
            {/* O Cupom Papel Bobina / Tiquete */}
            <div
              style={{
                width: '100%',
                maxWidth: formatoImpressao === 'bobina' ? '430px' : '520px',
                background: '#ffffff',
                color: '#0f172a',
                fontFamily: "'Courier New', Courier, monospace",
                padding: '24px 20px',
                borderRadius: '8px',
                boxShadow: '0 10px 40px rgba(0, 0, 0, 0.7), 0 0 10px rgba(255, 255, 255, 0.05)',
                fontSize: '11px',
                lineHeight: 1.4,
              }}
            >
              {/* Cabeçalho Não Fiscal Legal */}
              <div style={{ textAlign: 'center', borderBottom: '1.5px dashed #0f172a', paddingBottom: '10px', marginBottom: '12px' }}>
                <div style={{ fontSize: '13px', fontWeight: 900, letterSpacing: '0.5px' }}>
                  *** NÃO É DOCUMENTO FISCAL ***
                </div>
                <div style={{ fontSize: '11.5px', fontWeight: 800, marginTop: '2px' }}>
                  {badgeTituloCupom}
                </div>
                <div style={{ fontSize: '12px', fontWeight: 900, marginTop: '4px', textTransform: 'uppercase' }}>
                  BIG MASTER SUPERMERCADOS • {filial}
                </div>
                <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>
                  JSA SOLUÇÕES TECNOLÓGICAS • CONTROLE DE INSUMOS
                </div>
              </div>

              {/* Parametrização da Operação */}
              <div style={{ fontSize: '10.5px', borderBottom: '1px dashed #cbd5e1', paddingBottom: '8px', marginBottom: '10px' }}>
                <div><strong>PROTOCOLO:</strong> {docId}</div>
                <div><strong>EMISSÃO  :</strong> {dataHoraEmissao}</div>
                <div><strong>EMITENTE :</strong> {responsavelNome}</div>
                <div><strong>OPERAÇÃO :</strong> {badgeTexto}</div>
                <div><strong>TANQUE   :</strong> {tanqueNome}</div>
              </div>

              {/* 1. Situação do Reservatório (Tanque) */}
              <div style={{ marginBottom: '12px' }}>
                <div style={{ fontWeight: 800, fontSize: '11px', borderBottom: '1px solid #0f172a', paddingBottom: '3px', marginBottom: '6px' }}>
                  1. SITUAÇÃO DO RESERVATÓRIO (TANQUE)
                </div>
                <table style={{ width: '100%', fontSize: '10px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px dashed #94a3b8', textAlign: 'left' }}>
                      <th style={{ padding: '2px 0' }}>RESERVATÓRIO</th>
                      <th style={{ textAlign: 'right', padding: '2px 0' }}>SALDO</th>
                      <th style={{ textAlign: 'right', padding: '2px 0' }}>CAP.</th>
                      <th style={{ textAlign: 'right', padding: '2px 0' }}>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px dotted #e2e8f0' }}>
                      <td style={{ padding: '3px 0', fontWeight: 600 }}>{tanqueNome}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>{!isNaN(novoS) ? `${novoS.toLocaleString('pt-BR')}L` : '-'}</td>
                      <td style={{ textAlign: 'right', color: '#64748b' }}>{cap.toLocaleString('pt-BR')}L</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{percOcupacao}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Auditoria de Saldo */}
              <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '8px 10px', marginBottom: '12px', fontSize: '10.5px' }}>
                <div style={{ fontWeight: 800, borderBottom: '1px dashed #cbd5e1', paddingBottom: '3px', marginBottom: '4px' }}>
                  AUDITORIA DE ESTOQUE
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>SALDO ANTERIOR :</span>
                  <strong>{saldoAntFmt}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>MOVIMENTAÇÃO   :</span>
                  <strong style={{ color: ehEntrada ? '#047857' : '#b91c1c' }}>{ehEntrada ? '+' : '-'} {litrosFormatado} Litros</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>NOVO SALDO     :</span>
                  <strong style={{ color: '#0284c7' }}>{novoSFmt} ({percOcupacao}%)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>STATUS DO NÍVEL:</span>
                  <strong>{statusNivel}</strong>
                </div>
              </div>

              {/* 2. Detalhes da Movimentação */}
              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontWeight: 800, fontSize: '11px', borderBottom: '1px solid #0f172a', paddingBottom: '3px', marginBottom: '6px' }}>
                  2. DETALHES DO ABASTECIMENTO
                </div>
                <div style={{ fontSize: '10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>VOLUME MOVIMENTADO:</span>
                    <span style={{ fontSize: '12px', color: ehEntrada ? '#047857' : '#b91c1c' }}>
                      {ehEntrada ? '+' : '-'} {litrosFormatado} Litros
                    </span>
                  </div>
                  {dados.placa && (
                    <div>
                      VEÍCULO / PLACA: <strong>{dados.placa}</strong> {dados.km ? `• ${Number(dados.km).toLocaleString('pt-BR')} km` : ''}
                    </div>
                  )}
                  <div>
                    CONDUTOR / MOTORISTA: <strong>{motoristaNome}</strong>
                  </div>
                  {(dados.destino || dados.motivo) && (
                    <div>DESTINO / MOTIVO: {dados.destino || dados.motivo}</div>
                  )}
                  {dados.fornecedor && (
                    <div>FORNECEDOR: {dados.fornecedor} {dados.notaFiscal ? `• NF: ${dados.notaFiscal}` : ''}</div>
                  )}
                  {dados.valorTotal > 0 && (
                    <div>VALOR TOTAL DA NF: R$ {Number(dados.valorTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  )}
                  {dados.setorTalhao && (
                    <div>SETOR / TALHÃO: {dados.setorTalhao} {dados.alvoPraga ? `• Alvo: ${dados.alvoPraga}` : ''}</div>
                  )}
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    OBSERVAÇÕES: {dados.observacao || 'Nenhuma observação informada.'}
                  </div>
                </div>
              </div>

              {/* QR CODE NO FINAL DO CUPOM CONFORME SOLICITADO */}
              <div style={{ borderTop: '2px solid #0f172a', paddingTop: '14px', textAlign: 'center', marginTop: '16px' }}>
                <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  AUTENTICAÇÃO DIGITAL & AUDITORIA
                </div>
                <div style={{ fontSize: '9px', color: '#64748b', marginTop: '2px' }}>
                  VALIDAÇÃO ELETRÔNICA DE DADOS EM CONFORMIDADE LEGAL
                </div>

                <div style={{ margin: '12px auto', display: 'flex', justifyContent: 'center' }}>
                  {qrCodeDataUrl ? (
                    <div style={{ border: '1.5px solid #0f172a', padding: '6px', borderRadius: '6px', background: '#ffffff', display: 'inline-block' }}>
                      <img src={qrCodeDataUrl} alt="QR Code de Autenticação Oficial" style={{ width: '135px', height: '135px', display: 'block' }} />
                    </div>
                  ) : (
                    <div style={{ width: '135px', height: '135px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px' }}>
                      Carregando QR Code...
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '9.5px', fontFamily: 'monospace', fontWeight: 800, color: '#334155' }}>
                  PROTOCOLO: {docId} • FILIAL: {filial}
                </div>
                <div style={{ fontSize: '8.5px', color: '#64748b', marginTop: '4px', lineHeight: 1.35 }}>
                  Aponte a câmera para validação instantânea dos dados consolidados no sistema.
                </div>

                {/* Linha de Assinatura Única: Somente do Motorista */}
                <div style={{ marginTop: '24px', paddingTop: '8px' }}>
                  <div style={{ borderBottom: '1px solid #0f172a', width: '240px', margin: '0 auto 4px auto' }} />
                  <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase' }}>
                    {motoristaNome}
                  </div>
                  <div style={{ fontSize: '8.5px', color: '#64748b' }}>
                    Assinatura do Motorista / Condutor
                  </div>
                </div>

                {/* Rodapé Legal */}
                <div style={{ marginTop: '14px', borderTop: '1px dashed #cbd5e1', paddingTop: '8px', fontSize: '8px', color: '#64748b' }}>
                  <div>DOCUMENTO AUXILIAR DE CONTROLE INTERNO GERENCIAL</div>
                  <div>PROIBIDA A VENDA OU COMERCIALIZAÇÃO DE INSUMOS</div>
                  <div>JSA SOLUÇÕES TECNOLÓGICAS © {new Date().getFullYear()}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
