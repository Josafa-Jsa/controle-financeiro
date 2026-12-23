// src/components/Modais/ModalLancarAtestado.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarAtestados,
  lancarAtestadoComFolhaPonto,
  excluirAtestado,
} from '../../services/recursosHumanosService';
import { gerarComprovanteAtestadoPDF } from '../../utils/gerarComprovanteAtestadoPDF';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

const MOTIVOS_PADRAO = [
  'Consulta Médica',
  'Exames Clínicos / Laboratoriais',
  'Repouso Médico por Doença',
  'Atendimento Odontológico',
  'Cirurgia / Pós-Operatório',
  'Acidente de Trabalho',
  'Acompanhamento Familiar / Filho',
  'Outro Motivo de Saúde',
];

export default function ModalLancarAtestado({
  isOpen,
  onClose,
  colaboradores = [],
  colaboradorInicial = null,
  onAtestadoSalvo,
  onAbrirInserirModalidade,
}) {
  const [abaAtiva, setAbaAtiva] = useState('formulario'); // 'formulario' | 'historico'
  const [atestados, setAtestados] = useState([]);
  const [buscaHistorico, setBuscaHistorico] = useState('');

  // Formulário State
  const [colaboradorId, setColaboradorId] = useState('');
  const [tipoAtestado, setTipoAtestado] = useState('DIAS'); // 'DIAS' | 'HORAS'

  // Para DIAS
  const hojeStr = new Date().toISOString().split('T')[0];
  const [dataInicio, setDataInicio] = useState(hojeStr);
  const [dataFim, setDataFim] = useState(hojeStr);

  // Para HORAS
  const [dataHoras, setDataHoras] = useState(hojeStr);
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFim, setHoraFim] = useState('12:00');

  // Dados Médicos
  const [motivo, setMotivo] = useState('Consulta Médica');
  const [cid, setCid] = useState('');
  const [medicoNome, setMedicoNome] = useState('');
  const [crmCro, setCrmCro] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [anexoNome, setAnexoNome] = useState('');
  const [anexoBase64, setAnexoBase64] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [modalConfirmacaoExcluir, setModalConfirmacaoExcluir] = useState({ isOpen: false, id: null, nome: '' });

  // Carregar histórico
  const carregarHistorico = () => {
    try {
      const lista = listarAtestados();
      setAtestados(lista || []);
    } catch (e) {
      console.error('Erro ao carregar histórico de atestados:', e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      carregarHistorico();
      if (colaboradorInicial?.id) {
        setColaboradorId(String(colaboradorInicial.id));
      } else if (colaboradores.length > 0 && !colaboradorId) {
        setColaboradorId(String(colaboradores[0].id));
      }
    }
  }, [isOpen, colaboradorInicial, colaboradores]);

  // Colaborador atualmente selecionado
  const colaboradorSelecionado = useMemo(() => {
    return colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null;
  }, [colaboradores, colaboradorId]);

  // Cálculo automático da quantidade de dias
  const diasCalculados = useMemo(() => {
    if (tipoAtestado !== 'DIAS' || !dataInicio || !dataFim) return 1;
    const ini = new Date(dataInicio + 'T00:00:00');
    const fim = new Date(dataFim + 'T00:00:00');
    if (fim < ini) return 0;
    const diffTime = fim.getTime() - ini.getTime();
    return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }, [tipoAtestado, dataInicio, dataFim]);

  // Cálculo automático de horas abonadas
  const horasCalculadas = useMemo(() => {
    if (tipoAtestado !== 'HORAS' || !horaInicio || !horaFim) return '00h00';
    const [h1, m1] = horaInicio.split(':').map(Number);
    const [h2, m2] = horaFim.split(':').map(Number);
    const min1 = h1 * 60 + m1;
    const min2 = h2 * 60 + m2;
    const diff = Math.max(0, min2 - min1);
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
  }, [tipoAtestado, horaInicio, horaFim]);

  // Handler de upload de comprovante
  const handleUploadAnexo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnexoNome(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setAnexoBase64(event.target.result);
      toast.info(`Comprovante "${file.name}" anexado!`);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoverAnexo = () => {
    setAnexoNome('');
    setAnexoBase64('');
  };

  // Submissão
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!colaboradorSelecionado) {
      toast.warn('Por favor, selecione um colaborador.');
      return;
    }

    if (tipoAtestado === 'DIAS') {
      if (!dataInicio) {
        toast.warn('Informe a data de início do atestado.');
        return;
      }
      if (diasCalculados <= 0) {
        toast.error('A data final não pode ser anterior à data de início.');
        return;
      }
    } else {
      if (!dataHoras) {
        toast.warn('Informe a data do atendimento.');
        return;
      }
      if (!horaInicio || !horaFim) {
        toast.warn('Informe o horário inicial e final do atendimento.');
        return;
      }
    }

    setSalvando(true);
    try {
      const payload = {
        colaboradorId: String(colaboradorSelecionado.id),
        colaboradorNome: colaboradorSelecionado.nome,
        colaboradorMatricula: colaboradorSelecionado.matricula || '',
        colaboradorCpf: colaboradorSelecionado.cpf || '',
        colaboradorCargo: colaboradorSelecionado.cargo || '',
        colaboradorFuncao: colaboradorSelecionado.funcao || '',
        colaboradorSetor: colaboradorSelecionado.setor || '',
        fazenda: colaboradorSelecionado.fazenda || colaboradorSelecionado.filial || 'Fazenda Triunfo',
        tipoAtestado,
        dataInicio: tipoAtestado === 'DIAS' ? dataInicio : dataHoras,
        dataFim: tipoAtestado === 'DIAS' ? dataFim : dataHoras,
        data: tipoAtestado === 'HORAS' ? dataHoras : dataInicio,
        diasQtd: tipoAtestado === 'DIAS' ? diasCalculados : 0,
        horaInicio: tipoAtestado === 'HORAS' ? horaInicio : '',
        horaFim: tipoAtestado === 'HORAS' ? horaFim : '',
        horasAbonadas: tipoAtestado === 'HORAS' ? horasCalculadas : '',
        motivo,
        cid: cid.trim().toUpperCase(),
        medicoNome: medicoNome.trim(),
        crmCro: crmCro.trim(),
        instituicao: instituicao.trim(),
        observacoes: observacoes.trim(),
        comprovanteNome: anexoNome,
        comprovanteBase64: anexoBase64,
      };

      const atestadoSalvo = lancarAtestadoComFolhaPonto(payload);
      toast.success(
        `Atestado de ${colaboradorSelecionado.nome} lançado e sincronizado na Folha de Ponto!`
      );

      carregarHistorico();

      if (onAtestadoSalvo) {
        onAtestadoSalvo(atestadoSalvo);
      }

      setCid('');
      setMedicoNome('');
      setCrmCro('');
      setInstituicao('');
      setObservacoes('');
      setAnexoNome('');
      setAnexoBase64('');
      setAbaAtiva('historico');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao lançar atestado: ' + (err.message || 'Erro'));
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = (id, nome) => {
    setModalConfirmacaoExcluir({ isOpen: true, id, nome });
    return;
  };

  const handleConfirmarExclusaoAtestado = () => {
    const { id } = modalConfirmacaoExcluir;
    if (!id) return;
    try {
      excluirAtestado(id);
      toast.success('Atestado excluído do histórico com sucesso!');
      carregarHistorico();
    } catch (err) {
      toast.error('Erro ao excluir: ' + (err.message || 'Erro'));
    } finally {
      setModalConfirmacaoExcluir({ isOpen: false, id: null, nome: '' });
    }
  };

  const _unused = () => {
    try {
      excluirAtestado(id);
      toast.success('Atestado excluído do histórico com sucesso!');
      carregarHistorico();
    } catch (err) {
      toast.error('Erro ao excluir: ' + (err.message || 'Erro'));
    }
  };

  const handleImprimirRecibo = async (att) => {
    try {
      await gerarComprovanteAtestadoPDF(att);
      toast.success('Comprovante de entrega de atestado gerado em PDF!');
    } catch (err) {
      toast.error('Erro ao gerar comprovante: ' + (err.message || 'Erro'));
    }
  };

  // Filtro de histórico
  const historicoFiltrado = useMemo(() => {
    if (!buscaHistorico.trim()) return atestados || [];
    const t = buscaHistorico.toLowerCase();
    return (atestados || []).filter(
      (a) =>
        (a.colaboradorNome && a.colaboradorNome.toLowerCase().includes(t)) ||
        (a.colaboradorMatricula && String(a.colaboradorMatricula).toLowerCase().includes(t)) ||
        (a.cid && a.cid.toLowerCase().includes(t)) ||
        (a.motivo && a.motivo.toLowerCase().includes(t)) ||
        (a.medicoNome && a.medicoNome.toLowerCase().includes(t))
    );
  }, [atestados, buscaHistorico]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        zIndex: 999999,
        alignItems: 'flex-start',
        paddingTop: '10px',
        paddingBottom: '10px',
        overflowY: 'auto',
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
      }}
    >
      <div
        className="modal-card modal-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1540px',
          width: 'min(1540px, 98vw)',
          maxHeight: 'calc(100vh - 20px)',
          display: 'flex',
          flexDirection: 'column',
          background: '#0b1120',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          boxShadow: '0 30px 70px -15px rgba(0, 0, 0, 0.9), 0 0 35px rgba(124, 58, 237, 0.25)',
          padding: 0,
          margin: '0 auto',
          overflow: 'hidden',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {/* CABEÇALHO ESPAÇOSO NO TOPO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
            padding: '14px 24px',
            borderBottom: '1px solid #312e81',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span style={{ fontSize: '30px' }}>🩺</span>
            <div>
              <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '19px', fontWeight: 800, letterSpacing: '0.2px' }}>
                Lançar / Inserir Atestado Médico
              </h2>
              <span style={{ color: '#a5b4fc', fontSize: '12.5px', fontWeight: 500 }}>
                Abono Legal CLT • Sincronização Automática com a Folha de Ponto
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {onAbrirInserirModalidade && (
              <button
                type="button"
                onClick={() => onAbrirInserirModalidade(colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null)}
                title="Inserir Modalidade Trabalhista (Advertência, Suspensão, etc.)"
                style={{
                  background: 'rgba(225, 29, 72, 0.2)',
                  border: '1px solid #e11d48',
                  color: '#fda4af',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>⚖️</span> Inserir Modalidade
              </button>
            )}
            {/* Toggle Abas */}
            <div style={{ display: 'flex', background: '#0f172a', padding: '3px', borderRadius: '10px', border: '1px solid #334155' }}>
              <button
                type="button"
                onClick={() => setAbaAtiva('formulario')}
                style={{
                  background: abaAtiva === 'formulario' ? '#7c3aed' : 'transparent',
                  color: abaAtiva === 'formulario' ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  borderRadius: '7px',
                  padding: '6px 16px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                📝 Lançamento
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('historico')}
                style={{
                  background: abaAtiva === 'historico' ? '#7c3aed' : 'transparent',
                  color: abaAtiva === 'historico' ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  borderRadius: '7px',
                  padding: '6px 16px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                📋 Registrados ({atestados.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(0, 0, 0, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#94a3b8',
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '17px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => (e.target.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.target.style.color = '#94a3b8')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* CORPO DO MODAL - AMPLO, CONFORTÁVEL E ADAPTÁVEL */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '18px 24px',
            background: '#090e1a',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {abaAtiva === 'formulario' ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* GRID 2 COLUNAS AMPLO */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(560px, 1fr))',
                  gap: '16px',
                  alignItems: 'stretch',
                }}
              >
                {/* COLUNA ESQUERDA: COLABORADOR, PERÍODO E FORMATO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* 1. SELEÇÃO DO COLABORADOR */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label style={{ fontSize: '13.5px', color: '#f1f5f9', fontWeight: 700 }}>
                        👤 Selecionar Colaborador *
                      </label>
                      {colaboradorSelecionado && (
                        <span style={{ fontSize: '12px', color: '#a78bfa', fontWeight: 700, background: 'rgba(124, 58, 237, 0.18)', padding: '3px 10px', borderRadius: '6px' }}>
                          Fazenda: {colaboradorSelecionado.fazenda || colaboradorSelecionado.filial || 'Fazenda Triunfo'}
                        </span>
                      )}
                    </div>

                    <select
                      value={colaboradorId}
                      onChange={(e) => setColaboradorId(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#0f172a',
                        border: '1px solid #334155',
                        color: '#f8fafc',
                        fontSize: '13.5px',
                        fontWeight: 600,
                      }}
                    >
                      <option value="">-- Escolha o colaborador para abonar --</option>
                      {colaboradores.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome} (Matrícula: #{c.matricula || '---'} • {c.cargo || c.funcao || 'Operacional'})
                        </option>
                      ))}
                    </select>

                    {colaboradorSelecionado && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '12px',
                          marginTop: '10px',
                          padding: '8px 14px',
                          background: 'rgba(30, 41, 59, 0.6)',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#cbd5e1',
                        }}
                      >
                        <span><strong>CPF:</strong> {colaboradorSelecionado.cpf || '---'}</span>
                        <span>•</span>
                        <span><strong>Setor:</strong> {colaboradorSelecionado.setor || 'Geral'}</span>
                        <span>•</span>
                        <span><strong>Cargo:</strong> {colaboradorSelecionado.cargo || '---'}</span>
                        <span>•</span>
                        <span><strong>Turno:</strong> {colaboradorSelecionado.turno || 'Padrão 8h (Escala 5x2)'}</span>
                      </div>
                    )}
                  </div>

                  {/* 2. TIPO DE ATESTADO (DIAS VS HORAS) */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                      flex: 1,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <label style={{ fontSize: '13.5px', color: '#f1f5f9', fontWeight: 700 }}>
                        ⏱️ Formato de Afastamento / Abono *
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setTipoAtestado('DIAS')}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            border: tipoAtestado === 'DIAS' ? '2px solid #8b5cf6' : '1px solid #334155',
                            background: tipoAtestado === 'DIAS' ? '#7c3aed' : '#0f172a',
                            color: '#ffffff',
                            transition: 'all 0.2s',
                          }}
                        >
                          📅 Dia(s) Completo(s)
                        </button>
                        <button
                          type="button"
                          onClick={() => setTipoAtestado('HORAS')}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            border: tipoAtestado === 'HORAS' ? '2px solid #8b5cf6' : '1px solid #334155',
                            background: tipoAtestado === 'HORAS' ? '#7c3aed' : '#0f172a',
                            color: '#ffffff',
                            transition: 'all 0.2s',
                          }}
                        >
                          ⌛ Declaração de Horas
                        </button>
                      </div>
                    </div>

                    {/* CAMPOS CONFORME O TIPO */}
                    {tipoAtestado === 'DIAS' ? (
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr', gap: '12px', alignItems: 'end' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Data Início *
                          </label>
                          <input
                            type="date"
                            value={dataInicio}
                            onChange={(e) => {
                              setDataInicio(e.target.value);
                              if (e.target.value > dataFim) setDataFim(e.target.value);
                            }}
                            required
                            style={{
                              width: '100%',
                              padding: '9px 12px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '13.5px',
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Data Término *
                          </label>
                          <input
                            type="date"
                            value={dataFim}
                            onChange={(e) => setDataFim(e.target.value)}
                            required
                            style={{
                              width: '100%',
                              padding: '9px 12px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '13.5px',
                            }}
                          />
                        </div>

                        <div
                          style={{
                            background: 'rgba(124, 58, 237, 0.18)',
                            border: '1px solid #7c3aed',
                            borderRadius: '8px',
                            padding: '8px 12px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ fontSize: '11px', color: '#c4b5fd', fontWeight: 600 }}>Afastamento Total:</span>
                          <span style={{ fontSize: '15px', color: '#ffffff', fontWeight: 800 }}>
                            {diasCalculados} dia{diasCalculados > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr 1fr', gap: '10px', alignItems: 'end' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Data Atendimento *
                          </label>
                          <input
                            type="date"
                            value={dataHoras}
                            onChange={(e) => setDataHoras(e.target.value)}
                            required
                            style={{
                              width: '100%',
                              padding: '9px 10px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '13.5px',
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Início (Saída) *
                          </label>
                          <input
                            type="time"
                            value={horaInicio}
                            onChange={(e) => setHoraInicio(e.target.value)}
                            required
                            style={{
                              width: '100%',
                              padding: '9px 8px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '13.5px',
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Fim (Retorno) *
                          </label>
                          <input
                            type="time"
                            value={horaFim}
                            onChange={(e) => setHoraFim(e.target.value)}
                            required
                            style={{
                              width: '100%',
                              padding: '9px 8px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              color: '#f8fafc',
                              fontSize: '13.5px',
                            }}
                          />
                        </div>

                        <div
                          style={{
                            background: 'rgba(14, 165, 233, 0.18)',
                            border: '1px solid #0284c7',
                            borderRadius: '8px',
                            padding: '8px 10px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ fontSize: '11px', color: '#7dd3fc', fontWeight: 600 }}>Horas:</span>
                          <span style={{ fontSize: '14.5px', color: '#ffffff', fontWeight: 800 }}>{horasCalculadas}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. ANEXO E OBSERVAÇÕES RH */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '14px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          📎 Anexar Foto / Comprovante (Opcional)
                        </label>
                        {anexoNome ? (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              background: '#0f172a',
                              border: '1px solid #334155',
                              borderRadius: '8px',
                              padding: '8px 12px',
                            }}
                          >
                            <span style={{ fontSize: '12.5px', color: '#38bdf8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              📄 {anexoNome}
                            </span>
                            <button
                              type="button"
                              onClick={handleRemoverAnexo}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#f87171',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: 700,
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={handleUploadAnexo}
                            style={{
                              width: '100%',
                              padding: '8px 10px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px dashed #475569',
                              color: '#94a3b8',
                              fontSize: '12px',
                            }}
                          />
                        )}
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Observações Adicionais do RH
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Entregue dentro do prazo regulamentar..."
                          value={observacoes}
                          onChange={(e) => setObservacoes(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '13px',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* COLUNA DIREITA: DADOS MÉDICOS, BANNER E BOTÕES DE AÇÃO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* 4. DADOS MÉDICOS & LEGAIS */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                      flex: 1,
                    }}
                  >
                    <h4 style={{ margin: '0 0 12px 0', color: '#a78bfa', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      🏥 Informações Clínicas & Documentais
                    </h4>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Motivo / Categoria de Atendimento
                        </label>
                        <select
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '13px',
                          }}
                        >
                          {MOTIVOS_PADRAO.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Código CID-10 (Opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: J06, M54.5..."
                          value={cid}
                          onChange={(e) => setCid(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '13px',
                            textTransform: 'uppercase',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '12px', marginTop: '10px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Médico / Profissional de Saúde
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Dr. Roberto Alencar"
                          value={medicoNome}
                          onChange={(e) => setMedicoNome(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '13px',
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          CRM / CRO / Registro
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: CRM-MT 12345"
                          value={crmCro}
                          onChange={(e) => setCrmCro(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid #334155',
                            color: '#f8fafc',
                            fontSize: '13px',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ marginTop: '10px' }}>
                      <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                        Estabelecimento de Saúde / Hospital / Clínica
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Hospital Regional, Unidade Básica de Saúde Central..."
                        value={instituicao}
                        onChange={(e) => setInstituicao(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          color: '#f8fafc',
                          fontSize: '13px',
                        }}
                      />
                    </div>
                  </div>

                  {/* 5. BANNER DE SINCRONIZAÇÃO */}
                  <div
                    style={{
                      background: 'rgba(124, 58, 237, 0.12)',
                      border: '1px solid rgba(124, 58, 237, 0.35)',
                      borderRadius: '10px',
                      padding: '10px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <span style={{ fontSize: '22px' }}>⚡</span>
                    <span style={{ fontSize: '12px', color: '#c4b5fd', lineHeight: '1.4' }}>
                      <strong>Sincronização Automática:</strong> Atualiza instantaneamente a <strong>Folha de Ponto</strong> do período com o abono legal CLT correspondente.
                    </span>
                  </div>

                  {/* 6. BOTÕES DE AÇÃO */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button
                      type="button"
                      onClick={onClose}
                      style={{
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#94a3b8',
                        padding: '10px 22px',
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
                      disabled={salvando}
                      style={{
                        background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                        border: '1px solid #a78bfa',
                        color: '#ffffff',
                        padding: '10px 28px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: salvando ? 'not-allowed' : 'pointer',
                        boxShadow: '0 4px 16px rgba(124, 58, 237, 0.45)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>🏥</span> {salvando ? 'Gravando...' : 'Lançar Atestado na Folha Ponto'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          ) : (
            /* ABA HISTÓRICO DE ATESTADOS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Filtrar atestado por colaborador, CID, motivo..."
                  value={buscaHistorico}
                  onChange={(e) => setBuscaHistorico(e.target.value)}
                  style={{
                    width: '360px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: '#131b2e',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                />

                <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                  Total: <strong>{historicoFiltrado.length}</strong> registro(s)
                </span>
              </div>

              {historicoFiltrado.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                  <span style={{ fontSize: '38px', display: 'block', marginBottom: '8px' }}>📂</span>
                  Nenhum atestado médico registrado até o momento.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {historicoFiltrado.map((att) => (
                    <div
                      key={att.id}
                      style={{
                        background: '#131b2e',
                        border: '1px solid #1e293b',
                        borderRadius: '10px',
                        padding: '12px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '10px',
                            background: att.tipoAtestado === 'DIAS' ? 'rgba(124, 58, 237, 0.2)' : 'rgba(14, 165, 233, 0.2)',
                            color: att.tipoAtestado === 'DIAS' ? '#c4b5fd' : '#7dd3fc',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '20px',
                          }}
                        >
                          {att.tipoAtestado === 'DIAS' ? '📅' : '⏱️'}
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '14px' }}>
                              {att.colaboradorNome}
                            </span>
                            <span style={{ fontSize: '11.5px', color: '#94a3b8', background: '#1e293b', padding: '2px 8px', borderRadius: '4px' }}>
                              Matrícula: #{att.colaboradorMatricula || '---'}
                            </span>
                            <span
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '4px',
                                background: att.tipoAtestado === 'DIAS' ? 'rgba(124, 58, 237, 0.25)' : 'rgba(2, 132, 199, 0.25)',
                                color: att.tipoAtestado === 'DIAS' ? '#c4b5fd' : '#38bdf8',
                              }}
                            >
                              {att.tipoAtestado === 'DIAS' ? `${att.diasQtd || 1} dia(s)` : `${att.horasAbonadas || 'Horas'}`}
                            </span>
                          </div>

                          <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '3px' }}>
                            <span>
                              <strong>Período:</strong>{' '}
                              {att.tipoAtestado === 'DIAS'
                                ? `${new Date(att.dataInicio + 'T00:00:00').toLocaleDateString('pt-BR')} até ${new Date(att.dataFim + 'T00:00:00').toLocaleDateString('pt-BR')}`
                                : `${new Date(att.data + 'T00:00:00').toLocaleDateString('pt-BR')} (${att.horaInicio} às ${att.horaFim})`}
                            </span>
                            {att.cid && (
                              <span style={{ marginLeft: '10px', color: '#a78bfa' }}>
                                <strong>CID:</strong> {att.cid}
                              </span>
                            )}
                            {att.motivo && (
                              <span style={{ marginLeft: '10px', color: '#94a3b8' }}>
                                • {att.motivo}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleImprimirRecibo(att)}
                          title="Imprimir Comprovante Oficial de Atestado em PDF"
                          style={{
                            background: 'rgba(2, 132, 199, 0.15)',
                            border: '1px solid #0284c7',
                            color: '#38bdf8',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <span>📄</span> PDF
                        </button>

                        <button
                          type="button"
                          onClick={() => handleExcluir(att.id, att.colaboradorNome)}
                          title="Excluir Atestado do Histórico"
                          style={{
                            background: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.4)',
                            color: '#f87171',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Modal de Confirmação do Sistema */}
    <ModalConfirmacaoSistema
      isOpen={modalConfirmacaoExcluir.isOpen}
      onClose={() => setModalConfirmacaoExcluir({ isOpen: false, id: null, nome: '' })}
      onConfirmar={handleConfirmarExclusaoAtestado}
      titulo="Excluir Registro de Atestado"
      mensagem={`Tem certeza que deseja excluir o registro de atestado de "${modalConfirmacaoExcluir.nome}"? Esta ação removerá o lançamento do histórico.`}
      textoConfirmar="Sim, Excluir"
      textoCancelar="Cancelar"
      tipo="perigo"
    />
  </ModalPortal>
);
}
