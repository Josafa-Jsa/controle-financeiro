// src/pages/Agro/JsaAgroPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AGRO_MODULES, ALL_AGRO_TOPICS, fmtBRL, fmtNum } from './agroConfig';
import { getUser, isAdmin } from '../../auth/auth';
import { canUserAccessScreen } from '../../services/permissionService';
import {
  carregarDadosAgro,
  salvarRegistroAgro,
  excluirRegistroAgro,
  extrairMapaPermissoesAgro,
  extrairPermissoesAgroDeUser,
  buscarMeuPerfilAtualizadoAgro,
  listarUsuariosCadastradosAgro,
  normalizarEmailAgro,
  isFilialParticularAgro,
  isUsuarioElegivelListaAgro,
} from '../../services/agroService';
import ModalGestorUsuariosAgro from './ModalGestorUsuariosAgro';
import CombustivelHerbicidasPage from '../Combustivel/CombustivelHerbicidasPage';
import ModalGerarRequisicao from '../Combustivel/ModalGerarRequisicao';
import {
  listarTanques,
  listarEntradas,
  listarAbastecimentosCaminhoes,
  listarAplicacoesHerbicidas,
  listarRequisicoesFrota,
  validarRequisicaoFrota,
  marcarRequisicaoUtilizada,
} from '../../services/combustivelHerbicidasService';
import './jsaAgro.css';

const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

function criarEstadoInicialForm(topico, registroEdicao = null) {
  const base = {};
  (topico?.campos || []).forEach((campo) => {
    if (registroEdicao && registroEdicao[campo.name] !== undefined) {
      base[campo.name] = registroEdicao[campo.name];
    } else if (campo.defaultValue !== undefined) {
      base[campo.name] = campo.defaultValue;
    } else if (campo.type === 'date') {
      base[campo.name] = new Date().toISOString().slice(0, 10);
    } else if (campo.type === 'select' && Array.isArray(campo.options) && campo.options.length > 0) {
      base[campo.name] = campo.options[0];
    } else {
      base[campo.name] = '';
    }
  });
  return base;
}

export default function JsaAgroPage() {
  const navigate = useNavigate();
  const usuarioLogado = useMemo(() => getUser() || {}, []);
  const emailLogado = normalizarEmailAgro(usuarioLogado.email);
  const isAdm = useMemo(
    () =>
      isAdmin(usuarioLogado) ||
      String(usuarioLogado.role || '').toUpperCase() === 'ADMIN' ||
      emailLogado === 'jsa@jsa.com' ||
      emailLogado === 'josafa.santos.jss@gmail.com',
    [usuarioLogado, emailLogado]
  );

  const [registros, setRegistros] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [online, setOnline] = useState(true);
  const [buscaGlobal, setBuscaGlobal] = useState('');
  const [moduloFiltro, setModuloFiltro] = useState('todos');

  // Modo GESTOR e Usuários Ativos
  const [modoTela, setModoTela] = useState(isAdm ? 'gestor' : 'operacional'); // 'gestor' | 'operacional'
  const [usuariosCadastrados, setUsuariosCadastrados] = useState([]);
  const [meuPerfilServidor, setMeuPerfilServidor] = useState(null);
  const [carregandoUsuarios, setCarregandoUsuarios] = useState(false);
  const [modalUsuariosAberto, setModalUsuariosAberto] = useState(false);

  // Modal nativo do tópico aberto
  const [topicoAtivo, setTopicoAtivo] = useState(null); // { modulo, topico }
  const [modoModal, setModoModal] = useState('lista'); // 'lista' | 'form' | 'detalhe'
  const [abaAlmoxCombustivel, setAbaAlmoxCombustivel] = useState('almoxarifado'); // 'almoxarifado' | 'combustivel'
  const [resumoCombustivel, setResumoCombustivel] = useState({ totalLitros: 0, totalMovs: 0 });
  const [buscaModal, setBuscaModal] = useState('');
  const [registroEditando, setRegistroEditando] = useState(null);
  const [registroDetalhe, setRegistroDetalhe] = useState(null);
  const [formData, setFormData] = useState({});
  const [salvando, setSalvando] = useState(false);

  // Validação obrigatória de requisição para Manutenção e Saída de Abastecimento
  const [reqAgroInput, setReqAgroInput] = useState('');
  const [reqAgroValidada, setReqAgroValidada] = useState(null);
  const [reqAgroErro, setReqAgroErro] = useState('');
  const [modalGerarReqAgroAberto, setModalGerarReqAgroAberto] = useState(false);
  const [versaoReqsAgro, setVersaoReqsAgro] = useState(0);

  // Modal nativo de confirmação de exclusão (sem window.confirm)
  const [confirmExclusao, setConfirmExclusao] = useState(null);

  const carregarUsuarios = async () => {
    setCarregandoUsuarios(true);
    const lista = await listarUsuariosCadastradosAgro();
    setUsuariosCadastrados(lista || []);
    setCarregandoUsuarios(false);
  };

  const sincronizar = async (silencioso = false) => {
    setCarregando(true);
    const [res, perfilAtualizado] = await Promise.all([
      carregarDadosAgro(),
      buscarMeuPerfilAtualizadoAgro(),
    ]);
    setRegistros(res.itens || []);
    setOnline(Boolean(res.online));
    if (perfilAtualizado) {
      setMeuPerfilServidor(perfilAtualizado);
    }
    setCarregando(false);
    if (!silencioso) {
      toast.success(
        res.online || perfilAtualizado
          ? 'Dados e acessos do JSA-AGRO atualizados!'
          : 'Modo local ativo — dados carregados do dispositivo.'
      );
    }
  };

  const atualizarResumoCombustivel = () => {
    try {
      const filialUsuario =
        usuarioLogado.filial ||
        usuarioLogado.user_filial ||
        localStorage.getItem('usuario_filial') ||
        'Filial Particular';
      const tanques = listarTanques(filialUsuario) || [];
      const entradas = listarEntradas(filialUsuario) || [];
      const abast = listarAbastecimentosCaminhoes(filialUsuario) || [];
      const aplic = listarAplicacoesHerbicidas(filialUsuario) || [];
      const totalLitros = tanques.reduce((acc, t) => acc + toNum(t.nivelAtualLitros), 0);
      const totalMovs = entradas.length + abast.length + aplic.length;
      setResumoCombustivel({ totalLitros, totalMovs });
    } catch {}
  };

  useEffect(() => {
    sincronizar(true);
    atualizarResumoCombustivel();
    const onReqsUpdate = () => setVersaoReqsAgro((v) => v + 1);
    window.addEventListener('jsa:requisicoes_combustivel_atualizadas', onReqsUpdate);
    return () => window.removeEventListener('jsa:requisicoes_combustivel_atualizadas', onReqsUpdate);
  }, []);

  // Mapa de permissões por e-mail extraído dos registros + usuários do MySQL + cache local
  const permissoesMap = useMemo(
    () => extrairMapaPermissoesAgro(registros, usuariosCadastrados),
    [registros, usuariosCadastrados]
  );

  // Verifica permissões do usuário logado (combina MySQL /users/:id, getUser() e /api/agro)
  const minhaPermissao = useMemo(() => {
    const doPerfilServidor = extrairPermissoesAgroDeUser(meuPerfilServidor);
    const doUsuarioLocal = extrairPermissoesAgroDeUser(usuarioLogado);
    const doMapa = permissoesMap[emailLogado] || null;

    if (meuPerfilServidor) {
      const topicosServidor = doPerfilServidor.topicos || [];
      const topicosMapa = online && Array.isArray(doMapa?.topicos) ? doMapa.topicos : [];
      return {
        isGestor: doPerfilServidor.isGestor || (online && Boolean(doMapa?.isGestor)),
        topicos:
          topicosServidor.length > 0
            ? topicosServidor
            : topicosMapa,
      };
    }
    if (doUsuarioLocal.temConfiguracao) return doUsuarioLocal;
    if (doMapa) return doMapa;
    return null;
  }, [meuPerfilServidor, usuarioLogado, permissoesMap, emailLogado, online]);
  const podeUsarModoGestor = isAdm || Boolean(minhaPermissao?.isGestor);

  useEffect(() => {
    if (podeUsarModoGestor) {
      carregarUsuarios();
    } else if (modoTela === 'gestor') {
      setModoTela('operacional');
    }
  }, [podeUsarModoGestor]);

  // Lista de IDs de tópicos liberados para o usuário logado
  const topicosPermitidosSet = useMemo(() => {
    if (isAdm || (podeUsarModoGestor && modoTela === 'gestor')) {
      return new Set(ALL_AGRO_TOPICS.map((t) => t.id));
    }
    const lista = Array.isArray(minhaPermissao?.topicos) ? minhaPermissao.topicos : [];
    return new Set(lista);
  }, [isAdm, podeUsarModoGestor, modoTela, minhaPermissao]);

  // Registros operacionais (exclui registros internos de permissões)
  const registrosOperacionais = useMemo(
    () => registros.filter((r) => r.subtopico !== 'permissoes_usuario'),
    [registros]
  );

  // Agrupamento de registros por subtopico
  const registrosPorTopico = useMemo(() => {
    const mapa = {};
    registrosOperacionais.forEach((r) => {
      const k = r.subtopico || 'geral';
      if (!mapa[k]) mapa[k] = [];
      mapa[k].push(r);
    });
    return mapa;
  }, [registrosOperacionais]);

  // Estatísticas para o container "Usuários Ativos" (Modo Gestor — apenas Filial Particular com acesso JSA-AGRO)
  const statsUsuarios = useMemo(() => {
    const elegiveis = (usuariosCadastrados || []).filter((u) => isUsuarioElegivelListaAgro(u));
    const ativos = elegiveis.filter(
      (u) => u.active !== false && u.ativo !== false && u.status !== 'inativo' && !u.blocked
    );
    const comTopicos = ativos.filter((u) => {
      const em = normalizarEmailAgro(u.email);
      return (permissoesMap[em]?.topicos?.length || 0) > 0;
    });
    return {
      totalCadastrados: elegiveis.length,
      totalAtivos: ativos.length,
      totalComAcesso: comTopicos.length,
    };
  }, [usuariosCadastrados, permissoesMap]);

  // Quantidade de usuários com acesso a cada tópico (exibido no Modo Gestor)
  const usuariosPorTopico = useMemo(() => {
    const contagem = {};
    Object.values(permissoesMap).forEach((entry) => {
      (entry?.topicos || []).forEach((tid) => {
        contagem[tid] = (contagem[tid] || 0) + 1;
      });
    });
    return contagem;
  }, [permissoesMap]);

  // KPIs executivos no topo
  const kpis = useMemo(() => {
    const talhoes = registrosPorTopico.propriedades_talhoes || [];
    const colheitas = registrosPorTopico.apontamento_colheita || [];
    const silos = registrosPorTopico.estoque_graos_silos || [];
    const contratos = registrosPorTopico.contratos_venda_fixacao || [];
    const custos = registrosPorTopico.custo_real_producao || [];

    const areaTotalHa = talhoes.reduce((acc, i) => acc + toNum(i.areaHa), 0);
    const sacasColhidas = colheitas.reduce((acc, i) => acc + toNum(i.pesoColhidoKg) / 60, 0);
    const estoqueSilosSc = silos.reduce((acc, i) => acc + toNum(i.saldoAtualSc), 0);
    const receitaContratos = contratos.reduce(
      (acc, i) => acc + toNum(i.volumeSc) * toNum(i.precoSc),
      0
    );
    const custoTotalReal = custos.reduce(
      (acc, i) =>
        acc + toNum(i.custoInsumos) + toNum(i.custoOperacional) + toNum(i.custoFixoOutros),
      0
    );

    return {
      areaTotalHa,
      sacasColhidas,
      estoqueSilosSc,
      receitaContratos,
      custoTotalReal,
      totalRegistros: registrosOperacionais.length,
    };
  }, [registrosOperacionais, registrosPorTopico]);

  // Pilares disponíveis conforme permissões do usuário
  const modulosPermitidos = useMemo(() => {
    return AGRO_MODULES.map((m) => ({
      ...m,
      topicos: m.topicos.filter((t) => topicosPermitidosSet.has(t.id)),
    })).filter((m) => m.topicos.length > 0);
  }, [topicosPermitidosSet]);

  const totalTopicosDisponiveis = useMemo(
    () => modulosPermitidos.reduce((acc, m) => acc + m.topicos.length, 0),
    [modulosPermitidos]
  );

  // Módulos e tópicos filtrados pela busca e pills
  const modulosVisiveis = useMemo(() => {
    const termo = buscaGlobal.trim().toLowerCase();
    return modulosPermitidos
      .filter((m) => moduloFiltro === 'todos' || m.id === moduloFiltro)
      .map((m) => {
        if (!termo) return m;
        const matchMod = m.titulo.toLowerCase().includes(termo);
        const topicosFiltrados = matchMod
          ? m.topicos
          : m.topicos.filter(
              (t) =>
                t.titulo.toLowerCase().includes(termo) ||
                t.descricao.toLowerCase().includes(termo)
            );
        return { ...m, topicos: topicosFiltrados };
      })
      .filter((m) => m.topicos.length > 0);
  }, [modulosPermitidos, buscaGlobal, moduloFiltro]);

  // Abertura do Modal Nativo de um tópico
  const abrirTopico = (modulo, topico) => {
    if (!topicosPermitidosSet.has(topico.id)) {
      toast.warning('Você não possui permissão para acessar este tópico.');
      return;
    }
    setTopicoAtivo({ modulo, topico });
    setModoModal('lista');
    setAbaAlmoxCombustivel('almoxarifado');
    setBuscaModal('');
    setRegistroEditando(null);
    setRegistroDetalhe(null);
  };

  const fecharModalTopico = () => {
    if (topicoAtivo?.topico?.id === 'almoxarifado_combustivel') {
      atualizarResumoCombustivel();
    }
    setTopicoAtivo(null);
    setModoModal('lista');
    setAbaAlmoxCombustivel('almoxarifado');
    setRegistroEditando(null);
    setRegistroDetalhe(null);
  };

  const iniciarNovoRegistro = () => {
    if (!topicoAtivo) return;
    setRegistroEditando(null);
    setFormData(criarEstadoInicialForm(topicoAtivo.topico, null));
    setReqAgroInput('');
    setReqAgroValidada(null);
    setReqAgroErro('');
    setModoModal('form');
  };

  const iniciarEdicao = (item) => {
    if (!topicoAtivo) return;
    setRegistroEditando(item);
    setFormData(criarEstadoInicialForm(topicoAtivo.topico, item));
    setReqAgroInput(item.requisicaoNumero || item.nfCompra || '');
    setReqAgroValidada(item.requisicaoNumero ? { numero: item.requisicaoNumero } : null);
    setReqAgroErro('');
    setModoModal('form');
  };

  // Determina se o formulário atual exige validação de requisição
  const exigeRequisicaoNoForm = useMemo(() => {
    if (!topicoAtivo || registroEditando) return false;
    if (topicoAtivo.topico.id === 'oficina_manutencao') return true;
    if (
      topicoAtivo.topico.id === 'almoxarifado_combustivel' &&
      String(formData.tipoMov || '').toLowerCase().includes('abastecimento')
    ) {
      return true;
    }
    return false;
  }, [topicoAtivo, registroEditando, formData.tipoMov]);

  const tiposReqPermitidosNoForm = useMemo(() => {
    if (topicoAtivo?.topico?.id === 'oficina_manutencao') {
      return ['manutencao', 'troca_oleo'];
    }
    return ['abastecimento', 'manutencao', 'troca_oleo'];
  }, [topicoAtivo]);

  const requisicoesAbertasParaForm = useMemo(() => {
    if (!exigeRequisicaoNoForm) return [];
    return (listarRequisicoesFrota('todas') || []).filter(
      (r) =>
        tiposReqPermitidosNoForm.includes(String(r.tipo || '').toLowerCase()) &&
        String(r.status || 'ABERTA').toUpperCase() !== 'UTILIZADA'
    );
  }, [exigeRequisicaoNoForm, tiposReqPermitidosNoForm, versaoReqsAgro]);

  const validarRequisicaoNoFormAgro = (numero) => {
    const check = validarRequisicaoFrota(numero, tiposReqPermitidosNoForm);
    if (!check.valida) {
      setReqAgroValidada(null);
      setReqAgroErro(check.erro);
      toast.warn(`⚠️ ${check.erro}`);
      return null;
    }
    const r = check.requisicao;
    setReqAgroValidada(r);
    setReqAgroInput(r.numero);
    setReqAgroErro('');

    // Auto-preenchimento inteligente conforme dados da requisição
    if (topicoAtivo?.topico?.id === 'oficina_manutencao') {
      setFormData((prev) => ({
        ...prev,
        maquina: prev.maquina || [r.modeloVeiculo, r.placa].filter(Boolean).join(' - '),
        horimetro: prev.horimetro || (r.km ? String(r.km) : ''),
        servicoExecutado:
          prev.servicoExecutado ||
          r.descricaoServico ||
          (r.tipo === 'troca_oleo' ? `Troca de óleo ${r.tipoOleo || ''}` : ''),
      }));
    } else if (topicoAtivo?.topico?.id === 'almoxarifado_combustivel') {
      setFormData((prev) => ({
        ...prev,
        item: prev.item || r.tipoCombustivel || r.tipoTitulo || '',
        quantidade: prev.quantidade || (r.litros ? String(r.litros) : ''),
        maquinaDestino: prev.maquinaDestino || [r.modeloVeiculo, r.placa].filter(Boolean).join(' - '),
        responsavel: prev.responsavel || r.motorista || '',
        nfCompra: r.numero,
      }));
    }
    toast.success(`✅ Requisição ${r.numero} validada com sucesso!`);
    return r;
  };

  const abrirDetalhes = (item) => {
    setRegistroDetalhe(item);
    setModoModal('detalhe');
  };

  const handleSalvarForm = async (e) => {
    e.preventDefault();
    if (!topicoAtivo) return;
    const { modulo, topico } = topicoAtivo;

    for (const campo of topico.campos) {
      if (campo.required && !String(formData[campo.name] ?? '').trim()) {
        toast.warning(`Preencha o campo obrigatório: ${campo.label}`);
        return;
      }
    }

    // Validação obrigatória de Requisição em Oficina/Manutenção e Saída de Abastecimento
    let reqConfirmada = null;
    if (exigeRequisicaoNoForm) {
      const check = validarRequisicaoFrota(
        reqAgroValidada?.numero || reqAgroInput,
        tiposReqPermitidosNoForm
      );
      if (!check.valida) {
        setReqAgroValidada(null);
        setReqAgroErro(check.erro);
        toast.warning(`⚠️ ${check.erro}`);
        return;
      }
      reqConfirmada = check.requisicao;
    }

    setSalvando(true);
    const payload = {
      ...(registroEditando || {}),
      ...formData,
      ...(reqConfirmada ? { requisicaoNumero: reqConfirmada.numero } : {}),
      modulo: modulo.id,
      subtopico: topico.id,
    };

    const res = await salvarRegistroAgro(payload);
    if (reqConfirmada) {
      marcarRequisicaoUtilizada(reqConfirmada.numero, {
        origem: `JSA-AGRO • ${topico.titulo}`,
        registroId: res.item.id,
      });
    }
    setRegistros((prev) => {
      const existe = prev.some((i) => i.id === res.item.id);
      return existe
        ? prev.map((i) => (i.id === res.item.id ? res.item : i))
        : [res.item, ...prev];
    });
    setSalvando(false);
    setModoModal('lista');
    setRegistroEditando(null);
    toast.success(
      registroEditando
        ? `Registro atualizado em "${topico.titulo}"!`
        : `Novo registro salvo em "${topico.titulo}"!`
    );
  };

  const confirmarExcluirRegistro = async () => {
    if (!confirmExclusao) return;
    const alvo = confirmExclusao;
    setConfirmExclusao(null);
    await excluirRegistroAgro(alvo.id);
    setRegistros((prev) => prev.filter((i) => i.id !== alvo.id));
    if (registroDetalhe?.id === alvo.id) {
      setRegistroDetalhe(null);
      setModoModal('lista');
    }
    toast.info('Registro excluído com sucesso.');
  };

  const handlePermissoesSalvas = (registroSalvo) => {
    if (registroSalvo) {
      setRegistros((prev) => {
        const existe = prev.some((i) => i.id === registroSalvo.id);
        return existe
          ? prev.map((i) => (i.id === registroSalvo.id ? registroSalvo : i))
          : [registroSalvo, ...prev];
      });
    }
    carregarUsuarios();
  };

  // Registros filtrados dentro do modal aberto
  const itensModal = useMemo(() => {
    if (!topicoAtivo) return [];
    const lista = registrosPorTopico[topicoAtivo.topico.id] || [];
    const termo = buscaModal.trim().toLowerCase();
    if (!termo) return lista;
    return lista.filter((item) => JSON.stringify(item).toLowerCase().includes(termo));
  }, [topicoAtivo, registrosPorTopico, buscaModal]);

  const calculosAtuais = useMemo(() => {
    if (!topicoAtivo?.topico?.compute) return [];
    return topicoAtivo.topico.compute(formData) || [];
  }, [topicoAtivo, formData]);

  const usuarioPermitidoNaFilial = isAdm || isFilialParticularAgro(usuarioLogado);

  // Verifica se o usuário possui acesso liberado à tela de Combustível & Herbicidas
  const temAcessoCombustivel = useMemo(() => {
    if (isAdm) return true;
    const alvo = meuPerfilServidor || usuarioLogado;
    return canUserAccessScreen(alvo, 'combustivel', false);
  }, [isAdm, meuPerfilServidor, usuarioLogado]);

  const handleClicarCombustivelIntegrado = () => {
    if (temAcessoCombustivel) {
      fecharModalTopico();
      navigate('/combustivel');
      return;
    }
    setAbaAlmoxCombustivel('combustivel');
  };

  if (!usuarioPermitidoNaFilial) {
    return (
      <div className="jsa-agro-page">
        <div
          className="jsa-agro-empty"
          style={{ background: 'rgba(15, 23, 42, 0.9)', padding: '56px 24px', marginTop: '24px' }}
        >
          <div style={{ fontSize: '2.6rem', marginBottom: '12px' }}>🔒</div>
          <h2 style={{ margin: '0 0 8px', color: '#f8fafc', fontSize: '1.2rem' }}>
            Acesso Restrito — JSA-AGRO
          </h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>
            A tela <strong>JSA-AGRO</strong> está disponível exclusivamente para usuários cadastrados na{' '}
            <strong style={{ color: '#6ee7b7' }}>Filial Particular</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="jsa-agro-page">
      {/* Cabeçalho Executivo */}
      <div className="jsa-agro-header">
        <div className="jsa-agro-title-wrap">
          <div className="jsa-agro-badge-icon">🚜</div>
          <div>
            <h1 className="jsa-agro-title">
              JSA-AGRO • {modoTela === 'gestor' && podeUsarModoGestor ? 'Modo GESTOR' : 'Gestão Agrícola'}
            </h1>
            <p className="jsa-agro-subtitle">
              {modoTela === 'gestor' && podeUsarModoGestor
                ? 'Controle central de acessos por tópico, usuários ativos e operação completa dos 8 pilares'
                : `${totalTopicosDisponiveis} tópico(s) liberado(s) para ${usuarioLogado.name || usuarioLogado.nome || usuarioLogado.email || 'seu usuário'}`}
            </p>
          </div>
        </div>

        <div className="jsa-agro-header-actions">
          {podeUsarModoGestor && (
            <div className="jsa-agro-mode-switcher">
              <button
                type="button"
                className={`jsa-agro-mode-btn gestor ${modoTela === 'gestor' ? 'active' : ''}`}
                onClick={() => setModoTela('gestor')}
              >
                👨‍💼 Modo Gestor
              </button>
              <button
                type="button"
                className={`jsa-agro-mode-btn ${modoTela === 'operacional' ? 'active' : ''}`}
                onClick={() => setModoTela('operacional')}
              >
                🚜 Modo Operacional
              </button>
            </div>
          )}

          <span
            style={{
              fontSize: '0.78rem',
              fontWeight: 800,
              padding: '7px 12px',
              borderRadius: '999px',
              background: online ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
              border: `1px solid ${online ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
              color: online ? '#6ee7b7' : '#fcd34d',
            }}
          >
            {online ? '🟢 Sincronizado' : '🟡 Cache Local'}
          </span>

          <button
            type="button"
            className="jsa-agro-btn-sync"
            onClick={() => {
              sincronizar(false);
              if (podeUsarModoGestor) carregarUsuarios();
            }}
            disabled={carregando}
          >
            🔄 {carregando ? 'Atualizando...' : 'Atualizar Dados'}
          </button>
        </div>
      </div>

      {/* =====================================================================
          PAINEL DO MODO GESTOR — CONTAINER "USUÁRIOS ATIVOS"
      ===================================================================== */}
      {podeUsarModoGestor && modoTela === 'gestor' && (
        <section className="jsa-agro-gestor-panel">
          <div className="jsa-agro-gestor-panel-head">
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#fde047' }}>
                👨‍💼 Controle de Acessos do Gestor JSA-AGRO
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#cbd5e1' }}>
                Gerencie exatamente quais dos 29 tópicos cada usuário cadastrado pode visualizar e operar.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="jsa-agro-usuarios-ativos-card"
            onClick={() => {
              if (usuariosCadastrados.length === 0) carregarUsuarios();
              setModalUsuariosAberto(true);
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'rgba(245, 158, 11, 0.18)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.5rem',
                  flexShrink: 0,
                }}
              >
                👥
              </div>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 900, color: '#f8fafc' }}>
                  Usuários Ativos
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '2px' }}>
                  {statsUsuarios.totalAtivos} ativo(s) de {statsUsuarios.totalCadastrados} cadastrado(s) •{' '}
                  <strong style={{ color: '#6ee7b7' }}>
                    {statsUsuarios.totalComAcesso} com tópicos liberados
                  </strong>
                </div>
              </div>
            </div>
            <span style={{ color: '#fbbf24', fontWeight: 900, fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
              Gerenciar →
            </span>
          </button>
        </section>
      )}

      {/* KPIs Consolidados — exibidos apenas quando há tópicos liberados */}
      {totalTopicosDisponiveis > 0 && (
        <div className="jsa-agro-kpis">
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Área Cadastrada</span>
            <span className="jsa-agro-kpi-value" style={{ color: '#34d399' }}>
              {fmtNum(kpis.areaTotalHa, 1)} ha
            </span>
          </div>
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Colheita Apontada</span>
            <span className="jsa-agro-kpi-value" style={{ color: '#fbbf24' }}>
              {fmtNum(kpis.sacasColhidas, 0)} sc
            </span>
          </div>
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Estoque em Silos</span>
            <span className="jsa-agro-kpi-value" style={{ color: '#a78bfa' }}>
              {fmtNum(kpis.estoqueSilosSc, 0)} sc
            </span>
          </div>
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Contratos de Venda</span>
            <span className="jsa-agro-kpi-value" style={{ color: '#38bdf8' }}>
              {fmtBRL(kpis.receitaContratos)}
            </span>
          </div>
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Custo Real Apurado</span>
            <span className="jsa-agro-kpi-value" style={{ color: '#f472b6' }}>
              {fmtBRL(kpis.custoTotalReal)}
            </span>
          </div>
          <div className="jsa-agro-kpi-card">
            <span className="jsa-agro-kpi-label">Total de Lançamentos</span>
            <span className="jsa-agro-kpi-value">{kpis.totalRegistros}</span>
          </div>
        </div>
      )}

      {/* Se o usuário não tiver nenhum tópico liberado pelo Gestor */}
      {totalTopicosDisponiveis === 0 ? (
        <div className="jsa-agro-empty" style={{ background: 'rgba(15, 23, 42, 0.85)', padding: '56px 24px' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔒</div>
          <h3 style={{ margin: '0 0 8px', color: '#f8fafc', fontSize: '1.15rem', fontWeight: 800 }}>
            Aguardando Validação da Gestão
          </h3>
          <p style={{ margin: 0, fontSize: '0.95rem', color: '#cbd5e1', maxWidth: '560px', marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.55 }}>
            No momento, você não possui nenhum acesso liberado, aguarde até que a Gestão te valide.
          </p>
        </div>
      ) : (
        <>
          {/* Busca e Filtro por Pilar */}
          <div className="jsa-agro-toolbar">
            <input
              type="text"
              className="jsa-agro-search"
              placeholder="🔍 Buscar módulo ou tópico (ex: Talhões, Calagem, Pulverização, Romaneio, Silos, LCDPR, Arrendamento...)"
              value={buscaGlobal}
              onChange={(e) => setBuscaGlobal(e.target.value)}
            />
            <div className="jsa-agro-pills">
              <button
                type="button"
                className={`jsa-agro-pill ${moduloFiltro === 'todos' ? 'active' : ''}`}
                onClick={() => setModuloFiltro('todos')}
              >
                🌿 Todos os Pilares ({totalTopicosDisponiveis})
              </button>
              {modulosPermitidos.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  className={`jsa-agro-pill ${moduloFiltro === mod.id ? 'active' : ''}`}
                  onClick={() => setModuloFiltro(mod.id)}
                >
                  <span>{mod.icone}</span>
                  <span>{mod.titulo}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Macro-Módulos e seus Containers Interativos Separados */}
          {modulosVisiveis.map((modulo) => {
            const totalNoModulo = modulo.topicos.reduce(
              (acc, t) => acc + (registrosPorTopico[t.id]?.length || 0),
              0
            );

            return (
              <section key={modulo.id} className="jsa-agro-module-section">
                <div className="jsa-agro-module-head">
                  <div className="jsa-agro-module-title-row">
                    <div
                      className="jsa-agro-module-icon"
                      style={{
                        background: `${modulo.cor}22`,
                        border: `1px solid ${modulo.cor}55`,
                      }}
                    >
                      {modulo.icone}
                    </div>
                    <div>
                      <h2 className="jsa-agro-module-title">{modulo.titulo}</h2>
                      <p className="jsa-agro-module-sub">{modulo.subtitulo}</p>
                    </div>
                  </div>
                  <span className="jsa-agro-module-count">
                    {modulo.topicos.length} tópico(s) • {totalNoModulo} registro(s)
                  </span>
                </div>

                <div className="jsa-agro-topics-grid">
                  {modulo.topicos.map((topico) => {
                    const listaTopico = registrosPorTopico[topico.id] || [];
                    const isAlmoxComb = topico.id === 'almoxarifado_combustivel';
                    const metricaTexto = isAlmoxComb && (resumoCombustivel.totalLitros > 0 || resumoCombustivel.totalMovs > 0)
                      ? `${fmtNum(resumoCombustivel.totalLitros, 0)} L • ${listaTopico.length + resumoCombustivel.totalMovs} mov.`
                      : topico.metrica
                      ? topico.metrica(listaTopico)
                      : `${listaTopico.length} reg.`;
                    const qtdUsuariosTopico = usuariosPorTopico[topico.id] || 0;

                    return (
                      <button
                        key={topico.id}
                        type="button"
                        className="jsa-agro-topic-card"
                        style={{ '--agro-accent': modulo.cor }}
                        onClick={() => abrirTopico(modulo, topico)}
                      >
                        <div>
                          <div className="jsa-agro-topic-top">
                            <span className="jsa-agro-topic-icon">{topico.icone}</span>
                            <span
                              className="jsa-agro-topic-badge"
                              style={{
                                background: `${modulo.cor}1f`,
                                borderColor: `${modulo.cor}55`,
                                color: '#f8fafc',
                              }}
                            >
                              {metricaTexto}
                            </span>
                          </div>
                          <h3 className="jsa-agro-topic-name">{topico.titulo}</h3>
                          <p className="jsa-agro-topic-desc">
                            {topico.descricao}
                            {isAlmoxComb && (
                              <span style={{ display: 'block', marginTop: '4px', color: '#fbbf24', fontWeight: 700 }}>
                                🔗 Integrado nativamente com Controle de Combustível &amp; Herbicidas
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="jsa-agro-topic-footer">
                          <span className="jsa-agro-topic-count">
                            {isAlmoxComb
                              ? `${listaTopico.length + resumoCombustivel.totalMovs} lançamento(s)`
                              : `${listaTopico.length} lançamento(s)`}
                            {podeUsarModoGestor && modoTela === 'gestor' && (
                              <span style={{ color: '#fbbf24', marginLeft: '6px' }}>
                                • 👤 {qtdUsuariosTopico}
                              </span>
                            )}
                          </span>
                          <span className="jsa-agro-topic-open">Abrir painel →</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      )}

      {/* =====================================================================
          MODAIS NATIVOS DO MODO GESTOR (USUÁRIOS ATIVOS -> SELEÇÃO DE TÓPICOS)
      ===================================================================== */}
      <ModalGestorUsuariosAgro
        isOpen={modalUsuariosAberto}
        onClose={() => setModalUsuariosAberto(false)}
        usuarios={usuariosCadastrados}
        carregandoUsuarios={carregandoUsuarios}
        permissoesMap={permissoesMap}
        onRecarregarUsuarios={carregarUsuarios}
        onPermissoesSalvas={handlePermissoesSalvas}
      />

      {/* =====================================================================
          MODAL NATIVO DO TÓPICO (CRUD COMPLETO + CÁLCULOS EM TEMPO REAL)
      ===================================================================== */}
      {topicoAtivo && (
        <div
          className="jsa-agro-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharModalTopico();
          }}
        >
          <div
            className="jsa-agro-modal-box"
            style={
              topicoAtivo.topico.id === 'almoxarifado_combustivel' &&
              abaAlmoxCombustivel === 'combustivel'
                ? { maxWidth: '96vw', width: '96vw', maxHeight: '94vh' }
                : undefined
            }
          >
            <div className="jsa-agro-modal-header">
              <div>
                <h2 className="jsa-agro-modal-title">
                  <span>{topicoAtivo.topico.icone}</span>
                  <span>{topicoAtivo.topico.titulo}</span>
                </h2>
                <p className="jsa-agro-modal-sub">
                  {topicoAtivo.modulo.titulo} — {topicoAtivo.topico.descricao}
                </p>
              </div>
              <button
                type="button"
                className="jsa-agro-modal-close"
                onClick={fecharModalTopico}
                title="Fechar modal"
              >
                ✕
              </button>
            </div>

            {/* Seletor nativo integrado: Almoxarifado vs. Tela Combustível & Herbicidas */}
            {topicoAtivo.topico.id === 'almoxarifado_combustivel' && (
              <div className="jsa-agro-integrated-tabs">
                <button
                  type="button"
                  className={`jsa-agro-integrated-tab ${
                    abaAlmoxCombustivel === 'almoxarifado' ? 'active' : ''
                  }`}
                  onClick={() => setAbaAlmoxCombustivel('almoxarifado')}
                >
                  📦 Almoxarifado (Peças e Materiais)
                </button>
                <button
                  type="button"
                  className={`jsa-agro-integrated-tab combustivel ${
                    abaAlmoxCombustivel === 'combustivel' ? 'active' : ''
                  }`}
                  onClick={handleClicarCombustivelIntegrado}
                >
                  ⛽ Combustível &amp; Herbicidas {temAcessoCombustivel ? '↗' : '🔒'}
                </button>
              </div>
            )}

            <div className="jsa-agro-modal-body">
              {/* BLOQUEIO OU TELA DE COMBUSTÍVEL & HERBICIDAS */}
              {topicoAtivo.topico.id === 'almoxarifado_combustivel' &&
              abaAlmoxCombustivel === 'combustivel' ? (
                temAcessoCombustivel ? (
                  <CombustivelHerbicidasPage
                    embeddedInAgro
                    onDadosAlterados={atualizarResumoCombustivel}
                  />
                ) : (
                  <div
                    className="jsa-agro-empty"
                    style={{
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1.5px solid rgba(239, 68, 68, 0.4)',
                      padding: '48px 24px',
                    }}
                  >
                    <div style={{ fontSize: '2.6rem', marginBottom: '12px' }}>🔒</div>
                    <h3 style={{ margin: '0 0 8px', color: '#fca5a5', fontSize: '1.15rem', fontWeight: 900 }}>
                      Acesso Bloqueado — Combustível &amp; Herbicidas
                    </h3>
                    <p
                      style={{
                        margin: '0 auto 18px',
                        fontSize: '0.9rem',
                        color: '#cbd5e1',
                        maxWidth: '520px',
                        lineHeight: 1.55,
                      }}
                    >
                      Seu usuário não possui permissão liberada para acessar a tela de{' '}
                      <strong>Combustível &amp; Herbicidas</strong>. Solicite a liberação ao Administrador.
                    </p>
                    <button
                      type="button"
                      className="jsa-agro-btn-secondary"
                      onClick={() => setAbaAlmoxCombustivel('almoxarifado')}
                    >
                      ← Voltar para Almoxarifado
                    </button>
                  </div>
                )
              ) : (
                <>
              {/* MODO LISTA */}
              {modoModal === 'lista' && (
                <>
                  <div className="jsa-agro-modal-actions-bar">
                    <input
                      type="text"
                      className="jsa-agro-search"
                      style={{ flex: 1, minWidth: '220px', padding: '9px 14px' }}
                      placeholder={`🔎 Filtrar registros em ${topicoAtivo.topico.titulo}...`}
                      value={buscaModal}
                      onChange={(e) => setBuscaModal(e.target.value)}
                    />
                    <button
                      type="button"
                      className="jsa-agro-btn-primary"
                      onClick={iniciarNovoRegistro}
                    >
                      ➕ Novo Registro
                    </button>
                  </div>

                  {itensModal.length === 0 ? (
                    <div className="jsa-agro-empty">
                      <div style={{ fontSize: '2rem', marginBottom: '8px' }}>
                        {topicoAtivo.topico.icone}
                      </div>
                      <div style={{ fontWeight: 800, color: '#e2e8f0', marginBottom: '4px' }}>
                        Nenhum registro cadastrado ainda
                      </div>
                      <div style={{ fontSize: '0.82rem', marginBottom: '14px' }}>
                        Clique em &quot;Novo Registro&quot; para lançar o primeiro item em{' '}
                        {topicoAtivo.topico.titulo}.
                      </div>
                      <button
                        type="button"
                        className="jsa-agro-btn-primary"
                        onClick={iniciarNovoRegistro}
                      >
                        ➕ Cadastrar Agora
                      </button>
                    </div>
                  ) : (
                    <div className="jsa-agro-records-list">
                      {itensModal.map((item) => {
                        const tituloPrincipal =
                          item[topicoAtivo.topico.tituloCampo] || 'Registro sem título';
                        const subtitulos = (topicoAtivo.topico.subtituloCampos || [])
                          .map((c) => item[c])
                          .filter(Boolean);
                        const calcs = topicoAtivo.topico.compute
                          ? topicoAtivo.topico.compute(item)
                          : [];

                        return (
                          <div key={item.id} className="jsa-agro-record-card">
                            <div className="jsa-agro-record-info">
                              <div className="jsa-agro-record-title">{tituloPrincipal}</div>
                              {subtitulos.length > 0 && (
                                <div className="jsa-agro-record-meta">
                                  {subtitulos.map((s, idx) => (
                                    <span key={idx}>• {s}</span>
                                  ))}
                                </div>
                              )}
                              <div className="jsa-agro-record-chips">
                                {topicoAtivo.topico.campos
                                  .filter(
                                    (c) =>
                                      c.name !== topicoAtivo.topico.tituloCampo &&
                                      c.type !== 'textarea' &&
                                      item[c.name] !== undefined &&
                                      String(item[c.name]).trim() !== ''
                                  )
                                  .slice(0, 5)
                                  .map((c) => (
                                    <span key={c.name} className="jsa-agro-chip">
                                      <strong>{c.label.split('(')[0].trim()}:</strong>{' '}
                                      {item[c.name]}
                                    </span>
                                  ))}
                                {calcs.map((calc, idx) => (
                                  <span key={`c-${idx}`} className="jsa-agro-chip calc">
                                    {calc.label}: {calc.valor}
                                  </span>
                                ))}
                              </div>
                              <div
                                style={{
                                  marginTop: '8px',
                                  fontSize: '0.7rem',
                                  color: '#64748b',
                                }}
                              >
                                👤 {item.usuarioNome || 'Usuário'} • 🏢 {item.filial || 'Fazendas'}
                              </div>
                            </div>

                            <div className="jsa-agro-record-actions">
                              <button
                                type="button"
                                className="jsa-agro-btn-secondary"
                                onClick={() => abrirDetalhes(item)}
                                title="Ver ficha completa"
                              >
                                👁️ Ver
                              </button>
                              <button
                                type="button"
                                className="jsa-agro-btn-secondary"
                                onClick={() => iniciarEdicao(item)}
                                title="Editar registro"
                              >
                                ✏️ Editar
                              </button>
                              <button
                                type="button"
                                className="jsa-agro-btn-danger"
                                onClick={() => setConfirmExclusao(item)}
                                title="Excluir registro"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* MODO FORMULÁRIO (NOVO / EDITAR) */}
              {modoModal === 'form' && (
                <form onSubmit={handleSalvarForm}>
                  <div className="jsa-agro-modal-actions-bar">
                    <div style={{ fontWeight: 800, color: '#6ee7b7', fontSize: '0.95rem' }}>
                      {registroEditando ? '✏️ Editando Registro' : '➕ Novo Registro'}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {exigeRequisicaoNoForm && (
                        <button
                          type="button"
                          className="jsa-agro-btn-secondary"
                          style={{ borderColor: 'rgba(245, 158, 11, 0.5)', color: '#fcd34d' }}
                          onClick={() => setModalGerarReqAgroAberto(true)}
                        >
                          📋 Emitir Nova Requisição
                        </button>
                      )}
                      <button
                        type="button"
                        className="jsa-agro-btn-secondary"
                        onClick={() => {
                          setModoModal('lista');
                          setRegistroEditando(null);
                        }}
                      >
                        ← Voltar à Lista
                      </button>
                    </div>
                  </div>

                  {/* Bloco de Validação Obrigatória de Requisição (Manutenção / Abastecimento) */}
                  {exigeRequisicaoNoForm && (
                    <div
                      style={{
                        background: reqAgroValidada
                          ? 'rgba(16, 185, 129, 0.1)'
                          : 'rgba(245, 158, 11, 0.1)',
                        border: `1.5px solid ${
                          reqAgroValidada ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)'
                        }`,
                        borderRadius: '11px',
                        padding: '12px 14px',
                        marginBottom: '16px',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 800,
                          color: reqAgroValidada ? '#6ee7b7' : '#fbbf24',
                          marginBottom: '8px',
                        }}
                      >
                        🔐 Validação Obrigatória de Requisição (
                        {topicoAtivo.topico.id === 'oficina_manutencao'
                          ? 'Manutenção / Troca de Óleo'
                          : 'Abastecimento / Consumo'}
                        ) *
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {requisicoesAbertasParaForm.length > 0 && (
                          <select
                            value={reqAgroValidada?.numero || ''}
                            onChange={(e) => {
                              if (e.target.value) validarRequisicaoNoFormAgro(e.target.value);
                            }}
                            style={{
                              flex: 1,
                              minWidth: '210px',
                              padding: '9px 11px',
                              borderRadius: '8px',
                              background: '#0f172a',
                              border: '1px solid rgba(148, 163, 184, 0.3)',
                              color: '#f8fafc',
                              fontSize: '0.82rem',
                            }}
                          >
                            <option value="">
                              -- Selecionar requisição aberta ({requisicoesAbertasParaForm.length}) --
                            </option>
                            {requisicoesAbertasParaForm.map((r) => (
                              <option key={r.id || r.numero} value={r.numero}>
                                {r.numero} • {r.tipoTitulo || r.tipo} • {r.placa || r.modeloVeiculo || 'Frota'}
                              </option>
                            ))}
                          </select>
                        )}
                        <input
                          type="text"
                          placeholder="Protocolo (ex: REQ-2026-0001)"
                          value={reqAgroInput}
                          onChange={(e) => {
                            setReqAgroInput(e.target.value.toUpperCase());
                            setReqAgroValidada(null);
                            setReqAgroErro('');
                          }}
                          style={{
                            flex: 1,
                            minWidth: '185px',
                            padding: '9px 11px',
                            borderRadius: '8px',
                            background: '#0f172a',
                            border: '1px solid rgba(148, 163, 184, 0.3)',
                            color: '#f8fafc',
                            fontSize: '0.82rem',
                          }}
                        />
                        <button
                          type="button"
                          className="jsa-agro-btn-primary"
                          style={{ padding: '9px 14px' }}
                          onClick={() => validarRequisicaoNoFormAgro(reqAgroInput)}
                        >
                          🔍 Validar
                        </button>
                      </div>
                      {reqAgroValidada && (
                        <div style={{ marginTop: '8px', fontSize: '0.78rem', color: '#6ee7b7', fontWeight: 700 }}>
                          ✅ Requisição {reqAgroValidada.numero} validada! Autorizada por:{' '}
                          {reqAgroValidada.autorizadoPor || 'Gestor'}
                        </div>
                      )}
                      {reqAgroErro && (
                        <div style={{ marginTop: '8px', fontSize: '0.78rem', color: '#fca5a5', fontWeight: 700 }}>
                          ❌ {reqAgroErro}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="jsa-agro-form-grid">
                    {topicoAtivo.topico.campos.map((campo) => (
                      <div
                        key={campo.name}
                        className={`jsa-agro-field ${campo.type === 'textarea' ? 'full' : ''}`}
                      >
                        <label>
                          {campo.label}
                          {campo.required ? ' *' : ''}
                        </label>
                        {campo.type === 'select' ? (
                          <select
                            value={formData[campo.name] ?? ''}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, [campo.name]: e.target.value }))
                            }
                            required={campo.required}
                          >
                            {(campo.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : campo.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            placeholder={campo.placeholder || ''}
                            value={formData[campo.name] ?? ''}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, [campo.name]: e.target.value }))
                            }
                          />
                        ) : (
                          <input
                            type={campo.type || 'text'}
                            step={campo.step}
                            placeholder={campo.placeholder || ''}
                            value={formData[campo.name] ?? ''}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, [campo.name]: e.target.value }))
                            }
                            required={campo.required}
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Painel de Cálculos Automáticos em Tempo Real */}
                  {calculosAtuais.length > 0 && (
                    <div className="jsa-agro-computed-box">
                      {calculosAtuais.map((c, idx) => (
                        <div key={idx} className="jsa-agro-computed-item">
                          <span className="jsa-agro-computed-label">{c.label}</span>
                          <span className="jsa-agro-computed-val">{c.valor}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: '10px',
                      marginTop: '20px',
                      paddingTop: '14px',
                      borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                    }}
                  >
                    <button
                      type="button"
                      className="jsa-agro-btn-secondary"
                      onClick={() => {
                        setModoModal('lista');
                        setRegistroEditando(null);
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="jsa-agro-btn-primary"
                      disabled={salvando}
                    >
                      {salvando ? 'Salvando...' : '💾 Salvar Registro'}
                    </button>
                  </div>
                </form>
              )}

              {/* MODO DETALHES COMPLETOS */}
              {modoModal === 'detalhe' && registroDetalhe && (
                <div>
                  <div className="jsa-agro-modal-actions-bar">
                    <div style={{ fontWeight: 900, fontSize: '1rem', color: '#f8fafc' }}>
                      📋 Ficha Completa do Registro
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="jsa-agro-btn-secondary"
                        onClick={() => iniciarEdicao(registroDetalhe)}
                      >
                        ✏️ Editar
                      </button>
                      <button
                        type="button"
                        className="jsa-agro-btn-danger"
                        onClick={() => setConfirmExclusao(registroDetalhe)}
                      >
                        🗑️ Excluir
                      </button>
                      <button
                        type="button"
                        className="jsa-agro-btn-secondary"
                        onClick={() => setModoModal('lista')}
                      >
                        ← Voltar
                      </button>
                    </div>
                  </div>

                  <div className="jsa-agro-form-grid">
                    {topicoAtivo.topico.campos.map((campo) => (
                      <div
                        key={campo.name}
                        className={`jsa-agro-kpi-card ${campo.type === 'textarea' ? 'full' : ''}`}
                        style={campo.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}
                      >
                        <span className="jsa-agro-kpi-label">{campo.label}</span>
                        <span style={{ fontSize: '0.92rem', color: '#f8fafc', fontWeight: 700 }}>
                          {String(registroDetalhe[campo.name] ?? '').trim() || '—'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {topicoAtivo.topico.compute &&
                    topicoAtivo.topico.compute(registroDetalhe).length > 0 && (
                      <div className="jsa-agro-computed-box">
                        {topicoAtivo.topico.compute(registroDetalhe).map((c, idx) => (
                          <div key={idx} className="jsa-agro-computed-item">
                            <span className="jsa-agro-computed-label">{c.label}</span>
                            <span className="jsa-agro-computed-val">{c.valor}</span>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL NATIVO PARA EMITIR REQUISIÇÃO DIRETAMENTE DO JSA-AGRO */}
      <ModalGerarRequisicao
        isOpen={modalGerarReqAgroAberto}
        onClose={() => {
          setModalGerarReqAgroAberto(false);
          setVersaoReqsAgro((v) => v + 1);
        }}
        filial={
          usuarioLogado.filial ||
          usuarioLogado.user_filial ||
          localStorage.getItem('usuario_filial') ||
          'Filial Particular'
        }
      />

      {/* =====================================================================
          MODAL NATIVO DE CONFIRMAÇÃO DE EXCLUSÃO (ZERO window.confirm)
      ===================================================================== */}
      {confirmExclusao && (
        <div
          className="jsa-agro-confirm-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmExclusao(null);
          }}
        >
          <div className="jsa-agro-confirm-box">
            <h3 style={{ margin: '0 0 8px', color: '#fca5a5', fontSize: '1.05rem' }}>
              ⚠️ Confirmar Exclusão
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
              Tem certeza que deseja excluir permanentemente o registro{' '}
              <strong style={{ color: '#ffffff' }}>
                {topicoAtivo
                  ? confirmExclusao[topicoAtivo.topico.tituloCampo] || confirmExclusao.id
                  : confirmExclusao.id}
              </strong>
              ? Esta ação não poderá ser desfeita.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="jsa-agro-btn-secondary"
                onClick={() => setConfirmExclusao(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="jsa-agro-btn-danger"
                onClick={confirmarExcluirRegistro}
              >
                🗑️ Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
