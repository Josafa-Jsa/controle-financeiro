// src/pages/WhatsApp/WhatsAppCentralPage.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getUser, isAdmin } from '../../auth/auth';
import {
  obterSessaoWhatsApp,
  sincronizarStatusBackend,
  sincronizarConversasBackend,
  normalizarTelefoneKey,
  listarTodasConversas,
  obterConversaCandidato,
  enviarMensagemAtendente,
  enviarMensagemWhatsAppReal,
  listarAtendentes,
  obterBotConfigAPI,
  salvarBotConfigAPI,
  dispararEmLoteAPI,
  gerarModeloConfirmacaoEntrevista,
  gerarModeloCobrancaDocumentos,
  gerarModeloCandidatoAprovado,
  obterNomeUsuarioAtual,
  MENSAGEM_TRANSFERENCIA_PADRAO,
} from '../../services/whatsappWebService';
import { listarAgendamentos, salvarAgendamento } from '../../services/agendamentoService';
import { listarCandidatosAdmissao } from '../../services/admissaoService';
import { listarColaboradores } from '../../services/recursosHumanosService';
import { formatarTelefoneExibicao, formatarTelefoneWhatsApp } from '../../services/whatsappNotificationService';
import ModalConectarWhatsAppQR from '../../components/Modais/ModalConectarWhatsAppQR';
import ModalGestaoAtendentes from '../../components/Modais/ModalGestaoAtendentes';
import ModalPortalWhatsAppWeb from '../../components/Modais/ModalPortalWhatsAppWeb';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './whatsAppCentral.css';

export default function WhatsAppCentralPage({ isModal = false, onClose = null }) {
  const navigate = useNavigate();
  // Sessão e Atendentes
  const [sessao, setSessao] = useState(obterSessaoWhatsApp());
  const [atendentes, setAtendentes] = useState(listarAtendentes());
  const [atendenteAtual, setAtendenteAtual] = useState(null);

  // Modais Auxiliares
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [modalPortalOpen, setModalPortalOpen] = useState(false);
  const [modalAtendentesOpen, setModalAtendentesOpen] = useState(false);
  const [drawerBotOpen, setDrawerBotOpen] = useState(false);

  // Bot de Automação
  const [botConfig, setBotConfig] = useState({
    botAtivo: false,
    autoResponder: false,
    mensagemTransferencia: MENSAGEM_TRANSFERENCIA_PADRAO,
    autoLembreteEntrevista: true,
    autoCobrancaDocumentos: true,
    logs: [],
  });
  const [disparandoLote, setDisparandoLote] = useState(false);

  // Conversas & Candidatos
  const [conversasLocais, setConversasLocais] = useState(listarTodasConversas());
  const [agendamentos, setAgendamentos] = useState([]);
  const [candidatosAdmissao, setCandidatosAdmissao] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroAba, setFiltroAba] = useState('todos'); // 'todos' | 'entrevistas' | 'admissao' | 'aguardando'

  // Contato / Conversa Ativa
  const [contatoAtivo, setContatoAtivo] = useState(null);
  const [inputMensagem, setInputMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Modal Novo Chat Avulso / Selecionar Candidato
  const [modalNovoChatOpen, setModalNovoChatOpen] = useState(false);
  const [novoNumero, setNovoNumero] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoCargo, setNovoCargo] = useState('');
  const [candidatoSelecionadoId, setCandidatoSelecionadoId] = useState('');
  const [candidatoSelecionadoObj, setCandidatoSelecionadoObj] = useState(null);
  const [colaboradores, setColaboradores] = useState([]);

  const messagesEndRef = useRef(null);

  // Carregar dados iniciais
  const carregarTudo = async () => {
    try {
      // 1. Status da conexão
      const st = await sincronizarStatusBackend();
      if (st) setSessao(st);
      else setSessao(obterSessaoWhatsApp());

      // 2. Config do Bot
      const cfg = await obterBotConfigAPI();
      if (cfg) setBotConfig(cfg);

      // 3. Sincroniza conversas do WhatsApp (Backend + Local)
      await sincronizarConversasBackend();
      setConversasLocais(listarTodasConversas());

      // 4. Candidatos de Agendamento
      const agds = listarAgendamentos();
      setAgendamentos(Array.isArray(agds) ? agds : []);

      // 5. Candidatos de Admissão Digital
      const adm = await listarCandidatosAdmissao();
      setCandidatosAdmissao(Array.isArray(adm) ? adm : []);

      // 6. Colaboradores do Recursos Humanos
      const colabs = listarColaboradores();
      setColaboradores(Array.isArray(colabs) ? colabs : []);

      // 7. Atendentes (o usuário logado é o primeiro atendente ativo padrão)
      const atds = listarAtendentes();
      setAtendentes(atds);
      if (atds.length > 0) {
        if (!atendenteAtual || atendenteAtual.nome === 'Recursos Humanos Central' || atendenteAtual.nome === 'Recursos Humanos') {
          setAtendenteAtual(atds[0]);
        }
      }
    } catch (err) {
      console.warn('Erro ao carregar dados do WhatsApp Central:', err);
    }
  };

  useEffect(() => {
    carregarTudo();
  }, []);

  // Listeners de eventos em tempo real
  useEffect(() => {
    const handleStatus = (e) => setSessao(e.detail || obterSessaoWhatsApp());
    const handleAtds = (e) => setAtendentes(e.detail || listarAtendentes());
    const handleMsgs = () => {
      setConversasLocais(listarTodasConversas());
      setContatoAtivo((prev) => {
        if (!prev?.telefone) return prev;
        const atualizada = obterConversaCandidato(prev.telefone);
        if (atualizada) {
          return { ...prev, ...atualizada };
        }
        return prev;
      });
    };

    window.addEventListener('jsa:whatsapp_status_alterado', handleStatus);
    window.addEventListener('jsa:atendentes_atualizados', handleAtds);
    window.addEventListener('jsa:whatsapp_mensagem_enviada', handleMsgs);
    window.addEventListener('jsa:whatsapp_mensagem_recebida', handleMsgs);
    window.addEventListener('jsa:whatsapp_conversas_atualizadas', handleMsgs);

    // Sincronização periódica ativa das conversas e respostas em tempo real
    const timerSync = setInterval(() => {
      sincronizarConversasBackend()
        .then(() => handleMsgs())
        .catch(() => {});
    }, 2500);

    return () => {
      clearInterval(timerSync);
      window.removeEventListener('jsa:whatsapp_status_alterado', handleStatus);
      window.removeEventListener('jsa:atendentes_atualizados', handleAtds);
      window.removeEventListener('jsa:whatsapp_mensagem_enviada', handleMsgs);
      window.removeEventListener('jsa:whatsapp_mensagem_recebida', handleMsgs);
      window.removeEventListener('jsa:whatsapp_conversas_atualizadas', handleMsgs);
    };
  }, [contatoAtivo?.telefone]);

  // Rolar para o final da mensagem ativa
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [contatoAtivo?.mensagens]);

  // Mescla e unifica todos os contatos/candidatos
  const listaContatosUnificados = useMemo(() => {
    const map = new Map();

    // 1. Adiciona conversas ativas do WhatsApp
    conversasLocais.forEach((conv) => {
      const tel = normalizarTelefoneKey(conv.telefone);
      if (tel) {
        map.set(tel, {
          id: `conv_${tel}`,
          tipo: 'conversa',
          nome: conv.nome || 'Candidato(a)',
          telefone: tel,
          telefoneFormatado: conv.telefoneFormatado || formatarTelefoneExibicao(tel),
          cargo: conv.cargo || 'Processo Seletivo',
          filial: conv.filial || 'Big Master',
          status: conv.status || 'ativo',
          ultimaMensagem: conv.ultimaMensagem || '',
          atualizadoEm: conv.atualizadoEm || new Date().toISOString(),
          mensagens: conv.mensagens || [],
          naoLidas: conv.naoLidas || 0,
        });
      }
    });

    // 2. Adiciona candidatos de Agendamento (e mescla conversas existentes)
    agendamentos.forEach((agd) => {
      const tel = normalizarTelefoneKey(agd.clienteTelefone || agd.telefone);
      if (tel) {
        const existe = map.get(tel);
        if (existe) {
          existe.origemAgendamento = agd;
          if (existe.tipo === 'conversa') existe.tipo = 'agendamento';
          existe.nome = agd.clienteNome || agd.nome || existe.nome;
          existe.cargo = agd.servicoTipo || agd.cargoPretendido || existe.cargo;
          existe.filial = agd.filial || existe.filial;
          existe.dataEntrevista = agd.dataAgendamento;
          existe.horarioEntrevista = agd.horario;
          existe.protocolo = agd.protocolo;
          existe.local = agd.local || agd.salaEntrevista;
        } else {
          map.set(tel, {
            id: `agd_${agd.id || tel}`,
            tipo: 'agendamento',
            origemAgendamento: agd,
            nome: agd.clienteNome || agd.nome || 'Candidato Agendado',
            telefone: tel,
            telefoneFormatado: formatarTelefoneExibicao(tel),
            cargo: agd.servicoTipo || agd.cargoPretendido || 'Entrevista Big Master',
            filial: agd.filial || 'BIG MASTER DA RUA 1',
            dataEntrevista: agd.dataAgendamento,
            horarioEntrevista: agd.horario,
            protocolo: agd.protocolo,
            local: agd.local || agd.salaEntrevista,
            status: 'agendado',
            ultimaMensagem: `📅 Entrevista marcada para ${agd.dataAgendamento || ''} às ${agd.horario || ''}`,
            atualizadoEm: agd.criadoEm || new Date().toISOString(),
            mensagens: [],
            naoLidas: 0,
          });
        }
      }
    });

    // 3. Adiciona candidatos de Admissão Digital (e mescla conversas existentes)
    candidatosAdmissao.forEach((adm) => {
      const tel = normalizarTelefoneKey(adm.telefoneCandidato || adm.whatsapp);
      if (tel) {
        const existe = map.get(tel);
        if (existe) {
          existe.origemAdmissao = adm;
          existe.nome = adm.nomeCandidato || existe.nome;
          existe.cargo = adm.cargoPretendido || existe.cargo;
          existe.filial = adm.filial || existe.filial;
          existe.tokenAdmissao = adm.token;
          existe.linkAcesso = adm.linkAcesso;
          existe.candidatoApto = adm.candidatoApto;
          existe.statusAdmissao = adm.status;
        } else {
          map.set(tel, {
            id: `adm_${adm.id || tel}`,
            tipo: 'admissao',
            origemAdmissao: adm,
            nome: adm.nomeCandidato || 'Candidato Admissão',
            telefone: tel,
            telefoneFormatado: formatarTelefoneExibicao(tel),
            cargo: adm.cargoPretendido || 'Admissão Digital',
            filial: adm.filial || 'Big Master',
            tokenAdmissao: adm.token,
            linkAcesso: adm.linkAcesso,
            candidatoApto: adm.candidatoApto,
            statusAdmissao: adm.status,
            status: 'admissao',
            ultimaMensagem: `📲 Admissão Digital: ${adm.status || 'Pendente'}`,
            atualizadoEm: adm.criadoEm || new Date().toISOString(),
            mensagens: [],
            naoLidas: 0,
          });
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => new Date(b.atualizadoEm) - new Date(a.atualizadoEm));
  }, [conversasLocais, agendamentos, candidatosAdmissao]);

  // Filtros de busca e abas
  const contatosFiltrados = useMemo(() => {
    return listaContatosUnificados.filter((c) => {
      // Filtro de texto
      if (busca.trim()) {
        const q = busca.toLowerCase();
        const matchNome = (c.nome || '').toLowerCase().includes(q);
        const matchTel = (c.telefone || '').includes(q);
        const matchCargo = (c.cargo || '').toLowerCase().includes(q);
        if (!matchNome && !matchTel && !matchCargo) return false;
      }

      // Filtro de aba
      if (filtroAba === 'entrevistas') {
        return c.tipo === 'agendamento' || Boolean(c.origemAgendamento) || c.status === 'agendado' || (c.cargo || '').toLowerCase().includes('entrevista');
      }
      if (filtroAba === 'admissao') {
        return c.tipo === 'admissao' || c.origemAdmissao;
      }
      if (filtroAba === 'aguardando') {
        return c.status === 'aguardando_atendente' || c.naoLidas > 0;
      }
      return true;
    });
  }, [listaContatosUnificados, busca, filtroAba]);

  // Selecionar um contato para abrir no chat
  const handleSelecionarContato = (contato) => {
    const convCompleta = obterConversaCandidato(contato.telefone, {
      nome: contato.nome,
      cargo: contato.cargo,
      filial: contato.filial,
      candidatoApto: contato.candidatoApto,
    });
    setContatoAtivo({
      ...contato,
      ...convCompleta,
      mensagens: convCompleta?.mensagens || [],
    });
  };

  // Enviar mensagem manual
  const handleEnviarMensagem = async (e) => {
    e?.preventDefault();
    if (!inputMensagem.trim() || !contatoAtivo) return;

    const texto = inputMensagem.trim();
    setInputMensagem('');
    setEnviando(true);

    try {
      const nomeUsuario = obterNomeUsuarioAtual();
      const atdNome =
        atendenteAtual?.nome &&
        atendenteAtual.nome !== 'Recursos Humanos Central' &&
        atendenteAtual.nome !== 'Recursos Humanos'
          ? atendenteAtual.nome
          : nomeUsuario;

      // 1. Dispara pelo WhatsApp Web oficial conectado
      const resReal = await enviarMensagemWhatsAppReal(contatoAtivo.telefone, texto, atdNome);

      // 2. Salva localmente na conversa com confirmação
      const convAtualizada = enviarMensagemAtendente(contatoAtivo.telefone, texto, { nome: atdNome }, false);
      if (convAtualizada) {
        setContatoAtivo((prev) => ({ ...prev, ...convAtualizada }));
      }

      toast.success('✓ Mensagem enviada e entregue no WhatsApp do candidato!');
    } catch (err) {
      console.error('[WhatsAppCentral] Erro ao enviar mensagem:', err);
      // Salva localmente com status de falha para o usuário poder reenviar
      const nomeUsuario = obterNomeUsuarioAtual();
      const atdNome = atendenteAtual?.nome || nomeUsuario;
      const convAtualizada = enviarMensagemAtendente(contatoAtivo.telefone, texto, { nome: atdNome }, false, 'falha');
      if (convAtualizada) {
        setContatoAtivo((prev) => ({ ...prev, ...convAtualizada }));
      }
      toast.error(`Falha ao entregar no WhatsApp: ${err.message || 'Verifique se o WhatsApp está conectado'}`);
    } finally {
      setEnviando(false);
    }
  };

  // Aplicar e Enviar Modelo Rápido
  const handleDispararModelo = async (tipoModelo) => {
    if (!contatoAtivo) return;

    let textoFinal = '';
    if (tipoModelo === 'entrevista') {
      textoFinal = gerarModeloConfirmacaoEntrevista({
        clienteNome: contatoAtivo.nome,
        protocolo: contatoAtivo.protocolo || `NV-${new Date().toLocaleDateString('pt-BR').replace(/\//g, '')}#01`,
        cargoPretendido: contatoAtivo.cargo,
        dataAgendamento: contatoAtivo.dataEntrevista || new Date().toLocaleDateString('pt-BR'),
        horario: contatoAtivo.horarioEntrevista || '09:00',
        local: contatoAtivo.local || 'Recursos Humanos - BIG MASTER DA RUA 1',
      });
    } else if (tipoModelo === 'admissao') {
      textoFinal = gerarModeloCobrancaDocumentos({
        nomeCandidato: contatoAtivo.nome,
        token: contatoAtivo.tokenAdmissao,
        linkAcesso: contatoAtivo.linkAcesso,
      });
    } else if (tipoModelo === 'aprovado') {
      textoFinal = gerarModeloCandidatoAprovado({
        nomeCandidato: contatoAtivo.nome,
        cargoPretendido: contatoAtivo.cargo,
      });
    } else if (tipoModelo === 'transferencia') {
      textoFinal = botConfig.mensagemTransferencia || MENSAGEM_TRANSFERENCIA_PADRAO;
    }

    if (!textoFinal) return;

    try {
      const nomeUsuario = obterNomeUsuarioAtual();
      const atdNome =
        atendenteAtual?.nome &&
        atendenteAtual.nome !== 'Recursos Humanos Central' &&
        atendenteAtual.nome !== 'Recursos Humanos'
          ? atendenteAtual.nome
          : nomeUsuario;

      // Dispara pelo WhatsApp Web oficial conectado
      await enviarMensagemWhatsAppReal(contatoAtivo.telefone, textoFinal, atdNome);

      // Salva localmente
      const convAtualizada = enviarMensagemAtendente(contatoAtivo.telefone, textoFinal, { nome: atdNome }, false);
      if (convAtualizada) {
        setContatoAtivo((prev) => ({ ...prev, ...convAtualizada }));
      }

      toast.success('✓ Modelo oficial disparado e entregue no WhatsApp!');
    } catch (err) {
      console.error('[WhatsAppCentral] Erro ao disparar modelo:', err);
      toast.error(`Erro ao disparar modelo: ${err.message || 'Falha de conexão com o WhatsApp'}`);
    }
  };

  // Automação: Disparo em Lote de Lembretes de Entrevista (Hoje / Amanhã)
  const handleDispararLembretesHoje = async () => {
    const hojeStr = new Date().toISOString().split('T')[0];
    const agendadosHoje = agendamentos.filter((a) => a.dataAgendamento === hojeStr);

    if (agendadosHoje.length === 0) {
      toast.info('Nenhum candidato agendado para hoje.');
      return;
    }

    if (
      !window.confirm(
        `Deseja que o Bot dispare lembretes oficiais de entrevista para os ${agendadosHoje.length} candidatos de hoje?`
      )
    ) {
      return;
    }

    setDisparandoLote(true);
    try {
      const itens = agendadosHoje.map((a) => ({
        telefone: a.clienteTelefone || a.telefone,
        texto: gerarModeloConfirmacaoEntrevista({
          clienteNome: a.clienteNome || a.nome,
          protocolo: a.protocolo,
          cargoPretendido: a.servicoTipo || a.cargoPretendido,
          dataAgendamento: a.dataAgendamento,
          horario: a.horario,
          local: a.local || a.salaEntrevista || 'Recursos Humanos - BIG MASTER DA RUA 1',
        }),
        atendenteNome: 'Bot RH Big Master',
        tipo: 'disparo_lembrete_entrevista',
      }));

      const res = await dispararEmLoteAPI(itens);
      toast.success(`🎉 Bot concluiu o envio: ${res.sucessos} lembretes entregues com sucesso!`);
      carregarTudo();
    } catch (err) {
      toast.error('Erro ao executar disparos automáticos.');
    } finally {
      setDisparandoLote(false);
    }
  };

  // Automação: Disparo em Lote de Cobrança de Documentos de Admissão Pendentes
  const handleDispararCobrancaDocumentos = async () => {
    const pendentes = candidatosAdmissao.filter(
      (c) => c.status !== 'Apto' && c.status !== 'Contrato Firmado'
    );

    if (pendentes.length === 0) {
      toast.info('Não há candidatos com documentos pendentes no momento.');
      return;
    }

    if (
      !window.confirm(
        `Deseja que o Bot dispare a solicitação de documentos para os ${pendentes.length} candidatos pendentes?`
      )
    ) {
      return;
    }

    setDisparandoLote(true);
    try {
      const itens = pendentes.map((c) => ({
        telefone: c.telefoneCandidato || c.whatsapp,
        texto: gerarModeloCobrancaDocumentos({
          nomeCandidato: c.nomeCandidato,
          token: c.token,
          linkAcesso: c.linkAcesso,
        }),
        atendenteNome: 'Bot RH Admissão Digital',
        tipo: 'cobranca_documentos_admissao',
      }));

      const res = await dispararEmLoteAPI(itens);
      toast.success(`🎉 Bot concluiu a cobrança: ${res.sucessos} mensagens enviadas!`);
      carregarTudo();
    } catch (err) {
      toast.error('Erro ao disparar cobrança.');
    } finally {
      setDisparandoLote(false);
    }
  };

  // Alternar Bot Ativo / Pausado
  const handleToggleBot = async () => {
    const novoStatus = !botConfig.botAtivo;
    const atualizado = await salvarBotConfigAPI({ botAtivo: novoStatus });
    if (atualizado) {
      setBotConfig(atualizado);
      if (novoStatus) {
        toast.success('🤖 Bot de Automação ATIVADO! Monitorando respostas e transferências.');
      } else {
        toast.info('⏸️ Bot de Automação PAUSADO temporariamente.');
      }
    }
  };

  // Lista de candidatos disponíveis para seleção no Modal de Conversa
  const opcoesCandidatosModal = useMemo(() => {
    const listAgd = [];
    const listAdm = [];
    const listColab = [];

    (agendamentos || []).forEach((a) => {
      const tel = a.clienteTelefone || a.telefone;
      const nome = a.clienteNome || a.nome;
      if (tel && nome) {
        listAgd.push({
          id: `agd_${a.id}`,
          rawId: a.id,
          tipoOrigem: 'agendamento',
          nome,
          telefone: tel,
          cargo: a.cargoPretendido || a.servicoTipo || 'Entrevista Big Master',
          filial: a.filial || 'BIG MASTER DA RUA 1',
          dataEntrevista: a.dataAgendamento,
          horarioEntrevista: a.horario,
          protocolo: a.protocolo,
          origemAgendamento: a,
          label: `📅 ${nome} • ${formatarTelefoneExibicao(tel)} (${a.cargoPretendido || a.servicoTipo || 'Entrevista'} - ${a.dataAgendamento || 'Data a definir'})`,
        });
      }
    });

    (candidatosAdmissao || []).forEach((adm) => {
      const tel = adm.telefoneCandidato || adm.whatsapp;
      const nome = adm.nomeCandidato;
      if (tel && nome) {
        listAdm.push({
          id: `adm_${adm.id}`,
          rawId: adm.id,
          tipoOrigem: 'admissao',
          nome,
          telefone: tel,
          cargo: adm.cargoPretendido || 'Admissão Digital',
          filial: adm.filial || 'BIG MASTER DA RUA 1',
          tokenAdmissao: adm.token,
          linkAcesso: adm.linkAcesso,
          origemAdmissao: adm,
          label: `📲 ${nome} • ${formatarTelefoneExibicao(tel)} (${adm.cargoPretendido || 'Admissão'} - ${adm.status || 'Pendente'})`,
        });
      }
    });

    (colaboradores || []).forEach((c) => {
      const tel = c.telefone;
      const nome = c.nome;
      if (tel && nome) {
        listColab.push({
          id: `colab_${c.id}`,
          rawId: c.id,
          tipoOrigem: 'colaborador',
          nome,
          telefone: tel,
          cargo: c.cargo || 'Colaborador',
          filial: c.setor || 'BIG MASTER DA RUA 1',
          label: `👤 ${nome} • ${formatarTelefoneExibicao(tel)} (${c.cargo || 'Colaborador'} - ${c.setor || 'RH'})`,
        });
      }
    });

    return { listAgd, listAdm, listColab };
  }, [agendamentos, candidatosAdmissao, colaboradores]);

  // Ao selecionar um candidato no dropdown do modal
  const handleSelecionarCandidatoDropdown = (valorId) => {
    setCandidatoSelecionadoId(valorId);
    if (!valorId) {
      setCandidatoSelecionadoObj(null);
      return;
    }
    const { listAgd, listAdm, listColab } = opcoesCandidatosModal;
    const todos = [...listAgd, ...listAdm, ...listColab];
    const item = todos.find((x) => x.id === valorId);
    if (item) {
      setCandidatoSelecionadoObj(item);
      setNovoNome(item.nome || '');
      setNovoNumero(formatarTelefoneExibicao(item.telefone) || item.telefone || '');
      setNovoCargo(item.cargo || '');
    }
  };

  const handleLimparSelecao = () => {
    setCandidatoSelecionadoId('');
    setCandidatoSelecionadoObj(null);
    setNovoNome('');
    setNovoNumero('');
    setNovoCargo('');
  };

  // Iniciar conversa com número avulso ou candidato selecionado
  const handleIniciarNovoChat = (e) => {
    e.preventDefault();
    if (!novoNumero.trim()) {
      toast.warn('Por favor, informe o número de WhatsApp do candidato.');
      return;
    }

    const cleanNum = normalizarTelefoneKey(novoNumero);
    if (!cleanNum || cleanNum.length < 10) {
      toast.warn('Número de WhatsApp inválido. Digite o DDD e o número completo.');
      return;
    }

    const nomeFinal = novoNome.trim() || candidatoSelecionadoObj?.nome || 'Candidato';
    const cargoFinal = novoCargo.trim() || candidatoSelecionadoObj?.cargo || 'Entrevista Big Master';
    const filialFinal = candidatoSelecionadoObj?.filial || 'BIG MASTER DA RUA 1';
    const isEntrevista =
      filtroAba === 'entrevistas' ||
      candidatoSelecionadoObj?.tipoOrigem === 'agendamento' ||
      candidatoSelecionadoObj?.tipo === 'agendamento' ||
      Boolean(candidatoSelecionadoObj?.dataEntrevista);

    // Se for entrevista e não veio de um agendamento existente, monta e salva o agendamento
    let agdData = candidatoSelecionadoObj?.origemAgendamento || null;
    if (isEntrevista && !agdData) {
      const hoje = new Date();
      const dia = String(hoje.getDate()).padStart(2, '0');
      const mes = String(hoje.getMonth() + 1).padStart(2, '0');
      const ano = hoje.getFullYear();
      const count = (agendamentos.length + 1).toString().padStart(2, '0');
      const protocoloPadrao = `NV-${dia}${mes}-${ano}#${count}`;

      agdData = {
        id: `agd_${Date.now()}`,
        clienteNome: nomeFinal,
        clienteTelefone: cleanNum,
        servicoTipo: cargoFinal,
        cargoPretendido: cargoFinal,
        filial: filialFinal,
        dataAgendamento: hoje.toISOString().slice(0, 10),
        horario: '09:00',
        turno: 'Manhã',
        protocolo: protocoloPadrao,
        local: 'Recursos Humanos - BIG MASTER DA RUA 1',
        status: 'Agendado',
      };

      try {
        salvarAgendamento(agdData);
        setAgendamentos(listarAgendamentos());
      } catch (err) {
        console.warn('Erro ao salvar agendamento:', err);
      }
    }

    const novoContato = {
      id: `conv_${cleanNum}`,
      nome: nomeFinal,
      telefone: cleanNum,
      telefoneFormatado: formatarTelefoneExibicao(cleanNum),
      cargo: cargoFinal,
      filial: filialFinal,
      tipo: isEntrevista ? 'agendamento' : (candidatoSelecionadoObj?.tipoOrigem || 'conversa'),
      origemAgendamento: agdData,
      origemAdmissao: candidatoSelecionadoObj?.origemAdmissao || null,
      dataEntrevista: agdData?.dataAgendamento,
      horarioEntrevista: agdData?.horario,
      protocolo: agdData?.protocolo,
      local: agdData?.local || 'Recursos Humanos - BIG MASTER DA RUA 1',
      status: 'ativo',
      mensagens: [],
    };

    // Garante persistência da conversa na lista
    obterConversaCandidato(cleanNum, novoContato);
    setConversasLocais(listarTodasConversas());
    handleSelecionarContato(novoContato);

    setModalNovoChatOpen(false);
    handleLimparSelecao();

    toast.success(`Chat com ${nomeFinal} aberto com sucesso!`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: isModal ? '100%' : 'auto' }}>
      {!isModal && (
        <div style={{ padding: '0 18px' }}>
          <BannerPlantonistaTI />
        </div>
      )}
      <div className={`wpp-container ${isModal ? 'modal-view' : ''} ${contatoAtivo ? 'has-active-chat' : ''}`}>
      {/* ============================================================ */}
      {/* SIDEBAR ESQUERDA: LISTA DE CONTATOS & CANDIDATOS */}
      {/* ============================================================ */}
      <div className="wpp-sidebar">
        {/* CABEÇALHO DA SIDEBAR */}
        <div className="wpp-sidebar-header">
          <div className="wpp-profile-info">
            <div
              className={`wpp-avatar-circle ${sessao?.conectada ? 'is-connected' : ''}`}
              onClick={() => setModalConectarQROpen(true)}
              style={{ cursor: 'pointer' }}
              title="Clique para gerenciar conexão do WhatsApp"
            >
              {sessao?.conectada ? '🟢' : '📲'}
            </div>
            <div className="wpp-profile-text-group">
              <div className="wpp-profile-title">
                {sessao?.conectada ? 'WhatsApp Conectado' : 'WhatsApp Desconectado'}
              </div>
              <div
                className={`wpp-status-badge ${sessao?.conectada ? 'online' : 'offline'}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setModalConectarQROpen(true)}
                title="Clique para abrir tela de pareamento e QR Code"
              >
                <span className="wpp-status-dot" />
                <span className="wpp-status-number">
                  {sessao?.conectada
                    ? (formatarTelefoneExibicao(sessao.numero) || sessao.numero)
                    : 'Clique para Parear QR'}
                </span>
              </div>
            </div>
          </div>

          <div className="wpp-header-actions">
            {isAdmin(getUser()) && (
              <button
                type="button"
                className="wpp-icon-btn"
                onClick={() => navigate('/admin/whatsapp-conexoes')}
                title="Monitor de Conexões WhatsApp dos Usuários (Admin)"
                style={{ color: '#25d366' }}
              >
                📲
              </button>
            )}
            <button
              type="button"
              className={`wpp-icon-btn ${drawerBotOpen ? 'active' : ''}`}
              onClick={() => setDrawerBotOpen(!drawerBotOpen)}
              title="Painel do Bot de Automação do WhatsApp"
            >
              🤖
            </button>
            <button
              type="button"
              className="wpp-icon-btn"
              onClick={() => setModalAtendentesOpen(true)}
              title="Cadastrar e Gerenciar Atendentes"
            >
              👥
            </button>
            <button
              type="button"
              className="wpp-icon-btn"
              onClick={() => setModalPortalOpen(true)}
              title="Abrir o Portal Oficial do WhatsApp Web (web.whatsapp.com/login) direto no sistema"
            >
              🌐
            </button>
            <button
              type="button"
              className="wpp-icon-btn"
              onClick={() => setModalNovoChatOpen(true)}
              title="Iniciar conversa com novo número / candidato"
            >
              ➕
            </button>
            {isModal && onClose && (
              <button
                type="button"
                className="wpp-icon-btn"
                onClick={onClose}
                title="Fechar WhatsApp Central"
                style={{ color: '#f87171' }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* BANNER DO BOT AUTOMÁTICO */}
        <div className="wpp-bot-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '16px' }}>{botConfig.botAtivo ? '🟢' : '⏸️'}</span>
            <div>
              <strong style={{ color: botConfig.botAtivo ? '#25d366' : '#94a3b8' }}>
                {botConfig.botAtivo ? 'Bot Ativo: Auto-Resposta Ligada' : 'Bot de Automação Pausado'}
              </strong>
              <div style={{ fontSize: '11px', color: '#8696a0' }}>
                {botConfig.botAtivo ? 'Responde e transfere candidatos 24/7' : 'Clique ao lado para ligar'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleBot}
            style={{
              background: botConfig.botAtivo ? 'rgba(239, 68, 68, 0.2)' : 'rgba(37, 211, 102, 0.2)',
              border: `1px solid ${botConfig.botAtivo ? '#ef4444' : '#25d366'}`,
              color: botConfig.botAtivo ? '#f87171' : '#25d366',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {botConfig.botAtivo ? 'Pausar' : 'Ativar'}
          </button>
        </div>

        {/* BARRA DE PESQUISA */}
        <div className="wpp-search-box">
          <div className="wpp-search-input-wrapper">
            <span>🔍</span>
            <input
              type="text"
              placeholder="Pesquisar candidato pelo nome, cargo ou telefone..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="wpp-search-input"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                style={{ background: 'transparent', border: 'none', color: '#8696a0', cursor: 'pointer' }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* ABAS DE FILTRO */}
        <div className="wpp-filter-tabs">
          <button
            type="button"
            className={`wpp-filter-tab ${filtroAba === 'todos' ? 'active' : ''}`}
            onClick={() => setFiltroAba('todos')}
          >
            Todos ({listaContatosUnificados.length})
          </button>
          <button
            type="button"
            className={`wpp-filter-tab ${filtroAba === 'entrevistas' ? 'active' : ''}`}
            onClick={() => setFiltroAba('entrevistas')}
          >
            📅 Entrevistas
          </button>
          <button
            type="button"
            className={`wpp-filter-tab ${filtroAba === 'admissao' ? 'active' : ''}`}
            onClick={() => setFiltroAba('admissao')}
          >
            📲 Admissão Digital
          </button>
          <button
            type="button"
            className={`wpp-filter-tab ${filtroAba === 'aguardando' ? 'active' : ''}`}
            onClick={() => setFiltroAba('aguardando')}
          >
            ⏳ Aguardando
          </button>
        </div>

        {/* LISTA DE CONVERSAS */}
        <div className="wpp-chat-list">
          {contatosFiltrados.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: '#8696a0' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>💬</div>
              <p style={{ margin: 0, fontSize: '13px' }}>Nenhum candidato encontrado no filtro.</p>
              <button
                type="button"
                onClick={() => setModalNovoChatOpen(true)}
                style={{
                  marginTop: '12px',
                  background: '#00a884',
                  border: 'none',
                  color: '#111b21',
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                + Iniciar Nova Conversa
              </button>
            </div>
          ) : (
            contatosFiltrados.map((c) => {
              const isAtivo = contatoAtivo?.telefone === c.telefone;
              return (
                <div
                  key={c.id || c.telefone}
                  className={`wpp-chat-item ${isAtivo ? 'active' : ''}`}
                  onClick={() => handleSelecionarContato(c)}
                >
                  <div className="wpp-chat-avatar">
                    {c.tipo === 'agendamento' ? '📅' : c.tipo === 'admissao' ? '📲' : '👤'}
                  </div>

                  <div className="wpp-chat-meta">
                    <div className="wpp-chat-top-row">
                      <span className="wpp-chat-name" title={c.nome}>
                        {c.nome}
                      </span>
                      <span className="wpp-chat-time">
                        {c.horarioEntrevista ||
                          (c.atualizadoEm ? new Date(c.atualizadoEm).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')}
                      </span>
                    </div>

                    <div className="wpp-chat-sub-row">
                      <span className="wpp-chat-preview" title={c.ultimaMensagem || c.cargo}>
                        {c.ultimaMensagem || `Vaga: ${c.cargo}`}
                      </span>

                      {c.tipo === 'agendamento' && (
                        <span className="wpp-tag-badge entrevista">Entrevista</span>
                      )}
                      {c.tipo === 'admissao' && (
                        <span className="wpp-tag-badge admissao">Admissão</span>
                      )}
                      {c.candidatoApto && (
                        <span className="wpp-tag-badge apto">Apto</span>
                      )}
                      {c.naoLidas > 0 && (
                        <span className="wpp-unread-badge">{c.naoLidas}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* ÁREA CENTRAL: CONVERSA / CHAT ESTILO WHATSAPP WEB */}
      {/* ============================================================ */}
      <div className="wpp-chat-area">
        {contatoAtivo ? (
          <>
            {/* CABEÇALHO DO CHAT */}
            <div className="wpp-chat-header">
              <div className="wpp-chat-target">
                <button
                  type="button"
                  className="wpp-back-btn"
                  onClick={() => setContatoAtivo(null)}
                  title="Voltar para a lista de contatos"
                >
                  ←
                </button>
                <div className="wpp-avatar-circle" style={{ width: '42px', height: '42px' }}>
                  {contatoAtivo.tipo === 'agendamento' ? '📅' : '👤'}
                </div>
                <div style={{ minWidth: 0, overflow: 'hidden' }}>
                  <h3 className="wpp-target-name">{contatoAtivo.nome}</h3>
                  <p className="wpp-target-sub">
                    {formatarTelefoneExibicao(contatoAtivo.telefone)} • {contatoAtivo.cargo} • {contatoAtivo.filial}
                  </p>
                </div>
              </div>

              <div className="wpp-chat-header-actions">
                {/* SELETOR DE ATENDENTE */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#111b21', padding: '4px 10px', borderRadius: '8px', border: '1px solid #222d34' }}>
                  <span style={{ fontSize: '11px', color: '#8696a0' }}>👤 Atendente:</span>
                  <select
                    value={atendenteAtual?.id || ''}
                    onChange={(e) => {
                      const sel = atendentes.find((a) => String(a.id) === String(e.target.value));
                      if (sel) setAtendenteAtual(sel);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#38bdf8',
                      fontSize: '12px',
                      fontWeight: 700,
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {atendentes.map((a) => (
                      <option key={a.id} value={a.id} style={{ background: '#111b21', color: '#fff' }}>
                        {a.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <a
                  href={`https://wa.me/55${contatoAtivo.telefone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wpp-icon-btn"
                  title="Abrir no WhatsApp Oficial Externo"
                >
                  ↗️
                </a>

                {isModal && onClose && (
                  <button
                    type="button"
                    className="wpp-icon-btn"
                    onClick={onClose}
                    title="Fechar WhatsApp Central"
                    style={{ color: '#f87171' }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* PAINEL DE MENSAGENS COM WALLPAPER */}
            <div className="wpp-messages-canvas">
              {contatoAtivo.mensagens?.length === 0 ? (
                <div style={{ textAlign: 'center', margin: 'auto', maxWidth: '420px', background: '#111b21', padding: '24px', borderRadius: '12px', border: '1px solid #222d34' }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>👋</div>
                  <h4 style={{ margin: '0 0 6px', color: '#e9edef' }}>Inicie a conversa com {contatoAtivo.nome}</h4>
                  <p style={{ margin: 0, fontSize: '12.5px', color: '#8696a0', lineHeight: '1.5' }}>
                    Utilize os modelos rápidos abaixo para enviar a confirmação de entrevista, solicitar documentos ou enviar mensagens personalizadas.
                  </p>
                </div>
              ) : (
                contatoAtivo.mensagens.map((msg) => {
                  const isOutgoing = msg.remetente === 'atendente' || msg.remetente === 'usuario' || msg.tipo === 'atendente';
                  const isBot = msg.remetente === 'bot' || msg.tipo === 'bot';

                  return (
                    <div
                      key={msg.id || Math.random()}
                      className={`wpp-bubble-row ${isOutgoing || isBot ? 'outgoing' : 'incoming'}`}
                    >
                      <div className={`wpp-bubble ${isBot ? 'bot' : isOutgoing ? 'outgoing' : 'incoming'}`}>
                        {isBot && (
                          <div style={{ fontSize: '10px', color: '#25d366', fontWeight: 900, marginBottom: '4px', textTransform: 'uppercase' }}>
                            🤖 RESPOSTA AUTOMÁTICA DO BOT JSA
                          </div>
                        )}
                        {msg.atendenteNome && !isBot && (
                          <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 800, marginBottom: '2px' }}>
                            👤 {(msg.atendenteNome === 'Recursos Humanos Central' || msg.atendenteNome === 'Recursos Humanos' || msg.atendenteNome === 'Atendente RH') ? (obterNomeUsuarioAtual() || msg.atendenteNome) : msg.atendenteNome}
                          </div>
                        )}
                        <div>{msg.texto}</div>
                        <div className="wpp-bubble-footer">
                          <span>{msg.horario || ''}</span>
                          {(isOutgoing || isBot) && (
                            msg.status === 'falha' ? (
                              <span title="Falha ao entregar no WhatsApp" style={{ color: '#ef4444', fontSize: '11px', marginLeft: '4px' }}>⚠️ Não entregue</span>
                            ) : (
                              <span className="wpp-check-double" style={{ color: msg.status === 'lido' ? '#53bdeb' : '#8696a0' }}>✓✓</span>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* BARRA DE MODELOS RÁPIDOS */}
            <div className="wpp-quick-templates">
              <span style={{ fontSize: '11px', color: '#8696a0', alignSelf: 'center', fontWeight: 700 }}>
                ⚡ Modelos:
              </span>
              <button
                type="button"
                className="wpp-template-chip"
                onClick={() => handleDispararModelo('entrevista')}
                title="Disparar confirmação oficial de entrevista no BIG MASTER DA RUA 1"
              >
                <span>📌</span> Confirmação Entrevista Big Master
              </button>
              <button
                type="button"
                className="wpp-template-chip"
                onClick={() => handleDispararModelo('admissao')}
                title="Cobrar envio de documentos da Admissão Digital"
              >
                <span>📄</span> Cobrança Documentos Admissão
              </button>
              <button
                type="button"
                className="wpp-template-chip"
                onClick={() => handleDispararModelo('aprovado')}
                title="Notificar aprovação no processo seletivo"
              >
                <span>🎉</span> Candidato Aprovado / Apto
              </button>
              <button
                type="button"
                className="wpp-template-chip"
                onClick={() => handleDispararModelo('transferencia')}
                title="Enviar mensagem oficial de transferência para atendente"
              >
                <span>🤖</span> Mensagem de Transferência
              </button>
            </div>

            {/* BARRA DE ENTRADA DE MENSAGEM */}
            <form className="wpp-input-bar" onSubmit={handleEnviarMensagem}>
              <textarea
                rows={1}
                placeholder={`Digite uma mensagem para ${contatoAtivo.nome}... (Pressione Enter para enviar)`}
                value={inputMensagem}
                onChange={(e) => setInputMensagem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleEnviarMensagem();
                  }
                }}
                className="wpp-text-input"
              />

              <button
                type="submit"
                disabled={enviando || !inputMensagem.trim()}
                className="wpp-send-btn"
                title="Enviar mensagem pelo WhatsApp"
              >
                ➤
              </button>
            </form>
          </>
        ) : (
          /* ESTADO VAZIO: NENHUM CHAT SELECIONADO */
          <div className="wpp-empty-chat">
            <div className="wpp-empty-icon">💬</div>
            <h2 style={{ margin: '0 0 10px', fontSize: '24px', color: '#e9edef' }}>
              Central WhatsApp & Atendimento Big Master
            </h2>
            <p style={{ margin: 0, maxWidth: '480px', color: '#8696a0', fontSize: '14px', lineHeight: '1.6' }}>
              Selecione um candidato na lista à esquerda para conversar em tempo real, enviar modelos de convocação de entrevista ou ativar o <strong>Bot de Automação do WhatsApp</strong>.
            </p>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setModalConectarQROpen(true)}
                style={{
                  background: 'linear-gradient(135deg, #00a884 0%, #128c7e 100%)',
                  border: 'none',
                  color: '#fff',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>📲</span> Conectar / Status WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setModalPortalOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, #075e54 0%, #128c7e 100%)',
                  border: '1.5px solid #25d366',
                  color: '#fff',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 14px rgba(7, 94, 84, 0.4)',
                }}
              >
                <span>🌐</span> Portal Oficial (web.whatsapp.com/login)
              </button>
              <button
                type="button"
                onClick={() => setDrawerBotOpen(true)}
                style={{
                  background: '#202c33',
                  border: '1px solid #2a3942',
                  color: '#38bdf8',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>🤖</span> Abrir Bot de Automação
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* DRAWER DIREITO: BOT DE AUTOMAÇÃO DO WHATSAPP */}
      {/* ============================================================ */}
      {drawerBotOpen && (
        <div className="wpp-bot-drawer">
          <div className="wpp-bot-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '20px' }}>🤖</span>
              <h4 style={{ margin: 0, fontSize: '15px', color: '#e9edef', fontWeight: 800 }}>
                Bot de Automação
              </h4>
            </div>
            <button
              type="button"
              className="wpp-icon-btn"
              onClick={() => setDrawerBotOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="wpp-bot-body">
            {/* CARD 1: LIGA / DESLIGA */}
            <div className="wpp-card-automation">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <strong style={{ fontSize: '13px', color: '#e9edef' }}>Auto-Resposta Ativa</strong>
                <span style={{ color: botConfig.botAtivo ? '#25d366' : '#f87171', fontWeight: 800, fontSize: '12px' }}>
                  {botConfig.botAtivo ? 'ATIVADO' : 'PAUSADO'}
                </span>
              </div>
              <p style={{ margin: '0 0 10px', fontSize: '11.5px', color: '#8696a0', lineHeight: '1.4' }}>
                Quando qualquer candidato responder, o Bot responde instantaneamente:
              </p>
              <div style={{ background: '#111b21', padding: '8px 10px', borderRadius: '6px', fontSize: '11.5px', color: '#cbd5e1', border: '1px solid #2a3942' }}>
                "{botConfig.mensagemTransferencia || MENSAGEM_TRANSFERENCIA_PADRAO}"
              </div>
            </div>

            {/* CARD 2: DISPARADOR EM MASSA DE ENTREVISTAS */}
            <div className="wpp-card-automation">
              <h5 style={{ margin: '0 0 6px', fontSize: '13px', color: '#38bdf8' }}>
                📅 Lembretes de Entrevista (Hoje)
              </h5>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#8696a0' }}>
                Dispare com 1 clique o lembrete de agendamento com protocolo, local e documentos para os candidatos do dia.
              </p>
              <button
                type="button"
                disabled={disparandoLote}
                onClick={handleDispararLembretesHoje}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  border: 'none',
                  color: '#fff',
                  padding: '9px 12px',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: disparandoLote ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                {disparandoLote ? 'Disparando...' : '🚀 Disparar Lembretes de Hoje'}
              </button>
            </div>

            {/* CARD 3: COBRANÇA DE ADMISSÃO DIGITAL */}
            <div className="wpp-card-automation">
              <h5 style={{ margin: '0 0 6px', fontSize: '13px', color: '#c084fc' }}>
                📲 Cobrança de Admissão Digital
              </h5>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#8696a0' }}>
                Dispare a cobrança com link móvel para candidatos com documentos pendentes de admissão.
              </p>
              <button
                type="button"
                disabled={disparandoLote}
                onClick={handleDispararCobrancaDocumentos}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                  border: 'none',
                  color: '#fff',
                  padding: '9px 12px',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: disparandoLote ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                {disparandoLote ? 'Processando...' : '📩 Disparar Cobrança Pendentes'}
              </button>
            </div>

            {/* CARD 4: LOGS DE EXECUÇÃO DO BOT */}
            <div className="wpp-card-automation">
              <h5 style={{ margin: '0 0 8px', fontSize: '13px', color: '#e9edef' }}>
                📋 Histórico de Ações do Bot
              </h5>
              <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {botConfig.logs?.length === 0 ? (
                  <span style={{ fontSize: '11px', color: '#8696a0' }}>Nenhuma ação registrada ainda.</span>
                ) : (
                  botConfig.logs?.map((l) => (
                    <div
                      key={l.id || Math.random()}
                      style={{
                        background: '#111b21',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        borderLeft: '2px solid #00a884',
                      }}
                    >
                      <div style={{ color: '#8696a0', fontSize: '10px' }}>{l.horario}</div>
                      <div style={{ color: '#cbd5e1' }}>{l.descricao}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONECTAR WHATSAPP QR */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          carregarTudo();
        }}
      />

      {/* MODAL GESTÃO DE ATENDENTES */}
      <ModalGestaoAtendentes
        isOpen={modalAtendentesOpen}
        onClose={() => {
          setModalAtendentesOpen(false);
          setAtendentes(listarAtendentes());
        }}
      />

      {/* MODAL NOVO CHAT AVULSO / SELEÇÃO DE CANDIDATO */}
      {modalNovoChatOpen && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setModalNovoChatOpen(false);
            handleLimparSelecao();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 999999,
            padding: '16px',
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              background: '#111b21',
              border: '1px solid #2a3942',
              borderRadius: '14px',
              padding: '22px',
              color: '#e9edef',
              boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '16.5px', fontWeight: 800, color: '#f0f2f5', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{filtroAba === 'entrevistas' ? '📅' : '💬'}</span>
                  {filtroAba === 'entrevistas' ? 'Iniciar Conversa com Candidato de Entrevista' : 'Iniciar Nova Conversa no WhatsApp'}
                </h4>
                <div style={{ fontSize: '12px', color: '#8696a0', marginTop: '4px' }}>
                  Selecione um candidato cadastrado ou digite o número do WhatsApp diretamente.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalNovoChatOpen(false);
                  handleLimparSelecao();
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#8696a0',
                  fontSize: '18px',
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
                title="Fechar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIniciarNovoChat}>
              {/* CAMPO 1: SELETOR DE CANDIDATO / CONTATO */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', color: '#00a884', fontWeight: 700 }}>
                    📋 Selecionar Candidato / Contato Cadastrado:
                  </label>
                  {candidatoSelecionadoId && (
                    <button
                      type="button"
                      onClick={handleLimparSelecao}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#f87171',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: 0,
                        textDecoration: 'underline',
                      }}
                    >
                      Limpar seleção
                    </button>
                  )}
                </div>

                <select
                  value={candidatoSelecionadoId}
                  onChange={(e) => handleSelecionarCandidatoDropdown(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#202c33',
                    border: candidatoSelecionadoId ? '1px solid #00a884' : '1px solid #2a3942',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    color: candidatoSelecionadoId ? '#38bdf8' : '#e9edef',
                    fontWeight: candidatoSelecionadoId ? 700 : 500,
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="" style={{ color: '#8696a0' }}>
                    -- Clique para selecionar um candidato cadastrado (ou digite abaixo) --
                  </option>

                  {opcoesCandidatosModal.listAgd.length > 0 && (
                    <optgroup label="📅 Candidatos de Entrevistas / Agendamentos">
                      {opcoesCandidatosModal.listAgd.map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {cand.label}
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {opcoesCandidatosModal.listAdm.length > 0 && (
                    <optgroup label="📲 Candidatos de Admissão Digital">
                      {opcoesCandidatosModal.listAdm.map((adm) => (
                        <option key={adm.id} value={adm.id}>
                          {adm.label}
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {opcoesCandidatosModal.listColab.length > 0 && (
                    <optgroup label="👤 Colaboradores do Recursos Humanos">
                      {opcoesCandidatosModal.listColab.map((col) => (
                        <option key={col.id} value={col.id}>
                          {col.label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                {candidatoSelecionadoObj && (
                  <div style={{ marginTop: '5px', fontSize: '11px', color: '#25d366', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>✓</span> Candidato selecionado: <strong>{candidatoSelecionadoObj.nome}</strong> ({candidatoSelecionadoObj.cargo})
                  </div>
                )}
              </div>

              {/* DIVISOR */}
              <div style={{ display: 'flex', alignItems: 'center', margin: '14px 0', gap: '10px' }}>
                <div style={{ flex: 1, height: '1px', background: '#222d34' }} />
                <span style={{ fontSize: '10.5px', color: '#8696a0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Ou informe / edite os dados abaixo
                </span>
                <div style={{ flex: 1, height: '1px', background: '#222d34' }} />
              </div>

              {/* CAMPO 2: NÚMERO DE WHATSAPP COM DDD */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', color: '#8696a0', marginBottom: '5px', fontWeight: 600 }}>
                  📱 Número do WhatsApp do Candidato (com DDD):
                </label>
                <input
                  type="tel"
                  required
                  value={novoNumero}
                  onChange={(e) => setNovoNumero(e.target.value)}
                  placeholder="Ex: (65) 98402-7342 ou 65984027342"
                  style={{
                    width: '100%',
                    background: '#202c33',
                    border: '1px solid #2a3942',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    color: '#25d366',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
                <span style={{ fontSize: '11px', color: '#8696a0', marginTop: '3px', display: 'block' }}>
                  💡 Informe com o DDD (ex: 65984027342).
                </span>
              </div>

              {/* CAMPO 3: NOME DO CANDIDATO */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', color: '#8696a0', marginBottom: '5px', fontWeight: 600 }}>
                  👤 Nome do Candidato / Contato:
                </label>
                <input
                  type="text"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  placeholder="Ex: Carlos Eduardo de Oliveira"
                  style={{
                    width: '100%',
                    background: '#202c33',
                    border: '1px solid #2a3942',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    color: '#e9edef',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              {/* CAMPO 4: CARGO / VAGA */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', color: '#8696a0', marginBottom: '5px', fontWeight: 600 }}>
                  💼 Cargo / Vaga de Interesse (Opcional):
                </label>
                <input
                  type="text"
                  value={novoCargo}
                  onChange={(e) => setNovoCargo(e.target.value)}
                  placeholder="Ex: Operador(a) de Caixa, Repositor, Entrevista Big Master"
                  style={{
                    width: '100%',
                    background: '#202c33',
                    border: '1px solid #2a3942',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    color: '#e9edef',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              {/* BOTÕES DE AÇÃO */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setModalNovoChatOpen(false);
                    handleLimparSelecao();
                  }}
                  style={{
                    background: 'transparent',
                    border: '1px solid #2a3942',
                    color: '#8696a0',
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
                  style={{
                    background: '#00a884',
                    border: 'none',
                    color: '#111b21',
                    padding: '9px 20px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>💬</span> Abrir Chat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL PORTAL OFICIAL WHATSAPP WEB */}
      <ModalPortalWhatsAppWeb
        isOpen={modalPortalOpen}
        onClose={() => setModalPortalOpen(false)}
      />
    </div>
    </div>
  );
}

