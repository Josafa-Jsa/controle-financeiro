import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
// src/components/Modais/ModalControlePresenca.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  obterControlePresenca,
  salvarControlePresenca,
  sincronizarPresencaComFolhaPonto,
} from '../../services/recursosHumanosService';
import ModalConfirmacaoSistema from '../../components/Visual Geral do Sistema/ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

const DIAS_SEMANA_ABREV = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/**
 * Gera lista de datas para um ciclo (padrão: 26 do mês anterior até 25 do mês selecionado, ou mês fechado 01 a 31)
 */
function gerarListaDatas(ano, mes, tipoCiclo = '26_a_25') {
  const lista = [];

  if (tipoCiclo === '26_a_25') {
    // 26 do mês anterior
    const dataInicio = new Date(ano, mes - 2, 26);
    // 25 do mês corrente
    const dataFim = new Date(ano, mes - 1, 25);

    const cursor = new Date(dataInicio);
    while (cursor <= dataFim) {
      const a = cursor.getFullYear();
      const m = cursor.getMonth() + 1;
      const d = cursor.getDate();
      const diaSemanaIndex = cursor.getDay();

      const iso = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const formatada = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;

      lista.push({
        iso,
        formatada,
        dia: d,
        mes: m,
        ano: a,
        diaSemanaIndex,
        diaSemana: DIAS_SEMANA_ABREV[diaSemanaIndex],
        isDomingo: diaSemanaIndex === 0,
        isSabado: diaSemanaIndex === 6,
      });

      cursor.setDate(cursor.getDate() + 1);
    }
  } else {
    // 01 ao último dia do mês
    const totalDias = new Date(ano, mes, 0).getDate();
    for (let d = 1; d <= totalDias; d++) {
      const cursor = new Date(ano, mes - 1, d);
      const diaSemanaIndex = cursor.getDay();
      const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const formatada = `${String(d).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;

      lista.push({
        iso,
        formatada,
        dia: d,
        mes,
        ano,
        diaSemanaIndex,
        diaSemana: DIAS_SEMANA_ABREV[diaSemanaIndex],
        isDomingo: diaSemanaIndex === 0,
        isSabado: diaSemanaIndex === 6,
      });
    }
  }

  return lista;
}

export default function ModalControlePresenca({
  isOpen,
  onClose,
  colaboradores = [],
  onAbrirFolhaPontoComColaborador = () => {},
  onAbrirFolhaPonto = () => {},
  onAbrirControleDiaria = () => {},
}) {
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [tipoCiclo, setTipoCiclo] = useState('26_a_25'); // '26_a_25' (Fazenda Triunfo / Agrícola) ou '01_a_31'
  const [tituloEmpresa, setTituloEmpresa] = useState('FAZENDA TRIUNFO VIII');
  const [encarregado, setEncarregado] = useState('');
  const [presencas, setPresencas] = useState({}); // { [dataIso]: { [colaboradorId]: { m: bool, t: bool } } }
  const [filtroSetor, setFiltroSetor] = useState('todos');
  const [salvando, setSalvando] = useState(false);
  const [modalConfirmacaoLimpar, setModalConfirmacaoLimpar] = useState(false);
  const printRef = useRef(null);

  // Período ID para persistência no storage
  const periodoId = useMemo(() => {
    return `${ano}-${String(mes).padStart(2, '0')}_${tipoCiclo}`;
  }, [ano, mes, tipoCiclo]);

  // Lista de datas gerada para o ciclo atual
  const listaDatas = useMemo(() => {
    return gerarListaDatas(ano, mes, tipoCiclo);
  }, [ano, mes, tipoCiclo]);

  // Colaboradores filtrados por setor
  const colaboradoresExibidos = useMemo(() => {
    if (filtroSetor === 'todos') return colaboradores;
    return colaboradores.filter((c) => c.setor === filtroSetor);
  }, [colaboradores, filtroSetor]);

  // Setores únicos para filtro
  const setoresUnicos = useMemo(() => {
    const sets = new Set(colaboradores.map((c) => c.setor).filter(Boolean));
    return Array.from(sets);
  }, [colaboradores]);

  // Carregar dados salvos ao abrir ou mudar de período
  useEffect(() => {
    if (!isOpen) return;
    const salvo = obterControlePresenca(periodoId);
    if (salvo) {
      if (salvo.tituloEmpresa) setTituloEmpresa(salvo.tituloEmpresa);
      if (salvo.encarregado) setEncarregado(salvo.encarregado);
      if (salvo.presencas) setPresencas(salvo.presencas);
    } else {
      setPresencas({});
    }
  }, [isOpen, periodoId]);

  // Alterna presença M (Manhã) ou T (Tarde)
  const togglePresenca = (dataIso, colabId, turno) => {
    setPresencas((prev) => {
      const dataObj = prev[dataIso] || {};
      const colabObj = dataObj[colabId] || { m: false, t: false };

      return {
        ...prev,
        [dataIso]: {
          ...dataObj,
          [colabId]: {
            ...colabObj,
            [turno]: !colabObj[turno],
          },
        },
      };
    });
  };

  // Alterna o dia todo (M e T ao mesmo tempo)
  const toggleDiaCompleto = (dataIso, colabId) => {
    setPresencas((prev) => {
      const dataObj = prev[dataIso] || {};
      const colabObj = dataObj[colabId] || { m: false, t: false };
      const novoValor = !(colabObj.m && colabObj.t);

      return {
        ...prev,
        [dataIso]: {
          ...dataObj,
          [colabId]: {
            m: novoValor,
            t: novoValor,
          },
        },
      };
    });
  };

  // Ação Rápida: Marcar todos os dias úteis (Seg a Sex ou Seg a Sáb) para todos os colaboradores
  const handlePreencherDiasUteis = (incluirSabado = false) => {
    const novasPresencas = { ...presencas };

    listaDatas.forEach((d) => {
      // Pula domingos sempre
      if (d.isDomingo) return;
      if (!incluirSabado && d.isSabado) return;

      if (!novasPresencas[d.iso]) {
        novasPresencas[d.iso] = {};
      }

      colaboradoresExibidos.forEach((c) => {
        novasPresencas[d.iso][c.id] = { m: true, t: true };
      });
    });

    setPresencas(novasPresencas);
    toast.success(
      `Presenças preenchidas para todos os dias ${incluirSabado ? 'úteis e sábados' : 'úteis (Seg-Sex)'}!`
    );
  };

  // Ação Rápida: Marcar presença apenas no dia de hoje
  const handleMarcarHoje = () => {
    const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(
      hoje.getDate()
    ).padStart(2, '0')}`;

    setPresencas((prev) => {
      const dataObj = { ...(prev[hojeIso] || {}) };
      colaboradoresExibidos.forEach((c) => {
        dataObj[c.id] = { m: true, t: true };
      });
      return { ...prev, [hojeIso]: dataObj };
    });
    toast.success('Presenças de hoje marcadas com sucesso!');
  };

  // Limpar todas as marcações da planilha
  const handleConfirmarLimpar = () => {
    setPresencas({});
    setModalConfirmacaoLimpar(false);
    toast.info('Marcações de presença limpas com sucesso.');
  };

  // Salvar no storage e sincronizar automaticamente com a Folha de Ponto
  const handleSalvarESincronizar = () => {
    setSalvando(true);
    try {
      // 1. Salva o Controle de Presença
      salvarControlePresenca(periodoId, {
        tituloEmpresa,
        encarregado,
        tipoCiclo,
        ano,
        mes,
        presencas,
      });

      // 2. REQUISITO FUNDAMENTAL: Sincroniza e já preenche automaticamente os dias de cada colaborador na folha ponto
      const resultado = sincronizarPresencaComFolhaPonto(presencas, colaboradores);

      toast.success(
        `Presenças salvas com sucesso! As folhas de ponto dos colaboradores foram preenchidas automaticamente (${resultado.alterados} registros atualizados).`
      );
    } catch (err) {
      console.error('Erro ao sincronizar presenças:', err);
      toast.error('Erro ao sincronizar presenças: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvando(false);
    }
  };

  // Impressão da planilha de presença
  const handleImprimir = () => {
    window.print();
  };

  // Cálculos de totais por colaborador
  const totaisPorColaborador = useMemo(() => {
    const mapa = {};
    colaboradoresExibidos.forEach((c) => {
      mapa[c.id] = { totalM: 0, totalT: 0, totalDiasCompletos: 0 };
    });

    listaDatas.forEach((d) => {
      const dataObj = presencas[d.iso] || {};
      colaboradoresExibidos.forEach((c) => {
        const p = dataObj[c.id];
        if (p?.m) mapa[c.id].totalM++;
        if (p?.t) mapa[c.id].totalT++;
        if (p?.m && p?.t) mapa[c.id].totalDiasCompletos++;
      });
    });

    return mapa;
  }, [presencas, listaDatas, colaboradoresExibidos]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-box modal-xl rh-modal-fit"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1360px',
          width: '98vw',
          maxHeight: '96vh',
          background: '#0b1120',
          border: '1px solid #14b8a6',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(20, 184, 166, 0.25)',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* CABEÇALHO DO MODAL */}
        <div
          style={{
            background: 'linear-gradient(135deg, #134e4a 0%, #0f172a 100%)',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #2dd4bf',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span style={{ fontSize: '30px' }}>📋</span>
            <div>
              <h2 style={{ margin: 0, color: '#ffffff', fontSize: '19px', fontWeight: 800 }}>
                Controle de Presença dos Funcionários
              </h2>
              <span style={{ color: '#99f6e4', fontSize: '12px', fontWeight: 600 }}>
                Ao marcar presença (M e T), os dias e batidas padrão de 8h são preenchidos automaticamente na Folha de Ponto
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={handleImprimir}
              title="Imprimir folha de presença dos funcionários"
              style={{
                background: 'rgba(0, 0, 0, 0.35)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                color: '#ffffff',
                padding: '7px 14px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>🖨️</span> Imprimir
            </button>

            {onAbrirFolhaPonto && (
              <button
                type="button"
                onClick={onAbrirFolhaPonto}
                title="Abrir Folha de Ponto Geral"
                style={{
                  background: 'rgba(245, 158, 11, 0.18)',
                  border: '1px solid #d97706',
                  color: '#fbbf24',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>⏱️</span> Folha de Ponto
              </button>
            )}

            {onAbrirControleDiaria && (
              <button
                type="button"
                onClick={onAbrirControleDiaria}
                title="Abrir Controle de Diárias"
                style={{
                  background: 'rgba(16, 185, 129, 0.18)',
                  border: '1px solid #059669',
                  color: '#34d399',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>💵</span> Controle de Diária
              </button>
            )}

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

        {/* BARRA SUPERIOR DE INFORMAÇÕES DO DOCUMENTO (INSPIRADA NO FORMULÁRIO DO USUÁRIO) */}
        <div
          style={{
            background: '#0f172a',
            padding: '14px 24px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          {/* Título da Empresa / Fazenda */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
            <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700, whiteSpace: 'nowrap' }}>
              🏢 Unidade:
            </label>
            <input
              type="text"
              value={tituloEmpresa}
              onChange={(e) => setTituloEmpresa(e.target.value)}
              placeholder="Ex: FAZENDA TRIUNFO VIII / BIG MASTER"
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#f8fafc',
                fontSize: '12.5px',
                fontWeight: 700,
                outline: 'none',
                minWidth: '200px',
              }}
            />
          </div>

          {/* Encarregado Responsável */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '260px' }}>
            <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700, whiteSpace: 'nowrap' }}>
              👨‍💼 Encarregado Responsável:
            </label>
            <input
              type="text"
              value={encarregado}
              onChange={(e) => setEncarregado(e.target.value)}
              placeholder="Nome do encarregado de turma/setor..."
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: '#1e293b',
                border: '1px solid #334155',
                color: '#f8fafc',
                fontSize: '12.5px',
                outline: 'none',
                flex: 1,
              }}
            />
          </div>

          {/* Tipo de Ciclo e Mês de Referência */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
                📅 Ciclo:
              </label>
              <select
                value={tipoCiclo}
                onChange={(e) => setTipoCiclo(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <option value="26_a_25">Ciclo 26 a 25 (Agrícola / Triunfo)</option>
                <option value="01_a_31">Mês Completo (01 a 31)</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
                Competência:
              </label>
              <input
                type="month"
                value={`${ano}-${String(mes).padStart(2, '0')}`}
                onChange={(e) => {
                  if (e.target.value) {
                    const [a, m] = e.target.value.split('-');
                    setAno(parseInt(a, 10));
                    setMes(parseInt(m, 10));
                  }
                }}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              />
            </div>

            {setoresUnicos.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
                  Setor:
                </label>
                <select
                  value={filtroSetor}
                  onChange={(e) => setFiltroSetor(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <option value="todos">Todos ({colaboradores.length})</option>
                  {setoresUnicos.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* BARRA DE AÇÕES RÁPIDAS DE PREENCHIMENTO */}
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.95)',
            padding: '10px 24px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 800 }}>
              ⚡ Ações Rápidas de Presença:
            </span>

            <button
              type="button"
              onClick={() => handlePreencherDiasUteis(false)}
              title="Marca presença (M + T) para todos em dias úteis (Segunda a Sexta)"
              style={{
                background: 'rgba(20, 184, 166, 0.15)',
                border: '1px solid #14b8a6',
                color: '#2dd4bf',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>✓</span> Escala 5x2 • Seg a Sex (8h)
            </button>

            <button
              type="button"
              onClick={() => handlePreencherDiasUteis(true)}
              title="Marca presença (M + T) de Segunda a Sábado (Sábado como Hora Extra na escala 5x2)"
              style={{
                background: 'rgba(56, 189, 248, 0.15)',
                border: '1px solid #38bdf8',
                color: '#38bdf8',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>✓</span> Seg a Sáb (Extra)
            </button>

            <button
              type="button"
              onClick={handleMarcarHoje}
              title="Marca presença de hoje para todos os colaboradores exibidos"
              style={{
                background: 'rgba(245, 158, 11, 0.15)',
                border: '1px solid #f59e0b',
                color: '#fbbf24',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🎯 Marcar Presença de Hoje
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
              Legenda: <strong style={{ color: '#2dd4bf' }}>M</strong> = Manhã (08h-12h) •{' '}
              <strong style={{ color: '#2dd4bf' }}>T</strong> = Tarde (13h-17h) •{' '}
              <strong style={{ color: '#fbbf24' }}>Sáb</strong>/<strong style={{ color: '#f87171' }}>Dom</strong> = Folga Escala 5x2 / DSR
            </span>

            <button
              type="button"
              onClick={() => setModalConfirmacaoLimpar(true)}
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                color: '#fca5a5',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Limpar Tudo
            </button>
          </div>
        </div>

        {/* CORPO: PLANILHA DE CONTROLE DE PRESENÇA (ESTRUTURA IDÊNTICA AO PDF DA FAZENDA TRIUNFO VIII) */}
        <div
          ref={printRef}
          style={{
            flex: 1,
            overflowX: 'auto',
            overflowY: 'auto',
            padding: '16px 20px',
            background: '#070c18',
          }}
        >
          {colaboradoresExibidos.length === 0 ? (
            <div
              style={{
                padding: '40px',
                textAlign: 'center',
                background: '#0f172a',
                borderRadius: '12px',
                color: '#94a3b8',
              }}
            >
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>👥</div>
              <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>
                Nenhum colaborador encontrado para exibir na lista de presença.
              </p>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                Cadastre colaboradores na aba principal para gerenciar o controle de presença.
              </p>
            </div>
          ) : (
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '11.5px',
                color: '#f1f5f9',
                border: '1px solid #334155',
                userSelect: 'none',
              }}
            >
              <thead>
                {/* Linha 1 de Cabeçalho: DATA + NOMES DOS COLABORADORES */}
                <tr style={{ background: '#131d31', borderBottom: '1px solid #334155' }}>
                  <th
                    rowSpan={2}
                    style={{
                      padding: '10px 12px',
                      textAlign: 'center',
                      width: '120px',
                      borderRight: '2px solid #334155',
                      position: 'sticky',
                      left: 0,
                      background: '#131d31',
                      zIndex: 20,
                      fontSize: '12px',
                      fontWeight: 800,
                      color: '#f8fafc',
                    }}
                  >
                    DATA
                  </th>

                  {colaboradoresExibidos.map((c) => (
                    <th
                      key={c.id}
                      colSpan={2}
                      style={{
                        padding: '8px 10px',
                        textAlign: 'center',
                        borderRight: '1px solid #334155',
                        background: '#131d31',
                        minWidth: '130px',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                        <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>
                          NOME:
                        </span>
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 800,
                            color: '#f8fafc',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '150px',
                          }}
                          title={c.nome}
                        >
                          {c.nome}
                        </span>
                        <span style={{ fontSize: '10px', color: '#14b8a6', fontWeight: 600 }}>
                          #{c.matricula || '---'} • {c.setor || 'Geral'}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>

                {/* Linha 2 de Cabeçalho: SUBCOLUNAS M (Manhã) e T (Tarde) */}
                <tr style={{ background: '#0f172a', borderBottom: '2px solid #334155' }}>
                  {colaboradoresExibidos.map((c) => (
                    <React.Fragment key={`sub-${c.id}`}>
                      <th
                        style={{
                          padding: '6px 4px',
                          textAlign: 'center',
                          width: '55px',
                          background: 'rgba(20, 184, 166, 0.1)',
                          borderRight: '1px solid #1e293b',
                          color: '#2dd4bf',
                          fontWeight: 800,
                          fontSize: '11px',
                        }}
                        title="Manhã (08h às 12h)"
                      >
                        M
                      </th>
                      <th
                        style={{
                          padding: '6px 4px',
                          textAlign: 'center',
                          width: '55px',
                          background: 'rgba(20, 184, 166, 0.1)',
                          borderRight: '1px solid #334155',
                          color: '#2dd4bf',
                          fontWeight: 800,
                          fontSize: '11px',
                        }}
                        title="Tarde (13h às 17h)"
                      >
                        T
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>

              <tbody>
                {listaDatas.map((d) => {
                  const isDomingo = d.isDomingo;
                  const isFimDeSemana = d.isDomingo || d.isSabado;

                  // Domingo com destaque de sombreado cinza e texto vermelho idêntico à imagem enviada
                  const rowBg = isDomingo
                    ? 'rgba(239, 68, 68, 0.12)'
                    : isFimDeSemana
                    ? 'rgba(100, 116, 139, 0.08)'
                    : d.dia % 2 === 0
                    ? 'rgba(15, 23, 42, 0.45)'
                    : 'transparent';

                  return (
                    <tr
                      key={d.iso}
                      style={{
                        background: rowBg,
                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        transition: 'background 0.1s',
                      }}
                    >
                      {/* Coluna DATA (Sticky na esquerda) */}
                      <td
                        style={{
                          padding: '6px 10px',
                          textAlign: 'center',
                          borderRight: '2px solid #334155',
                          position: 'sticky',
                          left: 0,
                          background: isDomingo ? '#1a1f2c' : '#0d1527',
                          zIndex: 10,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '11.5px',
                              color: isDomingo ? '#f87171' : isFimDeSemana ? '#fbbf24' : '#f8fafc',
                            }}
                          >
                            {d.formatada}
                          </span>
                          <span
                            style={{
                              fontSize: '10px',
                              padding: '1px 4px',
                              borderRadius: '3px',
                              fontWeight: 700,
                              background: isDomingo
                                ? 'rgba(239, 68, 68, 0.25)'
                                : 'rgba(148, 163, 184, 0.15)',
                              color: isDomingo ? '#fca5a5' : '#94a3b8',
                            }}
                          >
                            {d.diaSemana}
                          </span>
                        </div>
                      </td>

                      {/* Colunas M e T para cada colaborador */}
                      {colaboradoresExibidos.map((c) => {
                        const p = presencas[d.iso]?.[c.id] || { m: false, t: false };

                        return (
                          <React.Fragment key={`${d.iso}-${c.id}`}>
                            {/* Célula M (Manhã) */}
                            <td
                              onClick={() => togglePresenca(d.iso, c.id, 'm')}
                              style={{
                                padding: '4px',
                                textAlign: 'center',
                                borderRight: '1px solid #1e293b',
                                cursor: 'pointer',
                                background: p.m
                                  ? 'rgba(20, 184, 166, 0.25)'
                                  : 'transparent',
                                transition: 'all 0.1s',
                              }}
                              title={`Clique para marcar/desmarcar Manhã de ${c.nome} em ${d.formatada}`}
                            >
                              <div
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  margin: '0 auto',
                                  borderRadius: '5px',
                                  border: p.m ? '1.5px solid #14b8a6' : '1px solid #334155',
                                  background: p.m ? '#14b8a6' : '#0f172a',
                                  color: p.m ? '#ffffff' : 'transparent',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 900,
                                  fontSize: '12px',
                                  transition: 'all 0.15s',
                                }}
                              >
                                {p.m ? 'P' : ''}
                              </div>
                            </td>

                            {/* Célula T (Tarde) */}
                            <td
                              onClick={() => togglePresenca(d.iso, c.id, 't')}
                              style={{
                                padding: '4px',
                                textAlign: 'center',
                                borderRight: '1px solid #334155',
                                cursor: 'pointer',
                                background: p.t
                                  ? 'rgba(20, 184, 166, 0.25)'
                                  : 'transparent',
                                transition: 'all 0.1s',
                              }}
                              title={`Clique para marcar/desmarcar Tarde de ${c.nome} em ${d.formatada}`}
                            >
                              <div
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  margin: '0 auto',
                                  borderRadius: '5px',
                                  border: p.t ? '1.5px solid #14b8a6' : '1px solid #334155',
                                  background: p.t ? '#14b8a6' : '#0f172a',
                                  color: p.t ? '#ffffff' : 'transparent',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 900,
                                  fontSize: '12px',
                                  transition: 'all 0.15s',
                                }}
                              >
                                {p.t ? 'P' : ''}
                              </div>
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  );
                })}

                {/* LINHA DE TOTALIZADOR (IDÊNTICA À ÚLTIMA LINHA DO DOCUMENTO 'TOTAL') */}
                <tr
                  style={{
                    background: '#131d31',
                    borderTop: '2px solid #334155',
                    fontWeight: 800,
                  }}
                >
                  <td
                    style={{
                      padding: '10px 12px',
                      textAlign: 'center',
                      borderRight: '2px solid #334155',
                      position: 'sticky',
                      left: 0,
                      background: '#131d31',
                      zIndex: 10,
                      fontSize: '12px',
                      color: '#fbbf24',
                      letterSpacing: '1px',
                    }}
                  >
                    TOTAL
                  </td>

                  {colaboradoresExibidos.map((c) => {
                    const tot = totaisPorColaborador[c.id] || { totalM: 0, totalT: 0 };
                    return (
                      <React.Fragment key={`tot-${c.id}`}>
                        <td
                          style={{
                            padding: '8px 4px',
                            textAlign: 'center',
                            borderRight: '1px solid #1e293b',
                            color: '#2dd4bf',
                            fontWeight: 800,
                            fontSize: '12px',
                            background: 'rgba(20, 184, 166, 0.15)',
                          }}
                          title={`Total de Manhãs presentes: ${tot.totalM}`}
                        >
                          {tot.totalM}
                        </td>
                        <td
                          style={{
                            padding: '8px 4px',
                            textAlign: 'center',
                            borderRight: '1px solid #334155',
                            color: '#2dd4bf',
                            fontWeight: 800,
                            fontSize: '12px',
                            background: 'rgba(20, 184, 166, 0.15)',
                          }}
                          title={`Total de Tardes presentes: ${tot.totalT}`}
                        >
                          {tot.totalT}
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          )}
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
              Colaboradores Exibidos:{' '}
              <strong style={{ color: '#f8fafc' }}>{colaboradoresExibidos.length}</strong>
            </span>
            <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
              Total de Dias no Período:{' '}
              <strong style={{ color: '#f8fafc' }}>{listaDatas.length} dias</strong>
            </span>
            <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
              Encarregado:{' '}
              <strong style={{ color: '#2dd4bf' }}>{encarregado || 'Não informado'}</strong>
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

            {/* BOTÃO PRINCIPAL: SALVA E SINCRONIZA COM A FOLHA DE PONTO */}
            <button
              type="button"
              onClick={handleSalvarESincronizar}
              disabled={salvando}
              style={{
                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                border: '1px solid #2dd4bf',
                color: '#ffffff',
                padding: '9px 24px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 16px rgba(20, 184, 166, 0.45)',
                transition: 'all 0.2s',
              }}
              title="Salva as presenças e preenche automaticamente os horários de 8h diárias de cada colaborador presente na Folha de Ponto"
            >
              <span>💾</span> {salvando ? 'Sincronizando...' : 'Salvar & Sincronizar com Folha Ponto'}
            </button>
          </div>
        </div>

              </div>
    </div>

    {/* MODAL DE CONFIRMAÇÃO DO PRÓPRIO SISTEMA PARA LIMPAR MARCAÇÕES */}
    <ModalConfirmacaoSistema
      isOpen={modalConfirmacaoLimpar}
      onClose={() => setModalConfirmacaoLimpar(false)}
      onConfirmar={handleConfirmarLimpar}
      titulo="Limpar Marcações de Presença"
      mensagem="Deseja realmente limpar todas as presenças marcadas neste período? Os dados da folha de presença serão zerados."
      textoConfirmar="Sim, Limpar Tudo"
      textoCancelar="Cancelar"
      tipo="alerta"
    />
  </ModalPortal>
  );
}
