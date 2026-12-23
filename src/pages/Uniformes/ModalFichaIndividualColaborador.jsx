// src/pages/Uniformes/ModalFichaIndividualColaborador.jsx
import React, { useState, useMemo, useEffect } from 'react';
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import ModalVisualizadorDocumento from '../../components/Visual Geral do Sistema/ModalVisualizadorDocumento';
import {
  getListaDepartamentos,
  getTamanhosPorDepartamento,
  registrarEntregaOuTrocaFicha,
  consultarProtocoloColaborador,
} from '../../services/uniformesService';
import {
  LISTA_FILIAIS_SISTEMA,
  ehFilialCompartilhadaUniformes,
} from '../../utils/filialUtils';
import { gerarComprovanteUniformeBlob } from '../../utils/gerarComprovanteUniformePDF';
import { getUser } from '../../auth/auth';
import { toast } from 'react-toastify';

export default function ModalFichaIndividualColaborador({
  isOpen,
  onClose,
  colaborador = null,
  estoque = [],
  filialAtual = 'Filial 1',
  onOperacaoSucesso,
}) {
  const user = getUser();
  const departamentos = useMemo(() => getListaDepartamentos(), []);

  // Dados do Colaborador (permite editar se for novo)
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [matricula, setMatricula] = useState('');
  const [funcao, setFuncao] = useState('');
  const [filial, setFilial] = useState(filialAtual || 'Filial 1');

  // Tipo de Operação: 'ADICIONAL' ou 'TROCA'
  const [tipoOperacao, setTipoOperacao] = useState('TROCA');

  // Controle de Troca
  const [recolheuVelho, setRecolheuVelho] = useState(true);
  const [motivoNaoDevolucao, setMotivoNaoDevolucao] = useState('Extravio involuntário');
  const [termoCiente, setTermoCiente] = useState(false);

  // Item a Entregar
  const [departamento, setDepartamento] = useState(departamentos[0] || 'Açougue');
  const [tamanho, setTamanho] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [estado, setEstado] = useState('Novo');

  // Informativo Manual
  const [informativoManual, setInformativoManual] = useState('');

  // Modais de Visualização de PDF e Salvamento
  const [salvando, setSalvando] = useState(false);
  const [termoBlob, setTermoBlob] = useState(null);
  const [modalTermoAberto, setModalTermoAberto] = useState(false);
  const [abaExibicao, setAbaExibicao] = useState('formulario'); // 'formulario' ou 'historico'

  // Protocolo Oficial da Ficha do Colaborador (FU-YYYY-00001)
  const infoProtocolo = useMemo(() => {
    if (colaborador?.protocoloFicha || colaborador?.protocolo) {
      return { protocolo: colaborador.protocoloFicha || colaborador.protocolo, isNovo: false };
    }
    return consultarProtocoloColaborador({ nome, cpf, matricula });
  }, [colaborador, nome, cpf, matricula]);

  // Preenche dados ao abrir para um colaborador existente
  useEffect(() => {
    if (colaborador) {
      setNome(colaborador.nome || '');
      setCpf(colaborador.cpf || '');
      setMatricula(colaborador.matricula || '');
      setFuncao(colaborador.funcao || '');
      setFilial(colaborador.filial || filialAtual || 'Filial 1');
      setTipoOperacao(colaborador.totalItens > 0 ? 'TROCA' : 'ADICIONAL');
    } else {
      setNome('');
      setCpf('');
      setMatricula('');
      setFuncao('');
      setFilial(filialAtual || 'Filial 1');
      setTipoOperacao('ADICIONAL');
    }
    setRecolheuVelho(true);
    setTermoCiente(false);
    setInformativoManual('');
    setQuantidade(1);
  }, [colaborador, filialAtual, isOpen]);

  // Lista de tamanhos para o departamento selecionado
  const tamanhosDisponiveis = useMemo(() => {
    return getTamanhosPorDepartamento(departamento);
  }, [departamento]);

  useEffect(() => {
    if (tamanhosDisponiveis.length > 0) {
      setTamanho(tamanhosDisponiveis[0]);
    }
  }, [tamanhosDisponiveis]);

  // Saldo disponível em estoque para a filial e item selecionados (se tamanho em branco, soma o total do departamento)
  const saldoDisponivel = useMemo(() => {
    const ehComp = ehFilialCompartilhadaUniformes(filial);
    const itensFiltrados = estoque.filter((item) => {
      const itemFilial = item.filial || 'Filial 1';
      const matchFilial = !filial?.trim()
        ? true
        : (ehComp ? ehFilialCompartilhadaUniformes(itemFilial) : itemFilial === filial || itemFilial.toLowerCase() === filial.toLowerCase());
      const matchDepto = item.departamento === departamento;
      if (!matchDepto || !matchFilial) return false;
      if (tamanho && tamanho.trim()) {
        return item.tamanho === tamanho.trim();
      }
      return true;
    });
    return itensFiltrados.reduce((total, item) => {
      const qtd = estado === 'Novo' ? (Number(item.estado_novo_qtd) || 0) : (Number(item.estado_usado_qtd) || 0);
      return total + qtd;
    }, 0);
  }, [estoque, departamento, tamanho, estado, filial]);

  // Visualizar Termo em PDF
  const handleGerarTermoPDF = async () => {
    if (!nome.trim()) {
      toast.warn('Informe o nome do colaborador para gerar o termo.');
      return;
    }

    const dadosParaPDF = {
      nome: nome.trim(),
      colaborador: nome.trim(),
      cpf: cpf.trim(),
      matricula: matricula.trim(),
      funcao: funcao.trim(),
      filial,
      departamento,
      tamanho,
      quantidade: parseInt(quantidade, 10) || 1,
      estado,
      isTroca: tipoOperacao === 'TROCA',
      trocaDevolucao: tipoOperacao === 'TROCA' && recolheuVelho,
      trocaSemDevolucao: tipoOperacao === 'TROCA' && !recolheuVelho,
      recolheuVelho,
      motivoNaoDevolucao: tipoOperacao === 'TROCA' && !recolheuVelho ? motivoNaoDevolucao : '',
      informativoManual: informativoManual.trim(),
      responsavel: user?.name || user?.nome || 'Operador / RH',
      protocoloFicha: infoProtocolo.protocolo,
      protocolo: infoProtocolo.protocolo,
    };

    try {
      const blob = await gerarComprovanteUniformeBlob(dadosParaPDF);
      setTermoBlob(blob);
      setModalTermoAberto(true);
    } catch (err) {
      console.error('Erro ao gerar termo em PDF:', err);
      toast.error('Erro ao gerar termo de visualização.');
    }
  };

  // Submeter Entrega / Troca
  const handleConfirmar = async (e) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.warn('Por favor, informe o nome do colaborador.');
      return;
    }
    const qtdNum = parseInt(quantidade, 10);
    if (!qtdNum || qtdNum <= 0) {
      toast.warn('Informe uma quantidade válida.');
      return;
    }

    if (qtdNum > saldoDisponivel) {
      toast.error(
        `⛔ Saldo insuficiente: Você selecionou ${qtdNum} unidade(s), mas há apenas ${saldoDisponivel} em estoque.`
      );
      return;
    }

    if (tipoOperacao === 'TROCA' && !recolheuVelho && !termoCiente) {
      toast.warn('É necessário confirmar a ciência do Termo de Responsabilidade por não devolução do danificado.');
      return;
    }

    setSalvando(true);
    try {
      const payload = {
        colaborador: nome.trim(),
        nome: nome.trim(),
        cpf: cpf.trim(),
        matricula: matricula.trim(),
        funcao: funcao.trim(),
        filial,
        departamento,
        tamanho,
        quantidade: qtdNum,
        estado,
        isTroca: tipoOperacao === 'TROCA',
        recolheuVelho,
        motivoNaoDevolucao: tipoOperacao === 'TROCA' && !recolheuVelho ? motivoNaoDevolucao : '',
        informativoManual: informativoManual.trim(),
        protocoloFicha: infoProtocolo.protocolo,
        protocolo: infoProtocolo.protocolo,
      };

      await registrarEntregaOuTrocaFicha(payload);

      toast.success(
        tipoOperacao === 'TROCA'
          ? `🔄 Troca de uniforme registrada com sucesso para ${nome.trim()}!`
          : `📦 Entrega adicional de ${qtdNum} uniforme(s) registrada com sucesso!`
      );

      onOperacaoSucesso?.();
      onClose();
    } catch (err) {
      console.error('Erro ao registrar operação na ficha:', err);
      toast.error('Erro ao salvar operação. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  if (!isOpen) return null;

  const historicoColaborador = colaborador?.historico || [];

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
        <div
          className="modal-box modal-lg"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '820px',
            width: '94%',
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '24px',
            background: 'linear-gradient(155deg, #0b1329 0%, #111827 100%)',
            border: '1.5px solid rgba(56, 189, 248, 0.4)',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), 0 0 30px rgba(56, 189, 248, 0.2)',
          }}
        >
          {/* Cabeçalho */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid #1e293b',
              paddingBottom: '14px',
              marginBottom: '16px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '22px' }}>👤</span>
                <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#f8fafc', fontWeight: 800 }}>
                  {colaborador ? `Ficha de Uniformes • ${colaborador.nome}` : 'Nova Ficha de Uniforme de Colaborador'}
                </h2>
                <span
                  style={{
                    background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.28) 0%, rgba(56, 189, 248, 0.15) 100%)',
                    color: '#38bdf8',
                    border: '1px solid #38bdf8',
                    padding: '2.5px 10px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 800,
                    letterSpacing: '0.4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Protocolo Oficial da Ficha de Uniforme do Colaborador"
                >
                  <span>📋 Protocolo:</span>
                  <strong>{infoProtocolo.protocolo}</strong>
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {colaborador
                  ? 'Realize novas entregas adicionais, substituição/troca de peças e emita o Termo de Responsabilidade.'
                  : `Cadastre a primeira entrega de uniformes para este colaborador (Protocolo ${infoProtocolo.protocolo} atribuído automaticamente).`}
              </p>
            </div>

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

          {/* PAINEL EXECUTIVO DA FICHA: Entregues, Devolvidos, Danificados, Extraviados e Saldo em Uso */}
          {colaborador && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '8px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span style={{ fontSize: '10px', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 800 }}>
                  📦 Entregues
                </span>
                <strong style={{ fontSize: '16px', color: '#34d399', marginTop: '2px' }}>
                  {colaborador.total_entregues || colaborador.totalItens || 0} un
                </strong>
              </div>

              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span style={{ fontSize: '10px', color: '#7dd3fc', textTransform: 'uppercase', fontWeight: 800 }}>
                  🔄 Devolvidos
                </span>
                <strong style={{ fontSize: '16px', color: '#38bdf8', marginTop: '2px' }}>
                  {colaborador.total_devolvidos || 0} un
                </strong>
              </div>

              <div
                style={{
                  background: 'rgba(251, 146, 60, 0.12)',
                  border: '1px solid rgba(251, 146, 60, 0.35)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span style={{ fontSize: '10px', color: '#fdba74', textTransform: 'uppercase', fontWeight: 800 }}>
                  🛠️ Danificados
                </span>
                <strong style={{ fontSize: '16px', color: '#fb923c', marginTop: '2px' }}>
                  {colaborador.total_danificados || 0} un
                </strong>
              </div>

              <div
                style={{
                  background:
                    (colaborador.total_extraviados > 0 || colaborador.trocasSemDevolucao > 0)
                      ? 'rgba(239, 68, 68, 0.22)'
                      : 'rgba(148, 163, 184, 0.12)',
                  border:
                    (colaborador.total_extraviados > 0 || colaborador.trocasSemDevolucao > 0)
                      ? '1px solid rgba(239, 68, 68, 0.5)'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span
                  style={{
                    fontSize: '10px',
                    color:
                      (colaborador.total_extraviados > 0 || colaborador.trocasSemDevolucao > 0)
                        ? '#fca5a5'
                        : '#94a3b8',
                    textTransform: 'uppercase',
                    fontWeight: 800,
                  }}
                >
                  ⚠️ Extraviados (Termo)
                </span>
                <strong
                  style={{
                    fontSize: '16px',
                    color:
                      (colaborador.total_extraviados > 0 || colaborador.trocasSemDevolucao > 0)
                        ? '#f87171'
                        : '#cbd5e1',
                    marginTop: '2px',
                  }}
                >
                  {colaborador.total_extraviados || colaborador.trocasSemDevolucao || 0} un
                </strong>
              </div>

              <div
                style={{
                  background: 'rgba(168, 85, 247, 0.15)',
                  border: '1px solid rgba(168, 85, 247, 0.4)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span style={{ fontSize: '10px', color: '#d8b4fe', textTransform: 'uppercase', fontWeight: 800 }}>
                  👕 Saldo em Uso
                </span>
                <strong style={{ fontSize: '16px', color: '#c084fc', marginTop: '2px' }}>
                  {colaborador.saldo_em_uso !== undefined ? colaborador.saldo_em_uso : colaborador.totalItens || 0} un
                </strong>
              </div>
            </div>
          )}

          {/* Abas Superiores (Formulário de Entrega/Troca e Histórico Completo) */}
          {colaborador && historicoColaborador.length > 0 && (
            <div
              style={{
                display: 'flex',
                gap: '10px',
                marginBottom: '16px',
                borderBottom: '1px solid #1e293b',
                paddingBottom: '2px',
              }}
            >
              <button
                type="button"
                onClick={() => setAbaExibicao('formulario')}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom: abaExibicao === 'formulario' ? '2.5px solid #38bdf8' : '2.5px solid transparent',
                  color: abaExibicao === 'formulario' ? '#38bdf8' : '#94a3b8',
                  padding: '8px 14px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>📦</span> Entregar Mais Uniformes / Troca
              </button>

              <button
                type="button"
                onClick={() => setAbaExibicao('historico')}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom: abaExibicao === 'historico' ? '2.5px solid #a855f7' : '2.5px solid transparent',
                  color: abaExibicao === 'historico' ? '#c084fc' : '#94a3b8',
                  padding: '8px 14px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>📜</span> Histórico de Retiradas ({historicoColaborador.length})
              </button>
            </div>
          )}

          {/* Conteúdo Principal */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
            {abaExibicao === 'historico' && colaborador ? (
              /* ABA DO HISTÓRICO COMPLETO DO COLABORADOR */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {historicoColaborador.map((mov, idx) => {
                  const dataFormatada = mov.created_at
                    ? new Date(mov.created_at).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-';

                  const ehTrocaSemDev = Boolean(
                    mov.trocaSemDevolucao || (mov.isTroca && mov.recolheuVelho === false)
                  );

                  return (
                    <div
                      key={mov.id || idx}
                      style={{
                        background: '#0f172a',
                        border: ehTrocaSemDev ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #1e293b',
                        borderRadius: '10px',
                        padding: '12px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '15px' }}>
                            {ehTrocaSemDev ? '⚠️' : mov.trocaDevolucao ? '🔄' : '📦'}
                          </span>
                          <strong style={{ fontSize: '13.5px', color: '#f8fafc' }}>
                            {mov.departamento} • Tam: {mov.tamanho}
                          </strong>
                          <span
                            style={{
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            {mov.quantidade} {mov.quantidade === 1 ? 'unidade' : 'unidades'} ({mov.estado || 'Novo'})
                          </span>
                        </div>

                        <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                          📅 {dataFormatada} • Resp: <strong style={{ color: '#cbd5e1' }}>{mov.responsavel || 'Operador'}</strong>
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: 'rgba(56, 189, 248, 0.12)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                          }}
                        >
                          📋 {mov.protocoloFicha || mov.protocolo || infoProtocolo.protocolo}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: ehTrocaSemDev
                              ? 'rgba(239, 68, 68, 0.15)'
                              : mov.trocaDevolucao
                              ? 'rgba(16, 185, 129, 0.15)'
                              : 'rgba(56, 189, 248, 0.12)',
                            color: ehTrocaSemDev
                              ? '#f87171'
                              : mov.trocaDevolucao
                              ? '#34d399'
                              : '#38bdf8',
                            border: `1px solid ${
                              ehTrocaSemDev
                                ? 'rgba(239, 68, 68, 0.35)'
                                : mov.trocaDevolucao
                                ? 'rgba(16, 185, 129, 0.35)'
                                : 'rgba(56, 189, 248, 0.3)'
                            }`,
                          }}
                        >
                          {ehTrocaSemDev
                            ? '⚠️ Troca com Termo de Responsabilidade (Sem Devolução da Velha)'
                            : mov.trocaDevolucao
                            ? '✅ Troca com Devolução da Peça Velha'
                            : '📦 Entrega Regular'}
                        </span>

                        {mov.observacoes && (
                          <span style={{ fontSize: '11.5px', color: '#cbd5e1', fontStyle: 'italic' }}>
                            {mov.observacoes}
                          </span>
                        )}
                      </div>

                      {mov.informativoManual && (
                        <div
                          style={{
                            background: 'rgba(30, 41, 59, 0.5)',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            color: '#94a3b8',
                            borderLeft: '3px solid #38bdf8',
                            marginTop: '2px',
                          }}
                        >
                          <strong>📝 Informativo Manual:</strong> {mov.informativoManual}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* ABA DO FORMULÁRIO DE NOVA ENTREGA OU TROCA */
              <form onSubmit={handleConfirmar} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* 1. DADOS DO COLABORADOR */}
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                  }}
                >
                  <span style={{ fontSize: '11px', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 800, display: 'block', marginBottom: '10px' }}>
                    1. Dados do Colaborador:
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Nome Completo: *
                      </label>
                      <input
                        type="text"
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder="Ex: João da Silva"
                        required
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        CPF:
                      </label>
                      <input
                        type="text"
                        value={cpf}
                        onChange={(e) => setCpf(e.target.value)}
                        placeholder="000.000.000-00"
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Matrícula / Cargo:
                      </label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          value={matricula}
                          onChange={(e) => setMatricula(e.target.value)}
                          placeholder="Matrícula"
                          style={{
                            width: '45%',
                            padding: '8px 10px',
                            background: '#1e293b',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            color: '#f8fafc',
                            fontSize: '12.5px',
                            boxSizing: 'border-box',
                          }}
                        />
                        <input
                          type="text"
                          value={funcao}
                          onChange={(e) => setFuncao(e.target.value)}
                          placeholder="Função (Ex: Açougueiro)"
                          style={{
                            width: '55%',
                            padding: '8px 10px',
                            background: '#1e293b',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            color: '#f8fafc',
                            fontSize: '12.5px',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Filial de Retirada: *
                      </label>
                      <select
                        value={filial}
                        onChange={(e) => setFilial(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      >
                        {LISTA_FILIAIS_SISTEMA.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. TIPO DE OPERAÇÃO: ADICIONAL OU TROCA */}
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                  }}
                >
                  <span style={{ fontSize: '11px', color: '#c084fc', textTransform: 'uppercase', fontWeight: 800, display: 'block', marginBottom: '10px' }}>
                    2. Modalidade da Operação:
                  </span>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
                    <div
                      onClick={() => setTipoOperacao('TROCA')}
                      style={{
                        background: tipoOperacao === 'TROCA' ? 'rgba(168, 85, 247, 0.18)' : '#1e293b',
                        border: tipoOperacao === 'TROCA' ? '2px solid #a855f7' : '1px solid #334155',
                        borderRadius: '8px',
                        padding: '12px 14px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <input
                        type="radio"
                        id="opTroca"
                        name="tipoOperacao"
                        checked={tipoOperacao === 'TROCA'}
                        onChange={() => setTipoOperacao('TROCA')}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <div>
                        <label htmlFor="opTroca" style={{ fontWeight: 800, fontSize: '13px', color: '#f8fafc', cursor: 'pointer', display: 'block' }}>
                          🔄 Troca de Uniforme
                        </label>
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                          Substituição por desgaste ou dano, exigindo recolhimento ou termo.
                        </span>
                      </div>
                    </div>

                    <div
                      onClick={() => setTipoOperacao('ADICIONAL')}
                      style={{
                        background: tipoOperacao === 'ADICIONAL' ? 'rgba(56, 189, 248, 0.18)' : '#1e293b',
                        border: tipoOperacao === 'ADICIONAL' ? '2px solid #38bdf8' : '1px solid #334155',
                        borderRadius: '8px',
                        padding: '12px 14px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <input
                        type="radio"
                        id="opAdicional"
                        name="tipoOperacao"
                        checked={tipoOperacao === 'ADICIONAL'}
                        onChange={() => setTipoOperacao('ADICIONAL')}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <div>
                        <label htmlFor="opAdicional" style={{ fontWeight: 800, fontSize: '13px', color: '#f8fafc', cursor: 'pointer', display: 'block' }}>
                          📦 Entrega Adicional
                        </label>
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                          Primeira entrega ou fornecimento de peças adicionais sem substituição.
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SE FOR TROCA: CONDICIONAL DE RECOLHIMENTO DA PEÇA VELHA */}
                  {tipoOperacao === 'TROCA' && (
                    <div
                      style={{
                        background: '#0f172a',
                        border: recolheuVelho ? '1px solid #10b981' : '1.5px solid #ef4444',
                        borderRadius: '8px',
                        padding: '14px',
                        marginTop: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>👔</span> Situação da Peça Antiga / Desgastada:
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: recolheuVelho ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                            color: recolheuVelho ? '#34d399' : '#f87171',
                          }}
                        >
                          {recolheuVelho ? 'Devolução Concluída' : '⚠️ Pendência de Devolução'}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                        <button
                          type="button"
                          onClick={() => setRecolheuVelho(true)}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: recolheuVelho ? '1.5px solid #10b981' : '1px solid #334155',
                            background: recolheuVelho ? 'rgba(16, 185, 129, 0.15)' : '#1e293b',
                            color: recolheuVelho ? '#34d399' : '#94a3b8',
                            fontWeight: 700,
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                          }}
                        >
                          <span>✅</span> Peça Velha Recolhida
                        </button>

                        <button
                          type="button"
                          onClick={() => setRecolheuVelho(false)}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: !recolheuVelho ? '1.5px solid #ef4444' : '1px solid #334155',
                            background: !recolheuVelho ? 'rgba(239, 68, 68, 0.15)' : '#1e293b',
                            color: !recolheuVelho ? '#f87171' : '#94a3b8',
                            fontWeight: 700,
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                          }}
                        >
                          <span>⚠️</span> NÃO Recolheu a Peça Danificada
                        </button>
                      </div>

                      {/* SE NÃO RECOLHEU A PEÇA VELHA: TERMO DE RESPONSABILIDADE OBRIGATÓRIO */}
                      {!recolheuVelho && (
                        <div
                          style={{
                            background: 'rgba(239, 68, 68, 0.08)',
                            border: '1.5px solid rgba(239, 68, 68, 0.45)',
                            borderRadius: '8px',
                            padding: '12px',
                            marginTop: '10px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#f87171', fontWeight: 800, fontSize: '12px', marginBottom: '6px' }}>
                            <span>⚠️</span> Termo de Responsabilidade por Extravio / Não Devolução
                          </div>
                          <p style={{ margin: '0 0 10px 0', fontSize: '11.5px', color: '#fecaca', lineHeight: 1.4 }}>
                            A entrega de novo uniforme sem o recolhimento do danificado exige formalização do Termo de Responsabilidade. O colaborador assumirá compromisso com a empresa pela peça extraviada.
                          </p>

                          <div style={{ marginBottom: '10px' }}>
                            <label style={{ display: 'block', fontSize: '11px', color: '#fca5a5', fontWeight: 700, marginBottom: '3px' }}>
                              Motivo da Não Devolução:
                            </label>
                            <select
                              value={motivoNaoDevolucao}
                              onChange={(e) => setMotivoNaoDevolucao(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '7px 10px',
                                background: '#1e293b',
                                border: '1px solid #ef4444',
                                borderRadius: '6px',
                                color: '#fff',
                                fontSize: '12px',
                                boxSizing: 'border-box',
                              }}
                            >
                              <option value="Extravio involuntário">Extravio involuntário no ambiente de trabalho</option>
                              <option value="Roubo ou Furto comprovado">Roubo ou Furto comunicado</option>
                              <option value="Danificada descartada indevidamente">Peça danificada descartada indevidamente pelo colaborador</option>
                              <option value="Esquecimento em domicílio (promessa de entrega)">Esquecimento em domicílio com compromisso de entrega posterior</option>
                              <option value="Outro motivo justificado">Outro motivo justificado no informativo manual</option>
                            </select>
                          </div>

                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '8px',
                              fontSize: '11.5px',
                              color: '#cbd5e1',
                              cursor: 'pointer',
                              margin: 0,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={termoCiente}
                              onChange={(e) => setTermoCiente(e.target.checked)}
                              style={{ width: '16px', height: '16px', marginTop: '2px', cursor: 'pointer' }}
                            />
                            <span>
                              Confirmo que o colaborador foi orientado sobre o <strong>Termo de Responsabilidade</strong> e assinará o recibo formalizando a não devolução da peça antiga.
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. ITEM DO UNIFORME & SALDO */}
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', color: '#34d399', textTransform: 'uppercase', fontWeight: 800 }}>
                      3. Item a Ser Entregue:
                    </span>
                    <span
                      style={{
                        fontSize: '11.5px',
                        color: saldoDisponivel > 0 ? '#34d399' : '#ef4444',
                        background: saldoDisponivel > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        border: `1px solid ${saldoDisponivel > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontWeight: 700,
                      }}
                    >
                      Estoque Disponível: {saldoDisponivel} un
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Departamento / Tipo: *
                      </label>
                      <select
                        value={departamento}
                        onChange={(e) => setDepartamento(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      >
                        {departamentos.map((dep) => (
                          <option key={dep} value={dep}>
                            {dep}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Tamanho: *
                      </label>
                      <select
                        value={tamanho}
                        onChange={(e) => setTamanho(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      >
                        {tamanhosDisponiveis.map((tam) => (
                          <option key={tam} value={tam}>
                            {tam}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Quantidade: *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={saldoDisponivel > 0 ? saldoDisponivel : 1}
                        value={quantidade}
                        onChange={(e) => setQuantidade(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11.5px', color: '#cbd5e1', fontWeight: 700, marginBottom: '3px' }}>
                        Estado da Peça: *
                      </label>
                      <select
                        value={estado}
                        onChange={(e) => setEstado(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                          boxSizing: 'border-box',
                        }}
                      >
                        <option value="Novo">Novo (Lacrado)</option>
                        <option value="Usado">Usado (Higienizado)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 4. CAMPO PARA INFORMATIVO MANUAL */}
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                  }}
                >
                  <label style={{ display: 'block', fontSize: '11.5px', color: '#38bdf8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '6px' }}>
                    📝 Informativo Manual / Observações Administrativas:
                  </label>
                  <textarea
                    rows={3}
                    value={informativoManual}
                    onChange={(e) => setInformativoManual(e.target.value)}
                    placeholder="Digite aqui qualquer informativo manual sobre esta entrega ou troca (ex: estado de conservação da peça recolhida, justificativa apresentada pelo colaborador, instruções repassadas de lavagem, etc.)..."
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      color: '#f8fafc',
                      fontSize: '12.5px',
                      boxSizing: 'border-box',
                      resize: 'vertical',
                    }}
                  />
                </div>

                {/* BOTÕES DE AÇÃO */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    borderTop: '1px solid #1e293b',
                    paddingTop: '14px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    onClick={handleGerarTermoPDF}
                    style={{
                      background: '#1e293b',
                      color: '#38bdf8',
                      border: '1px solid #38bdf8',
                      padding: '9px 16px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 2px 10px rgba(56, 189, 248, 0.2)',
                    }}
                  >
                    <span>📄</span> Visualizar Termo em PDF
                  </button>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={onClose}
                      style={{
                        background: 'transparent',
                        color: '#94a3b8',
                        border: '1px solid #334155',
                        padding: '9px 16px',
                        borderRadius: '8px',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Cancelar
                    </button>

                    <button
                      type="submit"
                      disabled={salvando || saldoDisponivel <= 0}
                      style={{
                        background:
                          saldoDisponivel <= 0
                            ? '#334155'
                            : tipoOperacao === 'TROCA'
                            ? 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)'
                            : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '9px 20px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 800,
                        cursor: salvando || saldoDisponivel <= 0 ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow:
                          tipoOperacao === 'TROCA'
                            ? '0 4px 14px rgba(168, 85, 247, 0.4)'
                            : '0 4px 14px rgba(16, 185, 129, 0.4)',
                      }}
                    >
                      {salvando ? (
                        '⏳ Registrando...'
                      ) : tipoOperacao === 'TROCA' ? (
                        <>
                          <span>🔄</span> Confirmar Troca de Uniforme
                        </>
                      ) : (
                        <>
                          <span>📦</span> Confirmar Entrega
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Visualização do Termo Oficial em PDF */}
      {modalTermoAberto && termoBlob && (
        <ModalVisualizadorDocumento
          isOpen={modalTermoAberto}
          onClose={() => setModalTermoAberto(false)}
          pdfBlob={termoBlob}
          tituloDoc={
            tipoOperacao === 'TROCA'
              ? !recolheuVelho
                ? `Termo de Responsabilidade por Extravio - ${nome}`
                : `Termo de Troca com Devolução - ${nome}`
              : `Comprovante de Entrega de Uniforme - ${nome}`
          }
        />
      )}
    </ModalPortal>
  );
}
