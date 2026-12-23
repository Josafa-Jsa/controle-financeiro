// src/pages/Uniformes/ModalFichasColaboradores.jsx
import React, { useState, useMemo } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import {
  LISTA_FILIAIS_SISTEMA,
  ehFilialCompartilhadaUniformes,
  normalizarNomeFilial,
} from '../../utils/filialUtils';

export default function ModalFichasColaboradores({
  isOpen,
  onClose,
  fichas = [],
  onSelecionarColaborador,
  onNovoColaborador,
  filialAtual = '',
  isUserAdmin = false,
}) {
  const [busca, setBusca] = useState('');
  const [filtroFilial, setFiltroFilial] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos'); // 'todos', 'com_trocas', 'com_termo'

  const filialNormUsuario = normalizarNomeFilial(filialAtual || 'Filial 1');
  const ehCompartilhadaUsuario = ehFilialCompartilhadaUniformes(filialNormUsuario);

  // Filtra as fichas de colaboradores de acordo com escopo da filial (1/4/6 compartilhado, demais isoladas, ADMIN vê tudo)
  const fichasFiltradas = useMemo(() => {
    return fichas.filter((colab) => {
      const colabFilialNorm = normalizarNomeFilial(colab.filial || '');
      if (!isUserAdmin) {
        if (ehCompartilhadaUsuario) {
          if (!ehFilialCompartilhadaUniformes(colabFilialNorm)) return false;
        } else if (colabFilialNorm !== filialNormUsuario) {
          return false;
        }
      } else if (filtroFilial && filtroFilial !== 'TODAS' && filtroFilial !== 'Todas') {
        const alvo = normalizarNomeFilial(filtroFilial);
        if (ehFilialCompartilhadaUniformes(alvo)) {
          if (!ehFilialCompartilhadaUniformes(colabFilialNorm)) return false;
        } else if (colabFilialNorm !== alvo) {
          return false;
        }
      }

      if (filtroStatus === 'com_trocas' && colab.trocasRealizadas === 0) return false;
      if (filtroStatus === 'com_termo' && colab.trocasSemDevolucao === 0) return false;

      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const nomeMatch = String(colab.nome || '').toLowerCase().includes(termo);
        const cpfMatch = String(colab.cpf || '').replace(/\D/g, '').includes(termo.replace(/\D/g, ''));
        const matMatch = String(colab.matricula || '').toLowerCase().includes(termo);
        const funcaoMatch = String(colab.funcao || '').toLowerCase().includes(termo);
        const protMatch = String(colab.protocoloFicha || colab.protocolo || '').toLowerCase().includes(termo);
        return nomeMatch || cpfMatch || matMatch || funcaoMatch || protMatch;
      }

      return true;
    });
  }, [fichas, busca, filtroFilial, filtroStatus, isUserAdmin, ehCompartilhadaUsuario, filialNormUsuario]);

  // Estatísticas Rápidas Consolidadas
  const totalColaboradores = fichas.length;
  const totalItensEntregues = fichas.reduce((acc, c) => acc + (c.total_entregues || c.totalItens || 0), 0);
  const totalItensDevolvidos = fichas.reduce((acc, c) => acc + (c.total_devolvidos || 0), 0);
  const totalItensExtraviados = fichas.reduce((acc, c) => acc + (c.total_extraviados || c.trocasSemDevolucao || 0), 0);
  const totalItensDanificados = fichas.reduce((acc, c) => acc + (c.total_danificados || 0), 0);
  const totalSaldoEmUso = fichas.reduce((acc, c) => acc + (c.saldo_em_uso !== undefined ? c.saldo_em_uso : c.totalItens || 0), 0);
  const totalTrocasRealizadas = fichas.reduce((acc, c) => acc + (c.trocasRealizadas || 0), 0);
  const totalComTermo = fichas.filter((c) => (c.total_extraviados > 0 || c.trocasSemDevolucao > 0)).length;

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
        <div
          className="modal-box modal-xl"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '1050px',
            width: '94%',
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '24px',
            background: 'linear-gradient(155deg, #0b1329 0%, #111827 100%)',
            border: '1.5px solid rgba(56, 189, 248, 0.35)',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(56, 189, 248, 0.15)',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '16px',
              marginBottom: '16px',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '24px' }}>📋</span>
                <h2 style={{ margin: 0, fontSize: '1.35rem', color: '#f8fafc', fontWeight: 800 }}>
                  Fichas de Uniformes dos Colaboradores
                </h2>
                <span
                  style={{
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    padding: '3px 10px',
                    borderRadius: '20px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                  }}
                >
                  {totalColaboradores} {totalColaboradores === 1 ? 'Colaborador Cadastrado' : 'Colaboradores'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#94a3b8' }}>
                Histórico consolidado de colaboradores que retiraram uniformes, trocas realizadas e controle de peças em uso.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  onNovoColaborador?.();
                }}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                  transition: 'all 0.2s',
                }}
              >
                <span>➕</span> Entregar para Novo Colaborador
              </button>

              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '24px',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  lineHeight: 1,
                }}
                title="Fechar"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Cards Rápidos de Indicadores */}
          {/* Cards de Resumo */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              marginBottom: '18px',
            }}
          >
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  background: 'rgba(56, 189, 248, 0.15)',
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                👥
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Com Uniforme
                </span>
                <strong style={{ fontSize: '16px', color: '#f8fafc', display: 'block' }}>
                  {totalColaboradores} colaboradores
                </strong>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#34d399',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                👕
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Total Entregues
                </span>
                <strong style={{ fontSize: '16px', color: '#34d399', display: 'block' }}>
                  {totalItensEntregues} peças
                </strong>
                <span style={{ fontSize: '10.5px', color: '#a7f3d0' }}>
                  {totalSaldoEmUso} peças ativas em uso
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  background: 'rgba(56, 189, 248, 0.15)',
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                🔄
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Devolvidos & Danificados
                </span>
                <strong style={{ fontSize: '16px', color: '#38bdf8', display: 'block' }}>
                  {totalItensDevolvidos} devolvidos
                </strong>
                <span style={{ fontSize: '10.5px', color: '#fb923c' }}>
                  {totalItensDanificados} danificados substituídos
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                ⚠️
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Extraviados (Com Termo)
                </span>
                <strong style={{ fontSize: '16px', color: '#f87171', display: 'block' }}>
                  {totalItensExtraviados} extraviados
                </strong>
                <span style={{ fontSize: '10.5px', color: '#fca5a5' }}>
                  {totalComTermo} registros com termo
                </span>
              </div>
            </div>
          </div>

          {/* Barra de Filtros e Busca */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
              flexWrap: 'wrap',
              marginBottom: '16px',
              background: 'rgba(15, 23, 42, 0.8)',
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid #1e293b',
            }}
          >
            <div style={{ flex: '1 1 280px', position: 'relative' }}>
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="🔍 Buscar por nome do colaborador, CPF, matrícula ou cargo..."
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '14px',
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <div style={{ width: '210px' }}>
              {isUserAdmin ? (
                <select
                  value={filtroFilial}
                  onChange={(e) => setFiltroFilial(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="">Todas as Filiais</option>
                  <option value="Filiais 1, 4 e 6">Filiais 1, 4 e 6 (Compartilhado)</option>
                  {LISTA_FILIAIS_SISTEMA.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={filialNormUsuario}
                  disabled
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#94a3b8',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                    cursor: 'not-allowed',
                  }}
                  title={
                    ehCompartilhadaUsuario
                      ? 'Visão compartilhada das Filiais 1, 4 e 6. Somente ADMIN visualiza todas as filiais.'
                      : `Visão isolada de ${filialNormUsuario}. Somente ADMIN visualiza todas as filiais.`
                  }
                >
                  <option value={filialNormUsuario}>
                    🔒 {ehCompartilhadaUsuario ? 'Filiais 1, 4 e 6' : filialNormUsuario}
                  </option>
                </select>
              )}
            </div>

            <div style={{ width: '190px' }}>
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '12.5px',
                  boxSizing: 'border-box',
                }}
              >
                <option value="todos">Todos os Colaboradores</option>
                <option value="com_trocas">Apenas com Trocas</option>
                <option value="com_termo">Com Termo de Extravio</option>
              </select>
            </div>
          </div>

          {/* Lista de Fichas dos Colaboradores */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
            {fichasFiltradas.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '40px 20px',
                  color: '#64748b',
                  background: 'rgba(15, 23, 42, 0.4)',
                  borderRadius: '12px',
                  border: '1px dashed #334155',
                }}
              >
                <div style={{ fontSize: '36px', marginBottom: '8px' }}>👤</div>
                <h4 style={{ margin: '0 0 6px 0', color: '#94a3b8', fontSize: '15px' }}>
                  Nenhum colaborador encontrado
                </h4>
                <p style={{ margin: '0 0 16px 0', fontSize: '13px' }}>
                  {busca || filtroFilial
                    ? 'Tente ajustar os filtros de busca ou filial para encontrar o colaborador.'
                    : 'Ainda não há registros de saídas ou entregas de uniformes registradas.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNovoColaborador?.()}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ➕ Entregar Uniforme para Novo Colaborador
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                {fichasFiltradas.map((colab) => {
                  const dataUltimaFormatada = colab.ultimaMovimentacao
                    ? new Date(colab.ultimaMovimentacao).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-';

                  return (
                    <div
                      key={colab.key}
                      onClick={() => onSelecionarColaborador?.(colab)}
                      style={{
                        background: '#0f172a',
                        border: colab.trocasSemDevolucao > 0 ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #1e293b',
                        borderRadius: '12px',
                        padding: '14px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '16px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#38bdf8';
                        e.currentTarget.style.boxShadow = '0 4px 18px rgba(56, 189, 248, 0.2)';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = colab.trocasSemDevolucao > 0 ? 'rgba(239, 68, 68, 0.4)' : '#1e293b';
                        e.currentTarget.style.boxShadow = 'none';
                        e.currentTarget.style.transform = 'none';
                      }}
                    >
                      {/* Avatar e Dados Pessoais */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '260px' }}>
                        <div
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '12px',
                            background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
                            color: '#38bdf8',
                            border: '1.5px solid rgba(56, 189, 248, 0.4)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '18px',
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {colab.nome.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.28) 0%, rgba(56, 189, 248, 0.15) 100%)',
                                color: '#38bdf8',
                                border: '1px solid rgba(56, 189, 248, 0.45)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 800,
                                letterSpacing: '0.4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                              title="Protocolo Oficial da Ficha de Uniforme do Colaborador"
                            >
                              <span>📋</span> {colab.protocoloFicha || colab.protocolo || 'FU-2026-00001'}
                            </span>
                            <strong style={{ fontSize: '14.5px', color: '#f8fafc' }}>
                              {colab.nome}
                            </strong>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px', flexWrap: 'wrap' }}>
                            {colab.matricula && (
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                                Matrícula: <strong style={{ color: '#cbd5e1' }}>{colab.matricula}</strong>
                              </span>
                            )}
                            {colab.cpf && (
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                                CPF: <strong style={{ color: '#cbd5e1' }}>{colab.cpf}</strong>
                              </span>
                            )}
                            <span style={{ fontSize: '11px', color: '#38bdf8' }}>
                              📍 {colab.filial}
                            </span>
                            {colab.funcao && (
                              <span style={{ fontSize: '11px', color: '#c084fc' }}>
                                • {colab.funcao}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Resumo de Entregues, Devolvidos, Extraviados e Danificados */}
                      <div style={{ flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.35)',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                            title="Total de peças entregues ao colaborador"
                          >
                            📦 Entregues: <strong>{colab.total_entregues || colab.totalItens}</strong>
                          </span>

                          <span
                            style={{
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                            title="Total de peças devolvidas pelo colaborador"
                          >
                            🔄 Devolvidos: <strong>{colab.total_devolvidos || 0}</strong>
                          </span>

                          <span
                            style={{
                              background: 'rgba(251, 146, 60, 0.15)',
                              color: '#fb923c',
                              border: '1px solid rgba(251, 146, 60, 0.35)',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                            title="Total de peças danificadas substituídas"
                          >
                            🛠️ Danificados: <strong>{colab.total_danificados || 0}</strong>
                          </span>

                          <span
                            style={{
                              background:
                                (colab.total_extraviados > 0 || colab.trocasSemDevolucao > 0)
                                  ? 'rgba(239, 68, 68, 0.22)'
                                  : 'rgba(148, 163, 184, 0.12)',
                              color:
                                (colab.total_extraviados > 0 || colab.trocasSemDevolucao > 0)
                                  ? '#f87171'
                                  : '#94a3b8',
                              border:
                                (colab.total_extraviados > 0 || colab.trocasSemDevolucao > 0)
                                  ? '1px solid rgba(239, 68, 68, 0.45)'
                                  : '1px solid rgba(148, 163, 184, 0.25)',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                            title="Total de peças extraviadas sem devolução (com Termo de Responsabilidade)"
                          >
                            ⚠️ Extraviados: <strong>{colab.total_extraviados || colab.trocasSemDevolucao || 0}</strong>
                          </span>

                          <span
                            style={{
                              background: 'rgba(168, 85, 247, 0.18)',
                              color: '#c084fc',
                              border: '1px solid rgba(168, 85, 247, 0.4)',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 800,
                            }}
                            title="Saldo atual de uniformes em uso ativo com o colaborador"
                          >
                            👕 Em Uso: <strong>{colab.saldo_em_uso !== undefined ? colab.saldo_em_uso : colab.totalItens}</strong>
                          </span>
                        </div>

                        {/* Itens discriminados */}
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          {colab.itensAtivos?.slice(0, 3).map((item, idx) => (
                            <span
                              key={idx}
                              style={{
                                background: '#1e293b',
                                color: '#e2e8f0',
                                border: '1px solid #334155',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontWeight: 600,
                              }}
                            >
                              {item.descricao} <strong style={{ color: '#34d399' }}>× {item.quantidade}</strong>
                            </span>
                          ))}
                          {colab.itensAtivos?.length > 3 && (
                            <span
                              style={{
                                background: 'rgba(56, 189, 248, 0.12)',
                                color: '#38bdf8',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontWeight: 700,
                              }}
                            >
                              +{colab.itensAtivos.length - 3} outros
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Última movimentação & Badges de Troca/Extravio */}
                      <div style={{ textAlign: 'right', minWidth: '170px' }}>
                        <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>
                          Última saída: <strong style={{ color: '#f8fafc' }}>{dataUltimaFormatada}</strong>
                        </span>
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'flex-end', marginTop: '4px', flexWrap: 'wrap' }}>
                          {colab.trocasRealizadas > 0 && (
                            <span
                              style={{
                                background: 'rgba(168, 85, 247, 0.15)',
                                color: '#c084fc',
                                border: '1px solid rgba(168, 85, 247, 0.3)',
                                padding: '2px 7px',
                                borderRadius: '4px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                              }}
                            >
                              🔄 {colab.trocasRealizadas} {colab.trocasRealizadas === 1 ? 'troca' : 'trocas'}
                            </span>
                          )}
                          {colab.trocasSemDevolucao > 0 && (
                            <span
                              style={{
                                background: 'rgba(239, 68, 68, 0.15)',
                                color: '#f87171',
                                border: '1px solid rgba(239, 68, 68, 0.4)',
                                padding: '2px 7px',
                                borderRadius: '4px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                              }}
                              title="Possui entrega com Termo de Responsabilidade por não devolução do danificado"
                            >
                              ⚠️ Termo Extravio
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Botão Ação */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelecionarColaborador?.(colab);
                        }}
                        style={{
                          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          color: '#ffffff',
                          border: 'none',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span>Abrir Ficha</span>
                        <span>➔</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
