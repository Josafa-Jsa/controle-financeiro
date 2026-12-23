// src/pages/Uniformes/ControleUniformesPage.jsx
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  listarEstoqueUniformes,
  listarMovimentacoesUniformes,
  cadastrarEntradaUniforme,
  cadastrarSaidaUniforme,
  cadastrarEnvioEmMassaUniforme,
  listarEnviosUniformes,
  listarEnviosPendentes,
  getListaDepartamentos,
  TAMANHOS_PADRAO,
  FABRICANTES_PADRAO,
  getTamanhosPorDepartamento,
  listarTodosRascunhosUniformes,
  excluirRascunhoUniforme,
  sincronizarRascunhosComBanco,
  listarTodosRascunhosGlobalAdmin,
  obterFichasColaboradoresUniformes,
  sincronizarFichasComBanco,
  buscarFichaImpressaPorProtocolo,
  consultarProximoProtocoloUniforme,
} from '../../services/uniformesService';
import ModalEntradaUniforme from './ModalEntradaUniforme';
import ModalDepartamentosUniformes from './ModalDepartamentosUniformes';
import ModalEntregaUniforme from './ModalEntregaUniforme';
import ModalFichasColaboradores from './ModalFichasColaboradores';
import ModalFichaIndividualColaborador from './ModalFichaIndividualColaborador';
import ModalEnvioEmMassa from './ModalEnvioEmMassa';
import ModalReceberEnvioUniforme from './ModalReceberEnvioUniforme';
import ModalSaidaUniformeDescarte from './ModalSaidaUniformeDescarte';
import ModalRelatorioUniformes from './ModalRelatorioUniformes';
import ModalImprimirFichaUniforme from './ModalImprimirFichaUniforme';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import ModalAlertaEstoqueBaixo from './ModalAlertaEstoqueBaixo';
import { verificarEstoqueBaixoUniformes } from '../../services/uniformesAlertaService';
import ModalLeitorQRCode from '../../components/QRCode/ModalLeitorQRCode';
import {
  LISTA_FILIAIS_SISTEMA,
  normalizarNomeFilial,
  ehFilialCompartilhadaUniformes,
  FILIAIS_COMPARTILHADAS_UNIFORMES,
  ROTULO_FILIAIS_COMPARTILHADAS,
} from '../../utils/filialUtils';
import { getUser, isAdmin, getLoginSessionId } from '../../auth/auth';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './uniformes.css';

export default function ControleUniformesPage() {
  const navigate = useNavigate();
  const usuario = getUser();
  const isUserAdmin = isAdmin(usuario);
  const filialUsuario = normalizarNomeFilial(usuario?.filial || 'Filial 1');

  // Salvaguarda: se a página foi aberta com parâmetro de ocorrência na URL, redireciona para Prevenção
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      let hp = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hp = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }
      const doc = (sp.get('consultaDoc') || hp.get('consultaDoc') || sp.get('abrirOc') || hp.get('abrirOc') || '').trim();
      const mod = (sp.get('modulo') || hp.get('modulo') || '').trim().toLowerCase();

      if (mod === 'prevencao' || String(doc || '').toUpperCase().startsWith('OC-') || String(doc || '').toUpperCase().startsWith('OC_')) {
        navigate(`/prevencao${window.location.search || ''}${window.location.hash || ''}`, { replace: true });
      }
    } catch (_) { }
  }, [navigate]);

  const [estoque, setEstoque] = useState([]);
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [rascunhos, setRascunhos] = useState([]);
  const [rascunhosGlobalAdmin, setRascunhosGlobalAdmin] = useState([]);
  const [filtroAdminFilialRascunho, setFiltroAdminFilialRascunho] = useState('');
  const [filtroAdminAutorRascunho, setFiltroAdminAutorRascunho] = useState('');
  const [filtroAdminTipoRascunho, setFiltroAdminTipoRascunho] = useState('TODOS');
  const [buscaAdminRascunho, setBuscaAdminRascunho] = useState('');
  const [atualizandoRascunhosAdmin, setAtualizandoRascunhosAdmin] = useState(false);
  const [painelAdminRascunhosExpandido, setPainelAdminRascunhosExpandido] = useState(true);
  const [rascunhoAtivo, setRascunhoAtivo] = useState(null);
  const [filtroTipoRascunho, setFiltroTipoRascunho] = useState('TODOS');
  const [modalDescarteRascunho, setModalDescarteRascunho] = useState({
    isOpen: false,
    rascunho: null,
  });

  const [modalEntradaAberto, setModalEntradaAberto] = useState(false);
  const [modalEntregaAberto, setModalEntregaAberto] = useState(false);
  const [modalFichasAberto, setModalFichasAberto] = useState(false);
  const [colaboradorSelecionadoFicha, setColaboradorSelecionadoFicha] = useState(null);
  const [modalFichaIndividualAberto, setModalFichaIndividualAberto] = useState(false);
  const [modalSaidaDescarteAberto, setModalSaidaDescarteAberto] = useState(false);
  const [modalEnvioEmMassaAberto, setModalEnvioEmMassaAberto] = useState(false);
  const [modalDepartamentosAberto, setModalDepartamentosAberto] = useState(false);
  const [modalRelatorioUniformesAberto, setModalRelatorioUniformesAberto] = useState(false);
  const [modalImprimirFichaAberto, setModalImprimirFichaAberto] = useState(false);
  const [fichaImpressaAtiva, setFichaImpressaAtiva] = useState(null);
  const [sequenciaProtocoloGlobal, setSequenciaProtocoloGlobal] = useState(null);
  const [departamentoPreSelecionado, setDepartamentoPreSelecionado] = useState('');
  const [modalLeitorQRAberto, setModalLeitorQRAberto] = useState(false);
  const [enviosPendentes, setEnviosPendentes] = useState([]);
  const [envioSelecionadoParaReceber, setEnvioSelecionadoParaReceber] = useState(null);
  const [modalReceberEnvioAberto, setModalReceberEnvioAberto] = useState(false);
  const [modalEstoqueBaixoAberto, setModalEstoqueBaixoAberto] = useState(false);
  const [departamentosCriticosAlerta, setDepartamentosCriticosAlerta] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('consolidado'); // 'consolidado', 'novos', 'usados', 'movimentacoes'
  const [modoVisual, setModoVisual] = useState('dashboard'); // 'dashboard' (grade de containers) ou 'tabela'

  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const searchInputRef = useRef(null);
  const alertouNaAberturaTelaRef = useRef(false);

  // Identifica se o usuário pertence ao cluster com estoque compartilhado de uniformes (Filiais 1, 4 e 6)
  const ehCompartilhadaUsuario = ehFilialCompartilhadaUniformes(filialUsuario);

  // Estados DRAFT (alterados no formulário)
  const [buscaInput, setBuscaInput] = useState('');
  const [filtroFilial, setFiltroFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [filtroDepartamento, setFiltroDepartamento] = useState('');
  const [filtroTamanho, setFiltroTamanho] = useState('');
  const [filtroFabricante, setFiltroFabricante] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Estados APLICADOS (apenas após clicar em PESQUISAR ou pressionar Enter)
  const [appliedBusca, setAppliedBusca] = useState('');
  const [appliedFilial, setAppliedFilial] = useState(isUserAdmin ? '' : filialUsuario);
  const [appliedDepartamento, setAppliedDepartamento] = useState('');
  const [appliedTamanho, setAppliedTamanho] = useState('');
  const [appliedFabricante, setAppliedFabricante] = useState('');
  const [appliedDataInicio, setAppliedDataInicio] = useState('');
  const [appliedDataFim, setAppliedDataFim] = useState('');

  // Filial efetiva para consultas e filtragens
  const filialEfetiva = isUserAdmin ? appliedFilial : filialUsuario;

  // Animação da ampulheta com progresso síncrono de 0% a 100%
  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);
  const timerFiltroRef = useRef(null);
  const intervalFiltroRef = useRef(null);

  const dispararAnimacaoAmpulheta = () => {
    if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
    if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);

    setFiltrando(true);
    setProgressoFiltro(0);

    const duracaoMs = 1500;
    const inicioTs = Date.now();

    intervalFiltroRef.current = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const porcentagem = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(porcentagem);

      if (decorrido >= duracaoMs) {
        clearInterval(intervalFiltroRef.current);
        intervalFiltroRef.current = null;
        setFiltrando(false);
      }
    }, 30);
  };

  useEffect(() => {
    return () => {
      if (timerFiltroRef.current) clearTimeout(timerFiltroRef.current);
      if (intervalFiltroRef.current) clearInterval(intervalFiltroRef.current);
    };
  }, []);

  const handleExecutarPesquisa = () => {
    setAppliedBusca(buscaInput);
    setAppliedFilial(isUserAdmin ? filtroFilial : filialUsuario);
    setAppliedDepartamento(filtroDepartamento);
    setAppliedTamanho(filtroTamanho);
    setAppliedFabricante(filtroFabricante);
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
    setBuscaInput('');
    if (appliedBusca) {
      setAppliedBusca('');
      dispararAnimacaoAmpulheta();
    }
  };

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
    const fPadrao = isUserAdmin ? '' : filialUsuario;
    setBuscaInput('');
    setFiltroFilial(fPadrao);
    setFiltroDepartamento('');
    setFiltroTamanho('');
    setFiltroFabricante('');
    setFiltroDataInicio('');
    setFiltroDataFim('');

    setAppliedBusca('');
    setAppliedFilial(fPadrao);
    setAppliedDepartamento('');
    setAppliedTamanho('');
    setAppliedFabricante('');
    setAppliedDataInicio('');
    setAppliedDataFim('');

    dispararAnimacaoAmpulheta();
  };

  const temFiltroAtivo = Boolean(
    appliedBusca ||
    (isUserAdmin ? Boolean(appliedFilial) : false) ||
    appliedDepartamento ||
    appliedTamanho ||
    appliedFabricante ||
    appliedDataInicio ||
    appliedDataFim
  );

  useEffect(() => {
    if (!isUserAdmin) {
      setFiltroFilial(filialUsuario);
    }
  }, [isUserAdmin, filialUsuario]);

  const carregarRascunhos = async (mostrarLoaderAdmin = false) => {
    if (mostrarLoaderAdmin && isUserAdmin) {
      setAtualizandoRascunhosAdmin(true);
    }
    const filialConsulta = isUserAdmin
      ? (appliedFilial && appliedFilial !== 'Todas' ? appliedFilial : '')
      : filialUsuario;

    let lista = listarTodosRascunhosUniformes();
    try {
      const doBanco = await sincronizarRascunhosComBanco(filialConsulta);
      if (Array.isArray(doBanco)) {
        lista = doBanco;
      }
    } catch (_) {}

    if (isUserAdmin) {
      // Privilégio exclusivo ADMIN: sempre carrega TODOS os rascunhos de TODOS os usuários e filiais
      try {
        const todosGlobais = await listarTodosRascunhosGlobalAdmin();
        if (Array.isArray(todosGlobais)) {
          setRascunhosGlobalAdmin(todosGlobais);
        }
      } catch (_) {}
    }

    if (!isUserAdmin) {
      const daFilial = (lista || []).filter((r) => {
        const rfRaw = r.filial || r.dados?.filialUsuario || r.dados?.filial || '';
        if (!rfRaw || String(rfRaw).toLowerCase().includes('branco')) return false;
        const rf = normalizarNomeFilial(rfRaw);
        if (ehCompartilhadaUsuario) {
          return ehFilialCompartilhadaUniformes(rf);
        }
        return rf === filialUsuario;
      });
      setRascunhos(daFilial);
    } else if (appliedFilial && appliedFilial !== 'Todas') {
      const alvo = normalizarNomeFilial(appliedFilial);
      const filtradosAdmin = (lista || []).filter((r) => {
        const rfRaw = r.filial || r.dados?.filialUsuario || r.dados?.filial || '';
        if (!rfRaw) return false;
        const rf = normalizarNomeFilial(rfRaw);
        if (ehFilialCompartilhadaUniformes(alvo)) {
          return ehFilialCompartilhadaUniformes(rf);
        }
        return rf === alvo;
      });
      setRascunhos(filtradosAdmin);
    } else {
      setRascunhos(lista || []);
    }

    if (mostrarLoaderAdmin && isUserAdmin) {
      setAtualizandoRascunhosAdmin(false);
    }
  };

  // Listas derivadas exclusivas do Container Global de Rascunhos do ADMIN
  const autoresRascunhosAdmin = useMemo(() => {
    if (!isUserAdmin) return [];
    const setAutores = new Set();
    (rascunhosGlobalAdmin || []).forEach((r) => {
      const autor = String(r.criadoPor || r.dados?.criadoPor || 'Operador').trim();
      if (autor) setAutores.add(autor);
    });
    return Array.from(setAutores).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [isUserAdmin, rascunhosGlobalAdmin]);

  const filiaisRascunhosAdmin = useMemo(() => {
    if (!isUserAdmin) return [];
    const setFiliais = new Set();
    (rascunhosGlobalAdmin || []).forEach((r) => {
      const f = String(r.filial || r.dados?.filialUsuario || r.dados?.filial || '').trim();
      if (f) setFiliais.add(f);
    });
    return Array.from(setFiliais).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [isUserAdmin, rascunhosGlobalAdmin]);

  const rascunhosGlobalAdminFiltrados = useMemo(() => {
    if (!isUserAdmin) return [];
    return (rascunhosGlobalAdmin || []).filter((r) => {
      if (filtroAdminTipoRascunho !== 'TODOS' && r.tipo !== filtroAdminTipoRascunho) {
        return false;
      }
      if (filtroAdminFilialRascunho) {
        const rf = normalizarNomeFilial(r.filial || r.dados?.filialUsuario || r.dados?.filial || '');
        const alvo = normalizarNomeFilial(filtroAdminFilialRascunho);
        if (rf !== alvo) return false;
      }
      if (filtroAdminAutorRascunho) {
        const autor = String(r.criadoPor || r.dados?.criadoPor || 'Operador').trim();
        if (autor !== filtroAdminAutorRascunho) return false;
      }
      if (buscaAdminRascunho.trim()) {
        const term = buscaAdminRascunho.toLowerCase().trim();
        const texto = [
          r.identificador,
          r.detalhes,
          r.filial,
          r.criadoPor,
          r.atualizadoPor,
          r.dados?.nome,
          r.dados?.departamento,
          r.dados?.matricula,
          r.dados?.criadoPor,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!texto.includes(term)) return false;
      }
      return true;
    });
  }, [
    isUserAdmin,
    rascunhosGlobalAdmin,
    filtroAdminTipoRascunho,
    filtroAdminFilialRascunho,
    filtroAdminAutorRascunho,
    buscaAdminRascunho,
  ]);

  const rascunhosEntrada = useMemo(() => rascunhos.filter((r) => r.tipo === 'ENTRADA'), [rascunhos]);
  const rascunhosEntrega = useMemo(() => rascunhos.filter((r) => r.tipo === 'ENTREGA'), [rascunhos]);
  const rascunhosBaixa = useMemo(() => rascunhos.filter((r) => r.tipo === 'BAIXA'), [rascunhos]);
  const rascunhosEnvio = useMemo(() => rascunhos.filter((r) => r.tipo === 'ENVIO_MASSA'), [rascunhos]);

  const rascunhosFiltrados = useMemo(() => {
    if (filtroTipoRascunho === 'TODOS') return rascunhos;
    return rascunhos.filter((r) => r.tipo === filtroTipoRascunho);
  }, [rascunhos, filtroTipoRascunho]);

  const carregarEnvios = async () => {
    try {
      const filialParam = isUserAdmin
        ? (filialEfetiva && filialEfetiva !== 'Todas' ? filialEfetiva : '')
        : filialUsuario;
      const lista = await listarEnviosUniformes(filialParam);
      const pendentes = (lista || []).filter((e) => {
        if (e.status !== 'A_CAMINHO') return false;
        if (isUserAdmin && (!filialEfetiva || filialEfetiva === 'Todas')) return true;
        const rawDest = String(e.filialDestino || '').trim();
        if (!rawDest) return false;
        const dest = normalizarNomeFilial(rawDest);
        const alvo = normalizarNomeFilial(filialEfetiva || filialUsuario || '');
        if (ehFilialCompartilhadaUniformes(alvo)) {
          return ehFilialCompartilhadaUniformes(dest);
        }
        return dest === alvo;
      });
      setEnviosPendentes(pendentes);
    } catch (err) {
      console.warn('Erro ao carregar envios pendentes:', err);
    }
  };

  const carregarDados = async () => {
    try {
      // Cluster 1, 4 e 6 compartilha tudo; demais filiais 100% isoladas; somente ADMIN vê tudo
      const filialParam = isUserAdmin
        ? (appliedFilial || undefined)
        : filialUsuario;

      const [dadosEstoque, dadosMovs] = await Promise.all([
        listarEstoqueUniformes(filialParam),
        listarMovimentacoesUniformes(filialParam),
      ]);
      setEstoque(dadosEstoque || []);
      setMovimentacoes(dadosMovs || []);

      // Consulta sequência global APÓS carregar movimentações para garantir piso validado mesmo em fallback offline
      const infoProtocoloGlobal = await consultarProximoProtocoloUniforme().catch(() => null);
      if (infoProtocoloGlobal) {
        setSequenciaProtocoloGlobal(infoProtocoloGlobal);
      }
      carregarRascunhos();
      await carregarEnvios();
    } catch (e) {
      console.error('Erro ao carregar dados de uniformes:', e);
    }
  };

  useEffect(() => {
    carregarDados();
    carregarRascunhos();
    carregarEnvios();
    const interval = setInterval(() => {
      carregarDados();
      carregarRascunhos();
      carregarEnvios();
    }, 10000);

    const handleAtualizacaoEnvios = () => {
      carregarEnvios();
      carregarDados();
    };

    const handleAtualizacaoRascunhos = () => {
      carregarRascunhos();
    };

    let bc = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('jsa_uniformes_channel');
        bc.onmessage = (ev) => {
          if (ev?.data?.tipo === 'RASCUNHO_ATUALIZADO') {
            carregarRascunhos();
          } else {
            carregarEnvios();
            carregarDados();
          }
        };
      }
    } catch (_) {}

    window.addEventListener('novo-envio-uniformes', handleAtualizacaoEnvios);
    window.addEventListener('envio-uniformes-recebido', handleAtualizacaoEnvios);
    window.addEventListener('mudanca-envios-uniformes', handleAtualizacaoEnvios);
    window.addEventListener('mudanca-rascunhos-uniformes', handleAtualizacaoRascunhos);
    window.addEventListener('uniformes_movimentacao_realizada', handleAtualizacaoEnvios);
    window.addEventListener('storage', handleAtualizacaoEnvios);

    return () => {
      clearInterval(interval);
      if (bc) try { bc.close(); } catch (_) {}
      window.removeEventListener('novo-envio-uniformes', handleAtualizacaoEnvios);
      window.removeEventListener('envio-uniformes-recebido', handleAtualizacaoEnvios);
      window.removeEventListener('mudanca-envios-uniformes', handleAtualizacaoEnvios);
      window.removeEventListener('mudanca-rascunhos-uniformes', handleAtualizacaoRascunhos);
      window.removeEventListener('uniformes_movimentacao_realizada', handleAtualizacaoEnvios);
      window.removeEventListener('storage', handleAtualizacaoEnvios);
    };
  }, [isUserAdmin, filialUsuario, filialEfetiva]);

  const handleAbrirEntrada = (departamento = '') => {
    setRascunhoAtivo(null);
    setFichaImpressaAtiva(null);
    setDepartamentoPreSelecionado(typeof departamento === 'string' ? departamento : '');
    setModalEntradaAberto(true);
  };

  const handleAbrirEntrega = (departamento = '') => {
    setRascunhoAtivo(null);
    setFichaImpressaAtiva(null);
    setDepartamentoPreSelecionado(typeof departamento === 'string' ? departamento : '');
    setModalEntregaAberto(true);
  };

  const handleAbrirEnvioEmMassa = () => {
    setRascunhoAtivo(null);
    setFichaImpressaAtiva(null);
    setDepartamentoPreSelecionado('');
    setModalEnvioEmMassaAberto(true);
  };

  const handleAbrirSaidaDescarte = (departamento = '') => {
    setRascunhoAtivo(null);
    setFichaImpressaAtiva(null);
    setDepartamentoPreSelecionado(typeof departamento === 'string' ? departamento : '');
    setModalSaidaDescarteAberto(true);
  };

  // Normaliza o tipo da ficha impressa e abre o modal obrigatório correspondente para lançamento no estoque
  const abrirFichaImpressaParaLancamento = async (entrada) => {
    if (!entrada) return false;
    const isString = typeof entrada === 'string';
    const codigoBusca = isString
      ? entrada.trim()
      : String(
          entrada.protocolo ||
            entrada.codigoRegistro ||
            entrada.id ||
            entrada.numero ||
            entrada.textoOriginal ||
            ''
        ).trim();

    if (!codigoBusca) {
      toast.warn('Informe o número do protocolo ou leia o QR Code da ficha.');
      return false;
    }

    let fichaResolvida = null;

    // 1. Consulta oficial no MySQL + localStorage (verifica inclusive se já foi concluída)
    const busca = await buscarFichaImpressaPorProtocolo(codigoBusca);
    if (busca?.encontrado && busca?.ficha) {
      fichaResolvida = busca.ficha;
    } else if (!isString && entrada.codigoRegistro && entrada.codigoRegistro !== codigoBusca) {
      const buscaAlt = await buscarFichaImpressaPorProtocolo(entrada.codigoRegistro);
      if (buscaAlt?.encontrado && buscaAlt?.ficha) {
        fichaResolvida = buscaAlt.ficha;
      }
    }

    // 2. Fallback direto pelos metadados do QR Code (caso impresso em outro dispositivo offline)
    if (!fichaResolvida && !isString && (entrada.modoEmBranco || entrada.tipo)) {
      const tRaw = String(entrada.tipo || '').toLowerCase();
      const tipoInferido =
        tRaw.includes('entrada') ? 'ENTRADA' :
        tRaw.includes('transf') || tRaw.includes('envio') ? 'ENVIO' :
        tRaw.includes('baixa') || tRaw.includes('descart') ? 'BAIXA' :
        'ENTREGA';
      fichaResolvida = {
        protocolo: entrada.protocolo || codigoBusca,
        codigoRegistro: entrada.numero || entrada.id || codigoBusca,
        tipo: tipoInferido,
        status: 'PENDENTE',
      };
    }

    if (!fichaResolvida) {
      toast.error(`Nenhuma ficha impressa encontrada para o protocolo "${codigoBusca}". Verifique o número ou gere a ficha primeiro.`);
      return false;
    }

    if (String(fichaResolvida.status || '').toUpperCase() === 'CONCLUIDA') {
      toast.warn(
        `⚠️ A ficha ${fichaResolvida.protocolo} já foi lançada e concluída anteriormente${fichaResolvida.concluidoPor ? ` por ${fichaResolvida.concluidoPor}` : ''}.`
      );
      return false;
    }

    const tipoUpper = String(fichaResolvida.tipo || 'ENTREGA').toUpperCase();
    const draftExistente = listarTodosRascunhosUniformes().find(
      (r) =>
        String(r.id || '').toUpperCase() === `DRAFT_FICHA_${String(fichaResolvida.protocolo || '').toUpperCase()}` ||
        String(r.dados?.protocolo || '').toUpperCase() === String(fichaResolvida.protocolo || '').toUpperCase()
    );
    setRascunhoAtivo(draftExistente || null);
    setDepartamentoPreSelecionado('');
    setFichaImpressaAtiva(fichaResolvida);

    if (tipoUpper === 'ENTRADA') {
      setModalEntradaAberto(true);
      toast.info(`📄 Ficha ${fichaResolvida.protocolo} aberta! Preencha os dados da ficha para dar ENTRADA no estoque.`);
    } else if (tipoUpper === 'ENVIO' || tipoUpper === 'ENVIO_MASSA' || tipoUpper === 'TRANSFERENCIA') {
      setModalEnvioEmMassaAberto(true);
      toast.info(`📄 Ficha ${fichaResolvida.protocolo} aberta! Preencha os dados e itens da ficha para registrar o ENVIO.`);
    } else if (tipoUpper === 'BAIXA' || tipoUpper === 'DESCARTE') {
      setModalSaidaDescarteAberto(true);
      toast.info(`📄 Ficha ${fichaResolvida.protocolo} aberta! Preencha os dados da ficha para efetivar o DESCARTE / BAIXA.`);
    } else {
      setModalEntregaAberto(true);
      toast.info(`📄 Ficha ${fichaResolvida.protocolo} aberta! Preencha os dados anotados na ficha para dar BAIXA no estoque.`);
    }
    return true;
  };

  // Detecta leitura direta via URL de QR Code de Ficha Impressa (ex: celular escaneando QR Code da folha impressa)
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      let hp = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hp = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }
      const docParam = (sp.get('consultaDoc') || hp.get('consultaDoc') || '').trim();
      const brancoParam = (sp.get('branco') || hp.get('branco') || '').trim();
      const protoParam = (sp.get('proto') || hp.get('proto') || '').trim();
      const tipoParam = (sp.get('tipo') || hp.get('tipo') || '').trim();

      if (docParam && (brancoParam === '1' || brancoParam === 'true' || docParam.toUpperCase().startsWith('FU-'))) {
        abrirFichaImpressaParaLancamento({
          id: docParam,
          numero: docParam,
          protocolo: protoParam || docParam,
          tipo: tipoParam,
          modoEmBranco: true,
        });
      }
    } catch (_) {}
  }, []);

  const handleRetomarRascunho = (r) => {
    setRascunhoAtivo(r);
    if (r?.dados?.isFichaImpressa || String(r?.id || '').startsWith('draft_ficha_')) {
      const proto = r.dados?.protocolo || String(r.id || '').replace(/^draft_ficha_/i, '');
      const reg = r.dados?.codigoRegistro || proto;
      const tipoFicha =
        r.dados?.tipoFichaImpressa ||
        (r.tipo === 'ENVIO_MASSA' ? 'ENVIO' : r.tipo || 'ENTREGA');
      setFichaImpressaAtiva({
        protocolo: proto,
        codigoRegistro: reg,
        tipo: tipoFicha,
        filial: r.filial || r.dados?.filialUsuario || '',
        status: 'PENDENTE',
      });
    } else {
      setFichaImpressaAtiva(null);
    }

    if (r.tipo === 'ENTREGA') {
      setModalEntregaAberto(true);
    } else if (r.tipo === 'ENTRADA') {
      setModalEntradaAberto(true);
    } else if (r.tipo === 'BAIXA') {
      setModalSaidaDescarteAberto(true);
    } else if (r.tipo === 'ENVIO_MASSA') {
      setModalEnvioEmMassaAberto(true);
    }
  };

  const handleSolicitarDescarteRascunho = (e, r) => {
    e.stopPropagation();
    setModalDescarteRascunho({
      isOpen: true,
      rascunho: r,
    });
  };

  const handleConfirmarDescarteRascunho = () => {
    const idDescartar = modalDescarteRascunho.rascunho?.id;
    if (idDescartar) {
      excluirRascunhoUniforme(idDescartar);
      setRascunhos((prev) => prev.filter((r) => String(r.id) !== String(idDescartar)));
      setRascunhosGlobalAdmin((prev) => prev.filter((r) => String(r.id) !== String(idDescartar)));
      setTimeout(() => carregarRascunhos(), 350);
    }
    setModalDescarteRascunho({ isOpen: false, rascunho: null });
  };

  const handleSalvarEntrada = async (dados) => {
    await cadastrarEntradaUniforme(dados);
    await carregarDados();
  };

  const handleSalvarEntrega = async (dados) => {
    await cadastrarSaidaUniforme(dados);
    await carregarDados();
  };

  const handleSalvarBaixaDescarte = async (dados) => {
    await cadastrarSaidaUniforme(dados);
    await carregarDados();
  };

  const handleSalvarEnvioEmMassa = async (dados) => {
    await cadastrarEnvioEmMassaUniforme(dados);
    await carregarDados();
    await carregarEnvios();
  };

  // Estoque base visível respeitando a filial do usuário (ou filtro do Admin)
  // No cluster compartilhado (Filiais 1, 4 e 6), todos visualizam exatamente o mesmo estoque consolidado
  const estoqueBaseVisivel = useMemo(() => {
    if (!filialEfetiva) return estoque;
    if (ehFilialCompartilhadaUniformes(filialEfetiva)) {
      return estoque.filter((item) =>
        ehFilialCompartilhadaUniformes(item.filial || 'Filial 1')
      );
    }
    return estoque.filter(
      (item) => normalizarNomeFilial(item.filial || 'Filial 1') === filialEfetiva
    );
  }, [estoque, filialEfetiva]);

  // Monitoramento e Alertas de Estoque Baixo (<= 10 unidades) com Disparo para Bot WhatsApp
  useEffect(() => {
    if (!estoqueBaseVisivel || estoqueBaseVisivel.length === 0) return;

    const mapTotalPorDep = {};
    const listaDeps = getListaDepartamentos();
    listaDeps.forEach((dep) => {
      mapTotalPorDep[dep] = { departamento: dep, totalGeral: 0, totalNovos: 0, totalUsados: 0, tamanhos: {} };
    });

    estoqueBaseVisivel.forEach((item) => {
      const dep = item.departamento || 'Outro';
      if (!mapTotalPorDep[dep]) {
        mapTotalPorDep[dep] = { departamento: dep, totalGeral: 0, totalNovos: 0, totalUsados: 0, tamanhos: {} };
      }
      const n = Number(item.estado_novo_qtd) || 0;
      const u = Number(item.estado_usado_qtd) || 0;
      const tot = Number(item.total_qtd) || (n + u);
      mapTotalPorDep[dep].totalNovos += n;
      mapTotalPorDep[dep].totalUsados += u;
      mapTotalPorDep[dep].totalGeral += tot;

      const tam = String(item.tamanho || 'Único').trim();
      if (!mapTotalPorDep[dep].tamanhos[tam]) {
        mapTotalPorDep[dep].tamanhos[tam] = { novos: 0, usados: 0, total: 0 };
      }
      mapTotalPorDep[dep].tamanhos[tam].novos += n;
      mapTotalPorDep[dep].tamanhos[tam].usados += u;
      mapTotalPorDep[dep].tamanhos[tam].total += tot;
    });

    const listaGeralDeps = Object.values(mapTotalPorDep);

    verificarEstoqueBaixoUniformes(listaGeralDeps, filialEfetiva).then((resultado) => {
      if (resultado) {
        const criticos = resultado.departamentosCriticos || [];
        setDepartamentosCriticosAlerta(criticos);

        // Exibe o aviso automático de estoque baixo APENAS UMA VEZ após o login
        // (mesmo ao atualizar a página ou retornar para a tela, não abre automaticamente novamente;
        // o usuário ainda pode consultá-lo quando quiser pelo botão "Estoque Baixo" no cabeçalho)
        if (criticos.length > 0) {
          const chaveAlertaVisto = 'uniformes_alerta_estoque_baixo_visto_sessao';
          const sessaoLoginAtual = getLoginSessionId();
          let jaExibiuNestaSessao = false;
          try {
            jaExibiuNestaSessao = localStorage.getItem(chaveAlertaVisto) === sessaoLoginAtual;
          } catch (_) {}

          if (!jaExibiuNestaSessao && !alertouNaAberturaTelaRef.current) {
            alertouNaAberturaTelaRef.current = true;
            try {
              localStorage.setItem(chaveAlertaVisto, sessaoLoginAtual);
            } catch (_) {}
            setModalEstoqueBaixoAberto(true);
          }
        }
      }
    });
  }, [estoqueBaseVisivel, filialEfetiva]);

  // Cálculos de Métricas
  const totalGeral = useMemo(() => {
    return estoqueBaseVisivel.reduce((acc, item) => acc + (Number(item.total_qtd) || 0), 0);
  }, [estoqueBaseVisivel]);

  const totalNovos = useMemo(() => {
    return estoqueBaseVisivel.reduce((acc, item) => acc + (Number(item.estado_novo_qtd) || 0), 0);
  }, [estoqueBaseVisivel]);

  const totalUsados = useMemo(() => {
    return estoqueBaseVisivel.reduce((acc, item) => acc + (Number(item.estado_usado_qtd) || 0), 0);
  }, [estoqueBaseVisivel]);

  const totalDepartamentos = useMemo(() => {
    const deps = new Set(estoqueBaseVisivel.map((i) => i.departamento).filter(Boolean));
    return deps.size || getListaDepartamentos().length;
  }, [estoqueBaseVisivel]);

  // Ícones e cores para cada setor
  const getIconeDepartamento = (dep) => {
    const d = String(dep || '').toLowerCase();
    if (d.includes('hortifruti')) return { icon: '🥦', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' };
    if (d.includes('caixa')) return { icon: '💳', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' };
    if (d.includes('pacote')) return { icon: '🛍️', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' };
    if (d.includes('padaria')) return { icon: '🍞', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.15)' };
    if (d.includes('lanchonete')) return { icon: '🍔', color: '#f97316', bg: 'rgba(249, 115, 22, 0.15)' };
    if (d.includes('mercearia')) return { icon: '🛒', color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.15)' };
    if (d.includes('frios')) return { icon: '❄️', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' };
    if (d.includes('açougue') || d.includes('acougue')) return { icon: '🥩', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.15)' };
    if (d.includes('cozinha')) return { icon: '🍳', color: '#ec4899', bg: 'rgba(236, 72, 153, 0.15)' };
    if (d.includes('confeitaria')) return { icon: '🎂', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)' };
    if (d.includes('deposito')) return { icon: '📦', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.15)' };
    if (d.includes('recebimento')) return { icon: '🚚', color: '#14b8a6', bg: 'rgba(20, 184, 166, 0.15)' };
    if (d.includes('manutenção') || d.includes('eletrica') || d.includes('manutencao')) return { icon: '🛠️', color: '#eab308', bg: 'rgba(234, 179, 8, 0.15)' };
    if (d.includes('administrativo')) return { icon: '💼', color: '#64748b', bg: 'rgba(100, 116, 139, 0.15)' };
    if (d.includes('ti')) return { icon: '💻', color: '#00d2ff', bg: 'rgba(0, 210, 255, 0.15)' };
    if (d.includes('prevenção') || d.includes('prevencao')) return { icon: '🛡️', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' };
    if (d.includes('limpeza')) return { icon: '🧹', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' };
    return { icon: '👔', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)' };
  };

  // Agrupamento em Tempo Real por Departamentos (Dashboard Containers) filtrado pela Filial
  const resumoPorDepartamento = useMemo(() => {
    const map = {};
    const listaDepsOficiais = getListaDepartamentos();

    // Inicializa todos os departamentos oficiais
    listaDepsOficiais.forEach((dep) => {
      map[dep] = {
        departamento: dep,
        totalNovos: 0,
        totalUsados: 0,
        totalGeral: 0,
        tamanhos: {},
      };
    });

    // Popula com dados reais do estoque visível para a filial (somando corretamente quando ADMIN vê todas)
    estoqueBaseVisivel.forEach((item) => {
      if (appliedTamanho && item.tamanho !== appliedTamanho) return;
      if (appliedFabricante && item.fabricante_principal !== appliedFabricante) return;

      const dep = item.departamento || 'Outro';
      if (!map[dep]) {
        map[dep] = {
          departamento: dep,
          totalNovos: 0,
          totalUsados: 0,
          totalGeral: 0,
          tamanhos: {},
        };
      }

      const novos = Number(item.estado_novo_qtd) || 0;
      const usados = Number(item.estado_usado_qtd) || 0;
      const total = Number(item.total_qtd) || (novos + usados);

      map[dep].totalNovos += novos;
      map[dep].totalUsados += usados;
      map[dep].totalGeral += total;

      if (total > 0 || novos > 0 || usados > 0) {
        const tamKey = String(item.tamanho || 'Único').trim();
        if (!map[dep].tamanhos[tamKey]) {
          map[dep].tamanhos[tamKey] = { novos: 0, usados: 0, total: 0 };
        }
        map[dep].tamanhos[tamKey].novos += novos;
        map[dep].tamanhos[tamKey].usados += usados;
        map[dep].tamanhos[tamKey].total += total;
      }
    });

    let lista = Object.values(map);

    // Filtros
    if (appliedDepartamento) {
      lista = lista.filter((d) => d.departamento === appliedDepartamento);
    }

    if (appliedTamanho || appliedFabricante) {
      lista = lista.filter((d) => d.totalGeral > 0);
    }

    if (appliedBusca.trim()) {
      const term = appliedBusca.toLowerCase();
      lista = lista.filter((d) =>
        d.departamento.toLowerCase().includes(term) ||
        Object.keys(d.tamanhos).some((t) => t.toLowerCase().includes(term))
      );
    }

    if (abaAtiva === 'novos') {
      lista = lista.filter((d) => d.totalNovos > 0);
    } else if (abaAtiva === 'usados') {
      lista = lista.filter((d) => d.totalUsados > 0);
    }

    // Ordenação alfabética dos containers
    lista.sort((a, b) => a.departamento.localeCompare(b.departamento, 'pt-BR', { sensitivity: 'base' }));

    return lista;
  }, [estoqueBaseVisivel, appliedDepartamento, appliedTamanho, appliedFabricante, appliedBusca, abaAtiva]);

  // Filtros aplicados no Estoque
  const estoqueFiltrado = useMemo(() => {
    return estoque.filter((item) => {
      const term = appliedBusca.toLowerCase();
      const matchBusca =
        !term ||
        item.departamento?.toLowerCase().includes(term) ||
        item.tamanho?.toLowerCase().includes(term) ||
        item.fabricante_principal?.toLowerCase().includes(term);

      const itemFilial = normalizarNomeFilial(item.filial || 'Filial 1');
      const matchFilial =
        !filialEfetiva ||
        (ehFilialCompartilhadaUniformes(filialEfetiva)
          ? ehFilialCompartilhadaUniformes(itemFilial)
          : itemFilial === filialEfetiva);
      const matchDep = !appliedDepartamento || item.departamento === appliedDepartamento;
      const matchTam = !appliedTamanho || item.tamanho === appliedTamanho;
      const matchFab = !appliedFabricante || item.fabricante_principal === appliedFabricante;

      if (abaAtiva === 'novos' && (!item.estado_novo_qtd || item.estado_novo_qtd <= 0)) {
        return false;
      }
      if (abaAtiva === 'usados' && (!item.estado_usado_qtd || item.estado_usado_qtd <= 0)) {
        return false;
      }

      return matchBusca && matchFilial && matchDep && matchTam && matchFab;
    });
  }, [estoque, appliedBusca, filialEfetiva, appliedDepartamento, appliedTamanho, appliedFabricante, abaAtiva]);

  // Filtros aplicados no Histórico de Movimentações
  const movimentacoesFiltradas = useMemo(() => {
    return movimentacoes.filter((mov) => {
      const term = appliedBusca.toLowerCase();
      const matchBusca =
        !term ||
        mov.departamento?.toLowerCase().includes(term) ||
        mov.tamanho?.toLowerCase().includes(term) ||
        mov.colaborador?.toLowerCase().includes(term) ||
        mov.funcao?.toLowerCase().includes(term) ||
        mov.fabricante?.toLowerCase().includes(term) ||
        mov.responsavel?.toLowerCase().includes(term) ||
        mov.protocolo?.toLowerCase().includes(term) ||
        mov.motivo?.toLowerCase().includes(term) ||
        mov.observacoes?.toLowerCase().includes(term);

      const movFilial = normalizarNomeFilial(mov.filial || 'Filial 1');
      const matchFilial =
        !filialEfetiva ||
        (ehFilialCompartilhadaUniformes(filialEfetiva)
          ? ehFilialCompartilhadaUniformes(movFilial)
          : movFilial === filialEfetiva);
      const matchDep = !appliedDepartamento || mov.departamento === appliedDepartamento;
      const matchTam = !appliedTamanho || mov.tamanho === appliedTamanho;
      const matchFab = !appliedFabricante || mov.fabricante === appliedFabricante;

      let matchData = true;
      if (appliedDataInicio || appliedDataFim) {
        const rawData = mov.data || mov.created_at;
        const dIso = rawData ? String(rawData).slice(0, 10) : '';
        if (appliedDataInicio && (!dIso || dIso < appliedDataInicio)) matchData = false;
        if (appliedDataFim && (!dIso || dIso > appliedDataFim)) matchData = false;
      }

      return matchBusca && matchFilial && matchDep && matchTam && matchFab && matchData;
    });
  }, [movimentacoes, appliedBusca, filialEfetiva, appliedDepartamento, appliedTamanho, appliedFabricante, appliedDataInicio, appliedDataFim]);

  // Fichas dos Colaboradores filtradas rigorosamente pelo escopo da filial (1/4/6 compartilhado, demais isoladas, ADMIN vê tudo)
  const fichasColaboradores = useMemo(() => {
    return obterFichasColaboradoresUniformes(filialEfetiva, movimentacoes);
  }, [movimentacoes, filialEfetiva]);

  // Sincroniza em background as fichas de uniformes diretamente no banco de dados MySQL
  useEffect(() => {
    if (fichasColaboradores && fichasColaboradores.length > 0) {
      sincronizarFichasComBanco(fichasColaboradores).catch(() => {});
    }
  }, [fichasColaboradores]);

  return (
    <div className="uniformes-container">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Cabeçalho */}
      <div className="uniformes-header">
        <div className="uniformes-header-top">
          <div className="uniformes-header-title">
            <span style={{ fontSize: '34px', flexShrink: 0 }}>👔</span>
            <div>
              <h1 style={{ margin: 0 }}>Controle de Uniformes • Big Master</h1>
              <p>Gerenciamento de estoque de uniformes novos e usados por departamento, entradas, entregas e transferências.</p>
            </div>
          </div>

          {sequenciaProtocoloGlobal && (
            <div
              className="uniformes-protocolo-pill"
              title={`Sequência global validada para todas as filiais (${sequenciaProtocoloGlobal.atualFu || 0} movimentações/registros anteriores em ${sequenciaProtocoloGlobal.ano || new Date().getFullYear()})`}
            >
              <span>🔢</span>
              <span>
                Próximo Protocolo: {sequenciaProtocoloGlobal.proximoProtocoloFicha} • {sequenciaProtocoloGlobal.proximoCodigoRegistro}
              </span>
            </div>
          )}
        </div>

        {/* Grade padronizada e responsiva de ações (2 linhas x 5 colunas no desktop, adaptável a qualquer tela) */}
        <div className="uniformes-actions-grid">
          {/* 1. Cadastrar Entrada de Uniforme */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--entrada"
            onClick={handleAbrirEntrada}
            title="Cadastrar entrada de novos ou usados no estoque de uniformes"
          >
            <span className="btn-ico">➕</span>
            <span className="btn-label">Cadastrar Entrada</span>
            {rascunhosEntrada.length > 0 && (
              <span
                className="badge-rascunhos-btn entrada"
                title={`${rascunhosEntrada.length} rascunho(s) de entrada pendente(s)`}
              >
                {rascunhosEntrada.length}
              </span>
            )}
          </button>

          {/* 2. Entrega de Uniforme */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--entrega"
            onClick={handleAbrirEntrega}
            title="Registrar entrega ou troca de uniforme para colaborador"
          >
            <span className="btn-ico">📦</span>
            <span className="btn-label">Entrega de Uniforme</span>
            {rascunhosEntrega.length > 0 && (
              <span
                className="badge-rascunhos-btn entrega"
                title={`${rascunhosEntrega.length} rascunho(s) de entrega pendente(s)`}
              >
                {rascunhosEntrega.length}
              </span>
            )}
          </button>

          {/* 3. Saída / Descarte de Uniforme */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--saida"
            onClick={handleAbrirSaidaDescarte}
            title="Registrar saída, baixa por avaria ou descarte de uniformes"
          >
            <span className="btn-ico">🗑️</span>
            <span className="btn-label">Saída de Uniforme</span>
            {rascunhosBaixa.length > 0 && (
              <span
                className="badge-rascunhos-btn baixa"
                title={`${rascunhosBaixa.length} rascunho(s) de baixa/descarte pendente(s)`}
              >
                {rascunhosBaixa.length}
              </span>
            )}
          </button>

          {/* 4. Envio em Massa */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--envio"
            onClick={handleAbrirEnvioEmMassa}
            title="Realizar transferência / envio de uniformes em massa entre filiais"
          >
            <span className="btn-ico">🚚</span>
            <span className="btn-label">Envio em Massa</span>
            {rascunhosEnvio.length > 0 && (
              <span
                className="badge-rascunhos-btn envio"
                title={`${rascunhosEnvio.length} rascunho(s) de envio em massa pendente(s)`}
              >
                {rascunhosEnvio.length}
              </span>
            )}
          </button>

          {/* 5. Imprimir Ficha em Branco */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--imprimir"
            onClick={() => setModalImprimirFichaAberto(true)}
            title="Imprimir fichas em branco (Cadastrar Uniforme, Entrega, Envio ou Saída/Descarte) com protocolo sequencial para preencher à caneta"
          >
            <span className="btn-ico">🖨️</span>
            <span className="btn-label">Imprimir Ficha</span>
          </button>

          {/* 6. Ler QR Code */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--qrcode"
            onClick={() => setModalLeitorQRAberto(true)}
            title="Abrir Leitor de QR Code para ler fichas impressas, termos de entrega, transferências ou laudos"
          >
            <span className="btn-ico">📷</span>
            <span className="btn-label">Ler QR Code</span>
          </button>

          {/* 7. Ficha de Uniformes */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--fichas"
            onClick={() => setModalFichasAberto(true)}
            title="Abrir a Ficha de Uniformes dos Colaboradores, registrar entregas adicionais, trocas de peças e termos de responsabilidade"
          >
            <span className="btn-ico">📋</span>
            <span className="btn-label">Ficha de Uniformes</span>
            {fichasColaboradores.length > 0 && (
              <span
                className="uniformes-btn-count-pill"
                title={`${fichasColaboradores.length} colaborador(es) com uniforme registrado`}
              >
                {fichasColaboradores.length}
              </span>
            )}
          </button>

          {/* 8. Departamentos */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--departamentos"
            onClick={() => setModalDepartamentosAberto(true)}
            title="Visualizar e gerenciar departamentos de uniformes"
          >
            <span className="btn-ico">🏢</span>
            <span className="btn-label">Departamentos</span>
          </button>

          {/* 9. Relatório de Uniformes */}
          <button
            type="button"
            className="uniformes-action-btn uniformes-action-btn--relatorio"
            onClick={() => setModalRelatorioUniformesAberto(true)}
            title="Gerar relatórios completos de estoque e movimentações de uniformes"
          >
            <span className="btn-ico">📊</span>
            <span className="btn-label">Relatório de Uniformes</span>
          </button>

          {/* 10. Alerta de Estoque Baixo (quando houver departamentos <= 10 un) */}
          {departamentosCriticosAlerta.length > 0 && (
            <button
              type="button"
              className="uniformes-action-btn uniformes-action-btn--alerta"
              onClick={() => setModalEstoqueBaixoAberto(true)}
              title="Clique para ver os departamentos com estoque baixo"
            >
              <span className="btn-ico">⚠️</span>
              <span className="btn-label">Estoque Baixo</span>
              <span className="uniformes-btn-count-pill">{departamentosCriticosAlerta.length}</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerta de Cargas / Envios de Uniformes a Caminho */}
      {enviosPendentes.length > 0 && (
        <div className="alerta-envios-a-caminho-container">
          {enviosPendentes.map((env) => (
            <div key={env.id || env.numeroEnvio} className="alerta-envio-card">
              <div className="alerta-envio-info">
                <span className="alerta-envio-icone">🚚</span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                    <span className="alerta-envio-badge">🚨 Carga a Caminho</span>
                    <span className="alerta-envio-origem">
                      Remessa de {env.filialOrigem} ➔ {env.filialDestino}
                    </span>
                    <span className="alerta-envio-data">
                      {env.dataEnvio ? new Date(env.dataEnvio).toLocaleString('pt-BR') : ''}
                    </span>
                  </div>
                  <p className="alerta-envio-resumo">
                    <strong>{env.totalPecas || (env.itens || []).reduce((a, b) => a + Number(b.quantidade || 0), 0)} peças</strong> enviadas por {env.enviadoPor || 'Matriz'}.
                    {env.motorista && <span> | Motorista / Portador: <strong>{env.motorista}</strong></span>}
                    {env.quemIraReceber && <span> | Destinado a: <strong>{env.quemIraReceber}</strong></span>}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="btn-confirmar-recebimento-envio"
                onClick={() => {
                  setEnvioSelecionadoParaReceber(env);
                  setModalReceberEnvioAberto(true);
                }}
              >
                <span>📦</span> Receber e Integrar ao Estoque
              </button>
            </div>
          ))}
        </div>
      )}

      {/* CONTAINER EXCLUSIVO ADMIN: Monitor Global de Todos os Rascunhos em Espera de Todos os Usuários */}
      {isUserAdmin && (
        <div
          className="uniformes-rascunhos-container"
          style={{
            background: 'linear-gradient(155deg, rgba(15, 23, 42, 0.96) 0%, rgba(17, 24, 39, 0.98) 100%)',
            border: '1.5px solid rgba(245, 158, 11, 0.45)',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.45), 0 0 22px rgba(245, 158, 11, 0.08)',
          }}
        >
          <div className="uniformes-rascunhos-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                className="uniformes-rascunhos-icon-wrapper"
                style={{
                  background: 'rgba(245, 158, 11, 0.16)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                }}
              >
                <span style={{ fontSize: '20px' }}>👑</span>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '15.5px', color: '#f8fafc', fontWeight: 800 }}>
                    Central de Rascunhos em Espera • Todos os Usuários
                  </h3>
                  <span
                    style={{
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(217, 119, 6, 0.28) 100%)',
                      color: '#fbbf24',
                      border: '1px solid rgba(245, 158, 11, 0.55)',
                      fontSize: '10.5px',
                      fontWeight: 800,
                      padding: '2px 9px',
                      borderRadius: '999px',
                      letterSpacing: '0.4px',
                      textTransform: 'uppercase',
                    }}
                  >
                    🔒 Privilégio ADMIN
                  </span>
                  <span className="uniformes-rascunho-badge-count">
                    {rascunhosGlobalAdmin.length}{' '}
                    {rascunhosGlobalAdmin.length === 1 ? 'rascunho em espera' : 'rascunhos em espera'}
                  </span>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Visão global exclusiva do Administrador: acompanhe, retome ou descarte todos os rascunhos gerados por qualquer usuário em todas as filiais.
                </p>
              </div>
            </div>

            {/* Ações rápidas do Header ADMIN */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => carregarRascunhos(true)}
                disabled={atualizandoRascunhosAdmin}
                style={{
                  background: '#1e293b',
                  border: '1px solid #38bdf8',
                  color: '#38bdf8',
                  padding: '6px 12px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                title="Sincronizar agora todos os rascunhos pendentes do banco de dados"
              >
                <span>🔄</span> {atualizandoRascunhosAdmin ? 'Atualizando...' : 'Atualizar'}
              </button>

              <button
                type="button"
                onClick={() => setPainelAdminRascunhosExpandido((prev) => !prev)}
                style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  color: '#cbd5e1',
                  padding: '6px 12px',
                  borderRadius: '7px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {painelAdminRascunhosExpandido ? '▲ Recolher' : '▼ Expandir'}
              </button>
            </div>
          </div>

          {painelAdminRascunhosExpandido && (
            <>
              {/* Barra de Filtros Global do ADMIN (Tipo, Filial, Usuário e Busca) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginTop: '12px',
                  padding: '10px 12px',
                  background: 'rgba(11, 15, 25, 0.72)',
                  border: '1px solid #1e293b',
                  borderRadius: '8px',
                }}
              >
                <div className="uniformes-rascunhos-filtros">
                  <button
                    type="button"
                    className={`rascunho-filtro-btn ${filtroAdminTipoRascunho === 'TODOS' ? 'active' : ''}`}
                    onClick={() => setFiltroAdminTipoRascunho('TODOS')}
                  >
                    Todos ({rascunhosGlobalAdmin.length})
                  </button>
                  <button
                    type="button"
                    className={`rascunho-filtro-btn ${filtroAdminTipoRascunho === 'ENTREGA' ? 'active' : ''}`}
                    onClick={() => setFiltroAdminTipoRascunho('ENTREGA')}
                  >
                    📦 Entregas ({rascunhosGlobalAdmin.filter((r) => r.tipo === 'ENTREGA').length})
                  </button>
                  <button
                    type="button"
                    className={`rascunho-filtro-btn ${filtroAdminTipoRascunho === 'ENTRADA' ? 'active' : ''}`}
                    onClick={() => setFiltroAdminTipoRascunho('ENTRADA')}
                  >
                    ➕ Entradas ({rascunhosGlobalAdmin.filter((r) => r.tipo === 'ENTRADA').length})
                  </button>
                  <button
                    type="button"
                    className={`rascunho-filtro-btn ${filtroAdminTipoRascunho === 'BAIXA' ? 'active' : ''}`}
                    onClick={() => setFiltroAdminTipoRascunho('BAIXA')}
                  >
                    🗑️ Baixas ({rascunhosGlobalAdmin.filter((r) => r.tipo === 'BAIXA').length})
                  </button>
                  <button
                    type="button"
                    className={`rascunho-filtro-btn ${filtroAdminTipoRascunho === 'ENVIO_MASSA' ? 'active' : ''}`}
                    onClick={() => setFiltroAdminTipoRascunho('ENVIO_MASSA')}
                  >
                    🚚 Envios ({rascunhosGlobalAdmin.filter((r) => r.tipo === 'ENVIO_MASSA').length})
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={buscaAdminRascunho}
                    onChange={(e) => setBuscaAdminRascunho(e.target.value)}
                    placeholder="🔍 Buscar colaborador, usuário ou setor..."
                    style={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '12px',
                      minWidth: '210px',
                    }}
                  />

                  <select
                    value={filtroAdminFilialRascunho}
                    onChange={(e) => setFiltroAdminFilialRascunho(e.target.value)}
                    style={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '12px',
                    }}
                    title="Filtrar rascunhos por filial"
                  >
                    <option value="">🏢 Todas as Filiais</option>
                    {Array.from(new Set([...filiaisRascunhosAdmin, ...LISTA_FILIAIS_SISTEMA])).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filtroAdminAutorRascunho}
                    onChange={(e) => setFiltroAdminAutorRascunho(e.target.value)}
                    style={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '12px',
                    }}
                    title="Filtrar rascunhos por usuário criador"
                  >
                    <option value="">👤 Todos os Usuários</option>
                    {autoresRascunhosAdmin.map((autor) => (
                      <option key={autor} value={autor}>
                        ✍️ {autor}
                      </option>
                    ))}
                  </select>

                  {(filtroAdminFilialRascunho || filtroAdminAutorRascunho || filtroAdminTipoRascunho !== 'TODOS' || buscaAdminRascunho) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroAdminFilialRascunho('');
                        setFiltroAdminAutorRascunho('');
                        setFiltroAdminTipoRascunho('TODOS');
                        setBuscaAdminRascunho('');
                      }}
                      style={{
                        background: 'rgba(239, 68, 68, 0.14)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        color: '#f87171',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>

              {/* Grade de Rascunhos ou Estado Vazio */}
              {rascunhosGlobalAdminFiltrados.length === 0 ? (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '18px 16px',
                    borderRadius: '8px',
                    background: 'rgba(11, 15, 25, 0.55)',
                    border: '1px dashed #334155',
                    textAlign: 'center',
                    color: '#94a3b8',
                    fontSize: '13px',
                  }}
                >
                  {rascunhosGlobalAdmin.length === 0
                    ? '✅ Nenhum rascunho em espera no momento. Todos os rascunhos iniciados por qualquer usuário em qualquer filial aparecerão automaticamente aqui.'
                    : '🔍 Nenhum rascunho corresponde aos filtros selecionados.'}
                </div>
              ) : (
                <div className="uniformes-rascunhos-grid" style={{ marginTop: '12px' }}>
                  {rascunhosGlobalAdminFiltrados.map((r) => {
                    const isEntrega = r.tipo === 'ENTREGA';
                    const isEntrada = r.tipo === 'ENTRADA';
                    const isBaixa = r.tipo === 'BAIXA';
                    const isEnvio = r.tipo === 'ENVIO_MASSA';

                    const tipoLabel = isEntrega
                      ? '📦 Entrega em Espera'
                      : isEntrada
                        ? '➕ Entrada em Espera'
                        : isBaixa
                          ? '🗑️ Baixa em Espera'
                          : '🚚 Envio em Espera';

                    const tipoBadgeClass = isEntrega
                      ? 'entrega'
                      : isEntrada
                        ? 'entrada'
                        : isBaixa
                          ? 'baixa'
                          : 'envio';

                    const btnRetomarClass = isEntrega
                      ? ''
                      : isEntrada
                        ? 'entrada'
                        : isBaixa
                          ? 'baixa'
                          : 'envio';

                    const btnRetomarTexto = isEntrega
                      ? '⚡ Retomar & Finalizar'
                      : isEntrada
                        ? '✏️ Retomar Entrada'
                        : isBaixa
                          ? '✏️ Retomar Baixa'
                          : '✏️ Retomar Envio';

                    const autorCriador = r.criadoPor || r.dados?.criadoPor || 'Operador';
                    const autorUltimo = r.atualizadoPor || r.dados?.atualizadoPor || autorCriador;
                    const filialOrigem = r.filial || r.dados?.filialUsuario || r.dados?.filial || 'Não informada';

                    return (
                      <div
                        key={r.id}
                        className={`uniformes-rascunho-card ${tipoBadgeClass}`}
                        onClick={() => handleRetomarRascunho(r)}
                        title="Clique para abrir e finalizar este rascunho"
                      >
                        <div className="uniformes-rascunho-card-header">
                          <span className={`rascunho-tipo-badge ${tipoBadgeClass}`}>
                            {tipoLabel}
                          </span>

                          <button
                            type="button"
                            className="btn-descartar-rascunho-card"
                            onClick={(e) => handleSolicitarDescarteRascunho(e, r)}
                            title="Descartar este rascunho definitivamente"
                          >
                            ✕
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <div className="uniformes-rascunho-avatar">
                            {isEntrega ? '👤' : isEntrada ? '📥' : isBaixa ? '⚠️' : '🏢'}
                          </div>
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <span className="uniformes-rascunho-nome">
                              {r.identificador || r.dados?.nome || 'Colaborador não informado'}
                            </span>
                            <div className="uniformes-rascunho-sub">
                              {r.detalhes || `${r.dados?.departamento || 'Setor'} • Tam: ${r.dados?.tamanho || 'M'} • ${r.dados?.quantidade || 1} un`}
                            </div>
                          </div>
                        </div>

                        {/* Destaque de Usuário & Filial (exclusivo painel ADMIN) */}
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '6px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            background: 'rgba(15, 23, 42, 0.75)',
                            border: '1px solid rgba(56, 189, 248, 0.22)',
                            fontSize: '11.5px',
                          }}
                        >
                          <span style={{ color: '#38bdf8', fontWeight: 700 }}>
                            ✍️ Usuário: {autorCriador}
                          </span>
                          {autorUltimo && autorUltimo !== autorCriador && (
                            <span style={{ color: '#a78bfa', fontWeight: 600 }}>
                              • Editado por: {autorUltimo}
                            </span>
                          )}
                          <span style={{ color: '#fbbf24', fontWeight: 700, marginLeft: 'auto' }}>
                            {filialOrigem.includes('Fazenda') ? '🌾' : '🏢'} {filialOrigem}
                          </span>
                        </div>

                        <div className="uniformes-rascunho-tags">
                          {r.dados?.isFichaImpressa && r.dados?.protocolo && (
                            <span className="rascunho-tag tag-dep" style={{ color: '#2dd4bf', borderColor: '#0d9488', background: 'rgba(13, 148, 136, 0.16)' }}>
                              🖨️ Ficha Impressa • {r.dados.protocolo}
                            </span>
                          )}
                          {r.dados?.departamento && (
                            <span className="rascunho-tag tag-dep">
                              🏢 {r.dados.departamento}
                            </span>
                          )}
                          {r.dados?.tamanho && (
                            <span className="rascunho-tag tag-tam">
                              📏 {r.dados.tamanho}
                            </span>
                          )}
                          {r.dados?.estado && (
                            <span className="rascunho-tag tag-estado">
                              {r.dados.estado === 'Novo' ? '✨ Novo' : '🔄 Usado'}
                            </span>
                          )}
                          {r.dados?.quantidade && (
                            <span className="rascunho-tag tag-qtd">
                              🔢 {r.dados.quantidade} un
                            </span>
                          )}
                          {r.dados?.matricula && (
                            <span className="rascunho-tag tag-dep">
                              🏷️ Matrícula: {r.dados.matricula}
                            </span>
                          )}
                          {r.dados?.trocaDevolucao && (
                            <span className="rascunho-tag tag-troca">
                              🔄 C/ Devolução
                            </span>
                          )}
                          {isEnvio && r.dados?.itens && (
                            <span className="rascunho-tag tag-tam">
                              📦 {r.dados.itens.length} {r.dados.itens.length === 1 ? 'item' : 'itens'}
                            </span>
                          )}
                        </div>

                        <div className="uniformes-rascunho-card-footer">
                          <span className="uniformes-rascunho-data">
                            🕒 {r.atualizadoEm ? new Date(r.atualizadoEm).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Recente'}
                          </span>
                          <button
                            type="button"
                            className={`btn-retomar-rascunho ${btnRetomarClass}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRetomarRascunho(r);
                            }}
                          >
                            {btnRetomarTexto}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Seção / Campo Unificado de Processos e Rascunhos em Andamento (Usuários comuns: apenas sua filial / cluster 1,4,6) */}
      {!isUserAdmin && rascunhos.length > 0 && (
        <div className="uniformes-rascunhos-container">
          <div className="uniformes-rascunhos-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="uniformes-rascunhos-icon-wrapper">
                <span style={{ fontSize: '18px' }}>📝</span>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', color: '#f8fafc', fontWeight: 700 }}>
                    Processos & Rascunhos em Andamento
                  </h3>
                  <span className="uniformes-rascunho-badge-count">
                    {rascunhos.length} {rascunhos.length === 1 ? 'pendente' : 'pendentes'}
                  </span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Entregas e processos iniciados que ainda não foram finalizados. Clique para retomar e concluir o preenchimento a qualquer momento.
                </p>
              </div>
            </div>

            {/* Abas de Filtro por Tipo de Rascunho */}
            <div className="uniformes-rascunhos-filtros">
              <button
                type="button"
                className={`rascunho-filtro-btn ${filtroTipoRascunho === 'TODOS' ? 'active' : ''}`}
                onClick={() => setFiltroTipoRascunho('TODOS')}
              >
                Todos ({rascunhos.length})
              </button>
              {rascunhosEntrega.length > 0 && (
                <button
                  type="button"
                  className={`rascunho-filtro-btn ${filtroTipoRascunho === 'ENTREGA' ? 'active' : ''}`}
                  onClick={() => setFiltroTipoRascunho('ENTREGA')}
                >
                  📦 Entregas Pendentes ({rascunhosEntrega.length})
                </button>
              )}
              {rascunhosEntrada.length > 0 && (
                <button
                  type="button"
                  className={`rascunho-filtro-btn ${filtroTipoRascunho === 'ENTRADA' ? 'active' : ''}`}
                  onClick={() => setFiltroTipoRascunho('ENTRADA')}
                >
                  ➕ Entradas ({rascunhosEntrada.length})
                </button>
              )}
              {rascunhosBaixa.length > 0 && (
                <button
                  type="button"
                  className={`rascunho-filtro-btn ${filtroTipoRascunho === 'BAIXA' ? 'active' : ''}`}
                  onClick={() => setFiltroTipoRascunho('BAIXA')}
                >
                  🗑️ Baixas ({rascunhosBaixa.length})
                </button>
              )}
              {rascunhosEnvio.length > 0 && (
                <button
                  type="button"
                  className={`rascunho-filtro-btn ${filtroTipoRascunho === 'ENVIO_MASSA' ? 'active' : ''}`}
                  onClick={() => setFiltroTipoRascunho('ENVIO_MASSA')}
                >
                  🚚 Envios ({rascunhosEnvio.length})
                </button>
              )}
            </div>
          </div>

          <div className="uniformes-rascunhos-grid">
            {rascunhosFiltrados.map((r) => {
              const isEntrega = r.tipo === 'ENTREGA';
              const isEntrada = r.tipo === 'ENTRADA';
              const isBaixa = r.tipo === 'BAIXA';
              const isEnvio = r.tipo === 'ENVIO_MASSA';

              const tipoLabel = isEntrega
                ? '📦 Entrega Pendente'
                : isEntrada
                  ? '➕ Entrada'
                  : isBaixa
                    ? '🗑️ Baixa / Avaria'
                    : '🚚 Envio Filiais';

              const tipoBadgeClass = isEntrega
                ? 'entrega'
                : isEntrada
                  ? 'entrada'
                  : isBaixa
                    ? 'baixa'
                    : 'envio';

              const btnRetomarClass = isEntrega
                ? ''
                : isEntrada
                  ? 'entrada'
                  : isBaixa
                    ? 'baixa'
                    : 'envio';

              const btnRetomarTexto = isEntrega
                ? '⚡ Continuar & Finalizar'
                : isEntrada
                  ? '✏️ Retomar Entrada'
                  : isBaixa
                    ? '✏️ Retomar Baixa'
                    : '✏️ Retomar Envio';

              return (
                <div
                  key={r.id}
                  className={`uniformes-rascunho-card ${tipoBadgeClass}`}
                  onClick={() => handleRetomarRascunho(r)}
                  title="Clique para retomar este processo e finalizar"
                >
                  <div className="uniformes-rascunho-card-header">
                    <span className={`rascunho-tipo-badge ${tipoBadgeClass}`}>
                      {tipoLabel}
                    </span>

                    <button
                      type="button"
                      className="btn-descartar-rascunho-card"
                      onClick={(e) => handleSolicitarDescarteRascunho(e, r)}
                      title="Descartar este rascunho"
                    >
                      ✕
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <div className="uniformes-rascunho-avatar">
                      {isEntrega ? '👤' : isEntrada ? '📥' : isBaixa ? '⚠️' : '🏢'}
                    </div>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span className="uniformes-rascunho-nome">
                        {r.identificador || r.dados?.nome || 'Colaborador não informado'}
                      </span>
                      <div className="uniformes-rascunho-sub">
                        {r.detalhes || `${r.dados?.departamento || 'Setor'} • Tam: ${r.dados?.tamanho || 'M'} • ${r.dados?.quantidade || 1} un`}
                      </div>
                    </div>
                  </div>

                  <div className="uniformes-rascunho-tags">
                    {r.dados?.isFichaImpressa && r.dados?.protocolo && (
                      <span className="rascunho-tag tag-dep" style={{ color: '#2dd4bf', borderColor: '#0d9488', background: 'rgba(13, 148, 136, 0.16)' }}>
                        🖨️ Ficha Impressa • {r.dados.protocolo}
                      </span>
                    )}
                    {r.dados?.departamento && (
                      <span className="rascunho-tag tag-dep">
                        🏢 {r.dados.departamento}
                      </span>
                    )}
                    {r.dados?.tamanho && (
                      <span className="rascunho-tag tag-tam">
                        📏 {r.dados.tamanho}
                      </span>
                    )}
                    {r.dados?.estado && (
                      <span className="rascunho-tag tag-estado">
                        {r.dados.estado === 'Novo' ? '✨ Novo' : '🔄 Usado'}
                      </span>
                    )}
                    {r.dados?.quantidade && (
                      <span className="rascunho-tag tag-qtd">
                        🔢 {r.dados.quantidade} un
                      </span>
                    )}
                    {r.dados?.matricula && (
                      <span className="rascunho-tag tag-dep">
                        🏷️ Matrícula: {r.dados.matricula}
                      </span>
                    )}
                    {r.dados?.trocaDevolucao && (
                      <span className="rascunho-tag tag-troca">
                        🔄 C/ Devolução
                      </span>
                    )}
                    {(r.filial || r.dados?.filialUsuario || r.dados?.filial) && (
                      <span className="rascunho-tag tag-dep" style={{ color: '#fbbf24', borderColor: '#d97706' }}>
                        {(r.filial || r.dados?.filialUsuario || r.dados?.filial).includes('Fazenda') ? '🌾' : '🏢'} {r.filial || r.dados?.filialUsuario || r.dados?.filial}
                      </span>
                    )}
                    {(r.criadoPor || r.dados?.criadoPor) && (
                      <span className="rascunho-tag tag-dep" style={{ color: '#38bdf8', borderColor: '#0284c7' }}>
                        ✍️ {r.criadoPor || r.dados?.criadoPor}
                      </span>
                    )}
                    {isEnvio && r.dados?.itens && (
                      <span className="rascunho-tag tag-tam">
                        📦 {r.dados.itens.length} {r.dados.itens.length === 1 ? 'item' : 'itens'}
                      </span>
                    )}
                  </div>

                  <div className="uniformes-rascunho-card-footer">
                    <span className="uniformes-rascunho-data">
                      🕒 {r.atualizadoEm ? new Date(r.atualizadoEm).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Recente'}
                    </span>
                    <button
                      type="button"
                      className={`btn-retomar-rascunho ${btnRetomarClass}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRetomarRascunho(r);
                      }}
                    >
                      {btnRetomarTexto}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cards de Métricas */}
      <div className="uniformes-stats-grid">
        <div className="uniformes-stat-card">
          <div className="uniformes-stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
            👔
          </div>
          <div className="uniformes-stat-info">
            <span className="uniformes-stat-title">Total em Estoque</span>
            <span className="uniformes-stat-value">{totalGeral} un</span>
          </div>
        </div>

        <div className="uniformes-stat-card">
          <div className="uniformes-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
            ✨
          </div>
          <div className="uniformes-stat-info">
            <span className="uniformes-stat-title">Uniformes Novos</span>
            <span className="uniformes-stat-value" style={{ color: '#34d399' }}>
              {totalNovos} un
            </span>
          </div>
        </div>

        <div className="uniformes-stat-card">
          <div className="uniformes-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}>
            🔄
          </div>
          <div className="uniformes-stat-info">
            <span className="uniformes-stat-title">Uniformes Usados</span>
            <span className="uniformes-stat-value" style={{ color: '#fbbf24' }}>
              {totalUsados} un
            </span>
          </div>
        </div>

        <div className="uniformes-stat-card">
          <div className="uniformes-stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' }}>
            🏢
          </div>
          <div className="uniformes-stat-info">
            <span className="uniformes-stat-title">Departamentos Ativos</span>
            <span className="uniformes-stat-value">{totalDepartamentos}</span>
          </div>
        </div>
      </div>

      {/* Controles, Abas e Filtros */}
      <div className="uniformes-controls">
        {/* Linha Superior com Abas e Alternador de Visualização */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div className="uniformes-tabs" style={{ borderBottom: 'none', paddingBottom: 0, margin: 0 }}>
            <button
              type="button"
              className={`uniformes-tab-btn ${abaAtiva === 'consolidado' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('consolidado')}
            >
              📦 Visão Consolidada ({resumoPorDepartamento.length} setores)
            </button>
            <button
              type="button"
              className={`uniformes-tab-btn ${abaAtiva === 'novos' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('novos')}
            >
              ✨ Uniformes Novos ({totalNovos} un)
            </button>
            <button
              type="button"
              className={`uniformes-tab-btn ${abaAtiva === 'usados' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('usados')}
            >
              🔄 Uniformes Usados ({totalUsados} un)
            </button>
            <button
              type="button"
              className={`uniformes-tab-btn ${abaAtiva === 'movimentacoes' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('movimentacoes')}
            >
              📥 Histórico de Movimentações ({movimentacoesFiltradas.length})
            </button>
          </div>

          {/* Alternador de Modo Visual (Dashboard de Containers vs Tabela) */}
          {abaAtiva !== 'movimentacoes' && (
            <div style={{ display: 'flex', background: '#0b0f19', padding: '4px', borderRadius: '8px', border: '1px solid #1e293b', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setModoVisual('dashboard')}
                style={{
                  background: modoVisual === 'dashboard' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'transparent',
                  color: modoVisual === 'dashboard' ? '#ffffff' : '#94a3b8',
                  border: modoVisual === 'dashboard' ? '1px solid #38bdf8' : '1px solid transparent',
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                  boxShadow: modoVisual === 'dashboard' ? '0 2px 10px rgba(56, 189, 248, 0.4)' : 'none',
                }}
              >
                <span>📊</span> Containers Dashboard
              </button>
              <button
                type="button"
                onClick={() => setModoVisual('tabela')}
                style={{
                  background: modoVisual === 'tabela' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'transparent',
                  color: modoVisual === 'tabela' ? '#ffffff' : '#94a3b8',
                  border: modoVisual === 'tabela' ? '1px solid #38bdf8' : '1px solid transparent',
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                  boxShadow: modoVisual === 'tabela' ? '0 2px 10px rgba(56, 189, 248, 0.4)' : 'none',
                }}
              >
                <span>📋</span> Tabela Detalhada
              </button>
            </div>
          )}
        </div>

        {/* Barra de Ações: Botão Buscar, Limpar Filtros e Contador */}
        <div className="prevencao-filter-toolbar" style={{ marginTop: '12px', marginBottom: 0 }}>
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
              📊 <strong>{abaAtiva === 'movimentacoes' ? movimentacoesFiltradas.length : estoqueFiltrado.length}</strong> registro(s) listado(s)
            </span>
          </div>
        </div>

        {/* Painel Expansível de Filtros & Busca Inteligente */}
        {mostrarFiltros && (
          <div className="prevencao-filter-panel" style={{ marginTop: '12px', marginBottom: 0 }}>
            {/* Linha 1: Input de Busca, Botão PESQUISAR e Seletores */}
            <div className="prevencao-filter-row-top">
              <div className="prevencao-search-wrapper" style={{ flex: '1 1 240px', minWidth: '220px' }}>
                <span className="prevencao-search-icon">🔍</span>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Busca por departamento, tamanho, fabricante..."
                  value={buscaInput}
                  onChange={(e) => setBuscaInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="prevencao-search-input"
                  title="Digite termos de busca e clique em PESQUISAR (ou pressione Enter)"
                />
                {(buscaInput || appliedBusca) && (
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
                title="Pesquisar uniformes e aplicar os filtros selecionados (ou pressione Enter)"
              >
                <span>🔍</span>
                <span>PESQUISAR</span>
              </button>

              {/* Filtro por Filial (Exclusivo ADMIN para alternar; travado na filial para usuário comum) */}
              {isUserAdmin ? (
                <select
                  value={filtroFilial}
                  onChange={(e) => setFiltroFilial(e.target.value)}
                  className="prevencao-filter-select"
                  title="Filtrar por Filial (Privilégio ADMIN)"
                >
                  <option value="">🏢 Todas as Filiais</option>
                  <option value="Filiais 1, 4 e 6">🏢 Filiais 1, 4 e 6 (Estoque Compartilhado)</option>
                  {LISTA_FILIAIS_SISTEMA.map((f) => (
                    <option key={f} value={f}>
                      {f.includes('Fazenda') ? `🌾 ${f}` : `🏬 ${f}`}
                      {ehFilialCompartilhadaUniformes(f) ? ' (Estoque Compartilhado)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={filialUsuario}
                  disabled
                  className="prevencao-filter-select prevencao-select-locked"
                  title={
                    ehCompartilhadaUsuario
                      ? `🔒 Estoque Unificado (${filialUsuario} • Filiais 1, 4 e 6). Somente ADMIN pode alternar filiais.`
                      : `🔒 Filtro fixado na sua filial (${filialUsuario}). Somente ADMIN pode alternar filiais.`
                  }
                >
                  <option value={filialUsuario}>
                    🔒 {filialUsuario} {ehCompartilhadaUsuario ? '• Compartilhado' : '(Sua Filial)'}
                  </option>
                </select>
              )}

              {/* Filtro por Departamento */}
              <select
                className="prevencao-filter-select"
                value={filtroDepartamento}
                onChange={(e) => setFiltroDepartamento(e.target.value)}
                title="Filtrar por Departamento"
              >
                <option value="">🏢 Todos os Departamentos</option>
                {getListaDepartamentos().map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              {/* Filtro por Tamanho */}
              <select
                className="prevencao-filter-select"
                value={filtroTamanho}
                onChange={(e) => setFiltroTamanho(e.target.value)}
                title="Filtrar por Tamanho"
              >
                <option value="">📏 Todos os Tamanhos</option>
                {getTamanhosPorDepartamento(filtroDepartamento).map((t) => (
                  <option key={t} value={t}>
                    {t.startsWith('Boné') ? '🧢 ' : ''}{t}
                  </option>
                ))}
              </select>

              {/* Filtro por Fabricante */}
              <select
                className="prevencao-filter-select"
                value={filtroFabricante}
                onChange={(e) => setFiltroFabricante(e.target.value)}
                title="Filtrar por Fabricante"
              >
                <option value="">🏭 Todos os Fabricantes</option>
                {FABRICANTES_PADRAO.filter((f) => f !== 'Outro').map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Linha 2: Filtros por Data / Período e Ações */}
            <div className="prevencao-filter-row-bottom">
              <div className="prevencao-date-group">
                <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  📅 Período:
                </span>
                <input
                  type="date"
                  value={filtroDataInicio}
                  onChange={(e) => setFiltroDataInicio(e.target.value)}
                  className="prevencao-date-input"
                  title="Data Início"
                />
                <span style={{ color: '#64748b', fontSize: '12px' }}>até</span>
                <input
                  type="date"
                  value={filtroDataFim}
                  onChange={(e) => setFiltroDataFim(e.target.value)}
                  className="prevencao-date-input"
                  title="Data Fim"
                />

                <button
                  type="button"
                  className={`prevencao-quick-date-btn ${filtroDataInicio && filtroDataInicio === filtroDataFim && filtroDataInicio === new Date().toISOString().slice(0, 10) ? 'active' : ''}`}
                  onClick={() => handleDefinirPeriodo('hoje')}
                  title="Hoje"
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
      </div>

      {/* Conteúdo das Abas ou Animação da Ampulheta */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Estoque de Uniformes...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando setores, tamanhos e registros com base nos filtros...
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
      ) : abaAtiva !== 'movimentacoes' ? (
        modoVisual === 'dashboard' ? (
          /* GRADE DE CONTAINERS INDIVIDUAIS DA DASHBOARD (CÁLCULO EM TEMPO REAL) */
          <div className="uniformes-dashboard-grid">
            {resumoPorDepartamento.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px', color: '#94a3b8', background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b' }}>
                <span style={{ fontSize: '32px' }}>🔍</span>
                <p style={{ marginTop: '8px', fontSize: '14px' }}>Nenhum departamento ou uniforme encontrado para os filtros ativos.</p>
              </div>
            ) : (
              resumoPorDepartamento.map((depData) => {
                const info = getIconeDepartamento(depData.departamento);
                const temEstoque = depData.totalGeral > 0;
                const isEstoqueBaixo = depData.totalGeral <= 10;
                const tamanhosEntries = Object.entries(depData.tamanhos);

                return (
                  <div
                    key={depData.departamento}
                    className={`dep-container-card ${isEstoqueBaixo ? 'alerta-estoque-baixo-piscando' : ''}`}
                  >
                    {/* Faixa chamativa de Alerta quando o departamento está com estoque baixo */}
                    {isEstoqueBaixo && (
                      <div className="dep-alerta-banner-ribbon">
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="dep-exclamacao-alerta-icon">⚠️</span>
                          <span>ALERTA DE ESTOQUE BAIXO (≤ 10 un)</span>
                        </span>
                        <span>{depData.totalGeral} un restantes</span>
                      </div>
                    )}

                    {/* Topo do Container */}
                    <div>
                      <div className="dep-container-header">
                        <div className="dep-container-title">
                          <div className="dep-container-icon" style={{ background: info.bg, color: info.color }}>
                            {info.icon}
                          </div>
                          <div>
                            <div className="dep-container-name" style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                              <span>{depData.departamento}</span>
                              {isEstoqueBaixo && (
                                <span className="dep-exclamacao-alerta-icon" title="Atenção: Departamento com estoque baixo (≤ 10 unidades)!">
                                  ⚠️
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                              {tamanhosEntries.length} tamanho(s) registrado(s)
                            </span>
                          </div>
                        </div>

                        <span
                          className="dep-container-status"
                          style={{
                            background: isEstoqueBaixo
                              ? (temEstoque ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)')
                              : 'rgba(16, 185, 129, 0.15)',
                            color: isEstoqueBaixo
                              ? (temEstoque ? '#fbbf24' : '#f87171')
                              : '#34d399',
                            border: `1px solid ${
                              isEstoqueBaixo
                                ? (temEstoque ? '#f59e0b' : '#ef4444')
                                : '#10b981'
                            }`,
                            fontWeight: isEstoqueBaixo ? 800 : 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          {isEstoqueBaixo ? (
                            temEstoque ? (
                              <>
                                <span className="dep-exclamacao-alerta-icon" style={{ fontSize: '13px' }}>⚠️</span>
                                <span>Estoque Baixo ({depData.totalGeral} un)</span>
                              </>
                            ) : (
                              <>
                                <span>🚫</span>
                                <span>Esgotado (0 un)</span>
                              </>
                            )
                          ) : (
                            '● Saudável'
                          )}
                        </span>
                      </div>

                      {/* Métricas Reais em Tempo Real */}
                      <div className="dep-container-metrics">
                        <div className="dep-metric-item">
                          <span className="dep-metric-label">Total Geral</span>
                          <span className="dep-metric-val" style={{ color: temEstoque ? '#38bdf8' : '#64748b' }}>
                            {depData.totalGeral} un
                          </span>
                        </div>
                        <div className="dep-metric-item">
                          <span className="dep-metric-label">✨ Novos</span>
                          <span className="dep-metric-val" style={{ color: '#34d399' }}>
                            {depData.totalNovos} un
                          </span>
                        </div>
                        <div className="dep-metric-item">
                          <span className="dep-metric-label">🔄 Usados</span>
                          <span className="dep-metric-val" style={{ color: '#fbbf24' }}>
                            {depData.totalUsados} un
                          </span>
                        </div>
                      </div>

                      {/* Detalhamento de Tamanhos Disponíveis */}
                      <div className="dep-tamanhos-section">
                        <div className="dep-tamanhos-title">
                          <span>Disponibilidade por Tamanho:</span>
                          <span style={{ color: '#38bdf8' }}>{tamanhosEntries.length > 0 ? `${tamanhosEntries.length} variações` : 'Sem peças'}</span>
                        </div>
                        <div className="dep-tamanhos-chips">
                          {tamanhosEntries.length === 0 ? (
                            <span style={{ fontSize: '11.5px', color: '#64748b', fontStyle: 'italic' }}>
                              Nenhum tamanho com estoque atualmente.
                            </span>
                          ) : (
                            tamanhosEntries.map(([tam, dadosTam]) => (
                              <div key={tam} className="tamanho-chip" title={`Novos: ${dadosTam.novos} | Usados: ${dadosTam.usados}`}>
                                <span style={{ fontWeight: 700 }}>{tam.startsWith('Boné') ? '🧢 Boné' : tam}:</span>
                                <span className="tamanho-chip-qty">{dadosTam.total} un</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ações Rápidas por Departamento */}
                    <div className="dep-container-actions">
                      <button
                        type="button"
                        className="dep-action-btn entrada"
                        onClick={() => handleAbrirEntrada(depData.departamento)}
                        title={`Cadastrar entrada para ${depData.departamento}`}
                      >
                        <span>➕</span> Entrada
                      </button>

                      <button
                        type="button"
                        className="dep-action-btn entrega"
                        onClick={() => handleAbrirEntrega(depData.departamento)}
                        title={`Entregar uniforme de ${depData.departamento}`}
                      >
                        <span>📦</span> Entrega
                      </button>

                      <button
                        type="button"
                        className="dep-action-btn baixa"
                        onClick={() => handleAbrirSaidaDescarte(depData.departamento)}
                        title={`Dar baixa por avaria em ${depData.departamento}`}
                      >
                        <span>🗑️</span> Baixa
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* TABELA DETALHADA */
          <div className="uniformes-table-container">
            <table className="uniformes-table">
              <thead>
                <tr>
                  {isUserAdmin && !filialEfetiva && <th>Filial</th>}
                  <th>Departamento</th>
                  <th>Tamanho</th>
                  <th>Fabricante Principal</th>
                  <th style={{ textAlign: 'center' }}>✨ Qtd. Novos</th>
                  <th style={{ textAlign: 'center' }}>🔄 Qtd. Usados</th>
                  <th style={{ textAlign: 'center' }}>Total em Estoque</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {estoqueFiltrado.length === 0 ? (
                  <tr>
                    <td colSpan={isUserAdmin && !filialEfetiva ? 8 : 7} style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>
                      Nenhum registro de uniforme encontrado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  estoqueFiltrado.map((item, idx) => (
                    <tr key={`${item.id || idx}_${item.filial || 'F1'}_${item.departamento}_${item.tamanho}`}>
                      {isUserAdmin && !filialEfetiva && (
                        <td style={{ fontSize: '12px', color: '#fbbf24', fontWeight: 700 }}>
                          {ehFilialCompartilhadaUniformes(item.filial || 'Filial 1') ? 'Filiais 1, 4 e 6' : (item.filial || 'Filial 1')}
                        </td>
                      )}
                      <td>
                        <span className="badge-dep">{item.departamento}</span>
                      </td>
                      <td>
                        <span className="badge-tam">{item.tamanho}</span>
                      </td>
                      <td>{item.fabricante_principal || 'Jucicler'}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge-novo">{item.estado_novo_qtd || 0} un</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge-usado">{item.estado_usado_qtd || 0} un</span>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 800, color: '#f8fafc', fontSize: '14px' }}>
                        {item.total_qtd || 0} un
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {(item.total_qtd || 0) > 0 ? (
                          <span style={{ color: '#34d399', fontSize: '12px', fontWeight: 700 }}>● Disponível</span>
                        ) : (
                          <span style={{ color: '#f87171', fontSize: '12px', fontWeight: 700 }}>○ Esgotado</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="uniformes-table-container">
          <table className="uniformes-table">
            <thead>
              <tr>
                <th>Data / Hora</th>
                <th>Protocolo</th>
                <th>Tipo</th>
                <th>Filial</th>
                <th>Departamento</th>
                <th>Tamanho</th>
                <th>Quantidade</th>
                <th>Estado</th>
                <th>Colaborador / Origem</th>
                <th>Função</th>
                <th>Responsável</th>
                <th>Observações</th>
              </tr>
            </thead>
            <tbody>
              {movimentacoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="12" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>
                    Nenhuma movimentação registrada até o momento.
                  </td>
                </tr>
              ) : (
                movimentacoesFiltradas.map((mov, idx) => {
                  const rawDt = mov.created_at || mov.data;
                  const dtFormatada = rawDt && !isNaN(new Date(rawDt).getTime())
                    ? new Date(rawDt).toLocaleString('pt-BR')
                    : '-';
                  return (
                  <tr key={mov.id || `mov_${idx}`}>
                    <td>{dtFormatada}</td>
                    <td style={{ fontSize: '11.5px', color: '#38bdf8', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {mov.protocolo || mov.protocoloFicha || '-'}
                    </td>
                    <td>
                      <span style={{ color: mov.tipo === 'ENTRADA' ? '#34d399' : '#f87171', fontWeight: 700 }}>
                        {mov.tipo === 'ENTRADA' ? '📥 Entrada' : '📤 Saída'}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px', color: '#cbd5e1' }}>{mov.filial || '-'}</td>
                    <td>
                      <span className="badge-dep">{mov.departamento}</span>
                    </td>
                    <td>
                      <span className="badge-tam">{mov.tamanho}</span>
                    </td>
                    <td style={{ fontWeight: 700, color: '#f8fafc' }}>{mov.quantidade} un</td>
                    <td>
                      <span className={mov.estado === 'Novo' ? 'badge-novo' : 'badge-usado'}>
                        {mov.estado}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600, color: '#f8fafc' }}>
                      {mov.colaborador || mov.fabricante || 'Jucicler'}
                    </td>
                    <td style={{ color: '#38bdf8', fontWeight: 600, fontSize: '12px' }}>
                      {mov.funcao ? `📋 ${mov.funcao}` : '-'}
                    </td>
                    <td>{mov.responsavel || 'Operador'}</td>
                    <td style={{ color: '#94a3b8', fontSize: '12px' }}>{mov.observacoes || '-'}</td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de Entrada de Uniforme */}
      <ModalEntradaUniforme
        isOpen={modalEntradaAberto}
        onClose={() => {
          setModalEntradaAberto(false);
          setRascunhoAtivo(null);
          setFichaImpressaAtiva(null);
          setDepartamentoPreSelecionado('');
          carregarRascunhos();
        }}
        onSave={handleSalvarEntrada}
        rascunhoAtivo={rascunhoAtivo?.tipo === 'ENTRADA' ? rascunhoAtivo : null}
        onRascunhosChange={carregarRascunhos}
        usuarioFilial={filialUsuario}
        departamentoInicial={departamentoPreSelecionado}
        fichaImpressaAtiva={fichaImpressaAtiva?.tipo === 'ENTRADA' ? fichaImpressaAtiva : null}
        onFichaImpressaConcluida={() => {
          setFichaImpressaAtiva(null);
          carregarDados();
        }}
        bloquearFilial={false}
      />

      {/* Modal 1: Lista das Fichas de Todos os Colaboradores */}
      <ModalFichasColaboradores
        isOpen={modalFichasAberto}
        onClose={() => setModalFichasAberto(false)}
        fichas={fichasColaboradores}
        filialAtual={filialUsuario}
        isUserAdmin={isUserAdmin}
        onSelecionarColaborador={(colab) => {
          setColaboradorSelecionadoFicha(colab);
          setModalFichaIndividualAberto(true);
        }}
        onNovoColaborador={() => {
          setColaboradorSelecionadoFicha(null);
          setModalFichaIndividualAberto(true);
        }}
      />

      {/* Modal 2: Ficha Individual do Colaborador (Entrega / Troca de Uniformes) */}
      <ModalFichaIndividualColaborador
        isOpen={modalFichaIndividualAberto}
        onClose={() => {
          setModalFichaIndividualAberto(false);
          setColaboradorSelecionadoFicha(null);
        }}
        colaborador={colaboradorSelecionadoFicha}
        estoque={estoqueBaseVisivel}
        filialAtual={filialUsuario}
        onOperacaoSucesso={() => {
          carregarDados();
        }}
      />

      {/* Modal de Entrega de Uniforme ao Colaborador */}
      <ModalEntregaUniforme
        isOpen={modalEntregaAberto}
        onClose={() => {
          setModalEntregaAberto(false);
          setRascunhoAtivo(null);
          setFichaImpressaAtiva(null);
          setDepartamentoPreSelecionado('');
          carregarRascunhos();
        }}
        estoque={estoqueBaseVisivel}
        onSave={handleSalvarEntrega}
        rascunhoAtivo={rascunhoAtivo?.tipo === 'ENTREGA' ? rascunhoAtivo : null}
        onRascunhosChange={carregarRascunhos}
        usuarioFilial={filialUsuario}
        departamentoInicial={departamentoPreSelecionado}
        fichaImpressaAtiva={fichaImpressaAtiva?.tipo === 'ENTREGA' ? fichaImpressaAtiva : null}
        onFichaImpressaConcluida={() => {
          setFichaImpressaAtiva(null);
          carregarDados();
        }}
        bloquearFilial={false}
      />

      {/* Modal de Saída de Uniforme por Descarte / Avaria */}
      <ModalSaidaUniformeDescarte
        isOpen={modalSaidaDescarteAberto}
        onClose={() => {
          setModalSaidaDescarteAberto(false);
          setRascunhoAtivo(null);
          setFichaImpressaAtiva(null);
          setDepartamentoPreSelecionado('');
          carregarRascunhos();
        }}
        estoque={estoqueBaseVisivel}
        onSalvarBaixa={handleSalvarBaixaDescarte}
        rascunhoAtivo={rascunhoAtivo?.tipo === 'BAIXA' ? rascunhoAtivo : null}
        onRascunhosChange={carregarRascunhos}
        usuarioFilial={filialUsuario}
        departamentoInicial={departamentoPreSelecionado}
        fichaImpressaAtiva={
          fichaImpressaAtiva && (fichaImpressaAtiva.tipo === 'BAIXA' || fichaImpressaAtiva.tipo === 'DESCARTE')
            ? fichaImpressaAtiva
            : null
        }
        onFichaImpressaConcluida={() => {
          setFichaImpressaAtiva(null);
          carregarDados();
        }}
        bloquearFilial={false}
      />

      {/* Modal de Envio de Uniformes em Massa para Filiais */}
      <ModalEnvioEmMassa
        isOpen={modalEnvioEmMassaAberto}
        onClose={() => {
          setModalEnvioEmMassaAberto(false);
          setRascunhoAtivo(null);
          setFichaImpressaAtiva(null);
          carregarRascunhos();
        }}
        estoque={estoqueBaseVisivel}
        onConfirmarEnvio={handleSalvarEnvioEmMassa}
        rascunhoAtivo={rascunhoAtivo?.tipo === 'ENVIO_MASSA' ? rascunhoAtivo : null}
        onRascunhosChange={carregarRascunhos}
        usuarioFilial={filialUsuario}
        fichaImpressaAtiva={
          fichaImpressaAtiva && (fichaImpressaAtiva.tipo === 'ENVIO' || fichaImpressaAtiva.tipo === 'ENVIO_MASSA' || fichaImpressaAtiva.tipo === 'TRANSFERENCIA')
            ? fichaImpressaAtiva
            : null
        }
        onFichaImpressaConcluida={() => {
          setFichaImpressaAtiva(null);
          carregarDados();
        }}
        bloquearFilial={false}
      />

      {/* Modal de Visão Geral por Departamentos */}
      <ModalDepartamentosUniformes
        isOpen={modalDepartamentosAberto}
        onClose={() => setModalDepartamentosAberto(false)}
        estoque={estoqueBaseVisivel}
        onSelecionarDepartamento={(dep) => {
          setFiltroDepartamento(dep);
          setAppliedDepartamento(dep);
          setAbaAtiva('consolidado');
        }}
        onDepartamentoCadastrado={() => {
          carregarDados();
        }}
      />

      {/* Modal de Relatório Consolidado de Uniformes por Departamento */}
      <ModalRelatorioUniformes
        isOpen={modalRelatorioUniformesAberto}
        onClose={() => setModalRelatorioUniformesAberto(false)}
        estoque={estoqueBaseVisivel}
        movimentacoes={movimentacoesFiltradas}
        usuarioFilial={filialUsuario}
        bloquearFilial={!isUserAdmin}
      />

      {/* Modal para Imprimir Fichas em Branco (Preenchimento à Caneta com Protocolo Sequencial) */}
      <ModalImprimirFichaUniforme
        isOpen={modalImprimirFichaAberto}
        onClose={() => {
          setModalImprimirFichaAberto(false);
          carregarRascunhos();
          carregarDados();
        }}
        onLancarPorProtocolo={abrirFichaImpressaParaLancamento}
        onAbrirLeitorQRCode={() => setModalLeitorQRAberto(true)}
      />

      {/* Modal de Confirmação do Sistema para Descarte de Rascunho */}
      <ModalConfirmacaoSistema
        isOpen={modalDescarteRascunho.isOpen}
        onClose={() => setModalDescarteRascunho({ isOpen: false, rascunho: null })}
        onConfirmar={handleConfirmarDescarteRascunho}
        titulo="Descartar Rascunho"
        mensagem={
          modalDescarteRascunho.rascunho
            ? `Deseja realmente descartar este rascunho de ${modalDescarteRascunho.rascunho.tipo === 'ENTREGA'
              ? 'Entrega para '
              : modalDescarteRascunho.rascunho.tipo === 'ENTRADA'
                ? 'Entrada de '
                : modalDescarteRascunho.rascunho.tipo === 'BAIXA'
                  ? 'Saída / Baixa de '
                  : 'Envio em Massa de '
            }"${modalDescarteRascunho.rascunho.identificador || 'este processo'}"? Todas as informações não salvas serão perdidas definitivamente.`
            : 'Deseja realmente descartar este rascunho?'
        }
        textoConfirmar="Sim, Descartar"
        textoCancelar="Cancelar"
        tipo="perigo"
      />

      {/* Modal para Validar Número da Remessa e Integrar ao Estoque */}
      <ModalReceberEnvioUniforme
        isOpen={modalReceberEnvioAberto}
        onClose={() => {
          setModalReceberEnvioAberto(false);
          setEnvioSelecionadoParaReceber(null);
        }}
        envio={envioSelecionadoParaReceber}
        usuario={usuario}
        onSucesso={() => {
          carregarDados();
          carregarEnvios();
        }}
      />

      {/* Modal Leitor & Scanner de QR Code Oficial */}
      <ModalLeitorQRCode
        isOpen={modalLeitorQRAberto}
        onClose={() => setModalLeitorQRAberto(false)}
        filtroModulo="uniformes"
        onDocumentoIdentificado={async (doc) => {
          if (doc?.modulo === 'prevencao' || String(doc?.id || '').toUpperCase().startsWith('OC-')) {
            setModalLeitorQRAberto(false);
            const ocId = doc.id || doc.numero || '';
            navigate(`/prevencao?abrirOc=${encodeURIComponent(ocId)}`);
            toast.info(`Ocorrência ${ocId} identificada! Abrindo módulo de Prevenção...`);
            return;
          }

          const codIdentificado = String(
            doc?.protocolo || doc?.id || doc?.numero || doc?.payload?.numero || doc?.payload?.id || doc?.textoOriginal || ''
          ).trim();
          if (codIdentificado) {
            // 1. Se for um envio em massa a caminho correspondente, abre o modal de validação e recebimento direto
            const envioMatch = enviosPendentes.find(
              (e) => String(e.numeroEnvio || '').toUpperCase() === String(codIdentificado || '').toUpperCase()
            );
            if (envioMatch) {
              setModalLeitorQRAberto(false);
              setEnvioSelecionadoParaReceber(envioMatch);
              setModalReceberEnvioAberto(true);
              toast.success(`Guia de Envio #${codIdentificado} localizada! Valide o recebimento.`);
              return;
            }

            // 2. Verifica se é uma Ficha Impressa em Branco (por Protocolo FU-... / Unifi-... ou QR Code) e abre o modal obrigatório
            const abriuFicha = await abrirFichaImpressaParaLancamento(doc);
            if (abriuFicha) {
              setModalLeitorQRAberto(false);
            }
          }
        }}
      />

      {/* Modal de Alerta de Estoque Baixo (Estilo Manutenção) */}
      <ModalAlertaEstoqueBaixo
        isOpen={modalEstoqueBaixoAberto}
        onClose={() => setModalEstoqueBaixoAberto(false)}
        departamentosCriticos={departamentosCriticosAlerta}
        nomeUsuario={usuario?.name || usuario?.nome || 'Usuário'}
        onAbrirEntrada={handleAbrirEntrada}
      />
    </div>
  );
}
