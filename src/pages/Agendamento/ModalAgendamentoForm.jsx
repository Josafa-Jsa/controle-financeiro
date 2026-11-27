// src/components/Modais/ModalAgendamentoForm.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { getUser } from '../../auth/auth';
import { uploadArquivoAdmissaoAvulso } from '../../services/admissaoService';
import { DOCUMENTOS_ADMISSAO_LISTA } from '../../utils/admissaoDocs';
import ModalProcessoSeletivoAdmissao from './ModalProcessoSeletivoAdmissao';
import ModalEnviarWhatsApp from '../../components/Modais/ModalEnviarWhatsApp';
import {
  notificarEventoWhatsApp,
  templateConfirmacaoEntrevista,
  templateCandidatoApto,
} from '../../services/whatsappNotificationService';

export const TIPOS_SERVICOS = [
  'Entrevista de Emprego / Admissão',
  'Manutenção de PDV / Caixas',
  'Instalação de Câmeras CFTV',
  'Calibração de Balanças',
  'Suporte de Rede e Internet',
  'Manutenção Preventiva',
  'Manutenção Corretiva',
  'Troca de Equipamento / Hardware',
  'Entrega / Descarga de Cargas',
  'Visita Técnica Geral',
  'Outro',
];

export const FILIAIS = [
  'Filial 1',
  'Filial 2',
  'Filial 3',
  'Filial 4',
  'Filial 5',
  'Filial 6',
  'Filial 7',
  'Fazenda Triunfo',
  'Fazenda Modelo',
  'RH - Recursos Humanos',
  'Filial Particular',
];

export const TECNICOS_PADRAO = [
  'Carlos Eduardo',
  'Marcos Vinicius',
  'Roberto Souza',
  'Equipe Suporte JSA',
  'Recrutamento / RH',
  'Técnico de Plantão',
  'Terceirizado / Especialista',
];

const formatWhatsApp = (value) => {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

export default function ModalAgendamentoForm({ isOpen, onClose, onSave, agendamentoParaEditar }) {
  const isEditing = Boolean(agendamentoParaEditar && agendamentoParaEditar.id);

  const [clienteNome, setClienteNome] = useState('');
  const [clienteDocumento, setClienteDocumento] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [servicoTipo, setServicoTipo] = useState(TIPOS_SERVICOS[0]);
  const [servicoCustom, setServicoCustom] = useState('');
  const [tecnicoResponsavel, setTecnicoResponsavel] = useState(TECNICOS_PADRAO[0]);
  const [tecnicoCustom, setTecnicoCustom] = useState('');
  const [filial, setFilial] = useState('Filial 1');
  const [dataAgendamento, setDataAgendamento] = useState('');
  const [horario, setHorario] = useState('09:00');
  const [turno, setTurno] = useState('Manhã');
  const [endereco, setEndereco] = useState('');
  const [status, setStatus] = useState('Agendado');
  const [observacoes, setObservacoes] = useState('');

  // Campos específicos de Admissão Digital / Candidato
  const [candidatoApto, setCandidatoApto] = useState(false);
  const [cargoPretendido, setCargoPretendido] = useState('');
  const [setorPretendido, setSetorPretendido] = useState('');
  const [emailCandidato, setEmailCandidato] = useState('');
  const [documentosAdmissao, setDocumentosAdmissao] = useState([]);
  const [uploadingTipo, setUploadingTipo] = useState(null);
  const [exibirSecaoAdmissao, setExibirSecaoAdmissao] = useState(false);
  const [modalProcessoSeletivoOpen, setModalProcessoSeletivoOpen] = useState(false);
  const [modalWppOpen, setModalWppOpen] = useState(false);
  const [notificarWhatsApp, setNotificarWhatsApp] = useState(true);

  useEffect(() => {
    if (isOpen) {
      if (agendamentoParaEditar) {
        setClienteNome(agendamentoParaEditar.clienteNome || '');
        setClienteDocumento(agendamentoParaEditar.clienteDocumento || '');
        setClienteTelefone(formatWhatsApp(agendamentoParaEditar.clienteTelefone || ''));
        
        if (TIPOS_SERVICOS.includes(agendamentoParaEditar.servicoTipo)) {
          setServicoTipo(agendamentoParaEditar.servicoTipo);
          setServicoCustom('');
        } else {
          setServicoTipo('Outro');
          setServicoCustom(agendamentoParaEditar.servicoTipo || '');
        }

        if (TECNICOS_PADRAO.includes(agendamentoParaEditar.tecnicoResponsavel)) {
          setTecnicoResponsavel(agendamentoParaEditar.tecnicoResponsavel);
          setTecnicoCustom('');
        } else {
          setTecnicoResponsavel('Outro');
          setTecnicoCustom(agendamentoParaEditar.tecnicoResponsavel || '');
        }

        setFilial(agendamentoParaEditar.filial || 'Filial 1');
        setDataAgendamento(agendamentoParaEditar.dataAgendamento || new Date().toISOString().slice(0, 10));
        setHorario(agendamentoParaEditar.horario || '09:00');
        setTurno(agendamentoParaEditar.turno || 'Manhã');
        setEndereco(agendamentoParaEditar.endereco || '');
        setStatus(agendamentoParaEditar.status || 'Agendado');
        setObservacoes(agendamentoParaEditar.observacoes || '');

        setCandidatoApto(Boolean(agendamentoParaEditar.candidatoApto));
        setCargoPretendido(agendamentoParaEditar.cargoPretendido || '');
        setSetorPretendido(agendamentoParaEditar.setorPretendido || '');
        setEmailCandidato(agendamentoParaEditar.emailCandidato || '');
        setDocumentosAdmissao(Array.isArray(agendamentoParaEditar.documentosAdmissao) ? agendamentoParaEditar.documentosAdmissao : []);
        setExibirSecaoAdmissao(
          agendamentoParaEditar.servicoTipo === 'Entrevista de Emprego / Admissão' ||
          Boolean(agendamentoParaEditar.candidatoApto) ||
          (Array.isArray(agendamentoParaEditar.documentosAdmissao) && agendamentoParaEditar.documentosAdmissao.length > 0)
        );
      } else {
        // Reset para novo cadastro
        setClienteNome('');
        setClienteDocumento('');
        setClienteTelefone('');
        setServicoTipo(TIPOS_SERVICOS[0]);
        setServicoCustom('');
        setTecnicoResponsavel(TECNICOS_PADRAO[4] || TECNICOS_PADRAO[0]); // Recrutamento / RH
        setTecnicoCustom('');
        setFilial('Filial 1');
        setDataAgendamento(new Date().toISOString().slice(0, 10));
        setHorario('09:00');
        setTurno('Manhã');
        setEndereco('');
        setStatus('Agendado');
        setObservacoes('');
        setCandidatoApto(false);
        setCargoPretendido('');
        setSetorPretendido('');
        setEmailCandidato('');
        setDocumentosAdmissao([]);
        setExibirSecaoAdmissao(true); // Default ativo para Entrevista
      }
    }
  }, [isOpen, agendamentoParaEditar]);

  if (!isOpen) return null;

  const handleUploadDoc = async (tipo, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingTipo(tipo);
      const res = await uploadArquivoAdmissaoAvulso(file, tipo);
      if (res?.documento) {
        setDocumentosAdmissao((prev) => [
          ...prev.filter((d) => d.tipoDocumento !== tipo),
          res.documento,
        ]);
        toast.success(`Documento "${file.name}" anexado!`);
      }
    } catch (err) {
      console.error('Erro ao anexar arquivo:', err);
      toast.error('Erro ao fazer upload do arquivo.');
    } finally {
      setUploadingTipo(null);
      e.target.value = '';
    }
  };

  const handleRemoverDoc = (tipo) => {
    setDocumentosAdmissao((prev) => prev.filter((d) => d.tipoDocumento !== tipo));
    toast.info('Documento desvinculado.');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!clienteNome.trim()) {
      toast.warning('Por favor, informe o nome do cliente ou solicitante.');
      return;
    }

    if (!dataAgendamento) {
      toast.warning('Por favor, selecione a data do agendamento.');
      return;
    }

    const servicoFinal = servicoTipo === 'Outro' ? (servicoCustom.trim() || 'Serviço Geral') : servicoTipo;
    const tecnicoFinal = tecnicoResponsavel === 'Outro' ? (tecnicoCustom.trim() || 'Técnico Não Informado') : tecnicoResponsavel;

    const loggedUser = getUser();

    const payload = {
      ...(agendamentoParaEditar || {}),
      clienteNome: clienteNome.trim(),
      clienteDocumento: clienteDocumento.trim(),
      clienteTelefone: clienteTelefone.trim(),
      servicoTipo: servicoFinal,
      tecnicoResponsavel: tecnicoFinal,
      filial,
      dataAgendamento,
      horario,
      turno,
      endereco: endereco.trim(),
      status,
      observacoes: observacoes.trim(),
      candidatoApto,
      cargoPretendido: cargoPretendido.trim(),
      setorPretendido: setorPretendido.trim(),
      emailCandidato: emailCandidato.trim(),
      documentosAdmissao,
      usuarioNome: loggedUser?.name || loggedUser?.nome || 'Usuário do Sistema',
      usuarioWhatsapp: loggedUser?.whatsapp || loggedUser?.telefone || '',
      criadoPor: agendamentoParaEditar?.criadoPor || loggedUser?.name || loggedUser?.nome || 'Sistema',
    };

    if (notificarWhatsApp && clienteTelefone) {
      const texto = candidatoApto
        ? templateCandidatoApto(payload)
        : templateConfirmacaoEntrevista(payload);

      notificarEventoWhatsApp({
        nome: clienteNome.trim(),
        clienteNome: clienteNome.trim(),
        telefone: clienteTelefone.trim(),
        clienteTelefone: clienteTelefone.trim(),
        tipo: candidatoApto ? 'Candidato Apto • Contratação' : 'Confirmação de Agendamento',
        titulo: candidatoApto ? 'Candidato Apto para Contratação' : 'Confirmação de Agendamento',
        mensagem: texto,
        contexto: `${cargoPretendido.trim() || servicoFinal} • ${filial}`,
      });
    }

    onSave(payload);
  };

  const isFluxoEntrevista = servicoTipo === 'Entrevista de Emprego / Admissão' || exibirSecaoAdmissao;

  return (
    <>
      <div className="agd-modal-backdrop" onClick={onClose}>
        <div className="agd-modal-container" style={{ maxWidth: '820px', width: '95%', maxHeight: '92vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
          <div className="agd-modal-header">
          <h2>
            <span>{isEditing ? '✏️ Editar Agendamento' : '📅 Novo Agendamento'}</span>
            {isFluxoEntrevista && (
              <span style={{ fontSize: '11.5px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.35)', padding: '3px 8px', borderRadius: '12px', fontWeight: 600 }}>
                Admissão / Entrevista RH
              </span>
            )}
          </h2>
          <button type="button" className="agd-modal-close" onClick={onClose} title="Fechar">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="agd-modal-body">
            <div className="agd-form-grid">
              {/* Cliente / Candidato / Solicitante */}
              <div className="agd-form-group col-span-2">
                <label className="agd-form-label">
                  {isFluxoEntrevista ? 'Nome Completo do Candidato / Solicitante' : 'Cliente / Solicitante / Local'} <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="agd-form-input"
                  placeholder={isFluxoEntrevista ? 'Ex: Maria Eduarda da Silva' : 'Ex: Supermercado Big Master - Filial 1'}
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  required
                />
              </div>

              {/* Telefone / WhatsApp */}
              <div className="agd-form-group">
                <label className="agd-form-label">Telefone / WhatsApp</label>
                <input
                  type="text"
                  className="agd-form-input"
                  placeholder="(00) 00000-0000"
                  value={clienteTelefone}
                  onChange={(e) => setClienteTelefone(formatWhatsApp(e.target.value))}
                />
              </div>

              {/* CPF / CNPJ */}
              <div className="agd-form-group">
                <label className="agd-form-label">CPF ou RG</label>
                <input
                  type="text"
                  className="agd-form-input"
                  placeholder="000.000.000-00"
                  value={clienteDocumento}
                  onChange={(e) => setClienteDocumento(e.target.value)}
                />
              </div>

              {/* Tipo de Serviço */}
              <div className="agd-form-group">
                <label className="agd-form-label">
                  Tipo de Serviço <span className="req">*</span>
                </label>
                <select
                  className="agd-form-select"
                  value={servicoTipo}
                  onChange={(e) => {
                    const novoServico = e.target.value;
                    setServicoTipo(novoServico);
                    if (novoServico === 'Entrevista de Emprego / Admissão') {
                      setExibirSecaoAdmissao(true);
                      setTecnicoResponsavel('Recrutamento / RH');
                    }
                  }}
                >
                  {TIPOS_SERVICOS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filial */}
              <div className="agd-form-group">
                <label className="agd-form-label">
                  Filial <span className="req">*</span>
                </label>
                <select
                  className="agd-form-select"
                  value={filial}
                  onChange={(e) => setFilial(e.target.value)}
                >
                  {FILIAIS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              {/* Se serviço for 'Outro' */}
              {servicoTipo === 'Outro' && (
                <div className="agd-form-group col-span-2">
                  <label className="agd-form-label">Especifique o Tipo de Serviço</label>
                  <input
                    type="text"
                    className="agd-form-input"
                    placeholder="Descreva o serviço a ser realizado"
                    value={servicoCustom}
                    onChange={(e) => setServicoCustom(e.target.value)}
                  />
                </div>
              )}

              {/* Técnico / Responsável */}
              <div className="agd-form-group">
                <label className="agd-form-label">
                  {isFluxoEntrevista ? 'Entrevistador / Responsável' : 'Técnico Responsável'} <span className="req">*</span>
                </label>
                <select
                  className="agd-form-select"
                  value={tecnicoResponsavel}
                  onChange={(e) => setTecnicoResponsavel(e.target.value)}
                >
                  {TECNICOS_PADRAO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  <option value="Outro">Outro Responsável...</option>
                </select>
              </div>

              {/* Se técnico for Outro */}
              {tecnicoResponsavel === 'Outro' && (
                <div className="agd-form-group">
                  <label className="agd-form-label">Nome do Responsável</label>
                  <input
                    type="text"
                    className="agd-form-input"
                    placeholder="Nome do profissional"
                    value={tecnicoCustom}
                    onChange={(e) => setTecnicoCustom(e.target.value)}
                  />
                </div>
              )}

              {/* Status do Agendamento */}
              <div className="agd-form-group">
                <label className="agd-form-label">Status</label>
                <select
                  className="agd-form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="Agendado">📅 Agendado</option>
                  <option value="Em Andamento">⏳ Em Andamento</option>
                  <option value="Concluído">✅ Concluído</option>
                  <option value="Cancelado">❌ Cancelado</option>
                  <option value="Reagendado">🔄 Reagendado</option>
                </select>
              </div>

              {/* Data do Agendamento */}
              <div className="agd-form-group">
                <label className="agd-form-label">
                  Data do Agendamento <span className="req">*</span>
                </label>
                <input
                  type="date"
                  className="agd-form-input"
                  value={dataAgendamento}
                  onChange={(e) => setDataAgendamento(e.target.value)}
                  required
                />
              </div>

              {/* Horário & Turno */}
              <div className="agd-form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label className="agd-form-label">Horário</label>
                  <input
                    type="time"
                    className="agd-form-input"
                    value={horario}
                    onChange={(e) => setHorario(e.target.value)}
                  />
                </div>
                <div>
                  <label className="agd-form-label">Turno</label>
                  <select
                    className="agd-form-select"
                    value={turno}
                    onChange={(e) => setTurno(e.target.value)}
                  >
                    <option value="Manhã">Manhã</option>
                    <option value="Tarde">Tarde</option>
                    <option value="Noite">Noite</option>
                  </select>
                </div>
              </div>

              {/* Endereço / Local / Setor */}
              <div className="agd-form-group col-span-2">
                <label className="agd-form-label">Local / Sala de Entrevista / Setor</label>
                <input
                  type="text"
                  className="agd-form-input"
                  placeholder="Ex: Sala de Reunião RH / Sala 02 - Matriz"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                />
              </div>

              {/* BOTÃO PROCESSO SELETIVO & ANEXO DE DOCUMENTOS DO CANDIDATO */}
              <div
                className="agd-form-group col-span-2"
                style={{
                  background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.85) 0%, rgba(30, 41, 59, 0.65) 100%)',
                  border: candidatoApto ? '1.5px solid #10b981' : '1.5px solid #38bdf8',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  margin: '8px 0',
                  boxShadow: candidatoApto ? '0 4px 16px rgba(16, 185, 129, 0.18)' : '0 4px 16px rgba(56, 189, 248, 0.12)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        background: candidatoApto ? 'rgba(16, 185, 129, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '22px',
                        border: `1px solid ${candidatoApto ? '#10b981' : '#38bdf8'}`,
                      }}
                    >
                      🎓
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', color: '#f8fafc', fontWeight: 800 }}>
                        Processo Seletivo & Documentação de Admissão
                      </h4>
                      <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                        {cargoPretendido ? `Cargo: ${cargoPretendido} • ` : ''}Anexe os documentos do candidato e defina a aptidão para contratação.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {candidatoApto ? (
                      <span style={{ fontSize: '11px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid #10b981', padding: '3px 8px', borderRadius: '6px', fontWeight: 700 }}>
                        ✅ APTO CONTRATAÇÃO
                      </span>
                    ) : (
                      <span style={{ fontSize: '11px', background: 'rgba(148, 163, 184, 0.15)', color: '#94a3b8', border: '1px solid #334155', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                        ⏳ Em Avaliação
                      </span>
                    )}
                    <span style={{ fontSize: '11px', background: '#0284c7', color: '#ffffff', padding: '4px 9px', borderRadius: '6px', fontWeight: 700 }}>
                      📁 {documentosAdmissao.length} doc(s)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalProcessoSeletivoOpen(true)}
                  style={{
                    width: '100%',
                    background: candidatoApto
                      ? 'linear-gradient(135deg, #059669 0%, #047857 100%)'
                      : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    border: `1px solid ${candidatoApto ? '#10b981' : '#38bdf8'}`,
                    borderRadius: '8px',
                    padding: '11px 16px',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: candidatoApto
                      ? '0 4px 14px rgba(5, 150, 105, 0.35)'
                      : '0 4px 14px rgba(2, 132, 199, 0.35)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <span>📎</span>
                  <span>Abrir Processo Seletivo para Anexar Documentos</span>
                  <span>↗</span>
                </button>
              </div>

              {/* Observações */}
              <div className="agd-form-group col-span-2">
                <label className="agd-form-label">Observações e Recomendações</label>
                <textarea
                  rows="2"
                  className="agd-form-textarea"
                  placeholder="Detalhes adicionais sobre a entrevista, impressões, feedback ou requisitos..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </div>

              {/* OPÇÃO DE NOTIFICAÇÃO VIA WHATSAPP */}
              <div className="agd-form-group col-span-2" style={{ marginTop: '4px' }}>
                <div style={{ padding: '10px 14px', background: 'rgba(37, 211, 102, 0.08)', border: '1px solid rgba(37, 211, 102, 0.3)', borderRadius: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={notificarWhatsApp}
                      onChange={(e) => setNotificarWhatsApp(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#25d366', cursor: 'pointer' }}
                    />
                    <div>
                      <strong style={{ fontSize: '13px', color: '#25d366', display: 'block' }}>
                        💬 Notificar candidato(a) / solicitante via WhatsApp ao salvar
                      </strong>
                      <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                        Gera notificação formatada para envio no WhatsApp e aciona o Assistente JSA.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="agd-modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <button
                type="button"
                onClick={() => setModalWppOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.2) 0%, rgba(18, 140, 126, 0.2) 100%)',
                  border: '1px solid #25d366',
                  color: '#25d366',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                title="Pré-visualizar e disparar mensagem no WhatsApp agora"
              >
                <span>💬</span> WhatsApp Candidato
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn-agd-secondary" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-agd-primary"
                style={candidatoApto ? { background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', border: '1px solid #34d399' } : {}}
              >
                {isEditing
                  ? (candidatoApto ? '💾 Salvar (Apto RH)' : '💾 Salvar Alterações')
                  : (candidatoApto ? '✨ Confirmar e Enviar ao RH' : '✨ Confirmar Agendamento')}
              </button>
            </div>
          </div>
        </form>

      </div>
    </div>

    {/* MODAL DEDICADO DO PROCESSO SELETIVO & ANEXO DE DOCUMENTOS (FORA DO CONTAINER PRINCIPAL) */}
    <ModalProcessoSeletivoAdmissao
      isOpen={modalProcessoSeletivoOpen}
      onClose={() => setModalProcessoSeletivoOpen(false)}
      candidatoNome={clienteNome}
      candidatoDocumento={clienteDocumento}
      candidatoTelefone={clienteTelefone}
      filial={filial}
      cargoPretendido={cargoPretendido}
      setCargoPretendido={setCargoPretendido}
      setSetorPretendido={setSetorPretendido}
      emailCandidato={emailCandidato}
      setEmailCandidato={setEmailCandidato}
      candidatoApto={candidatoApto}
      setCandidatoApto={setCandidatoApto}
      documentosAdmissao={documentosAdmissao}
      setDocumentosAdmissao={setDocumentosAdmissao}
    />

    {/* MODAL GLOBAL ENVIAR WHATSAPP */}
    <ModalEnviarWhatsApp
      isOpen={modalWppOpen}
      onClose={() => setModalWppOpen(false)}
      destinatario={{
        clienteNome,
        clienteTelefone,
        clienteDocumento,
        cargoPretendido: cargoPretendido || servicoTipo,
        servicoTipo,
        filial,
        dataAgendamento,
        horario,
        turno,
        endereco,
        tecnicoResponsavel,
        candidatoApto,
      }}
      tipoInicial={candidatoApto ? 'apto' : 'entrevista'}
    />
  </>
  );
}

