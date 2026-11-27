// src/components/Modais/ModalInserirModalidade.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarModalidades,
  salvarModalidade,
  excluirModalidade,
} from '../../services/recursosHumanosService';
import { gerarDocumentoModalidadePDF } from '../../utils/gerarDocumentoModalidadePDF';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import '../../components/Visual Geral do Sistema/modal.css';

const MOTIVOS_ADVERTENCIA = [
  'Desídia / Atrasos ou Faltas Injustificadas Reiteradas (Art. 482, "e" CLT)',
  'Insubordinação ou Indisciplina (Art. 482, "h" CLT)',
  'Não Uso ou Uso Inadequado de EPI / Normas de Segurança (Art. 158 CLT)',
  'Desatenção ou Negligência na Execução de Atividades Operacionais',
  'Uso Indevido de Celular / Aparelhos Eletrônicos em Horário de Trabalho',
  'Conduta Incompatível com o Ambiente de Trabalho / Trato com Colegas',
  'Descumprimento do Regulamento Interno da Empresa',
  'Outro Motivo Disciplinar',
];

const MOTIVOS_SUSPENSAO = [
  'Reincidência em Faltas Disciplinares Já Advertidas Anteriormente',
  'Insubordinação Grave ou Recusa Formal de Cumprimento de Ordem Legítima',
  'Ato Lesivo à Disciplina ou Normas Rígidas de Segurança Operacional',
  'Abandono Momentâneo do Posto de Trabalho com Risco Operacional',
  'Altercação ou Discussão Acintosa no Ambiente de Trabalho',
  'Outra Falta Disciplinar Grave',
];

const TIPOS_AVISO_PREVIO = [
  'Aviso Prévio Trabalhado (Iniciativa do Empregador)',
  'Aviso Prévio Trabalhado (Iniciativa do Empregado / Pedido)',
  'Aviso Prévio Indenizado (Iniciativa do Empregador)',
  'Aviso Prévio Indenizado (Descontado pelo Empregador)',
];

const OPCOES_REDUCAO_JORNADA = [
  'Redução de 2 (duas) horas diárias na jornada de trabalho (Art. 488 CLT)',
  'Dispensa de trabalho durante 7 (sete) dias corridos finais (Art. 488, Parágrafo Único CLT)',
  'Não aplicável (Aviso Prévio Indenizado / Pedido de Demissão)',
];

const TIPOS_DESLIGAMENTO = [
  'Demissão Sem Justa Causa (Iniciativa da Empresa)',
  'Demissão Com Justa Causa (Art. 482 da CLT)',
  'Pedido de Demissão (Iniciativa do Colaborador)',
  'Rescisão por Acordo entre as Partes (Art. 484-A da CLT)',
  'Término de Contrato de Trabalho por Prazo Determinado / Experiência',
  'Rescisão Indireta do Contrato (Art. 483 da CLT)',
];

export default function ModalInserirModalidade({
  isOpen,
  onClose,
  colaboradores = [],
  colaboradorInicial = null,
  onModalidadeSalva,
  onAbrirLancarAtestado,
}) {
  const [abaAtiva, setAbaAtiva] = useState('formulario'); // 'formulario' | 'historico'
  const [modalidadesHistorico, setModalidadesHistorico] = useState([]);
  const [buscaHistorico, setBuscaHistorico] = useState('');

  // 1. Colaborador Selecionado
  const [colaboradorId, setColaboradorId] = useState('');

  // 2. Modalidade Selecionada ('ADVERTENCIA' | 'SUSPENSAO' | 'AVISO_PREVIO' | 'DESLIGAMENTO')
  const [modalidade, setModalidade] = useState('ADVERTENCIA');

  // 3. Campos Específicos de Advertência
  const hojeStr = new Date().toISOString().split('T')[0];
  const [tipoAdvertencia, setTipoAdvertencia] = useState('Advertência Escrita');
  const [motivoAdvertencia, setMotivoAdvertencia] = useState(MOTIVOS_ADVERTENCIA[0]);
  const [dataEventoAdvertencia, setDataEventoAdvertencia] = useState(hojeStr);

  // 4. Campos Específicos de Suspensão
  const [diasSuspensao, setDiasSuspensao] = useState(1);
  const [dataInicioSuspensao, setDataInicioSuspensao] = useState(hojeStr);
  const [dataRetornoSuspensao, setDataRetornoSuspensao] = useState(hojeStr);
  const [motivoSuspensao, setMotivoSuspensao] = useState(MOTIVOS_SUSPENSAO[0]);

  // 5. Campos Específicos de Aviso Prévio
  const [tipoAviso, setTipoAviso] = useState(TIPOS_AVISO_PREVIO[0]);
  const [dataNotificacaoAviso, setDataNotificacaoAviso] = useState(hojeStr);
  const [dataInicioAviso, setDataInicioAviso] = useState(hojeStr);
  const [dataFimAviso, setDataFimAviso] = useState(hojeStr);
  const [diasAviso, setDiasAviso] = useState(30);
  const [opcaoReducao, setOpcaoReducao] = useState(OPCOES_REDUCAO_JORNADA[0]);

  // 6. Campos Específicos de Desligamento
  const [tipoDesligamento, setTipoDesligamento] = useState(TIPOS_DESLIGAMENTO[0]);
  const [dataDesligamento, setDataDesligamento] = useState(hojeStr);
  const [motivoDesligamento, setMotivoDesligamento] = useState('Rescisão de contrato de trabalho por iniciativa da empresa.');

  // 7. Descrição e Testemunhas
  const [descricao, setDescricao] = useState('');
  const [testemunha1, setTestemunha1] = useState('');
  const [testemunha2, setTestemunha2] = useState('');
  const [anexoNome, setAnexoNome] = useState('');
  const [anexoBase64, setAnexoBase64] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [modalConfirmacaoExcluir, setModalConfirmacaoExcluir] = useState({ isOpen: false, id: null, nome: '' });

  const carregarHistorico = () => {
    try {
      const lista = listarModalidades();
      setModalidadesHistorico(lista || []);
    } catch (e) {
      console.error('Erro ao carregar histórico de modalidades:', e);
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

  // Colaborador atual
  const colaboradorSelecionado = useMemo(() => {
    return colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null;
  }, [colaboradores, colaboradorId]);

  // Auto-cálculo da data de retorno da suspensão
  useEffect(() => {
    if (modalidade === 'SUSPENSAO' && dataInicioSuspensao && diasSuspensao > 0) {
      const d = new Date(dataInicioSuspensao + 'T00:00:00');
      d.setDate(d.getDate() + parseInt(diasSuspensao, 10));
      setDataRetornoSuspensao(d.toISOString().split('T')[0]);
    }
  }, [modalidade, dataInicioSuspensao, diasSuspensao]);

  // Auto-cálculo da data final do aviso prévio (padrão 30 dias)
  useEffect(() => {
    if (modalidade === 'AVISO_PREVIO' && dataInicioAviso && diasAviso > 0) {
      const d = new Date(dataInicioAviso + 'T00:00:00');
      d.setDate(d.getDate() + parseInt(diasAviso, 10));
      setDataFimAviso(d.toISOString().split('T')[0]);
    }
  }, [modalidade, dataInicioAviso, diasAviso]);

  // Upload anexo
  const handleUploadAnexo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnexoNome(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setAnexoBase64(event.target.result);
      toast.info(`Anexo "${file.name}" carregado!`);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoverAnexo = () => {
    setAnexoNome('');
    setAnexoBase64('');
  };

  // Submit
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!colaboradorSelecionado) {
      toast.warn('Por favor, selecione um colaborador.');
      return;
    }

    if (!descricao.trim()) {
      toast.warn('Por favor, descreva os fatos e motivos desta ocorrência.');
      return;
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
        modalidade,
        tipoAdvertencia: modalidade === 'ADVERTENCIA' ? tipoAdvertencia : '',
        motivo:
          modalidade === 'ADVERTENCIA'
            ? motivoAdvertencia
            : modalidade === 'SUSPENSAO'
            ? motivoSuspensao
            : modalidade === 'AVISO_PREVIO'
            ? tipoAviso
            : motivoDesligamento,
        dataEvento:
          modalidade === 'ADVERTENCIA'
            ? dataEventoAdvertencia
            : modalidade === 'SUSPENSAO'
            ? dataInicioSuspensao
            : modalidade === 'AVISO_PREVIO'
            ? dataNotificacaoAviso
            : dataDesligamento,
        fundamentacaoCLT:
          modalidade === 'ADVERTENCIA'
            ? 'Artigo 482 da CLT / Regulamento Interno'
            : modalidade === 'SUSPENSAO'
            ? 'Artigo 474 e 482 da CLT'
            : modalidade === 'AVISO_PREVIO'
            ? 'Lei nº 12.506/2011 e Artigo 487 da CLT'
            : 'Consolidação das Leis do Trabalho (CLT)',
        diasSuspensao: modalidade === 'SUSPENSAO' ? parseInt(diasSuspensao, 10) : 0,
        dataInicio: modalidade === 'SUSPENSAO' ? dataInicioSuspensao : '',
        dataFim: modalidade === 'SUSPENSAO' ? dataRetornoSuspensao : '',
        dataRetorno: modalidade === 'SUSPENSAO' ? dataRetornoSuspensao : '',
        tipoAviso: modalidade === 'AVISO_PREVIO' ? tipoAviso : '',
        dataNotificacao: modalidade === 'AVISO_PREVIO' ? dataNotificacaoAviso : '',
        dataInicioAviso: modalidade === 'AVISO_PREVIO' ? dataInicioAviso : '',
        dataFimAviso: modalidade === 'AVISO_PREVIO' ? dataFimAviso : '',
        diasAviso: modalidade === 'AVISO_PREVIO' ? parseInt(diasAviso, 10) : 0,
        opcaoReducao: modalidade === 'AVISO_PREVIO' ? opcaoReducao : '',
        tipoDesligamento: modalidade === 'DESLIGAMENTO' ? tipoDesligamento : '',
        dataDesligamento: modalidade === 'DESLIGAMENTO' ? dataDesligamento : '',
        descricao: descricao.trim(),
        testemunha1: testemunha1.trim(),
        testemunha2: testemunha2.trim(),
        comprovanteNome: anexoNome,
        comprovanteBase64: anexoBase64,
      };

      const salvo = salvarModalidade(payload);
      toast.success(
        `Modalidade "${modalidade}" registrada com sucesso para ${colaboradorSelecionado.nome}!`
      );

      carregarHistorico();

      if (onModalidadeSalva) {
        onModalidadeSalva(salvo);
      }

      setDescricao('');
      setAnexoNome('');
      setAnexoBase64('');
      setAbaAtiva('historico');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao registrar modalidade: ' + (err.message || 'Erro'));
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluir = (id, nome) => {
    setModalConfirmacaoExcluir({ isOpen: true, id, nome });
    return;
  };

  const handleConfirmarExclusaoModalidade = () => {
    const { id } = modalConfirmacaoExcluir;
    if (!id) return;
    try {
      excluirModalidade(id);
      toast.success('Modalidade excluída com sucesso!');
      carregarHistorico();
    } catch (err) {
      toast.error('Erro ao excluir: ' + (err.message || 'Erro'));
    } finally {
      setModalConfirmacaoExcluir({ isOpen: false, id: null, nome: '' });
    }
  };

  const _unused = () => {
    try {
      excluirModalidade(id);
      toast.success('Modalidade excluída com sucesso!');
      carregarHistorico();
    } catch (err) {
      toast.error('Erro ao excluir: ' + (err.message || 'Erro'));
    }
  };

  const handleImprimirDoc = (mod) => {
    try {
      gerarDocumentoModalidadePDF(mod);
      toast.success('Termo / Documento oficial gerado em PDF com sucesso!');
    } catch (err) {
      toast.error('Erro ao gerar documento PDF: ' + (err.message || 'Erro'));
    }
  };

  // Filtro do histórico
  const historicoFiltrado = useMemo(() => {
    if (!buscaHistorico.trim()) return modalidadesHistorico || [];
    const t = buscaHistorico.toLowerCase();
    return (modalidadesHistorico || []).filter(
      (m) =>
        (m.colaboradorNome && m.colaboradorNome.toLowerCase().includes(t)) ||
        (m.colaboradorMatricula && String(m.colaboradorMatricula).toLowerCase().includes(t)) ||
        (m.modalidade && m.modalidade.toLowerCase().includes(t)) ||
        (m.motivo && m.motivo.toLowerCase().includes(t))
    );
  }, [modalidadesHistorico, buscaHistorico]);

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
          boxShadow: '0 30px 70px -15px rgba(0, 0, 0, 0.9), 0 0 35px rgba(225, 29, 72, 0.25)',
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
            background: 'linear-gradient(135deg, #3f0d19 0%, #1e1b4b 50%, #0f172a 100%)',
            padding: '14px 24px',
            borderBottom: '1px solid #4c0519',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span style={{ fontSize: '30px' }}>⚖️</span>
            <div>
              <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '19px', fontWeight: 800, letterSpacing: '0.2px' }}>
                Inserir Modalidade Trabalhista & Disciplinar
              </h2>
              <span style={{ color: '#fda4af', fontSize: '12.5px', fontWeight: 500 }}>
                Advertência • Suspensão • Aviso Prévio • Desligamento
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {onAbrirLancarAtestado && (
              <button
                type="button"
                onClick={() => onAbrirLancarAtestado(colaboradores.find((c) => String(c.id) === String(colaboradorId)) || null)}
                title="Lançar / Inserir Atestado Médico"
                style={{
                  background: 'rgba(124, 58, 237, 0.2)',
                  border: '1px solid #7c3aed',
                  color: '#c4b5fd',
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
                <span>🩺</span> Lançar Atestado
              </button>
            )}
            {/* Toggle Abas */}
            <div style={{ display: 'flex', background: '#0f172a', padding: '3px', borderRadius: '10px', border: '1px solid #334155' }}>
              <button
                type="button"
                onClick={() => setAbaAtiva('formulario')}
                style={{
                  background: abaAtiva === 'formulario' ? '#e11d48' : 'transparent',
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
                📝 Lançar Medida
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('historico')}
                style={{
                  background: abaAtiva === 'historico' ? '#e11d48' : 'transparent',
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
                📋 Registros ({modalidadesHistorico.length})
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
                {/* COLUNA ESQUERDA: COLABORADOR, ESCOLHA DA MODALIDADE E PARÂMETROS */}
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
                        <span style={{ fontSize: '12px', color: '#fb7185', fontWeight: 700, background: 'rgba(225, 29, 72, 0.18)', padding: '3px 10px', borderRadius: '6px' }}>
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
                      <option value="">-- Selecione o colaborador para aplicar a modalidade --</option>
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
                        <span><strong>Status:</strong> {colaboradorSelecionado.status || 'Ativo'}</span>
                      </div>
                    )}
                  </div>

                  {/* 2. SELEÇÃO DA MODALIDADE (4 BOTÕES PILLS) */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                    }}
                  >
                    <label style={{ fontSize: '13.5px', color: '#f1f5f9', fontWeight: 700, display: 'block', marginBottom: '10px' }}>
                      ⚖️ Escolha a Modalidade *
                    </label>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setModalidade('ADVERTENCIA')}
                        style={{
                          padding: '10px 6px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          border: modalidade === 'ADVERTENCIA' ? '2px solid #f59e0b' : '1px solid #334155',
                          background: modalidade === 'ADVERTENCIA' ? 'rgba(245, 158, 11, 0.22)' : '#0f172a',
                          color: modalidade === 'ADVERTENCIA' ? '#fde68a' : '#94a3b8',
                          fontWeight: 700,
                          fontSize: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s',
                        }}
                      >
                        <span style={{ fontSize: '18px' }}>⚠️</span>
                        <span>Advertência</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalidade('SUSPENSAO')}
                        style={{
                          padding: '10px 6px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          border: modalidade === 'SUSPENSAO' ? '2px solid #e11d48' : '1px solid #334155',
                          background: modalidade === 'SUSPENSAO' ? 'rgba(225, 29, 72, 0.22)' : '#0f172a',
                          color: modalidade === 'SUSPENSAO' ? '#fca5a5' : '#94a3b8',
                          fontWeight: 700,
                          fontSize: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s',
                        }}
                      >
                        <span style={{ fontSize: '18px' }}>🚫</span>
                        <span>Suspensão</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalidade('AVISO_PREVIO')}
                        style={{
                          padding: '10px 6px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          border: modalidade === 'AVISO_PREVIO' ? '2px solid #0284c7' : '1px solid #334155',
                          background: modalidade === 'AVISO_PREVIO' ? 'rgba(2, 132, 199, 0.22)' : '#0f172a',
                          color: modalidade === 'AVISO_PREVIO' ? '#93c5fd' : '#94a3b8',
                          fontWeight: 700,
                          fontSize: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s',
                        }}
                      >
                        <span style={{ fontSize: '18px' }}>📜</span>
                        <span>Aviso Prévio</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalidade('DESLIGAMENTO')}
                        style={{
                          padding: '10px 6px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          textAlign: 'center',
                          border: modalidade === 'DESLIGAMENTO' ? '2px solid #dc2626' : '1px solid #334155',
                          background: modalidade === 'DESLIGAMENTO' ? 'rgba(220, 38, 38, 0.25)' : '#0f172a',
                          color: modalidade === 'DESLIGAMENTO' ? '#f87171' : '#94a3b8',
                          fontWeight: 700,
                          fontSize: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s',
                        }}
                      >
                        <span style={{ fontSize: '18px' }}>🔴</span>
                        <span>Desligamento</span>
                      </button>
                    </div>
                  </div>

                  {/* 3. CAMPOS ESPECÍFICOS DA MODALIDADE ESCOLHIDA */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                      flex: 1,
                    }}
                  >
                    {/* ADVERTÊNCIA */}
                    {modalidade === 'ADVERTENCIA' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Tipo de Advertência
                            </label>
                            <select
                              value={tipoAdvertencia}
                              onChange={(e) => setTipoAdvertencia(e.target.value)}
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            >
                              <option value="Advertência Escrita">Advertência Escrita (Formal)</option>
                              <option value="Advertência Verbal Formalizada">Advertência Verbal Formalizada</option>
                            </select>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Data do Ocorrido / Aplicação *
                            </label>
                            <input
                              type="date"
                              value={dataEventoAdvertencia}
                              onChange={(e) => setDataEventoAdvertencia(e.target.value)}
                              required
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Motivo / Infração Disciplinar *
                          </label>
                          <select
                            value={motivoAdvertencia}
                            onChange={(e) => setMotivoAdvertencia(e.target.value)}
                            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                          >
                            {MOTIVOS_ADVERTENCIA.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* SUSPENSÃO */}
                    {modalidade === 'SUSPENSAO' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1.2fr', gap: '10px', alignItems: 'end' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Dias (Máx 30d) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="30"
                              value={diasSuspensao}
                              onChange={(e) => setDiasSuspensao(Math.max(1, Math.min(30, parseInt(e.target.value) || 1)))}
                              required
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Início da Suspensão *
                            </label>
                            <input
                              type="date"
                              value={dataInicioSuspensao}
                              onChange={(e) => setDataInicioSuspensao(e.target.value)}
                              required
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Data do Retorno
                            </label>
                            <input
                              type="date"
                              value={dataRetornoSuspensao}
                              readOnly
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#38bdf8', fontSize: '13px', fontWeight: 700 }}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Motivo da Suspensão Disciplinar *
                          </label>
                          <select
                            value={motivoSuspensao}
                            onChange={(e) => setMotivoSuspensao(e.target.value)}
                            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                          >
                            {MOTIVOS_SUSPENSAO.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* AVISO PRÉVIO */}
                    {modalidade === 'AVISO_PREVIO' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Tipo de Aviso Prévio
                          </label>
                          <select
                            value={tipoAviso}
                            onChange={(e) => setTipoAviso(e.target.value)}
                            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                          >
                            {TIPOS_AVISO_PREVIO.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr', gap: '10px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Data Notificação *
                            </label>
                            <input
                              type="date"
                              value={dataNotificacaoAviso}
                              onChange={(e) => {
                                setDataNotificacaoAviso(e.target.value);
                                setDataInicioAviso(e.target.value);
                              }}
                              required
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Dias de Aviso
                            </label>
                            <input
                              type="number"
                              min="30"
                              max="90"
                              value={diasAviso}
                              onChange={(e) => setDiasAviso(Math.max(30, parseInt(e.target.value) || 30))}
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Data Término
                            </label>
                            <input
                              type="date"
                              value={dataFimAviso}
                              readOnly
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#1e293b', border: '1px solid #334155', color: '#38bdf8', fontSize: '13px', fontWeight: 700 }}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Opção de Redução de Jornada (Art. 488 CLT)
                          </label>
                          <select
                            value={opcaoReducao}
                            onChange={(e) => setOpcaoReducao(e.target.value)}
                            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '12.5px' }}
                          >
                            {OPCOES_REDUCAO_JORNADA.map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* DESLIGAMENTO */}
                    {modalidade === 'DESLIGAMENTO' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '12px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Tipo de Rescisão / Desligamento *
                            </label>
                            <select
                              value={tipoDesligamento}
                              onChange={(e) => setTipoDesligamento(e.target.value)}
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '12.5px' }}
                            >
                              {TIPOS_DESLIGAMENTO.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                              Data do Desligamento *
                            </label>
                            <input
                              type="date"
                              value={dataDesligamento}
                              onChange={(e) => setDataDesligamento(e.target.value)}
                              required
                              style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                            Motivo / Justificativa Legal
                          </label>
                          <input
                            type="text"
                            value={motivoDesligamento}
                            onChange={(e) => setMotivoDesligamento(e.target.value)}
                            placeholder="Ex: Encerramento do vínculo contratual..."
                            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* COLUNA DIREITA: DESCRIÇÃO, TESTEMUNHAS, ANEXO E AÇÕES */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* 4. DESCRIÇÃO DOS FATOS */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <label style={{ display: 'block', fontSize: '13px', color: '#f1f5f9', marginBottom: '6px', fontWeight: 700 }}>
                      📝 Descrição Circunstanciada dos Fatos *
                    </label>
                    <textarea
                      rows={3}
                      value={descricao}
                      onChange={(e) => setDescricao(e.target.value)}
                      placeholder="Descreva detalhadamente o ocorrido, data, hora, local, atitudes do colaborador e fundamentos aplicados..."
                      required
                      style={{
                        width: '100%',
                        flex: 1,
                        minHeight: '75px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#0f172a',
                        border: '1px solid #334155',
                        color: '#f8fafc',
                        fontSize: '13px',
                        lineHeight: '1.4',
                        resize: 'none',
                      }}
                    />
                  </div>

                  {/* 5. TESTEMUNHAS E ANEXO */}
                  <div
                    style={{
                      background: '#131b2e',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px 18px',
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Testemunha 1 (Opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Nome da testemunha..."
                          value={testemunha1}
                          onChange={(e) => setTestemunha1(e.target.value)}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                          Testemunha 2 (Opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Nome da testemunha..."
                          value={testemunha2}
                          onChange={(e) => setTestemunha2(e.target.value)}
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '13px' }}
                        />
                      </div>
                    </div>

                    <div style={{ marginTop: '10px' }}>
                      <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                        📎 Anexar Termo Assinado / Comprovante (Opcional)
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
                  </div>

                  {/* 6. BANNER INFORMATIVO */}
                  <div
                    style={{
                      background: 'rgba(225, 29, 72, 0.12)',
                      border: '1px solid rgba(225, 29, 72, 0.35)',
                      borderRadius: '10px',
                      padding: '10px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <span style={{ fontSize: '22px' }}>🛡️</span>
                    <span style={{ fontSize: '12px', color: '#fda4af', lineHeight: '1.4' }}>
                      <strong>Validade Jurídica & CLT:</strong> Gera termo formal de notificação em PDF com espaços para assinatura do Colaborador, RH e Testemunhas.
                    </span>
                  </div>

                  {/* 7. BOTÕES DE AÇÃO */}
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
                        background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                        border: '1px solid #fb7185',
                        color: '#ffffff',
                        padding: '10px 28px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: salvando ? 'not-allowed' : 'pointer',
                        boxShadow: '0 4px 16px rgba(225, 29, 72, 0.45)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>⚖️</span> {salvando ? 'Gravando...' : 'Registrar Modalidade'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          ) : (
            /* ABA HISTÓRICO DE MODALIDADES */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Filtrar por colaborador, modalidade, motivo..."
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
                  Nenhum registro de modalidade trabalhista até o momento.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {historicoFiltrado.map((m) => (
                    <div
                      key={m.id}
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
                            background:
                              m.modalidade === 'ADVERTENCIA'
                                ? 'rgba(245, 158, 11, 0.2)'
                                : m.modalidade === 'SUSPENSAO'
                                ? 'rgba(225, 29, 72, 0.2)'
                                : m.modalidade === 'AVISO_PREVIO'
                                ? 'rgba(2, 132, 199, 0.2)'
                                : 'rgba(220, 38, 38, 0.25)',
                            color:
                              m.modalidade === 'ADVERTENCIA'
                                ? '#fde68a'
                                : m.modalidade === 'SUSPENSAO'
                                ? '#fca5a5'
                                : m.modalidade === 'AVISO_PREVIO'
                                ? '#93c5fd'
                                : '#f87171',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '20px',
                          }}
                        >
                          {m.modalidade === 'ADVERTENCIA' ? '⚠️' : m.modalidade === 'SUSPENSAO' ? '🚫' : m.modalidade === 'AVISO_PREVIO' ? '📜' : '🔴'}
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '14px' }}>
                              {m.colaboradorNome}
                            </span>
                            <span style={{ fontSize: '11.5px', color: '#94a3b8', background: '#1e293b', padding: '2px 8px', borderRadius: '4px' }}>
                              Matrícula: #{m.colaboradorMatricula || '---'}
                            </span>
                            <span
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '4px',
                                background:
                                  m.modalidade === 'ADVERTENCIA'
                                    ? 'rgba(245, 158, 11, 0.25)'
                                    : m.modalidade === 'SUSPENSAO'
                                    ? 'rgba(225, 29, 72, 0.25)'
                                    : m.modalidade === 'AVISO_PREVIO'
                                    ? 'rgba(2, 132, 199, 0.25)'
                                    : 'rgba(220, 38, 38, 0.3)',
                                color:
                                  m.modalidade === 'ADVERTENCIA'
                                    ? '#fde68a'
                                    : m.modalidade === 'SUSPENSAO'
                                    ? '#fca5a5'
                                    : m.modalidade === 'AVISO_PREVIO'
                                    ? '#93c5fd'
                                    : '#fca5a5',
                              }}
                            >
                              {m.modalidade}
                            </span>
                          </div>

                          <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '3px' }}>
                            <span>
                              <strong>Data:</strong>{' '}
                              {m.dataEvento
                                ? new Date(m.dataEvento + 'T00:00:00').toLocaleDateString('pt-BR')
                                : m.criadoEm
                                ? new Date(m.criadoEm).toLocaleDateString('pt-BR')
                                : '---'}
                            </span>
                            {m.motivo && (
                              <span style={{ marginLeft: '10px', color: '#94a3b8' }}>
                                • {m.motivo}
                              </span>
                            )}
                            {m.diasSuspensao > 0 && (
                              <span style={{ marginLeft: '10px', color: '#fca5a5', fontWeight: 600 }}>
                                ({m.diasSuspensao} dias)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleImprimirDoc(m)}
                          title="Gerar Termo / Documento Oficial em PDF"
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
                          <span>📄</span> Termo PDF
                        </button>

                        <button
                          type="button"
                          onClick={() => handleExcluir(m.id, m.colaboradorNome)}
                          title="Excluir Modalidade do Histórico"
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
      onConfirmar={handleConfirmarExclusaoModalidade}
      titulo="Excluir Registro de Modalidade"
      mensagem={`Tem certeza que deseja excluir o registro de "${modalConfirmacaoExcluir.nome}"? Esta ação removerá o lançamento do histórico.`}
      textoConfirmar="Sim, Excluir"
      textoCancelar="Cancelar"
      tipo="perigo"
    />
  </ModalPortal>
);
}
