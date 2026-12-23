// src/pages/ControleNotas/ControleNotasPage.jsx
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  listarControleNotas,
  salvarControleNota,
  atualizarControleNota,
  excluirControleNota,
  sincronizarControleNotasDoServidor,
} from '../../services/controleNotasService';
import { formatCurrencyBRL, formatDateBR } from '../../utils/telegram';
import { getUser, isAdmin, listUsers } from '../../auth/auth';
import { api } from '../../api/client';
import { canUserAccessScreen } from '../../services/permissionService';
import { enviarMensagemWhatsAppReal } from '../../services/whatsappWebService';
import { normalizarNomeFilial, isTodasFiliais } from '../../utils/filialUtils';
import ModalInserirControleNota from './ModalInserirControleNota';
import ModalCadastrarFornecedor from './ModalCadastrarFornecedor';
import ModalAnexarDanfe from './ModalAnexarDanfe';
import ModalVisualizadorDocumento from './ModalVisualizadorDocumento';
import ModalExcluirControleNota from './ModalExcluirControleNota';
import ModalAlertaNotaExcluida from './ModalAlertaNotaExcluida';
import ModalRelatorioControleNotas from './ModalRelatorioControleNotas';
import ModalSelecionarDataRelatorio from './ModalSelecionarDataRelatorio';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import { sincronizarFornecedoresDoServidor } from '../../services/fornecedoresService';
import '../../components/Visual/filtrosPesquisaGlobal.css';
import './controleNotas.css';

const MESES_REFERENCIA_NOTAS = [
  { num: 1, sigla: 'Jan', nome: 'Janeiro' },
  { num: 2, sigla: 'Fev', nome: 'Fevereiro' },
  { num: 3, sigla: 'Mar', nome: 'Março' },
  { num: 4, sigla: 'Abr', nome: 'Abril' },
  { num: 5, sigla: 'Mai', nome: 'Maio' },
  { num: 6, sigla: 'Jun', nome: 'Junho' },
  { num: 7, sigla: 'Jul', nome: 'Julho' },
  { num: 8, sigla: 'Ago', nome: 'Agosto' },
  { num: 9, sigla: 'Set', nome: 'Setembro' },
  { num: 10, sigla: 'Out', nome: 'Outubro' },
  { num: 11, sigla: 'Nov', nome: 'Novembro' },
  { num: 12, sigla: 'Dez', nome: 'Dezembro' },
];

export default function ControleNotasPage() {
  const usuarioLogado = getUser();
  const isUserAdmin = isAdmin(usuarioLogado);
  const perms = Array.isArray(usuarioLogado?.permissions || usuarioLogado?.permissoes)
    ? (usuarioLogado.permissions || usuarioLogado.permissoes)
    : [];
  const temPermissao = isUserAdmin || perms.includes('*') || perms.includes('controle-notas') || perms.includes('admin');

  const filialUsuario = normalizarNomeFilial(
    usuarioLogado?.filial ||
    usuarioLogado?.user_filial ||
    localStorage.getItem('usuario_filial') ||
    'Filial 1'
  );

  if (!temPermissao) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', color: '#f87171', maxWidth: '600px', margin: '40px auto', background: '#18181c', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔒</div>
        <h2 style={{ margin: '0 0 10px 0', color: '#fff' }}>Acesso Restrito</h2>
        <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.95rem' }}>
          Você não possui permissão para acessar o <strong>Controle de Notas</strong>. Solicite liberação ao Administrador no painel de Usuários.
        </p>
      </div>
    );
  }

  const [notas, setNotas] = useState([]);
  const [filtroFilialAdmin, setFiltroFilialAdmin] = useState('Todas');
  const [appliedFilialAdmin, setAppliedFilialAdmin] = useState('Todas');
  const [buscaInput, setBuscaInput] = useState('');
  const [appliedBusca, setAppliedBusca] = useState('');
  const [filtroSituacaoDraft, setFiltroSituacaoDraft] = useState('Todas');
  const [appliedSituacao, setAppliedSituacao] = useState('Todas');
  const [filtroDanfeDraft, setFiltroDanfeDraft] = useState('Todas');
  const [appliedDanfe, setAppliedDanfe] = useState('Todas');
  const [dataInicioDraft, setDataInicioDraft] = useState('');
  const [dataFimDraft, setDataFimDraft] = useState('');
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);

  const timerFiltroRef = useRef(null);
  const intervalFiltroRef = useRef(null);
  const inputBuscaRef = useRef(null);

  const [notaDestacada, setNotaDestacada] = useState(null);
  const [modalInserirAberto, setModalInserirAberto] = useState(false);
  const [modalCadastrarFornecedorAberto, setModalCadastrarFornecedorAberto] = useState(false);
  const [modalAnexarDanfeAberto, setModalAnexarDanfeAberto] = useState(false);
  const [notaParaAnexar, setNotaParaAnexar] = useState(null);
  const [modalVisualizadorAberto, setModalVisualizadorAberto] = useState(false);
  const [visualizadorConfig, setVisualizadorConfig] = useState({
    dataUrl: '',
    nomeArquivo: 'DANFE.pdf',
    titulo: 'Visualização da DANFE',
    subtitulo: '',
  });
  const [notaParaEditar, setNotaParaEditar] = useState(null);

  /* Estados para Exclusão e Alerta de Nota Excluída */
  const [modalExcluirAberto, setModalExcluirAberto] = useState(false);
  const [notaParaExcluir, setNotaParaExcluir] = useState(null);
  const [modalAlertaExclusaoAberto, setModalAlertaExclusaoAberto] = useState(false);
  const [infoNotaExcluida, setInfoNotaExcluida] = useState(null);

  /* Estado do Modal de Relatório de Notas e Seleção de Data */
  const [modalSelecionarDataAberto, setModalSelecionarDataAberto] = useState(false);
  const [modalRelatorioAberto, setModalRelatorioAberto] = useState(false);
  const [notasRelatorio, setNotasRelatorio] = useState([]);
  const [dataRelatorio, setDataRelatorio] = useState('');
  const [metaRelatorio, setMetaRelatorio] = useState(null);

  /* Separação das notas inseridas por Mês de Referência (Jan..Dez + Todos) */
  const [anoReferencia, setAnoReferencia] = useState(() => new Date().getFullYear());
  const [mesReferencia, setMesReferencia] = useState(() => new Date().getMonth() + 1); // 1..12 ou 0 = Todos
  const [abaNotas, setAbaNotas] = useState('aguardo'); // 'aguardo' | 'liberadas'

  const carregarNotas = () => {
    const dados = listarControleNotas(usuarioLogado);
    setNotas(dados);
  };

  useEffect(() => {
    carregarNotas();

    const aplicarContexto = (termo) => {
      if (!termo) return;
      const t = String(termo).trim();
      setBuscaInput(t);
      setAppliedBusca(t);
    };

    const ctxSalvo = sessionStorage.getItem("jsa_busca_contexto");
    if (ctxSalvo) {
      aplicarContexto(ctxSalvo);
      sessionStorage.removeItem("jsa_busca_contexto");
    }

    const handleContexto = (e) => {
      if (e?.detail?.termo) {
        aplicarContexto(e.detail.termo);
      }
    };

    window.addEventListener("jsa_navegacao_contexto", handleContexto);

    sincronizarControleNotasDoServidor(usuarioLogado).then((res) => {
      if (Array.isArray(res)) setNotas(res);
    });
    sincronizarFornecedoresDoServidor();

    return () => {
      window.removeEventListener("jsa_navegacao_contexto", handleContexto);
      if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    };
  }, []);

  const dispararAnimacaoAmpulheta = (callback) => {
    if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
    if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    setFiltrando(true);
    setProgressoFiltro(0);
    const startTime = Date.now();
    const duration = 1200;
    intervalFiltroRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgressoFiltro(pct);
      if (elapsed >= duration) {
        clearInterval(intervalFiltroRef.current);
      }
    }, 40);
    timerFiltroRef.current = setTimeout(() => {
      setFiltrando(false);
      setProgressoFiltro(100);
      if (callback) callback();
    }, duration);
  };

  const handleAplicarFiltro = (e) => {
    if (e) e.preventDefault();
    dispararAnimacaoAmpulheta(() => {
      setAppliedBusca(buscaInput.trim());
      setAppliedFilialAdmin(filtroFilialAdmin);
      setAppliedSituacao(filtroSituacaoDraft);
      setAppliedDanfe(filtroDanfeDraft);
      setAppliedDataInicio(dataInicioDraft);
      setAppliedDataFim(dataFimDraft);
    });
  };

  const handleLimparFiltros = () => {
    setBuscaInput('');
    setFiltroFilialAdmin('Todas');
    setFiltroSituacaoDraft('Todas');
    setFiltroDanfeDraft('Todas');
    setDataInicioDraft('');
    setDataFimDraft('');
    setNotaDestacada(null);
    dispararAnimacaoAmpulheta(() => {
      setAppliedBusca('');
      setAppliedFilialAdmin('Todas');
      setAppliedSituacao('Todas');
      setAppliedDanfe('Todas');
      setAppliedDataInicio('');
      setAppliedDataFim('');
    });
  };

  const setQuickDate = (dias) => {
    const hoje = new Date();
    const dataFimStr = hoje.toISOString().slice(0, 10);
    let dataIniStr = '';
    if (dias === 0) {
      dataIniStr = dataFimStr;
    } else if (dias === -1) {
      const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      dataIniStr = primeiroDia.toISOString().slice(0, 10);
    } else {
      const dataIni = new Date(hoje.getTime() - dias * 24 * 60 * 60 * 1000);
      dataIniStr = dataIni.toISOString().slice(0, 10);
    }
    setDataInicioDraft(dataIniStr);
    setDataFimDraft(dataFimStr);
    dispararAnimacaoAmpulheta(() => {
      setAppliedDataInicio(dataIniStr);
      setAppliedDataFim(dataFimStr);
    });
  };

  /**
   * Dispara mensagem via Bot WhatsApp para TODOS os usuários cadastrados na mesma filial da nota
   * que possuem acesso à tela Controle de Notas.
   */
  const notificarUsuariosFilialControleNotasWhatsApp = async (filialNota, mensagemBot) => {
    try {
      const filialAlvoNorm = normalizarNomeFilial(filialNota || filialUsuario || '').toLowerCase();
      if (!filialAlvoNorm) return 0;

      let listaUsuarios = [];
      try {
        const resp = await api.get('/users');
        if (Array.isArray(resp?.data) && resp.data.length > 0) {
          listaUsuarios = resp.data;
        }
      } catch {}

      if (listaUsuarios.length === 0) {
        const locais = listUsers();
        if (Array.isArray(locais)) listaUsuarios = locais;
      }

      const telefonesEnviados = new Set();
      let totalEnviados = 0;

      for (const u of listaUsuarios) {
        if (!u) continue;
        // 1. Somente usuários da MESMA filial da nota
        const filialUserRaw = u.filial || u.user_filial || '';
        if (!filialUserRaw) continue;
        const filialUserNorm = normalizarNomeFilial(filialUserRaw).toLowerCase();
        if (filialUserNorm !== filialAlvoNorm) continue;

        // 2. Somente usuários com acesso à tela Controle de Notas
        let permsUsuario = u.permissions ?? u.permissoes ?? [];
        if (typeof permsUsuario === 'string') {
          try {
            permsUsuario = JSON.parse(permsUsuario);
          } catch {
            permsUsuario = permsUsuario.split(',').map((s) => s.trim()).filter(Boolean);
          }
        }
        const usuarioNormalizado = { ...u, permissions: Array.isArray(permsUsuario) ? permsUsuario : [] };
        const temAcessoControleNotas = canUserAccessScreen(usuarioNormalizado, 'controle-notas', isAdmin(usuarioNormalizado));
        if (!temAcessoControleNotas) continue;

        // 3. Telefone / WhatsApp válido e sem duplicidade
        const telRaw = u.telefone || u.whatsapp || u.celular || u.phone || '';
        const telLimpo = String(telRaw).replace(/\D+/g, '');
        if (telLimpo.length < 10) continue;
        if (telefonesEnviados.has(telLimpo)) continue;
        telefonesEnviados.add(telLimpo);

        try {
          await enviarMensagemWhatsAppReal(telLimpo, mensagemBot, 'Bot JSA • Controle de Notas');
          totalEnviados++;
        } catch (errSend) {
          console.warn(`[ControleNotas] Falha ao enviar WhatsApp para ${u.name || u.email} (${telLimpo}):`, errSend?.message);
        }
      }

      return totalEnviados;
    } catch (err) {
      console.warn('[ControleNotas] Erro ao notificar usuários da filial via WhatsApp:', err?.message);
      return 0;
    }
  };

  const handleSalvarNota = (notaPayload) => {
    try {
      if (notaPayload.id && notas.some((n) => String(n.id) === String(notaPayload.id))) {
        const atualizada = atualizarControleNota(notaPayload);
        if (atualizada) {
          toast.success(`Nota #${atualizada.numero || atualizada.id} atualizada com sucesso!`);
        }
      } else {
        const nova = salvarControleNota(notaPayload);
        toast.success(`Nota #${nova.numero || nova.id} registrada no Controle de Notas!`);

        // Dispara mensagem via Bot WhatsApp para todos da mesma filial com acesso ao Controle de Notas
        const usuarioInseriu =
          usuarioLogado?.name ||
          usuarioLogado?.nome ||
          usuarioLogado?.username ||
          nova.quemRecebeu ||
          'Usuário';
        const numNf = nova.numero ? `NF #${nova.numero}` : `NF #${nova.id}`;
        const dataHoraEntregaFmt = formatarDataHoraEntrega(nova.dataHoraEntrega || nova.createdAt);
        const estaLiberada =
          String(nova.situacaoNota || '').trim().toLowerCase() === 'liberada' ||
          Boolean(nova.dataHoraLiberacao);
        const statusLiberacaoTexto = estaLiberada
          ? '✅ LIBERADA'
          : `⏳ NÃO LIBERADA${nova.situacaoNota ? ` (${nova.situacaoNota})` : ' (Em Aguardo)'}`;

        const mensagemNovaNota = [
          `📋 *NOVA NOTA INSERIDA • CONTROLE DE NOTAS*`,
          ``,
          `🏢 *Filial:* ${nova.filial || filialUsuario}`,
          `👤 *Inserida por:* ${usuarioInseriu}`,
          `📅 *Data/Hora de Entrega:* ${dataHoraEntregaFmt}`,
          `📄 *Número da Nota:* ${numNf}`,
          `🏭 *Fornecedor:* ${nova.fornecedor || 'Não informado'}`,
          `💰 *Valor da Nota:* ${formatCurrencyBRL(nova.valor || 0)}`,
          `🔑 *Chave de Acesso:* ${nova.chavedeacesso || 'Não informada'}`,
          `📌 *Situação:* ${statusLiberacaoTexto}`,
        ].join('\n');

        notificarUsuariosFilialControleNotasWhatsApp(nova.filial || filialUsuario, mensagemNovaNota);
      }
      carregarNotas();
      setModalInserirAberto(false);
      setNotaParaEditar(null);
    } catch (err) {
      console.error('Erro ao salvar nota no controle:', err);
      toast.error('Falha ao salvar nota no controle.');
    }
  };

  const handleAbrirModalExcluir = (nota) => {
    setNotaParaExcluir(nota);
    setModalExcluirAberto(true);
  };

  const handleConfirmarExclusaoNota = (nota, auditoria) => {
    if (!nota) return;
    try {
      const motivoExclusao = String(auditoria?.motivo || '').trim() || 'Não informado';
      const usuarioExcluiu =
        auditoria?.usuario ||
        usuarioLogado?.name ||
        usuarioLogado?.nome ||
        usuarioLogado?.username ||
        'Usuário Logado';
      const dataHoraIso = auditoria?.dataHora || new Date().toISOString();

      excluirControleNota(nota.id, {
        ...auditoria,
        usuario: usuarioExcluiu,
        dataHora: dataHoraIso,
        motivo: motivoExclusao,
      });

      if (notaDestacada && String(notaDestacada.id) === String(nota.id)) {
        setNotaDestacada(null);
      }

      carregarNotas();
      setModalExcluirAberto(false);
      setNotaParaExcluir(null);

      // Prepara e exibe o modal de alerta com o número da nota, quem excluiu e o motivo
      setInfoNotaExcluida({
        numero: nota.numero ? `NF #${nota.numero}` : `NF #${nota.id}`,
        fornecedor: nota.fornecedor || 'Fornecedor',
        usuario: usuarioExcluiu,
        dataHora: dataHoraIso,
        valor: nota.valor,
        motivo: motivoExclusao,
      });
      setModalAlertaExclusaoAberto(true);

      // Dispara mensagem de confirmação via Bot WhatsApp para todos da mesma filial com acesso ao Controle de Notas
      const numNf = nota.numero ? `NF #${nota.numero}` : `NF #${nota.id}`;
      const dataBr = new Date(dataHoraIso).toLocaleString('pt-BR');
      const filialNota = nota.filial || filialUsuario;
      const mensagemExclusao = [
        `🗑️ *CONFIRMAÇÃO DE EXCLUSÃO DE NOTA FISCAL*`,
        ``,
        `🏢 *Filial:* ${filialNota}`,
        `📄 *Número da Nota:* ${numNf}`,
        `🏭 *Fornecedor:* ${nota.fornecedor || 'Não informado'}`,
        `💰 *Valor:* ${formatCurrencyBRL(nota.valor || 0)}`,
        `📝 *Motivo da Exclusão:* ${motivoExclusao}`,
        `👤 *Excluída por:* ${usuarioExcluiu}`,
        `🕒 *Data/Hora:* ${dataBr}`,
        ``,
        `_Esta nota permanecerá registrada nos relatórios para auditoria._`,
      ].join('\n');

      notificarUsuariosFilialControleNotasWhatsApp(filialNota, mensagemExclusao);

      toast.info(`Nota #${nota.numero || nota.id} excluída por ${usuarioExcluiu}. Notificação enviada via WhatsApp para a filial.`);
    } catch (err) {
      console.error('Erro ao excluir nota:', err);
      toast.error('Erro ao excluir nota do controle.');
    }
  };

  const copiarChave = (chave) => {
    if (!chave) return;
    navigator.clipboard.writeText(chave);
    toast.success('Chave de acesso copiada para a área de transferência!');
  };

  const handleBuscarNotaRapida = (e) => {
    if (e) e.preventDefault();
    const termo = buscaInput.trim();
    if (!termo) {
      toast.info('Digite o número da nota, chave ou fornecedor para pesquisar.');
      handleAplicarFiltro();
      return;
    }

    handleAplicarFiltro();

    const termoLimpo = termo.replace(/\D+/g, '');
    const termoLower = termo.toLowerCase();

    const encontrada = notas.find((n) => {
      const chaveLimpa = (n.chavedeacesso || '').replace(/\D+/g, '');
      const numLimpo = (n.numero || '').replace(/\D+/g, '');
      const idLimpo = String(n.id || '').replace(/\D+/g, '');

      return (
        (termoLimpo && chaveLimpa === termoLimpo) ||
        (termoLimpo && numLimpo === termoLimpo) ||
        (termoLimpo && idLimpo === termoLimpo) ||
        (termoLimpo && chaveLimpa.includes(termoLimpo)) ||
        (termoLimpo && numLimpo.includes(termoLimpo)) ||
        String(n.numero || '').toLowerCase() === termoLower ||
        String(n.chavedeacesso || '').toLowerCase() === termoLower ||
        String(n.fornecedor || '').toLowerCase().includes(termoLower)
      );
    });

    if (encontrada) {
      setNotaDestacada(encontrada);
      toast.success(`Nota #${encontrada.numero || encontrada.id} carregada no container!`);
    }
  };

  const handleVerNota = (nota) => {
    if (nota?.anexoDanfe?.dataUrl) {
      setVisualizadorConfig({
        dataUrl: nota.anexoDanfe.dataUrl,
        nomeArquivo: nota.anexoDanfe.nome || `DANFE_NF_${nota.numero || nota.id}.pdf`,
        titulo: `Espelho da Nota (DANFE) - NF #${nota.numero || nota.id}`,
        subtitulo: `Fornecedor: ${nota.fornecedor || 'Fornecedor'} • Espelho gerado automaticamente pelo XML`,
      });
      setModalVisualizadorAberto(true);
    } else {
      toast.info('Esta nota ainda não possui XML anexado.');
      setNotaParaAnexar(nota);
      setModalAnexarDanfeAberto(true);
    }
  };

  const handleImprimirNota = (nota) => {
    if (nota?.anexoDanfe?.dataUrl) {
      setVisualizadorConfig({
        dataUrl: nota.anexoDanfe.dataUrl,
        nomeArquivo: nota.anexoDanfe.nome || `DANFE_NF_${nota.numero || nota.id}.pdf`,
        titulo: `Espelho da Nota (DANFE) - NF #${nota.numero || nota.id}`,
        subtitulo: `Fornecedor: ${nota.fornecedor || 'Fornecedor'} • Pronto para impressão`,
      });
      setModalVisualizadorAberto(true);
    } else {
      toast.warning('Esta nota não possui XML anexado para impressão. Deseja anexar agora?');
      setNotaParaAnexar(nota);
      setModalAnexarDanfeAberto(true);
    }
  };

  const handleSalvarAnexoParaNota = (anexo) => {
    if (!notaParaAnexar) return;
    const atualizada = { ...notaParaAnexar, anexoDanfe: anexo };
    atualizarControleNota(atualizada);
    carregarNotas();
    if (notaDestacada && String(notaDestacada.id) === String(notaParaAnexar.id)) {
      setNotaDestacada(atualizada);
    }
    toast.success(`DANFE "${anexo.nome}" anexada com sucesso à nota!`);
    setModalAnexarDanfeAberto(false);
    setNotaParaAnexar(null);
  };

  const formatarDataHoraEntrega = (dtStr) => {
    if (!dtStr) return '-';
    try {
      const dt = new Date(dtStr);
      if (isNaN(dt.getTime())) return dtStr;
      return `${dt.toLocaleDateString('pt-BR')} às ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return dtStr;
    }
  };

  const getSituacaoBadgeStyle = (situacao) => {
    switch (situacao) {
      case 'Liberada':
        return { backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.4)' };
      case 'Liberar':
        return { backgroundColor: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.4)' };
      case 'Fornecedor bloqueado':
      case 'Divergente':
        return { backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.4)' };
      case 'Tributação':
      case 'Tributação comercial':
        return { backgroundColor: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)' };
      case 'Vincular pedido':
      case 'Sem pedido':
      case 'Item sem pedido':
      case 'Custo':
      case 'Quantidade':
        return { backgroundColor: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)' };
      case 'Cadastro':
      case 'Em lançamento':
      case 'Guia':
        return { backgroundColor: 'rgba(20, 184, 166, 0.2)', color: '#2dd4bf', border: '1px solid rgba(20, 184, 166, 0.4)' };
      default:
        return { backgroundColor: 'rgba(148, 163, 184, 0.15)', color: '#cbd5e1', border: '1px solid rgba(148, 163, 184, 0.3)' };
    }
  };

  const handleLiberarNota = (nota) => {
    if (!nota) return;
    const agoraIso = new Date().toISOString();
    const nomeResp =
      usuarioLogado?.name ||
      usuarioLogado?.nome ||
      usuarioLogado?.username ||
      'Usuário Atual';

    const notaAtualizada = {
      ...nota,
      situacaoNota: 'Liberada',
      responsavelLiberacao: nota.responsavelLiberacao || nomeResp,
      dataHoraLiberacao: agoraIso,
      status: 'Liberada',
    };

    try {
      const atualizada = atualizarControleNota(notaAtualizada, usuarioLogado);
      if (atualizada) {
        carregarNotas();
        if (notaDestacada && String(notaDestacada.id) === String(nota.id)) {
          setNotaDestacada(atualizada);
        }
        const dataHoraFmt = formatarDataHoraEntrega(agoraIso);
        toast.success(`Nota #${nota.numero || nota.id} LIBERADA com sucesso! Data e hora fixadas: ${dataHoraFmt}`);
      }
    } catch (err) {
      console.error('Erro ao liberar nota:', err);
      toast.error('Erro ao registrar liberação da nota.');
    }
  };

  const notasPorFilial = useMemo(() => {
    const podeVerTodas = isUserAdmin || isTodasFiliais(usuarioLogado);
    if (!podeVerTodas) {
      const userFilialNorm = normalizarNomeFilial(filialUsuario || 'Filial 1').toLowerCase();
      return notas.filter((n) => normalizarNomeFilial(n.filial || 'Filial 1').toLowerCase() === userFilialNorm);
    }
    if (appliedFilialAdmin && appliedFilialAdmin !== 'Todas') {
      const filialFiltroNorm = normalizarNomeFilial(appliedFilialAdmin).toLowerCase();
      return notas.filter((n) => normalizarNomeFilial(n.filial || 'Filial 1').toLowerCase() === filialFiltroNorm);
    }
    return notas;
  }, [notas, isUserAdmin, usuarioLogado, filialUsuario, appliedFilialAdmin]);

  const metricas = useMemo(() => {
    const totalNotas = notasPorFilial.length;
    const valorTotal = notasPorFilial.reduce((acc, n) => acc + (Number(n.valor) || 0), 0);
    const fornecedoresSet = new Set(notasPorFilial.map((n) => n.fornecedor?.trim() || n.cnpj?.trim()).filter(Boolean));
    const hojeStr = new Date().toISOString().slice(0, 10);
    const entreguesHoje = notasPorFilial.filter((n) => String(n.dataHoraEntrega || '').slice(0, 10) === hojeStr).length;

    return {
      totalNotas,
      valorTotal,
      totalFornecedores: fornecedoresSet.size,
      entreguesHoje,
    };
  }, [notasPorFilial]);

  const totalFiltrosAtivos = useMemo(() => {
    let count = 0;
    if (appliedBusca) count++;
    if (appliedFilialAdmin !== 'Todas') count++;
    if (appliedSituacao !== 'Todas') count++;
    if (appliedDanfe !== 'Todas') count++;
    if (appliedDataInicio || appliedDataFim) count++;
    return count;
  }, [appliedBusca, appliedFilialAdmin, appliedSituacao, appliedDanfe, appliedDataInicio, appliedDataFim]);

  const contagemNotasPorMes = useMemo(() => {
    const mapa = {};
    for (let m = 1; m <= 12; m++) mapa[m] = 0;
    notasPorFilial.forEach((n) => {
      const ym = String(n.dataHoraEntrega || n.createdAt || n.dataEmissao || '').slice(0, 7);
      if (ym.startsWith(`${anoReferencia}-`)) {
        const mNum = parseInt(ym.slice(5, 7), 10);
        if (mNum >= 1 && mNum <= 12) mapa[mNum] = (mapa[mNum] || 0) + 1;
      }
    });
    return mapa;
  }, [notasPorFilial, anoReferencia]);

  const ehNotaLiberada = (n) =>
    String(n?.situacaoNota || '').trim().toLowerCase() === 'liberada' || Boolean(n?.dataHoraLiberacao);

  const notasBaseMes = useMemo(() => {
    const mesAnoKey = mesReferencia
      ? `${anoReferencia}-${String(mesReferencia).padStart(2, '0')}`
      : '';

    return notasPorFilial.filter((n) => {
      // Mês de Referência (quando não estiver em "Todos")
      if (mesAnoKey) {
        const ymItem = String(n.dataHoraEntrega || n.createdAt || n.dataEmissao || '').slice(0, 7);
        if (ymItem !== mesAnoKey) return false;
      }

      // Situação
      if (appliedSituacao !== 'Todas') {
        if (n.situacaoNota !== appliedSituacao) return false;
      }
      // Danfe
      if (appliedDanfe === 'Com DANFE' && !n.anexoDanfe) return false;
      if (appliedDanfe === 'Sem DANFE' && n.anexoDanfe) return false;

      // Data de Entrega ou Emissão
      if (appliedDataInicio) {
        const dItem = (n.dataHoraEntrega || n.dataEmissao || '').slice(0, 10);
        if (dItem && dItem < appliedDataInicio) return false;
      }
      if (appliedDataFim) {
        const dItem = (n.dataHoraEntrega || n.dataEmissao || '').slice(0, 10);
        if (dItem && dItem > appliedDataFim) return false;
      }

      // Busca textual
      if (appliedBusca) {
        const termoLower = appliedBusca.toLowerCase();
        const termoLimpo = appliedBusca.replace(/\D+/g, '');
        const chaveLimpa = (n.chavedeacesso || '').replace(/\D+/g, '');
        const numLimpo = (n.numero || '').replace(/\D+/g, '');
        const cnpjLimpo = (n.cnpj || '').replace(/\D+/g, '');

        const match =
          (termoLimpo && chaveLimpa.includes(termoLimpo)) ||
          (termoLimpo && numLimpo.includes(termoLimpo)) ||
          (termoLimpo && cnpjLimpo.includes(termoLimpo)) ||
          String(n.numero || '').toLowerCase().includes(termoLower) ||
          String(n.fornecedor || '').toLowerCase().includes(termoLower) ||
          String(n.quemRecebeu || '').toLowerCase().includes(termoLower) ||
          String(n.chavedeacesso || '').toLowerCase().includes(termoLower);

        if (!match) return false;
      }

      return true;
    });
  }, [notasPorFilial, anoReferencia, mesReferencia, appliedBusca, appliedSituacao, appliedDanfe, appliedDataInicio, appliedDataFim]);

  const notasEmAguardo = useMemo(
    () => notasBaseMes.filter((n) => !ehNotaLiberada(n)),
    [notasBaseMes]
  );

  const notasLiberadas = useMemo(
    () => notasBaseMes.filter((n) => ehNotaLiberada(n)),
    [notasBaseMes]
  );

  const notasFiltradas = useMemo(
    () => (abaNotas === 'liberadas' ? notasLiberadas : notasEmAguardo),
    [abaNotas, notasLiberadas, notasEmAguardo]
  );

  return (
    <div className="controle-notas-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Cabeçalho */}
      <div className="controle-header">
        <div className="controle-title-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1>
              <span>📋</span> Controle de Notas • Big Master
            </h1>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '20px',
                backgroundColor: isUserAdmin ? 'rgba(234, 179, 8, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                color: isUserAdmin ? '#fbbf24' : '#38bdf8',
                border: isUserAdmin ? '1px solid rgba(234, 179, 8, 0.35)' : '1px solid rgba(56, 189, 248, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              🏢 {isUserAdmin ? (filtroFilialAdmin === 'Todas' ? 'Todas as Filiais (Acesso Master)' : `${filtroFilialAdmin} (Filtrada)`) : `${filialUsuario} • Acesso Setorial`}
            </span>
          </div>
          <p>
            {isUserAdmin
              ? (filtroFilialAdmin === 'Todas'
                  ? 'Visualização global de todas as Notas Fiscais inseridas por todas as filiais • Big Master Supermercados'
                  : `Visualizando exclusivamente notas da ${filtroFilialAdmin} • Big Master Supermercados`)
              : `Notas Fiscais inseridas e compartilhadas exclusivamente pelos usuários da ${filialUsuario} • Big Master Supermercados`}
          </p>
        </div>

        <div className="controle-actions">
          <button
            type="button"
            className="btn-cadastrar-fornecedor-header"
            onClick={() => setModalCadastrarFornecedorAberto(true)}
            style={{
              height: '42px',
              padding: '0 16px',
              backgroundColor: '#1e293b',
              border: '1px solid #3b82f6',
              borderRadius: '8px',
              color: '#60a5fa',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 8px rgba(59, 130, 246, 0.2)',
              transition: 'all 0.15s ease',
            }}
          >
            <span>🏢</span> Cadastrar Fornecedor
          </button>

          <button
            type="button"
            className="btn-relatorio-controle-header"
            onClick={() => setModalSelecionarDataAberto(true)}
            style={{
              height: '42px',
              padding: '0 16px',
              backgroundColor: '#1e293b',
              border: '1px solid #10b981',
              borderRadius: '8px',
              color: '#34d399',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.2)',
              transition: 'all 0.15s ease',
            }}
            title="Gerar Relatório Oficial com visualização, ordenação por hora de chegada e exportação em PDF"
          >
            <span>📑</span> Gerar Relatório de Notas
          </button>

          <button
            type="button"
            className="btn-inserir-controle"
            onClick={() => {
              setNotaParaEditar(null);
              setModalInserirAberto(true);
            }}
            style={{ height: '42px' }}
          >
            <span>➕</span> Inserir Nota
          </button>
        </div>
      </div>

      {/* TOOLBAR PADRONIZADA DE FILTROS & AÇÕES */}
      <div className="prevencao-filter-toolbar" style={{ marginTop: '16px' }}>
        <button
          type="button"
          className={`prevencao-filter-toggle-btn ${mostrarFiltros ? 'active' : ''}`}
          onClick={() => setMostrarFiltros(!mostrarFiltros)}
          title="Clique para abrir ou recolher os filtros de pesquisa"
        >
          <span>🔍</span>
          <span>{mostrarFiltros ? 'Ocultar Filtros' : 'Buscar'}</span>
          {totalFiltrosAtivos > 0 && (
            <span className="prevencao-filter-badge-pill" style={{ marginLeft: '4px' }}>
              ● {totalFiltrosAtivos} {totalFiltrosAtivos === 1 ? 'ativo' : 'ativos'}
            </span>
          )}
        </button>

        {totalFiltrosAtivos > 0 && (
          <button
            type="button"
            className="prevencao-filter-quick-clear-btn"
            onClick={handleLimparFiltros}
            title="Limpar todos os filtros aplicados"
          >
            🧹 Limpar Filtros
          </button>
        )}

        <div className="prevencao-filter-count-badge">
          📊 Mostrando <strong>{notasFiltradas.length}</strong> de <strong>{notasPorFilial.length}</strong> notas
        </div>
      </div>

      {/* BARRA DE SEPARAÇÃO POR MÊS DE REFERÊNCIA (JAN..DEZ + TODOS) */}
      <div
        style={{
          marginBottom: '14px',
          background: 'rgba(15, 23, 42, 0.75)',
          border: '1px solid rgba(148, 163, 184, 0.18)',
          borderRadius: '12px',
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', marginRight: '4px' }}>
            📅 Mês das Notas:
          </span>
          <button
            type="button"
            onClick={() => setAnoReferencia((y) => y - 1)}
            style={{
              background: 'rgba(30, 41, 59, 0.9)',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              color: '#e2e8f0',
              borderRadius: '6px',
              padding: '4px 8px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
            }}
            title="Ano anterior"
          >
            ◀
          </button>
          <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#38bdf8', minWidth: '46px', textAlign: 'center' }}>
            {anoReferencia}
          </span>
          <button
            type="button"
            onClick={() => setAnoReferencia((y) => y + 1)}
            style={{
              background: 'rgba(30, 41, 59, 0.9)',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              color: '#e2e8f0',
              borderRadius: '6px',
              padding: '4px 8px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
            }}
            title="Próximo ano"
          >
            ▶
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', flex: 1, justifyContent: 'center' }}>
          {MESES_REFERENCIA_NOTAS.map((m) => {
            const ativo = mesReferencia === m.num;
            const qtd = contagemNotasPorMes[m.num] || 0;
            return (
              <button
                key={m.num}
                type="button"
                onClick={() => setMesReferencia(m.num)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  border: ativo ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.2)',
                  background: ativo
                    ? 'linear-gradient(135deg, #0284c7, #0369a1)'
                    : qtd > 0
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(15, 23, 42, 0.7)',
                  color: ativo ? '#ffffff' : qtd > 0 ? '#6ee7b7' : '#94a3b8',
                }}
                title={`Exibir notas inseridas em ${m.nome} de ${anoReferencia}`}
              >
                <span>{m.sigla}</span>
                {qtd > 0 && (
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 800,
                      padding: '1px 5px',
                      borderRadius: '999px',
                      background: ativo ? 'rgba(0,0,0,0.35)' : 'rgba(16, 185, 129, 0.28)',
                      color: ativo ? '#fff' : '#34d399',
                    }}
                  >
                    {qtd}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMesReferencia(0)}
            style={{
              padding: '5px 11px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              border: mesReferencia === 0 ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.22)',
              background: mesReferencia === 0 ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'rgba(30, 41, 59, 0.7)',
              color: mesReferencia === 0 ? '#ffffff' : '#cbd5e1',
            }}
            title="Mostrar notas de todos os meses"
          >
            Todos
          </button>
        </div>
      </div>

      {/* ABAS: NOTAS EM AGUARDO vs NOTAS LIBERADAS */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '14px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => setAbaNotas('aguardo')}
          style={{
            padding: '9px 18px',
            borderRadius: '10px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s',
            border: abaNotas === 'aguardo' ? '1.5px solid #f59e0b' : '1px solid rgba(148, 163, 184, 0.22)',
            background:
              abaNotas === 'aguardo'
                ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(217, 119, 6, 0.16))'
                : 'rgba(15, 23, 42, 0.72)',
            color: abaNotas === 'aguardo' ? '#fde68a' : '#94a3b8',
            boxShadow: abaNotas === 'aguardo' ? '0 4px 14px rgba(245, 158, 11, 0.2)' : 'none',
          }}
        >
          <span>⏳</span>
          <span>Notas em Aguardo</span>
          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '999px',
              background: abaNotas === 'aguardo' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(148, 163, 184, 0.16)',
              color: abaNotas === 'aguardo' ? '#fef08a' : '#cbd5e1',
            }}
          >
            {notasEmAguardo.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAbaNotas('liberadas')}
          style={{
            padding: '9px 18px',
            borderRadius: '10px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s',
            border: abaNotas === 'liberadas' ? '1.5px solid #10b981' : '1px solid rgba(148, 163, 184, 0.22)',
            background:
              abaNotas === 'liberadas'
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(5, 150, 105, 0.16))'
                : 'rgba(15, 23, 42, 0.72)',
            color: abaNotas === 'liberadas' ? '#6ee7b7' : '#94a3b8',
            boxShadow: abaNotas === 'liberadas' ? '0 4px 14px rgba(16, 185, 129, 0.22)' : 'none',
          }}
        >
          <span>✅</span>
          <span>Notas Liberadas</span>
          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '999px',
              background: abaNotas === 'liberadas' ? 'rgba(16, 185, 129, 0.32)' : 'rgba(148, 163, 184, 0.16)',
              color: abaNotas === 'liberadas' ? '#a7f3d0' : '#cbd5e1',
            }}
          >
            {notasLiberadas.length}
          </span>
        </button>
      </div>

      {/* PAINEL EXPANSÍVEL DE FILTROS */}
      {mostrarFiltros && (
        <div className="prevencao-filter-panel">
          {/* Linha 1: Input de Busca, Botão PESQUISAR e Seletores */}
          <div className="prevencao-filter-row-top">
            <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
              <span className="prevencao-search-icon">🔍</span>
              <input
                ref={inputBuscaRef}
                type="text"
                placeholder={
                  isUserAdmin
                    ? 'Nº da Nota, Chave (44 dígitos), Fornecedor, CNPJ ou Quem Recebeu...'
                    : `Notas da ${filialUsuario} por Nº, Chave, Fornecedor ou Recebedor...`
                }
                value={buscaInput}
                onChange={(e) => setBuscaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBuscarNotaRapida();
                  }
                }}
                className="prevencao-search-input"
                title="Digite o número da nota, fornecedor ou chave e clique em PESQUISAR (ou pressione Enter)"
              />
              {(buscaInput || appliedBusca) && (
                <button
                  type="button"
                  className="prevencao-search-clear"
                  onClick={() => {
                    setBuscaInput('');
                    if (inputBuscaRef.current) inputBuscaRef.current.focus();
                  }}
                  title="Limpar busca"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Botão PESQUISAR à frente da caixa de busca */}
            <button
              type="button"
              className="prevencao-btn-pesquisar"
              onClick={handleBuscarNotaRapida}
              title="Pesquisar notas fiscais e aplicar filtros (ou pressione Enter)"
            >
              <span>🔍</span>
              <span>PESQUISAR</span>
            </button>

            {/* Filtro de Filial */}
            {isUserAdmin ? (
              <select
                value={filtroFilialAdmin}
                onChange={(e) => setFiltroFilialAdmin(e.target.value)}
                className="prevencao-filter-select"
                title="Filtrar por Filial (ADMIN)"
              >
                <option value="Todas">🏢 Todas as Filiais</option>
                <option value="Filial 1">Filial 1</option>
                <option value="Filial 2">Filial 2</option>
                <option value="Filial 3">Filial 3</option>
                <option value="Filial 4">Filial 4</option>
                <option value="Filial 5">Filial 5</option>
                <option value="Filial 6">Filial 6</option>
                <option value="Filial 7">Filial 7</option>
                <option value="Filial Particular">Filial Particular</option>
              </select>
            ) : (
              <select
                value={filialUsuario}
                disabled
                className="prevencao-filter-select prevencao-select-locked"
                title={`🔒 Filtro fixado na sua filial de cadastro (${filialUsuario})`}
              >
                <option value={filialUsuario}>🔒 {filialUsuario} (Sua Filial)</option>
              </select>
            )}

            {/* Filtro de Situação */}
            <select
              value={filtroSituacaoDraft}
              onChange={(e) => setFiltroSituacaoDraft(e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Situação da Nota"
            >
              <option value="Todas">📋 Todas as Situações</option>
              <option value="Liberada">🟢 Liberada</option>
              <option value="Liberar">🔵 Liberar</option>
              <option value="Fornecedor bloqueado">🔴 Fornecedor bloqueado</option>
              <option value="Divergente">🔴 Divergente</option>
              <option value="Tributação">🟣 Tributação</option>
              <option value="Tributação comercial">🟣 Tributação comercial</option>
              <option value="Vincular pedido">🟡 Vincular pedido</option>
              <option value="Sem pedido">🟡 Sem pedido</option>
              <option value="Item sem pedido">🟡 Item sem pedido</option>
              <option value="Custo">🟡 Custo</option>
              <option value="Quantidade">🟡 Quantidade</option>
              <option value="Cadastro">🟢 Cadastro</option>
              <option value="Em lançamento">🟢 Em lançamento</option>
              <option value="Guia">🟢 Guia</option>
            </select>

            {/* Filtro de DANFE */}
            <select
              value={filtroDanfeDraft}
              onChange={(e) => setFiltroDanfeDraft(e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por DANFE anexada do FSIST"
            >
              <option value="Todas">📑 Status DANFE</option>
              <option value="Com DANFE">📄 Com DANFE Anexada</option>
              <option value="Sem DANFE">⚠️ Sem DANFE</option>
            </select>
          </div>

          {/* Linha 2: Datas & Ações */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                📅 Período:
              </span>
              <input
                type="date"
                value={dataInicioDraft}
                onChange={(e) => setDataInicioDraft(e.target.value)}
                className="prevencao-date-input"
                title="Data Início"
              />
              <span style={{ color: '#64748b', fontSize: '12px' }}>até</span>
              <input
                type="date"
                value={dataFimDraft}
                onChange={(e) => setDataFimDraft(e.target.value)}
                className="prevencao-date-input"
                title="Data Fim"
              />

              <button
                type="button"
                className={`prevencao-quick-date-btn ${dataInicioDraft && dataInicioDraft === dataFimDraft && dataInicioDraft === new Date().toISOString().slice(0, 10) ? 'active' : ''}`}
                onClick={() => setQuickDate(0)}
                title="Notas de hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => setQuickDate(7)}
                title="Últimos 7 dias"
              >
                7 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => setQuickDate(30)}
                title="Últimos 30 dias"
              >
                30 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => setQuickDate(-1)}
                title="Mês atual"
              >
                Este Mês
              </button>

              {(dataInicioDraft || dataFimDraft) && (
                <button
                  type="button"
                  className="prevencao-quick-date-btn"
                  style={{ color: '#f87171' }}
                  onClick={() => {
                    setDataInicioDraft('');
                    setDataFimDraft('');
                    dispararAnimacaoAmpulheta(() => {
                      setAppliedDataInicio('');
                      setAppliedDataFim('');
                    });
                  }}
                  title="Limpar período de datas"
                >
                  ✕ Limpar Datas
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="prevencao-btn-pesquisar"
                onClick={handleBuscarNotaRapida}
                style={{ height: '34px', fontSize: '12px', padding: '0 14px' }}
                title="Executar pesquisa e aplicar filtros"
              >
                🔍 PESQUISAR
              </button>

              {totalFiltrosAtivos > 0 && (
                <button
                  type="button"
                  className="prevencao-filter-clear-btn"
                  onClick={handleLimparFiltros}
                  title="Limpar todos os filtros aplicados"
                >
                  🧹 Limpar Filtros
                </button>
              )}

              <button
                type="button"
                className="prevencao-fechar-painel-btn"
                onClick={() => setMostrarFiltros(false)}
                title="Fechar painel de filtros"
              >
                ✕ Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Container de Destaque da Nota Filtrada/Buscada */}
      {notaDestacada && (
        <div className="controle-destaque-container">
          <div className="controle-destaque-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="controle-destaque-badge">📌 Nota Encontrada / Carregada</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
                {notaDestacada.numero ? `NF #${notaDestacada.numero}` : `NF #${notaDestacada.id}`}
              </span>
              <span style={{ color: '#38bdf8', fontWeight: 700, fontSize: '0.95rem' }}>
                {notaDestacada.fornecedor}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="badge status-recebida">{notaDestacada.status || 'Recebida'}</span>
              <button
                type="button"
                onClick={() => setNotaDestacada(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '1.2rem',
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
                title="Fechar destaque"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="controle-destaque-grid">
            <div className="controle-destaque-item">
              <span className="item-label">CNPJ do Fornecedor</span>
              <span className="item-val" style={{ fontFamily: 'monospace', color: '#38bdf8' }}>
                {notaDestacada.cnpj || '-'}
              </span>
            </div>

            <div className="controle-destaque-item">
              <span className="item-label">Data de Emissão</span>
              <span className="item-val">{formatDateBR(notaDestacada.dataEmissao)}</span>
            </div>

            <div className="controle-destaque-item">
              <span className="item-label">Data/Hora da Entrega</span>
              <span className="item-val" style={{ color: '#fbbf24' }}>
                {formatarDataHoraEntrega(notaDestacada.dataHoraEntrega)}
              </span>
            </div>

            <div className="controle-destaque-item">
              <span className="item-label">Quem Recebeu</span>
              <span className="item-val" style={{ color: '#60a5fa' }}>
                👤 {notaDestacada.quemRecebeu || 'Não especificado'}
              </span>
            </div>

            <div className="controle-destaque-item">
              <span className="item-label">Valor da Nota</span>
              <span className="item-val" style={{ color: '#4ade80', fontSize: '1.05rem' }}>
                {formatCurrencyBRL(notaDestacada.valor || 0)}
              </span>
            </div>

            <div className="controle-destaque-item">
              <span className="item-label">Status da DANFE (FSIST)</span>
              <span
                className="item-val"
                style={{
                  color: notaDestacada.anexoDanfe ? '#34d399' : '#f87171',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                {notaDestacada.anexoDanfe
                  ? `🟢 ${notaDestacada.anexoDanfe.nome}`
                  : '⚠️ Sem DANFE Anexada'}
              </span>
            </div>

            {notaDestacada.situacaoNota && (
              <div className="controle-destaque-item">
                <span className="item-label">Situação da Nota</span>
                <span
                  className="item-val"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.82rem',
                    width: 'fit-content',
                    ...getSituacaoBadgeStyle(notaDestacada.situacaoNota),
                  }}
                >
                  📌 {notaDestacada.situacaoNota}
                </span>
              </div>
            )}

            {notaDestacada.dataHoraLiberacao && (
              <div className="controle-destaque-item">
                <span className="item-label">Data/Hora da Liberação</span>
                <span className="item-val" style={{ color: '#34d399' }}>
                  ✅ {formatarDataHoraEntrega(notaDestacada.dataHoraLiberacao)}
                </span>
              </div>
            )}

            {notaDestacada.responsavelLiberacao && (
              <div className="controle-destaque-item">
                <span className="item-label">Responsável Liberação</span>
                <span className="item-val" style={{ color: '#38bdf8' }}>
                  👤 {notaDestacada.responsavelLiberacao}
                </span>
              </div>
            )}
          </div>

          {notaDestacada.chavedeacesso && (
            <div
              style={{
                backgroundColor: '#0f172a',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '8px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                  Chave de Acesso da Nota Fiscal:
                </span>
                <span style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: '#e2e8f0', wordBreak: 'break-all' }}>
                  {notaDestacada.chavedeacesso}
                </span>
              </div>
              <button
                type="button"
                className="btn-copy-chave"
                onClick={() => copiarChave(notaDestacada.chavedeacesso)}
                style={{ padding: '5px 10px', fontSize: '0.75rem' }}
              >
                📋 Copiar Chave
              </button>
            </div>
          )}

          {/* Barra de Ações Rápidas da Nota Destacada */}
          <div className="controle-destaque-actions">
            <button
              type="button"
              className={`btn-destaque-action ${notaDestacada.situacaoNota === 'Liberada' || notaDestacada.dataHoraLiberacao ? 'liberada' : ''}`}
              onClick={() => handleLiberarNota(notaDestacada)}
              style={
                notaDestacada.situacaoNota === 'Liberada' || notaDestacada.dataHoraLiberacao
                  ? {
                      background: 'rgba(16, 185, 129, 0.22)',
                      color: '#34d399',
                      border: '1px solid #10b981',
                      fontWeight: 800,
                    }
                  : {
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 800,
                    }
              }
              title={
                notaDestacada.dataHoraLiberacao
                  ? `Nota Liberada em ${formatarDataHoraEntrega(notaDestacada.dataHoraLiberacao)}. Clique para atualizar data/hora.`
                  : 'Fixar data e hora da liberação da nota'
              }
            >
              <span>{notaDestacada.situacaoNota === 'Liberada' || notaDestacada.dataHoraLiberacao ? '✅' : '🔓'}</span>
              Nota Liberada
            </button>

            <button
              type="button"
              className="btn-destaque-action ver"
              onClick={() => handleVerNota(notaDestacada)}
              title="Visualizar a DANFE anexada"
            >
              <span>👁️</span> Ver Nota
            </button>

            <button
              type="button"
              className="btn-destaque-action imprimir"
              onClick={() => handleImprimirNota(notaDestacada)}
              title="Imprimir a DANFE anexada do FSIST"
            >
              <span>🖨️</span> Imprimir Nota
            </button>

            <button
              type="button"
              className="btn-destaque-action anexar"
              onClick={() => {
                setNotaParaAnexar(notaDestacada);
                setModalAnexarDanfeAberto(true);
              }}
              title="Anexar ou substituir arquivo da DANFE baixado no FSIST"
            >
              <span>📎</span> {notaDestacada.anexoDanfe ? 'Trocar DANFE (FSIST)' : 'Anexar DANFE (FSIST)'}
            </button>

            <button
              type="button"
              className="btn-destaque-action edit"
              onClick={() => {
                setNotaParaEditar(notaDestacada);
                setModalInserirAberto(true);
              }}
              style={{
                background: '#27272a',
                color: '#e4e4e7',
                border: '1px solid #3f3f46',
              }}
              title="Editar dados da nota"
            >
              <span>✏️</span> Editar Dados
            </button>

            <button
              type="button"
              className="btn-destaque-action"
              onClick={() => handleAbrirModalExcluir(notaDestacada)}
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#ef4444',
                border: '1px solid rgba(239, 68, 68, 0.35)',
              }}
              title="Excluir Nota Fiscal"
            >
              <span>🗑️</span> Excluir Nota
            </button>

            <button
              type="button"
              className="btn-destaque-action fechar"
              onClick={() => setNotaDestacada(null)}
              style={{ marginLeft: 'auto' }}
            >
              ✕ Fechar Container
            </button>
          </div>
        </div>
      )}

      {/* Cards de Métricas */}
      <div className="controle-metrics-grid">
        <div className="metric-card-controle">
          <div className="metric-icon-box total">📑</div>
          <div className="metric-info">
            <h4>Total de Notas</h4>
            <div className="metric-value">{metricas.totalNotas}</div>
          </div>
        </div>

        <div className="metric-card-controle">
          <div className="metric-icon-box fornecedores">🏢</div>
          <div className="metric-info">
            <h4>Fornecedores</h4>
            <div className="metric-value">{metricas.totalFornecedores}</div>
          </div>
        </div>

        <div className="metric-card-controle">
          <div className="metric-icon-box hoje">📅</div>
          <div className="metric-info">
            <h4>Entregues Hoje</h4>
            <div className="metric-value">{metricas.entreguesHoje}</div>
          </div>
        </div>
      </div>

      {/* Grid de Cards de Todas as Notas Inseridas (Estrutura idêntica às Notas Fiscais) */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container" style={{ margin: '30px auto', padding: '30px 20px' }}>
          <div className="prevencao-hourglass-icon">⏳</div>
          <h3 className="prevencao-hourglass-title">Filtrando Notas Fiscais...</h3>
          <p className="prevencao-hourglass-subtitle">Pesquisando e correlacionando notas na base do controle...</p>
          <div className="prevencao-hourglass-progress-track">
            <div className="prevencao-hourglass-progress-bar" style={{ width: `${progressoFiltro}%` }} />
          </div>
          <span className="prevencao-hourglass-pct-badge">
            CARREGANDO RESULTADO ({progressoFiltro}%)
          </span>
        </div>
      ) : notas.length === 0 ? (
        <div className="controle-empty-state">
          <div className="controle-empty-icon">📄</div>
          <h3 style={{ margin: 0, color: '#f1f5f9', fontSize: '1.15rem' }}>Nenhuma nota fiscal cadastrada</h3>
          <p style={{ margin: 0, maxWidth: '450px', fontSize: '0.88rem' }}>
            Clique no botão "➕ Inserir Nota" para registrar uma nova nota com validação automática de chave e fornecedor.
          </p>
          <button
            type="button"
            className="btn-inserir-controle"
            onClick={() => {
              setNotaParaEditar(null);
              setModalInserirAberto(true);
            }}
            style={{ marginTop: '8px' }}
          >
            <span>➕</span> Inserir Primeira Nota
          </button>
        </div>
      ) : notasFiltradas.length === 0 ? (
        <div className="controle-empty-state">
          <div className="controle-empty-icon">🔍</div>
          <h3 style={{ margin: 0, color: '#f1f5f9', fontSize: '1.15rem' }}>Nenhuma nota encontrada com os filtros</h3>
          <p style={{ margin: 0, maxWidth: '450px', fontSize: '0.88rem' }}>
            Não encontramos nenhuma nota correspondente aos filtros de pesquisa aplicados.
          </p>
          <button
            type="button"
            className="btn-buscar-nota-controle"
            onClick={handleLimparFiltros}
            style={{ marginTop: '8px' }}
          >
            ✕ Limpar Filtros
          </button>
        </div>
      ) : (
        <div className="notas-cards-grid">
          {notasFiltradas.map((nota, index) => (
            <div
              key={nota.id}
              className="nota-card"
              style={{ animationDelay: `${index * 0.04}s` }}
            >
              {/* Header do Card */}
              <div className="nota-card-header">
                <div className="header-left">
                  <span className="nota-number">
                    {nota.numero ? `NF #${nota.numero}` : `NF #${nota.id}`}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    className="badge"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '4px',
                      backgroundColor: 'rgba(56, 189, 248, 0.15)',
                      color: '#38bdf8',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                    }}
                  >
                    🏢 {nota.filial || filialUsuario}
                  </span>
                  <span className="badge status-recebida">
                    {nota.status || 'Recebida'}
                  </span>
                  {nota.situacaoNota && (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        ...getSituacaoBadgeStyle(nota.situacaoNota),
                      }}
                    >
                      {nota.situacaoNota === 'Liberada' ? '🟢 LIBERADA' : String(nota.situacaoNota || '').toUpperCase()}
                    </span>
                  )}
                  {nota.anexoDanfe ? (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        backgroundColor: 'rgba(16, 185, 129, 0.2)',
                        color: '#34d399',
                        border: '1px solid rgba(16, 185, 129, 0.4)',
                      }}
                      title={nota.anexoDanfe.nome || 'DANFE Anexada'}
                    >
                      📄 DANFE ANEXADA
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        backgroundColor: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                      }}
                      title="Sem DANFE baixada no FSIST"
                    >
                      ⚠️ SEM DANFE
                    </span>
                  )}
                </div>
              </div>

              {/* Corpo do Card com Fornecedor, Valor e Detalhes */}
              <div className="nota-card-body">
                <div className="nota-main-info">
                  <span className="nota-cliente">
                    {nota.fornecedor || 'Fornecedor não informado'}
                  </span>
                  <span className="nota-valor">{formatCurrencyBRL(nota.valor || 0)}</span>
                </div>

                <div className="nota-details-grid">
                  {nota.cnpj && (
                    <div className="detail-item">
                      <span className="detail-label">CNPJ:</span>
                      <span className="detail-value" style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                        {nota.cnpj}
                      </span>
                    </div>
                  )}

                  <div className="detail-item">
                    <span className="detail-label">Data de Emissão:</span>
                    <span className="detail-value">{formatDateBR(nota.dataEmissao)}</span>
                  </div>

                  <div className="detail-item">
                    <span className="detail-label">Data/Hora Entrega:</span>
                    <span className="detail-value" style={{ color: '#fbbf24', fontWeight: 600 }}>
                      {formatarDataHoraEntrega(nota.dataHoraEntrega)}
                    </span>
                  </div>

                  <div className="detail-item">
                    <span className="detail-label">Quem Recebeu:</span>
                    <span className="detail-value" style={{ color: '#60a5fa', fontWeight: 600 }}>
                      👤 {nota.quemRecebeu || 'Não especificado'}
                    </span>
                  </div>

                  {nota.situacaoNota && (
                    <div className="detail-item">
                      <span className="detail-label">Situação:</span>
                      <span
                        className="detail-value"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '4px',
                          width: 'fit-content',
                          ...getSituacaoBadgeStyle(nota.situacaoNota),
                        }}
                      >
                        📌 {nota.situacaoNota}
                      </span>
                    </div>
                  )}

                  {nota.dataHoraLiberacao && (
                    <div className="detail-item">
                      <span className="detail-label">Data/Hora Liberação:</span>
                      <span className="detail-value" style={{ color: '#34d399', fontWeight: 700 }}>
                        ✅ {formatarDataHoraEntrega(nota.dataHoraLiberacao)}
                      </span>
                    </div>
                  )}

                  {nota.responsavelLiberacao && (
                    <div className="detail-item">
                      <span className="detail-label">Resp. Liberação:</span>
                      <span className="detail-value" style={{ color: '#38bdf8', fontWeight: 600 }}>
                        👤 {nota.responsavelLiberacao}
                      </span>
                    </div>
                  )}

                  {nota.chavedeacesso && (
                    <div className="detail-item full-width">
                      <span className="detail-label">Chave de Acesso:</span>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span className="detail-value key-value">
                          {nota.chavedeacesso}
                        </span>
                        <button
                          type="button"
                          className="btn-copy-chave"
                          onClick={() => copiarChave(nota.chavedeacesso)}
                          title="Copiar Chave de Acesso"
                        >
                          📋 Copiar
                        </button>
                      </div>
                    </div>
                  )}

                  {nota.observacoes && (
                    <div className="detail-item full-width">
                      <span className="detail-label">Observações:</span>
                      <span className="detail-value" style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        {nota.observacoes}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Rodapé do Card com os 4 Botões: Ver Nota, Nota Liberada, Editar Nota, Excluir Nota */}
              <div className="nota-card-footer">
                <button
                  type="button"
                  className="btn-card-action btn-ver-nota"
                  onClick={() => handleVerNota(nota)}
                  title="Visualizar a DANFE anexada da Nota"
                >
                  <span>👁️</span> Ver Nota
                </button>

                <button
                  type="button"
                  className={`btn-card-action btn-liberar-nota ${nota.situacaoNota === 'Liberada' || nota.dataHoraLiberacao ? 'liberada' : ''}`}
                  onClick={() => handleLiberarNota(nota)}
                  title={
                    nota.dataHoraLiberacao
                      ? `Nota Liberada em ${formatarDataHoraEntrega(nota.dataHoraLiberacao)} por ${nota.responsavelLiberacao || 'Responsável'}. Clique para atualizar data/hora.`
                      : 'Clique para fixar data e hora da liberação da nota'
                  }
                >
                  <span>{nota.situacaoNota === 'Liberada' || nota.dataHoraLiberacao ? '✅' : '🔓'}</span>
                  Nota Liberada
                </button>

                <button
                  type="button"
                  className="btn-card-action btn-editar-nota"
                  onClick={() => {
                    setNotaParaEditar(nota);
                    setModalInserirAberto(true);
                  }}
                  title="Editar dados da nota"
                >
                  <span>✏️</span> Editar Nota
                </button>

                <button
                  type="button"
                  className="btn-card-action btn-excluir-nota"
                  onClick={() => handleAbrirModalExcluir(nota)}
                  title="Excluir Nota Fiscal"
                >
                  <span>🗑️</span> Excluir Nota
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Principal de Inserção / Edição */}
      <ModalInserirControleNota
        isOpen={modalInserirAberto}
        onClose={() => {
          setModalInserirAberto(false);
          setNotaParaEditar(null);
        }}
        onSave={handleSalvarNota}
        notaParaEditar={notaParaEditar}
      />

      {/* Modal Direto de Cadastro de Fornecedor */}
      <ModalCadastrarFornecedor
        isOpen={modalCadastrarFornecedorAberto}
        onClose={() => setModalCadastrarFornecedorAberto(false)}
        onSave={(fornecedorSalvo) => {
          toast.success(`Fornecedor "${fornecedorSalvo.nome}" cadastrado com sucesso!`);
          setModalCadastrarFornecedorAberto(false);
        }}
      />

      {/* Modal de Visualização da DANFE / Documento */}
      <ModalVisualizadorDocumento
        isOpen={modalVisualizadorAberto}
        onClose={() => setModalVisualizadorAberto(false)}
        dataUrl={visualizadorConfig.dataUrl}
        nomeArquivo={visualizadorConfig.nomeArquivo}
        titulo={visualizadorConfig.titulo}
        subtitulo={visualizadorConfig.subtitulo}
      />

      {/* Modal Direto para Anexar/Substituir DANFE de Nota Existente */}
      <ModalAnexarDanfe
        isOpen={modalAnexarDanfeAberto}
        onClose={() => {
          setModalAnexarDanfeAberto(false);
          setNotaParaAnexar(null);
        }}
        onSaveAnexo={handleSalvarAnexoParaNota}
        chaveAcesso={notaParaAnexar?.chavedeacesso}
        fornecedor={notaParaAnexar?.fornecedor}
        numero={notaParaAnexar?.numero}
        anexoAtual={notaParaAnexar?.anexoDanfe}
      />

      {/* Modal de Confirmação de Exclusão com Alerta, Número da Nota e Quem Excluiu */}
      <ModalExcluirControleNota
        isOpen={modalExcluirAberto}
        onClose={() => {
          setModalExcluirAberto(false);
          setNotaParaExcluir(null);
        }}
        onConfirm={handleConfirmarExclusaoNota}
        nota={notaParaExcluir}
      />

      {/* Modal de Alerta Pós-Exclusão exibindo Número da Nota e Quem Excluiu */}
      <ModalAlertaNotaExcluida
        isOpen={modalAlertaExclusaoAberto}
        onClose={() => {
          setModalAlertaExclusaoAberto(false);
          setInfoNotaExcluida(null);
        }}
        infoExclusao={infoNotaExcluida}
      />

      {/* Modal de Seleção de Tipo de Relatório (Dia / Semanal / Mensal / Anual) */}
      <ModalSelecionarDataRelatorio
        isOpen={modalSelecionarDataAberto}
        onClose={() => setModalSelecionarDataAberto(false)}
        onConfirm={(notasDoBanco, dataEscolhida, meta) => {
          setNotasRelatorio(notasDoBanco || []);
          setDataRelatorio(dataEscolhida || '');
          setMetaRelatorio(meta || null);
          setModalSelecionarDataAberto(false);
          setModalRelatorioAberto(true);
        }}
      />

      {/* Modal Oficial de Relatório de Notas (Cronológico por Hora de Chegada) */}
      <ModalRelatorioControleNotas
        isOpen={modalRelatorioAberto}
        onClose={() => setModalRelatorioAberto(false)}
        notas={notasRelatorio}
        dataReferencia={dataRelatorio}
        metaRelatorio={metaRelatorio}
      />
    </div>
  );
}
