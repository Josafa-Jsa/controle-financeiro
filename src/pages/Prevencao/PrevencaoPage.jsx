// src/pages/Prevencao/PrevencaoPage.jsx
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  listarOcorrencias,
  sincronizarPrevencaoDoServidor,
  salvarOcorrencia,
  salvarRelatoFatos,
  salvarPessoasEnvolvidas,
  salvarProdutosEnvolvidos,
  salvarAbordagem,
  salvarResponsaveisRegistro,
  salvarEvidencias,
  adicionarEventoCustodia,
  registrarVisualizacaoCustodia,
  atualizarStatusOcorrencia,
  atualizarOcorrencia,
  encerrarOcorrenciaComBoletim,
  excluirOcorrencia,
  obterVinculoPessoa,
  corrigirAnoData,
  correspondemFiliais,
} from '../../services/prevencaoService';
import ModalOcorrencia, {
  TIPOS_OCORRENCIA,
  CLASSIFICACOES,
  STATUS_OCORRENCIA,
} from './ModalOcorrencia';
import ModalRelatoFatos from './ModalRelatoFatos';
import ModalPessoaEnvolvida from './ModalPessoaEnvolvida';
import ModalProdutosEnvolvidos from './ModalProdutosEnvolvidos';
import ModalAbordagem from './ModalAbordagem';
import ModalResponsaveisRegistro from './ModalResponsaveisRegistro';
import ModalRelatorioPrevencao from './ModalRelatorioPrevencao';
import ModalEvidencias from './ModalEvidencias';
import ModalExcluirOcorrencia from './ModalExcluirOcorrencia';
import ModalEncerrarOcorrencia from './ModalEncerrarOcorrencia';
import ModalAvisoDownloadMP4 from './ModalAvisoDownloadMP4';
import ModalLeitorQRCode from '../../components/QRCode/ModalLeitorQRCode';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import { getUser, isAdmin } from '../../auth/auth';
import { isTodasFiliais } from '../../utils/filialUtils';
import { logEvent } from '../../utils/logger';
import brasaoImg from '../../assets/big.jpg';
import {
  correspondeBuscaFuzzy,
  extrairColaboradoresOcorrencia,
  colaboradorTemParticipacaoNaOcorrencia,
  extrairDataOcorrenciaISO,
  normalizarTexto,
} from './prevencaoFuzzySearch';
import './prevencao.css';

export default function PrevencaoPage() {
  const [ocorrencias, setOcorrencias] = useState([]);
  const [modalRegistroAberto, setModalRegistroAberto] = useState(false);
  const [modalRelatoAberto, setModalRelatoAberto] = useState(false);
  const [modalPessoaAberto, setModalPessoaAberto] = useState(false);
  const [modalProdutosAberto, setModalProdutosAberto] = useState(false);
  const [modalAbordagemAberto, setModalAbordagemAberto] = useState(false);
  const [modalResponsaveisAberto, setModalResponsaveisAberto] = useState(false);
  const [modalRelatorioAberto, setModalRelatorioAberto] = useState(false);
  const [modalEvidenciasAberto, setModalEvidenciasAberto] = useState(false);
  const [modalExcluirAberto, setModalExcluirAberto] = useState(false);
  const [modalEncerrarAberto, setModalEncerrarAberto] = useState(false);
  const [modalAvisoMP4Aberto, setModalAvisoMP4Aberto] = useState(false);
  const [modalLeitorQRAberto, setModalLeitorQRAberto] = useState(false);
  const [ocorrenciaSelecionada, setOcorrenciaSelecionada] = useState(null);
  const [ocorrenciaParaExcluir, setOcorrenciaParaExcluir] = useState(null);

  const usuario = getUser();
  const nomeOperador = usuario?.name || usuario?.nome || usuario?.email || 'Operador';
  const emailNorm = String(usuario?.email || '').trim().toLowerCase();
  const usernameNorm = String(usuario?.username || '').trim().toLowerCase();
  const isUserAdmin =
    isAdmin(usuario) ||
    String(usuario?.role || '').trim().toUpperCase() === 'ADMIN' ||
    (Array.isArray(usuario?.permissions) && usuario.permissions.includes('*')) ||
    emailNorm === 'jsa@jsa.com' ||
    emailNorm === 'josafa.santos.jss@gmail.com' ||
    emailNorm === 'paulo@ribeiro.com' ||
    usernameNorm === 'jsa.admin' ||
    usernameNorm === 'paulo.ribeiro' ||
    isTodasFiliais(usuario);
  const filialUsuario = (usuario?.filial || usuario?.user_filial || 'Filial 1').trim();

  // Filtros em modo rascunho / formulário (digitados e selecionados na barra)
  const [searchTermInput, setSearchTermInput] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroClassificacao, setFiltroClassificacao] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [filtroColaborador, setFiltroColaborador] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Filtros efetivamente aplicados à listagem (somente acionados após clicar no botão PESQUISAR)
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedTipo, setAppliedTipo] = useState('');
  const [appliedClassificacao, setAppliedClassificacao] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [appliedColaborador, setAppliedColaborador] = useState('');
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');

  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [visualizacao, setVisualizacao] = useState('containers'); // 'containers' ou 'tabela'
  const [modoVisual, setModoVisual] = useState('menu'); // 'menu' (painel nativo em grade) ou 'lista' (ocorrências)

  const timerFiltroRef = useRef(null);
  const intervalFiltroRef = useRef(null);
  const searchInputRef = useRef(null);

  // Mantém o filtro de filial sempre travado na filial de cadastro para usuários comuns
  useEffect(() => {
    if (!isUserAdmin && filialUsuario) {
      setFiltroFilial(filialUsuario);
      setAppliedFilial(filialUsuario);
    }
  }, [isUserAdmin, filialUsuario]);

  // Auto-foca no campo de busca ao expandir o painel de filtros
  useEffect(() => {
    if (mostrarFiltros && searchInputRef.current) {
      const t = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(t);
    }
  }, [mostrarFiltros]);

  // Dispara a animação da ampulheta por exatamente 3 segundos (3000ms) com sincronização de 0% a 100%
  const dispararAnimacaoAmpulheta = () => {
    if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
    if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);

    setFiltrando(true);
    setProgressoFiltro(0);

    const duracaoMs = 3000;
    const inicioTs = Date.now();

    intervalFiltroRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const porcentagem = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(porcentagem);

      if (decorrido >= duracaoMs) {
        if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
      }
    }, 25);

    timerFiltroRef.current = setTimeout(() => {
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
      setProgressoFiltro(100);
      setFiltrando(false);
    }, duracaoMs);
  };

  useEffect(() => {
    const handleSyncConcluida = () => {
      sincronizarPrevencaoDoServidor(usuario)
        .then((lista) => {
          if (Array.isArray(lista)) setOcorrencias(lista);
        })
        .catch(() => {});
    };
    window.addEventListener('jsa_offline_sync_completed', handleSyncConcluida);
    window.addEventListener('jsa_servidor_conectado', handleSyncConcluida);
    return () => {
      window.removeEventListener('jsa_offline_sync_completed', handleSyncConcluida);
      window.removeEventListener('jsa_servidor_conectado', handleSyncConcluida);
      if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    };
  }, []);

  // Executa a busca e aplica todos os filtros selecionados
  const handleExecutarPesquisa = () => {
    const textoLimpo = String(searchTermInput || '').trim();
    setAppliedSearch(textoLimpo);
    setAppliedTipo(filtroTipo);
    setAppliedClassificacao(filtroClassificacao);
    setAppliedStatus(filtroStatus);
    setAppliedFilial(isUserAdmin ? filtroFilial : filialUsuario);
    setAppliedColaborador(filtroColaborador);
    setAppliedDataInicio(filtroDataInicio);
    setAppliedDataFim(filtroDataFim);

    dispararAnimacaoAmpulheta();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExecutarPesquisa();
    }
  };

  const handleSearchClear = () => {
    setSearchTermInput('');
    if (appliedSearch) {
      setAppliedSearch('');
      dispararAnimacaoAmpulheta();
    }
  };

  // Modifica os seletores sem filtrar automaticamente (aguarda o clique em PESQUISAR)
  const handleAlterarFiltro = (tipoFiltro, valor) => {
    if (tipoFiltro === 'status') setFiltroStatus(valor);
    if (tipoFiltro === 'tipo') setFiltroTipo(valor);
    if (tipoFiltro === 'classificacao') setFiltroClassificacao(valor);
    if (tipoFiltro === 'filial') {
      if (!isUserAdmin) {
        setFiltroFilial(filialUsuario);
        return;
      }
      setFiltroFilial(valor);
    }
    if (tipoFiltro === 'colaborador') setFiltroColaborador(valor);
    if (tipoFiltro === 'dataInicio') setFiltroDataInicio(valor);
    if (tipoFiltro === 'dataFim') setFiltroDataFim(valor);
  };

  useEffect(() => {
    carregarOcorrencias();

    const handleStorageOrCustomEvent = (e) => {
      if (e.type === 'ocorrencia_excluida_evento' || (e.key && e.key === 'ocorrencia_excluida_evento')) {
        carregarOcorrencias();
      }
    };

    window.addEventListener('ocorrencia_excluida_evento', handleStorageOrCustomEvent);
    window.addEventListener('storage', handleStorageOrCustomEvent);

    // Sincronização periódica suave em segundo plano para refletir exclusões/atualizações feitas pelo admin
    const intervalId = window.setInterval(() => {
      carregarOcorrencias();
    }, 6_000);

    return () => {
      window.removeEventListener('ocorrencia_excluida_evento', handleStorageOrCustomEvent);
      window.removeEventListener('storage', handleStorageOrCustomEvent);
      window.clearInterval(intervalId);
    };
  }, [usuario?.email, usuario?.id, isUserAdmin]);

  // Validação: exibe o aviso sobre o download em MP4 apenas uma única vez para o usuário
  useEffect(() => {
    try {
      const userKey = usuario?.id || usuario?.email || usuario?.username || 'usuario_padrao';
      const storageKey = `jsa_aviso_prevencao_mp4_visto_${userKey}`;
      const jaVisto = localStorage.getItem(storageKey);
      if (!jaVisto) {
        setModalAvisoMP4Aberto(true);
      }
    } catch (_) { }
  }, [usuario?.id, usuario?.email]);

  const handleFecharAvisoMP4 = () => {
    try {
      const userKey = usuario?.id || usuario?.email || usuario?.username || 'usuario_padrao';
      const storageKey = `jsa_aviso_prevencao_mp4_visto_${userKey}`;
      localStorage.setItem(storageKey, 'true');
      localStorage.setItem('jsa_aviso_prevencao_mp4_visto_global', 'true');
    } catch (_) { }
    setModalAvisoMP4Aberto(false);
  };

  // Detecção automática de abertura de ocorrência via QR Code ou navegação direta
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      let hp = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hp = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }
      const ocQuery = (sp.get('consultaDoc') || hp.get('consultaDoc') || sp.get('abrirOc') || hp.get('abrirOc') || sp.get('ocId') || hp.get('ocId') || '').trim();
      const pRaw = sp.get('p') || hp.get('p');

      if (ocQuery || pRaw) {
        let ocPayload = null;
        if (pRaw) {
          try {
            ocPayload = JSON.parse(decodeURIComponent(pRaw));
          } catch {
            try { ocPayload = JSON.parse(pRaw); } catch (_) { }
          }
        }

        const termo = String(ocQuery || ocPayload?.numero || ocPayload?.id || '').toLowerCase().trim();
        const encontrada = ocorrencias.find(
          (o) => String(o.numero || '').toLowerCase() === termo || String(o.id || '').toLowerCase() === termo
        );

        const ocFinal = encontrada || (ocPayload && (ocPayload.numero || ocPayload.id) ? ocPayload : null);
        if (ocFinal) {
          setOcorrenciaSelecionada(ocFinal);
          setModalRelatorioAberto(true);
        }
      }
    } catch (_) { }
  }, [ocorrencias]);

  // Listener para evento customizado de abertura direta vindo do leitor de QR Code
  useEffect(() => {
    const handleAbrirOcorrencia = (event) => {
      const oc = event.detail?.ocorrencia;
      if (oc) {
        setOcorrenciaSelecionada(oc);
        setModalRelatorioAberto(true);
      }
    };
    window.addEventListener('abrir-ocorrencia-detalhe', handleAbrirOcorrencia);
    return () => window.removeEventListener('abrir-ocorrencia-detalhe', handleAbrirOcorrencia);
  }, []);

  const carregarOcorrencias = async () => {
    try {
      const dadosLocais = listarOcorrencias(usuario) || [];
      setOcorrencias(dadosLocais);

      // Sincroniza em segundo plano com a tabela 'prevencao' no MySQL
      const doServidor = await sincronizarPrevencaoDoServidor(usuario);
      if (Array.isArray(doServidor)) {
        setOcorrencias(doServidor);
      }
    } catch (e) {
      console.error('Erro ao carregar ocorrências:', e);
    }
  };

  const formatarDataBR = (iso) => {
    if (!iso) return '-';
    try {
      const dataIso = corrigirAnoData(iso);
      const parts = String(dataIso).split('T')[0].split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return dataIso || iso;
    } catch {
      return iso;
    }
  };

  const formatarBRL = (num) => {
    return Number(num || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const getClassificacaoBadge = (classificacao) => {
    switch (classificacao) {
      case 'Crítica':
        return { bg: 'rgba(239, 68, 68, 0.18)', color: '#f87171', border: 'rgba(239, 68, 68, 0.4)', label: '🔴 Crítica' };
      case 'Alta':
        return { bg: 'rgba(249, 115, 22, 0.18)', color: '#fb923c', border: 'rgba(249, 115, 22, 0.4)', label: '🟠 Alta' };
      case 'Média':
        return { bg: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.4)', label: '🟡 Média' };
      case 'Baixa':
      default:
        return { bg: 'rgba(16, 185, 129, 0.18)', color: '#4ade80', border: 'rgba(16, 185, 129, 0.4)', label: '🟢 Baixa' };
    }
  };

  const getStatusBadge = (status = 'Em Aberto') => {
    switch (status) {
      case 'Finalizada':
        return { bg: 'rgba(16, 185, 129, 0.22)', color: '#4ade80', border: 'rgba(16, 185, 129, 0.5)', label: '✅ Finalizada' };
      case 'Em Andamento':
        return { bg: 'rgba(139, 92, 246, 0.22)', color: '#c4b5fd', border: 'rgba(139, 92, 246, 0.5)', label: '⏳ Em Andamento' };
      case 'Em Aberto':
      default:
        return { bg: 'rgba(245, 158, 11, 0.22)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.5)', label: '⚠️ Em Aberto' };
    }
  };

  const handleMudarStatus = (id, novoStatus) => {
    try {
      atualizarStatusOcorrencia(id, novoStatus, nomeOperador);
      toast.success(`Status alterado para "${novoStatus}"`);
      carregarOcorrencias();
    } catch (e) {
      console.error('Erro ao mudar status:', e);
      toast.error('Erro ao atualizar status.');
    }
  };

  const handleSalvarOcorrencia = (dadosOcorrencia) => {
    try {
      if (dadosOcorrencia.id) {
        const atualizada = atualizarOcorrencia(dadosOcorrencia);
        toast.success(`Ocorrência "${dadosOcorrencia.nome || dadosOcorrencia.numero}" atualizada!`);

        logEvent({
          type: 'prevencao',
          title: 'Ocorrência atualizada',
          details: { id: dadosOcorrencia.id, numero: dadosOcorrencia.numero, nome: dadosOcorrencia.nome },
        });
      } else {
        const criada = salvarOcorrencia(dadosOcorrencia);
        toast.success(`Ocorrência "${criada.nome || criada.numero}" registrada!`);

        logEvent({
          type: 'prevencao',
          title: 'Nova ocorrência registrada',
          details: { numero: criada.numero, nome: criada.nome, tipo: criada.tipo },
        });
      }

      carregarOcorrencias();
      setModalRegistroAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao salvar ocorrência:', e);
      toast.error('Erro ao salvar ocorrência.');
    }
  };

  const handleSalvarRelato = ({ id, relatoFatos, medidasAdotadas, abrirPessoa }) => {
    try {
      const atualizada = salvarRelatoFatos(id, relatoFatos, medidasAdotadas, nomeOperador);
      if (atualizada) {
        toast.success(`Relato dos fatos de ${atualizada.numero} salvo!`);
        logEvent({
          type: 'prevencao',
          title: 'Relato dos fatos registrado',
          details: { id, numero: atualizada.numero },
        });

        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
        carregarOcorrencias();
        setModalRelatoAberto(false);

        if (abrirPessoa) {
          setOcorrenciaSelecionada(atualizada);
          setModalPessoaAberto(true);
        } else {
          setOcorrenciaSelecionada(null);
        }
      }
    } catch (e) {
      console.error('Erro ao salvar relato:', e);
      toast.error('Erro ao salvar relato dos fatos.');
    }
  };

  const handleSalvarPessoasEnvolvidas = ({ id, pessoas }) => {
    try {
      const atualizada = salvarPessoasEnvolvidas(id, pessoas, nomeOperador);
      if (atualizada) {
        const total = Array.isArray(pessoas) ? pessoas.length : 1;
        toast.success(`Informações de ${total} ${total === 1 ? 'pessoa envolvida' : 'pessoas envolvidas'} salvas!`);
        logEvent({
          type: 'prevencao',
          title: 'Pessoas envolvidas registradas',
          details: { id, numero: atualizada.numero, total },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
      }

      carregarOcorrencias();
      setModalPessoaAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao salvar pessoas envolvidas:', e);
      toast.error('Erro ao salvar informações das pessoas envolvidas.');
    }
  };

  const handleSalvarProdutos = ({ id, produtos }) => {
    try {
      const atualizada = salvarProdutosEnvolvidos(id, produtos, nomeOperador);
      if (atualizada) {
        toast.success(`Relação de produtos de ${atualizada.numero} salva com sucesso!`);
        logEvent({
          type: 'prevencao',
          title: 'Produtos envolvidos atualizados',
          details: { id, numero: atualizada.numero, total: atualizada.valorTotalEnvolvido },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
      }

      carregarOcorrencias();
      setModalProdutosAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao salvar produtos:', e);
      toast.error('Erro ao salvar relação de produtos.');
    }
  };

  const handleSalvarAbordagem = ({ id, dadosAbordagem, usuario: operador }) => {
    try {
      const atualizada = salvarAbordagem(id, dadosAbordagem, operador || nomeOperador);
      if (atualizada) {
        toast.success(`Relatório de abordagem de ${atualizada.numero} salvo!`);
        logEvent({
          type: 'prevencao',
          title: 'Abordagem registrada',
          details: { id, numero: atualizada.numero, houve: dadosAbordagem.houveAbordagem },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
      }

      carregarOcorrencias();
      setModalAbordagemAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao salvar abordagem:', e);
      toast.error('Erro ao salvar relatório de abordagem.');
    }
  };

  const handleSalvarResponsaveis = ({ id, dadosResponsaveis, usuario: operador }) => {
    try {
      const atualizada = salvarResponsaveisRegistro(id, dadosResponsaveis, operador || nomeOperador);
      if (atualizada) {
        toast.success(`Responsáveis pelo registro de ${atualizada.numero} salvos!`);
        logEvent({
          type: 'prevencao',
          title: 'Responsáveis pelo registro atualizados',
          details: { id, numero: atualizada.numero, emitidoPor: dadosResponsaveis.emitidoPor?.nome },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
      }

      carregarOcorrencias();
      setModalResponsaveisAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao salvar responsáveis:', e);
      toast.error('Erro ao salvar responsáveis pelo registro.');
    }
  };

  const handleSalvarEvidencias = ({ id, evidencias, usuario: operador }) => {
    try {
      const atualizada = salvarEvidencias(id, evidencias, operador || nomeOperador);
      if (atualizada) {
        toast.success(`Acervo de evidências de ${atualizada.numero} atualizado!`);
        logEvent({
          type: 'prevencao',
          title: 'Evidências atualizadas',
          details: { id, numero: atualizada.numero, total: evidencias.length },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(id) || item.numero === id ? atualizada : item)));
      }

      carregarOcorrencias();
    } catch (e) {
      console.error('Erro ao salvar evidências:', e);
      toast.error('Erro ao salvar evidências.');
    }
  };

  const handleAddEventoCustodia = ({ id, acao, usuario: operador }) => {
    try {
      const atualizada = adicionarEventoCustodia(id, acao, operador || nomeOperador);
      if (atualizada) {
        carregarOcorrencias();
        setOcorrenciaSelecionada(atualizada);
      }
    } catch (e) {
      console.error('Erro ao adicionar evento de custódia:', e);
      toast.error('Erro ao registrar despacho.');
    }
  };

  const handleAbrirRelato = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalRelatoAberto(true);
  };

  const handleAbrirPessoa = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalPessoaAberto(true);
  };

  const handleAbrirProdutos = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalProdutosAberto(true);
  };

  const handleAbrirAbordagem = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalAbordagemAberto(true);
  };

  const handleAbrirResponsaveis = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalResponsaveisAberto(true);
  };

  const handleAbrirEvidencias = (oc) => {
    registrarVisualizacaoCustodia(oc.id, nomeOperador);
    const atualizada = listarOcorrencias().find((o) => o.id === oc.id) || oc;

    setOcorrenciaSelecionada(atualizada);
    setModalEvidenciasAberto(true);
    carregarOcorrencias();
  };

  const handleEditar = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalRegistroAberto(true);
  };

  const handleGerarRelatorio = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalRelatorioAberto(true);
  };

  const handleAbrirEncerrar = (oc) => {
    setOcorrenciaSelecionada(oc);
    setModalEncerrarAberto(true);
  };

  const handleConfirmarEncerramento = async (dadosEncerramento) => {
    try {
      const atualizada = await encerrarOcorrenciaComBoletim(dadosEncerramento);
      if (atualizada) {
        const temBo = Boolean(dadosEncerramento.numeroBoletimCisc?.trim());
        toast.success(`Ocorrência ${atualizada.numero} encerrada com sucesso${temBo ? ` com B.O. CISC!` : '!'}`);
        logEvent({
          type: 'prevencao',
          title: temBo ? 'Ocorrência encerrada com B.O. CISC' : 'Ocorrência encerrada',
          details: { id: atualizada.id, numero: atualizada.numero, bo: dadosEncerramento.numeroBoletimCisc || 'Não informado' },
        });
        setOcorrencias((prev) => prev.map((item) => (String(item.id) === String(atualizada.id) || item.numero === atualizada.id ? atualizada : item)));
      }
      carregarOcorrencias();
      setModalEncerrarAberto(false);
      setOcorrenciaSelecionada(null);
    } catch (e) {
      console.error('Erro ao encerrar ocorrência:', e);
      toast.error('Erro ao encerrar ocorrência.');
    }
  };

  const handleSolicitarExclusao = (oc) => {
    if (!isUserAdmin) {
      toast.error('🔒 Acesso negado: Somente administradores (ADMIN) têm permissão para excluir ocorrências.');
      return;
    }

    setOcorrenciaParaExcluir(oc);
    setModalExcluirAberto(true);
  };

  const handleConfirmarExclusao = async () => {
    if (!ocorrenciaParaExcluir) return;

    try {
      const idParaExcluir = ocorrenciaParaExcluir.id;
      const numeroParaExcluir = ocorrenciaParaExcluir.numero;

      // Remove imediatamente da interface local
      setOcorrencias((prev) => prev.filter((o) => String(o.id) !== String(idParaExcluir) && o.numero !== numeroParaExcluir));

      await excluirOcorrencia(idParaExcluir);
      toast.success(`Ocorrência ${numeroParaExcluir} excluída com sucesso.`);
      logEvent({
        type: 'prevencao',
        title: 'Ocorrência excluída pelo Administrador',
        details: { id: idParaExcluir, numero: numeroParaExcluir, admin: nomeOperador },
      });
      carregarOcorrencias();
      setModalExcluirAberto(false);
      setOcorrenciaParaExcluir(null);
    } catch (e) {
      console.error('Erro ao excluir ocorrência:', e);
      toast.error('Erro ao excluir ocorrência.');
    }
  };

  // Cálculos dos 5 Cards de Estatísticas
  const totalOcorrencias = ocorrencias.length;

  const totalValorRecuperado = ocorrencias.reduce(
    (acc, curr) => acc + (Number(curr.valorTotalEnvolvido) || 0),
    0
  );

  const totalEmAberto = ocorrencias.filter(
    (o) => !o.status || o.status === 'Em Aberto'
  ).length;

  const totalEmAndamento = ocorrencias.filter(
    (o) => o.status === 'Em Andamento'
  ).length;

  const totalFinalizadas = ocorrencias.filter(
    (o) => o.status === 'Finalizada'
  ).length;

  // Lista dinâmica e única de todos os colaboradores associados a ocorrências
  const listaColaboradores = useMemo(() => {
    const setColabs = new Set();
    ocorrencias.forEach((oc) => {
      extrairColaboradoresOcorrencia(oc).forEach((c) => {
        if (c && c.trim().length > 1) {
          setColabs.add(c.trim());
        }
      });
    });
    return Array.from(setColabs).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [ocorrencias]);

  // Lista dinâmica e padronizada de filiais
  const listaFiliais = useMemo(() => {
    const padrao = ['Filial 1', 'Filial 2', 'Filial 3', 'Filial 4', 'Filial 5', 'Filial 6', 'Filial 7', 'Filial Particular'];
    const setFiliais = new Set(padrao);
    ocorrencias.forEach((oc) => {
      if (oc.filial && String(oc.filial).trim()) {
        setFiliais.add(String(oc.filial).trim());
      }
    });
    return Array.from(setFiliais);
  }, [ocorrencias]);

  // Ações de definição rápida de período
  const handleDefinirPeriodo = (tipo) => {
    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const formatYMD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hojeStr = formatYMD(hoje);

    if (tipo === 'hoje') {
      setFiltroDataInicio(hojeStr);
      setFiltroDataFim(hojeStr);
    } else if (tipo === '7dias') {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      setFiltroDataInicio(formatYMD(d7));
      setFiltroDataFim(hojeStr);
    } else if (tipo === '30dias') {
      const d30 = new Date();
      d30.setDate(d30.getDate() - 30);
      setFiltroDataInicio(formatYMD(d30));
      setFiltroDataFim(hojeStr);
    } else if (tipo === 'mes') {
      const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      setFiltroDataInicio(formatYMD(primeiroDiaMes));
      setFiltroDataFim(hojeStr);
    } else if (tipo === 'limpar') {
      setFiltroDataInicio('');
      setFiltroDataFim('');
    }
  };

  const handleLimparTodosFiltros = () => {
    const filialPadrao = isUserAdmin ? '' : filialUsuario;
    setSearchTermInput('');
    setFiltroTipo('');
    setFiltroClassificacao('');
    setFiltroStatus('');
    setFiltroFilial(filialPadrao);
    setFiltroColaborador('');
    setFiltroDataInicio('');
    setFiltroDataFim('');

    setAppliedSearch('');
    setAppliedTipo('');
    setAppliedClassificacao('');
    setAppliedStatus('');
    setAppliedFilial(filialPadrao);
    setAppliedColaborador('');
    setAppliedDataInicio('');
    setAppliedDataFim('');

    dispararAnimacaoAmpulheta();
  };

  const handleSelecionarAbaStatus = (status) => {
    setFiltroStatus(status);
    setAppliedStatus(status);
    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedSearch ||
    appliedTipo ||
    appliedClassificacao ||
    appliedStatus ||
    (isUserAdmin ? Boolean(appliedFilial) : (appliedFilial && !correspondemFiliais(appliedFilial, filialUsuario))) ||
    appliedColaborador ||
    appliedDataInicio ||
    appliedDataFim
  );

  const ocorrenciasFiltradas = useMemo(() => {
    return ocorrencias.filter((oc) => {
      const statusOc = oc.status || 'Em Aberto';

      // 1. Busca Inteligente Específica (nome da ocorrência, suspeito/pessoas, código, etc.)
      const matchFuzzy = correspondeBuscaFuzzy(oc, appliedSearch);

      // 2. Filtro de Tipo
      const matchTipo = !appliedTipo || oc.tipo === appliedTipo;

      // 3. Filtro de Gravidade / Classificação
      const matchClass = !appliedClassificacao || oc.classificacao === appliedClassificacao;

      // 4. Filtro de Status
      const matchStatus = !appliedStatus || statusOc === appliedStatus;

      // 5. Filtro de Filial (Usuário comum: restrito à sua filial; ADMIN: opcional ou todas as filiais)
      const matchFilial = (() => {
        if (!isUserAdmin) {
          return correspondemFiliais(oc.filial, filialUsuario);
        }
        if (!appliedFilial) return true;
        return correspondemFiliais(oc.filial, appliedFilial);
      })();

      // 6. Filtro de Colaborador (individual: verifica qualquer participação na ocorrência)
      const matchColaborador =
        !appliedColaborador ||
        colaboradorTemParticipacaoNaOcorrencia(oc, appliedColaborador);

      // 7. Filtro por Data (Início / Fim / Intervalo)
      const dataIsoOc = extrairDataOcorrenciaISO(oc);
      let matchData = true;
      if (appliedDataInicio) {
        if (!dataIsoOc || dataIsoOc < appliedDataInicio) matchData = false;
      }
      if (appliedDataFim) {
        if (!dataIsoOc || dataIsoOc > appliedDataFim) matchData = false;
      }

      return (
        matchFuzzy &&
        matchTipo &&
        matchClass &&
        matchStatus &&
        matchFilial &&
        matchColaborador &&
        matchData
      );
    });
  }, [
    ocorrencias,
    appliedSearch,
    appliedTipo,
    appliedClassificacao,
    appliedStatus,
    appliedFilial,
    appliedColaborador,
    appliedDataInicio,
    appliedDataFim,
    isUserAdmin,
    filialUsuario,
  ]);

  return (
    <div className={`page-container prevencao-page-container fade-in-page ${visualizacao === 'tabela' ? 'modo-tabela-amplo' : ''}`}>
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header */}
      <div
        className="notas-header-bar"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '15px',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 auto' }}>
          <img
            src={brasaoImg}
            alt="Brasão Big Master"
            style={{ width: '150px', height: '150px', objectFit: 'contain', flexShrink: 0 }}
          />
          <div>
            <h1 className="page-title" style={{ color: '#00d2ff', margin: 0, fontSize: '1.8rem', fontWeight: 800 }}>
              Prevenção de Perdas e Roubos
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
              <p className="page-subtitle" style={{ color: '#8a94a6', fontSize: '0.95rem', margin: 0 }}>
                Registro de ocorrências, matriz de responsabilidades, qualificação, abordagem e custódia.
              </p>
              {isUserAdmin ? (
                <span className="admin-badge-indicator" style={{ fontSize: '0.82rem', padding: '3px 10px' }}>
                  👑 Visão Geral Admin (Todas as Filiais e Ocorrências)
                </span>
              ) : (
                <span className="badge-recente" style={{ fontSize: '0.82rem', padding: '3px 10px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                  🏢 Ocorrências da {usuario?.filial || 'Filial 1'} (Acesso Setorial)
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginLeft: 'auto', flexShrink: 0 }}>
          <button
            type="button"
            className="btn-nova-conta"
            onClick={() => setModalLeitorQRAberto(true)}
            style={{
              whiteSpace: 'nowrap',
              background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
              border: '1px solid #38bdf8',
              color: '#38bdf8',
              boxShadow: '0 2px 10px rgba(56, 189, 248, 0.2)',
            }}
            title="Ler QR Code oficial de relatório de ocorrência ou documento de prevenção"
          >
            📷 Ler QR Code
          </button>

          <button
            className="btn-nova-conta"
            onClick={() => {
              setOcorrenciaSelecionada(null);
              setModalRegistroAberto(true);
            }}
            style={{ whiteSpace: 'nowrap' }}
          >
            ➕ Registrar Ocorrência
          </button>
        </div>
      </div>

      {/* Grid de 5 Métricas Principais */}
      <div className="prevencao-stats-grid">
        {/* Card 1: Total de Ocorrências */}
        <div className="prevencao-stat-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <div className="prevencao-stat-icon" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' }}>
            🛡️
          </div>
          <div className="prevencao-stat-data">
            <span className="prevencao-stat-title">Ocorrências</span>
            <span className="prevencao-stat-value" style={{ color: '#38bdf8' }}>{totalOcorrencias}</span>
          </div>
        </div>

        {/* Card 2: Produtos Recuperados / Valor Total */}
        <div className="prevencao-stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <div className="prevencao-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
            💰
          </div>
          <div className="prevencao-stat-data">
            <span className="prevencao-stat-title">Recuperado</span>
            <span className="prevencao-stat-value" style={{ color: '#4ade80' }}>
              {formatarBRL(totalValorRecuperado)}
            </span>
          </div>
        </div>

        {/* Card 3: Ocorrências Em Aberto */}
        <div className="prevencao-stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <div className="prevencao-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
            ⚠️
          </div>
          <div className="prevencao-stat-data">
            <span className="prevencao-stat-title">Em Aberto</span>
            <span className="prevencao-stat-value" style={{ color: '#fbbf24' }}>
              {totalEmAberto}
            </span>
          </div>
        </div>

        {/* Card 4: Ocorrências Em Andamento */}
        <div className="prevencao-stat-card" style={{ borderLeft: '4px solid #8b5cf6' }}>
          <div className="prevencao-stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#8b5cf6' }}>
            ⏳
          </div>
          <div className="prevencao-stat-data">
            <span className="prevencao-stat-title">Em Andamento</span>
            <span className="prevencao-stat-value" style={{ color: '#c4b5fd' }}>
              {totalEmAndamento}
            </span>
          </div>
        </div>

        {/* Card 5: Ocorrências Finalizadas */}
        <div className="prevencao-stat-card" style={{ borderLeft: '4px solid #059669' }}>
          <div className="prevencao-stat-icon" style={{ background: 'rgba(5, 150, 105, 0.15)', color: '#059669' }}>
            ✅
          </div>
          <div className="prevencao-stat-data">
            <span className="prevencao-stat-title">Finalizadas</span>
            <span className="prevencao-stat-value" style={{ color: '#34d399' }}>
              {totalFinalizadas}
            </span>
          </div>
        </div>
      </div>

      {/* Abas Rápidas de Filtro por Status */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <button
          type="button"
          onClick={() => handleSelecionarAbaStatus('')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            border: !appliedStatus ? '1px solid #38bdf8' : '1px solid #334155',
            background: !appliedStatus ? 'rgba(56, 189, 248, 0.18)' : '#181d24',
            color: !appliedStatus ? '#38bdf8' : '#94a3b8',
            transition: 'all 0.2s',
          }}
        >
          📋 Todas ({totalOcorrencias})
        </button>
        <button
          type="button"
          onClick={() => handleSelecionarAbaStatus('Em Aberto')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            border: appliedStatus === 'Em Aberto' ? '1px solid #fbbf24' : '1px solid #334155',
            background: appliedStatus === 'Em Aberto' ? 'rgba(245, 158, 11, 0.22)' : '#181d24',
            color: appliedStatus === 'Em Aberto' ? '#fbbf24' : '#94a3b8',
            transition: 'all 0.2s',
          }}
        >
          ⚠️ Em Aberto ({totalEmAberto})
        </button>
        <button
          type="button"
          onClick={() => handleSelecionarAbaStatus('Em Andamento')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            border: appliedStatus === 'Em Andamento' ? '1px solid #c4b5fd' : '1px solid #334155',
            background: appliedStatus === 'Em Andamento' ? 'rgba(139, 92, 246, 0.22)' : '#181d24',
            color: appliedStatus === 'Em Andamento' ? '#c4b5fd' : '#94a3b8',
            transition: 'all 0.2s',
          }}
        >
          ⏳ Em Andamento ({totalEmAndamento})
        </button>
        <button
          type="button"
          onClick={() => handleSelecionarAbaStatus('Finalizada')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            border: appliedStatus === 'Finalizada' ? '1px solid #4ade80' : '1px solid #334155',
            background: appliedStatus === 'Finalizada' ? 'rgba(16, 185, 129, 0.22)' : '#181d24',
            color: appliedStatus === 'Finalizada' ? '#4ade80' : '#94a3b8',
            transition: 'all 0.2s',
          }}
        >
          ✅ Finalizadas ({totalFinalizadas})
        </button>
      </div>

      {/* Barra de Ações: Botão Buscar (para abrir container de filtros), Contador e Modo de Visualização */}
      <div className="prevencao-filter-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`prevencao-btn-buscar-toggle ${mostrarFiltros ? 'aberto' : ''} ${temFiltroAtivo ? 'filtro-ativo' : ''}`}
            onClick={() => setMostrarFiltros((prev) => !prev)}
            title="Clique para abrir ou fechar o painel de filtros e pesquisa inteligente"
          >
            <span style={{ fontSize: '15px' }}>🔍</span>
            <span>Buscar</span>
            <span className="prevencao-btn-toggle-arrow">{mostrarFiltros ? '▲' : '▼'}</span>
            {temFiltroAtivo && (
              <span className="prevencao-active-filter-pill" title="Filtros ativos no momento">
                ● Ativo
              </span>
            )}
          </button>

          {temFiltroAtivo && (
            <button
              type="button"
              className="prevencao-filter-clear-btn"
              onClick={handleLimparTodosFiltros}
              title="Limpar todos os filtros aplicados"
            >
              🧹 Limpar Filtros
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="prevencao-filter-badge-info">
            📊 <strong>{ocorrenciasFiltradas.length}</strong> de <strong>{ocorrencias.length}</strong> ocorrências
          </span>

          {/* Alternador de Visualização (Cards vs Tabela) */}
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => setVisualizacao('containers')}
              style={{
                background: visualizacao === 'containers' ? '#3b82f6' : '#242b35',
                color: visualizacao === 'containers' ? '#fff' : '#94a3b8',
                borderColor: visualizacao === 'containers' ? '#3b82f6' : '#334155',
                height: '34px',
                padding: '0 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🗂️ Containers / Cards
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => setVisualizacao('tabela')}
              style={{
                background: visualizacao === 'tabela' ? '#3b82f6' : '#242b35',
                color: visualizacao === 'tabela' ? '#fff' : '#94a3b8',
                borderColor: visualizacao === 'tabela' ? '#3b82f6' : '#334155',
                height: '34px',
                padding: '0 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              📊 Tabela
            </button>
          </div>
        </div>
      </div>

      {/* Painel Expansível de Filtros & Busca Inteligente (Aberto ao Clicar em 'Buscar') */}
      {mostrarFiltros && (
        <div className="prevencao-filter-panel">
          {/* Linha 1: Campo de Busca Inteligente, Botão PESQUISAR & Seletores de Categoria */}
          <div className="prevencao-filter-row-top">
            <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
              <span className="prevencao-search-icon">🔍</span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Busca por nome, suspeito, código, produto..."
                value={searchTermInput}
                onChange={(e) => setSearchTermInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="prevencao-search-input"
                title="Digite o nome do suspeito, código ou palavra-chave e clique em PESQUISAR (ou pressione Enter)"
              />
              {(searchTermInput || appliedSearch) && (
                <button
                  type="button"
                  className="prevencao-search-clear"
                  onClick={handleSearchClear}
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
              onClick={handleExecutarPesquisa}
              title="Pesquisar ocorrência e aplicar os filtros selecionados (ou pressione Enter)"
            >
              <span>🔍</span>
              <span>PESQUISAR</span>
            </button>

            {/* Filtro por Filial (Exclusivo ADMIN para 'Todas as Filiais' e alternância; travado na filial de cadastro para não-admin) */}
            {isUserAdmin ? (
              <select
                value={filtroFilial}
                onChange={(e) => handleAlterarFiltro('filial', e.target.value)}
                className="prevencao-filter-select"
                title="Filtrar por Filial (Privilégio ADMIN: você pode visualizar todas as filiais ou selecionar uma específica)"
              >
                <option value="">🏢 Todas as Filiais</option>
                {listaFiliais.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={filialUsuario}
                disabled
                className="prevencao-filter-select prevencao-select-locked"
                title={`🔒 Filtro fixado na sua filial de cadastro (${filialUsuario}). Somente Administradores (ADMIN) têm privilégio para alternar ou ver todas as filiais.`}
              >
                <option value={filialUsuario}>
                  🔒 {filialUsuario} (Sua Filial)
                </option>
              </select>
            )}

            {/* Filtro por Colaborador */}
            <select
              value={filtroColaborador}
              onChange={(e) => handleAlterarFiltro('colaborador', e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Colaborador / Responsável"
            >
              <option value="">👤 Todos os Colaboradores</option>
              {listaColaboradores.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Filtro por Tipo */}
            <select
              value={filtroTipo}
              onChange={(e) => handleAlterarFiltro('tipo', e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Tipo de Ocorrência"
            >
              <option value="">🏷️ Todos os Tipos</option>
              {TIPOS_OCORRENCIA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Filtro por Gravidade */}
            <select
              value={filtroClassificacao}
              onChange={(e) => handleAlterarFiltro('classificacao', e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Gravidade"
            >
              <option value="">⚠️ Todas as Gravidades</option>
              {CLASSIFICACOES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            {/* Filtro por Status */}
            <select
              value={filtroStatus}
              onChange={(e) => handleAlterarFiltro('status', e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Status"
            >
              <option value="">📋 Todos os Status</option>
              {STATUS_OCORRENCIA.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Linha 2: Filtros por Data / Período, Ações Rápidas & Botão Fechar */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                📅 Período:
              </span>
              <input
                type="date"
                value={filtroDataInicio}
                onChange={(e) => handleAlterarFiltro('dataInicio', e.target.value)}
                className="prevencao-date-input"
                title="Data Início"
              />
              <span style={{ color: '#64748b', fontSize: '12px' }}>até</span>
              <input
                type="date"
                value={filtroDataFim}
                onChange={(e) => handleAlterarFiltro('dataFim', e.target.value)}
                className="prevencao-date-input"
                title="Data Fim"
              />

              <button
                type="button"
                className={`prevencao-quick-date-btn ${filtroDataInicio && filtroDataInicio === filtroDataFim && filtroDataInicio === new Date().toISOString().slice(0, 10)
                  ? 'active'
                  : ''
                  }`}
                onClick={() => handleDefinirPeriodo('hoje')}
                title="Filtrar ocorrências de hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('7dias')}
                title="Últimos 7 dias"
              >
                7 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('30dias')}
                title="Últimos 30 dias"
              >
                30 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo('mes')}
                title="Mês atual"
              >
                Este Mês
              </button>

              {(filtroDataInicio || filtroDataFim) && (
                <button
                  type="button"
                  className="prevencao-quick-date-btn"
                  style={{ color: '#f87171' }}
                  onClick={() => handleDefinirPeriodo('limpar')}
                  title="Limpar datas selecionadas"
                >
                  ✕ Limpar Datas
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="prevencao-btn-pesquisar"
                onClick={handleExecutarPesquisa}
                style={{ height: '34px', fontSize: '12px', padding: '0 14px' }}
                title="Executar pesquisa e aplicar filtros selecionados"
              >
                🔍 PESQUISAR
              </button>

              {temFiltroAtivo && (
                <button
                  type="button"
                  className="prevencao-filter-clear-btn"
                  onClick={handleLimparTodosFiltros}
                  title="Limpar todos os filtros aplicados"
                >
                  🧹 Limpar Filtros
                </button>
              )}

              <button
                type="button"
                className="prevencao-fechar-painel-btn"
                onClick={() => setMostrarFiltros(false)}
                title="Fechar painel de busca"
              >
                ✕ Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exibição em Containers / Cards de Ocorrência ou Tabela (ou Animação da Ampulheta de 3s) */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Ocorrências...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando e correlacionando informações na base de prevenção...
            </p>
            <div className="prevencao-hourglass-progress-track">
              <div
                className="prevencao-hourglass-progress-bar"
                style={{
                  width: `${progressoFiltro}%`,
                  transition: 'width 0.03s linear',
                }}
              />
            </div>
            <span className="prevencao-hourglass-timer">Carregando resultado ({progressoFiltro}%)</span>
          </div>
        </div>
      ) : visualizacao === 'containers' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {ocorrenciasFiltradas.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', background: '#181d24', borderRadius: '10px', border: '1px solid #283340', color: '#64748b' }}>
              Nenhuma ocorrência registrada ou encontrada. Clique em <strong>"➕ Registrar Ocorrência"</strong> para criar o primeiro registro.
            </div>
          ) : (
            ocorrenciasFiltradas.map((oc) => {
              const badge = getClassificacaoBadge(oc.classificacao);
              const statusBadge = getStatusBadge(oc.status);
              const horario = oc.horaTermino ? `${oc.horaInicio} às ${oc.horaTermino}` : oc.horaInicio || '-';
              const nomeOcorrencia = oc.nome || oc.titulo || `Ocorrência de ${oc.tipo}`;
              const temRelato = Boolean(oc.relatoFatos && String(oc.relatoFatos).trim().length > 0);
              const listaPessoas = Array.isArray(oc.pessoasEnvolvidas) && oc.pessoasEnvolvidas.length > 0
                ? oc.pessoasEnvolvidas
                : oc.pessoaEnvolvida
                  ? [oc.pessoaEnvolvida]
                  : [];
              const temPessoa = listaPessoas.length > 0 && listaPessoas.some((p) => p && (p.nome?.trim() || p.cpf?.trim() || p.tipoEnvolvido || p.descricaoFisica?.trim()));
              const listaProdutos = Array.isArray(oc.produtosEnvolvidos) ? oc.produtosEnvolvidos : [];
              const temProdutos = listaProdutos.length > 0 && listaProdutos.some((p) => p && (p.produto?.trim() || p.codigo?.trim() || Number(p.quantidade) > 0));
              const temAbordagem = Boolean(
                oc.abordagem && (
                  (typeof oc.abordagem.houveAbordagem === 'string' && oc.abordagem.houveAbordagem.trim().length > 0) ||
                  (typeof oc.abordagem.relatoAbordagem === 'string' && oc.abordagem.relatoAbordagem.trim().length > 0) ||
                  (typeof oc.abordagem.responsaveis === 'string' && oc.abordagem.responsaveis.trim().length > 0) ||
                  (typeof oc.abordagem.local === 'string' && oc.abordagem.local.trim().length > 0) ||
                  oc.abordagem.registradoEm
                )
              );
              const totalEvidencias = Array.isArray(oc.evidencias) ? oc.evidencias.length : 0;
              const temEvidencias = totalEvidencias > 0;
              const resp = oc.responsaveisRegistro || {};
              const temResponsavelConfigurado = Boolean(
                oc.responsaveisRegistro && (
                  (resp.emitidoPor?.nome && String(resp.emitidoPor.nome).trim().length > 0) ||
                  (resp.presenciou?.nome && String(resp.presenciou.nome).trim().length > 0) ||
                  (resp.atendeu?.nome && String(resp.atendeu.nome).trim().length > 0) ||
                  (resp.recebeu?.nome && String(resp.recebeu.nome).trim().length > 0) ||
                  (resp.analisou?.nome && String(resp.analisou.nome).trim().length > 0) ||
                  (resp.autorizouEncerramento?.nome && String(resp.autorizouEncerramento.nome).trim().length > 0) ||
                  resp.atualizadoEm
                )
              );
              const autorNome = oc.registradoPor || resp.emitidoPor?.nome || 'Operador';

              return (
                <div
                  key={oc.id}
                  className="prevencao-container-card"
                >
                  {/* Topo do Container: ID, Nome, Tipo, Classificação, Status, Data e Hora */}
                  <div className="prevencao-card-header">
                    <div className="prevencao-card-title-group">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#00d2ff', fontFamily: 'monospace', background: 'rgba(0, 210, 255, 0.12)', padding: '3px 8px', borderRadius: '6px', border: '1px solid rgba(0, 210, 255, 0.3)' }}>
                          {oc.numero}
                        </span>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
                          {nomeOcorrencia}
                        </h3>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 700, background: 'rgba(14, 165, 233, 0.15)', border: '1px solid rgba(14, 165, 233, 0.3)', color: '#38bdf8' }}>
                          🏢 {oc.filial || 'Filial 1'}
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, background: '#242b35', border: '1px solid #334155', color: '#f1f5f9' }}>
                          ⚠️ {oc.tipo}
                        </span>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {badge.label}
                        </span>
                        <select
                          value={oc.status || 'Em Aberto'}
                          onChange={(e) => handleMudarStatus(oc.id, e.target.value)}
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: statusBadge.bg,
                            color: statusBadge.color,
                            border: `1px solid ${statusBadge.border}`,
                            outline: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {STATUS_OCORRENCIA.map((s) => (
                            <option key={s} value={s} style={{ background: '#1b1b1d', color: '#fff' }}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="prevencao-card-meta">
                      <span>📅 <strong>{formatarDataBR(oc.data)}</strong> às <strong>{horario}</strong></span>
                      {oc.local && (
                        <span style={{ color: '#64748b', fontSize: '11.5px' }}>
                          📍 {oc.local} {oc.setor ? `(${oc.setor})` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Faixa em Destaque: Quem Registrou & Status Atual */}
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: '1px solid rgba(51, 65, 85, 0.7)',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      marginBottom: '14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', flexWrap: 'wrap' }}>
                      <span style={{ color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span>👤</span> Registrado por: <strong style={{ color: '#fff' }}>{autorNome}</strong>
                      </span>
                      {oc.userLogin && (
                        <span style={{ color: '#94a3b8', fontSize: '11.5px', background: '#1e293b', padding: '1px 6px', borderRadius: '4px' }}>
                          @{oc.userLogin}
                        </span>
                      )}
                      <span style={{ color: '#00d2ff', fontSize: '11.5px', background: 'rgba(0, 210, 255, 0.1)', padding: '1px 8px', borderRadius: '4px', border: '1px solid rgba(0, 210, 255, 0.25)', fontWeight: 600 }}>
                        🏢 {oc.filial || 'Filial 1'}
                      </span>
                      {oc.userEmail && (
                        <span style={{ color: '#64748b', fontSize: '11px' }}>
                          • {oc.userEmail}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 800,
                          padding: '3px 10px',
                          borderRadius: '12px',
                          background: statusBadge.bg,
                          color: statusBadge.color,
                          border: `1px solid ${statusBadge.border}`,
                        }}
                      >
                        {statusBadge.label}
                      </span>
                    </div>
                  </div>

                  {/* Relato Factual dos Fatos (Se preenchido) ou Aviso Pendente */}
                  {temRelato ? (
                    <div
                      style={{
                        background: 'rgba(59, 130, 246, 0.06)',
                        border: '1px solid rgba(59, 130, 246, 0.3)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        marginBottom: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <strong style={{ color: '#60a5fa', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>📋</span> Relato Factual dos Fatos Observados:
                        </strong>
                        <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>
                          ✅ Relato Concluído
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: '13.5px', color: '#f1f5f9', lineHeight: 1.5, fontStyle: 'italic' }}>
                        "{oc.relatoFatos}"
                      </p>
                      {oc.medidasAdotadas && (
                        <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(59, 130, 246, 0.15)', fontSize: '12.5px', color: '#94a3b8' }}>
                          <strong style={{ color: '#cbd5e1' }}>Providências: </strong> {oc.medidasAdotadas}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        background: 'rgba(245, 158, 11, 0.08)',
                        border: '1px dashed rgba(245, 158, 11, 0.35)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        marginBottom: '14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '13px', color: '#fbbf24', fontWeight: 600 }}>
                        ⚠️ Esta ocorrência ainda não possui o relato detalhado e objetivo dos fatos.
                      </span>
                      <button
                        type="button"
                        className="btn-pendente-alerta-amarelo"
                        onClick={() => handleAbrirRelato(oc)}
                        style={{
                          border: 'none',
                          padding: '7px 16px',
                          borderRadius: '6px',
                          fontSize: '12.5px',
                        }}
                      >
                        📝 Relatar Ocorrência
                      </button>
                    </div>
                  )}

                  {/* Bloco de Pessoas Envolvidas (Se cadastradas) */}
                  {temPessoa && (
                    <div
                      style={{
                        background: 'rgba(139, 92, 246, 0.08)',
                        border: '1px solid rgba(139, 92, 246, 0.3)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        marginBottom: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong style={{ color: '#c4b5fd', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>👥</span> Pessoas Envolvidas ({listaPessoas.length}):
                        </strong>
                        <span style={{ fontSize: '11px', color: '#a78bfa' }}>
                          Qualificação registrada
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {listaPessoas.map((p, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: '#1b1626',
                              border: '1px solid rgba(139, 92, 246, 0.3)',
                              padding: '5px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#e2e8f0',
                            }}
                          >
                            <strong style={{ color: '#fff' }}>👤 {p.nome || `Pessoa ${idx + 1}`}</strong>{' '}
                            <span style={{ color: '#94a3b8', fontSize: '11px' }}>
                              ({p.vinculo || p.tipoEnvolvido || (p.clienteIdentificado === 'Sim' ? 'Cliente' : p.funcionario === 'Sim' ? 'Funcionário' : 'Suspeito')})
                            </span>
                            {p.vestimenta && (
                              <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>
                                👕 {p.vestimenta}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bloco de Relação de Produtos Envolvidos (Se cadastrados) */}
                  {temProdutos && (
                    <div
                      style={{
                        background: 'rgba(16, 185, 129, 0.07)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        marginBottom: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong style={{ color: '#6ee7b7', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>📦</span> Produtos Relacionados ({oc.produtosEnvolvidos.length} {oc.produtosEnvolvidos.length === 1 ? 'item' : 'itens'}):
                        </strong>
                        <span style={{ fontSize: '13px', color: '#4ade80', fontWeight: 800 }}>
                          Total: {formatarBRL(oc.valorTotalEnvolvido)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {oc.produtosEnvolvidos.map((p, idx) => (
                          <span
                            key={idx}
                            style={{
                              background: '#151c19',
                              border: '1px solid rgba(16, 185, 129, 0.25)',
                              padding: '3px 10px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#e2e8f0',
                            }}
                          >
                            <strong style={{ color: '#6ee7b7' }}>{p.quantidade}{p.unidadeMedida === 'KG' ? ' KG' : 'x'}</strong> {p.produto}{' '}
                            <span style={{ color: '#94a3b8' }}>({formatarBRL(p.total)})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bloco de Relatório de Abordagem (Se registrado) */}
                  {temAbordagem && (
                    <div
                      style={{
                        background: 'rgba(234, 88, 12, 0.08)',
                        border: '1px solid rgba(234, 88, 12, 0.3)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        marginBottom: '14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <strong style={{ color: '#fb923c', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>🚨</span> Abordagem Realizada: <span style={{ color: '#fff' }}>{oc.abordagem.houveAbordagem}</span>
                        </strong>
                        <span style={{ fontSize: '11px', background: 'rgba(234, 88, 12, 0.2)', color: '#fdba74', padding: '1px 6px', borderRadius: '4px' }}>
                          Recuperação: {oc.abordagem.recuperacaoMercadorias}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#cbd5e1', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>📍 Local: {oc.abordagem.local}</span>
                        <span>👮‍♂️ Agentes: {oc.abordagem.responsaveis || 'Segurança'}</span>
                        {oc.abordagem.numeroBoletim && <span>📑 B.O.: {oc.abordagem.numeroBoletim}</span>}
                      </div>
                      {oc.abordagem.relatoAbordagem && (
                        <p style={{ margin: '6px 0 0 0', fontSize: '12.5px', color: '#f1f5f9', fontStyle: 'italic', lineHeight: 1.4 }}>
                          "{oc.abordagem.relatoAbordagem}"
                        </p>
                      )}
                    </div>
                  )}

                  {/* Bloco de Evidências Anexadas (Se existirem) */}
                  {totalEvidencias > 0 && (
                    <div
                      style={{
                        background: 'rgba(56, 189, 248, 0.06)',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        marginBottom: '14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '15px' }}>📁</span>
                        <span style={{ fontSize: '12.5px', color: '#38bdf8', fontWeight: 600 }}>
                          Acervo Probatório: <strong>{totalEvidencias} {totalEvidencias === 1 ? 'evidência cadastrada' : 'evidências cadastradas'}</strong>
                        </span>
                        <span style={{ fontSize: '11px', background: 'rgba(56, 189, 248, 0.15)', color: '#7dd3fc', padding: '1px 6px', borderRadius: '4px' }}>
                          🛡️ Cadeia de Custódia Ativa
                        </span>
                      </div>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => handleAbrirEvidencias(oc)}
                        style={{ background: '#0284c7', color: '#fff', borderColor: '#0284c7', padding: '3px 10px', fontSize: '11.5px', fontWeight: 700 }}
                      >
                        📂 Abrir Evidências & Custódia
                      </button>
                    </div>
                  )}

                  {/* Bloco de Responsabilidade do Registro */}
                  <div
                    style={{
                      background: '#13171e',
                      border: '1px solid #242e3b',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      marginBottom: '12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      fontSize: '11.5px',
                    }}
                  >
                    <div style={{ color: '#cbd5e1' }}>
                      ✍️ <strong>Emitido por:</strong> <span style={{ color: '#38bdf8', fontWeight: 700 }}>{resp.emitidoPor?.nome || oc.registradoPor || 'Operador'}</span>
                      <span style={{ color: '#94a3b8' }}> ({resp.emitidoPor?.cargo || 'Prevenção de Perdas'})</span>
                      {resp.emitidoPor?.dataHora && <span style={{ color: '#64748b' }}> • {resp.emitidoPor.dataHora}</span>}
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {resp.presenciou?.nome && (
                        <span style={{ background: '#1c2331', border: '1px solid #334155', padding: '1px 6px', borderRadius: '4px', color: '#fbbf24' }}>
                          👁️ Presenciou: {resp.presenciou.nome}
                        </span>
                      )}
                      {resp.atendeu?.nome && (
                        <span style={{ background: '#1c2331', border: '1px solid #334155', padding: '1px 6px', borderRadius: '4px', color: '#fb923c' }}>
                          👮‍♂️ Atendeu: {resp.atendeu.nome}
                        </span>
                      )}
                      {resp.recebeu?.nome && (
                        <span style={{ background: '#1c2331', border: '1px solid #334155', padding: '1px 6px', borderRadius: '4px', color: '#c084fc' }}>
                          📥 Recebeu: {resp.recebeu.nome}
                        </span>
                      )}
                      {resp.analisou?.nome && (
                        <span style={{ background: '#1c2331', border: '1px solid #334155', padding: '1px 6px', borderRadius: '4px', color: '#4ade80' }}>
                          🔍 Analisou: {resp.analisou.nome}
                        </span>
                      )}
                      {resp.autorizouEncerramento?.nome && (
                        <span style={{ background: '#1c2331', border: '1px solid #334155', padding: '1px 6px', borderRadius: '4px', color: '#34d399' }}>
                          ⚖️ Autorizou: {resp.autorizouEncerramento.nome}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rodapé do Container com Ações Touch-Friendly */}
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px', marginTop: '6px' }}>
                    {/* Botão Dinâmico Principal em Destaque */}
                    {!temRelato ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-alerta-amarelo"
                        onClick={() => handleAbrirRelato(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        📝 Preencher Relato Factual Obrigatório
                      </button>
                    ) : !temPessoa ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-pessoa-pulse"
                        onClick={() => handleAbrirPessoa(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        👥 Qualificar Pessoas Envolvidas
                      </button>
                    ) : !temProdutos ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-produtos-pulse"
                        onClick={() => handleAbrirProdutos(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        📦 Registrar Produtos Relacionados
                      </button>
                    ) : !temAbordagem ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-abordagem-pulse"
                        onClick={() => handleAbrirAbordagem(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        🚨 Relatar Abordagem e Segurança
                      </button>
                    ) : !temResponsavelConfigurado ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-responsavel-pulse"
                        onClick={() => handleAbrirResponsaveis(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        👤 Definir Responsáveis pelo Registro
                      </button>
                    ) : !temEvidencias ? (
                      <button
                        type="button"
                        className="quick-action-btn btn-pendente-evidencias-pulse"
                        onClick={() => handleAbrirEvidencias(oc)}
                        style={{ width: '100%', padding: '10px', fontSize: '13px', marginBottom: '8px' }}
                      >
                        📁 Anexar Evidências e Cadeia de Custódia
                      </button>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                        <div
                          style={{
                            background: 'rgba(16, 185, 129, 0.12)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            borderRadius: '8px',
                            padding: '8px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            color: '#34d399',
                            fontSize: '12.5px',
                            fontWeight: 700,
                          }}
                        >
                          <span>✅</span> Registro e Cadeia de Custódia 100% Preenchidos
                        </div>
                        {oc.status !== 'Finalizada' ? (
                          <button
                            type="button"
                            onClick={() => handleAbrirEncerrar(oc)}
                            style={{
                              background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
                              color: '#fff',
                              border: 'none',
                              padding: '8px 12px',
                              borderRadius: '6px',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)',
                            }}
                            title="Encerrar ocorrência formalmente"
                          >
                            🔒 Encerrar Ocorrência
                          </button>
                        ) : (
                          <div
                            style={{
                              background: 'rgba(56, 189, 248, 0.12)',
                              border: '1px solid rgba(56, 189, 248, 0.4)',
                              borderRadius: '6px',
                              padding: '6px 10px',
                              textAlign: 'center',
                              color: '#38bdf8',
                              fontSize: '11.5px',
                              fontWeight: 600,
                            }}
                          >
                            📋 {oc.abordagem?.numeroBoletimCisc || oc.abordagem?.numeroBoletim ? `B.O. CISC: ${oc.abordagem?.numeroBoletimCisc || oc.abordagem?.numeroBoletim}` : 'Ocorrência Finalizada'}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Grade de Atalhos e Edição Rápida */}
                    <div className="prevencao-actions-grid">
                      <button
                        type="button"
                        className={`quick-action-btn ${!temRelato ? 'btn-pendente-alerta-amarelo' : ''}`}
                        onClick={() => handleAbrirRelato(oc)}
                        style={temRelato ? { background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', borderColor: 'rgba(59, 130, 246, 0.4)' } : undefined}
                        title="Relato dos Fatos"
                      >
                        📝 Relato
                      </button>

                      <button
                        type="button"
                        className={`quick-action-btn ${!temPessoa ? 'btn-pendente-pessoa-pulse' : ''}`}
                        onClick={() => handleAbrirPessoa(oc)}
                        style={temPessoa ? { background: 'rgba(139, 92, 246, 0.15)', color: '#c4b5fd', borderColor: 'rgba(139, 92, 246, 0.4)' } : undefined}
                        title="Pessoas Envolvidas"
                      >
                        👥 Pessoas ({listaPessoas.length})
                      </button>

                      <button
                        type="button"
                        className={`quick-action-btn ${!temProdutos ? 'btn-pendente-produtos-pulse' : ''}`}
                        onClick={() => handleAbrirProdutos(oc)}
                        style={temProdutos ? { background: 'rgba(16, 185, 129, 0.15)', color: '#4ade80', borderColor: 'rgba(16, 185, 129, 0.4)' } : undefined}
                        title="Produtos Relacionados"
                      >
                        📦 Itens ({oc.produtosEnvolvidos?.length || 0})
                      </button>

                      <button
                        type="button"
                        className={`quick-action-btn ${!temAbordagem ? 'btn-pendente-abordagem-pulse' : ''}`}
                        onClick={() => handleAbrirAbordagem(oc)}
                        style={temAbordagem ? { background: 'rgba(234, 88, 12, 0.15)', color: '#fb923c', borderColor: 'rgba(234, 88, 12, 0.4)' } : undefined}
                        title="Relatório de Abordagem & B.O."
                      >
                        🚨 Abordagem
                      </button>

                      <button
                        type="button"
                        className={`quick-action-btn ${!temResponsavelConfigurado ? 'btn-pendente-responsavel-pulse' : ''}`}
                        onClick={() => handleAbrirResponsaveis(oc)}
                        style={temResponsavelConfigurado ? { background: 'rgba(99, 102, 241, 0.15)', color: '#a5b4fc', borderColor: 'rgba(99, 102, 241, 0.4)' } : undefined}
                        title="Responsável pelo Registro"
                      >
                        👤 Responsável
                      </button>

                      <button
                        type="button"
                        className={`quick-action-btn ${totalEvidencias === 0 ? 'btn-pendente-evidencias-pulse' : ''}`}
                        onClick={() => handleAbrirEvidencias(oc)}
                        style={totalEvidencias > 0 ? { background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' } : undefined}
                        title="Evidências e Cadeia de Custódia"
                      >
                        📁 Evidências ({totalEvidencias})
                      </button>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => handleAbrirEncerrar(oc)}
                        style={oc.status === 'Finalizada' ? { background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', borderColor: '#10b981' } : { background: 'rgba(234, 88, 12, 0.15)', color: '#fb923c', borderColor: '#ea580c' }}
                        title={oc.status === 'Finalizada' ? "Ocorrência Encerrada" : "Encerrar Ocorrência"}
                      >
                        {oc.status === 'Finalizada' ? '✅ Encerrada' : '🔒 Encerrar'}
                      </button>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => handleEditar(oc)}
                        title="Editar Dados Básicos"
                      >
                        ⚙️ Editar
                      </button>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => handleGerarRelatorio(oc)}
                        style={{
                          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          color: '#ffffff',
                          borderColor: '#38bdf8',
                          fontWeight: 700,
                        }}
                        title="Gerar Relatório Completo PDF"
                      >
                        📄 Relatório
                      </button>

                      {isUserAdmin ? (
                        <button
                          type="button"
                          className="quick-action-btn"
                          onClick={() => handleSolicitarExclusao(oc)}
                          style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                          title="Excluir Ocorrência (ADMIN)"
                        >
                          🗑️ Excluir
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Visualização em Tabela */
        <div className="prevencao-table-responsive">
          <table className="prevencao-tabela-moderna">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>ID</th>
                <th style={{ textAlign: 'left' }}>Nome da Ocorrência</th>
                <th style={{ textAlign: 'left' }}>Filial</th>
                <th style={{ textAlign: 'left' }}>Registrado por</th>
                <th style={{ textAlign: 'left' }}>Do que se trata</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Gravidade</th>
                <th style={{ textAlign: 'right' }}>Valor Envolvido</th>
                <th style={{ textAlign: 'center' }}>Módulos & Provas</th>
                <th style={{ textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {ocorrenciasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="10" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Nenhuma ocorrência encontrada.
                  </td>
                </tr>
              ) : (
                ocorrenciasFiltradas.map((oc) => {
                  const badge = getClassificacaoBadge(oc.classificacao);
                  const statusBadge = getStatusBadge(oc.status);
                  const nomeOcorrencia = oc.nome || oc.titulo || `Ocorrência de ${oc.tipo}`;
                  const temRelato = Boolean(oc.relatoFatos && String(oc.relatoFatos).trim().length > 0);
                  const listaPessoas = Array.isArray(oc.pessoasEnvolvidas) && oc.pessoasEnvolvidas.length > 0
                    ? oc.pessoasEnvolvidas
                    : oc.pessoaEnvolvida
                      ? [oc.pessoaEnvolvida]
                      : [];
                  const temPessoa = listaPessoas.length > 0 && listaPessoas.some((p) => p && (p.nome?.trim() || p.cpf?.trim() || p.tipoEnvolvido || p.descricaoFisica?.trim()));
                  const listaProdutos = Array.isArray(oc.produtosEnvolvidos) ? oc.produtosEnvolvidos : [];
                  const temProdutos = listaProdutos.length > 0 && listaProdutos.some((p) => p && (p.produto?.trim() || p.codigo?.trim() || Number(p.quantidade) > 0));
                  const temAbordagem = Boolean(
                    oc.abordagem && (
                      (typeof oc.abordagem.houveAbordagem === 'string' && oc.abordagem.houveAbordagem.trim().length > 0) ||
                      (typeof oc.abordagem.relatoAbordagem === 'string' && oc.abordagem.relatoAbordagem.trim().length > 0) ||
                      (typeof oc.abordagem.responsaveis === 'string' && oc.abordagem.responsaveis.trim().length > 0) ||
                      (typeof oc.abordagem.local === 'string' && oc.abordagem.local.trim().length > 0) ||
                      oc.abordagem.registradoEm
                    )
                  );
                  const resp = oc.responsaveisRegistro || {};
                  const temResponsavelConfigurado = Boolean(
                    oc.responsaveisRegistro && (
                      (resp.emitidoPor?.nome && String(resp.emitidoPor.nome).trim().length > 0) ||
                      (resp.presenciou?.nome && String(resp.presenciou.nome).trim().length > 0) ||
                      (resp.atendeu?.nome && String(resp.atendeu.nome).trim().length > 0) ||
                      (resp.recebeu?.nome && String(resp.recebeu.nome).trim().length > 0) ||
                      (resp.analisou?.nome && String(resp.analisou.nome).trim().length > 0) ||
                      (resp.autorizouEncerramento?.nome && String(resp.autorizouEncerramento.nome).trim().length > 0) ||
                      resp.atualizadoEm
                    )
                  );
                  const totalEvidencias = Array.isArray(oc.evidencias) ? oc.evidencias.length : 0;
                  const temEvidencias = totalEvidencias > 0;
                  const autorNome = oc.registradoPor || resp.emitidoPor?.nome || 'Operador';

                  return (
                    <tr key={oc.id}>
                      {/* ID */}
                      <td style={{ fontWeight: 800, color: '#00d2ff', fontFamily: 'monospace', fontSize: '14px', whiteSpace: 'nowrap' }}>
                        {oc.numero}
                      </td>

                      {/* Nome da Ocorrência */}
                      <td style={{ fontWeight: 700, color: '#f8fafc', fontSize: '14.5px', whiteSpace: 'nowrap' }}>
                        {nomeOcorrencia}
                      </td>

                      {/* Filial */}
                      <td style={{ color: '#38bdf8', fontSize: '13.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        🏢 {oc.filial || 'Filial 1'}
                      </td>

                      {/* Registrado Por */}
                      <td style={{ color: '#38bdf8', fontSize: '13.5px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        <span>👤 {autorNome}</span>
                        {oc.userLogin && (
                          <span style={{ color: '#94a3b8', fontSize: '11.5px', marginLeft: '6px', fontWeight: 400 }}>
                            (@{oc.userLogin})
                          </span>
                        )}
                      </td>

                      {/* Do que se trata */}
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span style={{ padding: '5px 10px', borderRadius: '6px', fontSize: '12.5px', background: '#242b35', border: '1px solid #334155', color: '#cbd5e1', fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {oc.tipo}
                        </span>
                      </td>

                      {/* Status */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <select
                          value={oc.status || 'Em Aberto'}
                          onChange={(e) => handleMudarStatus(oc.id, e.target.value)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '12px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            background: statusBadge.bg,
                            color: statusBadge.color,
                            border: `1px solid ${statusBadge.border}`,
                            outline: 'none',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {STATUS_OCORRENCIA.map((s) => (
                            <option key={s} value={s} style={{ background: '#1b1b1d', color: '#fff' }}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Gravidade */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            padding: '5px 12px',
                            borderRadius: '12px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {badge.label}
                        </span>
                      </td>

                      {/* Valor Envolvido */}
                      <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '15px', color: oc.valorTotalEnvolvido > 0 ? '#4ade80' : '#64748b', whiteSpace: 'nowrap' }}>
                        {formatarBRL(oc.valorTotalEnvolvido)}
                      </td>

                      {/* Módulos & Provas */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '5px', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temRelato ? 'btn-pendente-alerta-amarelo' : ''}`}
                            onClick={() => handleAbrirRelato(oc)}
                            style={temRelato ? { background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', borderColor: 'rgba(59, 130, 246, 0.4)' } : undefined}
                            title="Relato Factual"
                          >
                            {temRelato ? '📝 Relato' : '+ Relato'}
                          </button>

                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temPessoa ? 'btn-pendente-pessoa-pulse' : ''}`}
                            onClick={() => handleAbrirPessoa(oc)}
                            style={temPessoa ? { background: 'rgba(139, 92, 246, 0.15)', color: '#c4b5fd', borderColor: 'rgba(139, 92, 246, 0.4)' } : undefined}
                            title="Pessoas Envolvidas"
                          >
                            {temPessoa ? `👥 (${listaPessoas.length})` : '+ Pessoa'}
                          </button>

                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temProdutos ? 'btn-pendente-produtos-pulse' : ''}`}
                            onClick={() => handleAbrirProdutos(oc)}
                            style={temProdutos ? { background: 'rgba(16, 185, 129, 0.15)', color: '#4ade80', borderColor: 'rgba(16, 185, 129, 0.4)' } : undefined}
                            title="Produtos Relacionados"
                          >
                            {temProdutos ? `📦 (${oc.produtosEnvolvidos?.length || 0})` : '+ Itens'}
                          </button>

                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temAbordagem ? 'btn-pendente-abordagem-pulse' : ''}`}
                            onClick={() => handleAbrirAbordagem(oc)}
                            style={temAbordagem ? { background: 'rgba(234, 88, 12, 0.15)', color: '#fb923c', borderColor: 'rgba(234, 88, 12, 0.4)' } : undefined}
                            title="Relatório de Abordagem"
                          >
                            {temAbordagem ? '🚨 Abordagem' : '+ Abordagem'}
                          </button>

                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temResponsavelConfigurado ? 'btn-pendente-responsavel-pulse' : ''}`}
                            onClick={() => handleAbrirResponsaveis(oc)}
                            style={temResponsavelConfigurado ? { background: 'rgba(99, 102, 241, 0.15)', color: '#a5b4fc', borderColor: 'rgba(99, 102, 241, 0.4)' } : undefined}
                            title="Responsável pelo Registro"
                          >
                            {temResponsavelConfigurado ? '👤 Resp.' : '+ Resp.'}
                          </button>

                          <button
                            type="button"
                            className={`btn-modulo-tabela quick-action-btn ${!temEvidencias ? 'btn-pendente-evidencias-pulse' : ''}`}
                            onClick={() => handleAbrirEvidencias(oc)}
                            style={temEvidencias ? { background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' } : undefined}
                            title="Evidências e Custódia"
                          >
                            {temEvidencias ? `📁 (${totalEvidencias})` : '+ Mídia'}
                          </button>
                        </div>
                      </td>

                      {/* Ações */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn-acao-tabela quick-action-btn"
                            onClick={() => handleAbrirEncerrar(oc)}
                            style={{
                              background: oc.status === 'Finalizada' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(234, 88, 12, 0.18)',
                              color: oc.status === 'Finalizada' ? '#34d399' : '#fb923c',
                              borderColor: oc.status === 'Finalizada' ? '#10b981' : '#ea580c',
                            }}
                            title={oc.status === 'Finalizada' ? "Ocorrência Encerrada" : "Encerrar Ocorrência"}
                          >
                            {oc.status === 'Finalizada' ? '✅' : '🔒'}
                          </button>

                          <button
                            type="button"
                            className="btn-acao-tabela quick-action-btn"
                            onClick={() => handleEditar(oc)}
                            style={{ background: 'rgba(100, 116, 139, 0.18)', color: '#e2e8f0', borderColor: '#475569' }}
                            title="Editar Ocorrência"
                          >
                            ⚙️
                          </button>

                          <button
                            type="button"
                            className="btn-acao-tabela quick-action-btn"
                            onClick={() => handleGerarRelatorio(oc)}
                            style={{
                              background: '#0284c7',
                              color: '#fff',
                              borderColor: '#38bdf8',
                              fontWeight: 700,
                            }}
                            title="Gerar Relatório Completo PDF"
                          >
                            📄
                          </button>

                          {isUserAdmin ? (
                            <button
                              type="button"
                              className="btn-acao-tabela quick-action-btn"
                              onClick={() => handleSolicitarExclusao(oc)}
                              style={{ background: 'rgba(239, 68, 68, 0.18)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                              title="Excluir Ocorrência (ADMIN)"
                            >
                              🗑️
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-acao-tabela quick-action-btn"
                              onClick={() => toast.warn('🔒 Apenas administradores podem excluir ocorrências.')}
                              style={{
                                background: 'rgba(100, 116, 139, 0.1)',
                                color: '#64748b',
                                borderColor: 'rgba(100, 116, 139, 0.25)',
                                cursor: 'not-allowed',
                                opacity: 0.5,
                              }}
                              title="Exclusão bloqueada: Apenas Administrador"
                            >
                              🔒
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal 1: Registro / Edição da Ocorrência */}
      <ModalOcorrencia
        isOpen={modalRegistroAberto}
        onClose={() => {
          setModalRegistroAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        onSave={handleSalvarOcorrencia}
        ocorrenciaParaEditar={ocorrenciaSelecionada}
      />

      {/* Modal 2: Relato Factual dos Fatos */}
      <ModalRelatoFatos
        isOpen={modalRelatoAberto}
        onClose={() => {
          setModalRelatoAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSave={handleSalvarRelato}
      />

      {/* Modal 3: Pessoas Envolvidas */}
      <ModalPessoaEnvolvida
        isOpen={modalPessoaAberto}
        onClose={() => {
          setModalPessoaAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSave={handleSalvarPessoasEnvolvidas}
      />

      {/* Modal 4: Relação de Produtos Envolvidos */}
      <ModalProdutosEnvolvidos
        isOpen={modalProdutosAberto}
        onClose={() => {
          setModalProdutosAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSave={handleSalvarProdutos}
      />

      {/* Modal 5: Relatório de Abordagem & Intervenção */}
      <ModalAbordagem
        isOpen={modalAbordagemAberto}
        onClose={() => {
          setModalAbordagemAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSave={handleSalvarAbordagem}
      />

      {/* Modal 6: Responsáveis pelo Registro & Papéis */}
      <ModalResponsaveisRegistro
        isOpen={modalResponsaveisAberto}
        onClose={() => {
          setModalResponsaveisAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSave={handleSalvarResponsaveis}
      />

      {/* Modal 7: Visualização e Impressão de Relatório Oficial */}
      <ModalRelatorioPrevencao
        isOpen={modalRelatorioAberto}
        onClose={() => {
          setModalRelatorioAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
      />

      {/* Modal 8: Evidências & Cadeia de Custódia */}
      <ModalEvidencias
        isOpen={modalEvidenciasAberto}
        onClose={() => {
          setModalEvidenciasAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onSaveEvidencias={handleSalvarEvidencias}
        onAddEventoCustodia={handleAddEventoCustodia}
      />

      {/* Modal 9: Confirmação de Exclusão de Ocorrência (Próprio do Sistema) */}
      <ModalExcluirOcorrencia
        isOpen={modalExcluirAberto}
        onClose={() => {
          setModalExcluirAberto(false);
          setOcorrenciaParaExcluir(null);
        }}
        onConfirm={handleConfirmarExclusao}
        ocorrencia={ocorrenciaParaExcluir}
      />

      {/* Modal 10: Encerramento de Ocorrência */}
      <ModalEncerrarOcorrencia
        isOpen={modalEncerrarAberto}
        onClose={() => {
          setModalEncerrarAberto(false);
          setOcorrenciaSelecionada(null);
        }}
        ocorrencia={ocorrenciaSelecionada}
        onConfirmarEncerramento={handleConfirmarEncerramento}
      />

      {/* Modal Leitor & Scanner de QR Code Oficial */}
      <ModalLeitorQRCode
        isOpen={modalLeitorQRAberto}
        onClose={() => setModalLeitorQRAberto(false)}
        filtroModulo="prevencao"
        onDocumentoIdentificado={(doc) => {
          if (doc?.registro) {
            setOcorrenciaSelecionada(doc.registro);
            setModalRelatorioAberto(true);
          }
        }}
      />

      {/* Modal Informativo: Novo Recurso de Download de Vídeo em Formato MP4 para Autoridades (Aparece uma única vez por usuário) */}
      <ModalAvisoDownloadMP4
        isOpen={modalAvisoMP4Aberto}
        onClose={handleFecharAvisoMP4}
      />
    </div>
  );
}
