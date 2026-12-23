// src/pages/Estoque/ModalControleAbastecimento.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  listarAbastecimentos,
  salvarAbastecimento,
  excluirAbastecimento,
  calcularMetricasAbastecimento,
  formatarPlaca,
} from '../../services/abastecimentoService';
import { getUser } from '../../auth/auth';
import { toast } from 'react-toastify';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import {
  listarTanques,
  listarEntradas,
  listarAplicacoesHerbicidas,
  listarRequisicoesFrota,
  validarRequisicaoFrota,
  marcarRequisicaoUtilizada,
} from '../../services/combustivelHerbicidasService';
import ModalRelatorioAbastecimento from '../Combustivel/ModalRelatorioAbastecimento';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalControleAbastecimento({ isOpen, onClose, onSucesso, filial }) {
  const [abaAtiva, setAbaAtiva] = useState('novo'); // 'novo' ou 'historico'
  const [registros, setRegistros] = useState([]);
  const [termoBusca, setTermoBusca] = useState('');
  const [modalExcluir, setModalExcluir] = useState({ isOpen: false, id: null, placa: '', motorista: '' });
  const [modalRelatorioAberto, setModalRelatorioAberto] = useState(false);

  // Animação da ampulheta no filtro
  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const timerFiltroRef = useRef(null);

  const dispararAmpulhetaFiltro = () => {
    if (timerFiltroRef.current) clearInterval(timerFiltroRef.current);
    setFiltrando(true);
    setProgressoFiltro(0);
    const duracaoMs = 1500;
    const inicioTs = Date.now();

    timerFiltroRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const pct = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(pct);

      if (decorrido >= duracaoMs) {
        clearInterval(timerFiltroRef.current);
        timerFiltroRef.current = null;
        setFiltrando(false);
      }
    }, 25);
  };

  useEffect(() => {
    return () => {
      if (timerFiltroRef.current) clearInterval(timerFiltroRef.current);
    };
  }, []);

  // Campos do Formulário
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [placa, setPlaca] = useState('');
  const [km, setKm] = useState('');
  const [motorista, setMotorista] = useState('');
  const [colaborador, setColaborador] = useState('');
  const [litros, setLitros] = useState('');
  const [tipoCombustivel, setTipoCombustivel] = useState('Diesel S10');
  const [observacao, setObservacao] = useState('');

  // Validação obrigatória de Requisição de Abastecimento
  const [reqNumeroInput, setReqNumeroInput] = useState('');
  const [reqValidada, setReqValidada] = useState(null);
  const [reqErro, setReqErro] = useState('');
  const [requisicoesAbertas, setRequisicoesAbertas] = useState([]);

  // Carregar registros e preencher valores padrão ao abrir
  useEffect(() => {
    if (isOpen) {
      const lista = listarAbastecimentos(filial);
      setRegistros(lista);

      const agora = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const dataHoje = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
      const horaAgora = `${pad(agora.getHours())}:${pad(agora.getMinutes())}`;

      const u = getUser() || {};
      const nomeUsuario = u.name || u.nome || u.login || 'Operador';

      setData(dataHoje);
      setHora(horaAgora);
      setPlaca('');
      setKm('');
      setMotorista('');
      setColaborador(nomeUsuario);
      setLitros('');
      setTipoCombustivel('Diesel S10');
      setObservacao('');
      setReqNumeroInput('');
      setReqValidada(null);
      setReqErro('');
      const reqs = (listarRequisicoesFrota('todas') || []).filter(
        (r) =>
          String(r.tipo || '').toLowerCase() === 'abastecimento' &&
          String(r.status || 'ABERTA').toUpperCase() !== 'UTILIZADA'
      );
      setRequisicoesAbertas(reqs);
      setAbaAtiva('novo');
      setTermoBusca('');
    }
  }, [isOpen, filial]);

  // Tecla ESC para fechar
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen && !modalExcluir.isOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, modalExcluir.isOpen, onClose]);

  // Listener para sincronização de abastecimentos em tempo real (sempre respeitando o filtro da filial ativa)
  useEffect(() => {
    const handleAtualizacao = () => {
      setRegistros(listarAbastecimentos(filial));
    };
    window.addEventListener('jsa:abastecimentos_atualizados', handleAtualizacao);
    window.addEventListener('jsa:combustivel_atualizado', handleAtualizacao);
    return () => {
      window.removeEventListener('jsa:abastecimentos_atualizados', handleAtualizacao);
      window.removeEventListener('jsa:combustivel_atualizado', handleAtualizacao);
    };
  }, [filial]);

  if (!isOpen) return null;

  const metricas = calcularMetricasAbastecimento(registros);

  const aplicarRequisicaoValidada = (numero) => {
    const check = validarRequisicaoFrota(numero, ['abastecimento']);
    if (!check.valida) {
      setReqValidada(null);
      setReqErro(check.erro);
      toast.warn(`⚠️ ${check.erro}`);
      return;
    }
    const r = check.requisicao;
    setReqValidada(r);
    setReqNumeroInput(r.numero);
    setReqErro('');
    if (r.placa) setPlaca(formatarPlaca(r.placa));
    if (r.motorista) setMotorista(r.motorista);
    if (r.km) setKm(String(r.km));
    if (r.tipoCombustivel) setTipoCombustivel(r.tipoCombustivel);
    if (r.litros) setLitros(String(r.litros));
    toast.success(`✅ Requisição ${r.numero} validada com sucesso!`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Validação obrigatória da Requisição de Abastecimento
    const checkReq = validarRequisicaoFrota(reqValidada?.numero || reqNumeroInput, ['abastecimento']);
    if (!checkReq.valida) {
      setReqValidada(null);
      setReqErro(checkReq.erro);
      toast.warn(`⚠️ ${checkReq.erro}`);
      return;
    }

    const litrosNum = Number(litros);
    if (!litrosNum || litrosNum <= 0) {
      toast.warn('⚠️ Informe uma quantidade válida de litros abastecidos.');
      return;
    }

    const kmNum = Number(km);
    if (kmNum < 0 || isNaN(kmNum)) {
      toast.warn('⚠️ Informe uma quilometragem (KM) válida.');
      return;
    }

    if (!placa.trim()) {
      toast.warn('⚠️ Informe a placa do caminhão.');
      return;
    }

    if (!motorista.trim()) {
      toast.warn('⚠️ Informe o nome do motorista.');
      return;
    }

    try {
      const novoRegistro = salvarAbastecimento({
        data,
        hora,
        placa: placa.trim().toUpperCase(),
        km: kmNum,
        motorista: motorista.trim(),
        colaborador: colaborador.trim() || 'Operador',
        litros: litrosNum,
        tipoCombustivel,
        observacao: observacao.trim()
          ? `[Req: ${checkReq.requisicao.numero}] ${observacao.trim()}`
          : `[Req: ${checkReq.requisicao.numero}]`,
        requisicaoNumero: checkReq.requisicao.numero,
        filial,
      });

      marcarRequisicaoUtilizada(checkReq.requisicao.numero, {
        origem: 'Abastecimento de Frota',
        registroId: novoRegistro.id,
      });

      toast.success(`⛽ Abastecimento de ${litrosNum}L (Req. ${checkReq.requisicao.numero}) registrado com sucesso!`);
      const listaAtualizada = listarAbastecimentos(filial);
      setRegistros(listaAtualizada);

      // Limpar campos principais para novo lançamento ou visualização
      setPlaca('');
      setKm('');
      setMotorista('');
      setLitros('');
      setObservacao('');
      setAbaAtiva('historico');

      if (onSucesso) {
        onSucesso(novoRegistro);
      }
      onClose?.();
    } catch (err) {
      console.error('Erro ao registrar abastecimento:', err);
      toast.error('❌ Falha ao registrar abastecimento. Verifique os dados informados.');
    }
  };

  const handleConfirmarExclusao = () => {
    if (!modalExcluir.id) return;
    try {
      excluirAbastecimento(modalExcluir.id);
      toast.info(`🗑️ Registro do caminhão ${modalExcluir.placa} excluído com sucesso.`);
      setRegistros(listarAbastecimentos(filial));
      setModalExcluir({ isOpen: false, id: null, placa: '', motorista: '' });
    } catch (err) {
      console.error('Erro ao excluir abastecimento:', err);
      toast.error('❌ Erro ao excluir registro.');
    }
  };

  // Filtragem dos registros na aba Histórico
  const registrosFiltrados = registros.filter((item) => {
    if (!termoBusca.trim()) return true;
    const t = termoBusca.toLowerCase().trim();
    return (
      String(item.placa || '').toLowerCase().includes(t) ||
      String(item.motorista || '').toLowerCase().includes(t) ||
      String(item.colaborador || '').toLowerCase().includes(t) ||
      String(item.tipoCombustivel || '').toLowerCase().includes(t) ||
      String(item.observacao || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1280px',
          width: '96%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '24px 28px',
          background: '#0d131f',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.75)',
        }}
      >
        {/* Header do Modal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '16px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(217, 119, 6, 0.15) 100%)',
                color: '#fbbf24',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                border: '1px solid rgba(245, 158, 11, 0.35)',
              }}
            >
              ⛽
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
                Controle de Abastecimento de Frotas & Caminhões
              </h2>
              <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                Registro detalhado de combustível, odômetro (KM), condutor e operador responsável.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setModalRelatorioAberto(true)}
              style={{
                background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                color: '#ffffff',
                border: '1px solid #818cf8',
                padding: '7px 14px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.35)',
                transition: 'all 0.2s ease',
              }}
            >
              <span>📊</span> Gerar Relatório
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '22px',
                cursor: 'pointer',
                padding: '6px 10px',
                borderRadius: '8px',
                transition: 'all 0.2s ease',
              }}
              title="Fechar Modal"
              onMouseEnter={(e) => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'transparent'; }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Abas Superiores */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', borderBottom: '1px solid #1e293b', paddingBottom: '10px' }}>
          <button
            type="button"
            onClick={() => setAbaAtiva('novo')}
            style={{
              background: abaAtiva === 'novo' ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : '#1e293b',
              color: abaAtiva === 'novo' ? '#ffffff' : '#94a3b8',
              border: abaAtiva === 'novo' ? '1px solid #fbbf24' : '1px solid #334155',
              padding: '8px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s ease',
            }}
          >
            <span>⛽</span> Registrar Novo Abastecimento
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva('historico')}
            style={{
              background: abaAtiva === 'historico' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#1e293b',
              color: abaAtiva === 'historico' ? '#ffffff' : '#94a3b8',
              border: abaAtiva === 'historico' ? '1px solid #38bdf8' : '1px solid #334155',
              padding: '8px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s ease',
            }}
          >
            <span>📋</span> Histórico de Abastecimentos ({registros.length})
          </button>
        </div>

        {/* Cards de Métricas Rápidas */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block', fontWeight: 600 }}>
              Total de Litros Registrados
            </span>
            <strong style={{ fontSize: '18px', color: '#fbbf24', marginTop: '4px', display: 'block' }}>
              {metricas.totalLitros.toLocaleString('pt-BR')} L
            </strong>
          </div>

          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block', fontWeight: 600 }}>
              Litros Abastecidos Hoje
            </span>
            <strong style={{ fontSize: '18px', color: '#34d399', marginTop: '4px', display: 'block' }}>
              {metricas.litrosHoje.toLocaleString('pt-BR')} L ({metricas.abastecimentosHoje})
            </strong>
          </div>

          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block', fontWeight: 600 }}>
              Caminhões Únicos Atendidos
            </span>
            <strong style={{ fontSize: '18px', color: '#38bdf8', marginTop: '4px', display: 'block' }}>
              {metricas.caminhoesUnicos} {metricas.caminhoesUnicos === 1 ? 'veículo' : 'veículos'}
            </strong>
          </div>

          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', display: 'block', fontWeight: 600 }}>
              Total de Abastecimentos
            </span>
            <strong style={{ fontSize: '18px', color: '#a855f7', marginTop: '4px', display: 'block' }}>
              {metricas.totalAbastecimentos} registros
            </strong>
          </div>
        </div>

        {/* Conteúdo da Aba 1: NOVO ABASTECIMENTO */}
        {abaAtiva === 'novo' && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, overflowY: 'auto' }}>
            {/* Bloco Obrigatório de Validação de Requisição */}
            <div
              style={{
                background: reqValidada ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                border: `1.5px solid ${reqValidada ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)'}`,
                borderRadius: '10px',
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: reqValidada ? '#6ee7b7' : '#fbbf24', marginBottom: '8px' }}>
                🔐 Validação Obrigatória de Requisição de Abastecimento *
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                {requisicoesAbertas.length > 0 && (
                  <select
                    value={reqValidada?.numero || ''}
                    onChange={(e) => {
                      if (e.target.value) aplicarRequisicaoValidada(e.target.value);
                    }}
                    style={{
                      flex: 1,
                      minWidth: '210px',
                      padding: '9px 11px',
                      background: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12.5px',
                    }}
                  >
                    <option value="">-- Selecionar requisição aberta ({requisicoesAbertas.length}) --</option>
                    {requisicoesAbertas.map((r) => (
                      <option key={r.id || r.numero} value={r.numero}>
                        {r.numero} • {r.placa || 'S/ Placa'} • {r.motorista || 'Motorista'} ({r.litros ? `${r.litros}L` : 'Completar'})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  placeholder="Ou digite o protocolo (ex: REQ-2026-0001)"
                  value={reqNumeroInput}
                  onChange={(e) => {
                    setReqNumeroInput(e.target.value.toUpperCase());
                    setReqValidada(null);
                    setReqErro('');
                  }}
                  style={{
                    flex: 1,
                    minWidth: '200px',
                    padding: '9px 11px',
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                  }}
                />
                <button
                  type="button"
                  onClick={() => aplicarRequisicaoValidada(reqNumeroInput)}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '12.5px',
                    cursor: 'pointer',
                  }}
                >
                  🔍 Validar Requisição
                </button>
              </div>
              {reqValidada && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#6ee7b7', fontWeight: 700 }}>
                  ✅ Requisição {reqValidada.numero} validada! Autorizada por: {reqValidada.autorizadoPor || 'Gestor'} • Placa: {reqValidada.placa || '—'}
                </div>
              )}
              {reqErro && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#fca5a5', fontWeight: 700 }}>
                  ❌ {reqErro}
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  📅 Data do Abastecimento: *
                </label>
                <input
                  type="date"
                  required
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  ⏰ Horário do Abastecimento: *
                </label>
                <input
                  type="time"
                  required
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  🚚 Placa do Caminhão: *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ex: ABC-1234 ou BRA2E19"
                  value={placa}
                  maxLength={10}
                  onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                  onBlur={() => setPlaca(formatarPlaca(placa))}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    letterSpacing: '1px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  ⏱️ Quilometragem Atual (KM): *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  placeholder="Ex: 145200"
                  value={km}
                  onChange={(e) => setKm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  👤 Nome do Motorista / Condutor: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Marcos Silva, Carlos Alberto..."
                  value={motorista}
                  onChange={(e) => setMotorista(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  👷 Nome do Colaborador que Abasteceu: *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Nome do operador"
                  value={colaborador}
                  onChange={(e) => setColaborador(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  ⛽ Quantidade Abastecida (Litros): *
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.1"
                  placeholder="Ex: 180.50"
                  value={litros}
                  onChange={(e) => setLitros(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '14px',
                    fontWeight: 700,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  🛢️ Tipo de Combustível / Insumo:
                </label>
                <select
                  value={tipoCombustivel}
                  onChange={(e) => setTipoCombustivel(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13.5px',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="Diesel S10">Diesel S10</option>
                  <option value="Diesel Comum">Diesel Comum</option>
                  <option value="Gasolina Comum">Gasolina Comum</option>
                  <option value="Gasolina Aditivada">Gasolina Aditivada</option>
                  <option value="Etanol">Etanol</option>
                  <option value="Arla 32">Arla 32 (Reagente)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📝 Observação / Finalidade do Abastecimento:
              </label>
              <input
                type="text"
                placeholder="Ex: Rota Filial 2 -> Centro de Distribuição, Tanque cheio, Manutenção..."
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13.5px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #1e293b' }}>
              <button
                type="button"
                className="btn-cancel"
                onClick={onClose}
                style={{
                  background: '#334155',
                  color: '#f8fafc',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '8px',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                  color: '#ffffff',
                  border: '1px solid #fbbf24',
                  padding: '10px 24px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)',
                }}
              >
                <span>⛽</span> Registrar Abastecimento
              </button>
            </div>
          </form>
        )}

        {/* Conteúdo da Aba 2: HISTÓRICO DE ABASTECIMENTOS */}
        {abaAtiva === 'historico' && (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {/* Barra de Filtro Rápido */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="🔍 Filtrar por Placa, Motorista, Colaborador ou Combustível..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') dispararAmpulhetaFiltro();
                }}
                style={{
                  flex: 1,
                  padding: '9px 14px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                }}
              />
              {termoBusca && (
                <button
                  type="button"
                  onClick={() => {
                    setTermoBusca('');
                    dispararAmpulhetaFiltro();
                  }}
                  style={{
                    background: '#334155',
                    color: '#94a3b8',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '9px 14px',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Tabela de Abastecimentos ou Animação da Ampulheta */}
            {filtrando ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '40px 20px',
                  background: '#111827',
                  borderRadius: '10px',
                  border: '1px solid #1e293b',
                  flex: 1,
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontSize: '44px',
                    animation: 'ampulhetaGirar 1.5s infinite ease-in-out',
                    marginBottom: '12px',
                    lineHeight: 1,
                  }}
                >
                  ⏳
                </div>
                <h4 style={{ margin: '0 0 6px 0', color: '#f8fafc', fontSize: '1rem', fontWeight: 800 }}>
                  Filtrando Histórico de Abastecimentos...
                </h4>
                <p style={{ margin: '0 0 16px 0', color: '#94a3b8', fontSize: '12px' }}>
                  Localizando veículos, condutores e registros na base...
                </p>
                <div
                  style={{
                    width: 'min(300px, 85%)',
                    height: '6px',
                    background: '#1e293b',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    marginBottom: '8px',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${progressoFiltro}%`,
                      background: 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)',
                      borderRadius: '999px',
                      transition: 'width 0.04s linear',
                    }}
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, fontFamily: 'monospace' }}>
                  {progressoFiltro}%
                </span>
              </div>
            ) : (
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'auto',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  background: '#111827',
                }}
              >
                <table style={{ width: '100%', minWidth: '1080px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '1px solid #334155' }}>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '135px', minWidth: '135px', whiteSpace: 'nowrap' }}>Data / Hora</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '95px', minWidth: '95px', whiteSpace: 'nowrap' }}>Placa</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '105px', minWidth: '105px', whiteSpace: 'nowrap' }}>KM Atual</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '130px', minWidth: '120px' }}>Motorista</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '130px', minWidth: '120px' }}>Abastecido Por</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '95px', minWidth: '95px', whiteSpace: 'nowrap' }}>Litros</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '120px', minWidth: '115px', whiteSpace: 'nowrap' }}>Combustível</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, minWidth: '130px' }}>Observação</th>
                      <th style={{ padding: '10px 12px', fontWeight: 700, width: '210px', minWidth: '210px', textAlign: 'center', whiteSpace: 'nowrap' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrosFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                          <div style={{ fontSize: '32px', marginBottom: '8px' }}>🚚</div>
                          Nenhum abastecimento encontrado no histórico.
                        </td>
                      </tr>
                    ) : (
                      registrosFiltrados.map((item) => (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom: '1px solid #1e293b',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          <td style={{ padding: '10px 12px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                            <strong>{item.data}</strong> <span style={{ color: '#64748b', fontSize: '11.5px' }}>{item.hora}</span>
                          </td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                background: 'rgba(56, 189, 248, 0.15)',
                                color: '#38bdf8',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontWeight: 800,
                                letterSpacing: '0.8px',
                                fontSize: '12px',
                              }}
                            >
                              {item.placa}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', color: '#f8fafc', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            {Number(item.km || 0).toLocaleString('pt-BR')} km
                          </td>
                          <td style={{ padding: '10px 12px', color: '#e2e8f0' }}>
                            {item.motorista}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#94a3b8' }}>
                            {item.colaborador}
                          </td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                background: 'rgba(245, 158, 11, 0.15)',
                                color: '#fbbf24',
                                border: '1px solid rgba(245, 158, 11, 0.3)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontWeight: 800,
                              }}
                            >
                              {item.litros} L
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', color: '#38bdf8', fontSize: '12px', whiteSpace: 'nowrap' }}>
                            {item.tipoCombustivel || 'Diesel S10'}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#94a3b8', fontSize: '12px', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.observacao}>
                            {item.observacao || '-'}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', whiteSpace: 'nowrap', width: '210px', minWidth: '210px' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose?.();
                                  if (onSucesso) onSucesso(item);
                                }}
                                style={{
                                  background: 'rgba(56, 189, 248, 0.12)',
                                  color: '#38bdf8',
                                  border: '1px solid rgba(56, 189, 248, 0.3)',
                                  padding: '5px 9px',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  whiteSpace: 'nowrap',
                                }}
                                title="Visualizar ou Imprimir Comprovante Oficial"
                              >
                                <span>📄</span> Comprovante
                              </button>

                              <button
                                type="button"
                                onClick={() => setModalExcluir({ isOpen: true, id: item.id, placa: item.placa, motorista: item.motorista })}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.12)',
                                  color: '#f87171',
                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                  padding: '5px 9px',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                }}
                                title="Excluir este registro"
                              >
                                🗑️ Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button
                type="button"
                className="btn-cancel"
                onClick={onClose}
                style={{
                  background: '#334155',
                  color: '#f8fafc',
                  border: 'none',
                  padding: '9px 20px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {/* Modal de Confirmação de Exclusão */}
        <ModalConfirmacaoSistema
          isOpen={modalExcluir.isOpen}
          onClose={() => setModalExcluir({ isOpen: false, id: null, placa: '', motorista: '' })}
          onConfirmar={handleConfirmarExclusao}
          titulo="Excluir Registro de Abastecimento"
          mensagem={`Deseja realmente excluir o abastecimento do veículo "${modalExcluir.placa}" (Motorista: ${modalExcluir.motorista})? Esta ação não pode ser desfeita.`}
          textoConfirmar="Sim, Excluir"
          textoCancelar="Cancelar"
          tipo="perigo"
        />

        {/* Modal Relatório de Abastecimento Integrado */}
        <ModalRelatorioAbastecimento
          isOpen={modalRelatorioAberto}
          filial={filial}
          onClose={() => setModalRelatorioAberto(false)}
          tanques={listarTanques(filial)}
          abastecimentos={registros}
          entradas={listarEntradas(filial)}
          aplicacoes={listarAplicacoesHerbicidas(filial)}
        />
      </div>
    </div>
  );
}
