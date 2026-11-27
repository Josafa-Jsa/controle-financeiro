// src/pages/RecursosHumanos/ModalRevisarDocumentosAdmissao.jsx
import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  obterCandidatoAdmissao,
  atualizarStatusDocumento,
  firmarContratoAdmissao,
  resolverUrlArquivo,
  sincronizarDocumentosCandidatoRH,
} from '../../services/admissaoService';
import { formatarNomeTipoDocumento } from '../../utils/admissaoDocs';
import TelaAntecedentesCriminais from './TelaAntecedentesCriminais';
import ModalProcessoSeletivoAdmissao from '../Agendamento/ModalProcessoSeletivoAdmissao';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalRevisarDocumentosAdmissao({
  isOpen,
  onClose,
  candidatoId,
  onAtualizacao,
}) {
  const [loading, setLoading] = useState(true);
  const [candidato, setCandidato] = useState(null);

  // Documento selecionado para visualização em alta resolução
  const [docSelecionado, setDocSelecionado] = useState(null);

  // Estado para modal de antecedentes criminais
  const [modalAntecedentesAberto, setModalAntecedentesAberto] = useState(false);

  // Estado para modal de inserção de documentos de admissão
  const [modalInserirDocsAberto, setModalInserirDocsAberto] = useState(false);

  // Estado para modal de recusa com motivo
  const [modalRecusaAberto, setModalRecusaAberto] = useState(false);
  const [docParaRecusar, setDocParaRecusar] = useState(null);
  const [motivoRecusa, setMotivoRecusa] = useState('');
  const [motivoPredefinido, setMotivoPredefinido] = useState('Imagem ilegível ou com baixa resolução');

  // Estado para modal de validação e assinatura de contrato pela coordenação/gestora
  const [modalContratoAberto, setModalContratoAberto] = useState(false);
  const [observacoesContrato, setObservacoesContrato] = useState('');
  const [salvandoContrato, setSalvandoContrato] = useState(false);

  const MOTIVOS_PREDEFINIDOS = [
    'Imagem ilegível ou com baixa resolução',
    'Documento com bordas cortadas ou reflexo de luz',
    'Documento vencido ou rasurado',
    'Comprovante de residência com mais de 90 dias',
    'Selfie não corresponde ao documento de identidade',
    'Histórico escolar incompleto ou ilegível',
    'Outro motivo (especificar abaixo)',
  ];

  const carregarDetalhes = async () => {
    if (!candidatoId) return;
    try {
      setLoading(true);
      const data = await obterCandidatoAdmissao(candidatoId);
      setCandidato(data);
      if (data.documentos?.length > 0 && !docSelecionado) {
        setDocSelecionado(data.documentos[0]);
      }
    } catch (err) {
      console.error('Erro ao carregar detalhes do candidato:', err);
      toast.error('Erro ao carregar documentos do candidato.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && candidatoId) {
      carregarDetalhes();
    } else {
      setCandidato(null);
      setDocSelecionado(null);
    }
  }, [isOpen, candidatoId]);

  if (!isOpen) return null;

  // Aprovar Documento
  const handleAprovarDoc = async (doc) => {
    try {
      const info = formatarNomeTipoDocumento(doc.tipoDocumento);
      await atualizarStatusDocumento(doc.id, 'aprovado');
      toast.success(`Documento "${info.titulo}" aprovado!`);
      await carregarDetalhes();
      onAtualizacao?.();
    } catch (err) {
      toast.error('Erro ao aprovar documento.');
    }
  };

  // Abrir Modal de Recusa
  const handleAbrirRecusa = (doc) => {
    setDocParaRecusar(doc);
    setMotivoPredefinido(MOTIVOS_PREDEFINIDOS[0]);
    setMotivoRecusa('');
    setModalRecusaAberto(true);
  };

  // Confirmar Recusa de Documento com Motivo
  const handleConfirmarRecusa = async (e) => {
    e.preventDefault();
    if (!docParaRecusar) return;

    const motivoFinal = motivoPredefinido.startsWith('Outro')
      ? motivoRecusa.trim()
      : motivoRecusa.trim()
      ? `${motivoPredefinido}: ${motivoRecusa.trim()}`
      : motivoPredefinido;

    if (!motivoFinal) {
      toast.warn('Por favor, descreva o motivo da recusa.');
      return;
    }

    try {
      await atualizarStatusDocumento(docParaRecusar.id, 'reprovado', motivoFinal);
      toast.info(`Documento recusado com solicitação de reenvio.`);
      setModalRecusaAberto(false);
      setDocParaRecusar(null);
      await carregarDetalhes();
      onAtualizacao?.();
    } catch (err) {
      toast.error('Erro ao recusar documento.');
    }
  };

  // Firmar Contrato pela Coordenação / Gestora
  const handleFirmarContrato = async (e) => {
    e.preventDefault();
    if (!candidatoId) return;

    try {
      setSalvandoContrato(true);
      await firmarContratoAdmissao(candidatoId, {
        aprovadoPor: 'Coordenação / Gestora RH',
        observacoesContrato: observacoesContrato.trim(),
      });
      toast.success('🎉 Contrato de trabalho validado e firmado com sucesso! Colaborador pronto para admissão.');
      setModalContratoAberto(false);
      setObservacoesContrato('');
      await carregarDetalhes();
      onAtualizacao?.();
    } catch (err) {
      console.error('Erro ao firmar contrato:', err);
      toast.error('Erro ao firmar contrato.');
    } finally {
      setSalvandoContrato(false);
    }
  };

  const docs = candidato?.documentos || [];
  const dp = candidato?.dadosPessoais || {};

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1080px',
          width: '95%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: '#0b0f17',
          border: '1px solid #1e293b',
        }}
      >
        {/* CABEÇALHO */}
        <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #1e293b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
              👤
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', fontWeight: 800 }}>
                  {candidato?.nomeCandidato || 'Revisão de Documentos'}
                </h2>
                {candidato?.candidatoApto && (
                  <span style={{ fontSize: '10.5px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.4)', padding: '1px 6px', borderRadius: '4px', fontWeight: 800 }}>
                    APTO
                  </span>
                )}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Vaga: <strong>{candidato?.cargoPretendido || 'Quadro Geral'}</strong> • Filial: <strong>{candidato?.filial || 'Matriz'}</strong>
                {candidato?.agendamentoProtocolo && ` • Entrevista: ${candidato.agendamentoProtocolo}`}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Botão de Firmar Contrato se não estiver firmado */}
            {candidato?.status !== 'contrato_firmado' ? (
              <button
                type="button"
                onClick={() => setModalContratoAberto(true)}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: '1px solid #34d399',
                  color: '#ffffff',
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)',
                }}
              >
                <span>✍️</span> Validar & Firmar Contrato
              </button>
            ) : (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '6px',
                  background: 'rgba(16, 185, 129, 0.2)',
                  color: '#34d399',
                  border: '1px solid #10b981',
                }}
              >
                📜 Contrato Firmado
              </span>
            )}

            <button
              type="button"
              onClick={() => setModalInserirDocsAberto(true)}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                border: '1px solid #38bdf8',
                color: '#ffffff',
                padding: '7px 13px',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
              }}
              title="Abrir modal para inserir ou atualizar documentos do candidato"
            >
              <span>📎</span> Inserir Documentos
            </button>

            <button
              type="button"
              onClick={() => setModalAntecedentesAberto(true)}
              style={{
                background: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                color: '#38bdf8',
                padding: '7px 12px',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Consultar e Emitir Antecedentes Criminais na Polícia Federal (ePol SINIC)"
            >
              <span>⚖️</span> Antecedentes Criminais (PF)
            </button>

            {candidato?.status && (
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  padding: '4px 12px',
                  borderRadius: '20px',
                  textTransform: 'uppercase',
                  background:
                    candidato.status === 'contrato_firmado'
                      ? 'rgba(16, 185, 129, 0.2)'
                      : candidato.status === 'aguardando_gestao'
                      ? 'rgba(56, 189, 248, 0.2)'
                      : candidato.status === 'aprovado'
                      ? 'rgba(16, 185, 129, 0.15)'
                      : candidato.status === 'reprovado_parcial'
                      ? 'rgba(239, 68, 68, 0.15)'
                      : 'rgba(245, 158, 11, 0.15)',
                  color:
                    candidato.status === 'contrato_firmado'
                      ? '#10b981'
                      : candidato.status === 'aguardando_gestao'
                      ? '#38bdf8'
                      : candidato.status === 'aprovado'
                      ? '#34d399'
                      : candidato.status === 'reprovado_parcial'
                      ? '#f87171'
                      : '#fbbf24',
                  border: `1px solid ${
                    candidato.status === 'contrato_firmado'
                      ? '#10b981'
                      : candidato.status === 'aguardando_gestao'
                      ? '#38bdf8'
                      : candidato.status === 'aprovado'
                      ? 'rgba(16, 185, 129, 0.35)'
                      : candidato.status === 'reprovado_parcial'
                      ? 'rgba(239, 68, 68, 0.35)'
                      : 'rgba(245, 158, 11, 0.35)'
                  }`,
                }}
              >
                {candidato.status === 'contrato_firmado'
                  ? 'Contrato Firmado'
                  : candidato.status === 'aguardando_gestao'
                  ? 'Aguardando Gestora'
                  : candidato.status === 'aprovado'
                  ? 'Aprovado'
                  : candidato.status === 'reprovado_parcial'
                  ? 'Pendência de Reenvio'
                  : candidato.status === 'em_analise'
                  ? 'Em Análise'
                  : 'Pendente de Envio'}
              </span>
            )}
            <button type="button" className="btn-close" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {/* CORPO: 2 COLUNAS (LISTA DE DOCUMENTOS À ESQUERDA, VISUALIZADOR À DIREITA) */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: '480px' }}>
          {/* COLUNA ESQUERDA: DADOS PESSOAIS & LISTA DE DOCUMENTOS */}
          <div
            style={{
              width: '380px',
              borderRight: '1px solid #1e293b',
              background: '#0f172a',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
              padding: '16px',
              boxSizing: 'border-box',
            }}
          >
            {/* Box de Contrato Firmado (se existir) */}
            {candidato?.status === 'contrato_firmado' && (
              <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid #10b981', borderRadius: '10px', padding: '10px 12px', marginBottom: '14px', fontSize: '12px', color: '#34d399' }}>
                <div style={{ fontWeight: 800 }}>📜 Contrato de Trabalho Firmado</div>
                <div style={{ color: '#cbd5e1', marginTop: '2px' }}>
                  Aprovado por: <strong>{candidato.contratoFirmadoPor || 'Coordenação RH'}</strong>
                </div>
                {candidato.contratoFirmadoEm && (
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Data: {new Date(candidato.contratoFirmadoEm).toLocaleString('pt-BR')}
                  </div>
                )}
                {candidato.observacoesContrato && (
                  <div style={{ marginTop: '4px', fontStyle: 'italic', color: '#f8fafc' }}>
                    "{candidato.observacoesContrato}"
                  </div>
                )}
              </div>
            )}

            {/* Box com Dados Pessoais do Candidato */}
            <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px', marginBottom: '14px', fontSize: '12.5px' }}>
              <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>
                Dados do Candidato
              </span>
              <div style={{ marginTop: '8px', color: '#cbd5e1', lineHeight: '1.6' }}>
                <div>• <strong>CPF:</strong> {candidato?.cpf || dp.cpf || 'Não informado'}</div>
                <div>• <strong>RG:</strong> {candidato?.rg || dp.rg || 'Não informado'}</div>
                <div>• <strong>Nascimento:</strong> {candidato?.dataNascimento || dp.dataNascimento || 'Não informado'}</div>
                <div>• <strong>WhatsApp:</strong> {candidato?.telefoneCandidato || dp.telefone || 'Não informado'}</div>
                <div>• <strong>E-mail:</strong> {candidato?.emailCandidato || dp.email || 'Não informado'}</div>
                <div>• <strong>Mãe:</strong> {dp.nomeMae || '-'}</div>
                <div>• <strong>Endereço:</strong> {dp.endereco ? `${dp.endereco}, ${dp.numero || ''} - ${dp.cidade || ''}` : '-'}</div>
              </div>
            </div>

            <span style={{ fontSize: '11.5px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>
              Documentos Anexados ({docs.length})
            </span>

            {docs.length === 0 ? (
              <div style={{ padding: '24px 10px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                Nenhum documento anexado pelo candidato até o momento.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {docs.map((d) => {
                  const isSelected = docSelecionado?.id === d.id;
                  const isReprovado = d.status === 'reprovado';
                  const isAprovado = d.status === 'aprovado';
                  const docInfo = formatarNomeTipoDocumento(d.tipoDocumento);

                  return (
                    <div
                      key={d.id}
                      onClick={() => setDocSelecionado(d)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: isSelected ? 'rgba(56, 189, 248, 0.12)' : '#111827',
                        border: `1px solid ${
                          isSelected
                            ? '#38bdf8'
                            : isReprovado
                            ? '#ef4444'
                            : isAprovado
                            ? 'rgba(16, 185, 129, 0.4)'
                            : '#1e293b'
                        }`,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{docInfo.icone}</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {docInfo.titulo}
                          </span>
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '10px',
                            background: isAprovado
                              ? 'rgba(16, 185, 129, 0.15)'
                              : isReprovado
                              ? 'rgba(239, 68, 68, 0.15)'
                              : 'rgba(245, 158, 11, 0.15)',
                            color: isAprovado ? '#34d399' : isReprovado ? '#f87171' : '#fbbf24',
                          }}
                        >
                          {isAprovado ? 'Aprovado' : isReprovado ? 'Recusado' : 'Pendente'}
                        </span>
                      </div>

                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.nomeOriginal}
                      </div>

                      {isReprovado && d.motivoRecusa && (
                        <div style={{ fontSize: '11px', color: '#f87171', marginTop: '4px', background: 'rgba(239, 68, 68, 0.1)', padding: '4px 6px', borderRadius: '4px' }}>
                          Recusa: {d.motivoRecusa}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* COLUNA DIREITA: VISUALIZADOR DO DOCUMENTO SELECIONADO & AÇÕES */}
          <div
            style={{
              flex: 1,
              background: '#090d16',
              display: 'flex',
              flexDirection: 'column',
              padding: '16px 20px',
              overflowY: 'auto',
            }}
          >
            {docSelecionado ? (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                {/* Header do Visualizador */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid #1e293b' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', color: '#f8fafc', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{formatarNomeTipoDocumento(docSelecionado.tipoDocumento).icone}</span>
                      <span>{formatarNomeTipoDocumento(docSelecionado.tipoDocumento).titulo}</span>
                    </h3>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                      {docSelecionado.nomeOriginal} • {(Number(docSelecionado.tamanhoBytes) / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>

                  {/* Ações de Avaliação do Documento */}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleAprovarDoc(docSelecionado)}
                      style={{
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        border: '1px solid #34d399',
                        padding: '8px 14px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12.5px',
                        cursor: 'pointer',
                      }}
                    >
                      ✔ Aprovar Documento
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAbrirRecusa(docSelecionado)}
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        padding: '8px 14px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12.5px',
                        cursor: 'pointer',
                      }}
                    >
                      ✖ Recusar / Pedir Reenvio
                    </button>
                    <a
                      href={resolverUrlArquivo(docSelecionado.urlArquivo)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: '#1e293b',
                        color: '#38bdf8',
                        border: '1px solid #334155',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        fontWeight: 600,
                        fontSize: '12.5px',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      🔗 Abrir Original
                    </a>
                  </div>
                </div>

                {/* Exibição do Arquivo (Imagem ou PDF) */}
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    minHeight: '380px',
                    position: 'relative',
                  }}
                >
                  {docSelecionado.mimetype === 'application/pdf' ? (
                    <iframe
                      src={resolverUrlArquivo(docSelecionado.urlArquivo)}
                      title={docSelecionado.nomeOriginal}
                      style={{ width: '100%', height: '100%', minHeight: '450px', border: 'none' }}
                    />
                  ) : (
                    <img
                      src={resolverUrlArquivo(docSelecionado.urlArquivo)}
                      alt={docSelecionado.tipoDocumento}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '480px',
                        objectFit: 'contain',
                        borderRadius: '6px',
                      }}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                Selecione um documento à esquerda para visualizá-lo e avaliá-lo.
              </div>
            )}
          </div>
        </div>

        {/* MODAL PARA FIRMAR CONTRATO DE TRABALHO PELA COORDENAÇÃO / GESTORA */}
        {modalContratoAberto && (
          <div className="modal-backdrop" style={{ zIndex: 9999 }}>
            <div className="modal-card" style={{ maxWidth: '520px', width: '90%' }}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '22px' }}>✍️</span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: '#10b981' }}>
                      Validar & Firmar Contrato de Trabalho
                    </h3>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                      Aprovação oficial da Coordenação / Gestora do departamento
                    </p>
                  </div>
                </div>
                <button type="button" className="btn-close" onClick={() => setModalContratoAberto(false)}>
                  ✕
                </button>
              </div>

              <form onSubmit={handleFirmarContrato} style={{ padding: '16px 20px' }}>
                <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '8px', padding: '12px', marginBottom: '14px', fontSize: '13px' }}>
                  <div>Candidato: <strong style={{ color: '#f8fafc' }}>{candidato?.nomeCandidato}</strong></div>
                  <div>Vaga: <strong style={{ color: '#f8fafc' }}>{candidato?.cargoPretendido || 'Geral'}</strong> • Filial: <strong style={{ color: '#f8fafc' }}>{candidato?.filial}</strong></div>
                  {candidato?.agendamentoProtocolo && (
                    <div style={{ fontSize: '12px', color: '#38bdf8', marginTop: '2px' }}>
                      Originado de Entrevista: {candidato.agendamentoProtocolo}
                    </div>
                  )}
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                    Observações da Coordenação / Gestora:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Documentos conferidos e aprovados. Contrato emitido para início em dd/mm/aaaa..."
                    value={observacoesContrato}
                    onChange={(e) => setObservacoesContrato(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setModalContratoAberto(false)}
                    style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', padding: '9px 14px', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={salvandoContrato}
                    style={{
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      border: '1px solid #34d399',
                      padding: '9px 20px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
                    }}
                  >
                    {salvandoContrato ? 'Processando...' : 'Confirmar & Firmar Contrato'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DE RECUSA COM MOTIVO */}
        {modalRecusaAberto && docParaRecusar && (
          <div className="modal-backdrop" style={{ zIndex: 9999 }}>
            <div className="modal-card" style={{ maxWidth: '480px', width: '90%' }}>
              <div className="modal-header">
                <h3 style={{ margin: 0, fontSize: '16px', color: '#f87171' }}>
                  Recusar Documento: {formatarNomeTipoDocumento(docParaRecusar.tipoDocumento).titulo}
                </h3>
                <button type="button" className="btn-close" onClick={() => setModalRecusaAberto(false)}>
                  ✕
                </button>
              </div>

              <form onSubmit={handleConfirmarRecusa} style={{ padding: '16px 20px' }}>
                <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#cbd5e1' }}>
                  Informe o motivo da recusa. Essa mensagem será exibida na tela do celular do candidato para orientar o reenvio:
                </p>

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                    Motivo Predefinido:
                  </label>
                  <select
                    value={motivoPredefinido}
                    onChange={(e) => setMotivoPredefinido(e.target.value)}
                    style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '9px 12px', color: '#f8fafc', fontSize: '13px' }}
                  >
                    {MOTIVOS_PREDEFINIDOS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>
                    Complemento / Instruções adicionais para o candidato:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Por favor, retire o documento do plástico e tire a foto em local bem iluminado..."
                    value={motivoRecusa}
                    onChange={(e) => setMotivoRecusa(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', fontSize: '13px' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setModalRecusaAberto(false)}
                    style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', padding: '9px 14px', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Confirmar Recusa e Notificar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* MODAL DE CONSULTAR E EMITIR ANTECEDENTES CRIMINAIS */}
        {modalAntecedentesAberto && (
          <div
            className="modal-backdrop"
            style={{ zIndex: 1100 }}
            onClick={() => setModalAntecedentesAberto(false)}
          >
            <div
              className="modal-card"
              style={{
                maxWidth: '980px',
                width: '95%',
                maxHeight: '92vh',
                overflowY: 'auto',
                padding: 0,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <TelaAntecedentesCriminais
                candidatoDados={{
                  nome: candidato?.nomeCandidato,
                  nomeCandidato: candidato?.nomeCandidato,
                  cpf: candidato?.cpf,
                  rg: candidato?.rg,
                }}
                candidatoId={candidato?.id}
                onAnexarCertidao={async () => {
                  await carregarDetalhes();
                  onAtualizacao?.();
                  setModalAntecedentesAberto(false);
                }}
                onVoltar={() => setModalAntecedentesAberto(false)}
              />
            </div>
          </div>
        )}
        {/* MODAL DE INSERIR DOCUMENTOS DIRETAMENTE NO CANDIDATO */}
        <ModalProcessoSeletivoAdmissao
          isOpen={modalInserirDocsAberto}
          onClose={() => setModalInserirDocsAberto(false)}
          candidatoNome={candidato?.nomeCandidato || ''}
          candidatoDocumento={candidato?.cpf || ''}
          candidatoTelefone={candidato?.telefoneCandidato || ''}
          filial={candidato?.filial || 'Matriz'}
          cargoPretendido={candidato?.cargoPretendido || ''}
          candidatoApto={candidato?.candidatoApto}
          documentosAdmissao={candidato?.documentos || []}
          setDocumentosAdmissao={async (novosDocs) => {
            if (candidato?.id) {
              await sincronizarDocumentosCandidatoRH(candidato.id, novosDocs);
              await carregarDetalhes();
              onAtualizacao?.();
            }
          }}
        />
      </div>
    </div>
  );
}

