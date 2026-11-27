// src/pages/SalaoBeleza/ModalCalendarioAgenda.jsx
import React, { useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  obterConfiguracaoSalao,
  listarProfissionais,
} from '../../services/salaoBelezaService';

export default function ModalCalendarioAgenda({
  isOpen,
  onClose,
  agendamentos = [],
  onNovoAgendamentoData,
  onEditarAgendamento,
  onAbrirPix,
  onAbrirComprovante,
  onDispararWhatsapp,
  onExcluirAgendamento,
}) {
  const configSalao = obterConfiguracaoSalao();
  const profissionais = listarProfissionais().filter((p) => p.ativo);

  const hoje = new Date();
  const hojeStr = hoje.toISOString().slice(0, 10);

  // Estados de navegação do calendário (ano e mês base 0..11)
  const [anoAtual, setAnoAtual] = useState(hoje.getFullYear());
  const [mesAtual, setMesAtual] = useState(hoje.getMonth()); // 0 a 11
  const [diaSelecionado, setDiaSelecionado] = useState(hojeStr);
  const [filtroProfissional, setFiltroProfissional] = useState('todos');

  // Nomes dos meses em português
  const NOMES_MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  // Navegação
  const handleMesAnterior = () => {
    if (mesAtual === 0) {
      setMesAtual(11);
      setAnoAtual((prev) => prev - 1);
    } else {
      setMesAtual((prev) => prev - 1);
    }
  };

  const handleMesSeguinte = () => {
    if (mesAtual === 11) {
      setMesAtual(0);
      setAnoAtual((prev) => prev + 1);
    } else {
      setMesAtual((prev) => prev + 1);
    }
  };

  const handleIrParaHoje = () => {
    const agora = new Date();
    setAnoAtual(agora.getFullYear());
    setMesAtual(agora.getMonth());
    setDiaSelecionado(agora.toISOString().slice(0, 10));
  };

  // Agrupamento dos agendamentos por data (YYYY-MM-DD)
  const agendamentosPorData = useMemo(() => {
    const mapa = {};
    (agendamentos || []).forEach((item) => {
      if (!item.data) return;
      if (filtroProfissional !== 'todos' && item.profissionalId !== filtroProfissional) {
        return;
      }
      if (!mapa[item.data]) {
        mapa[item.data] = [];
      }
      mapa[item.data].push(item);
    });

    // Ordena por horário em cada data
    Object.keys(mapa).forEach((dt) => {
      mapa[dt].sort((a, b) => (a.horario || '').localeCompare(b.horario || ''));
    });

    return mapa;
  }, [agendamentos, filtroProfissional]);

  // Estrutura de dias do mês atual para preencher o grid
  const matrizDiasMes = useMemo(() => {
    const primeiroDiaSemana = new Date(anoAtual, mesAtual, 1).getDay(); // 0 a 6
    const totalDiasNoMes = new Date(anoAtual, mesAtual + 1, 0).getDate(); // 28 a 31
    const totalDiasMesAnterior = new Date(anoAtual, mesAtual, 0).getDate();

    const dias = [];

    // Preenchimento com dias do mês anterior
    for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
      const diaNum = totalDiasMesAnterior - i;
      const mesAnt = mesAtual === 0 ? 11 : mesAtual - 1;
      const anoAnt = mesAtual === 0 ? anoAtual - 1 : anoAtual;
      const dataStr = `${anoAnt}-${String(mesAnt + 1).padStart(2, '0')}-${String(diaNum).padStart(2, '0')}`;
      dias.push({
        numero: diaNum,
        dataStr,
        doMesAtual: false,
      });
    }

    // Dias do mês atual
    for (let d = 1; d <= totalDiasNoMes; d++) {
      const dataStr = `${anoAtual}-${String(mesAtual + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      dias.push({
        numero: d,
        dataStr,
        doMesAtual: true,
      });
    }

    // Preenchimento dos dias restantes para fechar as semanas (múltiplo de 7)
    const restante = 7 - (dias.length % 7);
    if (restante < 7) {
      for (let r = 1; r <= restante; r++) {
        const mesProx = mesAtual === 11 ? 0 : mesAtual + 1;
        const anoProx = mesAtual === 11 ? anoAtual + 1 : anoAtual;
        const dataStr = `${anoProx}-${String(mesProx + 1).padStart(2, '0')}-${String(r).padStart(2, '0')}`;
        dias.push({
          numero: r,
          dataStr,
          doMesAtual: false,
        });
      }
    }

    return dias;
  }, [anoAtual, mesAtual]);

  if (!isOpen) return null;

  // Agendamentos e anotações do dia selecionado
  const agendamentosDiaSelecionado = agendamentosPorData[diaSelecionado] || [];
  const [selAno, selMes, selDia] = diaSelecionado.split('-');
  const dataSelecionadaObj = new Date(Number(selAno), Number(selMes) - 1, Number(selDia));
  const dataExtenso = isNaN(dataSelecionadaObj.getTime())
    ? diaSelecionado
    : dataSelecionadaObj.toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  const faturamentoPrevistoDia = agendamentosDiaSelecionado
    .filter((a) => a.status !== 'cancelado')
    .reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1240px',
          width: '96%',
          background: '#0a0f1d',
          border: '1.5px solid rgba(139, 92, 246, 0.4)',
          borderRadius: '18px',
          padding: '24px 28px',
          boxShadow: '0 30px 80px rgba(0, 0, 0, 0.9), 0 0 40px rgba(139, 92, 246, 0.15)',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* ========================================================= */}
        {/* HEADER DO CALENDÁRIO / AGENDA                            */}
        {/* ========================================================= */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '16px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                boxShadow: '0 4px 16px rgba(139, 92, 246, 0.4)',
              }}
            >
              📅
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#ffffff' }}>
                Agenda & Calendário de Atendimentos
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {configSalao.nomeSalao} • Visualização mensal interativa de agendamentos e anotações
              </p>
            </div>
          </div>

          {/* Navegação entre Meses e Controles */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Seletor de Profissional */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11.5px', color: '#94a3b8', fontWeight: 600 }}>Profissional:</span>
              <select
                value={filtroProfissional}
                onChange={(e) => setFiltroProfissional(e.target.value)}
                style={{
                  background: '#1e293b',
                  color: '#f8fafc',
                  border: '1px solid #334155',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              >
                <option value="todos">Todos ({profissionais.length})</option>
                {profissionais.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.avatar} {p.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Botões Mês Anterior / Seguinte */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '2px',
              }}
            >
              <button
                type="button"
                onClick={handleMesAnterior}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  padding: '6px 12px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 800,
                  borderRadius: '6px',
                }}
                title="Mês Anterior"
              >
                ◀
              </button>
              <span
                style={{
                  padding: '0 12px',
                  fontSize: '13px',
                  fontWeight: 800,
                  color: '#ffffff',
                  minWidth: '150px',
                  textAlign: 'center',
                }}
              >
                {NOMES_MESES[mesAtual]} de {anoAtual}
              </span>
              <button
                type="button"
                onClick={handleMesSeguinte}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  padding: '6px 12px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 800,
                  borderRadius: '6px',
                }}
                title="Mês Seguinte"
              >
                ▶
              </button>
            </div>

            {/* Botão Hoje */}
            <button
              type="button"
              onClick={handleIrParaHoje}
              style={{
                background: '#334155',
                color: '#f8fafc',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 12px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Hoje
            </button>

            {/* Fechar */}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '22px',
                cursor: 'pointer',
                padding: '4px 8px',
                marginLeft: '6px',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* CORPO: GRID DO CALENDÁRIO (ESQ) + DETALHES DO DIA (DIR)    */}
        {/* ========================================================= */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.45fr 1fr',
            gap: '20px',
            flex: 1,
            overflowY: 'auto',
            minHeight: '480px',
          }}
        >
          {/* ======================================================= */}
          {/* COLUNA ESQUERDA: GRID DO MÊS                           */}
          {/* ======================================================= */}
          <div
            style={{
              background: '#0d1322',
              border: '1px solid #1e293b',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Cabeçalho dos dias da semana */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: '6px',
                textAlign: 'center',
                marginBottom: '10px',
              }}
            >
              {DIAS_SEMANA.map((diaSem, idx) => (
                <div
                  key={diaSem}
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 800,
                    color: idx === 0 || idx === 6 ? '#f472b6' : '#94a3b8',
                    textTransform: 'uppercase',
                    padding: '6px 0',
                    background: 'rgba(255, 255, 255, 0.02)',
                    borderRadius: '6px',
                  }}
                >
                  {diaSem}
                </div>
              ))}
            </div>

            {/* Grid com as Células dos Dias */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gridAutoRows: 'minmax(72px, 1fr)',
                gap: '6px',
                flex: 1,
              }}
            >
              {matrizDiasMes.map((item, index) => {
                const agdsDesteDia = agendamentosPorData[item.dataStr] || [];
                const isHoje = item.dataStr === hojeStr;
                const isSelecionado = item.dataStr === diaSelecionado;
                const totalAgds = agdsDesteDia.length;

                return (
                  <div
                    key={`${item.dataStr}-${index}`}
                    onClick={() => setDiaSelecionado(item.dataStr)}
                    style={{
                      background: isSelecionado
                        ? 'rgba(139, 92, 246, 0.16)'
                        : isHoje
                        ? 'rgba(236, 72, 153, 0.08)'
                        : item.doMesAtual
                        ? '#131b2e'
                        : '#0b101c',
                      border: isSelecionado
                        ? '2px solid #8b5cf6'
                        : isHoje
                        ? '1.5px solid #ec4899'
                        : '1px solid #1e293b',
                      borderRadius: '10px',
                      padding: '6px 8px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      opacity: item.doMesAtual ? 1 : 0.35,
                      transition: 'all 0.15s ease',
                      position: 'relative',
                    }}
                  >
                    {/* Linha Superior da Célula: Número do Dia + Indicador */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: isHoje || isSelecionado ? 900 : 700,
                          color: isHoje ? '#f472b6' : isSelecionado ? '#a78bfa' : '#cbd5e1',
                        }}
                      >
                        {item.numero}
                      </span>

                      {isHoje && (
                        <span
                          style={{
                            background: '#ec4899',
                            color: '#ffffff',
                            fontSize: '8.5px',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: '4px',
                            textTransform: 'uppercase',
                          }}
                        >
                          Hoje
                        </span>
                      )}

                      {totalAgds > 0 && !isHoje && (
                        <span
                          style={{
                            background: 'rgba(16, 185, 129, 0.2)',
                            color: '#34d399',
                            fontSize: '9.5px',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: '4px',
                          }}
                        >
                          {totalAgds}
                        </span>
                      )}
                    </div>

                    {/* Mini Tags das Anotações / Horários do Dia */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '4px' }}>
                      {agdsDesteDia.slice(0, 2).map((agd) => (
                        <div
                          key={agd.id}
                          style={{
                            fontSize: '9.5px',
                            background: agd.status === 'cancelado'
                              ? 'rgba(239, 68, 68, 0.15)'
                              : agd.status === 'concluido'
                              ? 'rgba(56, 189, 248, 0.15)'
                              : 'rgba(16, 185, 129, 0.18)',
                            color: agd.status === 'cancelado'
                              ? '#fca5a5'
                              : agd.status === 'concluido'
                              ? '#38bdf8'
                              : '#6ee7b7',
                            padding: '2px 4px',
                            borderRadius: '3px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontWeight: 600,
                            textDecoration: agd.status === 'cancelado' ? 'line-through' : 'none',
                          }}
                          title={`${agd.horario} - ${agd.clienteNome} (${agd.servicoNome})`}
                        >
                          {agd.horario} {agd.clienteNome.split(' ')[0]}
                        </div>
                      ))}

                      {totalAgds > 2 && (
                        <span style={{ fontSize: '9px', color: '#94a3b8', fontStyle: 'italic' }}>
                          +{totalAgds - 2} outros...
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ======================================================= */}
          {/* COLUNA DIREITA: ANOTAÇÕES E DETALHES DO DIA SELECIONADO */}
          {/* ======================================================= */}
          <div
            style={{
              background: '#0d1322',
              border: '1px solid #1e293b',
              borderRadius: '14px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              overflowY: 'auto',
            }}
          >
            {/* Header do Dia Selecionado */}
            <div
              style={{
                borderBottom: '1px solid #1e293b',
                paddingBottom: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', color: '#8b5cf6', fontWeight: 800, textTransform: 'uppercase' }}>
                  Anotações da Data
                </span>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '1.05rem', color: '#ffffff', textTransform: 'capitalize' }}>
                  {dataExtenso}
                </h3>
              </div>

              <button
                type="button"
                className="btn-salao-primary"
                onClick={() => {
                  if (onNovoAgendamentoData) onNovoAgendamentoData(diaSelecionado);
                }}
                style={{ padding: '6px 12px', fontSize: '11.5px', fontWeight: 700 }}
              >
                <span>➕</span> Agendar neste dia
              </button>
            </div>

            {/* Métricas Rápidas do Dia */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px',
                background: '#131b2e',
                borderRadius: '10px',
                padding: '10px 14px',
                border: '1px solid #1e293b',
              }}
            >
              <div>
                <span style={{ fontSize: '10.5px', color: '#94a3b8', display: 'block' }}>Atendimentos Marcados</span>
                <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{agendamentosDiaSelecionado.length}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#94a3b8', display: 'block' }}>Faturamento Previsto</span>
                <strong style={{ fontSize: '16px', color: '#34d399' }}>
                  R$ {faturamentoPrevistoDia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>

            {/* Lista de Agendamentos / Anotações do Dia */}
            {agendamentosDiaSelecionado.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '40px 16px',
                  color: '#64748b',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <div style={{ fontSize: '36px' }}>☕</div>
                <strong style={{ color: '#cbd5e1', fontSize: '13.5px' }}>Nenhum agendamento para este dia</strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#64748b', maxWidth: '280px' }}>
                  A agenda está totalmente livre. Clique no botão acima para agendar um cliente ou anotação.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {agendamentosDiaSelecionado.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '12px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    {/* Linha 1: Horário, Cliente, Status */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          style={{
                            background: 'rgba(139, 92, 246, 0.18)',
                            color: '#a78bfa',
                            fontWeight: 800,
                            fontSize: '13px',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            border: '1px solid rgba(139, 92, 246, 0.3)',
                          }}
                        >
                          {item.horario}
                        </span>
                        <div>
                          <strong style={{ color: '#f8fafc', fontSize: '13.5px', display: 'block' }}>
                            {item.clienteNome}
                          </strong>
                          <span style={{ fontSize: '11px', color: '#38bdf8' }}>{item.clienteTelefone}</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span className={`badge-status-salao badge-status-${item.status}`} style={{ fontSize: '10px', padding: '2px 8px' }}>
                          {item.status}
                        </span>
                        {item.origem === 'whatsapp_ia' && (
                          <span className="badge-origem-ia" style={{ fontSize: '9.5px', padding: '2px 6px' }}>
                            🤖 IA
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Linha 2: Procedimento, Profissional e Valor */}
                    <div
                      style={{
                        background: 'rgba(255, 255, 255, 0.02)',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '6px',
                      }}
                    >
                      <div>
                        <span style={{ color: '#cbd5e1', fontWeight: 600 }}>✂️ {item.servicoNome}</span>
                        <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>
                          👩‍🎨 Profissional: {item.profissionalNome} ({item.duracaoMinutos || 30} min)
                        </span>
                      </div>
                      <strong style={{ color: '#34d399', fontSize: '13.5px' }}>
                        R$ {Number(item.valor || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </div>

                    {/* Anotações / Observações */}
                    {item.observacoes && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#fef08a',
                          background: 'rgba(234, 179, 8, 0.08)',
                          borderLeft: '3px solid #eab308',
                          padding: '4px 8px',
                          borderRadius: '4px',
                        }}
                      >
                        📌 <strong>Anotação:</strong> {item.observacoes}
                      </div>
                    )}

                    {/* Barra de Ações Rápidas do Agendamento */}
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '2px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (onAbrirPix) onAbrirPix(item);
                        }}
                        style={{
                          background: 'rgba(16, 185, 129, 0.15)',
                          color: '#34d399',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Cobrança Pix"
                      >
                        💳 Pix
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onAbrirComprovante) onAbrirComprovante(item, 'PIX');
                        }}
                        style={{
                          background: 'rgba(236, 72, 153, 0.12)',
                          color: '#f472b6',
                          border: '1px solid rgba(236, 72, 153, 0.3)',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Comprovante de Pagamento"
                      >
                        🧾 Recibo
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onDispararWhatsapp) onDispararWhatsapp(item);
                        }}
                        style={{
                          background: '#064e3b',
                          color: '#34d399',
                          border: '1px solid #059669',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Enviar no WhatsApp"
                      >
                        📲 Zap
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onEditarAgendamento) onEditarAgendamento(item);
                        }}
                        style={{
                          background: '#1e293b',
                          color: '#38bdf8',
                          border: '1px solid #334155',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Editar Agendamento"
                      >
                        ✏️ Editar
                      </button>

                      {onExcluirAgendamento && (
                        <button
                          type="button"
                          onClick={() => onExcluirAgendamento(item)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                          title="Excluir agendamento (sem notificar cliente)"
                        >
                          🗑️ Excluir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* RODAPÉ DO MODAL                                           */}
        {/* ========================================================= */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #1e293b',
            paddingTop: '14px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
            Autenticação e Gestão de Agenda: <strong>JSA Soluções Tecnológicas © 2026</strong>
          </span>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              color: '#cbd5e1',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '8px 18px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Fechar Calendário
          </button>
        </div>
      </div>
    </div>
  );
}
