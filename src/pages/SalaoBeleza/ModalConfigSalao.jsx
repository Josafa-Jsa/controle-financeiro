// src/pages/SalaoBeleza/ModalConfigSalao.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  obterConfiguracaoSalao,
  salvarConfiguracaoSalao,
  listarUsuariosDoSistema,
  obterIdSalaoUsuario,
  listarMembrosCompletosDoSalao,
  adicionarUsuarioAoSalao,
  removerUsuarioDoSalao,
  salvarProfissional,
  listarServicos,
  salvarServico,
  excluirServico,
  restaurarServicosPadrao,
  SEGMENTOS_SALAO,
  aplicarPresetLashDesign,
  aplicarRamosAoCatalogoSalao,
  obterDiaVencimentoSalao,
  salvarDiaVencimentoSalao,
  gerarOuAtualizarFaturaAoDefinirDia,
  obterFaturaAtivaSalao,
  solicitarUpgradeModuloSalao,
  obterSolicitacaoUpgradeSalao,
  usuarioTemContainerSalaoCriado,
  listarCatalogoSaloes,
  obterRamosLiberadosSalao,
  liberarRecursoSolicitadoAdmin,
  obterSalaoAtivo,
  encontrarSalaoDoUsuario,
  SALAO_PADRAO_CRISTINA,
  notificarSincronizacaoSalao,
} from '../../services/salaoBelezaService';
import { api } from '../../api/client';
import { getUser } from '../../auth/auth';
import { FIXED_SCREEN_KEYS, canUserAccessScreen } from '../../services/permissionService';
import { formatarCPFouCNPJ } from '../../services/clientesService';
import ModalServicoSalao from './ModalServicoSalao';
import ModalConfirmacaoSalao from './ModalConfirmacaoSalao';
import ModalFaturaSalaoPix from './ModalFaturaSalaoPix';

export default function ModalConfigSalao({ isOpen, onClose, onSalvo, usuarioAtual = {}, ehAdmin = false, salaoAtivo = null }) {
  const [listaUsuarios, setListaUsuarios] = useState([]);
  const [usuarioSelecionadoId, setUsuarioSelecionadoId] = useState('');

  // Carrega lista de usuários para seleção do ADMIN
  // Regra: Exibir somente usuários cadastrados no salão beleza E que já tenham seu container de salão criado
  useEffect(() => {
    const todos = listarUsuariosDoSistema();
    const filtrados = todos.filter((u) => {
      const temAcesso = canUserAccessScreen(u, 'salao-beleza', u.role === 'ADMIN');
      const temContainer = usuarioTemContainerSalaoCriado(u);
      return temAcesso && temContainer;
    });

    setListaUsuarios(filtrados);
    if (ehAdmin) {
      let usuarioPadrao = null;
      if (salaoAtivo) {
        const membrosSalao = Array.isArray(salaoAtivo.membros)
          ? salaoAtivo.membros.map((m) => String(m).toLowerCase())
          : [];
        const respNorm = String(salaoAtivo.responsavel || '').toLowerCase().trim();
        usuarioPadrao = filtrados.find((u) => {
          const uKey = String(u.username || u.id || u.email || '').toLowerCase();
          const uNome = String(u.name || u.nome || '').toLowerCase().trim();
          return membrosSalao.includes(uKey) || (respNorm && uNome && (uNome.includes(respNorm) || respNorm.includes(uNome)));
        });
      }

      const existe = filtrados.some(
        (u) => String(u.id) === String(usuarioSelecionadoId) || String(u.username) === String(usuarioSelecionadoId)
      );
      if (usuarioPadrao && (!usuarioSelecionadoId || !existe)) {
        setUsuarioSelecionadoId(usuarioPadrao.id || usuarioPadrao.username);
      } else if (!existe && filtrados.length > 0) {
        setUsuarioSelecionadoId(filtrados[0].id || filtrados[0].username);
      } else if (filtrados.length === 0) {
        setUsuarioSelecionadoId('');
      }
    }
  }, [ehAdmin, isOpen, salaoAtivo]);

  // Usuário ativo no formulário
  const usuarioAlvo = ehAdmin
    ? listaUsuarios.find((u) => String(u.id) === String(usuarioSelecionadoId) || String(u.username) === String(usuarioSelecionadoId)) || usuarioAtual
    : usuarioAtual;

  const salaoIdAtivo = (ehAdmin && salaoAtivo?.id) ? salaoAtivo.id : obterIdSalaoUsuario(usuarioAlvo);
  const [membrosDoSalao, setMembrosDoSalao] = useState([]);
  const [usuarioParaAdicionar, setUsuarioParaAdicionar] = useState('');

  // Estados de Serviços, Procedimentos & Combos Personalizados
  const [servicosDoSalao, setServicosDoSalao] = useState([]);
  const [modalServicoAberto, setModalServicoAberto] = useState(false);
  const [servicoParaEditar, setServicoParaEditar] = useState(null);
  const [filtroTipoServico, setFiltroTipoServico] = useState('todos'); // 'todos' | 'combos' | 'servicos'

  // Modal de Confirmação customizado dark neon
  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    titulo: '',
    mensagem: '',
    tipo: 'alerta',
    icone: null,
    textoConfirmar: 'Sim, Confirmar',
    textoCancelar: 'Cancelar',
    onConfirmar: null,
  });

  const pedirConfirmacao = (config) => {
    setModalConfirmacao({
      isOpen: true,
      textoConfirmar: 'Sim, Confirmar',
      textoCancelar: 'Cancelar',
      tipo: 'alerta',
      icone: null,
      ...config,
    });
  };

  // Estados para Cadastro de Novo Colaborador diretamente pelo Salão
  const [exibirFormNovoColaborador, setExibirFormNovoColaborador] = useState(false);
  const [salvandoColaborador, setSalvandoColaborador] = useState(false);
  const [formNovoColaborador, setFormNovoColaborador] = useState({
    nome: '',
    email: '',
    whatsapp: '',
    especialidade: 'Cabeleireira & Esteticista',
    senha: '123',
  });

  // Estados dos campos
  const [fotoEstabelecimento, setFotoEstabelecimento] = useState(null);
  const [nomeSalao, setNomeSalao] = useState('');
  const [slogan, setSlogan] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');
  const [cidade, setCidade] = useState('');
  const [horarioAtendimento, setHorarioAtendimento] = useState('');
  const [horarioAbertura, setHorarioAbertura] = useState('08:00');
  const [horarioFechamento, setHorarioFechamento] = useState('19:00');
  const [intervaloMinutos, setIntervaloMinutos] = useState(30);

  // Campos de Pagamento PIX e Fatura Recorrente do Salão
  const [chavePix, setChavePix] = useState('');
  const [tipoChavePix, setTipoChavePix] = useState('telefone');
  const [titularPix, setTitularPix] = useState('');
  const [bancoPix, setBancoPix] = useState('');
  const [diaVencimentoMensal, setDiaVencimentoMensal] = useState(10);
  const [diaVencimentoSalvo, setDiaVencimentoSalvo] = useState(null);
  const [editandoDiaVencimento, setEditandoDiaVencimento] = useState(false);
  const [faturaAtiva, setFaturaAtiva] = useState(null);
  const [modalFaturaPixAberto, setModalFaturaPixAberto] = useState(false);
  const [salvandoFaturaDia, setSalvandoFaturaDia] = useState(false);
  const [valorMensalFixo, setValorMensalFixo] = useState('150.00');

  // Especialidade / Segmento Principal do Estabelecimento (Lash Design, Barbearia, etc.)
  const [segmento, setSegmento] = useState('cilios');
  // Módulo selecionado para visualização/anúncio de upgrade (NÃO altera o segmento atual do salão ao selecionar)
  const [moduloUpgradeSelecionado, setModuloUpgradeSelecionado] = useState('cilios');
  const [taxaSinalReserva, setTaxaSinalReserva] = useState('30.00');
  const [exigirSinalOnline, setExigirSinalOnline] = useState(true);

  // Informações Específicas para Melhor Atender o Cliente
  const [orientacoesPreAtendimento, setOrientacoesPreAtendimento] = useState('');
  const [regrasTolerancia, setRegrasTolerancia] = useState('');
  const [politicaAcompanhantes, setPoliticaAcompanhantes] = useState('');
  const [mensagemBoasVindas, setMensagemBoasVindas] = useState('');
  const [diasFuncionamento, setDiasFuncionamento] = useState(['seg', 'ter', 'qua', 'qui', 'sex', 'sab']);

  // Estados para Anúncio de Melhorias e Solicitação de Upgrade de Módulos
  const [enviandoUpgrade, setEnviandoUpgrade] = useState(null);
  const [upgradeRecente, setUpgradeRecente] = useState(null);
  const [upgradePendente, setUpgradePendente] = useState(null);

  // Modal de Chamado para Alterações Cadastrais
  const [modalChamadoAberto, setModalChamadoAberto] = useState(false);
  const [chamadoTipo, setChamadoTipo] = useState('nome_salao');
  const [chamadoDescricao, setChamadoDescricao] = useState('');
  const [enviandoChamado, setEnviandoChamado] = useState(false);

  const diasSemana = [
    { key: 'seg', label: 'Segunda' },
    { key: 'ter', label: 'Terça' },
    { key: 'qua', label: 'Quarta' },
    { key: 'qui', label: 'Quinta' },
    { key: 'sex', label: 'Sexta' },
    { key: 'sab', label: 'Sábado' },
    { key: 'dom', label: 'Domingo' },
  ];

  const alternarDiaFuncionamento = (diaKey) => {
    setDiasFuncionamento((prev) =>
      prev.includes(diaKey) ? prev.filter((d) => d !== diaKey) : [...prev, diaKey]
    );
  };

  const handleUploadFoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem válido.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.src = ev.target.result;
      img.onload = () => {
        const MAX_DIM = 400;
        let w = img.width;
        let h = img.height;
        if (w > h && w > MAX_DIM) {
          h = Math.round(h * (MAX_DIM / w));
          w = MAX_DIM;
        } else if (h > MAX_DIM) {
          w = Math.round(w * (MAX_DIM / h));
          h = MAX_DIM;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setFotoEstabelecimento(dataUrl);
        toast.success('📸 Foto carregada com sucesso!');
      };
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEnviarChamado = async (e) => {
    e?.preventDefault();
    if (!chamadoDescricao.trim()) {
      toast.warn('Por favor, informe a descrição detalhada do que deseja alterar.');
      return;
    }

    setEnviandoChamado(true);
    try {
      const protocolo = String(Date.now()).slice(-6);
      const agora = new Date();
      const dia = String(agora.getDate()).padStart(2, '0');
      const mes = String(agora.getMonth() + 1).padStart(2, '0');
      const ano = agora.getFullYear();
      const hora = String(agora.getHours()).padStart(2, '0');
      const min = String(agora.getMinutes()).padStart(2, '0');
      const dataHora = `${dia}/${mes}/${ano} ${hora}:${min}`;

      const user = usuarioAtual || getUser() || {};
      const clienteNome = user.name || user.nome || user.username || 'Usuário do Salão';
      const clienteEmail = user.email || 'contato@salao.com.br';
      const whats = user.whatsapp || user.telefone || telefone || '';

      const tiposLabel = {
        nome_salao: 'Alteração do Nome do Salão',
        cnpj: 'Correção de CNPJ, CPF ou Razão Social',
        responsavel: 'Troca de Responsável Técnico',
        endereco: 'Alteração de Endereço ou Cidade',
        ramo: 'Alteração ou Inclusão de Segmentos',
        outro: 'Outra Solicitação Cadastral',
      };
      const tipoTxt = tiposLabel[chamadoTipo] || 'Alteração Cadastral';

      const novoChamado = {
        id: Date.now(),
        protocolo,
        usuarioId: user.id || user.username || 'user',
        clienteNome: `${clienteNome} • ${nomeSalao || 'Salão'}`,
        clienteEmail,
        whatsapp: whats.trim(),
        categoria: 'Alteração Cadastral / Salão de Beleza',
        prioridade: 'Alta',
        assunto: `[${tipoTxt}] ${nomeSalao || 'Salão'}`,
        descricao: `SOLICITAÇÃO DE ALTERAÇÃO CADASTRAL DO SALÃO\nEstabelecimento: ${nomeSalao}\nResponsável Atual: ${responsavel}\nCNPJ / CPF Atual: ${cnpj}\nEndereço Atual: ${endereco} - ${cidade}\nTipo de Alteração: ${tipoTxt}\n\nDETALHES / DADOS A ALTERAR:\n${chamadoDescricao.trim()}`,
        status: 'Aberto',
        dataCriacao: dataHora,
        respostas: [],
      };

      const raw = localStorage.getItem('chamados_db');
      const lista = raw ? JSON.parse(raw) : [];
      localStorage.setItem('chamados_db', JSON.stringify([novoChamado, ...lista]));

      try {
        await api.post('/chamados', novoChamado);
      } catch (errApi) {
        console.warn('Persistência API do chamado:', errApi);
      }

      toast.success(`🎫 Chamado #${protocolo} registrado com sucesso! A administração analisará sua solicitação.`);
      setChamadoDescricao('');
      setModalChamadoAberto(false);
    } catch (err) {
      console.error('Erro ao abrir chamado:', err);
      toast.error('Erro ao registrar chamado no sistema.');
    } finally {
      setEnviandoChamado(false);
    }
  };

  // Carrega configuração correspondente ao usuário alvo
  const carregarConfigDoUsuario = (user) => {
    const cfg = obterConfiguracaoSalao(user);
    const saloes = listarCatalogoSaloes();
    const salaoRef =
      (salaoAtivo && (salaoAtivo.id === salaoIdAtivo || !ehAdmin))
        ? salaoAtivo
        : saloes.find((s) => s.id === salaoIdAtivo) ||
          encontrarSalaoDoUsuario(user) ||
          obterSalaoAtivo(user);

    const userNomeNorm = String(user?.name || user?.nome || '').toLowerCase();
    const isCris =
      userNomeNorm.includes('cristina') ||
      (salaoRef && String(salaoRef.nome || '').toLowerCase().includes('cristina')) ||
      salaoIdAtivo === 'salao_studio_cristina_candido';

    setFotoEstabelecimento(cfg.fotoEstabelecimento || salaoRef?.fotoEstabelecimento || null);
    setNomeSalao(
      salaoRef?.nome ||
      cfg.nomeSalao ||
      (isCris ? SALAO_PADRAO_CRISTINA.nome : `Studio ${user?.name || user?.nome || 'Beleza'} • Beleza & Estética`)
    );
    setSlogan(
      salaoRef?.slogan ||
      cfg.slogan ||
      (isCris ? 'Realçando sua beleza natural com sofisticação e excelência' : 'Realçando sua melhor versão com excelência e cuidado')
    );
    setResponsavel(
      salaoRef?.responsavel ||
      cfg.responsavel ||
      (isCris ? 'Cristina Candido' : user?.name || user?.nome || '')
    );
    setTelefone(
      salaoRef?.telefone ||
      salaoRef?.whatsapp ||
      cfg.telefone ||
      user?.whatsapp ||
      user?.telefone ||
      (isCris ? '(65) 99623-0943' : '(66) 99723-5560')
    );
    const cnpjVal = salaoRef?.cnpj || salaoRef?.cpf || cfg.cnpj || (isCris ? '020.652.801-90' : '');
    setCnpj(cnpjVal ? formatarCPFouCNPJ(cnpjVal) : '');
    setEmail(
      salaoRef?.email ||
      cfg.email ||
      user?.email ||
      (isCris ? 'cristinacandido2014@gmail.com' : 'contato@salao.com.br')
    );
    setEndereco(
      salaoRef?.endereco ||
      cfg.endereco ||
      (isCris ? 'Av. Ismael José do Nascimento n 970-W Jd. Santa Lúcia' : 'Av. Brasil, 1420 - Centro')
    );
    setCidade(
      salaoRef?.cidade ||
      cfg.cidade ||
      'Tangará da Serra - MT'
    );
    setHorarioAtendimento(cfg.horarioAtendimento || 'Segunda a Sábado das 08:00 às 19:00');
    setHorarioAbertura(cfg.horarioAbertura || '08:00');
    setHorarioFechamento(cfg.horarioFechamento || '19:00');
    setIntervaloMinutos(cfg.intervaloMinutos || 30);
    setChavePix(salaoRef?.chavePix || cfg.chavePix || (isCris ? '020.652.801-90' : cfg.telefone || user?.whatsapp || '(66) 99723-5560'));
    setTipoChavePix(cfg.tipoChavePix || (isCris ? 'cpf' : 'telefone'));
    const titInicial = isCris
      ? 'Cristina Cândido'
      : (cfg.titularPix || salaoRef?.titularPix || salaoRef?.responsavel || salaoRef?.nome || cfg.nomeSalao || '');
    setTitularPix(isCris ? 'Cristina Cândido' : titInicial);
    setBancoPix(cfg.bancoPix || 'Banco Cora / Inter');

    const diaSalvo = obterDiaVencimentoSalao(salaoIdAtivo) || cfg.diaVencimentoMensal || null;
    setDiaVencimentoSalvo(diaSalvo);
    setDiaVencimentoMensal(diaSalvo || 10);
    setEditandoDiaVencimento(!diaSalvo);
    const fatura = obterFaturaAtivaSalao(salaoIdAtivo);
    setFaturaAtiva(fatura);

    setValorMensalFixo(cfg.valorMensalFixo ? String(cfg.valorMensalFixo) : '150.00');
    setSegmento(salaoRef?.ramoPrincipal || cfg.segmento || 'cilios');
    setModuloUpgradeSelecionado(salaoRef?.ramoPrincipal || cfg.segmento || 'cilios');
    setTaxaSinalReserva(cfg.taxaSinalReserva ? String(cfg.taxaSinalReserva) : '30.00');
    setExigirSinalOnline(cfg.exigirSinalOnline !== false);

    setOrientacoesPreAtendimento(
      cfg.orientacoesPreAtendimento ||
      'Chegar com 10 minutos de antecedência. Vir com a área higienizada e sem maquiagem. Em caso de lentes de contato, trazer o estojo para remoção.'
    );
    setRegrasTolerancia(
      cfg.regrasTolerancia ||
      'Tolerância máxima de 15 minutos de atraso para manter a pontualidade dos próximos atendimentos.'
    );
    setPoliticaAcompanhantes(
      cfg.politicaAcompanhantes ||
      'Espaço climatizado e silencioso para seu máximo relaxamento. Solicitamos evitar acompanhantes para maior tranquilidade.'
    );
    setMensagemBoasVindas(
      cfg.mensagemBoasVindas ||
      'Seja muito bem-vinda ao nosso estúdio! É um privilégio cuidar de você. Qualquer dúvida, nos chame aqui!'
    );
    setDiasFuncionamento(cfg.diasFuncionamento || ['seg', 'ter', 'qua', 'qui', 'sex', 'sab']);
  };

  // Salva o dia de vencimento e gera a fatura no mesmo campo imediatamente
  const handleSalvarDiaEGerarFatura = async () => {
    if (!diaVencimentoMensal || diaVencimentoMensal < 1 || diaVencimentoMensal > 31) {
      toast.warn('⚠️ Selecione um dia válido entre 1 e 31.');
      return;
    }

    setSalvandoFaturaDia(true);
    try {
      const faturaGerada = await gerarOuAtualizarFaturaAoDefinirDia(salaoIdAtivo, diaVencimentoMensal);
      setDiaVencimentoSalvo(diaVencimentoMensal);
      setEditandoDiaVencimento(false); // Deixa o campo de seleção limpo
      setFaturaAtiva(faturaGerada);
      toast.success(`🗓️ Vencimento definido para todo dia ${diaVencimentoMensal}! Fatura gerada com sucesso.`);
    } catch (err) {
      console.error('Erro ao definir dia e gerar fatura:', err);
      toast.error('Erro ao registrar dia de vencimento.');
    } finally {
      setSalvandoFaturaDia(false);
    }
  };

  useEffect(() => {
    if (isOpen && salaoIdAtivo) {
      const f = obterFaturaAtivaSalao(salaoIdAtivo);
      setFaturaAtiva(f);
      const dia = obterDiaVencimentoSalao(salaoIdAtivo);
      setDiaVencimentoSalvo(dia);
      if (dia) {
        setDiaVencimentoMensal(dia);
        setEditandoDiaVencimento(false);
      }
      const upg = obterSolicitacaoUpgradeSalao(salaoIdAtivo);
      setUpgradePendente(upg);
    }
  }, [isOpen, salaoIdAtivo]);

  useEffect(() => {
    const handleFatura = () => {
      if (salaoIdAtivo) {
        setFaturaAtiva(obterFaturaAtivaSalao(salaoIdAtivo));
        const dia = obterDiaVencimentoSalao(salaoIdAtivo);
        if (dia) {
          setDiaVencimentoSalvo(dia);
        }
      }
    };
    const handleUpgrade = (e) => {
      if (e?.detail?.upgrade) {
        setUpgradePendente(e.detail.upgrade);
      } else if (salaoIdAtivo) {
        setUpgradePendente(obterSolicitacaoUpgradeSalao(salaoIdAtivo));
      }
    };
    window.addEventListener('salao_fatura_alterada', handleFatura);
    window.addEventListener('salao_upgrade_solicitado', handleUpgrade);
    return () => {
      window.removeEventListener('salao_fatura_alterada', handleFatura);
      window.removeEventListener('salao_upgrade_solicitado', handleUpgrade);
    };
  }, [salaoIdAtivo]);

  // Recarrega lista de colaboradores com acesso ao salão ativo
  // Mesmo com ADMIN acessando para validação e melhoria, exibe apenas
  // o Usuário Titular e seus atendentes, nunca o nome do criador/admin
  const recarregarMembros = () => {
    if (!salaoIdAtivo) return;
    const m = listarMembrosCompletosDoSalao(salaoIdAtivo, usuarioAlvo);
    const limpos = (m || []).filter((u) => {
      const ch = String(u.chave || u.username || u.id || '').toLowerCase().trim();
      return ch !== 'admin' && u.username !== 'admin' && u.name !== 'Administrador do Sistema';
    });
    setMembrosDoSalao(limpos);
  };

  // Aplica o Preset oficial de Lash Design ao estúdio ativo
  const handleAplicarCatalogoLash = () => {
    try {
      aplicarPresetLashDesign(salaoIdAtivo, usuarioAlvo);
      setSegmento('cilios');
      setTaxaSinalReserva('30.00');
      toast.success('⚡ Catálogo Lash Design (Fio a Fio, Volumes, Manutenções) aplicado com sucesso!');
      recarregarServicos();
    } catch (err) {
      console.error('Erro ao aplicar catálogo Lash:', err);
      toast.error('Erro ao carregar catálogo Lash.');
    }
  };

  const handleAplicarCatalogoPorSegmento = (segId) => {
    try {
      let modId = segId;
      if (modId === 'salao_geral') modId = 'cabelo';
      if (modId === 'estetica') modId = 'spa';

      const ramosAtuais = obterRamosLiberadosSalao(salaoIdAtivo);
      const novosRamos = ramosAtuais.includes(modId) ? ramosAtuais : [...ramosAtuais, modId];
      // Mantém estritamente o segmento atual do salão
      aplicarRamosAoCatalogoSalao(salaoIdAtivo, novosRamos, segmento);
      const segObj = SEGMENTOS_SALAO.find((s) => s.id === segId);
      toast.success(`⚡ Procedimentos especializados de ${segObj?.nome || segId} sincronizados com sucesso!`);
      recarregarServicos();
    } catch (err) {
      console.error('Erro ao sincronizar catálogo:', err);
      toast.error('Erro ao carregar catálogo.');
    }
  };

  // Liberação imediata pelo ADMIN Master do novo recurso solicitado
  const handleLiberarAcessoImediatoAdmin = (segObj) => {
    if (!segObj) return;
    try {
      liberarRecursoSolicitadoAdmin(salaoIdAtivo, segObj.id);
      setUpgradePendente(null);
      setUpgradeRecente(null);
      toast.success(`🎉 Módulo "${segObj.nome}" liberado pelo Administrador com acesso imediato para o salão!`);
      recarregarServicos();
    } catch (err) {
      console.error('Erro ao liberar módulo:', err);
      toast.error('Erro ao liberar acesso ao novo recurso.');
    }
  };

  // Dispara a solicitação de upgrade do módulo: gera Chamado no sistema e abre WhatsApp oficial
  const handleSolicitarUpgrade = async (segObj) => {
    if (!segObj) return;
    setEnviandoUpgrade(segObj.id);
    try {
      const dadosEnvio = {
        salaoNome: nomeSalao || 'Salão de Beleza',
        moduloId: segObj.id,
        moduloNome: segObj.nome,
        moduloIcone: segObj.icone,
        solicitante: responsavel || usuarioAlvo?.nome || usuarioAlvo?.username || 'Responsável',
        email: email || usuarioAlvo?.email || '',
        telefone: telefone || usuarioAlvo?.telefone || usuarioAlvo?.whatsapp || '',
        observacao: `Solicitação de Upgrade do Módulo "${segObj.nome}" através da tela de Personalizar Salão. Valor da taxa/diferença a ser deferido pela equipe JSA Soluções Tecnológicas.`,
      };

      const res = await solicitarUpgradeModuloSalao(salaoIdAtivo, dadosEnvio);
      setUpgradeRecente(res);
      setUpgradePendente(res);

      const numZap = '5565920040409';
      const textoZap =
        `Olá JSA Soluções Tecnológicas! 👋\n\n` +
        `Gostaria de solicitar o *Upgrade de Módulo* para o meu estabelecimento:\n\n` +
        `🏢 *Salão:* ${nomeSalao || 'Meu Estabelecimento'}\n` +
        `🚀 *Módulo Solicitado:* ${segObj.icone} ${segObj.nome}\n` +
        `🎫 *Chamado Protocolo:* #${res.protocolo}\n` +
        `👤 *Solicitante:* ${dadosEnvio.solicitante}\n` +
        `📱 *WhatsApp:* ${dadosEnvio.telefone || '-'}\n` +
        `📅 *Data:* ${new Date().toLocaleDateString('pt-BR')}\n\n` +
        `Por favor, emitir a fatura com o valor deferido pela equipe JSA Soluções Tecnológicas para liberação deste recurso no sistema. Obrigado!`;

      const urlZap = `https://wa.me/${numZap}?text=${encodeURIComponent(textoZap)}`;
      window.open(urlZap, '_blank');

      toast.success(
        `🚀 Solicitação enviada! Chamado #${res.protocolo} aberto no sistema e WhatsApp iniciado. A equipe JSA Soluções Tecnológicas deferirá o valor da fatura.`
      );
    } catch (err) {
      console.error('Erro ao solicitar upgrade:', err);
      toast.error('Erro ao registrar solicitação de upgrade. Tente novamente.');
    } finally {
      setEnviandoUpgrade(null);
    }
  };

  const handleAbrirWhatsAppDireto = (segObj, protocolo) => {
    const numZap = '5565920040409';
    const textoZap =
      `Olá JSA Soluções Tecnológicas! 👋\n\n` +
      `Estou acompanhando minha solicitação de *Upgrade de Módulo*:\n\n` +
      `🏢 *Salão:* ${nomeSalao || 'Meu Estabelecimento'}\n` +
      `🚀 *Módulo:* ${segObj?.icone || '✨'} ${segObj?.nome || 'Módulo'}\n` +
      `🎫 *Protocolo Chamado:* #${protocolo || 'UPG-PENDENTE'}\n\n` +
      `Aguardo o deferimento do valor e a emissão da fatura pela equipe JSA Soluções Tecnológicas. Obrigado!`;
    const urlZap = `https://wa.me/${numZap}?text=${encodeURIComponent(textoZap)}`;
    window.open(urlZap, '_blank');
  };

  const RECURSOS_SEGMENTO = {
    cilios: {
      destaques: ['Fio a Fio Clássico', 'Volume Brasileiro (Fio Y)', 'Volume Russo', 'Mega Volume', 'Anamnese & Retenção', 'Manutenções 15/21d'],
      beneficio: 'Aumente seu faturamento com retenção perfeita e cobrança automática de sinal anti no-show.',
    },
    botox: {
      destaques: ['Toxina Botulínica 3 Regiões', 'Full Face & Masseter', 'Ácido Hialurônico', 'Bioestimuladores', 'Retoque em 15 dias'],
      beneficio: 'Procedimentos de alto ticket médio com termo de consentimento e prontuário fotográfico.',
    },
    barbearia: {
      destaques: ['Corte Degradê / Fade', 'Barboterapia Toalha Quente', 'Pigmentação de Barba', 'Alinhamento & Selagem', 'Combos Masculinos'],
      beneficio: 'Experiência premium para o público masculino com agendamento rápido sem filas.',
    },
    esmaltacao: {
      destaques: ['Alongamento Fibra de Vidro', 'Gel Moldado & Tip', 'Esmaltação em Gel', 'Blindagem Diamante', 'Spa & Plástica dos Pés'],
      beneficio: 'Unhas impecáveis com alta durabilidade, reposição rápida e combos de manicure + pedicure.',
    },
    salao_geral: {
      destaques: ['Mechas & Morena Iluminada', 'Cronograma Capilar', 'Alisamentos Orgânicos', 'Escovas Modeladas', 'Visagismo Completo'],
      beneficio: 'Estrutura completa para salões tradicionais e unissex com controle de químicas e tempo de pausa.',
    },
    estetica: {
      destaques: ['Limpeza de Pele Profunda', 'Drenagem Linfática', 'Massagem Pedras Quentes', 'Peeling Ultrassônico', 'Radiofrequência'],
      beneficio: 'Protocolos corporais e faciais integrados para rejuvenescimento e relaxamento.',
    },
  };

  const renderContainerAnuncioSegmentos = (ehAdminView = false) => {
    // segAtivo é o segmento atualmente selecionado para VISUALIZAÇÃO / UPGRADE (NÃO altera o segmento principal do salão)
    const segAtivo = SEGMENTOS_SALAO.find((s) => s.id === moduloUpgradeSelecionado) || SEGMENTOS_SALAO[0];
    const recAtivo = RECURSOS_SEGMENTO[segAtivo.id] || RECURSOS_SEGMENTO.cilios;

    const modRamoId = segAtivo.id === 'salao_geral' ? 'cabelo' : segAtivo.id === 'estetica' ? 'spa' : segAtivo.id;
    const ramosLiberadosSalao = obterRamosLiberadosSalao(salaoIdAtivo);
    const moduloJaLiberado = ramosLiberadosSalao.includes(modRamoId) || segmento === segAtivo.id;

    const estaPendente =
      (upgradePendente && (upgradePendente.moduloId === segAtivo.id || upgradePendente.moduloId === modRamoId || upgradePendente.status === 'aguardando_fatura')) ||
      (upgradeRecente && (upgradeRecente.moduloId === segAtivo.id || upgradeRecente.moduloId === modRamoId));
    const protocoloAtivo =
      upgradeRecente?.protocolo ||
      (upgradePendente?.moduloId === segAtivo.id ? upgradePendente?.protocolo : upgradePendente?.protocolo || null);

    return (
      <div
        style={{
          padding: '16px 18px',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.12) 0%, rgba(139, 92, 246, 0.12) 100%)',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.35)',
        }}
      >
        {/* BADGE DE ANÚNCIO NO TOPO */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(236, 72, 153, 0.22)',
              border: '1px solid rgba(236, 72, 153, 0.5)',
              borderRadius: '20px',
              padding: '4px 12px',
              fontSize: '11px',
              fontWeight: 800,
              color: '#f472b6',
              letterSpacing: '0.4px',
              textTransform: 'uppercase',
            }}
          >
            <span>📢</span> ANÚNCIO DE MELHORIAS & UPGRADE DE RECURSOS • JSA SISTEMAS
          </span>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>
            Selecione uma especialidade para conhecer e solicitar novos recursos
          </span>
        </div>

        {/* TÍTULO E BOTÃO DE PROCEDIMENTOS (SE ADMIN) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <label style={{ fontSize: '12px', fontWeight: 800, color: '#f472b6', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>🎯</span> SEGMENTOS & RECURSOS DO SISTEMA:
          </label>
          {ehAdminView && (
            <button
              type="button"
              onClick={() => handleAplicarCatalogoPorSegmento(moduloUpgradeSelecionado)}
              style={{
                background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                border: 'none',
                color: '#fff',
                borderRadius: '8px',
                padding: '6px 14px',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 2px 10px rgba(236, 72, 153, 0.4)',
              }}
            >
              <span>⚡</span> Sincronizar Procedimentos ({segAtivo.icone} {segAtivo.nome?.split(' ')[0] || moduloUpgradeSelecionado})
            </button>
          )}
        </div>

        {/* SUBTÍTULO EXPLICATIVO */}
        <p style={{ margin: '0 0 12px 0', fontSize: '11.5px', color: '#cbd5e1', lineHeight: '1.4' }}>
          Selecione qualquer módulo abaixo para conhecer seus recursos. Ao clicar em <strong>Solicitar Upgrade</strong>, o sistema abre automaticamente um chamado prioritário e inicia o WhatsApp oficial da JSA. O valor a ser cobrado será deferido pela equipe JSA Soluções Tecnológicas ao gerar a fatura.
        </p>

        {/* BOTÕES DE CADA SEGMENTO / ESPECIALIDADE */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px', marginBottom: '12px' }}>
          {SEGMENTOS_SALAO.map((seg) => {
            const isSelected = moduloUpgradeSelecionado === seg.id;
            const ehSegmentoAtual = segmento === seg.id;
            const segRamoId = seg.id === 'salao_geral' ? 'cabelo' : seg.id === 'estetica' ? 'spa' : seg.id;
            const jaLiberado = ramosLiberadosSalao.includes(segRamoId) || ehSegmentoAtual;

            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  // AO SELECIONAR, NÃO MUDE O ATUAL! Apenas seleciona para visualização do anúncio / upgrade
                  setModuloUpgradeSelecionado(seg.id);
                }}
                style={{
                  padding: '10px 10px',
                  borderRadius: '10px',
                  border: isSelected
                    ? '2px solid #ec4899'
                    : ehSegmentoAtual
                    ? '1.5px solid #10b981'
                    : '1px solid rgba(255, 255, 255, 0.12)',
                  background: isSelected
                    ? 'linear-gradient(135deg, rgba(236, 72, 153, 0.35) 0%, rgba(139, 92, 246, 0.35) 100%)'
                    : ehSegmentoAtual
                    ? 'rgba(16, 185, 129, 0.18)'
                    : 'rgba(15, 23, 42, 0.65)',
                  color: isSelected ? '#ffffff' : '#cbd5e1',
                  fontWeight: isSelected || ehSegmentoAtual ? 800 : 500,
                  fontSize: '11.5px',
                  cursor: 'pointer',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  position: 'relative',
                  boxShadow: isSelected ? '0 0 14px rgba(236, 72, 153, 0.45)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {/* TAG DE STATUS NO TOPO DO BOTÃO */}
                {ehSegmentoAtual ? (
                  <span style={{ fontSize: '9px', fontWeight: 900, background: '#10b981', color: '#ffffff', padding: '1px 6px', borderRadius: '4px' }}>
                    ✓ SEU ATUAL
                  </span>
                ) : jaLiberado ? (
                  <span style={{ fontSize: '9px', fontWeight: 900, background: '#3b82f6', color: '#ffffff', padding: '1px 6px', borderRadius: '4px' }}>
                    ✅ LIBERADO
                  </span>
                ) : (
                  <span style={{ fontSize: '9px', fontWeight: 800, background: 'rgba(236, 72, 153, 0.4)', color: '#fbcfe8', padding: '1px 6px', borderRadius: '4px' }}>
                    🚀 UPGRADE
                  </span>
                )}
                <span style={{ fontSize: '20px' }}>{seg.icone}</span>
                <span>{seg.nome}</span>
              </button>
            );
          })}
        </div>

        {/* CARD DO ANÚNCIO DE UPGRADE DO SEGMENTO SELECIONADO */}
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '12px',
            background: 'linear-gradient(145deg, #0f172a 0%, #17112c 100%)',
            border: moduloJaLiberado ? '1.5px solid rgba(16, 185, 129, 0.6)' : '1.5px solid rgba(236, 72, 153, 0.45)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4), inset 0 0 16px rgba(236, 72, 153, 0.08)',
            marginBottom: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ flex: 1, minWidth: '240px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span style={{ fontSize: '22px' }}>{segAtivo.icone}</span>
                <strong style={{ fontSize: '14px', color: '#fdf2f8', letterSpacing: '0.3px' }}>
                  {segAtivo.nome}
                </strong>
                {moduloJaLiberado ? (
                  <span
                    style={{
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#fff',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      fontSize: '10px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                    }}
                  >
                    ✅ RECURSO ATIVO & LIBERADO
                  </span>
                ) : (
                  <span
                    style={{
                      background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                      color: '#fff',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      fontSize: '10px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                    }}
                  >
                    🚀 UPGRADE DISPONÍVEL
                  </span>
                )}
              </div>

              <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.45' }}>
                {segAtivo.descricao || segAtivo.sloganSugerido}
              </p>

              {/* TAGS DE PROCEDIMENTOS DO MÓDULO */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {recAtivo.destaques.map((proced, idx) => (
                  <span
                    key={idx}
                    style={{
                      background: moduloJaLiberado ? 'rgba(16, 185, 129, 0.15)' : 'rgba(236, 72, 153, 0.14)',
                      border: moduloJaLiberado ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(236, 72, 153, 0.3)',
                      color: moduloJaLiberado ? '#34d399' : '#f472b6',
                      borderRadius: '6px',
                      padding: '2px 7px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                    }}
                  >
                    ✓ {proced}
                  </span>
                ))}
              </div>

              {/* NOTA SOBRE CONDIÇÃO COMERCIAL OU STATUS DO RECURSO */}
              {moduloJaLiberado ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    fontSize: '11px',
                    color: '#34d399',
                  }}
                >
                  <span style={{ fontSize: '14px' }}>✨</span>
                  <span>
                    <strong>Status:</strong> Este módulo já está integrado e liberado para uso neste salão. Suas ferramentas e prontuários estão ativos.
                  </span>
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    fontSize: '11px',
                    color: '#fbbf24',
                  }}
                >
                  <span style={{ fontSize: '14px' }}>💳</span>
                  <span>
                    <strong>Condição Comercial:</strong> O valor a ser cobrado será <strong>deferido pela equipe JSA Soluções Tecnológicas</strong> na hora de gerar a fatura no sistema.
                  </span>
                </div>
              )}
            </div>

            {/* BOTÕES DE AÇÃO: SOLICITAÇÃO DE UPGRADE E LIBERAÇÃO ADMIN */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
              {/* Se o módulo não estiver liberado, exibe botão de solicitar upgrade */}
              {!moduloJaLiberado && (
                <button
                  type="button"
                  disabled={enviandoUpgrade === segAtivo.id}
                  onClick={() => handleSolicitarUpgrade(segAtivo)}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 45%, #8b5cf6 100%)',
                    border: '1.5px solid rgba(16, 185, 129, 0.8)',
                    color: '#ffffff',
                    borderRadius: '10px',
                    padding: '11px 18px',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: enviandoUpgrade === segAtivo.id ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 18px rgba(16, 185, 129, 0.45)',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap',
                  }}
                  title="Abre automaticamente um chamado no sistema e inicia o WhatsApp com a JSA para liberação"
                >
                  {enviandoUpgrade === segAtivo.id ? (
                    <>⏳ Abrindo Chamado & WhatsApp...</>
                  ) : (
                    <>
                      <span>🚀</span>
                      <span>Solicitar Upgrade ({segAtivo.nome.split(' ')[0]})</span>
                      <span
                        style={{
                          background: '#25D366',
                          color: '#fff',
                          borderRadius: '50%',
                          padding: '1px 5px',
                          fontSize: '10.5px',
                          marginLeft: '2px',
                        }}
                      >
                        📲
                      </span>
                    </>
                  )}
                </button>
              )}

              {/* Botão EXCLUSIVO DO ADMIN: Liberar Imediatamente o Acesso ao Módulo */}
              {ehAdminView && !moduloJaLiberado && (
                <button
                  type="button"
                  onClick={() => handleLiberarAcessoImediatoAdmin(segAtivo)}
                  style={{
                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                    border: 'none',
                    color: '#ffffff',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 10px rgba(59, 130, 246, 0.4)',
                  }}
                  title="Libera imediatamente o acesso a este novo módulo para o salão sem alterar o ramo principal atual"
                >
                  <span>⚡</span> [ADMIN] Liberar Acesso de Imediato
                </button>
              )}

              {!moduloJaLiberado && (
                <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                  Abre chamado automático + envia WhatsApp JSA
                </span>
              )}
            </div>
          </div>

          {/* STATUS SE O UPGRADE JÁ ESTIVER PENDENTE / SOLICITADO */}
          {estaPendente && !moduloJaLiberado && (
            <div
              style={{
                marginTop: '10px',
                padding: '9px 12px',
                borderRadius: '8px',
                background: 'rgba(59, 130, 246, 0.16)',
                border: '1px solid rgba(59, 130, 246, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: '#93c5fd' }}>
                <span>⏳</span>
                <span>
                  <strong>Solicitação em Andamento:</strong> Chamado <strong>#{protocoloAtivo || 'UPG-PENDENTE'}</strong> registrado no sistema. Aguardando a equipe JSA Soluções Tecnológicas deferir o valor e gerar a fatura.
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {ehAdminView && (
                  <button
                    type="button"
                    onClick={() => handleLiberarAcessoImediatoAdmin(segAtivo)}
                    style={{
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      border: 'none',
                      color: '#fff',
                      borderRadius: '6px',
                      padding: '5px 12px',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <span>⚡</span> [ADMIN] Liberar Agora
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleAbrirWhatsAppDireto(segAtivo, protocoloAtivo)}
                  style={{
                    background: '#25D366',
                    border: 'none',
                    color: '#fff',
                    borderRadius: '6px',
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <span>💬</span> Reenviar WhatsApp JSA
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Configuração de Sinal Anti No-Show para Cílios */}
        {segmento === 'cilios' && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong style={{ fontSize: '12px', color: '#34d399', display: 'block' }}>
                🔒 Sinal de Reserva Obrigatório (Anti No-Show / Faltas):
              </strong>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Valor cobrado via Pix no agendamento online para reservar o tempo longo de cadeira (até 2h30).
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: '#cbd5e1' }}>R$</span>
              <input
                type="number"
                step="5"
                min="10"
                value={taxaSinalReserva}
                onChange={(e) => setTaxaSinalReserva(e.target.value)}
                style={{
                  width: '80px',
                  padding: '6px 8px',
                  background: '#0f172a',
                  border: '1px solid #10b981',
                  borderRadius: '6px',
                  color: '#34d399',
                  fontSize: '13px',
                  fontWeight: 800,
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  // Sincroniza dados do salão e equipe ao abrir o modal ou trocar de usuário
  // Recarrega catálogo de procedimentos e combos deste salão
  const recarregarServicos = () => {
    if (!salaoIdAtivo) return;
    const list = listarServicos(salaoIdAtivo);
    setServicosDoSalao(list || []);
  };

  // Sincroniza dados do salão, equipe e serviços ao abrir o modal ou trocar de usuário
  useEffect(() => {
    if (isOpen) {
      carregarConfigDoUsuario(usuarioAlvo);
      recarregarMembros();
      recarregarServicos();
    }
  }, [isOpen, usuarioSelecionadoId, salaoIdAtivo]);

  // Ouve eventos de alteração de serviços para manter a lista sincronizada
  useEffect(() => {
    const handleServicosAlterados = (e) => {
      if (isOpen && (!e?.detail?.salaoId || e.detail.salaoId === salaoIdAtivo)) {
        recarregarServicos();
      }
    };
    window.addEventListener('salao_servicos_alterados', handleServicosAlterados);
    return () => window.removeEventListener('salao_servicos_alterados', handleServicosAlterados);
  }, [isOpen, salaoIdAtivo]);

  // Handlers para Gestão de Serviços & Combos
  const handleNovoServicoConfig = (e) => {
    if (e) e.preventDefault();
    setServicoParaEditar(null);
    setModalServicoAberto(true);
  };

  const handleNovoComboConfig = (e) => {
    if (e) e.preventDefault();
    setServicoParaEditar({
      nome: '',
      categoria: 'Combos & Pacotes',
      tipoOferta: 'combo',
      publico: 'Feminino',
      duracaoMinutos: 60,
      valor: '150.00',
      valorPromocional: '120.00',
      descricaoOferta: 'Combo Promocional Completo',
      itensInclusos: '',
    });
    setModalServicoAberto(true);
  };

  const handleEditarServicoConfig = (srv, e) => {
    if (e) e.preventDefault();
    setServicoParaEditar(srv);
    setModalServicoAberto(true);
  };

  const handleExcluirServicoConfig = (srv, e) => {
    if (e) e.preventDefault();
    pedirConfirmacao({
      titulo: 'Remover Procedimento / Combo',
      mensagem: `Deseja realmente remover "${srv.nome}" do catálogo do seu estabelecimento?`,
      tipo: 'perigo',
      icone: '🗑️',
      textoConfirmar: 'Sim, Remover',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        excluirServico(srv.id, salaoIdAtivo);
        toast.success(`🗑️ "${srv.nome}" removido do catálogo.`);
        recarregarServicos();
        if (onSalvo) onSalvo();
      },
    });
  };

  const handleRestaurarPadraoConfig = (e) => {
    if (e) e.preventDefault();
    pedirConfirmacao({
      titulo: 'Restaurar Catálogo Padrão',
      mensagem: 'Deseja restaurar a lista para o modelo padrão completo do sistema? Seus procedimentos personalizados atuais serão redefinidos.',
      tipo: 'alerta',
      icone: '🔄',
      textoConfirmar: 'Sim, Restaurar',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        restaurarServicosPadrao(salaoIdAtivo);
        toast.success('🔄 Catálogo de serviços restaurado com sucesso!');
        recarregarServicos();
        if (onSalvo) onSalvo();
      },
    });
  };

  const handleAdicionarColaborador = () => {
    if (!usuarioParaAdicionar) {
      toast.warning('Selecione um usuário para adicionar ao salão.');
      return;
    }
    try {
      adicionarUsuarioAoSalao(salaoIdAtivo, usuarioParaAdicionar);
      toast.success('👤 Usuário vinculado com sucesso ao salão!');
      setUsuarioParaAdicionar('');
      recarregarMembros();
      if (onSalvo) onSalvo();
    } catch (e) {
      toast.error('Erro ao adicionar colaborador: ' + (e.message || 'Tente novamente.'));
    }
  };

  const handleRemoverColaborador = (userKey, nome) => {
    if (membrosDoSalao.length <= 1) {
      toast.error('O salão deve manter ao menos um membro com acesso.');
      return;
    }
    try {
      removerUsuarioDoSalao(salaoIdAtivo, userKey);
      toast.info(`Membro ${nome} removido do salão.`);
      recarregarMembros();
      if (onSalvo) onSalvo();
    } catch (e) {
      toast.error('Erro ao remover colaborador: ' + (e.message || 'Tente novamente.'));
    }
  };

  const handleCadastrarNovoColaboradorSubmit = async (e) => {
    e.preventDefault();
    const { nome, email, whatsapp, especialidade, senha } = formNovoColaborador;

    if (!nome?.trim() || !email?.trim() || !whatsapp?.trim() || !senha?.trim()) {
      toast.warn('Preencha os campos obrigatórios (Nome, E-mail, WhatsApp e Senha).');
      return;
    }

    try {
      setSalvandoColaborador(true);
      const targetNome = nome.trim();
      const targetEmail = email.trim().toLowerCase();
      const targetUsername = targetNome
        .toLowerCase()
        .replace(/\s+/g, '.')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const targetSenha = senha.trim();
      const targetWhatsapp = whatsapp.trim();
      const targetEspecialidade = especialidade?.trim() || 'Profissional da Beleza';
      const targetFilial = `Salão: ${nomeSalao || 'Beleza & Estética'}`;

      const defaultPerms = [...new Set([...(FIXED_SCREEN_KEYS || []), 'salao-beleza'])];

      // Tenta criar via API caso backend esteja conectado
      try {
        await api.post('/users', {
          name: targetNome,
          username: targetUsername,
          email: targetEmail,
          password: targetSenha,
          whatsapp: targetWhatsapp,
          role: 'user',
          filial: targetFilial,
          permissions: defaultPerms,
        });
      } catch (apiErr) {
        if (apiErr.response && apiErr.response.status === 409) {
          toast.error(apiErr.response.data?.error || 'Este usuário ou e-mail já está cadastrado!');
          setSalvandoColaborador(false);
          return;
        }
        console.warn('Aviso API:', apiErr);
      }

      // Salva no localStorage (users e auth_users)
      const rawUsers = localStorage.getItem('users');
      const usersList = rawUsers ? JSON.parse(rawUsers) : [];
      const novoUsuarioObj = {
        id: Date.now(),
        name: targetNome,
        nome: targetNome,
        username: targetUsername,
        email: targetEmail,
        whatsapp: targetWhatsapp,
        filial: targetFilial,
        password: targetSenha,
        role: 'USER',
        permissions: defaultPerms,
        cargo: targetEspecialidade,
        createdAt: new Date().toISOString(),
      };
      usersList.push(novoUsuarioObj);
      localStorage.setItem('users', JSON.stringify(usersList));

      const rawAuth = localStorage.getItem('auth_users');
      const authList = rawAuth ? JSON.parse(rawAuth) : [];
      authList.push(novoUsuarioObj);
      localStorage.setItem('auth_users', JSON.stringify(authList));

      // Vincula ao salão ativo
      adicionarUsuarioAoSalao(salaoIdAtivo, targetUsername);
      adicionarUsuarioAoSalao(salaoIdAtivo, targetEmail);
      adicionarUsuarioAoSalao(salaoIdAtivo, String(novoUsuarioObj.id));

      // Cadastra também na grade de profissionais/atendentes do salão
      try {
        salvarProfissional(
          {
            nome: targetNome,
            especialidade: targetEspecialidade,
            telefone: targetWhatsapp,
            avatar: '👩‍🦰',
            cor: '#ec4899',
            ativo: true,
          },
          salaoIdAtivo
        );
      } catch (err) {
        console.warn('Aviso ao registrar profissional:', err);
      }

      toast.success(`🎉 Colaborador(a) "${targetNome}" cadastrado(a) com sucesso e vinculado(a) ao salão!`);
      setFormNovoColaborador({
        nome: '',
        email: '',
        whatsapp: '',
        especialidade: 'Cabeleireira & Esteticista',
        senha: '123',
      });
      setExibirFormNovoColaborador(false);
      recarregarMembros();
      const todos = listarUsuariosDoSistema();
      setListaUsuarios(todos);
      if (onSalvo) onSalvo();
    } catch (err) {
      toast.error('Erro ao cadastrar colaborador: ' + (err.message || 'Tente novamente.'));
    } finally {
      setSalvandoColaborador(false);
    }
  };

  // Usuários do sistema que ainda não fazem parte deste salão (exclui contas administrativas)
  const usuariosDisponiveisParaAdicionar = listaUsuarios.filter(
    (u) =>
      u.username !== 'admin' &&
      String(u.id) !== 'admin' &&
      u.role !== 'ADMIN' &&
      !membrosDoSalao.some(
        (m) =>
          m.chave === String(u.id).toLowerCase() ||
          m.chave === String(u.username).toLowerCase() ||
          m.chave === String(u.email).toLowerCase()
      )
  );

  const servicosFiltradosNaConfig = servicosDoSalao.filter((s) => {
    if (filtroTipoServico === 'combos') {
      return s.tipoOferta === 'combo' || s.categoria === 'Combos & Pacotes';
    }
    if (filtroTipoServico === 'servicos') {
      return s.tipoOferta !== 'combo' && s.categoria !== 'Combos & Pacotes';
    }
    return true;
  });

  if (!isOpen) return null;

  const handleTrocaUsuario = (e) => {
    const novoId = e.target.value;
    setUsuarioSelecionadoId(novoId);
    const userNovo = listaUsuarios.find((u) => String(u.id) === String(novoId) || String(u.username) === String(novoId));
    if (userNovo) {
      carregarConfigDoUsuario(userNovo);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const configAtual = obterConfiguracaoSalao(usuarioAlvo);

    const payload = {
      // Foto e Nome do Salão: Nome oficial preservado para usuário comum (alteração via chamado)
      fotoEstabelecimento,
      nomeSalao: ehAdmin ? nomeSalao.trim() : (configAtual.nomeSalao || nomeSalao.trim()),

      // Campos institucionais: Somente ADMIN pode alterar (usuário comum preserva os dados fixados pelo admin)
      slogan: ehAdmin ? slogan.trim() : (configAtual.slogan || slogan.trim()),
      responsavel: ehAdmin ? responsavel.trim() : (configAtual.responsavel || responsavel.trim()),
      cnpj: ehAdmin ? formatarCPFouCNPJ(cnpj.trim()) : (configAtual.cnpj || cnpj.trim()),
      email: ehAdmin ? email.trim() : (configAtual.email || email.trim()),
      endereco: ehAdmin ? endereco.trim() : (configAtual.endereco || endereco.trim()),
      cidade: ehAdmin ? cidade.trim() : (configAtual.cidade || cidade.trim()),

      // Campos operacionais: Horário de Atendimento e Informações ao Cliente
      telefone: telefone.trim(),
      horarioAtendimento: horarioAtendimento.trim(),
      horarioAbertura,
      horarioFechamento,
      intervaloMinutos: Number(intervaloMinutos) || 30,
      diasFuncionamento,
      chavePix: chavePix.trim(),
      tipoChavePix,
      titularPix: titularPix.trim(),
      bancoPix: bancoPix.trim(),
      diaVencimentoMensal: Number(diaVencimentoMensal) || 10,
      valorMensalFixo: ehAdmin ? (Number(valorMensalFixo) || 150) : (configAtual.valorMensalFixo || 150),

      // Segmento e Sinal de Reserva Anti No-Show
      segmento: ehAdmin ? segmento : (configAtual.segmento || segmento),
      taxaSinalReserva: Number(taxaSinalReserva) || 30.0,
      exigirSinalOnline: Boolean(exigirSinalOnline),

      // Informações Específicas para Melhor Atender o Cliente
      orientacoesPreAtendimento: orientacoesPreAtendimento.trim(),
      regrasTolerancia: regrasTolerancia.trim(),
      politicaAcompanhantes: politicaAcompanhantes.trim(),
      mensagemBoasVindas: mensagemBoasVindas.trim(),
    };

    if (!payload.nomeSalao) {
      toast.warn('⚠️ Informe o nome do Salão de Beleza.');
      return;
    }

    const destinoSalvar = (ehAdmin && salaoAtivo?.id) ? salaoAtivo.id : usuarioAlvo;
    const salva = salvarConfiguracaoSalao(payload, destinoSalvar);
    notificarSincronizacaoSalao({
      tipo: 'salao_alterado',
      salaoId: typeof destinoSalvar === 'string' ? destinoSalvar : (salaoAtivo?.id || salaoIdAtivo),
      config: salva,
      campos: payload,
    });
    window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: salva }));
    toast.success(`💇‍♀️ Salão "${salva.nomeSalao}" atualizado com sucesso!`);
    if (onSalvo) onSalvo(salva);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card modal-xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          width: '95%',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#0d131f',
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
          borderRadius: '16px',
          padding: '24px 28px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Cabeçalho do Modal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #1e293b',
            paddingBottom: '16px',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ec4899 0%, #a855f7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px',
              }}
            >
              ⚙️
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
                  {ehAdmin ? 'Personalização do Salão • Painel Master' : 'Personalizar Salão & Atendimento ao Cliente'}
                </h2>
                <span
                  style={{
                    background: ehAdmin ? 'rgba(236, 72, 153, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                    color: ehAdmin ? '#f472b6' : '#38bdf8',
                    border: ehAdmin ? '1px solid rgba(236, 72, 153, 0.4)' : '1px solid rgba(56, 189, 248, 0.4)',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                  }}
                >
                  {ehAdmin ? 'Acesso Total • Admin' : 'Atendimento & Horários'}
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                {ehAdmin
                  ? 'Defina o Nome, Endereço, WhatsApp, CNPJ, E-mail, Horários e Chave PIX oficial'
                  : 'Configure horários de funcionamento e informações essenciais para encantar seus clientes'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '20px',
              cursor: 'pointer',
              padding: '4px 8px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Seletor de Usuário EXCLUSIVO PARA O ADMIN */}
        {ehAdmin && (
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12) 0%, rgba(236, 72, 153, 0.12) 100%)',
              border: '1.5px solid rgba(168, 85, 247, 0.35)',
              borderRadius: '12px',
              padding: '14px 16px',
              marginBottom: '18px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '8px',
              }}
            >
              <span>👤</span> SELECIONAR USUÁRIO DO SISTEMA PARA PERSONALIZAR O SALÃO:
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <select
                value={usuarioSelecionadoId}
                onChange={handleTrocaUsuario}
                disabled={listaUsuarios.length === 0}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  background: '#1e293b',
                  border: '1px solid #475569',
                  borderRadius: '8px',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  cursor: listaUsuarios.length === 0 ? 'not-allowed' : 'pointer',
                  boxSizing: 'border-box',
                }}
              >
                {listaUsuarios.length === 0 ? (
                  <option value="">
                    Nenhum usuário com container de salão criado ainda
                  </option>
                ) : (
                  listaUsuarios.map((u) => {
                    const saloes = listarCatalogoSaloes();
                    const uKey = String(u.username || u.id).toLowerCase();
                    const uName = String(u.name || u.nome || '').toLowerCase();
                    const salaoDoUsuario = saloes.find(
                      (s) =>
                        (Array.isArray(s.membros) && s.membros.map((m) => String(m).toLowerCase()).includes(uKey)) ||
                        (uName && String(s.responsavel || '').toLowerCase() === uName)
                    );
                    const nomeSalaoBadge = salaoDoUsuario ? `[${salaoDoUsuario.nome}] ` : '';
                    return (
                      <option key={u.id} value={u.id}>
                        {nomeSalaoBadge}{u.name || u.nome || u.username} ({u.email || u.username || 'Usuário'}) - Perfil: {u.role || 'USER'}
                      </option>
                    );
                  })
                )}
              </select>
              <span
                style={{
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#34d399',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Individual por Usuário
              </span>
            </div>
            <span style={{ display: 'block', fontSize: '11px', color: '#cbd5e1', marginTop: '6px' }}>
              Como Administrador, as alterações feitas aqui são salvas exclusivamente para o usuário selecionado acima.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!ehAdmin ? (
            /* ========================================================= */
            /* VISÃO DO USUÁRIO: DADOS PROTEGIDOS + HORÁRIOS + ATENDIMENTO */
            /* ========================================================= */
            <>
              {/* CARD 1: DADOS CADASTRAIS HOMOLOGADOS (SOMENTE LEITURA) */}
              <div
                style={{
                  background: 'linear-gradient(145deg, #131b2e 0%, #0d1322 100%)',
                  border: '1.5px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: '14px',
                  padding: '16px 18px',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '18px' }}>🔒</span>
                    <div>
                      <strong style={{ fontSize: '13px', color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Dados Cadastrais & Fiscais Homologados
                      </strong>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>
                        Identificação oficial cadastrada no sistema JSA Soluções Tecnológicas
                      </span>
                    </div>
                  </div>

                  {/* BOTÃO ABRIR CHAMADO */}
                  <button
                    type="button"
                    onClick={() => setModalChamadoAberto(true)}
                    style={{
                      background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '7px 14px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)',
                    }}
                    title="Solicitar alteração ou correção do Nome, CNPJ, Responsável ou Endereço"
                  >
                    <span>🎫</span> Solicitar Alteração Cadastral (Abrir Chamado)
                  </button>
                </div>

                {/* Grid de Dados Cadastrais em Leitura */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', fontSize: '12px' }}>
                  <div style={{ background: '#0a0f1d', padding: '8px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>Nome do Estabelecimento:</span>
                    <strong style={{ color: '#ffffff' }}>{nomeSalao}</strong>
                  </div>

                  <div style={{ background: '#0a0f1d', padding: '8px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>CNPJ ou CPF Cadastrado:</span>
                    <strong style={{ color: '#ffffff' }}>{cnpj || 'Não informado'}</strong>
                  </div>

                  <div style={{ background: '#0a0f1d', padding: '8px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>Responsável Técnico:</span>
                    <strong style={{ color: '#ffffff' }}>{responsavel || 'Não informado'}</strong>
                  </div>

                  <div style={{ background: '#0a0f1d', padding: '8px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>Endereço & Cidade:</span>
                    <strong style={{ color: '#ffffff' }}>{endereco} • {cidade}</strong>
                  </div>

                  <div style={{ background: '#0a0f1d', padding: '8px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>Segmento / Ramo:</span>
                    <strong style={{ color: '#ec4899' }}>
                      {SEGMENTOS_SALAO.find((s) => s.id === segmento)?.nome || segmento}
                    </strong>
                  </div>
                </div>

                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed rgba(255, 255, 255, 0.08)', fontSize: '11px', color: '#94a3b8' }}>
                  ℹ️ Para alterar ou corrigir Nome, CNPJ, Responsável ou Endereço, clique no botão acima para abrir um chamado formal. Nossa equipe administrativa analisará e atualizará seus dados.
                </div>
              </div>

              {/* ANÚNCIO DE MELHORIAS & UPGRADE DE RECURSOS (VISÃO USUÁRIO) */}
              {renderContainerAnuncioSegmentos(false)}

              {/* SEÇÃO 2: HORÁRIO DE ATENDIMENTO E FUNCIONAMENTO */}
              <div
                style={{
                  background: '#090e18',
                  border: '1.5px solid rgba(139, 92, 246, 0.35)',
                  borderRadius: '14px',
                  padding: '16px 18px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <span style={{ fontSize: '18px' }}>⏰</span>
                  <strong style={{ fontSize: '13.5px', color: '#c4b5fd' }}>
                    Horários de Atendimento & Grade de Funcionamento
                  </strong>
                </div>

                {/* Horário Oficial em Texto */}
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    Horário de Atendimento Oficial (Informado no WhatsApp e Comprovantes): *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Segunda a Sábado das 08:00 às 19:00"
                    value={horarioAtendimento}
                    onChange={(e) => setHorarioAtendimento(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#ffffff',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                {/* Abertura, Fechamento e Intervalo */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                      ⏰ Abertura da Grade:
                    </label>
                    <input
                      type="time"
                      value={horarioAbertura}
                      onChange={(e) => setHorarioAbertura(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                      ⏰ Fechamento da Grade:
                    </label>
                    <input
                      type="time"
                      value={horarioFechamento}
                      onChange={(e) => setHorarioFechamento(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                      ⏱️ Intervalo entre Sessões:
                    </label>
                    <select
                      value={intervaloMinutos}
                      onChange={(e) => setIntervaloMinutos(Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                      }}
                    >
                      <option value={15}>15 minutos</option>
                      <option value={30}>30 minutos (Padrão)</option>
                      <option value={45}>45 minutos</option>
                      <option value={60}>60 minutos (1 hora)</option>
                    </select>
                  </div>
                </div>

                {/* Dias de Funcionamento */}
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    📅 Dias da Semana com Atendimento Aberto:
                  </label>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {diasSemana.map((d) => {
                      const ativo = diasFuncionamento.includes(d.key);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => alternarDiaFuncionamento(d.key)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: ativo ? '1px solid #8b5cf6' : '1px solid #334155',
                            background: ativo ? 'rgba(139, 92, 246, 0.25)' : '#1e293b',
                            color: ativo ? '#c4b5fd' : '#94a3b8',
                            fontSize: '12px',
                            fontWeight: ativo ? 700 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {d.label} {ativo && '✓'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* SEÇÃO 3: INFORMAÇÕES ESPECÍFICAS PARA MELHOR ATENDER O CLIENTE */}
              <div
                style={{
                  background: '#090e18',
                  border: '1.5px solid rgba(236, 72, 153, 0.35)',
                  borderRadius: '14px',
                  padding: '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '18px' }}>✨</span>
                  <div>
                    <strong style={{ fontSize: '13.5px', color: '#f472b6' }}>
                      Informações Específicas para Melhor Atender o Cliente
                    </strong>
                    <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>
                      Orientações, regras de pontualidade, cuidados e mensagens que garantem excelência no atendimento.
                    </span>
                  </div>
                </div>

                {/* Foto / Imagem do Estabelecimento */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: '#0e1422', padding: '10px 14px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                  <div style={{ width: '56px', height: '56px', borderRadius: '10px', background: '#111827', border: '1px dashed #ec4899', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                    {fotoEstabelecimento ? (
                      <img src={fotoEstabelecimento} alt="Foto do Salão" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: '20px' }}>📷</span>
                    )}
                  </div>
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: '12.5px', color: '#ffffff', display: 'block' }}>Foto / Logotipo do Salão</strong>
                    <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '6px' }}>Exibida no cabeçalho e nos comprovantes de pagamento.</span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <label style={{ background: '#ec4899', color: '#fff', borderRadius: '6px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                        📷 {fotoEstabelecimento ? 'Trocar Foto' : 'Carregar Foto'}
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUploadFoto} />
                      </label>
                      {fotoEstabelecimento && (
                        <button type="button" onClick={() => setFotoEstabelecimento(null)} style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', cursor: 'pointer' }}>
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* WhatsApp e Sinal */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                      📱 WhatsApp Comercial de Atendimento: *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="(66) 99723-5560"
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                      🔒 Sinal de Reserva Online Anti No-Show (R$):
                    </label>
                    <input
                      type="number"
                      step="5"
                      min="0"
                      value={taxaSinalReserva}
                      onChange={(e) => setTaxaSinalReserva(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #10b981', borderRadius: '8px', color: '#34d399', fontSize: '13px', fontWeight: 800, boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Chave PIX */}
                <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '10px', padding: '12px' }}>
                  <strong style={{ fontSize: '12px', color: '#34d399', display: 'block', marginBottom: '8px' }}>
                    💳 Chave PIX do Estabelecimento para Recebimento:
                  </strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '2px' }}>Chave PIX:</span>
                      <input
                        type="text"
                        value={chavePix}
                        onChange={(e) => setChavePix(e.target.value)}
                        placeholder="Chave PIX..."
                        style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '2px' }}>Nome do Titular:</span>
                      <input
                        type="text"
                        value={titularPix}
                        onChange={(e) => setTitularPix(e.target.value)}
                        placeholder="Titular no banco..."
                        style={{ width: '100%', padding: '8px 10px', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Recomendações e Orientações Pré-Atendimento */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    📋 Recomendações & Cuidados Pré-Atendimento para a Cliente:
                  </label>
                  <textarea
                    rows={2}
                    value={orientacoesPreAtendimento}
                    onChange={(e) => setOrientacoesPreAtendimento(e.target.value)}
                    placeholder="Ex: Chegar com 10 min de antecedência. Vir com os olhos limpos e sem maquiagem. Retirar lentes de contato antes do procedimento."
                    style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }}
                  />
                  <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>Enviado nos lembretes de WhatsApp e exibido na página de agendamento online.</span>
                </div>

                {/* Regras de Tolerância & Atrasos */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    ⏳ Regras de Tolerância & Atrasos:
                  </label>
                  <textarea
                    rows={2}
                    value={regrasTolerancia}
                    onChange={(e) => setRegrasTolerancia(e.target.value)}
                    placeholder="Ex: Tolerância máxima de 15 minutos para manter a precisão dos horários agendados e o respeito com as próximas clientes."
                    style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }}
                  />
                </div>

                {/* Política de Acompanhantes & Espaço */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    ☕ Política de Acompanhantes & Ambiente do Estúdio:
                  </label>
                  <textarea
                    rows={2}
                    value={politicaAcompanhantes}
                    onChange={(e) => setPoliticaAcompanhantes(e.target.value)}
                    placeholder="Ex: Espaço climatizado e silencioso para seu máximo relaxamento. Solicitamos evitar acompanhantes para seu conforto durante o procedimento."
                    style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }}
                  />
                </div>

                {/* Mensagem de Boas-Vindas & Agradecimento */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    💖 Mensagem de Boas-Vindas & Agradecimento:
                  </label>
                  <textarea
                    rows={2}
                    value={mensagemBoasVindas}
                    onChange={(e) => setMensagemBoasVindas(e.target.value)}
                    placeholder="Ex: Seja muito bem-vinda ao nosso estúdio! É um privilégio cuidar de você. Qualquer dúvida, estamos à disposição."
                    style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }}
                  />
                </div>
              </div>
            </>
          ) : (
            /* ========================================================= */
            /* VISÃO DO ADMIN: ACESSO TOTAL AOS DADOS E CADASTRO         */
            /* ========================================================= */
            <>
              {/* Foto / Imagem do Estabelecimento */}
              <div
                style={{
                  background: '#090d16',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  flexWrap: 'wrap',
                }}
              >
                <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '12px',
                background: '#111827',
                border: '1.5px dashed rgba(236, 72, 153, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {fotoEstabelecimento ? (
                <img
                  src={fotoEstabelecimento}
                  alt="Foto do Salão"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span style={{ fontSize: '24px' }}>📷</span>
              )}
            </div>

            <div style={{ flex: 1, minWidth: '180px' }}>
              <strong style={{ fontSize: '13px', color: '#f8fafc', display: 'block', marginBottom: '3px' }}>
                Foto do Estabelecimento
              </strong>
              <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '8px' }}>
                Exibida no cabeçalho inicial do salão e nos comprovantes.
              </span>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <label
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '5px 12px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <span>📷</span> {fotoEstabelecimento ? 'Trocar Foto' : 'Carregar Foto'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!file.type.startsWith('image/')) {
                        toast.error('Selecione um arquivo de imagem válido.');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        const img = new Image();
                        img.src = ev.target.result;
                        img.onload = () => {
                          const MAX_DIM = 400;
                          let w = img.width;
                          let h = img.height;
                          if (w > h && w > MAX_DIM) {
                            h = Math.round(h * (MAX_DIM / w));
                            w = MAX_DIM;
                          } else if (h > MAX_DIM) {
                            w = Math.round(w * (MAX_DIM / h));
                            h = MAX_DIM;
                          }
                          const canvas = document.createElement('canvas');
                          canvas.width = w;
                          canvas.height = h;
                          const ctx = canvas.getContext('2d');
                          ctx.drawImage(img, 0, 0, w, h);
                          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
                          setFotoEstabelecimento(dataUrl);
                          toast.success('📸 Foto carregada com sucesso!');
                        };
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                {fotoEstabelecimento && (
                  <button
                    type="button"
                    onClick={() => setFotoEstabelecimento(null)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.15)',
                      color: '#f87171',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Segmento & Especialidade do Estabelecimento com Anúncio e Upgrade (VISÃO ADMIN) */}
          {renderContainerAnuncioSegmentos(true)}

          {/* Nome do Salão: Liberado para Usuário e Admin */}
          <div>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              🏢 Nome Personalizado do Salão / Estúdio: *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Studio Bella • Cabelo & Estética"
              value={nomeSalao}
              onChange={(e) => setNomeSalao(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'text',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Slogan */}
          <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              ✨ Slogan / Subtítulo Institucional:
            </label>
            <input
              type="text"
              readOnly={!ehAdmin}
              tabIndex={ehAdmin ? 0 : -1}
              placeholder="Ex: Realçando sua melhor versão todos os dias com excelência e cuidado"
              value={slogan}
              onChange={(e) => { if (ehAdmin) setSlogan(e.target.value); }}
              onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
              title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                borderRadius: '8px',
                color: ehAdmin ? '#f8fafc' : '#94a3b8',
                fontSize: '13px',
                cursor: ehAdmin ? 'text' : 'not-allowed',
                opacity: ehAdmin ? 1 : 0.8,
                boxSizing: 'border-box',
                userSelect: ehAdmin ? 'auto' : 'none',
              }}
            />
          </div>

          {/* Linha: Responsável e Telefone WhatsApp */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
                👤 Responsável pelo Salão:
              </label>
              <input
                type="text"
                readOnly={!ehAdmin}
                tabIndex={ehAdmin ? 0 : -1}
                value={responsavel}
                onChange={(e) => { if (ehAdmin) setResponsavel(e.target.value); }}
                onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
                title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                  border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                  borderRadius: '8px',
                  color: ehAdmin ? '#f8fafc' : '#94a3b8',
                  fontSize: '13px',
                  cursor: ehAdmin ? 'text' : 'not-allowed',
                  opacity: ehAdmin ? 1 : 0.8,
                  boxSizing: 'border-box',
                  userSelect: ehAdmin ? 'auto' : 'none',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                📱 Número WhatsApp Comercial (Disparos & Atendimento): *
              </label>
              <input
                type="text"
                required
                placeholder="(66) 99723-5560"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1.5px solid rgba(56, 189, 248, 0.4)',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* CAMPOS RESTRITOS: CNPJ / CPF e E-mail Comercial */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
                🏢 CNPJ ou CPF da Empresa / Salão:
              </label>
              <input
                type="text"
                readOnly={!ehAdmin}
                tabIndex={ehAdmin ? 0 : -1}
                placeholder="CNPJ ou CPF (00.000.000/0001-00 ou 000.000.000-00)"
                value={cnpj}
                onChange={(e) => {
                  if (ehAdmin) {
                    setCnpj(formatarCPFouCNPJ(e.target.value));
                  }
                }}
                onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
                title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                  border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                  borderRadius: '8px',
                  color: ehAdmin ? '#f8fafc' : '#94a3b8',
                  fontSize: '13px',
                  cursor: ehAdmin ? 'text' : 'not-allowed',
                  opacity: ehAdmin ? 1 : 0.8,
                  boxSizing: 'border-box',
                  userSelect: ehAdmin ? 'auto' : 'none',
                }}
              />
            </div>

            <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
                ✉️ E-mail Comercial de Contato:
              </label>
              <input
                type="email"
                readOnly={!ehAdmin}
                tabIndex={ehAdmin ? 0 : -1}
                placeholder="contato@seusalao.com.br"
                value={email}
                onChange={(e) => { if (ehAdmin) setEmail(e.target.value); }}
                onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
                title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                  border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                  borderRadius: '8px',
                  color: ehAdmin ? '#f8fafc' : '#94a3b8',
                  fontSize: '13px',
                  cursor: ehAdmin ? 'text' : 'not-allowed',
                  opacity: ehAdmin ? 1 : 0.8,
                  boxSizing: 'border-box',
                  userSelect: ehAdmin ? 'auto' : 'none',
                }}
              />
            </div>
          </div>

          {/* Linha: Endereço e Cidade/UF (Restrito ao Admin) */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px' }}>
            <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
                📍 Endereço Completo do Salão:
              </label>
              <input
                type="text"
                readOnly={!ehAdmin}
                tabIndex={ehAdmin ? 0 : -1}
                placeholder="Av. Brasil, 1420 - Centro"
                value={endereco}
                onChange={(e) => { if (ehAdmin) setEndereco(e.target.value); }}
                onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
                title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                  border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                  borderRadius: '8px',
                  color: ehAdmin ? '#f8fafc' : '#94a3b8',
                  fontSize: '13px',
                  cursor: ehAdmin ? 'text' : 'not-allowed',
                  opacity: ehAdmin ? 1 : 0.8,
                  boxSizing: 'border-box',
                  userSelect: ehAdmin ? 'auto' : 'none',
                }}
              />
            </div>

            <div style={{ cursor: ehAdmin ? 'default' : 'not-allowed' }}>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px', cursor: ehAdmin ? 'default' : 'not-allowed' }}>
                🏙️ Cidade / UF:
              </label>
              <input
                type="text"
                readOnly={!ehAdmin}
                tabIndex={ehAdmin ? 0 : -1}
                placeholder="Ex: Tangará da Serra - MT"
                value={cidade}
                onChange={(e) => { if (ehAdmin) setCidade(e.target.value); }}
                onKeyDown={(e) => { if (!ehAdmin) e.preventDefault(); }}
                title={!ehAdmin ? "Campo protegido: apenas o administrador pode alterar." : undefined}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: ehAdmin ? '#1e293b' : 'rgba(15, 23, 42, 0.75)',
                  border: ehAdmin ? '1px solid #334155' : '1px solid rgba(51, 65, 85, 0.45)',
                  borderRadius: '8px',
                  color: ehAdmin ? '#f8fafc' : '#94a3b8',
                  fontSize: '13px',
                  cursor: ehAdmin ? 'text' : 'not-allowed',
                  opacity: ehAdmin ? 1 : 0.8,
                  boxSizing: 'border-box',
                  userSelect: ehAdmin ? 'auto' : 'none',
                }}
              />
            </div>
          </div>

          {/* Linha: Horário de Atendimento Oficial */}
          <div>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
              ⏰ Horário de Atendimento Oficial (Informado pelo Robô WhatsApp aos clientes):
            </label>
            <input
              type="text"
              placeholder="Ex: Segunda a Sábado das 08:00 às 19:00"
              value={horarioAtendimento}
              onChange={(e) => setHorarioAtendimento(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
                fontWeight: 600,
                boxSizing: 'border-box',
              }}
            />
            <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
              Este texto é enviado automaticamente pelo robô nas conversas de WhatsApp junto ao Nome, Endereço, CNPJ e E-mail.
            </span>
          </div>

          {/* Horários de Validação da Grade */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏰ Abertura da Grade:
              </label>
              <input
                type="time"
                value={horarioAbertura}
                onChange={(e) => setHorarioAbertura(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏰ Fechamento da Grade:
              </label>
              <input
                type="time"
                value={horarioFechamento}
                onChange={(e) => setHorarioFechamento(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                ⏱️ Intervalo de Agendamento:
              </label>
              <select
                value={intervaloMinutos}
                onChange={(e) => setIntervaloMinutos(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              >
                <option value={15}>15 minutos</option>
                <option value={30}>30 minutos (Padrão)</option>
                <option value={45}>45 minutos</option>
                <option value={60}>60 minutos (1 hora)</option>
              </select>
            </div>
          </div>

          {/* Seção Chave PIX do Salão para Cobrança e QR Code */}
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1.5px solid rgba(16, 185, 129, 0.3)',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '18px' }}>💳</span>
              <strong style={{ fontSize: '13.5px', color: '#34d399' }}>
                Chave PIX do Salão (Cobranças & QR Code Automático)
              </strong>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  🔑 Chave PIX:
                </label>
                <input
                  type="text"
                  placeholder="Ex: (66) 99723-5560 ou CNPJ / E-mail"
                  value={chavePix}
                  onChange={(e) => setChavePix(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  🏷️ Tipo de Chave:
                </label>
                <select
                  value={tipoChavePix}
                  onChange={(e) => setTipoChavePix(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="telefone">Celular / Telefone</option>
                  <option value="email">E-mail</option>
                  <option value="cpf">CPF</option>
                  <option value="cnpj">CNPJ</option>
                  <option value="aleatoria">Chave Aleatória (EVP)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  👤 Nome do Titular / Razão Social:
                </label>
                <input
                  type="text"
                  placeholder="Nome que aparece no banco"
                  value={titularPix}
                  onChange={(e) => setTitularPix(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  🏦 Banco / Instituição:
                </label>
                <input
                  type="text"
                  placeholder="Ex: Banco Cora, Inter, Nubank..."
                  value={bancoPix}
                  onChange={(e) => setBancoPix(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
            <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '8px' }}>
              O sistema utiliza essa chave para gerar automaticamente o QR Code Pix e o código Copia e Cola para pagamento dos agendamentos.
            </span>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO: MENSALIDADE & MANUTENÇÃO DO SISTEMA JSA                            */}
          {/* ========================================================================= */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '12px',
              background: 'linear-gradient(145deg, rgba(56, 189, 248, 0.08) 0%, rgba(139, 92, 246, 0.08) 100%)',
              border: '1.5px solid rgba(56, 189, 248, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '18px' }}>🗓️</span>
                <strong style={{ color: '#38bdf8', fontSize: '13.5px' }}>
                  Mensalidade & Manutenção do Sistema JSA
                </strong>
              </div>
              <span
                style={{
                  background: 'rgba(56, 189, 248, 0.15)',
                  border: '1px solid #38bdf8',
                  color: '#38bdf8',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 800,
                }}
              >
                Recorrência Mensal
              </span>
            </div>

            {/* Campo Dinâmico: Seleção de Vencimento vs Campo Limpo com Fatura Gerada */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {editandoDiaVencimento ? (
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                    🗓️ Selecione o Melhor Dia do Mês para Vencimento da Fatura:
                  </label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      value={diaVencimentoMensal}
                      onChange={(e) => setDiaVencimentoMensal(Number(e.target.value))}
                      style={{
                        flex: 1,
                        minWidth: '220px',
                        padding: '9px 12px',
                        background: '#1e293b',
                        border: '1.5px solid #38bdf8',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxSizing: 'border-box',
                      }}
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          Todo dia {d} do mês {d === 5 ? '(Padrão Comercial)' : d === 10 ? '(Recomendado)' : d === 20 ? '(Adiantamento)' : ''}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleSalvarDiaEGerarFatura}
                      disabled={salvandoFaturaDia}
                      style={{
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '9px 16px',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: salvandoFaturaDia ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 8px rgba(2, 132, 199, 0.4)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span>{salvandoFaturaDia ? '⏳ Gerando...' : '💾 Confirmar Dia & Gerar Fatura'}</span>
                    </button>

                    {diaVencimentoSalvo && (
                      <button
                        type="button"
                        onClick={() => setEditandoDiaVencimento(false)}
                        style={{
                          background: 'transparent',
                          border: '1px solid #475569',
                          color: '#94a3b8',
                          borderRadius: '8px',
                          padding: '9px 12px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '6px' }}>
                    Ao confirmar a data, o sistema gerará a fatura mensal com vencimento neste dia e deixará o campo limpo para exibição.
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* Linha Limpa de Confirmação do Dia Informado */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '16px' }}>🗓️</span>
                      <span style={{ fontSize: '12.5px', color: '#e2e8f0', fontWeight: 600 }}>
                        Data de Vencimento Mensal: <strong style={{ color: '#38bdf8' }}>Todo dia {diaVencimentoMensal} do mês</strong>
                      </span>
                      <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 700, background: 'rgba(16, 185, 129, 0.15)', padding: '2px 8px', borderRadius: '10px' }}>
                        ✓ Definida
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditandoDiaVencimento(true)}
                      style={{
                        background: 'transparent',
                        border: '1px solid rgba(56, 189, 248, 0.4)',
                        borderRadius: '6px',
                        color: '#38bdf8',
                        padding: '3px 10px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Clique se desejar escolher outro dia do mês"
                    >
                      <span>✏️</span> Alterar Dia
                    </button>
                  </div>

                  {/* Fatura Gerada Aparecendo Neste Mesmo Campo */}
                  {faturaAtiva ? (
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: '10px',
                        background:
                          faturaAtiva.status === 'pago'
                            ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(5, 150, 105, 0.08) 100%)'
                            : faturaAtiva.status === 'aguardando_aprovacao'
                            ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(217, 119, 6, 0.08) 100%)'
                            : 'linear-gradient(135deg, rgba(236, 72, 153, 0.14) 0%, rgba(139, 92, 246, 0.16) 100%)',
                        border:
                          faturaAtiva.status === 'pago'
                            ? '1px solid #10b981'
                            : faturaAtiva.status === 'aguardando_aprovacao'
                            ? '1px solid #f59e0b'
                            : '1.5px solid rgba(236, 72, 153, 0.5)',
                        boxShadow:
                          faturaAtiva.status === 'pendente'
                            ? '0 4px 16px rgba(236, 72, 153, 0.2)'
                            : 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                            Fatura de Manutenção do Sistema • Ref: {faturaAtiva.mesReferencia || 'Mês Vigente'}
                          </div>
                          <div style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', marginTop: '2px' }}>
                            R$ {Number(faturaAtiva.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </div>
                        </div>

                        <span
                          style={{
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            letterSpacing: '0.3px',
                            background:
                              faturaAtiva.status === 'pago'
                                ? 'rgba(16, 185, 129, 0.2)'
                                : faturaAtiva.status === 'aguardando_aprovacao'
                                ? 'rgba(245, 158, 11, 0.2)'
                                : 'rgba(239, 68, 68, 0.2)',
                            color:
                              faturaAtiva.status === 'pago'
                                ? '#34d399'
                                : faturaAtiva.status === 'aguardando_aprovacao'
                                ? '#fbbf24'
                                : '#f87171',
                            border: `1px solid ${
                              faturaAtiva.status === 'pago'
                                ? '#10b981'
                                : faturaAtiva.status === 'aguardando_aprovacao'
                                ? '#f59e0b'
                                : '#ef4444'
                            }`,
                          }}
                        >
                          {faturaAtiva.status === 'pago'
                            ? '🟢 Paga & Sistema Liberado'
                            : faturaAtiva.status === 'aguardando_aprovacao'
                            ? '⏳ Aguardando Validação do Admin'
                            : '⚠️ Pendente de Pagamento'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                          <span>Vencimento Oficial: </span>
                          <strong style={{ color: '#fbcfe8', fontSize: '13px' }}>
                            {faturaAtiva.vencimento ? faturaAtiva.vencimento.split('-').reverse().join('/') : `Todo dia ${diaVencimentoMensal}`}
                          </strong>
                        </div>

                        <button
                          type="button"
                          onClick={() => setModalFaturaPixAberto(true)}
                          style={{
                            background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 16px',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 4px 12px rgba(236, 72, 153, 0.35)',
                            transition: 'all 0.2s',
                          }}
                        >
                          <span>💳</span>
                          <span>
                            {faturaAtiva.status === 'pago'
                              ? 'Ver Recibo de Pagamento'
                              : faturaAtiva.status === 'aguardando_aprovacao'
                              ? 'Ver Comprovante Enviado'
                              : 'Visualizar Fatura & Pagar via PIX'}
                          </span>
                        </button>
                      </div>

                      {faturaAtiva.status === 'aguardando_aprovacao' && (
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: '#fbbf24',
                            background: 'rgba(245, 158, 11, 0.1)',
                            border: '1px solid rgba(245, 158, 11, 0.3)',
                            padding: '8px 10px',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <span>📄</span>
                          <span>Comprovante de pagamento anexado com sucesso. O Administrador já foi alertado e liberará a confirmação.</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        background: 'rgba(15, 23, 42, 0.45)',
                        border: '1px dashed rgba(56, 189, 248, 0.3)',
                        fontSize: '12px',
                        color: '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>⏳</span>
                        <span>Data configurada com sucesso. Nenhuma fatura pendente para o mês vigente.</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSalvarDiaEGerarFatura}
                        disabled={salvandoFaturaDia}
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          border: '1px solid #38bdf8',
                          color: '#38bdf8',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: salvandoFaturaDia ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <span>⚡ Gerar Fatura Imediata</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {ehAdmin && (
                <div style={{ paddingTop: '8px', borderTop: '1px dashed rgba(255, 255, 255, 0.1)' }}>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                    🔒 Valor Mensal Fixo (a partir da 3ª fatura):
                  </label>
                  <div style={{ position: 'relative', maxWidth: '280px' }}>
                    <span style={{ position: 'absolute', left: '10px', top: '9px', color: '#10b981', fontWeight: 800 }}>R$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={valorMensalFixo}
                      onChange={(e) => setValorMensalFixo(e.target.value)}
                      placeholder="150.00"
                      style={{
                        width: '100%',
                        padding: '9px 12px 9px 34px',
                        background: '#1e293b',
                        border: '1.5px solid #10b981',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 800,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                    Valor fixado pelo Administrador para as cobranças recorrentes automáticas.
                  </span>
                </div>
              )}
            </div>
          </div>
          </>
        )}

        {/* ========================================================================= */}
        {/* SEÇÃO: SERVIÇOS, PROCEDIMENTOS & COMBOS DO ESTABELECIMENTO (ADMIN)        */}
        {/* ========================================================================= */}
        {ehAdmin && (
          <div
            style={{
              padding: '18px 20px',
              borderRadius: '12px',
              background: 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
              border: '1.5px solid rgba(236, 72, 153, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '22px' }}>✂️</span>
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#f8fafc' }}>
                    Procedimentos, Serviços & Combos do Estabelecimento
                  </h4>
                  <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                    Crie, edite e personalize seus trabalhos e pacotes promocionais conforme as necessidades do seu espaço ({servicosDoSalao.length} cadastrados).
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleRestaurarPadraoConfig}
                  title="Restaurar catálogo completo com todos os procedimentos e combos padrão"
                  style={{
                    background: '#1e293b',
                    color: '#94a3b8',
                    border: '1px solid #334155',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>🔄</span> Restaurar Padrão
                </button>

                <button
                  type="button"
                  onClick={handleNovoComboConfig}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 13px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)',
                  }}
                >
                  <span>🎁</span> + Novo Combo
                </button>

                <button
                  type="button"
                  onClick={handleNovoServicoConfig}
                  style={{
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 14px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    boxShadow: '0 2px 10px rgba(139, 92, 246, 0.35)',
                  }}
                >
                  <span>➕</span> + Novo Procedimento
                </button>
              </div>
            </div>

            {/* Filtros Rápidos (Todos / Somente Combos / Procedimentos) */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setFiltroTipoServico('todos')}
                style={{
                  background: filtroTipoServico === 'todos' ? '#334155' : 'transparent',
                  color: filtroTipoServico === 'todos' ? '#ffffff' : '#94a3b8',
                  border: '1px solid ' + (filtroTipoServico === 'todos' ? '#475569' : '#1e293b'),
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Todos ({servicosDoSalao.length})
              </button>
              <button
                type="button"
                onClick={() => setFiltroTipoServico('combos')}
                style={{
                  background: filtroTipoServico === 'combos' ? 'rgba(236, 72, 153, 0.2)' : 'transparent',
                  color: filtroTipoServico === 'combos' ? '#f472b6' : '#94a3b8',
                  border: '1px solid ' + (filtroTipoServico === 'combos' ? '#ec4899' : '#1e293b'),
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                🎁 Combos & Pacotes ({servicosDoSalao.filter((s) => s.tipoOferta === 'combo' || s.categoria === 'Combos & Pacotes').length})
              </button>
              <button
                type="button"
                onClick={() => setFiltroTipoServico('servicos')}
                style={{
                  background: filtroTipoServico === 'servicos' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                  color: filtroTipoServico === 'servicos' ? '#38bdf8' : '#94a3b8',
                  border: '1px solid ' + (filtroTipoServico === 'servicos' ? '#38bdf8' : '#1e293b'),
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ✂️ Procedimentos Individuais ({servicosDoSalao.filter((s) => s.tipoOferta !== 'combo' && s.categoria !== 'Combos & Pacotes').length})
              </button>
            </div>

            {/* Lista dos Procedimentos e Combos */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '340px',
                overflowY: 'auto',
                paddingRight: '4px',
              }}
            >
              {servicosFiltradosNaConfig.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 10px', color: '#64748b', fontSize: '12.5px' }}>
                  Nenhum procedimento encontrado nesta categoria. Clique em <strong>+ Novo Procedimento</strong> ou <strong>+ Novo Combo</strong> para criar o seu!
                </div>
              ) : (
                servicosFiltradosNaConfig.map((s) => {
                  const ehCombo = s.tipoOferta === 'combo' || s.categoria === 'Combos & Pacotes';
                  const valorBase = Number(s.valor || 0);
                  const valorPromo = s.valorPromocional ? Number(s.valorPromocional) : null;
                  return (
                    <div
                      key={s.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#0f172a',
                        border: '1px solid #1e293b',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: '18px', flexShrink: 0 }}>
                          {ehCombo ? '🎁' : s.categoria?.toLowerCase().includes('barba') ? '🧔' : s.categoria?.toLowerCase().includes('manicure') ? '💅' : '✂️'}
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ color: '#f8fafc', fontSize: '13px' }}>
                              {s.nome}
                            </strong>
                            {ehCombo && (
                              <span style={{ background: 'rgba(236, 72, 153, 0.2)', color: '#f472b6', border: '1px solid rgba(236, 72, 153, 0.4)', fontSize: '9.5px', fontWeight: 800, padding: '1px 6px', borderRadius: '4px' }}>
                                🎁 COMBO
                              </span>
                            )}
                            {(s.tipoOferta === 'promocao' || s.tipoOferta === 'oferta') && (
                              <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)', fontSize: '9.5px', fontWeight: 800, padding: '1px 6px', borderRadius: '4px' }}>
                                🔥 {s.tipoOferta === 'oferta' ? 'OFERTA' : 'PROMO'}
                              </span>
                            )}
                            {s.destaque && (
                              <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.4)', fontSize: '9.5px', fontWeight: 800, padding: '1px 6px', borderRadius: '4px' }}>
                                ⭐ Destaque
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#94a3b8', marginTop: '2px', flexWrap: 'wrap' }}>
                            <span>🏷️ {s.categoria}</span>
                            <span>⏱️ {s.duracaoMinutos || 30} min</span>
                            <span>👥 {s.publico || 'Unissex'}</span>
                          </div>
                          {s.itensInclusos && (
                            <div style={{ fontSize: '10.5px', color: '#cbd5e1', marginTop: '3px', fontStyle: 'italic' }}>
                              Incluso: {s.itensInclusos}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                        <div style={{ textAlign: 'right' }}>
                          {valorPromo && valorPromo < valorBase ? (
                            <>
                              <span style={{ textDecoration: 'line-through', color: '#64748b', fontSize: '11px', display: 'block' }}>
                                R$ {valorBase.toFixed(2).replace('.', ',')}
                              </span>
                              <strong style={{ color: '#34d399', fontSize: '13.5px' }}>
                                R$ {valorPromo.toFixed(2).replace('.', ',')}
                              </strong>
                            </>
                          ) : (
                            <strong style={{ color: '#34d399', fontSize: '13.5px' }}>
                              R$ {valorBase.toFixed(2).replace('.', ',')}
                            </strong>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={(e) => handleEditarServicoConfig(s, e)}
                            title="Editar este procedimento ou combo"
                            style={{
                              background: '#1e293b',
                              color: '#38bdf8',
                              border: '1px solid #334155',
                              padding: '5px 9px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            ✏️ Editar
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleExcluirServicoConfig(s, e)}
                            title="Excluir este procedimento ou combo"
                            style={{
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

          {/* ========================================================= */}
          {/* SEÇÃO: MEMBROS & COLABORADORES (PRIVILÉGIO EXCLUSIVO ADMIN) */}
          {/* ========================================================= */}
          {ehAdmin && (
            <div
              style={{
                padding: '18px 20px',
                borderRadius: '12px',
                background: 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
                border: '1.5px solid rgba(139, 92, 246, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '20px' }}>👥</span>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 800, color: '#f8fafc' }}>
                      Usuário Titular & Atendentes com Acesso a este Salão
                    </h4>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      Apenas o usuário responsável e seus atendentes autorizados gerenciam este salão.
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      background: 'rgba(139, 92, 246, 0.15)',
                      color: '#c084fc',
                      border: '1px solid rgba(139, 92, 246, 0.3)',
                    }}
                  >
                    {membrosDoSalao.length} {membrosDoSalao.length === 1 ? 'Membro' : 'Membros'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setExibirFormNovoColaborador(!exibirFormNovoColaborador)}
                    style={{
                      background: exibirFormNovoColaborador
                        ? '#334155'
                        : 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '6px 14px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: exibirFormNovoColaborador ? 'none' : '0 2px 10px rgba(236, 72, 153, 0.35)',
                      transition: 'all 0.2s',
                    }}
                  >
                    <span>{exibirFormNovoColaborador ? '✕ Fechar' : '➕ Cadastrar Colaborador'}</span>
                  </button>
                </div>
              </div>

              {/* Formulário de Cadastro Rápido de Novo Colaborador */}
              {exibirFormNovoColaborador && (
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1.5px solid rgba(236, 72, 153, 0.45)',
                    borderRadius: '10px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '8px' }}>
                    <strong style={{ fontSize: '13px', color: '#f472b6', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>✨</span> Cadastrar Novo Colaborador no Sistema
                    </strong>
                    <button
                      type="button"
                      onClick={() => setExibirFormNovoColaborador(false)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '14px',
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#cbd5e1', marginBottom: '3px' }}>
                        Nome Completo: *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Ana Clara Souza"
                        value={formNovoColaborador.nome}
                        onChange={(e) => setFormNovoColaborador({ ...formNovoColaborador, nome: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#cbd5e1', marginBottom: '3px' }}>
                        E-mail de Acesso: *
                      </label>
                      <input
                        type="email"
                        placeholder="Ex: anaclara@salao.com"
                        value={formNovoColaborador.email}
                        onChange={(e) => setFormNovoColaborador({ ...formNovoColaborador, email: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#cbd5e1', marginBottom: '3px' }}>
                        WhatsApp / Telefone: *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: (66) 99654-1120"
                        value={formNovoColaborador.whatsapp}
                        onChange={(e) => setFormNovoColaborador({ ...formNovoColaborador, whatsapp: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#cbd5e1', marginBottom: '3px' }}>
                        Função / Especialidade:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Cabeleireira, Manicure..."
                        value={formNovoColaborador.especialidade}
                        onChange={(e) => setFormNovoColaborador({ ...formNovoColaborador, especialidade: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#cbd5e1', marginBottom: '3px' }}>
                        Senha Inicial: *
                      </label>
                      <input
                        type="password"
                        placeholder="Mínimo 3 caracteres"
                        value={formNovoColaborador.senha}
                        onChange={(e) => setFormNovoColaborador({ ...formNovoColaborador, senha: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setExibirFormNovoColaborador(false)}
                      style={{
                        background: '#334155',
                        color: '#cbd5e1',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '6px 12px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={salvandoColaborador}
                      onClick={handleCadastrarNovoColaboradorSubmit}
                      style={{
                        background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '6px 16px',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: salvandoColaborador ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 10px rgba(236, 72, 153, 0.4)',
                      }}
                    >
                      <span>🚀</span> {salvandoColaborador ? 'Cadastrando...' : 'Salvar e Vincular Colaborador'}
                    </button>
                  </div>
                </div>
              )}

              {/* Lista dos membros atuais */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {membrosDoSalao.map((membro) => (
                  <div
                    key={membro.chave}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: '#0f172a',
                      border: '1px solid #334155',
                      fontSize: '12.5px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontWeight: 800,
                          fontSize: '12px',
                        }}
                      >
                        {String(membro.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong style={{ color: '#f8fafc', display: 'block' }}>{membro.name}</strong>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          {membro.email || membro.username || membro.chave} • {membro.ehTitular ? 'Titular do Estabelecimento' : 'Atendente Autorizado'}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {membro.ehTitular ? (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '6px',
                            background: 'rgba(236, 72, 153, 0.15)',
                            color: '#f472b6',
                            border: '1px solid rgba(236, 72, 153, 0.3)',
                          }}
                        >
                          👑 Titular do Salão
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '6px',
                            background: 'rgba(56, 189, 248, 0.15)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                          }}
                        >
                          💼 Atendente
                        </span>
                      )}

                      {!membro.ehTitular && (
                        <button
                          type="button"
                          onClick={() => handleRemoverColaborador(membro.chave, membro.name)}
                          title="Remover acesso deste atendente a este salão"
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            color: '#f87171',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          🗑️ Remover
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Adicionar novo colaborador ao salão */}
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  paddingTop: '6px',
                  borderTop: '1px dashed #334155',
                }}
              >
                <select
                  value={usuarioParaAdicionar}
                  onChange={(e) => setUsuarioParaAdicionar(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                    outline: 'none',
                  }}
                >
                  <option value="">Selecione outro atendente cadastrado no sistema...</option>
                  {usuariosDisponiveisParaAdicionar.map((u) => (
                    <option key={u.id} value={u.id || u.username}>
                      {u.name} ({u.email || u.username}) • {u.role}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAdicionarColaborador}
                  disabled={!usuarioParaAdicionar}
                  style={{
                    background: usuarioParaAdicionar
                      ? 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)'
                      : '#334155',
                    color: usuarioParaAdicionar ? '#ffffff' : '#94a3b8',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: usuarioParaAdicionar ? 'pointer' : 'not-allowed',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.2s',
                  }}
                >
                  ➕ Conceder Acesso
                </button>

                <button
                  type="button"
                  onClick={() => setExibirFormNovoColaborador(!exibirFormNovoColaborador)}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 10px rgba(236, 72, 153, 0.35)',
                    transition: 'all 0.2s',
                  }}
                  title="Cadastrar um novo colaborador do zero"
                >
                  <span>✨</span> Cadastrar Colaborador
                </button>
              </div>
            </div>
          )}

          <div
            style={{
              padding: '12px 16px',
              borderRadius: '10px',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              fontSize: '12px',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '20px' }}>🛡️</span>
            <div>
              <strong style={{ color: '#38bdf8', display: 'block' }}>Assinatura Oficial do Sistema</strong>
              Desenvolvido sob medida por <strong>JSA Soluções Tecnológicas © 2026</strong>.
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              borderTop: '1px solid #1e293b',
              paddingTop: '16px',
            }}
          >
            <button
              type="button"
              className="btn-salao-secondary"
              onClick={onClose}
              style={{ background: '#334155' }}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-salao-primary">
              <span>💾</span> Salvar Configurações
            </button>
          </div>
        </form>
      </div>

      {/* Modal para Adicionar / Editar Procedimentos e Combos */}
      <ModalServicoSalao
        isOpen={modalServicoAberto}
        onClose={() => {
          setModalServicoAberto(false);
          setServicoParaEditar(null);
        }}
        onSucesso={() => {
          recarregarServicos();
          if (onSalvo) onSalvo();
        }}
        servicoEdicao={servicoParaEditar}
        salaoId={salaoIdAtivo}
      />

      {/* Modal de Confirmação customizado dark neon */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmacao.isOpen}
        onClose={() => setModalConfirmacao((prev) => ({ ...prev, isOpen: false }))}
        onConfirmar={() => {
          if (modalConfirmacao.onConfirmar) modalConfirmacao.onConfirmar();
          setModalConfirmacao((prev) => ({ ...prev, isOpen: false }));
        }}
        titulo={modalConfirmacao.titulo}
        mensagem={modalConfirmacao.mensagem}
        tipo={modalConfirmacao.tipo}
        icone={modalConfirmacao.icone}
        textoConfirmar={modalConfirmacao.textoConfirmar}
        textoCancelar={modalConfirmacao.textoCancelar}
      />

      {/* Modal de Pagamento PIX e Comprovante da Fatura */}
      <ModalFaturaSalaoPix
        isOpen={modalFaturaPixAberto}
        onClose={() => setModalFaturaPixAberto(false)}
        fatura={faturaAtiva}
        salaoId={salaoIdAtivo}
        onComprovanteEnviado={() => {
          setModalFaturaPixAberto(false);
          const f = obterFaturaAtivaSalao(salaoIdAtivo);
          setFaturaAtiva(f);
          toast.success('📄 Comprovante enviado com sucesso!');
        }}
      />

      {/* Modal de Abertura de Chamado para Alteração Cadastral do Salão */}
      {modalChamadoAberto && (
        <div
          className="modal-overlay"
          onClick={() => setModalChamadoAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(5, 7, 15, 0.88)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '540px',
              width: '100%',
              background: 'linear-gradient(145deg, #0d1322 0%, #151d36 100%)',
              border: '1.5px solid #ec4899',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 30px rgba(236, 72, 153, 0.25)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                borderBottom: '1px solid #1e293b',
                paddingBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '24px' }}>🎫</span>
                <div>
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem', fontWeight: 800 }}>
                    Abertura de Chamado Cadastral
                  </h3>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Solicitação direta para o Administrador JSA
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalChamadoAberto(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '0 0 14px 0', lineHeight: 1.5 }}>
              Para garantir a segurança fiscal e jurídica do sistema, alterações de <strong>Nome do Salão</strong>, <strong>CNPJ</strong>, <strong>Responsável</strong> ou <strong>Endereço</strong> são validadas pela equipe técnica. Descreva abaixo o que deseja atualizar:
            </p>

            <form onSubmit={handleEnviarChamado} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  📌 Tipo de Solicitação:
                </label>
                <select
                  value={chamadoTipo}
                  onChange={(e) => setChamadoTipo(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="nome_salao">🏢 Alterar Nome Oficial do Estabelecimento</option>
                  <option value="cnpj">📄 Correção de CNPJ, CPF ou Razão Social</option>
                  <option value="responsavel">👤 Troca de Responsável Técnico</option>
                  <option value="endereco">📍 Mudança de Endereço Comercial ou Cidade</option>
                  <option value="ramo">🎯 Inclusão ou Troca de Segmento / Ramos</option>
                  <option value="outro">⚡ Outra Informação Cadastral Específica</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  📝 Descreva os novos dados e a justificativa: *
                </label>
                <textarea
                  required
                  rows={4}
                  value={chamadoDescricao}
                  onChange={(e) => setChamadoDescricao(e.target.value)}
                  placeholder="Ex: Mudamos de endereço para a Rua das Palmeiras, 450 - Centro. Segue o comprovante para atualização cadastral no sistema..."
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setModalChamadoAberto(false)}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    color: '#94a3b8',
                    borderRadius: '8px',
                    padding: '9px 16px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviandoChamado}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                    border: 'none',
                    color: '#ffffff',
                    borderRadius: '8px',
                    padding: '9px 20px',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    cursor: enviandoChamado ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 15px rgba(236, 72, 153, 0.4)',
                  }}
                >
                  {enviandoChamado ? 'Enviando...' : '🚀 Enviar Chamado ao Administrador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
