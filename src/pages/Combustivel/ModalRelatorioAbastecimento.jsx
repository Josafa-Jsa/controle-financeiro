// src/pages/Combustivel/ModalRelatorioAbastecimento.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import {
  gerarRelatorioAbastecimentoBlob,
  baixarRelatorioAbastecimentoPDF,
} from '../../utils/gerarRelatorioAbastecimentoPDF';
import { gerarQRCodeDataURL } from '../../utils/qrCodeService';
import { getUser } from '../../auth/auth';
import { normalizarNomeFilial } from '../../utils/filialUtils';
import { toast } from 'react-toastify';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalRelatorioAbastecimento({
  isOpen = false,
  onClose = () => {},
  filial: filialProp = null,
  tanques = [],
  abastecimentos = [],
  entradas = [],
  aplicacoes = [],
}) {
  const [modoExibicao, setModoExibicao] = useState('cupom'); // 'cupom' | 'documento' | 'pdf'
  const [formatoImpressao, setFormatoImpressao] = useState('bobina'); // 'bobina' | 'a4'
  const [zoomNivel, setZoomNivel] = useState('100'); // '80' | '100' | '120'
  const [pdfUrl, setPdfUrl] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);
  const [docId, setDocId] = useState('');
  const [carregandoPdf, setCarregandoPdf] = useState(false);
  const [progressoAmpulheta, setProgressoAmpulheta] = useState(0);
  const timerAmpulhetaRef = useRef(null);
  const iframeRef = useRef(null);

  // Animação da ampulheta nos filtros (1.5 segundos)
  const [filtrandoRelatorio, setFiltrandoRelatorio] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const timerFiltroRelatorioRef = useRef(null);

  const dispararAmpulhetaFiltro = () => {
    if (timerFiltroRelatorioRef.current) {
      clearInterval(timerFiltroRelatorioRef.current);
      timerFiltroRelatorioRef.current = null;
    }
    setFiltrandoRelatorio(true);
    setProgressoFiltro(0);
    const duracaoMs = 1500;
    const inicioTs = Date.now();

    timerFiltroRelatorioRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(pct);

      if (decorrido >= duracaoMs) {
        clearInterval(timerFiltroRelatorioRef.current);
        timerFiltroRelatorioRef.current = null;
        setFiltrandoRelatorio(false);
      }
    }, 25);
  };

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos'); // 'todos' | 'abastecimento' | 'entrada' | 'baixa' | 'herbicida'
  const [filtroTanque, setFiltroTanque] = useState('todos');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [periodoAtalho, setPeriodoAtalho] = useState('todos');

  const usuarioLogado = getUser() || {};
  const responsavel =
    usuarioLogado.name ||
    usuarioLogado.nome ||
    usuarioLogado.username ||
    localStorage.getItem('usuario_nome') ||
    'Operador do Sistema';

  const filialUsuario = normalizarNomeFilial(
    filialProp ||
    usuarioLogado.filial ||
    usuarioLogado.user_filial ||
    localStorage.getItem('usuario_filial') ||
    'Filial 1'
  );

  // Atalhos de Período
  const aplicarAtalhoPeriodo = (atalho) => {
    dispararAmpulhetaFiltro();
    setPeriodoAtalho(atalho);
    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const hojeStr = `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;

    if (atalho === 'hoje') {
      setDataInicio(hojeStr);
      setDataFim(hojeStr);
    } else if (atalho === '7dias') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setDataInicio(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
      setDataFim(hojeStr);
    } else if (atalho === '30dias') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setDataInicio(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
      setDataFim(hojeStr);
    } else if (atalho === 'este_mes') {
      const inicioMes = `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-01`;
      setDataInicio(inicioMes);
      setDataFim(hojeStr);
    } else {
      setDataInicio('');
      setDataFim('');
    }
  };

  useEffect(() => {
    if (isOpen) {
      const novoId = `REL-ABAST-${Date.now().toString().slice(-8)}`;
      setDocId(novoId);
      setBusca('');
      setFiltroTipo('todos');
      setFiltroTanque('todos');
      setPeriodoAtalho('todos');
      setDataInicio('');
      setDataFim('');
      setModoExibicao('cupom');
      setFormatoImpressao('bobina');
      setCarregandoPdf(false);
      setProgressoAmpulheta(0);
      if (timerAmpulhetaRef.current) {
        clearInterval(timerAmpulhetaRef.current);
        timerAmpulhetaRef.current = null;
      }
    }
  }, [isOpen]);

  // Limpeza de timer ao desmontar componente
  useEffect(() => {
    return () => {
      if (timerAmpulhetaRef.current) {
        clearInterval(timerAmpulhetaRef.current);
        timerAmpulhetaRef.current = null;
      }
      if (timerFiltroRelatorioRef.current) {
        clearInterval(timerFiltroRelatorioRef.current);
        timerFiltroRelatorioRef.current = null;
      }
    };
  }, []);

  // Transição para a prévia em PDF com animação de ampulheta durante 1 segundo e meio (1500ms)
  const handleAlternarParaPdf = () => {
    setModoExibicao('pdf');
    setCarregandoPdf(true);
    setProgressoAmpulheta(0);

    if (timerAmpulhetaRef.current) {
      clearInterval(timerAmpulhetaRef.current);
      timerAmpulhetaRef.current = null;
    }

    const duracaoMs = 1500; // 1 segundo e meio solicitado pelo usuário
    const inicioTs = Date.now();

    timerAmpulhetaRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoAmpulheta(pct);

      if (decorrido >= duracaoMs) {
        clearInterval(timerAmpulhetaRef.current);
        timerAmpulhetaRef.current = null;
        setCarregandoPdf(false);
      }
    }, 25);
  };

  // Tecla ESC para fechar
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  // 1. Consolidação de todas as ações cronologicamente
  const todasAcoes = useMemo(() => {
    const lista = [];

    // Abastecimentos e baixas
    abastecimentos.forEach((item) => {
      lista.push({
        ...item,
        tipoOperacao: item.tipoOperacao || 'abastecimento',
        tanqueNome: item.tanqueNome || item.tipoCombustivel || 'Diesel S10',
      });
    });

    // Entradas
    entradas.forEach((item) => {
      const tAlvo = tanques.find((t) => t.id === item.tanqueId);
      lista.push({
        ...item,
        tipoOperacao: 'entrada',
        tanqueNome: item.tanqueNome || tAlvo?.nome || item.tanqueId || 'Tanque',
      });
    });

    // Aplicações de herbicidas
    aplicacoes.forEach((item) => {
      lista.push({
        ...item,
        tipoOperacao: 'herbicida',
        tanqueNome: item.tanqueNome || 'Reservatório de Herbicidas & Defensivos',
      });
    });

    return lista.sort((a, b) => {
      const dtA = new Date(`${a.data || '1970-01-01'}T${a.hora || '00:00'}:00`).getTime();
      const dtB = new Date(`${b.data || '1970-01-01'}T${b.hora || '00:00'}:00`).getTime();
      return dtB - dtA;
    });
  }, [abastecimentos, entradas, aplicacoes, tanques]);

  // 2. Ações Filtradas
  const acoesFiltradas = useMemo(() => {
    return todasAcoes.filter((item) => {
      // Filtro de Data
      if (dataInicio && String(item.data) < dataInicio) return false;
      if (dataFim && String(item.data) > dataFim) return false;

      // Filtro de Tipo de Operação
      if (filtroTipo !== 'todos') {
        if (filtroTipo === 'abastecimento' && item.tipoOperacao !== 'abastecimento') return false;
        if (filtroTipo === 'entrada' && item.tipoOperacao !== 'entrada') return false;
        if (filtroTipo === 'baixa' && item.tipoOperacao !== 'baixa') return false;
        if (filtroTipo === 'herbicida' && item.tipoOperacao !== 'herbicida') return false;
      }

      // Filtro de Tanque
      if (filtroTanque !== 'todos') {
        if (item.tanqueId && item.tanqueId !== filtroTanque) return false;
      }

      // Filtro de Busca Livre
      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const textoGeral = [
          item.placa,
          item.motorista,
          item.colaborador,
          item.responsavel,
          item.fornecedor,
          item.notaFiscal,
          item.tanqueNome,
          item.tipoCombustivel,
          item.produto,
          item.setorTalhao,
          item.motivo,
          item.observacao,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!textoGeral.includes(termo)) return false;
      }

      return true;
    });
  }, [todasAcoes, dataInicio, dataFim, filtroTipo, filtroTanque, busca]);

  // 3. Métricas e Estatísticas
  const metricas = useMemo(() => {
    const estoqueTotal = tanques.reduce((acc, t) => acc + (Number(t.saldoAtual) || 0), 0);
    const capacidadeTotal = tanques.reduce((acc, t) => acc + (Number(t.capacidade) || 0), 0);

    let totalSaidas = 0;
    let totalEntradas = 0;
    let valorEntradas = 0;
    const placasUnicas = new Set();
    let totalAbastecimentos = 0;

    acoesFiltradas.forEach((a) => {
      const l = Number(a.litros) || 0;
      if (a.tipoOperacao === 'entrada') {
        totalEntradas += l;
        valorEntradas += Number(a.valorTotal) || 0;
      } else {
        totalSaidas += l;
        if (a.placa) {
          placasUnicas.add(a.placa.trim().toUpperCase());
        }
        if (a.tipoOperacao === 'abastecimento' || a.placa) {
          totalAbastecimentos += 1;
        }
      }
    });

    return {
      estoqueTotal: Math.round(estoqueTotal * 100) / 100,
      capacidadeTotal: Math.round(capacidadeTotal * 100) / 100,
      totalSaidas: Math.round(totalSaidas * 100) / 100,
      totalEntradas: Math.round(totalEntradas * 100) / 100,
      valorEntradas: Math.round(valorEntradas * 100) / 100,
      veiculosUnicos: placasUnicas.size,
      totalAbastecimentos,
    };
  }, [tanques, acoesFiltradas]);

  // Texto do período para exibição
  const periodoTexto = useMemo(() => {
    if (dataInicio && dataFim) {
      const f = (d) => d.split('-').reverse().join('/');
      return `${f(dataInicio)} até ${f(dataFim)}`;
    }
    if (dataInicio) return `A partir de ${dataInicio.split('-').reverse().join('/')}`;
    if (dataFim) return `Até ${dataFim.split('-').reverse().join('/')}`;
    return 'Geral (Todo o Histórico)';
  }, [dataInicio, dataFim]);

  // 4. Geração do QR Code oficial com os dados do relatório
  useEffect(() => {
    let cancelado = false;
    if (isOpen && docId) {
      const qrPayload = {
        documento: 'RELATÓRIO DE ABASTECIMENTO & COMBUSTÍVEIS',
        protocolo: docId,
        filial: filialUsuario || 'Filial 1',
        periodo: periodoTexto || 'Geral',
        estoqueAtual: `${Number(metricas.estoqueTotal || 0).toLocaleString('pt-BR')} L`,
        totalSaidas: `-${Number(metricas.totalSaidas || 0).toLocaleString('pt-BR')} L`,
        maquinariosAtendidos: `${metricas.veiculosUnicos || 0} veículos (${metricas.totalAbastecimentos || 0} abastecimentos)`,
        totalEntradas: `+${Number(metricas.totalEntradas || 0).toLocaleString('pt-BR')} L`,
        totalAcoes: acoesFiltradas.length,
        responsavel: responsavel || 'Operador',
        emissao: new Date().toLocaleString('pt-BR'),
        sistema: 'JSA Gestão Financeira & Frotas',
      };

      gerarQRCodeDataURL(qrPayload, { width: 512, margin: 1 })
        .then((url) => {
          if (!cancelado && url) {
            setQrCodeDataUrl(url);
          }
        })
        .catch((e) => console.warn('Falha ao gerar QR Code:', e));
    }
    return () => {
      cancelado = true;
    };
  }, [isOpen, docId, filialUsuario, periodoTexto, metricas, acoesFiltradas.length, responsavel]);

  // 5. Geração do Blob PDF para prévia (pré-carrega em background para transição instantânea)
  useEffect(() => {
    let urlCriada = null;
    if (isOpen) {
      (async () => {
        try {
          const blob = await gerarRelatorioAbastecimentoBlob(
            {
              id: docId,
              tanques,
              acoes: acoesFiltradas,
              metricas,
              responsavel,
              filial: filialUsuario,
              periodoTexto,
              filtrosAplicados: filtroTipo !== 'todos' ? `Tipo: ${filtroTipo.toUpperCase()}` : '',
            },
            qrCodeDataUrl
          );

          if (blob) {
            urlCriada = URL.createObjectURL(blob);
            setPdfUrl(urlCriada);
          }
        } catch (err) {
          console.error('Erro ao gerar blob do PDF:', err);
        }
      })();
    }
    return () => {
      if (urlCriada) URL.revokeObjectURL(urlCriada);
    };
  }, [isOpen, docId, qrCodeDataUrl, tanques, acoesFiltradas, metricas, responsavel, filialUsuario, periodoTexto, filtroTipo]);

  const handleDownloadPDF = async () => {
    try {
      await baixarRelatorioAbastecimentoPDF(
        {
          id: docId,
          tanques,
          acoes: acoesFiltradas,
          metricas,
          responsavel,
          filial: filialUsuario,
          periodoTexto,
          filtrosAplicados: filtroTipo !== 'todos' ? `Tipo: ${filtroTipo.toUpperCase()}` : '',
        },
        `Relatorio_Abastecimento_${docId}.pdf`,
        qrCodeDataUrl
      );
      toast.success('📥 Relatório baixado com sucesso!');
    } catch (err) {
      console.error('Erro ao baixar PDF:', err);
      toast.error('❌ Falha ao exportar PDF.');
    }
  };

  const handleImprimir = () => {
    if (modoExibicao === 'pdf' && iframeRef.current) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
        return;
      } catch (_) {}
    }

    try {
      const isBobina = formatoImpressao === 'bobina';
      const dataHoraEmissao = new Date().toLocaleString('pt-BR');
      const nomeTanqueSel =
        filtroTanque === 'todos'
          ? 'Todos os Tanques'
          : tanques.find((t) => t.id === filtroTanque)?.nome || filtroTanque;

      const printableHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>Cupom Gerencial - ${docId}</title>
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
              font-size: ${isBobina ? '10.5px' : '11px'};
              line-height: ${isBobina ? '1.35' : '1.4'};
              color: #0f172a;
              background: #ffffff;
              width: ${isBobina ? '74mm' : '100%'};
              max-width: ${isBobina ? '74mm' : '720px'};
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
              font-size: ${isBobina ? '12px' : '14px'};
              font-weight: 900;
              letter-spacing: 0.5px;
            }
            .cupom-sub {
              font-size: ${isBobina ? '10px' : '11px'};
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
              font-size: 10.5px;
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
            .mov-item {
              border-bottom: 1px dashed #cbd5e1;
              padding: 4px 0;
              font-size: 9.5px;
            }
            .qrcode-section {
              border-top: 1.5px solid #0f172a;
              padding-top: 10px;
              margin-top: 12px;
              text-align: center;
            }
            .qrcode-img {
              width: 130px;
              height: 130px;
              margin: 6px auto;
              display: block;
              border: 1px solid #0f172a;
              padding: 4px;
            }
            .signature-box {
              margin-top: 20px;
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
              font-size: 8px;
              color: #64748b;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="cupom-header">
            <div class="cupom-title">*** NÃO É DOCUMENTO FISCAL ***</div>
            <div class="cupom-sub">COMPROVANTE GERENCIAL DE ESTOQUE</div>
            <div class="cupom-empresa">BIG MASTER SUPERMERCADOS • ${filialUsuario}</div>
            <div style="font-size: 8.5px; color: #475569; margin-top: 2px;">JSA SISTEMA INTEGRADO DE GESTÃO</div>
          </div>

          <div class="cupom-meta">
            <div><strong>PROTOCOLO:</strong> ${docId}</div>
            <div><strong>EMISSÃO  :</strong> ${dataHoraEmissao}</div>
            <div><strong>EMITENTE :</strong> ${responsavel}</div>
            <div><strong>PERÍODO  :</strong> ${periodoTexto}</div>
            <div><strong>OPERAÇÃO :</strong> ${filtroTipo === 'todos' ? 'TODAS AS OPERAÇÕES' : filtroTipo.toUpperCase()}</div>
            <div><strong>TANQUE   :</strong> ${nomeTanqueSel}</div>
            ${busca.trim() ? `<div><strong>BUSCA    :</strong> ${busca.trim()}</div>` : ''}
          </div>

          <div class="section-title">1. SITUAÇÃO ATUAL DOS RESERVATÓRIOS</div>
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
              ${tanques
                .map((t) => {
                  const saldo = Number(t.saldoAtual) || 0;
                  const cap = Number(t.capacidade) || 1;
                  const pct = Math.round((saldo / cap) * 100);
                  return `
                    <tr>
                      <td>${t.nome}</td>
                      <td class="text-right"><strong>${saldo.toLocaleString('pt-BR')}L</strong></td>
                      <td class="text-right">${cap.toLocaleString('pt-BR')}L</td>
                      <td class="text-right">${pct}%</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>

          <div class="kpi-box">
            <div style="font-weight: 800; border-bottom: 1px dashed #cbd5e1; padding-bottom: 2px; margin-bottom: 3px;">
              2. RESUMO OPERACIONAL CONSOLIDADO
            </div>
            <div class="kpi-row"><span>ENTRADAS EM LITROS (+):</span><strong style="color: #047857;">+${metricas.totalEntradas.toLocaleString('pt-BR')} L</strong></div>
            <div class="kpi-row"><span>SAÍDAS EM LITROS (-):</span><strong style="color: #b91c1c;">-${metricas.totalSaidas.toLocaleString('pt-BR')} L</strong></div>
            <div class="kpi-row"><span>MAQUINÁRIOS / FROTAS ATENDIDAS:</span><strong>${metricas.veiculosUnicos} (${metricas.totalAbastecimentos} abastec.)</strong></div>
            <div class="kpi-row"><span>TOTAL DE REGISTROS:</span><strong>${acoesFiltradas.length} ações</strong></div>
          </div>

          <div class="section-title">3. EXTRATO DE MOVIMENTAÇÕES (${acoesFiltradas.length})</div>
          ${
            acoesFiltradas.length === 0
              ? '<div style="text-align: center; padding: 6px 0; color: #64748b;">Nenhuma ação registrada.</div>'
              : acoesFiltradas
                  .map((item, idx) => {
                    const ehEntrada = item.tipoOperacao === 'entrada';
                    const volStr = `${ehEntrada ? '+' : '-'} ${Number(item.litros || 0).toLocaleString('pt-BR')} L`;
                    return `
                      <div class="mov-item">
                        <div style="display: flex; justify-content: space-between; font-weight: 800;">
                          <span>#${String(idx + 1).padStart(3, '0')} • ${item.data} ${item.hora}</span>
                          <span style="color: ${ehEntrada ? '#047857' : '#b91c1c'};">${volStr}</span>
                        </div>
                        <div style="color: #334155;">
                          ${ehEntrada ? '[ENTRADA]' : '[SAÍDA]'} ${item.tanqueNome || item.tipoCombustivel || 'Tanque'}
                        </div>
                        ${item.placa ? `<div>VEÍCULO: <strong>${item.placa}</strong> ${item.km ? '• ' + Number(item.km).toLocaleString('pt-BR') + ' km' : ''}</div>` : ''}
                        ${item.motorista || item.fornecedor || item.aplicador ? `<div>RESP: ${item.motorista || item.fornecedor || item.aplicador}</div>` : ''}
                        ${item.notaFiscal ? `<div>NF: ${item.notaFiscal}</div>` : ''}
                        ${item.setorTalhao ? `<div>TALHÃO: ${item.setorTalhao}</div>` : ''}
                        ${item.motivo ? `<div>MOTIVO: ${item.motivo}</div>` : ''}
                      </div>
                    `;
                  })
                  .join('')
          }

          <div class="qrcode-section">
            <div style="font-size: 10.5px; font-weight: 900; text-transform: uppercase;">
              AUTENTICAÇÃO DIGITAL & AUDITORIA
            </div>
            <div style="font-size: 8.5px; color: #475569; margin-top: 1px;">
              VALIDAÇÃO ELETRÔNICA DE DADOS EM CONFORMIDADE LEGAL
            </div>
            ${qrCodeDataUrl ? `<img class="qrcode-img" src="${qrCodeDataUrl}" alt="QR Code Oficial" />` : ''}
            <div style="font-size: 9px; font-weight: 800; font-family: monospace;">
              PROTOCOLO: ${docId}
            </div>
            <div style="font-size: 8px; color: #64748b; margin-top: 2px;">
              Aponte a câmera para validação instantânea dos dados consolidados.
            </div>

            <div class="signature-box">
              <div class="signature-line"></div>
              <div style="font-size: 9.5px; font-weight: 700; text-transform: uppercase;">
                Visto do Conferente / Gestor
              </div>
              <div style="font-size: 8.5px; color: #64748b;">${responsavel}</div>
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
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = 'none';
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow.document;
      frameDoc.open();
      frameDoc.write(printableHtml);
      frameDoc.close();

      iframe.contentWindow.focus();
      setTimeout(() => {
        iframe.contentWindow.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1500);
      }, 300);
    } catch (err) {
      console.warn('Erro ao abrir impressão customizada em iframe:', err);
      window.print();
    }
  };

  if (!isOpen) return null;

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
          padding: '8px',
        }}
      >
        <div
          className="modal-card jsa-comprovante-modal-card"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '98.5vw',
            width: '98.5vw',
            height: '98vh',
            maxHeight: '98vh',
            background: 'linear-gradient(160deg, #0d131f 0%, #080c14 100%)',
            border: '1.5px solid #38bdf8',
            borderRadius: '14px',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(56, 189, 248, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header Superior da Barra de Ferramentas Compacto */}
          <div
            className="no-print"
            style={{
              padding: '8px 18px',
              borderBottom: '1px solid #1e293b',
              background: 'rgba(15, 23, 42, 0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'nowrap',
              gap: '12px',
              flexShrink: 0,
            }}
          >
            {/* Título & Identificação */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.25) 0%, rgba(56, 189, 248, 0.2) 100%)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  color: '#38bdf8',
                  flexShrink: 0,
                }}
              >
                📊
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#f8fafc', fontWeight: 800 }}>
                  Relatório Geral de Abastecimento & Combustíveis
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>
                  <span>Big Master Supermercados • {filialUsuario}</span>
                  <span>•</span>
                  <span>Período: <strong style={{ color: '#38bdf8' }}>{periodoTexto}</strong></span>
                </div>
              </div>
            </div>

            {/* Alternador de Visualização (Cupom vs Documento vs PDF) e Ações */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
              {/* Abas de Modo */}
              <div style={{ display: 'flex', background: '#090e17', borderRadius: '7px', padding: '2px', border: '1px solid #1e293b' }}>
                <button
                  type="button"
                  onClick={() => {
                    setModoExibicao('cupom');
                    setFormatoImpressao('bobina');
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '5px',
                    border: 'none',
                    background: modoExibicao === 'cupom' ? '#1e293b' : 'transparent',
                    color: modoExibicao === 'cupom' ? '#38bdf8' : '#94a3b8',
                    fontWeight: 700,
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Cupom Não Fiscal com QR Code no final (Bobina Térmica)"
                >
                  <span>🧾</span> Cupom Não Fiscal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModoExibicao('documento');
                    setFormatoImpressao('a4');
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '5px',
                    border: 'none',
                    background: modoExibicao === 'documento' ? '#1e293b' : 'transparent',
                    color: modoExibicao === 'documento' ? '#38bdf8' : '#94a3b8',
                    fontWeight: 700,
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Formato Folha A4 / Painel Analítico"
                >
                  <span>📄</span> Painel / Folha A4
                </button>
                <button
                  type="button"
                  onClick={handleAlternarParaPdf}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '5px',
                    border: 'none',
                    background: modoExibicao === 'pdf' ? '#1e293b' : 'transparent',
                    color: modoExibicao === 'pdf' ? '#38bdf8' : '#94a3b8',
                    fontWeight: 700,
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Prévia em documento PDF"
                >
                  <span>📑</span> Prévia em PDF
                </button>
              </div>

              {/* Seletor do Formato de Impressão */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  background: '#090e17',
                  padding: '2px 5px',
                  borderRadius: '7px',
                  border: '1px solid #1e293b',
                }}
                title="Escolha o destino da impressora para saída perfeita"
              >
                <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 700, marginLeft: '2px' }}>
                  Imprimir em:
                </span>
                <button
                  type="button"
                  onClick={() => setFormatoImpressao('bobina')}
                  style={{
                    padding: '3px 7px',
                    borderRadius: '4px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    background: formatoImpressao === 'bobina' ? '#0284c7' : 'transparent',
                    color: formatoImpressao === 'bobina' ? '#ffffff' : '#94a3b8',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  title="Impressora de Cupom Não Fiscal (Bobina Térmica 80mm)"
                >
                  🧾 80mm
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoImpressao('a4')}
                  style={{
                    padding: '3px 7px',
                    borderRadius: '4px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    background: formatoImpressao === 'a4' ? '#0284c7' : 'transparent',
                    color: formatoImpressao === 'a4' ? '#ffffff' : '#94a3b8',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  title="Impressora Padrão (Folha A4)"
                >
                  📄 A4
                </button>
              </div>

              {/* Botão Baixar PDF */}
              <button
                type="button"
                onClick={handleDownloadPDF}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: '1px solid #34d399',
                  padding: '5px 12px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)',
                }}
              >
                <span>📥</span> Baixar PDF
              </button>

              {/* Botão Imprimir */}
              <button
                type="button"
                onClick={handleImprimir}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  border: '1px solid #38bdf8',
                  padding: '5px 12px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                }}
                title={`Imprimir agora no formato selecionado (${formatoImpressao === 'bobina' ? 'Bobina Térmica 80mm' : 'Folha A4'})`}
              >
                <span>🖨️</span> Imprimir ({formatoImpressao === 'bobina' ? '80mm' : 'A4'})
              </button>

              {/* Botão Fechar */}
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#94a3b8',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  width: '30px',
                  height: '30px',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '15px',
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Barra de Filtros e Pesquisa Compacta em 1 Linha */}
          <div
            className="no-print"
            style={{
              padding: '6px 18px',
              borderBottom: '1px solid #1e293b',
              background: '#0a0f18',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flex: 1, minWidth: '320px' }}>
              {/* Campo de Busca Rápida */}
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') dispararAmpulhetaFiltro();
                }}
                placeholder="Pesquisar por Placa, Motorista, Fornecedor, NF, Talhão..."
                style={{
                  flex: 1,
                  minWidth: '180px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                  background: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '11.5px',
                  outline: 'none',
                  height: '28px',
                  boxSizing: 'border-box',
                }}
              />

              {/* Filtro de Tipo */}
              <select
                value={filtroTipo}
                onChange={(e) => {
                  setFiltroTipo(e.target.value);
                  dispararAmpulhetaFiltro();
                }}
                style={{
                  width: '160px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontSize: '11.5px',
                  outline: 'none',
                  height: '28px',
                }}
              >
                <option value="todos">⚡ Todas as Ações</option>
                <option value="abastecimento">🚚 Abastecimento</option>
                <option value="entrada">📥 Entradas (+)</option>
                <option value="baixa">🔻 Baixas (-)</option>
                <option value="herbicida">🧪 Herbicidas (-)</option>
              </select>

              {/* Filtro de Tanque */}
              <select
                value={filtroTanque}
                onChange={(e) => {
                  setFiltroTanque(e.target.value);
                  dispararAmpulhetaFiltro();
                }}
                style={{
                  width: '170px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f8fafc',
                  fontSize: '11.5px',
                  outline: 'none',
                  height: '28px',
                }}
              >
                <option value="todos">🛢️ Todos os Tanques</option>
                {tanques.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>

              {/* Datas Início e Fim */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => {
                    setDataInicio(e.target.value);
                    setPeriodoAtalho('personalizado');
                    dispararAmpulhetaFiltro();
                  }}
                  style={{
                    padding: '3px 6px',
                    borderRadius: '6px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '11px',
                    outline: 'none',
                    height: '28px',
                  }}
                />
                <span style={{ color: '#64748b', fontSize: '10px' }}>até</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => {
                    setDataFim(e.target.value);
                    setPeriodoAtalho('personalizado');
                    dispararAmpulhetaFiltro();
                  }}
                  style={{
                    padding: '3px 6px',
                    borderRadius: '6px',
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '11px',
                    outline: 'none',
                    height: '28px',
                  }}
                />
              </div>

              {/* Limpar */}
              {(busca || filtroTipo !== 'todos' || filtroTanque !== 'todos' || dataInicio || dataFim) && (
                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setFiltroTipo('todos');
                    setFiltroTanque('todos');
                    setDataInicio('');
                    setDataFim('');
                    setPeriodoAtalho('todos');
                    dispararAmpulhetaFiltro();
                  }}
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    color: '#f87171',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    height: '28px',
                  }}
                >
                  🧹 Limpar
                </button>
              )}

              {filtrandoRelatorio && (
                <span
                  style={{
                    fontSize: '11px',
                    color: '#38bdf8',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: 'rgba(56, 189, 248, 0.12)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                  }}
                >
                  <span style={{ animation: 'ampulhetaGirar 1.5s infinite ease-in-out', display: 'inline-block' }}>⏳</span>
                  Filtrando...
                </span>
              )}
            </div>

            {/* Atalhos de Período inline */}
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 700 }}>Período:</span>
              {[
                { id: 'todos', label: 'Tudo' },
                { id: 'hoje', label: 'Hoje' },
                { id: '7dias', label: '7 Dias' },
                { id: '30dias', label: '30 Dias' },
                { id: 'este_mes', label: 'Mês' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => aplicarAtalhoPeriodo(btn.id)}
                  style={{
                    padding: '2px 7px',
                    borderRadius: '5px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: periodoAtalho === btn.id ? '#0284c7' : '#1e293b',
                    color: periodoAtalho === btn.id ? '#ffffff' : '#94a3b8',
                    border: periodoAtalho === btn.id ? '1px solid #38bdf8' : '1px solid #334155',
                    height: '24px',
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* ========================================================
              ANIMAÇÃO DA AMPULHETA (1.5s) OU VISUALIZAÇÃO DO RELATÓRIO
          ======================================================== */}
          {filtrandoRelatorio ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '40px 20px',
                background: '#090e17',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '36px 32px',
                  background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.95) 0%, rgba(8, 12, 20, 0.98) 100%)',
                  border: '1.5px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: '16px',
                  boxShadow: '0 20px 45px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)',
                  maxWidth: '440px',
                  width: '90%',
                  textAlign: 'center',
                  animation: 'fadeInPdf 0.3s ease-out',
                  userSelect: 'none',
                }}
              >
                <div
                  style={{
                    fontSize: '54px',
                    display: 'inline-block',
                    animation: 'ampulhetaGirar 1.5s infinite ease-in-out',
                    filter: 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.6))',
                    marginBottom: '16px',
                    lineHeight: 1,
                  }}
                >
                  ⏳
                </div>
                <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800 }}>
                  Filtrando Dados do Relatório...
                </h3>
                <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontSize: '12.5px', lineHeight: 1.45 }}>
                  Recalculando estoque, volumes de entradas, saídas e movimentações...
                </p>

                {/* Barra de Progresso Sincronizada */}
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    background: '#1e293b',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    marginBottom: '10px',
                    boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.5)',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${progressoFiltro}%`,
                      background: 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
                      borderRadius: '999px',
                      transition: 'width 0.04s linear',
                      boxShadow: '0 0 10px rgba(56, 189, 248, 0.6)',
                    }}
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 800, fontFamily: 'monospace' }}>
                  Atualizando relatório ({progressoFiltro}%)
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* ========================================================
                  MODO 0: CUPOM NÃO FISCAL COM QR CODE NO FINAL (BOBINA 80MM)
              ======================================================== */}
              {modoExibicao === 'cupom' && (
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start',
                padding: '20px 10px',
                background: '#090e17',
              }}
            >
              {/* Papel Térmico da Bobina */}
              <div
                style={{
                  width: '100%',
                  maxWidth: '430px',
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
                    COMPROVANTE GERENCIAL DE ESTOQUE
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 900, marginTop: '4px', textTransform: 'uppercase' }}>
                    BIG MASTER SUPERMERCADOS • {filialUsuario}
                  </div>
                  <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>
                    JSA SOLUÇÕES TECNOLÓGICAS • CONTROLE DE INSUMOS
                  </div>
                </div>

                {/* Parametrização Completa dos Filtros e Auditoria */}
                <div style={{ fontSize: '10.5px', borderBottom: '1px dashed #cbd5e1', paddingBottom: '8px', marginBottom: '10px' }}>
                  <div><strong>PROTOCOLO:</strong> {docId}</div>
                  <div><strong>EMISSÃO  :</strong> {new Date().toLocaleString('pt-BR')}</div>
                  <div><strong>EMITENTE :</strong> {responsavel}</div>
                  <div><strong>PERÍODO  :</strong> {periodoTexto}</div>
                  <div><strong>OPERAÇÃO :</strong> {filtroTipo === 'todos' ? 'TODAS AS OPERAÇÕES' : filtroTipo.toUpperCase()}</div>
                  <div>
                    <strong>TANQUE   :</strong>{' '}
                    {filtroTanque === 'todos'
                      ? 'TODOS OS RESERVATÓRIOS'
                      : tanques.find((t) => t.id === filtroTanque)?.nome || filtroTanque}
                  </div>
                  {busca.trim() && <div><strong>BUSCA    :</strong> {busca.trim()}</div>}
                </div>

                {/* 1. Situação Atual dos 5 Reservatórios */}
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontWeight: 800, fontSize: '11px', borderBottom: '1px solid #0f172a', paddingBottom: '3px', marginBottom: '6px' }}>
                    1. SITUAÇÃO ATUAL DOS RESERVATÓRIOS (TANQUES)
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
                      {tanques.map((t) => {
                        const saldo = Number(t.saldoAtual) || 0;
                        const cap = Number(t.capacidade) || 1;
                        const pct = Math.round((saldo / cap) * 100);
                        return (
                          <tr key={t.id} style={{ borderBottom: '1px dotted #e2e8f0' }}>
                            <td style={{ padding: '3px 0', fontWeight: 600 }}>{t.nome}</td>
                            <td style={{ textAlign: 'right', fontWeight: 800 }}>{saldo.toLocaleString('pt-BR')}L</td>
                            <td style={{ textAlign: 'right', color: '#64748b' }}>{cap.toLocaleString('pt-BR')}L</td>
                            <td style={{ textAlign: 'right', fontWeight: 700 }}>{pct}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* 2. Resumo Operacional Consolidado */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '8px 10px', marginBottom: '12px', fontSize: '10.5px' }}>
                  <div style={{ fontWeight: 800, borderBottom: '1px dashed #cbd5e1', paddingBottom: '3px', marginBottom: '4px' }}>
                    2. RESUMO OPERACIONAL CONSOLIDADO
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>ENTRADAS EM LITROS (+):</span>
                    <strong style={{ color: '#047857' }}>+{metricas.totalEntradas.toLocaleString('pt-BR')} Litros</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SAÍDAS EM LITROS (-):</span>
                    <strong style={{ color: '#b91c1c' }}>-{metricas.totalSaidas.toLocaleString('pt-BR')} Litros</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>MAQUINÁRIOS / FROTAS ATENDIDAS:</span>
                    <strong>{metricas.veiculosUnicos} veículos ({metricas.totalAbastecimentos} abastec.)</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>TOTAL DE REGISTROS NO PERÍODO:</span>
                    <strong>{acoesFiltradas.length} movimentações</strong>
                  </div>
                </div>

                {/* 3. Extrato Cronológico das Movimentações */}
                <div style={{ marginBottom: '14px' }}>
                  <div style={{ fontWeight: 800, fontSize: '11px', borderBottom: '1px solid #0f172a', paddingBottom: '3px', marginBottom: '6px' }}>
                    3. EXTRATO DE MOVIMENTAÇÕES ({acoesFiltradas.length})
                  </div>
                  {acoesFiltradas.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '12px 0', color: '#64748b' }}>
                      Nenhuma movimentação para os filtros selecionados.
                    </div>
                  ) : (
                    acoesFiltradas.map((item, idx) => {
                      const ehEntrada = item.tipoOperacao === 'entrada';
                      const ehHerb = item.tipoOperacao === 'herbicida';
                      const ehBaixa = item.tipoOperacao === 'baixa';
                      const volStr = `${ehEntrada ? '+' : '-'} ${Number(item.litros || 0).toLocaleString('pt-BR')} L`;

                      return (
                        <div key={item.id || idx} style={{ borderBottom: '1px dashed #cbd5e1', padding: '5px 0', fontSize: '10px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>#{String(idx + 1).padStart(3, '0')} • {item.data} {item.hora}</span>
                            <span style={{ color: ehEntrada ? '#047857' : '#b91c1c' }}>{volStr}</span>
                          </div>
                          <div style={{ color: '#334155', fontWeight: 600 }}>
                            {ehEntrada ? '📥 ENTRADA' : ehHerb ? '🧪 DEFENSIVO' : ehBaixa ? '🔻 BAIXA' : '🚚 ABASTECIMENTO'} • {item.tanqueNome || item.tipoCombustivel || 'Tanque'}
                          </div>
                          {item.placa && (
                            <div>
                              VEÍCULO/PLACA: <strong>{item.placa}</strong> {item.km ? `• ${Number(item.km).toLocaleString('pt-BR')} km` : ''}
                            </div>
                          )}
                          {(item.motorista || item.fornecedor || item.aplicador) && (
                            <div>CONDUTOR/FORNEC: {item.motorista || item.fornecedor || item.aplicador}</div>
                          )}
                          {item.notaFiscal && <div>NOTA FISCAL: {item.notaFiscal}</div>}
                          {item.setorTalhao && <div>TALHÃO/SETOR: {item.setorTalhao} • Alvo: {item.alvoPraga || '-'}</div>}
                          {item.motivo && <div>MOTIVO: {item.motivo}</div>}
                        </div>
                      );
                    })
                  )}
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
                    PROTOCOLO: {docId} • FILIAL: {filialUsuario}
                  </div>
                  <div style={{ fontSize: '8.5px', color: '#64748b', marginTop: '4px', lineHeight: 1.35 }}>
                    Aponte a câmera para validação instantânea dos dados consolidados no sistema.
                  </div>

                  {/* Visto do Responsável */}
                  <div style={{ marginTop: '24px', paddingTop: '8px' }}>
                    <div style={{ borderBottom: '1px solid #0f172a', width: '240px', margin: '0 auto 4px auto' }} />
                    <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase' }}>
                      Visto do Conferente / Gestor Responsável
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#64748b' }}>
                      {responsavel}
                    </div>
                  </div>

                  <div style={{ marginTop: '14px', borderTop: '1px dashed #cbd5e1', paddingTop: '8px', fontSize: '8px', color: '#64748b' }}>
                    <div>DOCUMENTO AUXILIAR DE CONTROLE INTERNO GERENCIAL</div>
                    <div>PROIBIDA A VENDA OU COMERCIALIZAÇÃO DE INSUMOS</div>
                    <div>JSA SOLUÇÕES TECNOLÓGICAS © {new Date().getFullYear()}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              MODO 1: VISUALIZAÇÃO EM DOCUMENTO / DASHBOARD ANALÍTICO
          ======================================================== */}
          {modoExibicao === 'documento' && (
            <div
              id="comprovante-imprimir"
              style={{
                padding: '8px 16px',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                overflow: 'hidden',
              }}
            >
              {/* Barra Unificada: QR Code Oficial + 3 KPIs Principais em 1 Linha */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(270px, 310px) repeat(3, 1fr)',
                  gap: '8px',
                  alignItems: 'stretch',
                  flexShrink: 0,
                }}
              >
                {/* Bloco QR Code e Validação Digital */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(9, 14, 23, 0.98) 100%)',
                    border: '1.5px solid rgba(56, 189, 248, 0.4)',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
                  }}
                >
                  {qrCodeDataUrl ? (
                    <img
                      src={qrCodeDataUrl}
                      alt="QR Code de Validação"
                      style={{
                        width: '50px',
                        height: '50px',
                        borderRadius: '6px',
                        background: '#ffffff',
                        padding: '2px',
                        border: '1px solid #38bdf8',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '50px',
                        height: '50px',
                        borderRadius: '6px',
                        background: '#1e293b',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '18px',
                        flexShrink: 0,
                      }}
                    >
                      ⏳
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          fontSize: '9.5px',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                        }}
                      >
                        ✓ Autenticado
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          color: '#fbbf24',
                          fontFamily: 'monospace',
                          fontWeight: 800,
                          background: '#1e293b',
                          padding: '1px 4px',
                          borderRadius: '3px',
                          border: '1px solid #334155',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {docId}
                      </span>
                    </div>

                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      Validação & Rastreabilidade Digital
                    </div>
                    <div style={{ fontSize: '9.5px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      Filial: <strong style={{ color: '#38bdf8' }}>{filialUsuario}</strong> • {new Date().toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                </div>

                {/* KPI 1: Entradas em Litros */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(15, 23, 42, 0.9) 100%)',
                    border: '1.5px solid rgba(52, 211, 153, 0.35)',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '9.5px', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 800 }}>
                      Entradas em Litros
                    </span>
                    <span style={{ fontSize: '13px' }}>📥</span>
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#34d399', marginTop: '1px' }}>
                    +{metricas.totalEntradas.toLocaleString('pt-BR')}{' '}
                    <span style={{ fontSize: '11px', fontWeight: 600 }}>L</span>
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                    {metricas.valorEntradas > 0
                      ? `R$ ${metricas.valorEntradas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                      : 'Cálculo de todas as entradas'}
                  </div>
                </div>

                {/* KPI 2: Saídas em Litros */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(220, 38, 38, 0.12) 0%, rgba(15, 23, 42, 0.9) 100%)',
                    border: '1.5px solid rgba(248, 113, 113, 0.35)',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '9.5px', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 800 }}>
                      Saídas em Litros
                    </span>
                    <span style={{ fontSize: '13px' }}>🔻</span>
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#f87171', marginTop: '1px' }}>
                    -{metricas.totalSaidas.toLocaleString('pt-BR')}{' '}
                    <span style={{ fontSize: '11px', fontWeight: 600 }}>L</span>
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                    Cálculo de todas as saídas
                  </div>
                </div>

                {/* KPI 3: Maquinários / Frotas Atendidas */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(15, 23, 42, 0.9) 100%)',
                    border: '1.5px solid rgba(251, 191, 36, 0.35)',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '9.5px', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 800 }}>
                      Maquinários / Frotas Atendidas
                    </span>
                    <span style={{ fontSize: '13px' }}>🚜</span>
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#fbbf24', marginTop: '1px' }}>
                    {metricas.veiculosUnicos}{' '}
                    <span style={{ fontSize: '11px', fontWeight: 600 }}>veículos</span>
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                    {metricas.totalAbastecimentos} abastecimentos realizados
                  </div>
                </div>
              </div>

              {/* SEÇÃO 1: Situação do Estoque Atual por Tanque (Pilhas) - Altura Compacta */}
              <div
                style={{
                  background: '#111827',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    background: '#1e293b',
                    padding: '5px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#f8fafc', textTransform: 'uppercase' }}>
                    🛢️ 1. Situação Atual de Estoque nos Reservatórios (Pilhas)
                  </div>
                  <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                    Total: {tanques.length} tanques operacionais
                  </span>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '11px' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255, 255, 255, 0.02)', color: '#94a3b8', borderBottom: '1px solid #1e293b' }}>
                      <th style={{ padding: '5px 12px', fontWeight: 700 }}>Reservatório</th>
                      <th style={{ padding: '5px 12px', fontWeight: 700 }}>Tipo / Insumo</th>
                      <th style={{ padding: '5px 12px', fontWeight: 700, textAlign: 'right' }}>Estoque Atual</th>
                      <th style={{ padding: '5px 12px', fontWeight: 700, textAlign: 'right' }}>Capacidade</th>
                      <th style={{ padding: '5px 12px', fontWeight: 700, textAlign: 'center' }}>Nível / Carga</th>
                      <th style={{ padding: '5px 12px', fontWeight: 700, textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tanques.map((t) => {
                      const cap = Number(t.capacidade) || 1;
                      const saldo = Number(t.saldoAtual) || 0;
                      const perc = Math.min(100, Math.max(0, Math.round((saldo / cap) * 100)));
                      const critico = perc <= 15;
                      const atencao = perc <= 30;

                      return (
                        <tr
                          key={t.id}
                          style={{ borderBottom: '1px solid #1e293b', height: '24px' }}
                        >
                          <td style={{ padding: '4px 12px', color: '#f8fafc', fontWeight: 700 }}>
                            <span style={{ marginRight: '6px' }}>{t.icone}</span> {t.nome}
                          </td>
                          <td style={{ padding: '4px 12px', color: '#cbd5e1' }}>
                            <span
                              style={{
                                background: `${t.cor}18`,
                                color: t.cor || '#38bdf8',
                                border: `1px solid ${t.cor}44`,
                                padding: '1px 6px',
                                borderRadius: '4px',
                                fontWeight: 700,
                                fontSize: '10px',
                              }}
                            >
                              {t.subtipo || t.tipo}
                            </span>
                          </td>
                          <td style={{ padding: '4px 12px', textAlign: 'right', fontWeight: 800, color: t.cor || '#38bdf8' }}>
                            {saldo.toLocaleString('pt-BR')} L
                          </td>
                          <td style={{ padding: '4px 12px', textAlign: 'right', color: '#94a3b8' }}>
                            {cap.toLocaleString('pt-BR')} L
                          </td>
                          <td style={{ padding: '4px 12px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                              <div style={{ width: '60px', height: '5px', background: '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${perc}%`,
                                    background: critico ? '#ef4444' : t.cor || '#38bdf8',
                                  }}
                                />
                              </div>
                              <span style={{ fontSize: '10.5px', fontWeight: 800, color: critico ? '#f87171' : '#f8fafc' }}>
                                {perc}%
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: '4px 12px', textAlign: 'center' }}>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: critico ? 'rgba(239, 68, 68, 0.15)' : atencao ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                color: critico ? '#f87171' : atencao ? '#fbbf24' : '#34d399',
                                border: `1px solid ${critico ? 'rgba(239, 68, 68, 0.3)' : atencao ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                              }}
                            >
                              {critico ? '🔴 Crítico' : atencao ? '🟡 Atenção' : '🟢 Normal'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* SEÇÃO 2: Tabela Completa de Todas as Ações Realizadas - Ocupa Espaço Restante */}
              <div
                style={{
                  background: '#111827',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '140px',
                }}
              >
                <div
                  style={{
                    background: '#1e293b',
                    padding: '5px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#f8fafc', textTransform: 'uppercase' }}>
                    📋 2. Todas as Ações Realizadas ({acoesFiltradas.length} Registros)
                  </div>
                  <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                    Entradas, saídas, abastecimentos e defensivos ordenados cronologicamente
                  </span>
                </div>

                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '11px' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#111827', zIndex: 2 }}>
                      <tr style={{ background: 'rgba(255, 255, 255, 0.03)', color: '#94a3b8', borderBottom: '1px solid #1e293b' }}>
                        <th style={{ padding: '5px 8px', fontWeight: 700, width: '26px' }}>#</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Data / Hora</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Tipo de Ação</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Reservatório / Produto</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700, textAlign: 'right' }}>Volume</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Veículo / Maquinário</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>KM Atual</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Motorista / Operador</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Destino / NF / Talhão</th>
                        <th style={{ padding: '5px 8px', fontWeight: 700 }}>Responsável</th>
                      </tr>
                    </thead>
                    <tbody>
                      {acoesFiltradas.length === 0 ? (
                        <tr>
                          <td colSpan={10} style={{ textAlign: 'center', padding: '24px 14px', color: '#64748b' }}>
                            <div style={{ fontSize: '22px', marginBottom: '4px' }}>🔍</div>
                            Nenhuma ação ou movimentação encontrada para os filtros selecionados.
                          </td>
                        </tr>
                      ) : (
                        acoesFiltradas.map((item, idx) => {
                          const ehEntrada = item.tipoOperacao === 'entrada';
                          const ehBaixa = item.tipoOperacao === 'baixa';
                          const ehHerb = item.tipoOperacao === 'herbicida';

                          return (
                            <tr
                              key={item.id || idx}
                              style={{ borderBottom: '1px solid #1e293b', height: '24px' }}
                            >
                              <td style={{ padding: '4px 8px', color: '#64748b', fontSize: '10px' }}>
                                {idx + 1}
                              </td>
                              <td style={{ padding: '4px 8px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                                <strong>{item.data}</strong>{' '}
                                <span style={{ color: '#64748b', fontSize: '10px' }}>{item.hora}</span>
                              </td>
                              <td style={{ padding: '4px 8px', whiteSpace: 'nowrap' }}>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 800,
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    background: ehEntrada
                                      ? 'rgba(16, 185, 129, 0.15)'
                                      : ehBaixa
                                      ? 'rgba(239, 68, 68, 0.15)'
                                      : ehHerb
                                      ? 'rgba(16, 185, 129, 0.12)'
                                      : 'rgba(245, 158, 11, 0.15)',
                                    color: ehEntrada
                                      ? '#34d399'
                                      : ehBaixa
                                      ? '#f87171'
                                      : ehHerb
                                      ? '#10b981'
                                      : '#fbbf24',
                                    border: `1px solid ${
                                      ehEntrada
                                        ? 'rgba(16, 185, 129, 0.3)'
                                        : ehBaixa
                                        ? 'rgba(239, 68, 68, 0.3)'
                                        : ehHerb
                                        ? 'rgba(16, 185, 129, 0.25)'
                                        : 'rgba(245, 158, 11, 0.3)'
                                    }`,
                                  }}
                                >
                                  {ehEntrada
                                    ? '📥 Entrada (+)'
                                    : ehBaixa
                                    ? '🔻 Baixa (-)'
                                    : ehHerb
                                    ? '🧪 Herbicida (-)'
                                    : '⛽ Abastecimento (-)'}
                                </span>
                              </td>
                              <td style={{ padding: '4px 8px', color: '#f8fafc', fontWeight: 600 }}>
                                {item.tanqueNome || item.tipoCombustivel || item.produto}
                              </td>
                              <td
                                style={{
                                  padding: '4px 8px',
                                  textAlign: 'right',
                                  fontWeight: 800,
                                  whiteSpace: 'nowrap',
                                  color: ehEntrada ? '#34d399' : '#f87171',
                                }}
                              >
                                {ehEntrada ? '+' : '-'} {Number(item.litros || 0).toLocaleString('pt-BR')} L
                              </td>
                              <td style={{ padding: '4px 8px', color: '#fbbf24', fontWeight: 700 }}>
                                {item.placa ? `🚚 ${item.placa}` : item.produto ? 'Lavoura / Talhão' : '-'}
                              </td>
                              <td style={{ padding: '4px 8px', color: '#cbd5e1' }}>
                                {item.km ? `${Number(item.km).toLocaleString('pt-BR')} km` : '-'}
                              </td>
                              <td style={{ padding: '4px 8px', color: '#e2e8f0' }}>
                                {item.motorista || item.aplicador || item.fornecedor || '-'}
                              </td>
                              <td style={{ padding: '4px 8px', color: '#94a3b8', fontSize: '10.5px' }}>
                                {item.notaFiscal
                                  ? `NF: ${item.notaFiscal}`
                                  : item.setorTalhao
                                  ? `Talhão: ${item.setorTalhao}`
                                  : item.motivo || item.destino || item.observacao || '-'}
                              </td>
                              <td style={{ padding: '4px 8px', color: '#94a3b8' }}>
                                {item.responsavel || item.colaborador || item.usuarioRegistro || 'Operador'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              MODO 2: PRÉVIA DO PDF (IFRAME INTERATIVO COM ZOOM)
          ======================================================== */}
          {modoExibicao === 'pdf' && (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                background: '#090e17',
                overflow: 'hidden',
              }}
            >
              {/* Barra de Zoom da Prévia */}
              <div
                style={{
                  padding: '8px 16px',
                  background: '#111827',
                  borderBottom: '1px solid #1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#94a3b8' }}>
                  <span>🔍 Zoom da Visualização:</span>
                  {['80', '100', '120'].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setZoomNivel(z)}
                      style={{
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: zoomNivel === z ? '#0284c7' : '#1e293b',
                        color: zoomNivel === z ? '#ffffff' : '#94a3b8',
                        border: '1px solid #334155',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {z}%
                    </button>
                  ))}
                </div>

                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  Visualizador integrado jsPDF • Formato Paisagem A4
                </span>
              </div>

              {/* Iframe ou Animação da Ampulheta durante 1.5s */}
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  background: '#040711',
                  overflow: 'auto',
                  padding: '16px',
                  position: 'relative',
                }}
              >
                {carregandoPdf || !pdfUrl ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '36px 32px',
                      background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.9) 0%, rgba(8, 12, 20, 0.95) 100%)',
                      border: '1.5px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: '16px',
                      boxShadow: '0 20px 45px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)',
                      maxWidth: '440px',
                      width: '90%',
                      textAlign: 'center',
                      animation: 'fadeInPdf 0.3s ease-out',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '54px',
                        display: 'inline-block',
                        animation: 'ampulhetaGirar 1.5s infinite ease-in-out',
                        filter: 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.6))',
                        marginBottom: '16px',
                        userSelect: 'none',
                      }}
                    >
                      ⏳
                    </div>
                    <h3 style={{ margin: '0 0 8px 0', color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.2px' }}>
                      Gerando Prévia do PDF...
                    </h3>
                    <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontSize: '12.5px', lineHeight: 1.45 }}>
                      Compilando dados dos tanques, movimentações e QR Code digital de autenticação.
                    </p>

                    {/* Barra de Progresso */}
                    <div
                      style={{
                        width: '100%',
                        height: '8px',
                        background: '#1e293b',
                        borderRadius: '999px',
                        overflow: 'hidden',
                        marginBottom: '10px',
                        boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.5)',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${progressoAmpulheta}%`,
                          background: 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
                          borderRadius: '999px',
                          transition: 'width 0.04s linear',
                          boxShadow: '0 0 10px rgba(56, 189, 248, 0.6)',
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '11px', color: '#64748b', fontWeight: 600 }}>
                      <span>Carregando documento...</span>
                      <span style={{ color: '#38bdf8' }}>{progressoAmpulheta}%</span>
                    </div>
                  </div>
                ) : (
                  <iframe
                    ref={iframeRef}
                    src={pdfUrl}
                    title="Prévia do Relatório em PDF"
                    style={{
                      width: `${zoomNivel}%`,
                      maxWidth: '100%',
                      height: '100%',
                      minHeight: '520px',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      boxShadow: '0 8px 30px rgba(0, 0, 0, 0.7)',
                      background: '#ffffff',
                    }}
                  />
                )}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
