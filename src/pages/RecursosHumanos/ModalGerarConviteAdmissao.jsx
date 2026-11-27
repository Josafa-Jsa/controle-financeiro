// src/pages/RecursosHumanos/ModalGerarConviteAdmissao.jsx
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import {
  gerarConviteAdmissao,
  gerarMensagemWhatsAppConvite,
  uploadArquivoAdmissaoAvulso,
} from '../../services/admissaoService';
import { DOCUMENTOS_ADMISSAO_LISTA } from '../../utils/admissaoDocs';
import TelaAntecedentesCriminais from './TelaAntecedentesCriminais';
import ModalProcessoSeletivoAdmissao from '../Agendamento/ModalProcessoSeletivoAdmissao';
import { notificarEventoWhatsApp, templateCandidatoApto } from '../../services/whatsappNotificationService';
import '../../components/Visual Geral do Sistema/modal.css';

export default function ModalGerarConviteAdmissao({
  isOpen,
  onClose,
  onConviteCriado,
  cargos = [],
  setores = [],
}) {
  // Controle de Telas/Abas: 'convite' | 'antecedentes'
  const [abaModal, setAbaModal] = useState('convite');

  const [nomeCandidato, setNomeCandidato] = useState('');
  const [telefoneCandidato, setTelefoneCandidato] = useState('');
  const [emailCandidato, setEmailCandidato] = useState('');
  const [cpf, setCpf] = useState('');
  const [rg, setRg] = useState('');
  const [cargoPretendido, setCargoPretendido] = useState('');
  const [setorPretendido, setSetorPretendido] = useState('');
  const [filial, setFilial] = useState('Matriz');
  const [validadeDias, setValidadeDias] = useState(2);
  const [observacoesRh, setObservacoesRh] = useState('');

  // Novo fluxo: Candidato Apto para Trabalhar e Documentos Anexados
  const [candidatoApto, setCandidatoApto] = useState(false);
  const [documentosAnexados, setDocumentosAnexados] = useState([]);
  const [uploadingTipo, setUploadingTipo] = useState(null);
  const [modalDocumentosAberto, setModalDocumentosAberto] = useState(false);

  const [loading, setLoading] = useState(false);
  const [conviteGerado, setConviteGerado] = useState(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setAbaModal('convite');
    setNomeCandidato('');
    setTelefoneCandidato('');
    setEmailCandidato('');
    setCpf('');
    setRg('');
    setCargoPretendido('');
    setSetorPretendido('');
    setFilial('Matriz');
    setValidadeDias(2);
    setObservacoesRh('');
    setCandidatoApto(false);
    setDocumentosAnexados([]);
    setUploadingTipo(null);
    setModalDocumentosAberto(false);
    setConviteGerado(null);
  };

  const handleClose = () => {
    resetForm();
    onClose?.();
  };

  const handleUploadDoc = async (tipo, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingTipo(tipo);
      const res = await uploadArquivoAdmissaoAvulso(file, tipo);
      if (res?.documento) {
        setDocumentosAnexados((prev) => [
          ...prev.filter((d) => d.tipoDocumento !== tipo),
          res.documento,
        ]);
        toast.success(`Documento "${file.name}" anexado com sucesso!`);
      }
    } catch (err) {
      console.error('Erro no upload de documento:', err);
      toast.error('Erro ao anexar arquivo. Tente novamente.');
    } finally {
      setUploadingTipo(null);
      e.target.value = '';
    }
  };

  const handleRemoverDoc = (tipo) => {
    setDocumentosAnexados((prev) => prev.filter((d) => d.tipoDocumento !== tipo));
    toast.info('Documento removido.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nomeCandidato.trim()) {
      toast.warn('Informe o nome do candidato.');
      return;
    }

    try {
      setLoading(true);
      const novo = await gerarConviteAdmissao({
        nomeCandidato,
        telefoneCandidato,
        emailCandidato,
        cpf,
        rg,
        cargoPretendido,
        setorPretendido,
        filial,
        validadeDias,
        observacoesRh,
        candidatoApto,
        documentos: documentosAnexados,
      });

      setConviteGerado(novo);

      if (telefoneCandidato) {
        const link = `${window.location.origin}/admissao/${novo.token}`;
        const msg = candidatoApto
          ? templateCandidatoApto(novo)
          : gerarMensagemWhatsAppConvite(novo, link);

        notificarEventoWhatsApp({
          nome: nomeCandidato,
          clienteNome: nomeCandidato,
          telefone: telefoneCandidato,
          clienteTelefone: telefoneCandidato,
          tipo: candidatoApto ? 'Candidato Apto • Contratação' : 'Convite de Admissão Digital',
          titulo: candidatoApto ? 'Candidato Apto para Contratação' : 'Convite de Admissão Digital',
          mensagem: msg,
          contexto: `${cargoPretendido || 'Quadro Geral'} • ${filial}`,
        });
      }

      if (candidatoApto) {
        toast.success('Pré-cadastro de admissão criado com sucesso! Status: Aguardando Retorno da Coordenação/Gestora.');
      } else {
        toast.success('Convite de Admissão Digital gerado com sucesso!');
      }
      onConviteCriado?.(novo);
    } catch (err) {
      console.error('Erro ao gerar convite:', err);
      toast.error('Erro ao gerar convite de admissão.');
    } finally {
      setLoading(false);
    }
  };

  // URL completa do link de acesso para o candidato
  const linkCompleto = conviteGerado
    ? `${window.location.origin}/admissao/${conviteGerado.token}`
    : '';

  const handleCopiarLink = () => {
    if (!linkCompleto) return;
    navigator.clipboard.writeText(linkCompleto);
    toast.info('Link seguro copiado para a área de transferência!');
  };

  const handleEnviarWhatsApp = () => {
    if (!conviteGerado) return;
    const cleanTel = (conviteGerado.telefoneCandidato || '').replace(/\D/g, '');
    const mensagem = gerarMensagemWhatsAppConvite(conviteGerado, linkCompleto);
    const url = cleanTel
      ? `https://wa.me/55${cleanTel}?text=${encodeURIComponent(mensagem)}`
      : `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: abaModal === 'antecedentes' ? '1000px' : '780px',
          width: '95%',
          maxHeight: '92vh',
          overflowY: 'auto',
          transition: 'max-width 0.25s ease',
        }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '24px' }}>{abaModal === 'antecedentes' ? '⚖️' : '📱'}</span>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#f8fafc' }}>
                {conviteGerado
                  ? 'Convite / Pré-Cadastro Gerado com Sucesso'
                  : abaModal === 'antecedentes'
                  ? 'Consultar e Emitir Antecedentes Criminais (Polícia Federal)'
                  : 'Gerar Convite & Admissão Digital'}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {conviteGerado
                  ? 'Envie o link temporário abaixo para o candidato ou acompanhe a contratação'
                  : abaModal === 'antecedentes'
                  ? 'Preenchimento oficial integrado ao portal ePol SINIC gov.br da Polícia Federal'
                  : 'Preencha os dados, anexe documentos se já possuir e configure o status de aptidão'}
              </p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={handleClose}>
            ✕
          </button>
        </div>

        {/* NAVEGAÇÃO ENTRE AS DUAS TELAS DO MODAL */}
        {!conviteGerado && (
          <div
            style={{
              display: 'flex',
              background: '#0b1120',
              borderBottom: '1px solid #1e293b',
              padding: '0 12px',
              gap: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => setAbaModal('convite')}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: abaModal === 'convite' ? '2.5px solid #38bdf8' : '2.5px solid transparent',
                color: abaModal === 'convite' ? '#38bdf8' : '#94a3b8',
                padding: '12px 16px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s',
              }}
            >
              <span>📝 1. Dados da Admissão & Convite</span>
              {documentosAnexados.length > 0 && (
                <span
                  style={{
                    fontSize: '11px',
                    background: '#1e293b',
                    color: '#38bdf8',
                    padding: '2px 7px',
                    borderRadius: '10px',
                    border: '1px solid #334155',
                  }}
                >
                  {documentosAnexados.length} anexo(s)
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAbaModal('antecedentes')}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: abaModal === 'antecedentes' ? '2.5px solid #38bdf8' : '2.5px solid transparent',
                color: abaModal === 'antecedentes' ? '#38bdf8' : '#94a3b8',
                padding: '12px 16px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s',
              }}
            >
              <span>⚖️ 2. Consultar e Emitir Antecedentes Criminais</span>
              {documentosAnexados.some((d) => d.tipoDocumento === 'antecedentes_criminais') && (
                <span
                  style={{
                    fontSize: '11px',
                    background: '#059669',
                    color: '#ffffff',
                    padding: '2px 7px',
                    borderRadius: '10px',
                    fontWeight: 700,
                  }}
                >
                  ✔ CAC Anexada
                </span>
              )}
            </button>
          </div>
        )}

        <div className="modal-body" style={{ padding: abaModal === 'antecedentes' ? 0 : undefined }}>
          {conviteGerado ? (
            <div>
              <div
                style={{
                  background: conviteGerado.candidatoApto ? 'rgba(16, 185, 129, 0.16)' : 'rgba(56, 189, 248, 0.12)',
                  border: `1px solid ${conviteGerado.candidatoApto ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
                  borderRadius: '10px',
                  padding: '14px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: conviteGerado.candidatoApto ? '#34d399' : '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>
                    {conviteGerado.candidatoApto ? '✅ Candidato Apto para Trabalhar' : 'Candidato Cadastrado'}
                  </span>
                  <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '10px', background: '#0284c7', color: '#fff', fontWeight: 700 }}>
                    Status: {conviteGerado.status === 'aguardando_gestao' ? 'Aguardando Coordenação / Gestora' : conviteGerado.status}
                  </span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#f8fafc', marginTop: '6px' }}>
                  {conviteGerado.nomeCandidato}
                </div>
                <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '4px' }}>
                  Vaga: <strong>{conviteGerado.cargoPretendido || 'Quadro Geral'}</strong> • Filial: <strong>{conviteGerado.filial}</strong>
                </div>
                <div style={{ fontSize: '12px', color: '#fbbf24', marginTop: '6px' }}>
                  ⏳ Válido até: {new Date(conviteGerado.expiraEm).toLocaleString('pt-BR')}
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', fontWeight: 600, marginBottom: '6px' }}>
                  LINK SEGURO DE ACESSO MOBILE (SEM SENHA):
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    readOnly
                    value={linkCompleto}
                    style={{
                      flex: 1,
                      background: '#111827',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#38bdf8',
                      fontSize: '13px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleCopiarLink}
                    style={{
                      background: '#1e293b',
                      border: '1px solid #38bdf8',
                      color: '#38bdf8',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    📋 Copiar
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleEnviarWhatsApp}
                  style={{
                    flex: 1,
                    background: '#25d366',
                    color: '#ffffff',
                    border: 'none',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 14px rgba(37, 211, 102, 0.4)',
                  }}
                >
                  💬 Enviar Convite por WhatsApp
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    padding: '12px 18px',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Concluir
                </button>
              </div>
            </div>
          ) : abaModal === 'antecedentes' ? (
            <div style={{ padding: '0 4px' }}>
              <TelaAntecedentesCriminais
                candidatoDados={{
                  nome: nomeCandidato,
                  nomeCandidato,
                  cpf,
                  rg,
                }}
                onAnexarCertidao={(doc, dadosCAC) => {
                  setDocumentosAnexados((prev) => [
                    ...prev.filter((d) => d.tipoDocumento !== 'antecedentes_criminais'),
                    doc,
                  ]);
                  toast.success(`Certidão nº ${dadosCAC?.numeroCertidao || ''} anexada com sucesso aos Documentos da Admissão!`);
                  setAbaModal('convite');
                }}
                onVoltar={() => setAbaModal('convite')}
                isEmbedded={true}
              />
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Nome Completo do Candidato *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: João da Silva Santos"
                  value={nomeCandidato}
                  onChange={(e) => setNomeCandidato(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    WhatsApp do Candidato *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="(00) 00000-0000"
                    value={telefoneCandidato}
                    onChange={(e) => setTelefoneCandidato(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    E-mail (Opcional)
                  </label>
                  <input
                    type="email"
                    placeholder="candidato@email.com"
                    value={emailCandidato}
                    onChange={(e) => setEmailCandidato(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    CPF do Candidato
                  </label>
                  <input
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    RG do Candidato
                  </label>
                  <input
                    type="text"
                    placeholder="Número do RG"
                    value={rg}
                    onChange={(e) => setRg(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    Cargo Pretendido
                  </label>
                  <input
                    type="text"
                    list="cargos-admissao-list"
                    placeholder="Ex: Operador(a) de Caixa"
                    value={cargoPretendido}
                    onChange={(e) => setCargoPretendido(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                  <datalist id="cargos-admissao-list">
                    {cargos.map((cg) => (
                      <option key={cg.id || cg.nome} value={cg.nome} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    Setor Pretendido
                  </label>
                  <input
                    type="text"
                    list="setores-admissao-list"
                    placeholder="Ex: Frente de Caixa"
                    value={setorPretendido}
                    onChange={(e) => setSetorPretendido(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  />
                  <datalist id="setores-admissao-list">
                    {setores.map((s) => (
                      <option key={s.id || s.nome} value={s.nome} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    Filial
                  </label>
                  <select
                    value={filial}
                    onChange={(e) => setFilial(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  >
                    <option value="Matriz">Matriz</option>
                    <option value="Filial 1">Filial 1</option>
                    <option value="Filial 2">Filial 2</option>
                    <option value="Filial 3">Filial 3</option>
                    <option value="Filial 4">Filial 4</option>
                    <option value="Filial 5">Filial 5</option>
                    <option value="Filial 6">Filial 6</option>
                    <option value="Filial 7">Filial 7</option>
                    <option value="Fazenda Triunfo">Fazenda Triunfo</option>
                    <option value="Fazenda Modelo">Fazenda Modelo</option>
                    <option value="RH - Recursos Humanos">RH - Recursos Humanos</option>
                  </select>
                </div>

                <div className="form-group">
                  <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                    Validade do Token / Link
                  </label>
                  <select
                    value={validadeDias}
                    onChange={(e) => setValidadeDias(Number(e.target.value))}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc' }}
                  >
                    <option value={1}>1 Dia (24 horas)</option>
                    <option value={2}>2 Dias (48 horas - Recomendado)</option>
                    <option value={3}>3 Dias (72 horas)</option>
                    <option value={5}>5 Dias</option>
                    <option value={7}>7 Dias</option>
                    <option value={30}>30 Dias (Contratação)</option>
                  </select>
                </div>
              </div>

              {/* SELEÇÃO DE CANDIDATO APTO PARA TRABALHAR */}
              <div
                style={{
                  background: candidatoApto ? 'rgba(16, 185, 129, 0.14)' : 'rgba(30, 41, 59, 0.6)',
                  border: `1.5px solid ${candidatoApto ? '#10b981' : '#334155'}`,
                  borderRadius: '10px',
                  padding: '14px 16px',
                  marginBottom: '18px',
                  transition: 'all 0.2s ease',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={candidatoApto}
                    onChange={(e) => setCandidatoApto(e.target.checked)}
                    style={{ width: '19px', height: '19px', marginTop: '2px', accentColor: '#10b981', cursor: 'pointer' }}
                  />
                  <div>
                    <strong style={{ fontSize: '14px', color: candidatoApto ? '#34d399' : '#f8fafc', display: 'block' }}>
                      ✅ Candidato Apto para Trabalhar (Aguardando Retorno da Coordenação / Gestora)
                    </strong>
                    <span style={{ fontSize: '12px', color: '#94a3b8', lineHeight: '1.4', display: 'block', marginTop: '3px' }}>
                      Ao marcar esta opção, o cadastro é criado diretamente com o status <strong>Aguardando Coordenação / Gestora</strong> para conferência dos anexos e validação da efetivação do contrato de trabalho.
                    </span>
                  </div>
                </label>
              </div>

              {/* BOTÃO PARA ABRIR O MODAL DE ANEXO DE DOCUMENTOS DE ADMISSÃO */}
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.85) 0%, rgba(30, 41, 59, 0.65) 100%)',
                  border: candidatoApto ? '1.5px solid #10b981' : '1.5px solid #38bdf8',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  marginBottom: '16px',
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
                      📁
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', color: '#f8fafc', fontWeight: 800 }}>
                        Documentação de Admissão do Candidato
                      </h4>
                      <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                        RG, CPF, CNH, Carteira de Trabalho, Comprovante de Residência, Histórico Escolar, ASO e outros.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {candidatoApto && (
                      <span style={{ fontSize: '11px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid #10b981', padding: '3px 8px', borderRadius: '6px', fontWeight: 700 }}>
                        ✅ APTO
                      </span>
                    )}
                    <span style={{ fontSize: '11px', background: '#0284c7', color: '#ffffff', padding: '4px 9px', borderRadius: '6px', fontWeight: 700 }}>
                      📁 {documentosAnexados.length} doc(s) anexado(s)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalDocumentosAberto(true)}
                  style={{
                    width: '100%',
                    background: candidatoApto
                      ? 'linear-gradient(135deg, #059669 0%, #047857 100%)'
                      : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    border: `1px solid ${candidatoApto ? '#34d399' : '#38bdf8'}`,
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
                  <span>Abrir Modal para Inserir Documentos do Candidato</span>
                  <span>↗</span>
                </button>

                {documentosAnexados.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {documentosAnexados.map((doc, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '11px',
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          color: '#34d399',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span>✔</span>
                        <span>{doc.nomeOriginal || doc.tipoDocumento}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
                  Observações Internas do RH (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Informações adicionais para a coordenação ou equipe..."
                  value={observacoesRh}
                  onChange={(e) => setObservacoesRh(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', color: '#f8fafc', resize: 'vertical' }}
                />
              </div>

              <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleClose}
                  style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', padding: '9px 18px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    background: candidatoApto
                      ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                      : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    border: `1px solid ${candidatoApto ? '#34d399' : '#38bdf8'}`,
                    color: '#ffffff',
                    padding: '9px 20px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: candidatoApto ? '0 4px 14px rgba(16, 185, 129, 0.4)' : '0 4px 14px rgba(2, 132, 199, 0.4)',
                  }}
                >
                  {loading ? 'Processando...' : (candidatoApto ? '✨ Salvar Pré-Cadastro (Apto)' : 'Gerar Convite Seguro')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* MODAL DE INSERÇÃO DE DOCUMENTOS DO CANDIDATO */}
      <ModalProcessoSeletivoAdmissao
        isOpen={modalDocumentosAberto}
        onClose={() => setModalDocumentosAberto(false)}
        candidatoNome={nomeCandidato}
        candidatoDocumento={cpf}
        candidatoTelefone={telefoneCandidato}
        filial={filial}
        cargoPretendido={cargoPretendido}
        setCargoPretendido={setCargoPretendido}
        setSetorPretendido={setSetorPretendido}
        emailCandidato={emailCandidato}
        setEmailCandidato={setEmailCandidato}
        candidatoApto={candidatoApto}
        setCandidatoApto={setCandidatoApto}
        documentosAdmissao={documentosAnexados}
        setDocumentosAdmissao={setDocumentosAnexados}
      />
    </div>
  );
}


