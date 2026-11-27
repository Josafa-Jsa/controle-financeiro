// src/components/Modais/ModalDetalhesAgendamento.jsx
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { resolverUrlArquivo } from '../../services/admissaoService';
import { formatarNomeTipoDocumento } from '../../utils/admissaoDocs';
import ModalEnviarWhatsApp from '../../components/Modais/ModalEnviarWhatsApp';
import ModalVisualizadorDocumento from '../../components/Modais/ModalVisualizadorDocumento';
import { gerarFichaAgendamentoBlob } from '../../utils/gerarFichaAgendamentoPDF';

export default function ModalDetalhesAgendamento({
  isOpen,
  onClose,
  agendamento,
  onEdit,
  onAbrirProcessoSeletivo,
}) {
  const [modalWppOpen, setModalWppOpen] = useState(false);
  const [modalVisualizadorOpen, setModalVisualizadorOpen] = useState(false);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [carregandoPdf, setCarregandoPdf] = useState(false);

  if (!isOpen || !agendamento) return null;

  const formatDateBR = (iso) => {
    if (!iso) return '-';
    try {
      const [ano, mes, dia] = iso.slice(0, 10).split('-');
      return `${dia}/${mes}/${ano}`;
    } catch {
      return iso;
    }
  };

  const handleSendWhatsApp = () => {
    const telefoneLimpo = String(agendamento.clienteTelefone || '').replace(/\D/g, '');
    const dataFmt = formatDateBR(agendamento.dataAgendamento);

    const mensagem = encodeURIComponent(
      `*JSA SOLUÇÕES TECNOLÓGICAS • COMPROVANTE DE AGENDAMENTO*\n\n` +
      `📌 *Protocolo:* ${agendamento.protocolo}\n` +
      `👤 *Cliente:* ${agendamento.clienteNome}\n` +
      `🔧 *Serviço:* ${agendamento.servicoTipo}\n` +
      `📍 *Filial/Local:* ${agendamento.filial}\n` +
      `📅 *Data:* ${dataFmt} às ${agendamento.horario || '09:00'} (${agendamento.turno || 'Manhã'})\n` +
      `👨‍🔧 *Técnico Responsável:* ${agendamento.tecnicoResponsavel || 'Técnico JSA'}\n` +
      (agendamento.endereco ? `🏢 *Endereço/Setor:* ${agendamento.endereco}\n` : '') +
      `⚡ *Status Atual:* ${agendamento.status || 'Agendado'}\n` +
      (agendamento.observacoes ? `📝 *Observações:* ${agendamento.observacoes}\n` : '') +
      `\n_Mensagem automática gerada pelo sistema de Gestão JSA._`
    );

    const url = telefoneLimpo
      ? `https://wa.me/55${telefoneLimpo}?text=${mensagem}`
      : `https://wa.me/?text=${mensagem}`;

    window.open(url, '_blank');
    toast.success('Abrindo WhatsApp para envio do comprovante!');
  };

  const handlePrint = async () => {
    try {
      setCarregandoPdf(true);
      toast.info('Gerando Ficha Oficial para visualização...');
      const blob = await gerarFichaAgendamentoBlob(agendamento);
      setPdfBlob(blob);
      setModalVisualizadorOpen(true);
    } catch (err) {
      console.error('Erro ao gerar documento da ficha:', err);
      toast.error('Falha ao gerar documento da ficha para impressão.');
    } finally {
      setCarregandoPdf(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Agendado': return 'status-agendado';
      case 'Em Andamento': return 'status-andamento';
      case 'Concluído': return 'status-concluido';
      case 'Cancelado': return 'status-cancelado';
      case 'Reagendado': return 'status-reagendado';
      default: return 'status-agendado';
    }
  };

  return (
    <div className="agd-modal-backdrop" onClick={onClose}>
      <div className="agd-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="agd-modal-header">
          <h2>
            <span>📋 Ficha do Agendamento</span>
            <span style={{ fontSize: '0.95rem', color: '#38bdf8', fontFamily: 'monospace' }}>
              {agendamento.protocolo}
            </span>
          </h2>
          <button type="button" className="agd-modal-close" onClick={onClose} title="Fechar">
            ✕
          </button>
        </div>

        <div className="agd-modal-body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <span className={`agd-badge-status ${getStatusBadgeClass(agendamento.status)}`}>
              ● {agendamento.status}
            </span>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
              Registrado por: <strong>{agendamento.criadoPor || 'Sistema'}</strong>
            </span>
          </div>

          <div className="agd-form-grid" style={{ marginTop: '8px' }}>
            <div className="agd-item-card" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
              <span className="agd-kpi-label">Cliente / Local</span>
              <strong style={{ fontSize: '1.05rem', color: '#f8fafc' }}>{agendamento.clienteNome}</strong>
              {agendamento.clienteDocumento && (
                <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Doc: {agendamento.clienteDocumento}</span>
              )}
            </div>

            <div className="agd-item-card" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
              <span className="agd-kpi-label">Telefone / Contato</span>
              <strong style={{ fontSize: '1.05rem', color: '#38bdf8' }}>
                {agendamento.clienteTelefone || 'Não informado'}
              </strong>
            </div>

            <div className="agd-item-card" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
              <span className="agd-kpi-label">Tipo de Serviço</span>
              <strong style={{ fontSize: '0.95rem', color: '#f8fafc' }}>{agendamento.servicoTipo}</strong>
              <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Unidade: {agendamento.filial}</span>
            </div>

            <div className="agd-item-card" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
              <span className="agd-kpi-label">Data & Horário</span>
              <strong style={{ fontSize: '0.95rem', color: '#fbbf24' }}>
                📅 {formatDateBR(agendamento.dataAgendamento)} às {agendamento.horario || '09:00'}
              </strong>
              <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Turno: {agendamento.turno}</span>
            </div>

            <div className="agd-item-card col-span-2" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
              <span className="agd-kpi-label">Técnico Responsável</span>
              <strong style={{ fontSize: '0.95rem', color: '#34d399' }}>
                👨‍🔧 {agendamento.tecnicoResponsavel || 'Equipe JSA'}
              </strong>
            </div>

            {agendamento.endereco && (
              <div className="agd-item-card col-span-2" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
                <span className="agd-kpi-label">Endereço / Setor</span>
                <span style={{ color: '#e2e8f0', fontSize: '0.9rem' }}>📍 {agendamento.endereco}</span>
              </div>
            )}

            {agendamento.observacoes && (
              <div className="agd-item-card col-span-2" style={{ background: 'rgba(30, 41, 59, 0.5)' }}>
                <span className="agd-kpi-label">Observações e Detalhes</span>
                <p style={{ margin: '4px 0 0 0', color: '#cbd5e1', fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>
                  {agendamento.observacoes}
                </p>
              </div>
            )}

            {/* SEÇÃO DE ADMISSÃO DIGITAL & STATUS DE APTIDÃO */}
            {(agendamento.candidatoApto || (Array.isArray(agendamento.documentosAdmissao) && agendamento.documentosAdmissao.length > 0) || agendamento.servicoTipo === 'Entrevista de Emprego / Admissão') && (
              <div
                className="agd-item-card col-span-2"
                style={{
                  background: agendamento.candidatoApto ? 'rgba(16, 185, 129, 0.08)' : 'rgba(15, 23, 42, 0.8)',
                  border: `1.5px solid ${agendamento.candidatoApto ? 'rgba(16, 185, 129, 0.4)' : '#334155'}`,
                  borderRadius: '10px',
                  padding: '14px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>🎓</span>
                    <div>
                      <span className="agd-kpi-label" style={{ color: '#38bdf8' }}>Admissão Digital & Recursos Humanos</span>
                      <strong style={{ display: 'block', color: '#f8fafc', fontSize: '0.98rem' }}>
                        {agendamento.cargoPretendido ? `Vaga: ${agendamento.cargoPretendido}` : 'Entrevista de Admissão'}
                        {agendamento.setorPretendido && ` • Setor: ${agendamento.setorPretendido}`}
                      </strong>
                    </div>
                  </div>

                  {agendamento.candidatoApto ? (
                    <span
                      style={{
                        background: 'rgba(16, 185, 129, 0.2)',
                        border: '1px solid #10b981',
                        color: '#34d399',
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                      }}
                    >
                      ✅ Candidato Apto para Trabalhar
                    </span>
                  ) : (
                    <span
                      style={{
                        background: 'rgba(251, 191, 36, 0.15)',
                        border: '1px solid rgba(251, 191, 36, 0.35)',
                        color: '#fbbf24',
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                      }}
                    >
                      ⏳ Avaliação Pendente
                    </span>
                  )}
                </div>

                {agendamento.emailCandidato && (
                  <div style={{ fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '8px' }}>
                    📧 <strong>E-mail:</strong> {agendamento.emailCandidato}
                  </div>
                )}

                {/* Documentos Anexados */}
                <div style={{ marginTop: '8px' }}>
                  <span style={{ fontSize: '11.5px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                    Documentos Anexados ({Array.isArray(agendamento.documentosAdmissao) ? agendamento.documentosAdmissao.length : 0}):
                  </span>

                  {Array.isArray(agendamento.documentosAdmissao) && agendamento.documentosAdmissao.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px', marginTop: '6px' }}>
                      {agendamento.documentosAdmissao.map((doc, idx) => {
                        const info = formatarNomeTipoDocumento(doc.tipoDocumento);
                        return (
                          <a
                            key={idx}
                            href={resolverUrlArquivo(doc.urlArquivo || doc.caminhoArquivo)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              background: '#111827',
                              border: '1px solid #1e293b',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              textDecoration: 'none',
                              color: '#f8fafc',
                              fontSize: '12px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                              <span>{info.icone}</span>
                              <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                {info.titulo}
                              </span>
                            </div>
                            <span style={{ color: '#38bdf8', fontSize: '11px', fontWeight: 700 }}>Abrir ↗</span>
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>
                      Nenhum documento anexado no momento do agendamento.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="agd-modal-footer">
          <button
            type="button"
            className="btn-agd-secondary"
            onClick={() => setModalWppOpen(true)}
            title="Enviar comprovante e detalhes para WhatsApp"
            style={{ color: '#4ade80' }}
          >
            💬 Enviar WhatsApp
          </button>
          <button
            type="button"
            className="btn-agd-secondary"
            onClick={handlePrint}
            disabled={carregandoPdf}
            title="Visualizar e Imprimir Ficha Oficial no sistema"
          >
            {carregandoPdf ? '⏳ Gerando...' : '🖨️ Imprimir Ficha'}
          </button>
          {onAbrirProcessoSeletivo && (
            <button
              type="button"
              className="btn-agd-secondary"
              onClick={() => {
                onClose();
                onAbrirProcessoSeletivo(agendamento);
              }}
              style={{ color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' }}
              title="Abrir Processo Seletivo para Anexar Documentos"
            >
              🎓 Processo Seletivo
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              className="btn-agd-primary"
              onClick={() => {
                onClose();
                onEdit(agendamento);
              }}
            >
              ✏️ Editar
            </button>
          )}
        </div>
      </div>

      {/* MODAL GLOBAL ENVIAR WHATSAPP */}
      <ModalEnviarWhatsApp
        isOpen={modalWppOpen}
        onClose={() => setModalWppOpen(false)}
        destinatario={agendamento}
        tipoInicial={agendamento?.candidatoApto ? 'apto' : (agendamento?.servicoTipo === 'Entrevista de Emprego / Admissão' ? 'entrevista' : 'comprovante')}
      />

      {/* MODAL NATIVO VISUALIZADOR DE DOCUMENTO / IMPRESSÃO */}
      <ModalVisualizadorDocumento
        isOpen={modalVisualizadorOpen}
        onClose={() => setModalVisualizadorOpen(false)}
        titulo={`Ficha Oficial de Agendamento: ${agendamento?.protocolo || ''}`}
        subtitulo={`Cliente / Solicitante: ${agendamento?.clienteNome || ''} • ${agendamento?.servicoTipo || ''}`}
        blob={pdfBlob}
        nomeArquivo={`Ficha_${(agendamento?.protocolo || 'agendamento').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`}
      />
    </div>
  );
}
