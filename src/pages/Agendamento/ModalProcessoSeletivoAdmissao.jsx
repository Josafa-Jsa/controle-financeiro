// src/pages/Agendamento/ModalProcessoSeletivoAdmissao.jsx
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { DOCUMENTOS_ADMISSAO_LISTA } from '../../utils/admissaoDocs';
import { uploadArquivoAdmissaoAvulso, resolverUrlArquivo } from '../../services/admissaoService';
import TelaAntecedentesCriminais from '../RecursosHumanos/TelaAntecedentesCriminais';
import ModalEnviarWhatsApp from '../../components/Modais/ModalEnviarWhatsApp';
import {
  notificarEventoWhatsApp,
  templateCandidatoApto,
} from '../../services/whatsappNotificationService';

export default function ModalProcessoSeletivoAdmissao({
  isOpen,
  onClose,
  candidatoNome = '',
  candidatoDocumento = '',
  candidatoTelefone = '',
  filial = 'Filial 1',
  cargoPretendido = '',
  setCargoPretendido,
  setorPretendido = '',
  setSetorPretendido,
  emailCandidato = '',
  setEmailCandidato,
  candidatoApto = false,
  setCandidatoApto,
  documentosAdmissao = [],
  setDocumentosAdmissao,
  onSalvarCompleto = null, // Se fornecido para atualização direta
  agendamentoOriginal = null,
}) {
  const [cargoLocal, setCargoLocal] = useState(cargoPretendido);
  const [setorLocal, setSetorLocal] = useState(setorPretendido);
  const [emailLocal, setEmailLocal] = useState(emailCandidato);
  const [aptoLocal, setAptoLocal] = useState(candidatoApto);
  const [docsLocal, setDocsLocal] = useState(documentosAdmissao);
  const [uploadingTipo, setUploadingTipo] = useState(null);
  const [telaAntecedentesAberta, setTelaAntecedentesAberta] = useState(false);
  const [modalWppOpen, setModalWppOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCargoLocal(cargoPretendido || agendamentoOriginal?.cargoPretendido || '');
      setSetorLocal(setorPretendido || agendamentoOriginal?.setorPretendido || '');
      setEmailLocal(emailCandidato || agendamentoOriginal?.emailCandidato || '');
      setAptoLocal(candidatoApto !== undefined ? candidatoApto : Boolean(agendamentoOriginal?.candidatoApto));
      setDocsLocal(Array.isArray(documentosAdmissao) && documentosAdmissao.length > 0
        ? documentosAdmissao
        : (Array.isArray(agendamentoOriginal?.documentosAdmissao) ? agendamentoOriginal.documentosAdmissao : []));
      setUploadingTipo(null);
      setTelaAntecedentesAberta(false);
    }
  }, [isOpen, cargoPretendido, setorPretendido, emailCandidato, candidatoApto, documentosAdmissao, agendamentoOriginal]);

  if (!isOpen) return null;

  const nomeExibicao = candidatoNome || agendamentoOriginal?.clienteNome || 'Candidato';
  const cpfExibicao = candidatoDocumento || agendamentoOriginal?.clienteDocumento || '';
  const telExibicao = candidatoTelefone || agendamentoOriginal?.clienteTelefone || '';
  const filialExibicao = filial || agendamentoOriginal?.filial || 'Filial 1';

  const handleUploadDoc = async (tipo, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingTipo(tipo);
      const res = await uploadArquivoAdmissaoAvulso(file, tipo);
      if (res?.documento) {
        const novaLista = [
          ...docsLocal.filter((d) => d.tipoDocumento !== tipo),
          res.documento,
        ];
        setDocsLocal(novaLista);
        if (setDocumentosAdmissao) {
          setDocumentosAdmissao(novaLista);
        }
        toast.success(`Documento "${file.name}" anexado com sucesso!`);
      }
    } catch (err) {
      console.error('Erro ao anexar arquivo:', err);
      toast.error('Erro ao fazer upload do documento.');
    } finally {
      setUploadingTipo(null);
      e.target.value = '';
    }
  };

  const handleRemoverDoc = (tipo) => {
    const novaLista = docsLocal.filter((d) => d.tipoDocumento !== tipo);
    setDocsLocal(novaLista);
    if (setDocumentosAdmissao) {
      setDocumentosAdmissao(novaLista);
    }
    toast.info('Documento desvinculado.');
  };

  const handleAnexarCertidaoPF = (docCertidao) => {
    const novaLista = [
      ...docsLocal.filter((d) => d.tipoDocumento !== 'antecedentes_criminais'),
      docCertidao,
    ];
    setDocsLocal(novaLista);
    if (setDocumentosAdmissao) {
      setDocumentosAdmissao(novaLista);
    }
    setTelaAntecedentesAberta(false);
    toast.success('Certidão de Antecedentes Criminais vinculada ao processo seletivo!');
  };

  const handleSalvarConcluir = () => {
    if (setCargoPretendido) setCargoPretendido(cargoLocal.trim());
    if (setSetorPretendido) setSetorPretendido(setorLocal.trim());
    if (setEmailCandidato) setEmailCandidato(emailLocal.trim());
    if (setCandidatoApto) setCandidatoApto(aptoLocal);
    if (setDocumentosAdmissao) setDocumentosAdmissao(docsLocal);

    if (onSalvarCompleto && agendamentoOriginal) {
      const atualizado = {
        ...agendamentoOriginal,
        cargoPretendido: cargoLocal.trim(),
        setorPretendido: setorLocal.trim(),
        emailCandidato: emailLocal.trim(),
        candidatoApto: aptoLocal,
        documentosAdmissao: docsLocal,
      };
      onSalvarCompleto(atualizado);
    }

    if (aptoLocal) {
      if (telExibicao) {
        const msgApto = templateCandidatoApto({
          clienteNome: nomeExibicao,
          cargoPretendido: cargoLocal.trim(),
          filial: filialExibicao,
        });
        notificarEventoWhatsApp({
          nome: nomeExibicao,
          clienteNome: nomeExibicao,
          telefone: telExibicao,
          clienteTelefone: telExibicao,
          tipo: 'Candidato Apto • Contratação',
          titulo: 'Candidato Apto para Contratação',
          mensagem: msgApto,
          contexto: `${cargoLocal.trim() || 'Entrevista'} • ${filialExibicao}`,
        });
      }
      toast.success('Processo Seletivo atualizado! Candidato marcado como APTO para contratação.');
    } else {
      toast.info('Processo Seletivo e documentos salvos com sucesso.');
    }

    onClose();
  };

  const modalContent = (
    <div
      className="agd-modal-backdrop agd-modal-backdrop-processo-seletivo"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999999,
        padding: '16px',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="agd-modal-container agd-modal-container-processo-seletivo"
        style={{
          maxWidth: '940px',
          width: '95%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#0b1120',
          border: '1.5px solid #1e293b',
          borderRadius: '16px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9)',
          overflow: 'hidden',
          position: 'relative',
          margin: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* CABEÇALHO */}
        <div
          className="agd-modal-header"
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            borderBottom: '1px solid #334155',
            padding: '16px 22px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)',
              }}
            >
              🎓
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#f8fafc', fontWeight: 800 }}>
                Processo Seletivo & Documentação de Admissão
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '3px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.82rem', color: '#38bdf8', fontWeight: 700 }}>
                  👤 {nomeExibicao}
                </span>
                {cpfExibicao && (
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    CPF: {cpfExibicao}
                  </span>
                )}
                {telExibicao && (
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    📞 {telExibicao}
                  </span>
                )}
                <span style={{ fontSize: '0.75rem', background: '#334155', color: '#e2e8f0', padding: '1px 7px', borderRadius: '4px', fontWeight: 600 }}>
                  🏢 {filialExibicao}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="agd-modal-close"
            onClick={onClose}
            title="Fechar Modal"
            style={{ fontSize: '18px', color: '#94a3b8', background: 'transparent', border: 'none', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        {/* CORPO MODAL */}
        <div className="agd-modal-body" style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* VISUALIZAÇÃO INTERNA DE ANTECEDENTES CRIMINAIS SE ABERTO */}
          {telaAntecedentesAberta ? (
            <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '12px', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid #1e293b', paddingBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>⚖️</span>
                  <h3 style={{ margin: 0, fontSize: '15px', color: '#f8fafc', fontWeight: 800 }}>
                    Consulta & Emissão de Antecedentes Criminais (Polícia Federal)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTelaAntecedentesAberta(false)}
                  style={{
                    background: '#1e293b',
                    color: '#e2e8f0',
                    border: '1px solid #334155',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ← Voltar aos Documentos
                </button>
              </div>

              <TelaAntecedentesCriminais
                candidatoDados={{
                  nome: nomeExibicao,
                  cpf: cpfExibicao,
                  telefone: telExibicao,
                }}
                isEmbedded={true}
                onAnexarCertidao={handleAnexarCertidaoPF}
                onVoltar={() => setTelaAntecedentesAberta(false)}
              />
            </div>
          ) : (
            <>
              {/* DADOS DA VAGA & CARGO PRETENDIDO */}
              <div
                style={{
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '12px',
                  padding: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '13.5px', color: '#e2e8f0', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>💼</span> Dados da Vaga e Contato do Candidato
                  </h4>
                  <button
                    type="button"
                    onClick={() => setTelaAntecedentesAberta(true)}
                    style={{
                      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                      border: '1px solid #38bdf8',
                      color: '#38bdf8',
                      padding: '5px 12px',
                      borderRadius: '6px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    title="Emitir ou validar Certidão de Antecedentes Criminais da Polícia Federal"
                  >
                    <span>⚖️</span>
                    <span>Consultar / Emitir Antecedentes (PF)</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="agd-form-label" style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      Cargo Pretendido *
                    </label>
                    <input
                      type="text"
                      className="agd-form-input"
                      placeholder="Ex: Operador(a) de Caixa, Repositor, TI..."
                      value={cargoLocal}
                      onChange={(e) => setCargoLocal(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="agd-form-label" style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      Setor / Departamento Pretendido *
                    </label>
                    <input
                      type="text"
                      className="agd-form-input"
                      placeholder="Ex: Frente de Caixa, Mercearia, Depósito..."
                      value={setorLocal}
                      onChange={(e) => setSetorLocal(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="agd-form-label" style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      E-mail do Candidato (Opcional)
                    </label>
                    <input
                      type="email"
                      className="agd-form-input"
                      placeholder="candidato@email.com"
                      value={emailLocal}
                      onChange={(e) => setEmailLocal(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* CARD DE APTIDÃO PARA CONTRATAÇÃO (CANDIDATO APTO) */}
              <div
                style={{
                  background: aptoLocal
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.18) 0%, rgba(5, 150, 105, 0.12) 100%)'
                    : 'rgba(30, 41, 59, 0.4)',
                  border: `2px solid ${aptoLocal ? '#10b981' : '#334155'}`,
                  borderRadius: '12px',
                  padding: '14px 18px',
                  transition: 'all 0.25s ease',
                  boxShadow: aptoLocal ? '0 4px 18px rgba(16, 185, 129, 0.25)' : 'none',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={aptoLocal}
                    onChange={(e) => setAptoLocal(e.target.checked)}
                    style={{
                      width: '20px',
                      height: '20px',
                      marginTop: '2px',
                      accentColor: '#10b981',
                      cursor: 'pointer',
                    }}
                  />
                  <div>
                    <strong style={{ fontSize: '14.5px', color: aptoLocal ? '#34d399' : '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>{aptoLocal ? '✅' : '⚪'}</span>
                      <span>Candidato Apto para Trabalhar / Contratação</span>
                    </strong>
                    <span style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.45', display: 'block', marginTop: '4px' }}>
                      Ao marcar como <strong>APTO</strong>, todos os dados cadastrais e documentos anexados são enviados automaticamente como um <strong>pré-cadastro no Recursos Humanos (aba Admissão Digital)</strong> com status <em>"Aguardando Retorno da Coordenação ou Gestora"</em> para formalização e assinatura do contrato de trabalho.
                    </span>
                  </div>
                </label>
              </div>

              {/* SEÇÃO PRINCIPAL DE ANEXOS DE DOCUMENTOS */}
              <div
                style={{
                  background: '#090d16',
                  border: '1px solid #1e293b',
                  borderRadius: '12px',
                  padding: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '13.5px', color: '#f8fafc', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      📁 Campos de Anexo de Documentos do Candidato
                    </h4>
                    <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                      Formatos aceitos: PDF, JPG, PNG e WEBP (máx. 15MB por arquivo).
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '11px', background: '#0284c7', color: '#ffffff', padding: '4px 10px', borderRadius: '6px', fontWeight: 800 }}>
                      {docsLocal.length} anexado(s)
                    </span>
                  </div>
                </div>

                {/* GRADE DE DOCUMENTOS */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {DOCUMENTOS_ADMISSAO_LISTA.map((docDef) => {
                    const jaAnexado = docsLocal.find((d) => d.tipoDocumento === docDef.tipo);
                    const isUploading = uploadingTipo === docDef.tipo;

                    return (
                      <div
                        key={docDef.tipo}
                        style={{
                          background: jaAnexado ? 'rgba(16, 185, 129, 0.08)' : '#111827',
                          border: `1px solid ${jaAnexado ? '#10b981' : '#1e293b'}`,
                          borderRadius: '10px',
                          padding: '12px 14px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '10px',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                              <span style={{ fontSize: '18px' }}>{docDef.icone}</span>
                              <strong
                                style={{
                                  fontSize: '12px',
                                  color: '#f8fafc',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                                title={docDef.titulo}
                              >
                                {docDef.titulo}
                              </strong>
                            </div>
                            {docDef.obrigatorio && (
                              <span style={{ fontSize: '9.5px', color: '#fbbf24', background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.3)', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                                Obrigatório
                              </span>
                            )}
                          </div>
                          <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', lineHeight: '1.3' }}>
                            {docDef.descricao}
                          </p>
                        </div>

                        {jaAnexado ? (
                          <div
                            style={{
                              background: 'rgba(16, 185, 129, 0.15)',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                              <span style={{ color: '#34d399', fontSize: '13px' }}>✔</span>
                              <span
                                style={{
                                  fontSize: '11px',
                                  color: '#34d399',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  maxWidth: '120px',
                                }}
                                title={jaAnexado.nomeOriginal || jaAnexado.nomeArquivo || 'Arquivo Anexado'}
                              >
                                {jaAnexado.nomeOriginal || jaAnexado.nomeArquivo || 'Anexado'}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <a
                                href={resolverUrlArquivo(jaAnexado.urlArquivo || jaAnexado.caminhoArquivo)}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  color: '#38bdf8',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  textDecoration: 'none',
                                  padding: '2px 6px',
                                  background: 'rgba(56, 189, 248, 0.15)',
                                  borderRadius: '4px',
                                }}
                                title="Visualizar documento anexado"
                              >
                                👁️ Ver
                              </a>
                              <button
                                type="button"
                                onClick={() => handleRemoverDoc(docDef.tipo)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#f87171',
                                  fontSize: '11.5px',
                                  cursor: 'pointer',
                                  padding: '2px 4px',
                                  fontWeight: 600,
                                }}
                                title="Remover documento"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label
                              style={{
                                background: '#1e293b',
                                border: '1px dashed #475569',
                                color: isUploading ? '#fbbf24' : '#38bdf8',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                textAlign: 'center',
                                cursor: isUploading ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                transition: 'all 0.2s ease',
                              }}
                            >
                              <span>{isUploading ? '⏳' : '+'}</span>
                              <span>{isUploading ? 'Enviando documento...' : 'Anexar Arquivo'}</span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                style={{ display: 'none' }}
                                onChange={(e) => handleUploadDoc(docDef.tipo, e)}
                                disabled={isUploading}
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* RODAPÉ DO MODAL */}
        <div
          className="agd-modal-footer"
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            borderTop: '1px solid #334155',
            padding: '14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Total de Documentos:</span>
              <strong style={{ fontSize: '13px', color: '#38bdf8' }}>{docsLocal.length}</strong>
              {aptoLocal && (
                <span style={{ fontSize: '11px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid #10b981', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, marginLeft: '6px' }}>
                  ✅ Candidato Apto
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setModalWppOpen(true)}
              style={{
                background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.2) 0%, rgba(18, 140, 126, 0.2) 100%)',
                border: '1px solid #25d366',
                color: '#25d366',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Notificar candidato diretamente pelo WhatsApp"
            >
              <span>💬</span> Notificar WhatsApp
            </button>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="btn-agd-secondary"
              onClick={onClose}
              style={{ padding: '8px 16px', fontSize: '13px' }}
            >
              Voltar / Cancelar
            </button>
            <button
              type="button"
              onClick={handleSalvarConcluir}
              className="btn-agd-primary"
              style={{
                background: aptoLocal
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                borderColor: aptoLocal ? '#34d399' : '#38bdf8',
                padding: '8px 20px',
                fontSize: '13px',
                fontWeight: 700,
                boxShadow: aptoLocal
                  ? '0 4px 14px rgba(16, 185, 129, 0.4)'
                  : '0 4px 14px rgba(2, 132, 199, 0.4)',
              }}
            >
              <span>💾</span> Concluir e Salvar Documentos
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return (
    <>
      {createPortal(modalContent, document.body)}
      <ModalEnviarWhatsApp
        isOpen={modalWppOpen}
        onClose={() => setModalWppOpen(false)}
        destinatario={{
          clienteNome: nomeExibicao,
          clienteTelefone: telExibicao,
          clienteDocumento: cpfExibicao,
          cargoPretendido: cargoLocal,
          setorPretendido: setorLocal,
          filial: filialExibicao,
          candidatoApto: aptoLocal,
        }}
        tipoInicial={aptoLocal ? 'apto' : 'documentos'}
      />
    </>
  );
}

