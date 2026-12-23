import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalFolhaPonto.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import { obterFolhaPonto, salvarFolhaPonto } from '../../services/recursosHumanosService';
import { gerarFolhaPontoPDF } from '../../utils/gerarFolhaPontoPDF';
import AmpulhetaProgressoRelatorio from '../../components/Visual Geral do Sistema/AmpulhetaProgressoRelatorio';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

const DIAS_SEMANA_NOMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const TIPOS_DIA = [
  { value: 'NORMAL', label: 'Dia Normal (Útil)' },
  { value: 'SABADO', label: 'Sábado (Folga 5x2)' },
  { value: 'DOMINGO', label: 'Domingo (DSR)' },
  { value: 'FERIADO', label: 'Feriado' },
  { value: 'FOLGA', label: 'Folga Compensatória' },
  { value: 'ATESTADO', label: 'Atestado Médico' },
  { value: 'FALTA', label: 'Falta / Ausência' },
];

/**
 * Converte string 'HH:MM' em minutos inteiros desde 00:00
 */
function horarioParaMinutos(str) {
  if (!str || typeof str !== 'string' || !str.includes(':')) return null;
  const partes = str.split(':');
  const h = parseInt(partes[0], 10);
  const m = parseInt(partes[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Converte minutos inteiros em formato '08h30'
 */
function minutosParaHorasFormatado(totalMin) {
  if (!totalMin || totalMin <= 0) return '00h00';
  const h = Math.floor(totalMin / 60);
  const m = Math.round(totalMin % 60);
  return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
}

/**
 * Gera as linhas de todos os dias do mês selecionado
 */
function gerarDiasDoMes(ano, mes, registrosSalvos = {}) {
  const totalDias = new Date(ano, mes, 0).getDate();
  const linhas = [];

  for (let d = 1; d <= totalDias; d++) {
    const dataObj = new Date(ano, mes - 1, d);
    const diaSemanaIndex = dataObj.getDay();
    const diaSemana = DIAS_SEMANA_NOMES[diaSemanaIndex];
    const dataFormatada = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const salvo = registrosSalvos[d] || {};

    let tipoPadrao = 'NORMAL';
    if (diaSemanaIndex === 0) tipoPadrao = 'DOMINGO';
    else if (diaSemanaIndex === 6) tipoPadrao = 'SABADO';

    linhas.push({
      dia: d,
      dataCompleta: dataFormatada,
      diaSemana,
      diaSemanaIndex,
      tipoDia: salvo.tipoDia || tipoPadrao,
      entrada: salvo.entrada !== undefined ? salvo.entrada : '',
      saidaAlmoco: salvo.saidaAlmoco !== undefined ? salvo.saidaAlmoco : '',
      retornoAlmoco: salvo.retornoAlmoco !== undefined ? salvo.retornoAlmoco : '',
      saidaExpediente: salvo.saidaExpediente !== undefined ? salvo.saidaExpediente : '',
      aliquotaHE: salvo.aliquotaHE || 'AUTO', // 'AUTO', '60%', '110%'
      observacao: salvo.observacao || '',
    });
  }

  return linhas;
}

export default function ModalFolhaPonto({
  isOpen,
  onClose,
  colaboradores = [],
  colaboradorInicial = null,
}) {
  // Mês e Ano de referência (padrão: ano e mês atuais)
  const hoje = new Date();
  const [mesAno, setMesAno] = useState(
    `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`
  );

  // Colaborador selecionado
  const [colaboradorId, setColaboradorId] = useState('');
  const [termoBusca, setTermoBusca] = useState('');
  const [linhas, setLinhas] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [gerandoPDF, setGerandoPDF] = useState(false);
  const [modalConfirmarLimparAberto, setModalConfirmarLimparAberto] = useState(false);
  const printAreaRef = useRef(null);

  // Inicializa o colaborador selecionado ao abrir
  useEffect(() => {
    if (isOpen) {
      if (colaboradorInicial?.id) {
        setColaboradorId(String(colaboradorInicial.id));
      } else {
        setColaboradorId('');
      }
      setTermoBusca('');
    }
  }, [isOpen, colaboradorInicial]);

  // Colaborador atual selecionado
  const colaboradorAtual = useMemo(() => {
    return colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null;
  }, [colaboradores, colaboradorId]);

  // Lista de colaboradores filtrada pelo campo de busca
  const colaboradoresFiltrados = useMemo(() => {
    if (!termoBusca.trim()) return colaboradores;
    const t = termoBusca.toLowerCase();
    return colaboradores.filter(
      (c) =>
        (c.nome && c.nome.toLowerCase().includes(t)) ||
        (c.matricula && String(c.matricula).toLowerCase().includes(t)) ||
        (c.cpf && c.cpf.toLowerCase().includes(t)) ||
        (c.setor && c.setor.toLowerCase().includes(t)) ||
        (c.cargo && c.cargo.toLowerCase().includes(t))
    );
  }, [colaboradores, termoBusca]);

  // Carrega ou gera a folha de ponto ao trocar de colaborador ou mês/ano
  useEffect(() => {
    if (!isOpen || !colaboradorId || !mesAno) return;

    const [anoStr, mesStr] = mesAno.split('-');
    const ano = parseInt(anoStr, 10);
    const mes = parseInt(mesStr, 10);

    const dadosSalvos = obterFolhaPonto(colaboradorId, mesAno);
    const diasGerados = gerarDiasDoMes(ano, mes, dadosSalvos?.registros || {});
    setLinhas(diasGerados);
  }, [isOpen, colaboradorId, mesAno]);

  // Handlers para inputs de cada linha
  const handleLinhaChange = (dia, campo, valor) => {
    setLinhas((prev) =>
      prev.map((l) => (l.dia === dia ? { ...l, [campo]: valor } : l))
    );
  };

  // Preenchimento de horário padrão de 8h em dias úteis
  const handlePreencherPadrao = (tipoHorario = 'comercial') => {
    let entrada = '08:00';
    let saidaAlmoco = '12:00';
    let retornoAlmoco = '13:00';
    let saidaExpediente = '17:00';

    if (tipoHorario === '07_15') {
      entrada = '07:00';
      saidaAlmoco = '11:00';
      retornoAlmoco = '12:00';
      saidaExpediente = '15:20';
    }

    setLinhas((prev) =>
      prev.map((l) => {
        if (l.tipoDia === 'NORMAL' && l.diaSemanaIndex >= 1 && l.diaSemanaIndex <= 5) {
          return {
            ...l,
            entrada,
            saidaAlmoco,
            retornoAlmoco,
            saidaExpediente,
          };
        }
        return l;
      })
    );
    toast.success('Horário padrão de 8h diárias preenchido para dias úteis (Seg a Sex)!');
  };

    // Limpar horários de toda a folha (abre modal do próprio sistema)
  const handleLimparHorarios = () => {
    setModalConfirmarLimparAberto(true);
  };

  const handleConfirmarLimparHorarios = () => {
    setLinhas((prev) =>
      prev.map((l) => ({
        ...l,
        entrada: '',
        saidaAlmoco: '',
        retornoAlmoco: '',
        saidaExpediente: '',
        observacao: '',
      }))
    );
    toast.info('Horários limpos com sucesso.');
    setModalConfirmarLimparAberto(false);
  };

  // Cálculos diários e totalizadores do mês
  const calculosFolha = useMemo(() => {
    let totalMinutosTrabalhados = 0;
    let totalMinutosNormais = 0;
    let totalMinutosExtras60 = 0;
    let totalMinutosExtras110 = 0;
    let diasTrabalhados = 0;

    const linhasCalculadas = linhas.map((l) => {
      const minEntrada = horarioParaMinutos(l.entrada);
      const minSaidaAlmoco = horarioParaMinutos(l.saidaAlmoco);
      const minRetornoAlmoco = horarioParaMinutos(l.retornoAlmoco);
      const minSaidaFim = horarioParaMinutos(l.saidaExpediente);

      let minutosTrabalhados = 0;

      // Se preencheu todos os 4 pontos
      if (minEntrada !== null && minSaidaAlmoco !== null && minRetornoAlmoco !== null && minSaidaFim !== null) {
        const manha = Math.max(0, minSaidaAlmoco - minEntrada);
        const tarde = Math.max(0, minSaidaFim - minRetornoAlmoco);
        minutosTrabalhados = manha + tarde;
      }
      // Se preencheu apenas entrada e saída fim (sem almoço)
      else if (minEntrada !== null && minSaidaFim !== null) {
        minutosTrabalhados = Math.max(0, minSaidaFim - minEntrada);
      }

      if (minutosTrabalhados > 0) {
        diasTrabalhados++;
      }

      // Regra de Carga Horária Diária = 8h (480 minutos)
      let minutosNormais = 0;
      let he60 = 0;
      let he110 = 0;

      // Escala 5x2: Segunda a Sexta = 8h/dia (40h/sem). Sábado, Domingo, Feriado e Folga = 0h normal (adicional se trabalhado)
      const isFolgaOuFeriado =
        l.tipoDia === 'SABADO' ||
        l.tipoDia === 'DOMINGO' ||
        l.tipoDia === 'FERIADO' ||
        l.tipoDia === 'FOLGA';

      if (isFolgaOuFeriado) {
        // Sábados (Folga 5x2), Domingos (DSR) e Feriados: 100% / 110% de adicional (ou 60% se selecionado)
        if (l.aliquotaHE === '60%') {
          he60 = minutosTrabalhados;
        } else {
          he110 = minutosTrabalhados;
        }
      } else {
        // Dias úteis (Seg a Sex — Escala 5x2): carga padrão 8h (480min)
        if (minutosTrabalhados <= 480) {
          minutosNormais = minutosTrabalhados;
        } else {
          minutosNormais = 480;
          const minutosExcedentes = minutosTrabalhados - 480;

          if (l.aliquotaHE === '110%') {
            he110 = minutosExcedentes;
          } else {
            he60 = minutosExcedentes;
          }
        }
      }

      totalMinutosTrabalhados += minutosTrabalhados;
      totalMinutosNormais += minutosNormais;
      totalMinutosExtras60 += he60;
      totalMinutosExtras110 += he110;

      return {
        ...l,
        minutosTrabalhados,
        minutosNormais,
        he60,
        he110,
        horasTrabalhadasFmt: minutosParaHorasFormatado(minutosTrabalhados),
        he60Fmt: minutosParaHorasFormatado(he60),
        he110Fmt: minutosParaHorasFormatado(he110),
      };
    });

    const totalHEMinutos = totalMinutosExtras60 + totalMinutosExtras110;

    // Estimativa de valor financeiro em R$ (base 200h mensais — Escala 5x2 / 40h semanais)
    const salario = parseFloat(colaboradorAtual?.salario) || 0;
    const valorHoraNormal = salario > 0 ? salario / 200 : 0;
    const valorHE60 = valorHoraNormal * 1.6 * (totalMinutosExtras60 / 60);
    const valorHE110 = valorHoraNormal * 2.1 * (totalMinutosExtras110 / 60);
    const valorTotalHE = valorHE60 + valorHE110;

    return {
      linhasCalculadas,
      totalMinutosTrabalhados,
      totalMinutosNormais,
      totalMinutosExtras60,
      totalMinutosExtras110,
      totalHEMinutos,
      diasTrabalhados,
      totalTrabalhadoFmt: minutosParaHorasFormatado(totalMinutosTrabalhados),
      totalNormaisFmt: minutosParaHorasFormatado(totalMinutosNormais),
      totalHE60Fmt: minutosParaHorasFormatado(totalMinutosExtras60),
      totalHE110Fmt: minutosParaHorasFormatado(totalMinutosExtras110),
      totalHEGeralFmt: minutosParaHorasFormatado(totalHEMinutos),
      valorHoraNormal,
      valorHE60,
      valorHE110,
      valorTotalHE,
    };
  }, [linhas, colaboradorAtual]);

  // Salvar Folha de Ponto (Salvar Rascunho)
  const handleSalvar = () => {
    if (!colaboradorId) {
      toast.warn('Por favor, selecione um colaborador.');
      return;
    }

    setSalvando(true);
    try {
      const registrosMap = {};
      linhas.forEach((l) => {
        registrosMap[l.dia] = {
          tipoDia: l.tipoDia,
          entrada: l.entrada,
          saidaAlmoco: l.saidaAlmoco,
          retornoAlmoco: l.retornoAlmoco,
          saidaExpediente: l.saidaExpediente,
          aliquotaHE: l.aliquotaHE,
          observacao: l.observacao,
        };
      });

      const payload = {
        colaboradorNome: colaboradorAtual?.nome || 'Colaborador',
        colaboradorMatricula: colaboradorAtual?.matricula || '',
        colaboradorSetor: colaboradorAtual?.setor || '',
        colaboradorCargo: colaboradorAtual?.cargo || '',
        salarioBase: colaboradorAtual?.salario || '0',
        registros: registrosMap,
        resumo: {
          totalHorasTrabalhadas: calculosFolha.totalTrabalhadoFmt,
          totalHorasNormais: calculosFolha.totalNormaisFmt,
          totalHE60: calculosFolha.totalHE60Fmt,
          totalHE110: calculosFolha.totalHE110Fmt,
          totalHEGeral: calculosFolha.totalHEGeralFmt,
          valorEstimadoHE: calculosFolha.valorTotalHE.toFixed(2),
        },
      };

      salvarFolhaPonto(colaboradorId, mesAno, payload);
      toast.success(`Folha de ponto de ${mesAno} salva com sucesso!`);
    } catch (err) {
      toast.error('Erro ao salvar folha: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  /**
   * GERAR FOLHA PONTO (PDF)
   * 1. Gera o PDF oficial do Cartão Ponto com datas, dias da semana, apontamentos, horas extras e assinaturas
   * 2. Zera a planilha imediatamente após a geração para um novo ciclo de preenchimento
   */
  const handleGerarPDF = async () => {
    if (!colaboradorAtual) {
      toast.warn('Selecione um colaborador para gerar a folha de ponto.');
      return;
    }

    setGerandoPDF(true);
    try {
      await new Promise((r) => setTimeout(r, 1500));
      // 1. Gera e baixa o PDF oficial do Cartão de Ponto com datas, dias da semana e campo de assinatura
      await gerarFolhaPontoPDF({
        colaborador: colaboradorAtual,
        mesAno,
        linhasCalculadas: calculosFolha.linhasCalculadas,
        totais: calculosFolha,
      });

      // Salva uma cópia dos registros para histórico
      try {
        const registrosMap = {};
        linhas.forEach((l) => {
          registrosMap[l.dia] = {
            tipoDia: l.tipoDia,
            entrada: l.entrada,
            saidaAlmoco: l.saidaAlmoco,
            retornoAlmoco: l.retornoAlmoco,
            saidaExpediente: l.saidaExpediente,
            aliquotaHE: l.aliquotaHE,
            observacao: l.observacao,
          };
        });

        salvarFolhaPonto(colaboradorId, mesAno, {
          colaboradorNome: colaboradorAtual.nome,
          colaboradorMatricula: colaboradorAtual.matricula || '',
          colaboradorSetor: colaboradorAtual.setor || '',
          colaboradorCargo: colaboradorAtual.cargo || '',
          salarioBase: colaboradorAtual.salario || '0',
          registros: registrosMap,
          resumo: {
            totalHorasTrabalhadas: calculosFolha.totalTrabalhadoFmt,
            totalHorasNormais: calculosFolha.totalNormaisFmt,
            totalHE60: calculosFolha.totalHE60Fmt,
            totalHE110: calculosFolha.totalHE110Fmt,
            totalHEGeral: calculosFolha.totalHEGeralFmt,
            valorEstimadoHE: calculosFolha.valorTotalHE.toFixed(2),
          },
        });
      } catch (errHist) {
        console.warn('Erro ao salvar histórico ao gerar PDF:', errHist);
      }

      // 2. REQUISITO FUNDAMENTAL: Zerar a planilha a partir do momento em que clica no botão gerar folha ponto
      setLinhas((prev) =>
        prev.map((l) => ({
          ...l,
          entrada: '',
          saidaAlmoco: '',
          retornoAlmoco: '',
          saidaExpediente: '',
          observacao: '',
        }))
      );

      toast.success(
        `Folha Ponto em PDF de ${colaboradorAtual.nome} gerada com sucesso! A planilha foi zerada para novo preenchimento.`
      );
    } catch (err) {
      console.error('Erro ao gerar folha ponto em PDF:', err);
      toast.error('Erro ao gerar PDF da Folha de Ponto: ' + (err.message || 'Erro inesperado'));
    } finally {
      setGerandoPDF(false);
    }
  };

  // Impressão da folha via navegador
  const handleImprimir = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-box modal-xl rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 'min(1380px, 97vw)',
          width: '97vw',
          maxHeight: '94vh',
          background: '#0b1120',
          border: '1px solid #1e293b',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(245, 158, 11, 0.25)',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* CABEÇALHO DO MODAL */}
        <div
          style={{
            background: 'linear-gradient(135deg, #451a03 0%, #0f172a 100%)',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            borderBottom: '1px solid #fbbf24',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <span style={{ fontSize: '26px', flexShrink: 0 }}>⏱️</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '18px', fontWeight: 800 }}>
                Folha de Ponto & Cartão de Ponto Digital (Escala 5x2)
              </h2>
              <span style={{ color: '#fde68a', fontSize: '12px', fontWeight: 600 }}>
                Escala 5x2 • Carga Diária: 8 Horas (40h/sem) • Apuração de Horas Extras a 60% e 110%
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {colaboradorAtual && (
              <button
                type="button"
                onClick={handleGerarPDF}
                disabled={gerandoPDF}
                title="Gera o Cartão de Ponto oficial em PDF e zera a planilha para novo ciclo"
                style={{
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  color: '#ffffff',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                  transition: 'all 0.2s',
                }}
              >
                <span>📄</span> {gerandoPDF ? 'Gerando...' : 'Gerar Folha Ponto (PDF)'}
              </button>
            )}

            <button
              type="button"
              onClick={handleImprimir}
              title="Imprimir folha de ponto para conferência"
              style={{
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                color: '#ffffff',
                padding: '7px 12px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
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

        {/* CASO 1: NENHUM COLABORADOR SELECIONADO -> TELA DE SELEÇÃO DO COLABORADOR */}
        {!colaboradorId ? (
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '32px 28px',
              background: '#070c18',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '820px',
                background: '#0f172a',
                border: '1px solid #1e293b',
                borderRadius: '16px',
                padding: '28px',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.4) 100%)',
                    border: '2px solid #f59e0b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '32px',
                    margin: '0 auto 14px auto',
                  }}
                >
                  👤
                </div>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#f8fafc' }}>
                  Selecione o Colaborador
                </h3>
                <p style={{ margin: '6px 0 0 0', fontSize: '13.5px', color: '#94a3b8' }}>
                  Escolha um colaborador para abrir a <strong>planilha folha ponto</strong> e iniciar o preenchimento dos horários e horas extras.
                </p>
              </div>

              {/* BARRA DE BUSCA RÁPIDA E SELECT */}
              <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '240px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    🔍 Buscar Colaborador:
                  </label>
                  <input
                    type="text"
                    value={termoBusca}
                    onChange={(e) => setTermoBusca(e.target.value)}
                    placeholder="Digite o nome, matrícula, CPF ou setor..."
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ width: '220px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    📅 Mês de Competência:
                  </label>
                  <input
                    type="month"
                    value={mesAno}
                    onChange={(e) => setMesAno(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  />
                </div>
              </div>

              {/* LISTAGEM DE COLABORADORES */}
              <div style={{ marginTop: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Colaboradores Disponíveis ({colaboradoresFiltrados.length})
                </span>

                {colaboradoresFiltrados.length === 0 ? (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '24px',
                      textAlign: 'center',
                      background: '#131d31',
                      borderRadius: '10px',
                      border: '1px dashed #334155',
                      color: '#94a3b8',
                      fontSize: '13px',
                    }}
                  >
                    Nenhum colaborador encontrado com os critérios de busca.
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                      gap: '12px',
                      marginTop: '12px',
                      maxHeight: '360px',
                      overflowY: 'auto',
                      paddingRight: '4px',
                    }}
                  >
                    {colaboradoresFiltrados.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => setColaboradorId(String(c.id))}
                        style={{
                          background: '#131d31',
                          border: '1px solid #1e293b',
                          borderRadius: '10px',
                          padding: '12px 14px',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '8px',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#f59e0b';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                          e.currentTarget.style.boxShadow = '0 6px 16px rgba(245, 158, 11, 0.2)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = '#1e293b';
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '8px',
                              background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
                              border: '1px solid #475569',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              color: '#fbbf24',
                              fontSize: '14px',
                            }}
                          >
                            {c.nome ? c.nome.charAt(0).toUpperCase() : '?'}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                color: '#f8fafc',
                                fontWeight: 700,
                                fontSize: '13px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={c.nome}
                            >
                              {c.nome}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              Matrícula: #{c.matricula || '---'}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', borderTop: '1px solid #1e293b', paddingTop: '6px' }}>
                          <span style={{ color: '#cbd5e1' }}>{c.setor || 'Geral'}</span>
                          <span
                            style={{
                              color: '#f59e0b',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            Abrir Folha ➔
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* CASO 2: COLABORADOR SELECIONADO -> EXIBE A PLANILHA FOLHA PONTO COMPLETA */
          <>
            {/* BARRA SUPERIOR DE CONTEXTO E FERRAMENTAS */}
            <div
              style={{
                background: '#0f172a',
                padding: '12px 24px',
                borderBottom: '1px solid #1e293b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              {/* Informações do Colaborador com Opção de Trocar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '320px' }}>
                <div
                  style={{
                    background: '#131d31',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flex: 1,
                  }}
                >
                  <span style={{ fontSize: '18px' }}>👤</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {colaboradorAtual?.nome}
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                      Matrícula: #{colaboradorAtual?.matricula || '---'} • Setor: {colaboradorAtual?.setor || 'Geral'} • Cargo: {colaboradorAtual?.cargo || 'Geral'}
                    </div>
                  </div>

                  {/* Dropdown rápido para trocar de colaborador */}
                  <select
                    value={colaboradorId}
                    onChange={(e) => setColaboradorId(e.target.value)}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '6px',
                      background: '#1e293b',
                      border: '1px solid #475569',
                      color: '#f8fafc',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      maxWidth: '160px',
                    }}
                    title="Alternar rapidamente entre colaboradores"
                  >
                    {colaboradores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setColaboradorId('')}
                    title="Voltar para a tela de seleção de colaboradores"
                    style={{
                      background: 'rgba(245, 158, 11, 0.15)',
                      border: '1px solid #f59e0b',
                      color: '#fbbf24',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    🔄 Trocar
                  </button>
                </div>
              </div>

              {/* Seletor de Mês e Ano */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  📅 Competência:
                </label>
                <input
                  type="month"
                  value={mesAno}
                  onChange={(e) => setMesAno(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                />
              </div>

              {/* Ações Rápidas */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handlePreencherPadrao('comercial')}
                  title="Preenche 08h às 12h e 13h às 17h (8h/dia) em dias úteis"
                  style={{
                    background: 'rgba(2, 132, 199, 0.2)',
                    border: '1px solid #0284c7',
                    color: '#38bdf8',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <span>⚡</span> Padrão 8h (Seg-Sex)
                </button>

                <button
                  type="button"
                  onClick={handleLimparHorarios}
                  title="Limpar todos os horários da folha"
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    color: '#fca5a5',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Limpar
                </button>
              </div>
            </div>

            {/* PAINEL DE INDICADORES / TOTALIZADORES DE HORAS EXTRAS */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.95)',
                padding: '12px 24px',
                borderBottom: '1px solid #1e293b',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              {/* Card 1: Horas Normais */}
              <div
                style={{
                  background: '#131d31',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '8px 12px',
                }}
              >
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>
                  🕒 Horas Normais (8h/dia)
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '17px', fontWeight: 800, color: '#f8fafc' }}>
                    {calculosFolha.totalNormaisFmt}
                  </span>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    ({calculosFolha.diasTrabalhados} dias trab.)
                  </span>
                </div>
              </div>

              {/* Card 2: Horas Extras 60% */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.12) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  borderRadius: '10px',
                  padding: '8px 12px',
                }}
              >
                <span style={{ fontSize: '11px', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                  ⭐ Horas Extras 60% (Dias Úteis)
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '19px', fontWeight: 900, color: '#38bdf8' }}>
                    {calculosFolha.totalHE60Fmt}
                  </span>
                  {calculosFolha.valorHE60 > 0 && (
                    <span style={{ fontSize: '11px', color: '#7dd3fc', fontWeight: 700 }}>
                      ≈ R$ {calculosFolha.valorHE60.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>

              {/* Card 3: Horas Extras 110% */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: '10px',
                  padding: '8px 12px',
                }}
              >
                <span style={{ fontSize: '11px', color: '#fbbf24', textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                  🚀 Horas Extras 110% (Sáb / Dom / Feriados)
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '19px', fontWeight: 900, color: '#fbbf24' }}>
                    {calculosFolha.totalHE110Fmt}
                  </span>
                  {calculosFolha.valorHE110 > 0 && (
                    <span style={{ fontSize: '11px', color: '#fde68a', fontWeight: 700 }}>
                      ≈ R$ {calculosFolha.valorHE110.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>

              {/* Card 4: Total Geral de Horas Extras */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '10px',
                  padding: '8px 12px',
                }}
              >
                <span style={{ fontSize: '11px', color: '#34d399', textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                  💰 Total H.E. (60% + 110%)
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                  <span style={{ fontSize: '19px', fontWeight: 900, color: '#34d399' }}>
                    {calculosFolha.totalHEGeralFmt}
                  </span>
                  {calculosFolha.valorTotalHE > 0 && (
                    <span style={{ fontSize: '11.5px', color: '#a7f3d0', fontWeight: 800 }}>
                      R$ {calculosFolha.valorTotalHE.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* CORPO: PLANILHA FOLHA PONTO */}
            <div
              ref={printAreaRef}
              className="rh-table-scroll"
              style={{
                flex: 1,
                overflowY: 'auto',
                overflowX: 'auto',
                padding: '12px 16px',
                background: '#070c18',
              }}
            >
              <table
                style={{
                  width: '100%',
                  minWidth: '1080px',
                  borderCollapse: 'collapse',
                  fontSize: '12px',
                  color: '#f1f5f9',
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: '#131d31',
                      borderBottom: '2px solid #334155',
                      position: 'sticky',
                      top: 0,
                      zIndex: 10,
                    }}
                  >
                    <th style={{ padding: '10px 6px', textAlign: 'center', width: '78px' }}>Dia</th>
                    <th style={{ padding: '10px 6px', textAlign: 'left', minWidth: '155px' }}>Tipo do Dia</th>
                    <th style={{ padding: '10px 6px', textAlign: 'center', width: '95px', color: '#38bdf8' }}>1ª Entrada</th>
                    <th style={{ padding: '10px 6px', textAlign: 'center', width: '95px', color: '#cbd5e1' }}>Saída Almoço</th>
                    <th style={{ padding: '10px 6px', textAlign: 'center', width: '95px', color: '#cbd5e1' }}>Retorno Almoço</th>
                    <th style={{ padding: '10px 6px', textAlign: 'center', width: '95px', color: '#38bdf8' }}>Saída Fim</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', width: '90px', color: '#94a3b8' }}>Total Trab.</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', width: '70px', color: '#64748b' }}>Base</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', width: '90px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8' }}>
                      H.E. 60%
                    </th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', width: '90px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
                      H.E. 110%
                    </th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', width: '105px' }}>Alíquota HE</th>
                    <th style={{ padding: '10px 8px', textAlign: 'left', minWidth: '150px' }}>Observações / Ocorrência</th>
                  </tr>
                </thead>
                <tbody>
                  {calculosFolha.linhasCalculadas.map((l) => {
                    const isFimDeSemana = l.diaSemanaIndex === 0 || l.diaSemanaIndex === 6;
                    const isDomingo = l.diaSemanaIndex === 0;
                    const temHE = l.he60 > 0 || l.he110 > 0;

                    const rowBg = isDomingo
                      ? 'rgba(239, 68, 68, 0.04)'
                      : isFimDeSemana
                      ? 'rgba(100, 116, 139, 0.04)'
                      : l.dia % 2 === 0
                      ? 'rgba(15, 23, 42, 0.4)'
                      : 'transparent';

                    return (
                      <tr
                        key={l.dia}
                        style={{
                          background: rowBg,
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                          transition: 'background 0.15s',
                        }}
                      >
                        {/* Dia e Dia da Semana */}
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <span
                              style={{
                                fontWeight: 800,
                                fontSize: '13px',
                                color: isDomingo ? '#f87171' : isFimDeSemana ? '#fbbf24' : '#f8fafc',
                              }}
                            >
                              {String(l.dia).padStart(2, '0')}
                            </span>
                            <span
                              style={{
                                fontSize: '10.5px',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                fontWeight: 700,
                                background: isDomingo
                                  ? 'rgba(239, 68, 68, 0.2)'
                                  : isFimDeSemana
                                  ? 'rgba(245, 158, 11, 0.2)'
                                  : 'rgba(148, 163, 184, 0.15)',
                                color: isDomingo ? '#fca5a5' : isFimDeSemana ? '#fde68a' : '#94a3b8',
                              }}
                            >
                              {l.diaSemana}
                            </span>
                          </div>
                        </td>

                        {/* Tipo do Dia */}
                        <td style={{ padding: '6px 8px' }}>
                          <select
                            value={l.tipoDia}
                            onChange={(e) => handleLinhaChange(l.dia, 'tipoDia', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              background: '#131d31',
                              border: '1px solid #283548',
                              color:
                                l.tipoDia === 'DOMINGO'
                                  ? '#fca5a5'
                                  : l.tipoDia === 'SABADO'
                                  ? '#fde68a'
                                  : l.tipoDia === 'FERIADO'
                                  ? '#fde68a'
                                  : l.tipoDia === 'FOLGA'
                                  ? '#93c5fd'
                                  : '#cbd5e1',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {TIPOS_DIA.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* 1ª Entrada */}
                        <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                          <input
                            type="time"
                            value={l.entrada}
                            onChange={(e) => handleLinhaChange(l.dia, 'entrada', e.target.value)}
                            style={{
                              width: '88px',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '12px',
                              textAlign: 'center',
                              outline: 'none',
                            }}
                          />
                        </td>

                        {/* Saída Almoço */}
                        <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                          <input
                            type="time"
                            value={l.saidaAlmoco}
                            onChange={(e) => handleLinhaChange(l.dia, 'saidaAlmoco', e.target.value)}
                            style={{
                              width: '88px',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#cbd5e1',
                              fontSize: '12px',
                              textAlign: 'center',
                              outline: 'none',
                            }}
                          />
                        </td>

                        {/* Retorno Almoço */}
                        <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                          <input
                            type="time"
                            value={l.retornoAlmoco}
                            onChange={(e) => handleLinhaChange(l.dia, 'retornoAlmoco', e.target.value)}
                            style={{
                              width: '88px',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#cbd5e1',
                              fontSize: '12px',
                              textAlign: 'center',
                              outline: 'none',
                            }}
                          />
                        </td>

                        {/* Saída Fim de Expediente */}
                        <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                          <input
                            type="time"
                            value={l.saidaExpediente}
                            onChange={(e) => handleLinhaChange(l.dia, 'saidaExpediente', e.target.value)}
                            style={{
                              width: '88px',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: temHE ? '1px solid #38bdf8' : '1px solid #334155',
                              color: temHE ? '#38bdf8' : '#f8fafc',
                              fontSize: '12px',
                              fontWeight: temHE ? 700 : 500,
                              textAlign: 'center',
                              outline: 'none',
                            }}
                          />
                        </td>

                        {/* Total Trabalhado no Dia */}
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          <span
                            style={{
                              fontWeight: 700,
                              fontSize: '12px',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              background: l.minutosTrabalhados > 0 ? '#1e293b' : 'transparent',
                              color: l.minutosTrabalhados > 480 ? '#38bdf8' : l.minutosTrabalhados > 0 ? '#f8fafc' : '#64748b',
                            }}
                          >
                            {l.horasTrabalhadasFmt}
                          </span>
                        </td>

                        {/* Base Diária (8h) */}
                        <td style={{ padding: '6px 8px', textAlign: 'center', color: '#64748b', fontSize: '11px' }}>
                          {l.tipoDia === 'SABADO' || l.tipoDia === 'DOMINGO' || l.tipoDia === 'FERIADO' || l.tipoDia === 'FOLGA' ? '0h' : '8h'}
                        </td>

                        {/* H.E. 60% */}
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          {l.he60 > 0 ? (
                            <span
                              style={{
                                background: 'rgba(2, 132, 199, 0.25)',
                                border: '1px solid #0284c7',
                                color: '#38bdf8',
                                padding: '2px 8px',
                                borderRadius: '5px',
                                fontWeight: 800,
                                fontSize: '12px',
                                display: 'inline-block',
                              }}
                            >
                              +{l.he60Fmt}
                            </span>
                          ) : (
                            <span style={{ color: '#475569' }}>-</span>
                          )}
                        </td>

                        {/* H.E. 110% */}
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          {l.he110 > 0 ? (
                            <span
                              style={{
                                background: 'rgba(245, 158, 11, 0.25)',
                                border: '1px solid #f59e0b',
                                color: '#fbbf24',
                                padding: '2px 8px',
                                borderRadius: '5px',
                                fontWeight: 800,
                                fontSize: '12px',
                                display: 'inline-block',
                              }}
                            >
                              +{l.he110Fmt}
                            </span>
                          ) : (
                            <span style={{ color: '#475569' }}>-</span>
                          )}
                        </td>

                        {/* Alíquota HE */}
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          <select
                            value={l.aliquotaHE}
                            onChange={(e) => handleLinhaChange(l.dia, 'aliquotaHE', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: '1px solid #283548',
                              color: l.aliquotaHE === '110%' ? '#fbbf24' : l.aliquotaHE === '60%' ? '#38bdf8' : '#94a3b8',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <option value="AUTO">Auto</option>
                            <option value="60%">60%</option>
                            <option value="110%">110%</option>
                          </select>
                        </td>

                        {/* Observações / Ocorrências */}
                        <td style={{ padding: '6px 8px' }}>
                          <input
                            type="text"
                            value={l.observacao}
                            onChange={(e) => handleLinhaChange(l.dia, 'observacao', e.target.value)}
                            placeholder="Observações do dia..."
                            style={{
                              width: '100%',
                              padding: '4px 8px',
                              borderRadius: '6px',
                              background: '#0f172a',
                              border: '1px solid #283548',
                              color: '#f8fafc',
                              fontSize: '11.5px',
                              outline: 'none',
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* SEÇÃO VISUAL: CAMPO PARA QUE O COLABORADOR ASSINE */}
              <div
                style={{
                  marginTop: '24px',
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '12px',
                  padding: '20px 24px',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '18px' }}>✍️</span>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Campos de Assinatura & Homologação (Inclusos no Cartão de Ponto PDF)
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                    Conforme Art. 74, § 2º da CLT — Validação das jornadas e horas extras apuradas
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                    gap: '20px',
                  }}
                >
                  {/* Bloco 1: Assinatura do Colaborador */}
                  <div
                    style={{
                      background: '#131d31',
                      border: '1px dashed #38bdf8',
                      borderRadius: '10px',
                      padding: '16px 20px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      <span>👤</span> Assinatura do Colaborador
                    </div>
                    <div style={{ height: '36px', borderBottom: '2px solid #cbd5e1', margin: '0 24px 8px 24px' }}></div>
                    <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '13.5px' }}>
                      {colaboradorAtual?.nome?.toUpperCase() || 'COLABORADOR'}
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '11.5px', marginTop: '2px' }}>
                      CPF: {colaboradorAtual?.cpf || 'Não informado'} • Matrícula: #{colaboradorAtual?.matricula || '---'}
                    </div>
                    <div style={{ color: '#64748b', fontSize: '10.5px', marginTop: '6px', fontStyle: 'italic' }}>
                      Declaro que os apontamentos acima correspondem fielmente à verdade dos horários cumpridos.
                    </div>
                  </div>

                  {/* Bloco 2: Visto e Homologação RH */}
                  <div
                    style={{
                      background: '#131d31',
                      border: '1px dashed #f59e0b',
                      borderRadius: '10px',
                      padding: '16px 20px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 800, textTransform: 'uppercase', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      <span>🏢</span> Homologação / Recursos Humanos
                    </div>
                    <div style={{ height: '36px', borderBottom: '2px solid #cbd5e1', margin: '0 24px 8px 24px' }}></div>
                    <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '13.5px' }}>
                      BIG MASTER SUPERMERCADOS
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '11.5px', marginTop: '2px' }}>
                      Departamento de Gestão de Pessoas & Recursos Humanos
                    </div>
                    <div style={{ color: '#64748b', fontSize: '10.5px', marginTop: '6px', fontStyle: 'italic' }}>
                      Visto e conferência das horas normais e adicionais de horas extras (60% e 110%).
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RODAPÉ DO MODAL COM RESUMO E BOTÕES DE AÇÃO */}
            <div
              style={{
                background: '#0f172a',
                padding: '14px 24px',
                borderTop: '1px solid #1e293b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                  Colaborador: <strong style={{ color: '#f8fafc' }}>{colaboradorAtual?.nome}</strong>
                </span>
                <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                  Matrícula: <strong style={{ color: '#f8fafc' }}>#{colaboradorAtual?.matricula || '---'}</strong>
                </span>
                <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                  Total Geral H.E.:{' '}
                  <strong style={{ color: '#34d399', fontSize: '14px' }}>{calculosFolha.totalHEGeralFmt}</strong>
                </span>
              </div>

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
                  onClick={handleSalvar}
                  disabled={salvando}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #0284c7',
                    color: '#38bdf8',
                    padding: '9px 18px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  title="Salvar alterações sem zerar a planilha"
                >
                  <span>💾</span> {salvando ? 'Salvando...' : 'Salvar Rascunho'}
                </button>

                {/* BOTÃO GERAR FOLHA PONTO: GERA PDF E ZERA A PLANILHA */}
                <button
                  type="button"
                  onClick={handleGerarPDF}
                  disabled={gerandoPDF}
                  style={{
                    background: 'linear-gradient(135deg, #b45309 0%, #d97706 50%, #f59e0b 100%)',
                    border: '1px solid #fbbf24',
                    color: '#ffffff',
                    padding: '9px 24px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 16px rgba(245, 158, 11, 0.45)',
                    transition: 'all 0.2s',
                  }}
                  title="Gera o Cartão de Ponto oficial em PDF com datas, dias, horas extras e assinaturas, e zera a planilha para novo ciclo"
                >
                  <span>📄</span> {gerandoPDF ? 'Gerando Cartão Ponto...' : 'Gerar Folha Ponto (PDF)'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
      {/* Modal do próprio sistema para confirmação de limpeza da folha de ponto */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmarLimparAberto}
        onClose={() => setModalConfirmarLimparAberto(false)}
        onConfirmar={handleConfirmarLimparHorarios}
        titulo="Limpar Horários da Folha"
        mensagem="Deseja limpar todos os horários preenchidos nesta folha de ponto?"
        textoConfirmar="Sim, Limpar Horários"
        textoCancelar="Cancelar"
        tipo="alerta"
      />

      {gerandoPDF && (
        <AmpulhetaProgressoRelatorio
          isOverlay={true}
          duracaoMs={1500}
          titulo="Gerando Folha de Ponto Oficial..."
          subtitulo={`Compilando apontamentos, horas extras e assinaturas de ${colaboradorAtual?.nome || 'colaborador'}...`}
        />
      )}
    </ModalPortal>
  );
}
