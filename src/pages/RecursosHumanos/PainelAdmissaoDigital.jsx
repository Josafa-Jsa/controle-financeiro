// src/pages/RecursosHumanos/PainelAdmissaoDigital.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  listarCandidatosAdmissao,
  excluirCandidatoAdmissao,
  gerarMensagemWhatsAppConvite,
  gerarConviteAdmissao,
  sincronizarDocumentosCandidatoRH,
} from '../../services/admissaoService';
import ModalGerarConviteAdmissao from './ModalGerarConviteAdmissao';
import ModalRevisarDocumentosAdmissao from './ModalRevisarDocumentosAdmissao';
import TelaAntecedentesCriminais from './TelaAntecedentesCriminais';
import ModalProcessoSeletivoAdmissao from '../Agendamento/ModalProcessoSeletivoAdmissao';
import ModalEnviarWhatsApp from '../../components/Modais/ModalEnviarWhatsApp';
import ModalChatWhatsAppCandidato from '../../components/Modais/ModalChatWhatsAppCandidato';
import ModalConectarWhatsAppQR from '../../components/Modais/ModalConectarWhatsAppQR';
import ModalWhatsAppCentral from '../../components/Modais/ModalWhatsAppCentral';
import ModalGestaoAtendentes from '../../components/Modais/ModalGestaoAtendentes';
import { obterSessaoWhatsApp } from '../../services/whatsappWebService';
import { notificarEventoWhatsApp } from '../../services/whatsappNotificationService';

export default function PainelAdmissaoDigital({ cargos = [], setores = [] }) {
  const [candidatos, setCandidatos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroFilial, setFiltroFilial] = useState('todas');

  // Modais
  const [modalConviteAberto, setModalConviteAberto] = useState(false);
  const [modalRevisaoAberto, setModalRevisaoAberto] = useState(false);
  const [candidatoParaRevisarId, setCandidatoParaRevisarId] = useState(null);

  // Modal Antecedentes Criminais PF
  const [modalAntecedentesAberto, setModalAntecedentesAberto] = useState(false);
  const [candidatoParaAntecedentes, setCandidatoParaAntecedentes] = useState(null);

  // Modal Inserir Documentos de Admissão
  const [modalInserirDocsAberto, setModalInserirDocsAberto] = useState(false);
  const [candidatoParaInserirDocs, setCandidatoParaInserirDocs] = useState(null);
  const [docsTemporarios, setDocsTemporarios] = useState([]);

  // Modal Enviar Notificação WhatsApp
  const [modalWppOpen, setModalWppOpen] = useState(false);
  const [candidatoParaWpp, setCandidatoParaWpp] = useState(null);

  // Modais de WhatsApp Web, Atendentes e Chat Ao Vivo do Candidato
  const [modalChatCandidatoOpen, setModalChatCandidatoOpen] = useState(false);
  const [candidatoParaChat, setCandidatoParaChat] = useState(null);
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [modalWhatsAppCentralOpen, setModalWhatsAppCentralOpen] = useState(false);
  const [modalAtendentesOpen, setModalAtendentesOpen] = useState(false);
  const [sessaoWpp, setSessaoWpp] = useState(obterSessaoWhatsApp());

  useEffect(() => {
    const handleStatus = (e) => setSessaoWpp(e.detail || obterSessaoWhatsApp());
    window.addEventListener('jsa:whatsapp_status_alterado', handleStatus);
    return () => window.removeEventListener('jsa:whatsapp_status_alterado', handleStatus);
  }, []);

  const handleAbrirChatCandidato = (c) => {
    setCandidatoParaChat(c);
    setModalChatCandidatoOpen(true);
  };

  const carregarCandidatos = async () => {
    try {
      setLoading(true);
      const data = await listarCandidatosAdmissao({
        status: filtroStatus,
        filial: filtroFilial,
        busca,
      });
      setCandidatos(data);
    } catch (err) {
      console.error('Erro ao carregar candidatos de admissão:', err);
      toast.error('Erro ao carregar lista de admissões digitais.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarCandidatos();
  }, [filtroStatus, filtroFilial]);

  // Excluir convite
  const handleExcluir = async (c) => {
    if (!window.confirm(`Tem certeza que deseja excluir o processo de admissão de "${c.nomeCandidato}"? Todos os documentos enviados serão removidos.`)) {
      return;
    }
    try {
      await excluirCandidatoAdmissao(c.id);
      toast.info(`Admissão de "${c.nomeCandidato}" excluída com sucesso.`);
      carregarCandidatos();
    } catch (err) {
      toast.error('Erro ao excluir admissão.');
    }
  };

  // Copiar link do candidato
  const handleCopiarLink = (c) => {
    const link = `${window.location.origin}/admissao/${c.token}`;
    navigator.clipboard.writeText(link);
    toast.info(`Link seguro de "${c.nomeCandidato}" copiado!`);
  };

  // Enviar WhatsApp para o candidato
  const handleEnviarWhatsApp = (c) => {
    setCandidatoParaWpp({
      ...c,
      nomeCandidato: c.nomeCandidato || c.clienteNome || c.nome,
      clienteNome: c.nomeCandidato || c.clienteNome || c.nome,
      clienteTelefone: c.telefoneCandidato || c.clienteTelefone || c.telefone,
      clienteDocumento: c.cpf,
      cargoPretendido: c.cargoPretendido || 'Entrevista de Emprego / Admissão',
      filial: 'BIG MASTER',
      endereco: 'Recursos Humanos - BIG MASTER DA RUA 1',
    });
    setModalWppOpen(true);
  };

  // Abrir modal de revisão
  const handleAbrirRevisao = (c) => {
    setCandidatoParaRevisarId(c.id);
    setModalRevisaoAberto(true);
  };

  // Abrir modal de inserção de documentos de admissão
  const handleAbrirInserirDocs = (c = null) => {
    setCandidatoParaInserirDocs(c);
    setDocsTemporarios(c?.documentos || []);
    setModalInserirDocsAberto(true);
  };

  // Métricas
  const totalConvites = candidatos.length;
  const pendentesEnvio = candidatos.filter((c) => c.status === 'pendente_envio').length;
  const aguardandoGestao = candidatos.filter((c) => c.status === 'aguardando_gestao').length;
  const emAnalise = candidatos.filter((c) => c.status === 'em_analise').length;
  const aprovados = candidatos.filter((c) => c.status === 'aprovado').length;
  const contratosFirmados = candidatos.filter((c) => c.status === 'contrato_firmado').length;
  const pendenciaReenvio = candidatos.filter((c) => c.status === 'reprovado_parcial').length;

  // Filtragem local por texto
  const candidatosFiltrados = useMemo(() => {
    if (!busca.trim()) return candidatos;
    const q = busca.toLowerCase().trim();
    return candidatos.filter((c) =>
      (c.nomeCandidato && c.nomeCandidato.toLowerCase().includes(q)) ||
      (c.cargoPretendido && c.cargoPretendido.toLowerCase().includes(q)) ||
      (c.cpf && c.cpf.includes(q)) ||
      (c.telefoneCandidato && c.telefoneCandidato.includes(q))
    );
  }, [candidatos, busca]);

  return (
    <div style={{ marginTop: '16px' }}>
      {/* BARRA SUPERIOR DO PAINEL DE ADMISSÃO */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>📲</span> Módulo de Admissão Digital
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#94a3b8' }}>
            Gere links temporários e receba os documentos de novos colaboradores diretamente pelo celular.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleAbrirInserirDocs(null)}
            style={{
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              border: '1px solid #34d399',
              color: '#ffffff',
              padding: '10px 16px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
            }}
            title="Abrir modal para inserir documentos de admissão"
          >
            <span>📎</span> Inserir Documentos
          </button>
          <button
            type="button"
            onClick={() => {
              setCandidatoParaAntecedentes(null);
              setModalAntecedentesAberto(true);
            }}
            style={{
              background: '#0c326f',
              border: '1px solid #1e3a8a',
              color: '#ffffff',
              padding: '10px 16px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(12, 50, 111, 0.4)',
            }}
            title="Abrir tela oficial de Consulta e Emissão de Antecedentes Criminais (ePol SINIC)"
          >
            <span>⚖️</span> Antecedentes Criminais (PF)
          </button>
          <button
            type="button"
            onClick={() => setModalWhatsAppCentralOpen(true)}
            style={{
              background: 'linear-gradient(135deg, #00a884 0%, #128c7e 100%)',
              border: '1.5px solid #25d366',
              color: '#ffffff',
              padding: '10px 14px',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(0, 168, 132, 0.4)',
            }}
            title="Abrir a interface completa do WhatsApp Web no sistema para conversar e disparar mensagens aos candidatos"
          >
            <span>💬</span> WhatsApp Central & Bot
          </button>
          <button
            type="button"
            onClick={() => setModalConectarQROpen(true)}
            style={{
              background: sessaoWpp?.conectada ? 'rgba(37, 211, 102, 0.15)' : '#1e293b',
              border: `1px solid ${sessaoWpp?.conectada ? 'rgba(37, 211, 102, 0.5)' : '#334155'}`,
              color: sessaoWpp?.conectada ? '#25d366' : '#cbd5e1',
              padding: '10px 14px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title={sessaoWpp?.conectada ? `WhatsApp conectado (${sessaoWpp.numero})` : 'Conectar seu WhatsApp via QR Code'}
          >
            <span>{sessaoWpp?.conectada ? '🟢' : '📲'}</span>
            <span>{sessaoWpp?.conectada ? 'WhatsApp Conectado' : 'Conectar WhatsApp (QR)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setModalAtendentesOpen(true)}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#cbd5e1',
              padding: '10px 14px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title="Gerenciar atendentes autorizados"
          >
            <span>👥</span>
            <span>Atendentes</span>
          </button>
          <button
            type="button"
            onClick={() => setModalConviteAberto(true)}
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              border: '1px solid #38bdf8',
              color: '#ffffff',
              padding: '10px 18px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)',
            }}
          >
            <span>➕</span> Gerar Convite de Admissão
          </button>
          <button
            type="button"
            onClick={carregarCandidatos}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#cbd5e1',
              padding: '10px 14px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            🔄 Atualizar
          </button>
        </div>
      </div>

      {/* METRIC CHIPS / KPIS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Total Convites</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', marginTop: '2px' }}>{totalConvites}</div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1e293b', borderLeft: '4px solid #38bdf8', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>Aguardando Gestão</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#38bdf8', marginTop: '2px' }}>{aguardandoGestao}</div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1e293b', borderLeft: '4px solid #10b981', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#34d399', fontWeight: 700, textTransform: 'uppercase' }}>Contratos Firmados</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#34d399', marginTop: '2px' }}>{contratosFirmados}</div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1e293b', borderLeft: '4px solid #fbbf24', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase' }}>Aguardando Envio</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#fbbf24', marginTop: '2px' }}>{pendentesEnvio}</div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1e293b', borderLeft: '4px solid #a855f7', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#c084fc', fontWeight: 700, textTransform: 'uppercase' }}>Em Análise (RH)</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#c084fc', marginTop: '2px' }}>{emAnalise}</div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1e293b', borderLeft: '4px solid #ef4444', borderRadius: '10px', padding: '12px 16px' }}>
          <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 700, textTransform: 'uppercase' }}>Pendência Reenvio</span>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#f87171', marginTop: '2px' }}>{pendenciaReenvio}</div>
        </div>
      </div>

      {/* FILTROS E BUSCA */}
      <div
        style={{
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '10px',
          padding: '12px 16px',
          marginBottom: '16px',
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <div style={{ flex: 1, minWidth: '240px' }}>
          <input
            type="text"
            placeholder="Buscar por nome do candidato, CPF, cargo..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '9px 12px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600 }}>Status:</span>
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '8px 12px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
            }}
          >
            <option value="todos">Todos os Status</option>
            <option value="aguardando_gestao">Aguardando Coordenação / Gestora</option>
            <option value="contrato_firmado">Contratos Firmados / Efetivados</option>
            <option value="pendente_envio">Aguardando Envio</option>
            <option value="em_analise">Em Análise</option>
            <option value="aprovado">Aprovados</option>
            <option value="reprovado_parcial">Pendência de Reenvio</option>
            <option value="expirado">Expirados</option>
          </select>
        </div>
      </div>

      {/* GRADE DE CANDIDATOS */}
      {candidatosFiltrados.length === 0 ? (
        <div
          style={{
            background: '#0f172a',
            border: '1px dashed #334155',
            borderRadius: '12px',
            padding: '48px 20px',
            textAlign: 'center',
            color: '#94a3b8',
          }}
        >
          <div style={{ fontSize: '38px', marginBottom: '10px' }}>📂</div>
          <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '16px' }}>Nenhum candidato em admissão encontrado</h3>
          <p style={{ margin: '4px 0 0', fontSize: '13px' }}>
            Clique em "Gerar Convite de Admissão" para enviar o primeiro link seguro.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {candidatosFiltrados.map((c) => {
            const isContratoFirmado = c.status === 'contrato_firmado';
            const isAguardandoGestao = c.status === 'aguardando_gestao';
            const isAprovado = c.status === 'aprovado';
            const isReprovado = c.status === 'reprovado_parcial';
            const isEmAnalise = c.status === 'em_analise';
            const isExpirado = c.status === 'expirado' || c.isExpirado;

            const statusLabel = isContratoFirmado
              ? '📜 Contrato Firmado'
              : isAguardandoGestao
              ? '👔 Aguardando Gestora'
              : isAprovado
              ? '✔ Docs Aprovados'
              : isReprovado
              ? '⚠️ Reenvio Solicitado'
              : isEmAnalise
              ? '⏳ Em Análise (RH)'
              : isExpirado
              ? '⌛ Expirado'
              : '📬 Aguardando Envio';

            const statusColor = isContratoFirmado
              ? '#10b981'
              : isAguardandoGestao
              ? '#38bdf8'
              : isAprovado
              ? '#34d399'
              : isReprovado
              ? '#ef4444'
              : isEmAnalise
              ? '#a855f7'
              : isExpirado
              ? '#94a3b8'
              : '#fbbf24';

            return (
              <div
                key={c.id}
                style={{
                  background: '#0f172a',
                  border: `1.5px solid ${
                    isContratoFirmado
                      ? 'rgba(16, 185, 129, 0.6)'
                      : isAguardandoGestao
                      ? 'rgba(56, 189, 248, 0.6)'
                      : isReprovado
                      ? '#ef4444'
                      : isAprovado
                      ? 'rgba(16, 185, 129, 0.4)'
                      : '#1e293b'
                  }`,
                  borderRadius: '12px',
                  padding: '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: isAguardandoGestao
                    ? '0 0 15px rgba(56, 189, 248, 0.15)'
                    : isContratoFirmado
                    ? '0 0 15px rgba(16, 185, 129, 0.15)'
                    : '0 4px 14px rgba(0, 0, 0, 0.25)',
                  transition: 'transform 0.2s, border-color 0.2s',
                }}
              >
                <div>
                  {/* Tag de Origem Agendamento se houver */}
                  {c.origemAgendamentoId && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                        color: '#38bdf8',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        marginBottom: '8px',
                      }}
                    >
                      <span>📅</span>
                      <span>Originado de Entrevista {c.agendamentoProtocolo ? `(${c.agendamentoProtocolo})` : ''}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#f8fafc' }}>
                          {c.nomeCandidato}
                        </h3>
                        {c.candidatoApto && (
                          <span
                            style={{
                              fontSize: '10px',
                              background: 'rgba(16, 185, 129, 0.2)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.4)',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              fontWeight: 800,
                            }}
                          >
                            APTO
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                        {c.cargoPretendido || 'Quadro Geral'} • {c.filial}
                      </p>
                    </div>

                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '12px',
                        background: `${statusColor}1f`,
                        color: statusColor,
                        border: `1px solid ${statusColor}40`,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {/* Informações de Documentos */}
                  <div
                    style={{
                      background: '#111827',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      margin: '10px 0',
                      fontSize: '12px',
                      color: '#cbd5e1',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Documentos Anexados:</span>
                      <strong style={{ color: '#f8fafc' }}>{c.totalDocumentos || 0} arquivos</strong>
                    </div>
                    {c.docsAprovados > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34d399', marginTop: '2px' }}>
                        <span>Aprovados pelo RH:</span>
                        <strong>{c.docsAprovados}</strong>
                      </div>
                    )}
                    {c.docsReprovados > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#f87171', marginTop: '2px' }}>
                        <span>Recusados (Reenvio):</span>
                        <strong>{c.docsReprovados}</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', marginTop: '4px', fontSize: '11px' }}>
                      <span>Validade do Link:</span>
                      <span>{new Date(c.expiraEm).toLocaleDateString('pt-BR')}</span>
                    </div>
                  </div>
                </div>

                {/* BOTÕES DE AÇÃO DO CANDIDATO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handleAbrirRevisao(c)}
                      style={{
                        background: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: '#38bdf8',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                      }}
                      title="Revisar e aprovar ou reprovar documentos"
                    >
                      🔍 Revisar ({c.totalDocumentos})
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAbrirInserirDocs(c)}
                      style={{
                        background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.25) 0%, rgba(3, 105, 161, 0.25) 100%)',
                        border: '1px solid #38bdf8',
                        color: '#38bdf8',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                      }}
                      title="Abrir modal para inserir ou anexar documentos deste candidato"
                    >
                      📎 Inserir Docs
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handleAbrirChatCandidato(c)}
                      title="Abrir Chat do WhatsApp deste candidato em tempo real (conversa individual)"
                      style={{
                        flex: 1,
                        background: 'rgba(37, 211, 102, 0.16)',
                        border: '1px solid rgba(37, 211, 102, 0.45)',
                        color: '#25d366',
                        padding: '7px 8px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                    >
                      💬 Chat Web
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopiarLink(c)}
                      title="Copiar link seguro do candidato"
                      style={{
                        flex: 1,
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#cbd5e1',
                        padding: '7px 8px',
                        borderRadius: '6px',
                        fontWeight: 600,
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      📋 Link
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEnviarWhatsApp(c)}
                      title="Enviar Confirmação de Entrevista para o Candidato no WhatsApp"
                      style={{
                        flex: 1.2,
                        background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.22) 0%, rgba(18, 140, 126, 0.22) 100%)',
                        border: '1px solid #25d366',
                        color: '#25d366',
                        padding: '7px 8px',
                        borderRadius: '6px',
                        fontWeight: 800,
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        boxShadow: '0 2px 8px rgba(37, 211, 102, 0.2)',
                      }}
                    >
                      <span>📲</span> WhatsApp
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCandidatoParaAntecedentes(c);
                        setModalAntecedentesAberto(true);
                      }}
                      title="Consultar e Emitir Antecedentes Criminais (PF) para este candidato"
                      style={{
                        background: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        color: '#38bdf8',
                        padding: '7px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ⚖️ CAC
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExcluir(c)}
                      title="Excluir processo de admissão"
                      style={{
                        background: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        color: '#f87171',
                        padding: '7px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAIS */}
      <ModalGerarConviteAdmissao
        isOpen={modalConviteAberto}
        onClose={() => setModalConviteAberto(false)}
        onConviteCriado={() => carregarCandidatos()}
        cargos={cargos}
        setores={setores}
      />

      <ModalRevisarDocumentosAdmissao
        isOpen={modalRevisaoAberto}
        onClose={() => {
          setModalRevisaoAberto(false);
          setCandidatoParaRevisarId(null);
        }}
        candidatoId={candidatoParaRevisarId}
        onAtualizacao={() => carregarCandidatos()}
      />

      {/* MODAL AVULSO/DIRETO DE ANTECEDENTES CRIMINAIS PF */}
      {modalAntecedentesAberto && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1100 }}
          onClick={() => {
            setModalAntecedentesAberto(false);
            setCandidatoParaAntecedentes(null);
          }}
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
                nome: candidatoParaAntecedentes?.nomeCandidato,
                nomeCandidato: candidatoParaAntecedentes?.nomeCandidato,
                cpf: candidatoParaAntecedentes?.cpf,
                rg: candidatoParaAntecedentes?.rg,
              }}
              candidatoId={candidatoParaAntecedentes?.id}
              onAnexarCertidao={async () => {
                await carregarCandidatos();
                setModalAntecedentesAberto(false);
                setCandidatoParaAntecedentes(null);
              }}
              onVoltar={() => {
                setModalAntecedentesAberto(false);
                setCandidatoParaAntecedentes(null);
              }}
            />
          </div>
        </div>
      )}

      {/* MODAL PARA INSERIR DOCUMENTOS DO CANDIDATO */}
      <ModalProcessoSeletivoAdmissao
        isOpen={modalInserirDocsAberto}
        onClose={() => {
          setModalInserirDocsAberto(false);
          setCandidatoParaInserirDocs(null);
        }}
        candidatoNome={candidatoParaInserirDocs?.nomeCandidato || ''}
        candidatoDocumento={candidatoParaInserirDocs?.cpf || ''}
        candidatoTelefone={candidatoParaInserirDocs?.telefoneCandidato || ''}
        filial={candidatoParaInserirDocs?.filial || 'Matriz'}
        cargoPretendido={candidatoParaInserirDocs?.cargoPretendido || ''}
        candidatoApto={candidatoParaInserirDocs?.candidatoApto}
        documentosAdmissao={candidatoParaInserirDocs?.documentos || docsTemporarios}
        setDocumentosAdmissao={async (novosDocs) => {
          setDocsTemporarios(novosDocs);
          if (candidatoParaInserirDocs?.id) {
            await sincronizarDocumentosCandidatoRH(candidatoParaInserirDocs.id, novosDocs);
            await carregarCandidatos();
          }
        }}
        onSalvarCompleto={async (dados) => {
          if (!candidatoParaInserirDocs?.id) {
            // Criação direta de novo candidato via modal
            try {
              await gerarConviteAdmissao({
                nomeCandidato: dados.candidatoNome || 'Novo Candidato',
                cargoPretendido: dados.cargoPretendido,
                setorPretendido: dados.setorPretendido,
                emailCandidato: dados.emailCandidato,
                candidatoApto: dados.candidatoApto,
                documentos: dados.documentosAdmissao,
              });
              await carregarCandidatos();
              toast.success('Pré-cadastro de admissão criado com sucesso!');
            } catch (e) {
              console.error(e);
            }
          }
        }}
      />

      {/* MODAL GLOBAL ENVIAR WHATSAPP */}
      <ModalEnviarWhatsApp
        isOpen={modalWppOpen}
        onClose={() => {
          setModalWppOpen(false);
          setCandidatoParaWpp(null);
        }}
        destinatario={candidatoParaWpp}
        tipoInicial="entrevista"
      />

      {/* MODAL CHAT WHATSAPP AO VIVO DO CANDIDATO (TEMPO REAL) */}
      <ModalChatWhatsAppCandidato
        isOpen={modalChatCandidatoOpen}
        onClose={() => {
          setModalChatCandidatoOpen(false);
          setCandidatoParaChat(null);
        }}
        candidato={candidatoParaChat}
      />

      {/* MODAL CONECTAR WHATSAPP PESSOAL VIA QR CODE */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          setSessaoWpp(obterSessaoWhatsApp());
        }}
      />

      {/* MODAL GESTÃO DE ATENDENTES DE WHATSAPP */}
      <ModalGestaoAtendentes
        isOpen={modalAtendentesOpen}
        onClose={() => setModalAtendentesOpen(false)}
      />

      {/* MODAL DA INTERFACE COMPLETA DO WHATSAPP WEB NO SISTEMA */}
      <ModalWhatsAppCentral
        isOpen={modalWhatsAppCentralOpen}
        onClose={() => setModalWhatsAppCentralOpen(false)}
      />
    </div>
  );
}

