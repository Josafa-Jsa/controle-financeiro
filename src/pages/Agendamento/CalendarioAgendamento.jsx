// src/pages/Agendamento/CalendarioAgendamento.jsx
import React, { useState, useMemo } from 'react';
import {
  obterEventosDoAno,
  MESES_PTBR,
  DIAS_SEMANA_CURTO,
  DIAS_SEMANA_COMPLETO,
  formatarDataIso,
} from '../../utils/calendarioFeriados';
import { calcularStatusPrazo } from '../../services/agendamentoService';

export default function CalendarioAgendamento({
  agendamentos = [],
  agora = new Date(),
  onNovoAgendamento = () => {},
  onEditarAgendamento = () => {},
  onAbrirDetalhes = () => {},
  onConcluirAgendamento = () => {},
  onAbrirWhatsApp = () => {},
  onProcessoSeletivo = () => {},
  onExcluir = () => {},
}) {
  // Mês e Ano ativos no calendário
  const [dataNavegacao, setDataNavegacao] = useState(() => new Date());
  const anoAtivo = dataNavegacao.getFullYear();
  const mesAtivo = dataNavegacao.getMonth(); // 0 a 11

  // Dia selecionado pelo usuário (padrão: hoje)
  const hojeIso = formatarDataIso(agora);
  const [dataSelecionada, setDataSelecionada] = useState(hojeIso);

  // Filtro interno rápido de filial/status se desejar
  const [filtroTexto, setFiltroTexto] = useState('');

  // Eventos/Feriados calculados para o ano ativo
  const eventosDoAno = useMemo(() => {
    return obterEventosDoAno(anoAtivo);
  }, [anoAtivo]);

  // Agrupamento de agendamentos por data 'YYYY-MM-DD'
  const agendamentosPorData = useMemo(() => {
    const mapa = new Map();
    agendamentos.forEach((item) => {
      const dataIso = item.dataAgendamento || (item.createdAt ? item.createdAt.slice(0, 10) : null);
      if (!dataIso) return;
      if (!mapa.has(dataIso)) {
        mapa.set(dataIso, []);
      }
      mapa.get(dataIso).push(item);
    });

    // Ordena os itens de cada dia por horário
    for (const [data, lista] of mapa.entries()) {
      lista.sort((a, b) => (a.horario || '00:00').localeCompare(b.horario || '00:00'));
    }

    return mapa;
  }, [agendamentos]);

  // Navegação de meses
  const handleMesAnterior = () => {
    setDataNavegacao(new Date(anoAtivo, mesAtivo - 1, 1));
  };

  const handleProximoMes = () => {
    setDataNavegacao(new Date(anoAtivo, mesAtivo + 1, 1));
  };

  const handleIrParaHoje = () => {
    const agoraObj = new Date();
    setDataNavegacao(agoraObj);
    setDataSelecionada(formatarDataIso(agoraObj));
  };

  // Montagem da grade mensal (4 a 6 semanas de 7 dias)
  const celulasDoMes = useMemo(() => {
    const primeiroDiaMes = new Date(anoAtivo, mesAtivo, 1);
    const ultimoDiaMes = new Date(anoAtivo, mesAtivo + 1, 0);

    const diaSemanaPrimeiro = primeiroDiaMes.getDay(); // 0 = Domingo
    const totalDiasMes = ultimoDiaMes.getDate();

    // Dias do mês anterior para preencher a primeira semana
    const diasMesAnterior = [];
    if (diaSemanaPrimeiro > 0) {
      const ultimoDiaMesAnterior = new Date(anoAtivo, mesAtivo, 0).getDate();
      for (let i = diaSemanaPrimeiro - 1; i >= 0; i--) {
        const dia = ultimoDiaMesAnterior - i;
        const d = new Date(anoAtivo, mesAtivo - 1, dia);
        diasMesAnterior.push({
          dataIso: formatarDataIso(d),
          diaNumero: dia,
          mesAtual: false,
          diaSemana: d.getDay(),
        });
      }
    }

    // Dias do mês atual
    const diasCorrentes = [];
    for (let dia = 1; dia <= totalDiasMes; dia++) {
      const d = new Date(anoAtivo, mesAtivo, dia);
      diasCorrentes.push({
        dataIso: formatarDataIso(d),
        diaNumero: dia,
        mesAtual: true,
        diaSemana: d.getDay(),
      });
    }

    // Dias do próximo mês para completar a última semana (até múltiplo de 7)
    const celulasTotais = diasMesAnterior.length + diasCorrentes.length;
    const diasProximoMes = [];
    const resto = celulasTotais % 7;
    if (resto > 0) {
      const faltam = 7 - resto;
      for (let dia = 1; dia <= faltam; dia++) {
        const d = new Date(anoAtivo, mesAtivo + 1, dia);
        diasProximoMes.push({
          dataIso: formatarDataIso(d),
          diaNumero: dia,
          mesAtual: false,
          diaSemana: d.getDay(),
        });
      }
    }

    return [...diasMesAnterior, ...diasCorrentes, ...diasProximoMes];
  }, [anoAtivo, mesAtivo]);

  // Lista de agendamentos para o dia selecionado
  const agendamentosDiaSelecionado = useMemo(() => {
    const lista = agendamentosPorData.get(dataSelecionada) || [];
    if (!filtroTexto.trim()) return lista;
    const t = filtroTexto.toLowerCase().trim();
    return lista.filter(
      (a) =>
        (a.clienteNome && a.clienteNome.toLowerCase().includes(t)) ||
        (a.servicoTipo && a.servicoTipo.toLowerCase().includes(t)) ||
        (a.protocolo && a.protocolo.toLowerCase().includes(t)) ||
        (a.tecnicoResponsavel && a.tecnicoResponsavel.toLowerCase().includes(t))
    );
  }, [agendamentosPorData, dataSelecionada, filtroTexto]);

  // Eventos/Feriados do dia selecionado
  const eventosDiaSelecionado = useMemo(() => {
    return eventosDoAno.get(dataSelecionada) || [];
  }, [eventosDoAno, dataSelecionada]);

  // Data selecionada formatada por extenso
  const textoDataSelecionada = useMemo(() => {
    if (!dataSelecionada) return '';
    const [y, m, d] = dataSelecionada.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const nomeSemana = DIAS_SEMANA_COMPLETO[dateObj.getDay()];
    const nomeMes = MESES_PTBR[m - 1];
    return `${nomeSemana}, ${String(d).padStart(2, '0')} de ${nomeMes} de ${y}`;
  }, [dataSelecionada]);

  // Total de agendamentos no mês corrente
  const totalAgendamentosMes = useMemo(() => {
    let count = 0;
    const prefixoMes = `${anoAtivo}-${String(mesAtivo + 1).padStart(2, '0')}`;
    agendamentos.forEach((a) => {
      if ((a.dataAgendamento || '').startsWith(prefixoMes)) count++;
    });
    return count;
  }, [agendamentos, anoAtivo, mesAtivo]);

  return (
    <div className="cal-agenda-wrapper">
      {/* 1. BARRA SUPERIOR DE NAVEGAÇÃO DO CALENDÁRIO */}
      <div className="cal-header-bar">
        <div className="cal-header-title-block">
          <div className="cal-month-nav">
            <button
              type="button"
              className="cal-btn-nav"
              onClick={handleMesAnterior}
              title="Mês Anterior"
            >
              ◀
            </button>
            <div className="cal-current-title">
              <h2>
                📅 {MESES_PTBR[mesAtivo]} <span className="cal-year-badge">{anoAtivo}</span>
              </h2>
            </div>
            <button
              type="button"
              className="cal-btn-nav"
              onClick={handleProximoMes}
              title="Próximo Mês"
            >
              ▶
            </button>
          </div>

          <div className="cal-quick-actions">
            <button
              type="button"
              className={`cal-btn-hoje ${dataSelecionada === hojeIso ? 'active' : ''}`}
              onClick={handleIrParaHoje}
            >
              ⭐ Ir para Hoje
            </button>
            <span className="cal-counter-badge">
              {totalAgendamentosMes} agendamento{totalAgendamentosMes === 1 ? '' : 's'} em {MESES_PTBR[mesAtivo]}
            </span>
          </div>
        </div>

        {/* 2. LEGENDA COLORIDA OFICIAL CONFORME SOLICITADO */}
        <div className="cal-legend-bar">
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-feriado-nacional"></span>
            <span>Feriado Nacional (Vermelho Claro)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-ponto-facultativo"></span>
            <span>Ponto Facultativo (Laranja Claro)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-comemorativa"></span>
            <span>Data Comemorativa (Azul)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-domingo"></span>
            <span>Domingo (Cinza Claro)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-hoje"></span>
            <span>No Dia / Hoje (Amarelo)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-atraso"></span>
            <span>Em Atraso (Vermelho)</span>
          </div>
          <div className="cal-legend-item">
            <span className="cal-dot cal-dot-finalizado"></span>
            <span>Finalizado (Verde)</span>
          </div>
        </div>
      </div>

      {/* 3. LAYOUT DIVIDIDO: GRADE MENSAL + PAINEL DO DIA SELECIONADO */}
      <div className="cal-main-grid-layout">
        {/* LADO ESQUERDO: GRADE COMPLETA DO MÊS */}
        <div className="cal-calendar-card">
          {/* Cabeçalho dos Dias da Semana */}
          <div className="cal-weekdays-row">
            {DIAS_SEMANA_CURTO.map((dia, idx) => (
              <div
                key={dia}
                className={`cal-weekday-cell ${idx === 0 ? 'cal-weekday-domingo' : ''}`}
              >
                {dia}
              </div>
            ))}
          </div>

          {/* Células dos Dias */}
          <div className="cal-days-grid">
            {celulasDoMes.map((cell) => {
              const { dataIso, diaNumero, mesAtual, diaSemana } = cell;
              const isDomingo = diaSemana === 0;
              const isHoje = dataIso === hojeIso;
              const isSelecionado = dataIso === dataSelecionada;

              // Eventos da data (Feriados, Pontos Facultativos, Comemorativas)
              const eventos = eventosDoAno.get(dataIso) || [];
              const temFeriadoNacional = eventos.some((e) => e.tipo === 'feriado_nacional');
              const temPontoFacultativo = eventos.some((e) => e.tipo === 'ponto_facultativo');
              const temComemorativa = eventos.some((e) => e.tipo === 'data_comemorativa');

              // Agendamentos da data
              const agds = agendamentosPorData.get(dataIso) || [];
              const temAgendamentos = agds.length > 0;

              // Análise do status dos agendamentos
              let temAtrasado = false;
              let todosFinalizados = temAgendamentos;

              agds.forEach((a) => {
                const sp = calcularStatusPrazo(a, agora);
                if (sp.isVencido) temAtrasado = true;
                if (a.status !== 'Concluído') todosFinalizados = false;
              });

              // Determina as classes de estilização solicitadas
              const classes = ['cal-day-cell'];
              if (!mesAtual) classes.push('cal-day-other-month');
              if (isSelecionado) classes.push('cal-day-selected');
              if (isHoje) classes.push('cal-day-hoje'); // Tarja/Borda Amarela
              if (isDomingo) classes.push('cal-day-domingo'); // Cinza Claro

              // Cores de eventos
              if (temFeriadoNacional) classes.push('cal-day-feriado-nacional'); // Vermelho Claro
              else if (temPontoFacultativo) classes.push('cal-day-ponto-facultativo'); // Laranja Claro
              else if (temComemorativa) classes.push('cal-day-comemorativa'); // Azul

              // Tarjas e destaques de agendamento
              if (temAtrasado) classes.push('cal-day-atraso'); // Vermelho em atraso
              else if (todosFinalizados) classes.push('cal-day-finalizado'); // Verde quando finalizado

              return (
                <div
                  key={dataIso}
                  className={classes.join(' ')}
                  onClick={() => {
                    setDataSelecionada(dataIso);
                    onNovoAgendamento(dataIso, '09:00');
                  }}
                  title={`Clique para criar novo agendamento para ${dataIso}`}
                >
                  {/* Topo do Dia: Número + Badges de Status */}
                  <div className="cal-day-top">
                    <span className={`cal-day-number ${isHoje ? 'cal-day-number-hoje' : ''}`}>
                      {diaNumero}
                    </span>

                    <div className="cal-day-top-badges">
                      {isHoje && <span className="cal-badge-hoje">Hoje</span>}
                      {temAtrasado && (
                        <span className="cal-badge-atrasado" title="Agendamento em atraso!">
                          🚨 Atraso
                        </span>
                      )}
                      {!temAtrasado && todosFinalizados && (
                        <span className="cal-badge-concluido" title="Todas as tarefas finalizadas!">
                          ✓ Finalizado
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Feriados e Datas Comemorativas */}
                  {eventos.length > 0 && (
                    <div className="cal-events-container">
                      {eventos.map((evt, eIdx) => {
                        let badgeClass = 'cal-evt-comemorativa';
                        if (evt.tipo === 'feriado_nacional') badgeClass = 'cal-evt-nacional';
                        if (evt.tipo === 'ponto_facultativo') badgeClass = 'cal-evt-facultativo';

                        return (
                          <div
                            key={eIdx}
                            className={`cal-event-pill ${badgeClass}`}
                            title={`${evt.nome} (${evt.tipo.replace('_', ' ')})`}
                          >
                            <span className="cal-event-text">{evt.nome}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Lista Compacta de Agendamentos (com horário e cliente) */}
                  {temAgendamentos && (
                    <div className="cal-agendamentos-list">
                      {agds.slice(0, 3).map((item) => {
                        const sp = calcularStatusPrazo(item, agora);
                        let chipClass = 'cal-chip-agendado';
                        if (item.status === 'Concluído') chipClass = 'cal-chip-concluido';
                        else if (sp.isVencido) chipClass = 'cal-chip-atrasado';
                        else if (item.dataAgendamento === hojeIso) chipClass = 'cal-chip-hoje';

                        return (
                          <div
                            key={item.id}
                            className={`cal-item-chip ${chipClass}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDataSelecionada(dataIso);
                              onAbrirDetalhes(item);
                            }}
                            title={`${item.horario || '09:00'} • ${item.clienteNome} (${item.servicoTipo})`}
                          >
                            <span className="cal-chip-time">{item.horario || '09:00'}</span>
                            <span className="cal-chip-client">{item.clienteNome}</span>
                          </div>
                        );
                      })}

                      {agds.length > 3 && (
                        <div className="cal-chip-more">
                          +{agds.length - 3} mais...
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ação rápida de adicionar agendamento no dia ao passar o mouse */}
                  <button
                    type="button"
                    className="cal-btn-add-quick"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDataSelecionada(dataIso);
                      onNovoAgendamento(dataIso, '09:00');
                    }}
                    title={`Agendar atendimento para ${dataIso}`}
                  >
                    +
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* LADO DIREITO: PAINEL DE DETALHES DO DIA SELECIONADO */}
        <div className="cal-selected-day-panel">
          <div className="cal-panel-header">
            <div className="cal-panel-title-group">
              <span className="cal-panel-subtitle">DETALHES DO DIA SELECIONADO</span>
              <h3 className="cal-panel-title">{textoDataSelecionada}</h3>
            </div>

            <button
              type="button"
              className="cal-btn-novo-agendamento"
              onClick={() => onNovoAgendamento(dataSelecionada, '09:00')}
            >
              ➕ Agendar Neste Dia
            </button>
          </div>

          {/* Se houver feriados ou datas comemorativas neste dia, exibe banner de destaque */}
          {eventosDiaSelecionado.length > 0 && (
            <div className="cal-panel-events-box">
              {eventosDiaSelecionado.map((evt, idx) => {
                let boxClass = 'cal-box-comemorativa';
                let icon = '🎉';
                let rotulo = 'Data Comemorativa';
                if (evt.tipo === 'feriado_nacional') {
                  boxClass = 'cal-box-nacional';
                  icon = '🏛️';
                  rotulo = 'Feriado Nacional';
                } else if (evt.tipo === 'ponto_facultativo') {
                  boxClass = 'cal-box-facultativo';
                  icon = '⏳';
                  rotulo = 'Ponto Facultativo';
                }

                return (
                  <div key={idx} className={`cal-panel-evt-card ${boxClass}`}>
                    <span className="cal-evt-icon">{icon}</span>
                    <div className="cal-evt-info">
                      <div className="cal-evt-tipo-badge">{rotulo}</div>
                      <strong>{evt.nome}</strong>
                      {evt.descricao && <p>{evt.descricao}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Barra de Resumo do Dia */}
          <div className="cal-day-summary-bar">
            <span>
              Total: <strong>{agendamentosDiaSelecionado.length}</strong>
            </span>
            <span>•</span>
            <span style={{ color: '#38bdf8' }}>
              Filial: <strong>BIG MASTER</strong>
            </span>
          </div>

          {/* Lista de Atendimentos do Dia Selecionado */}
          <div className="cal-day-appointments-list">
            {agendamentosDiaSelecionado.length === 0 ? (
              <div className="cal-day-empty-state">
                <div className="cal-empty-icon">📅</div>
                <h4>Nenhum agendamento para este dia</h4>
                <p>Clique no botão abaixo para agendar um compromisso ou entrevista nesta data.</p>
                <button
                  type="button"
                  className="cal-btn-agendar-empty"
                  onClick={() => onNovoAgendamento(dataSelecionada, '09:00')}
                >
                  ➕ Criar Primeiro Agendamento
                </button>
              </div>
            ) : (
              agendamentosDiaSelecionado.map((item) => {
                const statusPrazo = calcularStatusPrazo(item, agora);
                const isConcluido = item.status === 'Concluído';

                return (
                  <div
                    key={item.id}
                    className={`cal-appointment-card ${
                      statusPrazo.isVencido ? 'border-atraso' : isConcluido ? 'border-finalizado' : 'border-normal'
                    }`}
                  >
                    <div className="cal-card-top-row">
                      <div className="cal-time-pill">
                        ⏰ {item.horario || '09:00'} {item.turno ? `(${item.turno})` : ''}
                      </div>

                      <div className="cal-card-badges">
                        {statusPrazo.isVencido && (
                          <span className="badge-prazo-vermelho">🚨 {statusPrazo.badge || 'Atrasado'}</span>
                        )}
                        {statusPrazo.isAlerta && (
                          <span className="badge-prazo-amarelo">⚠️ {statusPrazo.badge || 'Alerta'}</span>
                        )}
                        <span className={`badge-status-generic status-${(item.status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                          ● {item.status}
                        </span>
                      </div>
                    </div>

                    <div className="cal-card-client-name">
                      {item.clienteNome}
                    </div>

                    <div className="cal-card-details-grid">
                      <div className="cal-card-detail-item">
                        <span>🔧 <strong>Serviço:</strong></span>
                        <span>{item.servicoTipo}</span>
                      </div>
                      <div className="cal-card-detail-item">
                        <span>📍 <strong>Unidade:</strong></span>
                        <span>{item.filial} {item.endereco ? `• ${item.endereco}` : ''}</span>
                      </div>
                      <div className="cal-card-detail-item">
                        <span>👨‍🔧 <strong>Responsável:</strong></span>
                        <span style={{ color: '#34d399' }}>{item.tecnicoResponsavel || 'Técnico JSA'}</span>
                      </div>
                      {item.clienteTelefone && (
                        <div className="cal-card-detail-item">
                          <span>📞 <strong>Telefone:</strong></span>
                          <span>{item.clienteTelefone}</span>
                        </div>
                      )}
                    </div>

                    {/* Ações do Agendamento */}
                    <div className="cal-card-actions-row">
                      {/* 1. Botão EDITAR */}
                      <button
                        type="button"
                        className="btn-cal-action"
                        onClick={() => onEditarAgendamento(item)}
                        title="Editar Agendamento"
                      >
                        ✏️ Editar
                      </button>

                      {/* 2. Botão CONCLUIR */}
                      {item.status !== 'Concluído' ? (
                        <button
                          type="button"
                          className="btn-cal-action btn-cal-action-concluir"
                          onClick={() => onConcluirAgendamento(item)}
                          title="Concluir Atendimento"
                        >
                          ✅ Concluir
                        </button>
                      ) : (
                        <span className="agd-completed-tag" title="Atendimento Concluído">
                          ✔️ Concluído
                        </span>
                      )}

                      {/* 3. Botão EXCLUIR */}
                      <button
                        type="button"
                        className="btn-cal-action btn-cal-action-danger"
                        onClick={() => onExcluir(item)}
                        title="Excluir Agendamento"
                      >
                        🗑️ Excluir
                      </button>

                      {/* Ações Secundárias */}
                      <button
                        type="button"
                        className="btn-cal-action"
                        onClick={() => onAbrirDetalhes(item)}
                        title="Ver Detalhes / Ficha Completa"
                      >
                        👁️ Detalhes
                      </button>

                      <button
                        type="button"
                        className="btn-cal-action btn-cal-action-wpp"
                        onClick={() => onAbrirWhatsApp(item)}
                        title="Enviar Mensagem no WhatsApp"
                      >
                        📲 WhatsApp
                      </button>

                      <button
                        type="button"
                        className="btn-cal-action"
                        onClick={() => onProcessoSeletivo(item)}
                        title="Processo Seletivo / Admissão"
                        style={{ color: item.candidatoApto ? '#34d399' : '#38bdf8' }}
                      >
                        🎓 RH / Admissão
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

