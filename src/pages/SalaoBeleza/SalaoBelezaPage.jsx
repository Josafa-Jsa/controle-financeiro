// src/pages/SalaoBeleza/SalaoBelezaPage.jsx
/**
 * TELA OFICIAL: SALÃO DE BELEZA & ESTÉTICA
 * Dashboard personalizada para salões de cada usuário cadastrado
 * Desenvolvido por JSA Soluções Tecnológicas © 2026
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { toast } from 'react-toastify';
import { getUser, isAdmin } from '../../auth/auth';
import {
  obterConfiguracaoSalao,
  salvarConfiguracaoSalao,
  listarAgendamentos,
  listarServicos,
  salvarServico,
  excluirServico,
  restaurarServicosPadrao,
  CATEGORIAS_SERVICOS,
  PUBLICOS_ALVO,
  listarProfissionais,
  salvarProfissional,
  excluirProfissional,
  calcularMetricasSalao,
  atualizarStatusAgendamento,
  excluirAgendamento,
  obterSessaoWhatsappSalao,
  gerarQRCodeWhatsappSalao,
  conectarWhatsappSalao,
  desconectarWhatsappSalao,
  processarMensagemIAAutonoma,
  listarConversasIASalao,
  salvarConversasIASalao,
  formatarMensagemWhatsappConfirmacao,
  aprovarSolicitacaoBot,
  formatarMensagemWhatsappConfirmacaoAprovacao,
  usuarioTemSalaoVinculado,
  obterSalaoAtivo,
  obterIdSalaoUsuario,
  obterFaturaPendenteSalao,
  obterFaturaAtivaSalao,
  verificarEGerarFaturasMensaisSaloes,
  obterDiaVencimentoSalao,
  RAMOS_SALOES,
  obterRamosLiberadosSalao,
  filtrarServicosPorRamosLiberados,
  obterCategoriasLiberadasSalao,
  salaoEstaBloqueado,
  alternarBloqueioSalao,
  usuarioTemContainerSalaoCriado,
  abrirChamadoCriacaoSalao,
  solicitarCodigoPareamentoBackend,
  sincronizarStatusBackend,
  listarContatosWhatsApp,
  sincronizarCatalogoComBackend,
  sincronizarAgendamentosSalaoComBackend,
  assinarSincronizacaoSalao,
  notificarSincronizacaoSalao,
} from '../../services/salaoBelezaService';
import { enviarMensagemWhatsAppReal, desconectarSessaoWhatsApp } from '../../services/whatsappWebService';
import ModalNovoAgendamentoSalao from './ModalNovoAgendamentoSalao';
import ModalConfigSalao from './ModalConfigSalao';
import ModalEditarSolicitacaoBot from './ModalEditarSolicitacaoBot';
import ModalPixAgendamento from './ModalPixAgendamento';
import ModalComprovanteSalao from './ModalComprovanteSalao';
import ModalServicoSalao from './ModalServicoSalao';
import ModalProfissionalSalao from './ModalProfissionalSalao';
import ModalCalendarioAgenda from './ModalCalendarioAgenda';
import ModalConfirmacaoSalao from './ModalConfirmacaoSalao';
import ModalVinculoSalao from './ModalVinculoSalao';
import ModalFaturaSalaoPix from './ModalFaturaSalaoPix';
import ModalDefinirDiaPagamento from './ModalDefinirDiaPagamento';
import GestaoFinanceiraSalao from './GestaoFinanceiraSalao';
import PainelLashDesign from './PainelLashDesign';
import PainelBotoxHarmonizacao from './PainelBotoxHarmonizacao';
import PainelBarbearia from './PainelBarbearia';
import PainelEsmaltacaoNails from './PainelEsmaltacaoNails';
import PainelCabeloFeminino from './PainelCabeloFeminino';
import PainelSpaBemEstar from './PainelSpaBemEstar';
import ModalSugestaoRetornoLash from './ModalSugestaoRetornoLash';
import ModalAgendamentoOnlineBio from './ModalAgendamentoOnlineBio';
import BannerAnunciosMelhorias from './BannerAnunciosMelhorias';
import './salaoBeleza.css';

export default function SalaoBelezaPage() {
  const usuarioAtual = getUser() || {};
  const [salaoAtivo, setSalaoAtivo] = useState(() => obterSalaoAtivo(usuarioAtual));
  const salaoIdAtivo = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual) || 'salao_default';
  const [configSalao, setConfigSalao] = useState(() => obterConfiguracaoSalao(salaoIdAtivo));
  const [agendamentos, setAgendamentos] = useState(() => listarAgendamentos(salaoIdAtivo));
  const [servicos, setServicos] = useState(() => listarServicos(salaoIdAtivo));
  const [profissionais, setProfissionais] = useState(() => listarProfissionais(salaoIdAtivo));
  const [metricas, setMetricas] = useState(() => calcularMetricasSalao(salaoIdAtivo));
  const [sessaoWpp, setSessaoWpp] = useState(() => obterSessaoWhatsappSalao(salaoIdAtivo));

  // Fatura de Manutenção do Sistema JSA
  const [faturaPendente, setFaturaPendente] = useState(() => obterFaturaAtivaSalao(salaoIdAtivo));
  const [modalFaturaPixAberto, setModalFaturaPixAberto] = useState(false);
  const [modalDiaPagamentoAberto, setModalDiaPagamentoAberto] = useState(false);
  const [diaVencimentoAtivo, setDiaVencimentoAtivo] = useState(() => obterDiaVencimentoSalao(salaoIdAtivo));

  // Agendamento Online Link na Bio & Retorno Inteligente de Cílios
  const [modalBioAberto, setModalBioAberto] = useState(false);
  const [sugestaoRetornoAgd, setSugestaoRetornoAgd] = useState(null);

  // Estados para Usuário sem Container de Salão criado (Abertura de Chamado)
  const [formCriarSalao, setFormCriarSalao] = useState({
    nomeSalao: '',
    responsavel: usuarioAtual?.name || usuarioAtual?.nome || '',
    whatsapp: usuarioAtual?.whatsapp || usuarioAtual?.telefone || '',
    cidade: 'Tangará da Serra - MT',
    ramoDesejado: 'cilios',
    observacao: '',
  });
  const [enviandoChamadoCriacao, setEnviandoChamadoCriacao] = useState(false);
  const [chamadoCriacaoConcluido, setChamadoCriacaoConcluido] = useState(null);

  // Ramos de Atuação Liberados pelo Admin para este Salão
  const ramosLiberados = useMemo(() => {
    if (configSalao?.ramosAtivos && Array.isArray(configSalao.ramosAtivos) && configSalao.ramosAtivos.length > 0) {
      return configSalao.ramosAtivos;
    }
    if (salaoAtivo?.ramosAtivos && Array.isArray(salaoAtivo.ramosAtivos) && salaoAtivo.ramosAtivos.length > 0) {
      return salaoAtivo.ramosAtivos;
    }
    return obterRamosLiberadosSalao(salaoIdAtivo);
  }, [configSalao, salaoAtivo, salaoIdAtivo]);

  // Procedimentos filtrados rigorosamente pelos ramos autorizados para o salão
  const servicosDoRamo = useMemo(() => {
    return filtrarServicosPorRamosLiberados(servicos, ramosLiberados);
  }, [servicos, ramosLiberados]);

  // Categorias autorizadas para o filtro da tela (inclui categorias dos procedimentos ativos)
  const categoriasDisponiveis = useMemo(() => {
    const liberadas = obterCategoriasLiberadasSalao(ramosLiberados);
    const setCats = new Set(liberadas);
    servicosDoRamo.forEach((s) => {
      if (s.categoria && !setCats.has(s.categoria)) {
        setCats.add(s.categoria);
      }
    });
    return Array.from(setCats);
  }, [ramosLiberados, servicosDoRamo]);

  // Modal de Vínculo Multi-Salão (Aberto para novos usuários ou para alternar)
  const [modalVinculoAberto, setModalVinculoAberto] = useState(false);
  const [permiteFecharModalVinculo, setPermiteFecharModalVinculo] = useState(true);

  // Navegação de Abas
  const [abaAtiva, setAbaAtiva] = useState('dashboard'); // 'dashboard' | 'agenda' | 'whatsapp' | 'servicos' | 'financeiro' | 'lash' | 'botox' | 'barbearia' | 'esmaltacao' | 'cabelo' | 'spa'

  // Garante que se a aba ativa pertencer a um ramo não liberado pelo Admin, volta suavemente para 'dashboard'
  useEffect(() => {
    const abasRamos = {
      lash: 'cilios',
      botox: 'botox',
      barbearia: 'barbearia',
      esmaltacao: 'esmaltacao',
      cabelo: 'cabelo',
      spa: 'spa',
    };
    if (abasRamos[abaAtiva] && !ramosLiberados.includes(abasRamos[abaAtiva])) {
      setAbaAtiva('dashboard');
    }
  }, [abaAtiva, ramosLiberados]);

  // Sincroniza dados sempre que o salão ativo mudar
  useEffect(() => {
    if (salaoAtivo?.id) {
      const sid = salaoAtivo.id;
      setConfigSalao(obterConfiguracaoSalao(sid));
      setAgendamentos(listarAgendamentos(sid));
      setServicos(listarServicos(sid));
      setProfissionais(listarProfissionais(sid));
      setMetricas(calcularMetricasSalao(sid));
      setFaturaPendente(obterFaturaAtivaSalao(sid));
      setSessaoWpp(obterSessaoWhatsappSalao(sid));
    }
  }, [salaoAtivo?.id]);

  // Filtros da Agenda
  const [filtroPeriodo, setFiltroPeriodo] = useState('todos'); // 'hoje' | 'amanha' | 'semana' | 'todos'
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroProfissional, setFiltroProfissional] = useState('todos');
  const [termoBusca, setTermoBusca] = useState('');

  // Modais
  const [modalNovoAgdAberto, setModalNovoAgdAberto] = useState(false);
  const [modalConfigAberto, setModalConfigAberto] = useState(false);
  const [agendamentoParaEditar, setAgendamentoParaEditar] = useState(null);

  // Modal de Validação / Edição de Solicitação do Bot
  const [modalEditarSolicitacaoAberto, setModalEditarSolicitacaoAberto] = useState(false);
  const [solicitacaoParaEditar, setSolicitacaoParaEditar] = useState(null);

  // Modais de PIX e Comprovante
  const [modalPixAberto, setModalPixAberto] = useState(false);
  const [agendamentoParaPix, setAgendamentoParaPix] = useState(null);
  const [modalComprovanteAberto, setModalComprovanteAberto] = useState(false);
  const [agendamentoParaComprovante, setAgendamentoParaComprovante] = useState(null);
  const [formaPagamentoComprovante, setFormaPagamentoComprovante] = useState('PIX');

  // Modais e Filtros de Procedimentos & Combos
  const [modalServicoAberto, setModalServicoAberto] = useState(false);
  const [servicoParaEditar, setServicoParaEditar] = useState(null);
  const [filtroCategoriaServico, setFiltroCategoriaServico] = useState('todas');
  const [filtroPublicoServico, setFiltroPublicoServico] = useState('todos');
  const [buscaServico, setBuscaServico] = useState('');

  // Modal Calendário / Agenda de Anotações
  const [modalCalendarioAberto, setModalCalendarioAberto] = useState(false);

  // Modais de Profissional / Atendente da Equipe
  const [modalProfissionalAberto, setModalProfissionalAberto] = useState(false);
  const [profissionalParaEditar, setProfissionalParaEditar] = useState(null);

  // Modal de Confirmação & Alertas Nativos do Sistema (Substitui window.confirm e window.alert)
  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    titulo: '',
    mensagem: '',
    tipo: 'alerta',
    textoConfirmar: 'Sim, Confirmar',
    textoCancelar: 'Cancelar',
    icone: null,
    onConfirmar: () => { },
  });

  const pedirConfirmacao = ({
    titulo,
    mensagem,
    tipo = 'alerta',
    textoConfirmar = 'Sim, Confirmar',
    textoCancelar = 'Cancelar',
    icone = null,
    onConfirmar,
  }) => {
    setModalConfirmacao({
      isOpen: true,
      titulo,
      mensagem,
      tipo,
      textoConfirmar,
      textoCancelar,
      icone,
      onConfirmar: () => {
        setModalConfirmacao((prev) => ({ ...prev, isOpen: false }));
        if (onConfirmar) onConfirmar();
      },
    });
  };

  // Estados do WhatsApp & QR Code
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);
  const [loadingQR, setLoadingQR] = useState(false);
  const [qrCountdown, setQrCountdown] = useState(60);
  const [numeroSimulado, setNumeroSimulado] = useState(usuarioAtual.whatsapp || '(66) 99723-5560');
  const [codigoPareamento, setCodigoPareamento] = useState(null);
  const [solicitandoPareamento, setSolicitandoPareamento] = useState(false);
  const [contatosWpp, setContatosWpp] = useState([]);
  const [carregandoContatos, setCarregandoContatos] = useState(false);
  const [buscaContatoWpp, setBuscaContatoWpp] = useState('');

  // Ref e Handlers para Upload de Foto do Estabelecimento
  const inputFotoEstabelecimentoRef = useRef(null);

  const handleSelecionarFotoEstabelecimento = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione um arquivo de imagem válido (PNG, JPG, JPEG, WEBP).');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error('A imagem selecionada é muito grande. Escolha uma foto de até 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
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

        const atualizado = salvarConfiguracaoSalao({ fotoEstabelecimento: dataUrl });
        setConfigSalao(atualizado);
        window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: atualizado }));
        toast.success('📸 Foto do estabelecimento adicionada com sucesso!');
      };
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoverFotoEstabelecimento = (e) => {
    e.stopPropagation();
    pedirConfirmacao({
      titulo: 'Remover Foto do Estabelecimento',
      mensagem: 'Deseja remover a foto atual do seu salão?',
      tipo: 'alerta',
      icone: '🗑️',
      textoConfirmar: 'Sim, Remover',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        const atualizado = salvarConfiguracaoSalao({ fotoEstabelecimento: null });
        setConfigSalao(atualizado);
        window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: atualizado }));
        toast.info('Foto do estabelecimento removida.');
      },
    });
  };

  // Chat do Simulador de IA WhatsApp
  const [chatConversas, setChatConversas] = useState(listarConversasIASalao());
  const [conversaAtivaIdx, setConversaAtivaIdx] = useState(0);
  const [inputMensagemChat, setInputMensagemChat] = useState('');
  const [iaDigitando, setIaDigitando] = useState(false);
  const chatScrollRef = useRef(null);

  // Recarrega todos os dados
  const recarregarDados = () => {
    const sAtivo = obterSalaoAtivo(usuarioAtual);
    if (sAtivo) {
      setSalaoAtivo(sAtivo);
    }
    const sid = sAtivo?.id || salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
    const cfg = obterConfiguracaoSalao(sid);
    setConfigSalao(cfg);
    const agds = listarAgendamentos(sid);
    setAgendamentos(agds);
    setServicos(listarServicos(sid));
    setProfissionais(listarProfissionais(sid));
    setMetricas(calcularMetricasSalao(sid));
    setSessaoWpp(obterSessaoWhatsappSalao(sid));

    // Motor de recorrência automática de faturas mensais
    verificarEGerarFaturasMensaisSaloes(sid);

    const faturaP = obterFaturaAtivaSalao(sid);
    setFaturaPendente(faturaP);

    const diaSalvo = obterDiaVencimentoSalao(sid);
    setDiaVencimentoAtivo(diaSalvo);

    // Se houver fatura ativa e o salão ainda não tiver escolhido o dia de vencimento, abre o modal na tela do usuário
    if (faturaP && (!diaSalvo || faturaP.aguardandoDefinicaoDia)) {
      setModalDiaPagamentoAberto(true);
    }
  };

  useEffect(() => {
    // Apenas ADMIN possui privilégios de criar ou alternar salões. Usuários comuns acessam o salão atribuído pelo Admin.
    if (isAdmin(usuarioAtual) && !usuarioTemSalaoVinculado(usuarioAtual)) {
      setPermiteFecharModalVinculo(false);
      setModalVinculoAberto(true);
    } else {
      setModalVinculoAberto(false);
    }

    recarregarDados();

    // Sincronização imediata no backend ao montar a tela (catálogo + agendamentos do salão)
    const sincronizarTudoSalao = async () => {
      await sincronizarCatalogoComBackend().catch(() => {});
      const sAtual = obterSalaoAtivo(usuarioAtual);
      const sidAtual = sAtual?.id || obterIdSalaoUsuario(usuarioAtual);
      if (sidAtual) {
        await sincronizarAgendamentosSalaoComBackend(sidAtual).catch(() => {});
      }
      recarregarDados();
    };
    sincronizarTudoSalao();

    // Assina canal de sincronização em tempo real (BroadcastChannel + eventos)
    const cancelarAssinatura = assinarSincronizacaoSalao(() => {
      recarregarDados();
    });

    const handleConfigChange = () => {
      recarregarDados();
    };

    const handleFaturaChange = () => {
      const sAtivo = obterSalaoAtivo(usuarioAtual);
      const sid = sAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
      const faturaP = obterFaturaAtivaSalao(sid);
      setFaturaPendente(faturaP);
      const diaSalvo = obterDiaVencimentoSalao(sid);
      setDiaVencimentoAtivo(diaSalvo);
      if (faturaP && (!diaSalvo || faturaP.aguardandoDefinicaoDia)) {
        setModalDiaPagamentoAberto(true);
      }
    };

    // Polling ativo a cada 3 segundos com o backend para sincronização entre computadores/navegadores/APK distintos
    const timerPolling = setInterval(() => {
      sincronizarTudoSalao();
    }, 3000);

    // Sincroniza imediatamente ao alternar ou focar a aba da janela
    const handleWindowFocus = () => {
      sincronizarCatalogoComBackend()
        .then(() => recarregarDados())
        .catch(() => {});
    };

    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('salao_alterado', handleConfigChange);
    window.addEventListener('salao_config_alterada', handleConfigChange);
    window.addEventListener('salao_servicos_alterados', handleConfigChange);
    window.addEventListener('salao_ramos_alterados', handleConfigChange);
    window.addEventListener('salao_upgrade_concluido', handleConfigChange);
    window.addEventListener('salao_fatura_alterada', handleFaturaChange);
    window.addEventListener('storage', handleConfigChange);

    return () => {
      cancelarAssinatura();
      clearInterval(timerPolling);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('salao_alterado', handleConfigChange);
      window.removeEventListener('salao_config_alterada', handleConfigChange);
      window.removeEventListener('salao_servicos_alterados', handleConfigChange);
      window.removeEventListener('salao_ramos_alterados', handleConfigChange);
      window.removeEventListener('salao_upgrade_concluido', handleConfigChange);
      window.removeEventListener('salao_fatura_alterada', handleFaturaChange);
      window.removeEventListener('storage', handleConfigChange);
    };
  }, []);

  // Rolagem automática do chat do simulador
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatConversas, iaDigitando, abaAtiva]);

  // Carrega contatos sincronizados via WhatsApp Web
  const carregarContatosWpp = async () => {
    try {
      setCarregandoContatos(true);
      const list = await listarContatosWhatsApp();
      if (Array.isArray(list)) {
        setContatosWpp(list);
      }
    } catch (e) {
      console.warn('[SalaoBelezaPage] Erro ao carregar contatos:', e);
    } finally {
      setCarregandoContatos(false);
    }
  };

  // Carrega contatos sempre que o WhatsApp estiver conectado ou quando abrir a aba whatsapp
  useEffect(() => {
    if (sessaoWpp.conectado) {
      carregarContatosWpp();
    }
  }, [sessaoWpp.conectado, abaAtiva]);

  // Carrega QR Code oficial do WhatsApp Web quando abre aba se desconectado
  const carregarQRCode = async (forcar = false) => {
    if (!forcar && sessaoWpp.conectado) return;
    try {
      setLoadingQR(true);
      const res = await gerarQRCodeWhatsappSalao();
      if (res?.conectada && !forcar) {
        const sid = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
        const novaSessao = {
          conectado: true,
          numero: res.numero || configSalao.telefone || '',
          nomeDispositivo: 'WhatsApp Web Multi-Device (Pareado)',
          conectadoEm: new Date().toISOString(),
          bateria: 95,
          botAutonomoAtivo: true,
          lembretesAutomaticos: true,
        };
        setSessaoWpp(novaSessao);
        salvarSessaoWhatsappSalao(novaSessao, sid);
        toast.success('🎉 WhatsApp conectado com sucesso!');
        carregarContatosWpp();
      } else if (res?.qrDataUrl) {
        setQrCodeDataUrl(res.qrDataUrl);
        setQrCountdown(60);
      } else {
        setQrCodeDataUrl(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingQR(false);
    }
  };

  // Ao abrir a aba WhatsApp, sincroniza imediatamente com o status real do backend
  // (se o backend estiver desconectado, limpa o estado local e exibe o QR Code)
  useEffect(() => {
    if (abaAtiva !== 'whatsapp') return;
    let ativo = true;
    sincronizarStatusBackend()
      .then((status) => {
        if (!ativo || !status) return;
        const sid = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
        if (!status.conectada) {
          const desconectada = desconectarWhatsappSalao(sid);
          setSessaoWpp(desconectada);
          if (status.qrCodeDataUrl) {
            setQrCodeDataUrl(status.qrCodeDataUrl);
            setQrCountdown(60);
          } else {
            carregarQRCode(true);
          }
        }
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [abaAtiva]);

  useEffect(() => {
    if (abaAtiva === 'whatsapp' && !sessaoWpp.conectado) {
      carregarQRCode();
    }
  }, [abaAtiva, sessaoWpp.conectado]);

  // Polling em tempo real: detecta instantaneamente quando o celular lê o QR Code
  useEffect(() => {
    if (abaAtiva !== 'whatsapp' || sessaoWpp.conectado) return;

    const pollInterval = setInterval(async () => {
      try {
        const status = await sincronizarStatusBackend();
        if (status?.conectada) {
          const sid = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
          const novaSessao = {
            conectado: true,
            numero: status.numero || configSalao.telefone || '',
            nomeDispositivo: status.dispositivo || 'WhatsApp Web Multi-Device (Pareado)',
            conectadoEm: status.conectadoEm || new Date().toISOString(),
            bateria: status.bateria || 95,
            botAutonomoAtivo: true,
            lembretesAutomaticos: true,
          };
          setSessaoWpp(novaSessao);
          salvarSessaoWhatsappSalao(novaSessao, sid);
          toast.success('🎉 WhatsApp conectado com sucesso! O robô de procedimentos e o acesso total aos contatos estão ativos.');
          carregarContatosWpp();
        } else if (status?.qrCodeDataUrl && status.qrCodeDataUrl !== qrCodeDataUrl) {
          setQrCodeDataUrl(status.qrCodeDataUrl);
        }
      } catch (_) {}
    }, 2500);

    return () => clearInterval(pollInterval);
  }, [abaAtiva, sessaoWpp.conectado, qrCodeDataUrl, salaoAtivo, usuarioAtual, configSalao]);

  // Contador de renovação do QR Code
  useEffect(() => {
    if (abaAtiva !== 'whatsapp' || sessaoWpp.conectado) return;
    const interval = setInterval(() => {
      setQrCountdown((prev) => {
        if (prev <= 1) {
          carregarQRCode();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [abaAtiva, sessaoWpp.conectado]);

  // Solicitar Código de Pareamento Oficial do WhatsApp
  const handleSolicitarCodigoPareamento = async () => {
    const tel = numeroSimulado || configSalao.telefone;
    if (!tel) {
      toast.warn('Por favor, informe o número de telefone do salão com DDD.');
      return;
    }
    try {
      setSolicitandoPareamento(true);
      const res = await solicitarCodigoPareamentoBackend(tel);
      if (res?.code) {
        setCodigoPareamento(res.code);
        toast.success(`🔑 Código de pareamento gerado: ${res.code}`);
      } else if (res?.conectada) {
        const sid = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
        const novaSessao = {
          conectado: true,
          numero: tel,
          nomeDispositivo: 'WhatsApp Web Multi-Device (Pareado)',
          conectadoEm: new Date().toISOString(),
          bateria: 95,
          botAutonomoAtivo: true,
          lembretesAutomaticos: true,
        };
        setSessaoWpp(novaSessao);
        salvarSessaoWhatsappSalao(novaSessao, sid);
        toast.success('📲 WhatsApp conectado com sucesso!');
        carregarContatosWpp();
      }
    } catch (err) {
      toast.error(`Falha ao gerar código de pareamento: ${err.message || 'Servidor indisponível'}`);
    } finally {
      setSolicitandoPareamento(false);
    }
  };

  // Conectar WhatsApp Simulado/Instantâneo
  const handleConectarWhatsapp = () => {
    const conectada = conectarWhatsappSalao(numeroSimulado, configSalao.nomeSalao);
    setSessaoWpp(conectada);
    toast.success(`📲 WhatsApp do ${configSalao.nomeSalao} conectado com sucesso! O robô autônomo está ativo.`);
    carregarContatosWpp();
  };

  // Desconectar WhatsApp (desvincula no backend Baileys + limpa sessão local + gera novo QR Code)
  const handleDesconectarWhatsapp = async () => {
    try {
      setLoadingQR(true);
      const resBackend = await desconectarSessaoWhatsApp();
      const sid = salaoAtivo?.id || obterIdSalaoUsuario(usuarioAtual);
      const desconectada = desconectarWhatsappSalao(sid);
      setSessaoWpp(desconectada);
      setContatosWpp([]);
      setCodigoPareamento(null);
      if (resBackend?.qrCodeDataUrl) {
        setQrCodeDataUrl(resBackend.qrCodeDataUrl);
        setQrCountdown(60);
      } else {
        setQrCodeDataUrl(null);
        await carregarQRCode(true);
      }
    } catch (err) {
      console.error('[SalaoBelezaPage] Erro ao desconectar WhatsApp:', err);
      toast.error('Não foi possível desconectar a sessão do WhatsApp. Tente novamente.');
    } finally {
      setLoadingQR(false);
    }
  };

  // Enviar Mensagem no Simulador de IA WhatsApp
  const handleEnviarMensagemSimulador = (e) => {
    e.preventDefault();
    if (!inputMensagemChat.trim()) return;

    const textoUsuario = inputMensagemChat.trim();
    setInputMensagemChat('');

    const convAtual = chatConversas[conversaAtivaIdx] || chatConversas[0];
    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Mensagem do cliente
    const novasMensagens = [
      ...convAtual.mensagens,
      { autor: 'cliente', texto: textoUsuario, hora: agoraHora },
    ];

    const atualizada = { ...convAtual, mensagens: novasMensagens };
    const listaClone = [...chatConversas];
    listaClone[conversaAtivaIdx] = atualizada;
    setChatConversas(listaClone);
    salvarConversasIASalao(listaClone);

    // Resposta Autônoma da IA com delay realista
    setIaDigitando(true);
    setTimeout(() => {
      const processamento = processarMensagemIAAutonoma(
        textoUsuario,
        convAtual.id,
        convAtual.clienteNome,
        convAtual.clienteTelefone
      );

      const horaIa = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const comRespostaIa = [
        ...novasMensagens,
        { autor: 'ia', texto: processamento.resposta, hora: horaIa },
      ];

      const convFinal = {
        ...convAtual,
        mensagens: comRespostaIa,
        status: processamento.tipo === 'confirmacao_sucesso' ? 'agendado' : convAtual.status,
      };

      listaClone[conversaAtivaIdx] = convFinal;
      setChatConversas([...listaClone]);
      salvarConversasIASalao(listaClone);
      setIaDigitando(false);

      // Se a IA criou um agendamento novo, recarrega a tabela e avisa!
      if (processamento.agendamentoCriado) {
        recarregarDados();
        toast.info(`🔔 Nova solicitação do WhatsApp (${convAtual.clienteNome}) enviada ao sistema para sua aprovação!`);
      }
    }, 1200);
  };

  // Ações de Validação e Aprovação de Solicitações do Bot WhatsApp
  const handleAceitarSolicitacaoDireto = async (solic) => {
    try {
      const res = aprovarSolicitacaoBot(solic.id, solic.data, solic.horario);
      if (res && res.agendamento) {
        const cfgAtual = obterConfiguracaoSalao();
        const textoMsg = formatarMensagemWhatsappConfirmacaoAprovacao(res.agendamento, cfgAtual, false);
        try {
          await enviarMensagemWhatsAppReal(solic.clienteTelefone, textoMsg);
          toast.success(`✅ Agendamento de ${solic.clienteNome} confirmado e notificado no WhatsApp!`);
        } catch (e) {
          const telDigitos = (solic.clienteTelefone || '').replace(/\D/g, '');
          const link = `https://wa.me/55${telDigitos}?text=${encodeURIComponent(textoMsg)}`;
          window.open(link, '_blank');
          toast.info('📱 Abrindo WhatsApp para enviar a confirmação...');
        }
        recarregarDados();
      }
    } catch (e) {
      console.error(e);
      toast.error('Erro ao aprovar solicitação.');
    }
  };

  const handleEditarSolicitacao = (solic) => {
    setSolicitacaoParaEditar(solic);
    setModalEditarSolicitacaoAberto(true);
  };

  const handleRecusarSolicitacao = (solic) => {
    pedirConfirmacao({
      titulo: 'Recusar Solicitação do Robô',
      mensagem: `Deseja realmente RECUSAR a solicitação de agendamento de "${solic.clienteNome}"? O horário será liberado no sistema.`,
      tipo: 'perigo',
      icone: '🚫',
      textoConfirmar: 'Sim, Recusar',
      textoCancelar: 'Voltar',
      onConfirmar: () => {
        atualizarStatusAgendamento(solic.id, 'cancelado');
        toast.info(`🚫 Solicitação de ${solic.clienteNome} foi recusada.`);
        recarregarDados();
      },
    });
  };

  // Alterar Status do Agendamento
  const handleAlterarStatus = (agdId, novoStatus) => {
    atualizarStatusAgendamento(agdId, novoStatus);
    toast.info(`Status alterado para: ${novoStatus}`);

    // Se concluiu um procedimento, abre o comprovante oficial personalizado e sugestão de manutenção preventiva
    if (novoStatus === 'concluido') {
      const agdAlvo = agendamentos.find((a) => a.id === agdId);
      if (agdAlvo) {
        // Abre imediatamente o comprovante oficial personalizado do salão
        handleAbrirComprovante(agdAlvo, agdAlvo.formaPagamento || 'PIX');

        const nomeSrv = (agdAlvo.servico || agdAlvo.servicoNome || '').toLowerCase();
        if (
          nomeSrv.includes('cílios') ||
          nomeSrv.includes('cilios') ||
          nomeSrv.includes('lash') ||
          nomeSrv.includes('volume') ||
          nomeSrv.includes('fio a fio') ||
          nomeSrv.includes('extensão') ||
          nomeSrv.includes('extensao')
        ) {
          setSugestaoRetornoAgd(agdAlvo);
        }
      }
    }

    recarregarDados();
  };

  // Confirmar Recebimento do Cliente com emissão imediata do comprovante oficial
  const handleConfirmarRecebimento = (item, forma = 'PIX') => {
    atualizarStatusAgendamento(item.id, 'concluido');
    toast.success(`💰 Pagamento recebido com sucesso de ${item.clienteNome || 'Cliente'}!`);
    recarregarDados();
    handleAbrirComprovante({ ...item, status: 'concluido', formaPagamento: forma }, forma);
  };

  // Excluir Agendamento (Sem enviar mensagem ao cliente, confirmação apenas para o usuário)
  const handleExcluirAgendamento = (agdId, clienteNome) => {
    pedirConfirmacao({
      titulo: 'Excluir Agendamento',
      mensagem: `Deseja realmente EXCLUIR o agendamento de "${clienteNome}" permanentemente da agenda? Nenhuma notificação será enviada ao cliente.`,
      tipo: 'perigo',
      icone: '🗑️',
      textoConfirmar: 'Sim, Excluir',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        excluirAgendamento(agdId);
        toast.success(`🗑️ Agendamento de "${clienteNome}" excluído com sucesso!`);
        recarregarDados();
      },
    });
  };

  // Disparar WhatsApp para o cliente
  const handleDispararWhatsappCliente = async (agd) => {
    const cfgAtual = obterConfiguracaoSalao();
    const textoMsg = formatarMensagemWhatsappConfirmacao(agd, cfgAtual);
    try {
      await enviarMensagemWhatsAppReal(agd.clienteTelefone, textoMsg);
      toast.success(`📲 Mensagem enviada para ${agd.clienteNome} via WhatsApp!`);
    } catch (e) {
      // Fallback abre wa.me
      const telDigitos = (agd.clienteTelefone || '').replace(/\D/g, '');
      const link = `https://wa.me/55${telDigitos}?text=${encodeURIComponent(textoMsg)}`;
      window.open(link, '_blank');
      toast.info('Abrindo WhatsApp Web para envio...');
    }
  };

  // Ações de Pix, Comprovante e Cancelamento
  const handleAbrirPix = (item) => {
    setAgendamentoParaPix(item);
    setModalPixAberto(true);
  };

  const handleAbrirComprovante = (item, forma = 'PIX') => {
    setAgendamentoParaComprovante(item);
    setFormaPagamentoComprovante(forma);
    setModalComprovanteAberto(true);
  };

  const handleCancelarDireto = (item) => {
    pedirConfirmacao({
      titulo: 'Cancelar Agendamento',
      mensagem: `Deseja realmente CANCELAR o agendamento de "${item.clienteNome}"? O horário será liberado para novos atendimentos.`,
      tipo: 'perigo',
      icone: '🚫',
      textoConfirmar: 'Sim, Cancelar Agendamento',
      textoCancelar: 'Manter Agendamento',
      onConfirmar: () => {
        atualizarStatusAgendamento(item.id, 'cancelado');
        toast.info(`🚫 Agendamento de ${item.clienteNome} foi cancelado.`);
        recarregarDados();
      },
    });
  };

  // Ações de Procedimentos & Combos
  const handleNovoServico = () => {
    setServicoParaEditar(null);
    setModalServicoAberto(true);
  };

  const handleEditarServico = (srv) => {
    setServicoParaEditar(srv);
    setModalServicoAberto(true);
  };

  const handleExcluirServico = (srv) => {
    pedirConfirmacao({
      titulo: 'Remover Procedimento / Combo',
      mensagem: `Deseja realmente remover o procedimento/combo "${srv.nome}" do catálogo?`,
      tipo: 'perigo',
      icone: '🗑️',
      textoConfirmar: 'Sim, Remover',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        excluirServico(srv.id);
        toast.success(`Procedimento "${srv.nome}" removido.`);
        recarregarDados();
      },
    });
  };

  const handleRestaurarPadraoServicos = () => {
    pedirConfirmacao({
      titulo: 'Restaurar Catálogo Padrão Completo',
      mensagem:
        'Deseja restaurar o catálogo de procedimentos para o modelo padrão completo com todos os combos e nichos (Salão, Barbearia, Spa, Estética e Makers)?',
      tipo: 'alerta',
      icone: '🔄',
      textoConfirmar: 'Sim, Restaurar Catálogo',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        restaurarServicosPadrao();
        toast.success('Catálogo completo restaurado com sucesso!');
        recarregarDados();
      },
    });
  };

  // Ações de Atendentes / Profissionais da Equipe
  const handleNovoProfissional = () => {
    setProfissionalParaEditar(null);
    setModalProfissionalAberto(true);
  };

  const handleEditarProfissional = (pro) => {
    setProfissionalParaEditar(pro);
    setModalProfissionalAberto(true);
  };

  const handleExcluirProfissional = (pro) => {
    pedirConfirmacao({
      titulo: 'Excluir Atendente da Equipe',
      mensagem: `Deseja realmente EXCLUIR o atendente "${pro.nome}" da equipe?`,
      tipo: 'perigo',
      icone: '🗑️',
      textoConfirmar: 'Sim, Excluir Atendente',
      textoCancelar: 'Cancelar',
      onConfirmar: () => {
        excluirProfissional(pro.id);
        toast.success(`Atendente "${pro.nome}" excluído da equipe.`);
        recarregarDados();
      },
    });
  };

  const handleAgendarServicoDireto = (srv) => {
    const valSugerido =
      srv.tipoOferta !== 'normal' && srv.valorPromocional ? srv.valorPromocional : srv.valor;
    setAgendamentoParaEditar({
      servicoId: srv.id,
      servicoNome: srv.nome,
      valor: valSugerido,
      tipoOferta: srv.tipoOferta || 'normal',
      descricaoOferta: srv.descricaoOferta || '',
    });
    setModalNovoAgdAberto(true);
  };

  // Filtragem de Procedimentos & Combos (respeitando os ramos autorizados)
  const servicosFiltrados = servicosDoRamo.filter((s) => {
    if (filtroCategoriaServico !== 'todas') {
      if (filtroCategoriaServico === 'Combos & Pacotes') {
        if (s.categoria !== 'Combos & Pacotes' && s.tipoOferta !== 'combo') return false;
      } else if (s.categoria !== filtroCategoriaServico) {
        return false;
      }
    }
    if (filtroPublicoServico !== 'todos') {
      if (s.publico && s.publico !== filtroPublicoServico && s.publico !== 'Unissex') {
        return false;
      }
    }
    if (buscaServico.trim()) {
      const q = buscaServico.toLowerCase();
      const nomeL = (s.nome || '').toLowerCase();
      const catL = (s.categoria || '').toLowerCase();
      const descL = (s.descricao || '').toLowerCase();
      const itensL = (s.itensInclusos || '').toLowerCase();
      const ofrL = (s.descricaoOferta || '').toLowerCase();
      return nomeL.includes(q) || catL.includes(q) || descL.includes(q) || itensL.includes(q) || ofrL.includes(q);
    }
    return true;
  });

  // Filtragem da Agenda
  const hoje = new Date().toISOString().slice(0, 10);
  const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const agendamentosFiltrados = agendamentos.filter((agd) => {
    if (filtroPeriodo === 'hoje' && agd.data !== hoje) return false;
    if (filtroPeriodo === 'amanha' && agd.data !== amanha) return false;
    if (filtroStatus !== 'todos' && agd.status !== filtroStatus) return false;
    if (filtroProfissional !== 'todos' && agd.profissionalId !== filtroProfissional) return false;

    if (termoBusca.trim()) {
      const t = termoBusca.toLowerCase().trim();
      return (
        String(agd.clienteNome || '').toLowerCase().includes(t) ||
        String(agd.servicoNome || '').toLowerCase().includes(t) ||
        String(agd.profissionalNome || '').toLowerCase().includes(t) ||
        String(agd.clienteTelefone || '').includes(t)
      );
    }
    return true;
  });

  // Agendamentos de Hoje para o Dashboard
  const agendamentosHoje = agendamentos.filter((a) => a.data === hoje && a.status !== 'cancelado');

  // Solicitações do Bot WhatsApp que requerem aceite ou ajuste de dia/horário pelo usuário
  const solicitacoesBot = agendamentos.filter(
    (a) => a.status === 'aguardando_aprovacao' || (a.status === 'pendente' && a.origem === 'whatsapp_ia')
  );

  const tituloExibicao =
    configSalao?.nomeSalao && configSalao.nomeSalao.trim().length > 0
      ? configSalao.nomeSalao.trim()
      : (salaoAtivo?.nome || `Studio ${usuarioAtual.name || usuarioAtual.nome || 'JSA'} • Beleza & Estética`);

  const ehAdmin = isAdmin(usuarioAtual);
  const estaBloqueado = useMemo(() => {
    return salaoEstaBloqueado(salaoIdAtivo) || Boolean(salaoAtivo?.bloqueado || salaoAtivo?.bloqueadoPorFaltaPagamento);
  }, [salaoIdAtivo, salaoAtivo]);

  const temContainerCriado = ehAdmin || usuarioTemContainerSalaoCriado(usuarioAtual);

  // Se o usuário tem acesso à tela de Salão de Beleza, mas NÃO possui container criado pelo Admin:
  if (!temContainerCriado) {
    return (
      <div
        className="salao-container"
        style={{
          minHeight: '85vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
        }}
      >
        <div
          className="dark-neon-card"
          style={{
            maxWidth: '680px',
            width: '100%',
            background: 'linear-gradient(155deg, #111827 0%, #17112c 100%)',
            border: '2px solid rgba(236, 72, 153, 0.45)',
            borderRadius: '24px',
            padding: '36px 30px',
            textAlign: 'center',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(236, 72, 153, 0.25)',
            animation: 'fadeInUp 0.3s ease-out',
          }}
        >
          <div
            style={{
              width: '76px',
              height: '76px',
              borderRadius: '50%',
              background: 'rgba(236, 72, 153, 0.18)',
              border: '2px solid #ec4899',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '36px',
              margin: '0 auto 16px auto',
              boxShadow: '0 0 25px rgba(236, 72, 153, 0.35)',
            }}
          >
            ✂️
          </div>

          <span
            style={{
              background: 'rgba(236, 72, 153, 0.2)',
              border: '1px solid rgba(236, 72, 153, 0.5)',
              color: '#f472b6',
              padding: '4px 14px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
            }}
          >
            Container de Salão Não Encontrado
          </span>

          <h2 style={{ margin: '14px 0 8px 0', fontSize: '1.4rem', color: '#ffffff', fontWeight: 900 }}>
            Você não possui acesso ativo à página do Salão de Beleza
          </h2>

          <p style={{ margin: '0 auto 20px auto', maxWidth: '520px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: '1.5' }}>
            Seu usuário possui liberação no sistema, porém o seu <strong>container exclusivo de estabelecimento</strong> ainda não foi criado pela administração JSA.
            Para liberar seu acesso completo, preencha os dados abaixo para <strong>abrir um chamado imediato</strong> solicitando a criação do seu salão.
          </p>

          {/* BOX / FORMULÁRIO DE ABERTURA DE CHAMADO PARA CRIAÇÃO DO SALÃO */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1.5px solid rgba(139, 92, 246, 0.35)',
              borderRadius: '16px',
              padding: '20px 22px',
              textAlign: 'left',
              marginBottom: '16px',
            }}
          >
            <h4 style={{ margin: '0 0 14px 0', fontSize: '13px', fontWeight: 800, color: '#c084fc', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>🎫</span> Solicitar Criação de Container (Abrir Chamado)
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  Nome Desejado do Salão / Estúdio: *
                </label>
                <input
                  type="text"
                  value={formCriarSalao.nomeSalao}
                  onChange={(e) => setFormCriarSalao({ ...formCriarSalao, nomeSalao: e.target.value })}
                  placeholder="Ex: Studio Cris Cândido"
                  style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  Responsável Técnico / Profissional: *
                </label>
                <input
                  type="text"
                  value={formCriarSalao.responsavel}
                  onChange={(e) => setFormCriarSalao({ ...formCriarSalao, responsavel: e.target.value })}
                  placeholder="Nome do Profissional"
                  style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  WhatsApp para Contato / Agendamentos: *
                </label>
                <input
                  type="text"
                  value={formCriarSalao.whatsapp}
                  onChange={(e) => setFormCriarSalao({ ...formCriarSalao, whatsapp: e.target.value })}
                  placeholder="(65) 99999-9999"
                  style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                  Cidade / Estado: *
                </label>
                <input
                  type="text"
                  value={formCriarSalao.cidade}
                  onChange={(e) => setFormCriarSalao({ ...formCriarSalao, cidade: e.target.value })}
                  placeholder="Tangará da Serra - MT"
                  style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                Segmento / Especialidade Desejada:
              </label>
              <select
                value={formCriarSalao.ramoDesejado}
                onChange={(e) => setFormCriarSalao({ ...formCriarSalao, ramoDesejado: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12.5px', boxSizing: 'border-box' }}
              >
                <option value="cilios">👁️ Estúdio de Cílios & Lash Design</option>
                <option value="botox">💉 Botox & Harmonização Facial (Injetáveis)</option>
                <option value="barbearia">💈 Barbearia & Barber Shop</option>
                <option value="esmaltacao">💅 Nail Designer & Esmaltação</option>
                <option value="salao_geral">💇‍♀️ Salão de Beleza Completo & Cabelos</option>
                <option value="estetica">✨ Estética Facial, Corporal & Spa</option>
              </select>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                Observações Adicionais para a Administração:
              </label>
              <textarea
                rows={2}
                value={formCriarSalao.observacao}
                onChange={(e) => setFormCriarSalao({ ...formCriarSalao, observacao: e.target.value })}
                placeholder="Detalhes ou procedimentos que gostaria de disponibilizar no seu salão..."
                style={{ width: '100%', padding: '8px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff', fontSize: '12px', boxSizing: 'border-box', resize: 'vertical' }}
              />
            </div>

            {chamadoCriacaoConcluido ? (
              <div style={{ background: 'rgba(16, 185, 129, 0.15)', border: '1.5px solid #10b981', borderRadius: '10px', padding: '14px', textAlign: 'center' }}>
                <strong style={{ color: '#34d399', fontSize: '13.5px', display: 'block', marginBottom: '6px' }}>
                  ✅ Chamado #{chamadoCriacaoConcluido.protocolo} aberto com sucesso!
                </strong>
                <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#cbd5e1' }}>
                  Nossa equipe administrativa foi notificada e criará o container exclusivo do seu estabelecimento.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const textoZap = `Olá JSA Soluções Tecnológicas! Acompanho o Chamado #${chamadoCriacaoConcluido.protocolo} para criação do container do salão "${chamadoCriacaoConcluido.clienteNome}".`;
                    window.open(`https://wa.me/5565920040409?text=${encodeURIComponent(textoZap)}`, '_blank');
                  }}
                  style={{
                    background: '#25D366',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>💬</span> Reenviar Notificação WhatsApp
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={enviandoChamadoCriacao}
                onClick={async () => {
                  if (!formCriarSalao.nomeSalao?.trim()) {
                    toast.warn('Por favor, informe o nome desejado para o salão.');
                    return;
                  }
                  setEnviandoChamadoCriacao(true);
                  try {
                    const chm = await abrirChamadoCriacaoSalao(usuarioAtual, formCriarSalao);
                    setChamadoCriacaoConcluido(chm);
                    toast.success(`🎫 Chamado #${chm.protocolo} aberto! Notificação enviada à administração.`);
                  } catch (err) {
                    console.error('Erro ao abrir chamado:', err);
                    toast.error('Erro ao abrir chamado. Tente novamente.');
                  } finally {
                    setEnviandoChamadoCriacao(false);
                  }
                }}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '13.5px',
                  cursor: enviandoChamadoCriacao ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 18px rgba(236, 72, 153, 0.45)',
                  transition: 'all 0.2s',
                }}
              >
                {enviandoChamadoCriacao ? '⏳ Abrindo Chamado...' : '🎫 Abrir Chamado para Criação do Meu Salão & Avisar WhatsApp 📲'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={async () => {
                await sincronizarCatalogoComBackend();
                window.location.reload();
              }}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#e2e8f0',
                borderRadius: '8px',
                padding: '9px 18px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🔄 Já Foi Criado? Atualizar Página
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Se o salão estiver bloqueado por falta de pagamento e o usuário não for Admin, exibe a tela de suspensão
  if (estaBloqueado && !ehAdmin) {
    return (
      <div
        className="salao-container"
        style={{
          minHeight: '85vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
        }}
      >
        <div
          className="dark-neon-card"
          style={{
            maxWidth: '620px',
            width: '100%',
            background: 'linear-gradient(155deg, #180d19 0%, #15102a 100%)',
            border: '2px solid #ef4444',
            borderRadius: '24px',
            padding: '36px 28px',
            textAlign: 'center',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(239, 68, 68, 0.35)',
            animation: 'fadeInUp 0.3s ease-out',
          }}
        >
          <div
            style={{
              width: '76px',
              height: '76px',
              borderRadius: '50%',
              background: 'rgba(239, 68, 68, 0.18)',
              border: '2px solid #ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '36px',
              margin: '0 auto 18px auto',
              boxShadow: '0 0 25px rgba(239, 68, 68, 0.4)',
            }}
          >
            🚫
          </div>

          <span
            style={{
              background: 'rgba(239, 68, 68, 0.25)',
              border: '1px solid #ef4444',
              color: '#fca5a5',
              padding: '3px 12px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
            }}
          >
            Acesso Suspenso Temporariamente
          </span>

          <h2 style={{ margin: '14px 0 6px 0', fontSize: '1.45rem', color: '#ffffff', fontWeight: 900 }}>
            Sistema Bloqueado por Falta de Pagamento
          </h2>

          <p style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#f472b6', fontWeight: 700 }}>
            {salaoAtivo?.nome || 'Estabelecimento de Beleza & Estética'}
          </p>

          <p style={{ margin: '0 0 22px 0', fontSize: '0.85rem', color: '#cbd5e1', lineHeight: '1.5' }}>
            {salaoAtivo?.motivoBloqueio ||
              'A manutenção mensal do sistema SYS_JSA para este salão encontra-se pendente. Efetue a quitação via Pix para liberação imediata do acesso.'}
          </p>

          {/* Box de Chave Pix */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1.5px solid rgba(56, 189, 248, 0.4)',
              borderRadius: '16px',
              padding: '16px 20px',
              marginBottom: '24px',
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 800 }}>
                Chave Pix Oficial para Regularização (CNPJ JSA):
              </span>
              <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 700 }}>
                Banco Inter / Cora
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: '#090d16', padding: '10px 14px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <code style={{ fontSize: '14px', color: '#34d399', fontWeight: 800, letterSpacing: '1px' }}>
                63061124000105
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText('63061124000105');
                  toast.success('Chave Pix copiada com sucesso!');
                }}
                style={{
                  background: 'rgba(56, 189, 248, 0.2)',
                  border: '1px solid #38bdf8',
                  color: '#38bdf8',
                  borderRadius: '6px',
                  padding: '5px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Copiar Chave
              </button>
            </div>

            {faturaPendente && Number(faturaPendente.valor || 0) > 0 && (
              <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#cbd5e1' }}>
                <span>Valor da Mensalidade em Aberto:</span>
                <strong style={{ color: '#34d399', fontSize: '14px' }}>
                  R$ {Number(faturaPendente.valor).toFixed(2).replace('.', ',')}
                </strong>
              </div>
            )}
          </div>

          {/* Ações */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setModalFaturaPixAberto(true)}
              style={{
                width: '100%',
                padding: '13px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                color: '#fff',
                fontWeight: 800,
                fontSize: '0.92rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 18px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>💳</span> Ver Fatura & Anexar Comprovante de Pagamento
            </button>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  const msg = encodeURIComponent(`Olá, sou do salão ${salaoAtivo?.nome || ''} e gostaria de regularizar o pagamento da mensalidade SYS_JSA para liberação do sistema.`);
                  window.open(`https://wa.me/5566997235560?text=${msg}`, '_blank');
                }}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: '10px',
                  background: 'rgba(37, 211, 102, 0.15)',
                  border: '1px solid #25d366',
                  color: '#25d366',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <span>💬</span> WhatsApp Suporte
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#e2e8f0',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <span>🔄</span> Já Paguei (Atualizar)
              </button>
            </div>
          </div>
        </div>

        {/* Modal de Fatura Pix caso o usuário queira abrir para pagar */}
        <ModalFaturaSalaoPix
          isOpen={modalFaturaPixAberto}
          onClose={() => setModalFaturaPixAberto(false)}
          fatura={faturaPendente}
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
          onComprovanteEnviado={() => {
            setFaturaPendente(obterFaturaAtivaSalao(salaoIdAtivo));
            toast.success('Comprovante enviado! Aguarde a liberação do Administrador.');
          }}
        />
      </div>
    );
  }

  return (
    <div className="salao-container">
      {/* Tarja de Alerta para o Administrador caso o salão esteja bloqueado */}
      {estaBloqueado && ehAdmin && (
        <div
          style={{
            margin: '0 0 16px 0',
            padding: '12px 18px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(153, 27, 27, 0.35) 100%)',
            border: '1.5px solid #ef4444',
            color: '#fca5a5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            boxShadow: '0 0 20px rgba(239, 68, 68, 0.35)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>⚠️</span>
            <div>
              <strong style={{ display: 'block', fontSize: '13px', color: '#ffffff' }}>
                MODO ADMINISTRADOR: ESTE SALÃO ENCONTRA-SE BLOQUEADO POR FALTA DE PAGAMENTO
              </strong>
              <span style={{ fontSize: '11.5px', color: '#fecaca' }}>
                Os usuários e colaboradores comuns deste salão estão sem acesso ao sistema até a liberação.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              alternarBloqueioSalao(salaoIdAtivo, false);
              setSalaoAtivo(obterSalaoAtivo());
              toast.success('🔓 Salão desbloqueado com sucesso pelo administrador!');
            }}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: 'none',
              color: '#fff',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              boxShadow: '0 2px 10px rgba(16, 185, 129, 0.4)',
            }}
          >
            🔓 Desbloquear Salão Agora
          </button>
        </div>
      )}
      {/* ========================================================= */}
      {/* HEADER PERSONALIZADO DO SALÃO DO USUÁRIO                 */}
      {/* ========================================================= */}
      <div className="salao-header-card">
        <div className="salao-brand-info">
          {/* Espaço para a Foto do Estabelecimento (Substitui a flor) */}
          <div style={{ position: 'relative' }}>
            <div
              className={`salao-avatar-badge ${configSalao?.fotoEstabelecimento ? 'has-photo' : ''}`}
              onClick={() => inputFotoEstabelecimentoRef.current?.click()}
              title={
                configSalao?.fotoEstabelecimento
                  ? 'Clique para alterar a foto do estabelecimento'
                  : 'Clique para adicionar a foto do estabelecimento'
              }
            >
              {configSalao?.fotoEstabelecimento ? (
                <>
                  <img
                    src={configSalao.fotoEstabelecimento}
                    alt={tituloExibicao}
                    className="salao-avatar-img"
                  />
                  <div className="salao-avatar-badge-overlay">
                    <span style={{ fontSize: '18px' }}>📷</span>
                    <span>Alterar Foto</span>
                  </div>
                </>
              ) : (
                <div className="salao-avatar-placeholder">
                  <span className="salao-avatar-placeholder-icon">📷</span>
                  <span className="salao-avatar-placeholder-text">Adicionar Foto</span>
                </div>
              )}
            </div>

            {configSalao?.fotoEstabelecimento && (
              <button
                type="button"
                onClick={handleRemoverFotoEstabelecimento}
                title="Remover foto do estabelecimento"
                style={{
                  position: 'absolute',
                  top: '-6px',
                  right: '-6px',
                  background: 'rgba(239, 68, 68, 0.95)',
                  border: '1.5px solid #ffffff',
                  color: '#ffffff',
                  borderRadius: '50%',
                  width: '22px',
                  height: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.4)',
                  zIndex: 2,
                }}
              >
                ✕
              </button>
            )}

            <input
              type="file"
              ref={inputFotoEstabelecimentoRef}
              onChange={handleSelecionarFotoEstabelecimento}
              accept="image/*"
              style={{ display: 'none' }}
            />
          </div>

          <div className="salao-title-area">
            <h1>{tituloExibicao}</h1>
            <p>{configSalao.slogan} • {configSalao.cidade}</p>

            {/* Badges dos Ramos Liberados pelo Admin */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
              {RAMOS_SALOES.filter((r) => ramosLiberados.includes(r.id)).map((ramo) => (
                <span
                  key={ramo.id}
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: `${ramo.cor}25`,
                    color: '#ffffff',
                    border: `1px solid ${ramo.cor}66`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  title={ramo.descricao}
                >
                  <span>{ramo.icone}</span>
                  <span>{ramo.curto}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="salao-header-actions">
          {/* Botão Novo Agendamento */}
          <button
            type="button"
            className="btn-salao-primary"
            onClick={() => {
              setAgendamentoParaEditar(null);
              setModalNovoAgdAberto(true);
            }}
          >
            <span>➕</span> Novo Agendamento
          </button>

          {/* Botão Agendamento Online Link na Bio */}
          <button
            type="button"
            className="btn-salao-secondary"
            onClick={() => setModalBioAberto(true)}
            title="Agendamento Online com Sinal Pix contra No-Show (Link da Bio do Instagram)"
            style={{
              border: '1.5px solid rgba(14, 165, 233, 0.45)',
              background: 'rgba(14, 165, 233, 0.12)',
              color: '#38bdf8',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>🔗</span>
            <span>Link na Bio</span>
          </button>

          {/* Botão Salão Ativo & Troca de Salão (PRIVILÉGIO EXCLUSIVO PARA O ADMIN) */}
          {isAdmin(usuarioAtual) && (
            <button
              type="button"
              className="btn-salao-secondary"
              onClick={() => {
                setPermiteFecharModalVinculo(true);
                setModalVinculoAberto(true);
              }}
              title="Painel do Administrador: Alternar de salão ou criar novo espaço independente"
              style={{
                border: '1.5px solid rgba(56, 189, 248, 0.45)',
                background: 'rgba(56, 189, 248, 0.12)',
                color: '#38bdf8',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>🏢</span>
              <span style={{ maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {salaoAtivo?.nome || configSalao?.nomeSalao || 'Meu Salão'}
              </span>
              <span style={{ fontSize: '11px', opacity: 0.8 }}>🔄 Trocar</span>
            </button>
          )}

          {/* Botão Personalizar Salão */}
          <button
            type="button"
            className="btn-salao-secondary"
            onClick={() => setModalConfigAberto(true)}
            title={
              isAdmin(usuarioAtual)
                ? "Painel do Administrador: Personalização Completa do Salão"
                : "Personalizar Salão: Horário de Atendimento e Informações ao Cliente"
            }
            style={{
              border: '1.5px solid rgba(236, 72, 153, 0.45)',
              background: 'rgba(236, 72, 153, 0.12)',
              color: '#f472b6',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>⚙️</span> Personalizar Salão
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* BANNER DE COBRANÇA / FATURA DE MANUTENÇÃO SYS_JSA         */}
      {/* ========================================================= */}
      {faturaPendente && (faturaPendente.status === 'pendente' || faturaPendente.status === 'aguardando_aprovacao') && (
        <div
          className="salao-fatura-cobranca-banner"
          onClick={() => setModalFaturaPixAberto(true)}
          style={{
            margin: '0 0 20px 0',
            padding: '16px 20px',
            borderRadius: '14px',
            background: faturaPendente.status === 'aguardando_aprovacao'
              ? 'linear-gradient(135deg, rgba(234, 179, 8, 0.14) 0%, rgba(56, 189, 248, 0.14) 100%)'
              : 'linear-gradient(135deg, rgba(236, 72, 153, 0.16) 0%, rgba(139, 92, 246, 0.2) 100%)',
            border: faturaPendente.status === 'aguardando_aprovacao'
              ? '1.5px solid rgba(234, 179, 8, 0.5)'
              : '1.5px solid rgba(236, 72, 153, 0.5)',
            boxShadow: faturaPendente.status === 'aguardando_aprovacao'
              ? '0 8px 24px rgba(234, 179, 8, 0.2), 0 0 15px rgba(234, 179, 8, 0.1)'
              : '0 8px 24px rgba(236, 72, 153, 0.2), 0 0 15px rgba(236, 72, 153, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            gap: '16px',
            flexWrap: 'wrap',
            transition: 'all 0.25s ease',
          }}
          title="Clique para visualizar a Fatura SYS_JSA, QR Code PIX e Comprovante"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: faturaPendente.status === 'aguardando_aprovacao'
                  ? 'linear-gradient(135deg, #eab308 0%, #0284c7 100%)'
                  : 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
                flexShrink: 0,
              }}
            >
              {faturaPendente.status === 'aguardando_aprovacao' ? '⏳' : '💳'}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '15.5px', color: '#ffffff', fontWeight: 800 }}>
                  Fatura SYS_JSA • {faturaPendente.mesReferencia || 'Manutenção do Sistema'}
                </h4>
                {faturaPendente.status === 'aguardando_aprovacao' ? (
                  <span
                    style={{
                      background: 'rgba(234, 179, 8, 0.2)',
                      border: '1px solid #eab308',
                      color: '#facc15',
                      padding: '2px 8px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}
                  >
                    ⏳ Comprovante Enviado • Em Análise
                  </span>
                ) : (
                  <span
                    style={{
                      background: 'rgba(239, 68, 68, 0.2)',
                      border: '1px solid #ef4444',
                      color: '#f87171',
                      padding: '2px 8px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}
                  >
                    Pendente de Pagamento
                  </span>
                )}
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: '#cbd5e1' }}>
                {faturaPendente.status === 'aguardando_aprovacao' ? (
                  <span>
                    Comprovante anexado e aguardando validação do administrador. Clique para conferir detalhes.
                  </span>
                ) : (
                  <span>
                    {faturaPendente.descricao || 'Manutenção e Hospedagem do Sistema JSA'} • Vencimento:{' '}
                    <strong style={{ color: '#fbcfe8' }}>
                      {faturaPendente.vencimento ? faturaPendente.vencimento.split('-').reverse().join('/') : 'Em aberto'}
                    </strong>
                    {diaVencimentoAtivo ? (
                      <span style={{ marginLeft: '10px', color: '#38bdf8', fontSize: '12px', fontWeight: 700 }}>
                        (🗓️ Todo dia {diaVencimentoAtivo})
                      </span>
                    ) : (
                      <span style={{ marginLeft: '10px', color: '#fbbf24', fontSize: '12px', fontWeight: 700 }}>
                        (⚠️ Dia mensal a definir)
                      </span>
                    )}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {faturaPendente.status === 'pendente' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setModalDiaPagamentoAberto(true);
                }}
                title="Alterar o dia de pagamento da mensalidade do salão"
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  background: 'rgba(56, 189, 248, 0.15)',
                  color: '#38bdf8',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <span>🗓️</span> {diaVencimentoAtivo ? `Dia ${diaVencimentoAtivo}` : 'Definir Dia'}
              </button>
            )}

            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>
                Valor Total
              </span>
              <strong style={{ fontSize: '19px', color: '#34d399', fontWeight: 900 }}>
                R$ {Number(faturaPendente.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
            </div>

            <button
              type="button"
              style={{
                padding: '10px 18px',
                borderRadius: '10px',
                background: faturaPendente.status === 'aguardando_aprovacao'
                  ? 'rgba(56, 189, 248, 0.2)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: faturaPendente.status === 'aguardando_aprovacao'
                  ? '1px solid rgba(56, 189, 248, 0.5)'
                  : 'none',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: faturaPendente.status === 'aguardando_aprovacao'
                  ? 'none'
                  : '0 4px 15px rgba(16, 185, 129, 0.4)',
              }}
            >
              <span>{faturaPendente.status === 'aguardando_aprovacao' ? '📄' : '📱'}</span>{' '}
              {faturaPendente.status === 'aguardando_aprovacao' ? 'Ver Comprovante / PIX' : 'Pagar com PIX & Anexar Comprovante'}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABAS DE NAVEGAÇÃO                                         */}
      {/* ========================================================= */}
      <div className="salao-tabs-bar">
        <button
          type="button"
          className={`salao-tab-btn ${abaAtiva === 'dashboard' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('dashboard')}
        >
          <span>📊</span> Dashboard Geral
        </button>

        <button
          type="button"
          className={`salao-tab-btn ${abaAtiva === 'agenda' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('agenda')}
        >
          <span>📅</span> Grade de Agendamentos ({agendamentos.length})
        </button>

        {ramosLiberados.includes('cilios') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'lash' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('lash')}
          >
            <span>👁️</span> Lash Design & Prontuário
          </button>
        )}

        {ramosLiberados.includes('botox') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'botox' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('botox')}
          >
            <span>💉</span> Botox & Injetáveis
          </button>
        )}

        {ramosLiberados.includes('barbearia') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'barbearia' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('barbearia')}
          >
            <span>💈</span> Barbearia & Fade Masculino
          </button>
        )}

        {ramosLiberados.includes('esmaltacao') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'esmaltacao' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('esmaltacao')}
          >
            <span>💅</span> Unhas & Nails Designer
          </button>
        )}

        {ramosLiberados.includes('cabelo') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'cabelo' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('cabelo')}
          >
            <span>💇‍♀️</span> Cabelo & Cronograma Capilar
          </button>
        )}

        {ramosLiberados.includes('spa') && (
          <button
            type="button"
            className={`salao-tab-btn ${abaAtiva === 'spa' ? 'active' : ''}`}
            onClick={() => setAbaAtiva('spa')}
          >
            <span>🧖‍♀️</span> Spa & Massoterapia
          </button>
        )}

        <button
          type="button"
          className={`salao-tab-btn ${abaAtiva === 'whatsapp' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('whatsapp')}
        >
          <span>💬</span> WhatsApp & Atendente IA {sessaoWpp.conectado && '🟢'}
        </button>

        <button
          type="button"
          className={`salao-tab-btn ${abaAtiva === 'servicos' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('servicos')}
        >
          <span>💇‍♀️</span> Serviços & Equipe ({servicosDoRamo.length})
        </button>

        <button
          type="button"
          className={`salao-tab-btn ${abaAtiva === 'financeiro' ? 'active' : ''}`}
          onClick={() => setAbaAtiva('financeiro')}
        >
          <span>💰</span> Gestão Financeira
        </button>
      </div>

      {/* ========================================================= */}
      {/* ABA 1: DASHBOARD GERAL & MÉTRICAS                         */}
      {/* ========================================================= */}
      {abaAtiva === 'dashboard' && (
        <div>
          {/* Grade de KPIs */}
          <div className="salao-kpis-grid">
            <div className="salao-kpi-card">
              <div className="salao-kpi-top">
                <span className="salao-kpi-label">Atendimentos Hoje</span>
                <div className="salao-kpi-icon" style={{ background: 'rgba(236, 72, 153, 0.2)', color: '#ec4899' }}>
                  📅
                </div>
              </div>
              <strong className="salao-kpi-value">{metricas.totalAgendamentosHoje}</strong>
              <span className="salao-kpi-sub">{metricas.concluidosHoje} concluídos hoje</span>
            </div>

            <div className="salao-kpi-card">
              <div className="salao-kpi-top">
                <span className="salao-kpi-label">Faturamento Hoje</span>
                <div className="salao-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399' }}>
                  💰
                </div>
              </div>
              <strong className="salao-kpi-value">
                R$ {metricas.faturamentoHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
              <span className="salao-kpi-sub">Total do dia em procedimentos</span>
            </div>

            <div className="salao-kpi-card">
              <div className="salao-kpi-top">
                <span className="salao-kpi-label">Faturamento Mensal</span>
                <div className="salao-kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8' }}>
                  📈
                </div>
              </div>
              <strong className="salao-kpi-value">
                R$ {metricas.faturamentoMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
              <span className="salao-kpi-sub">{metricas.totalMes} agendamentos no mês</span>
            </div>

            <div className="salao-kpi-card">
              <div className="salao-kpi-top">
                <span className="salao-kpi-label">Agendados pela IA (WhatsApp)</span>
                <div className="salao-kpi-icon" style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc' }}>
                  🤖
                </div>
              </div>
              <strong className="salao-kpi-value" style={{ color: '#c084fc' }}>
                {metricas.agendadosPelaIA}
              </strong>
              <span className="salao-kpi-sub">100% autônomos sem intervenção humana</span>
            </div>

            <div className="salao-kpi-card">
              <div className="salao-kpi-top">
                <span className="salao-kpi-label">Ocupação da Grade</span>
                <div className="salao-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24' }}>
                  ⏱️
                </div>
              </div>
              <strong className="salao-kpi-value" style={{ color: '#fbbf24' }}>
                {metricas.taxaOcupacao}%
              </strong>
              <span className="salao-kpi-sub">Capacidade de atendimento</span>
            </div>
          </div>

          {/* PAINEL DESTACADO: SOLICITAÇÕES DO BOT WHATSAPP AGUARDANDO SUA APROVAÇÃO */}
          {solicitacoesBot.length > 0 && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.16) 0%, rgba(236, 72, 153, 0.14) 100%)',
                border: '1.5px solid rgba(168, 85, 247, 0.55)',
                borderRadius: '16px',
                padding: '20px 22px',
                marginBottom: '24px',
                boxShadow: '0 8px 32px rgba(168, 85, 247, 0.22)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginBottom: '16px',
                  borderBottom: '1px solid rgba(168, 85, 247, 0.25)',
                  paddingBottom: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                    }}
                  >
                    🔔
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>
                        Solicitações do Bot WhatsApp Aguardando Sua Aprovação
                      </h3>
                      <span
                        style={{
                          background: '#ec4899',
                          color: '#ffffff',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 800,
                        }}
                      >
                        {solicitacoesBot.length} pendente(s)
                      </span>
                    </div>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#cbd5e1' }}>
                      O robô autônomo colheu o dia e horário com o cliente. Valide aceitando direto ou edite o horário antes de confirmar:
                    </p>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
                  gap: '14px',
                }}
              >
                {solicitacoesBot.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      background: '#0d131f',
                      border: '1.5px solid rgba(168, 85, 247, 0.45)',
                      borderRadius: '12px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      boxShadow: '0 4px 18px rgba(0, 0, 0, 0.5)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <strong style={{ fontSize: '15px', color: '#ffffff', display: 'block' }}>
                          {item.clienteNome}
                        </strong>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          📱 {item.clienteTelefone}
                        </span>
                      </div>
                      <span
                        style={{
                          background: 'rgba(245, 158, 11, 0.2)',
                          color: '#fbbf24',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          textTransform: 'uppercase',
                        }}
                      >
                        Aguardando Validação
                      </span>
                    </div>

                    <div
                      style={{
                        background: '#1e293b',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        fontSize: '12.5px',
                        color: '#cbd5e1',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div>
                        ✂️ <strong>Procedimento:</strong> {item.servicoNome}
                      </div>
                      <div>
                        👩‍🎨 <strong>Profissional:</strong> {item.profissionalNome}
                      </div>
                      <div>
                        📅 <strong>Data / Horário Solicitado:</strong>{' '}
                        <span style={{ color: '#c084fc', fontWeight: 800 }}>
                          {item.data} às {item.horario}
                        </span>
                      </div>
                      <div>
                        💰 <strong>Valor:</strong>{' '}
                        <span style={{ color: '#34d399', fontWeight: 800 }}>
                          R$ {Number(item.valor || 0).toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={() => handleAceitarSolicitacaoDireto(item)}
                        style={{
                          flex: 1,
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '9px 12px',
                          fontSize: '12px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)',
                        }}
                        title="Aceitar o horário solicitado e disparar confirmação no WhatsApp do cliente"
                      >
                        <span>✅</span> Aceitar Horário
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEditarSolicitacao(item)}
                        style={{
                          flex: 1,
                          background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '9px 12px',
                          fontSize: '12px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          boxShadow: '0 2px 8px rgba(245, 158, 11, 0.3)',
                        }}
                        title="Ajustar dia ou horário antes de confirmar com o cliente"
                      >
                        <span>✏️</span> Editar Horário
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRecusarSolicitacao(item)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.15)',
                          color: '#f87171',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          borderRadius: '8px',
                          padding: '9px 12px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Recusar solicitação"
                      >
                        🚫 Recusar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Layout Principal: Próximos Atendimentos e Atalhos */}
          <div className="salao-dash-layout">
            {/* Próximos Atendimentos de Hoje */}
            <div className="salao-panel-card">
              <div className="salao-panel-header">
                <h3>
                  <span>⏱️</span> Atendimentos Agendados para Hoje ({agendamentosHoje.length})
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setModalCalendarioAberto(true)}
                    style={{
                      background: 'rgba(139, 92, 246, 0.15)',
                      color: '#a78bfa',
                      border: '1px solid rgba(139, 92, 246, 0.35)',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                    title="Abrir Calendário da Agenda com Anotações"
                  >
                    <span>📅</span> Calendário
                  </button>
                  <button
                    type="button"
                    className="btn-salao-primary"
                    style={{ padding: '6px 14px', fontSize: '12px' }}
                    onClick={() => {
                      setAgendamentoParaEditar(null);
                      setModalNovoAgdAberto(true);
                    }}
                  >
                    ➕ Agendar
                  </button>
                </div>
              </div>

              {agendamentosHoje.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                  {configSalao?.fotoEstabelecimento ? (
                    <div style={{ marginBottom: '10px', display: 'flex', justifyContent: 'center' }}>
                      <img
                        src={configSalao.fotoEstabelecimento}
                        alt={tituloExibicao}
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '12px',
                          objectFit: 'cover',
                          border: '1.5px solid rgba(56, 189, 248, 0.4)',
                          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
                        }}
                      />
                    </div>
                  ) : (
                    <div style={{ fontSize: '34px', marginBottom: '8px' }}>📅</div>
                  )}
                  <p style={{ margin: 0, fontSize: '14px', color: '#cbd5e1', fontWeight: 600 }}>Nenhum atendimento agendado para hoje ainda.</p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    O Robô de IA está ativo no WhatsApp pronto para receber agendamentos!
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {agendamentosHoje.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        background: '#0f172a',
                        border: '1px solid #1e293b',
                        borderRadius: '12px',
                        padding: '14px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
                      }}
                    >
                      {/* Topo do Card: Horário, Cliente, Serviço, Profissional e Valor */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <div
                            style={{
                              background: 'rgba(236, 72, 153, 0.15)',
                              color: '#f472b6',
                              border: '1px solid rgba(236, 72, 153, 0.3)',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              fontWeight: 800,
                              fontSize: '15px',
                              textAlign: 'center',
                              minWidth: '58px',
                            }}
                          >
                            {item.horario}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '14.5px', color: '#f8fafc' }}>
                                {item.clienteNome}
                              </strong>
                              {item.tipoOferta === 'combo' && (
                                <span style={{ background: '#10b981', color: '#0f172a', fontWeight: 800, fontSize: '9.5px', padding: '1px 6px', borderRadius: '4px' }}>
                                  🎁 COMBO
                                </span>
                              )}
                              {(item.tipoOferta === 'promocao' || item.tipoOferta === 'oferta') && (
                                <span style={{ background: '#ec4899', color: '#ffffff', fontWeight: 800, fontSize: '9.5px', padding: '1px 6px', borderRadius: '4px' }}>
                                  {item.tipoOferta === 'oferta' ? '🔥 OFERTA' : '🎉 PROMO'}
                                </span>
                              )}
                              {item.clienteTelefone && (
                                <span style={{ fontSize: '11.5px', color: '#38bdf8' }}>
                                  • 📱 {item.clienteTelefone}
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '12.5px', color: '#94a3b8' }}>
                              {item.servicoNome} • {item.profissionalNome}
                            </span>
                            <span style={{ display: 'block', fontSize: '11.5px', color: '#34d399', fontWeight: 700, marginTop: '2px' }}>
                              R$ {Number(item.valor || 0).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Parte de Baixo do Card: Botões de Ações e Status (Sempre na parte de baixo padronizado) */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          flexWrap: 'wrap',
                          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                          paddingTop: '10px',
                        }}
                      >
                        <span className={`badge-status-salao badge-status-${item.status}`}>
                          {item.status}
                        </span>

                        {item.origem === 'whatsapp_ia' && (
                          <span className="badge-origem-ia" title="Agendado autonomamente pela IA">
                            🤖 IA
                          </span>
                        )}

                        {/* Botão Cobrança PIX */}
                        <button
                          type="button"
                          onClick={() => handleAbrirPix(item)}
                          style={{
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: '#34d399',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Gerar Cobrança PIX e QR Code para pagamento"
                        >
                          <span>💳</span> PIX
                        </button>

                        {/* Botão Comprovante de Pagamento */}
                        <button
                          type="button"
                          onClick={() => handleAbrirComprovante(item, 'PIX')}
                          style={{
                            background: 'rgba(236, 72, 153, 0.12)',
                            color: '#f472b6',
                            border: '1px solid rgba(236, 72, 153, 0.3)',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Emitir Comprovante / Recibo Oficial"
                        >
                          <span>🧾</span> Recibo
                        </button>

                        {/* Botão Editar / Modificar Horário */}
                        <button
                          type="button"
                          onClick={() => {
                            setAgendamentoParaEditar(item);
                            setModalNovoAgdAberto(true);
                          }}
                          style={{
                            background: '#1e293b',
                            color: '#38bdf8',
                            border: '1px solid #334155',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                          title="Editar agendamento ou alterar horário"
                        >
                          ✏️ Editar
                        </button>

                        {/* Botão Cancelar */}
                        {item.status !== 'cancelado' && (
                          <button
                            type="button"
                            onClick={() => handleCancelarDireto(item)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              padding: '6px 9px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                            title="Cancelar este agendamento"
                          >
                            🚫
                          </button>
                        )}

                        {/* Botão Excluir Agendamento */}
                        <button
                          type="button"
                          onClick={() => handleExcluirAgendamento(item.id, item.clienteNome)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            padding: '6px 9px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Excluir permanentemente este agendamento (sem enviar mensagem ao cliente)"
                        >
                          <span>🗑️</span>
                        </button>

                        {/* Botão WhatsApp */}
                        <button
                          type="button"
                          onClick={() => handleDispararWhatsappCliente(item)}
                          style={{
                            background: '#064e3b',
                            color: '#34d399',
                            border: '1px solid #059669',
                            padding: '6px 9px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                          title="Enviar lembrete ou confirmação no WhatsApp"
                        >
                          📲 Zap
                        </button>

                        {/* Botão Receber / Concluir */}
                        {item.status !== 'concluido' ? (
                          <button
                            type="button"
                            onClick={() => handleConfirmarRecebimento(item, item.formaPagamento || 'PIX')}
                            style={{
                              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                              color: '#ffffff',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)',
                            }}
                            title="Confirmar recebimento do cliente e emitir comprovante oficial"
                          >
                            <span>💰</span> Receber
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAbrirComprovante(item, item.formaPagamento || 'PIX')}
                            style={{
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Visualizar Comprovante Oficial do Atendimento"
                          >
                            <span>🧾</span> Ver Recibo
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Painel Lateral: Resumo de Profissionais e Status WhatsApp */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Card Status do WhatsApp */}
              <div
                style={{
                  background: '#111827',
                  border: `1px solid ${sessaoWpp.conectado ? '#059669' : '#334155'}`,
                  borderRadius: '16px',
                  padding: '20px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <strong style={{ fontSize: '14px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{sessaoWpp.conectado ? '🟢' : '⚪'}</span>
                    WhatsApp do Salão
                  </strong>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: sessaoWpp.conectado ? '#34d399' : '#94a3b8',
                      background: sessaoWpp.conectado ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                      padding: '2px 8px',
                      borderRadius: '999px',
                    }}
                  >
                    {sessaoWpp.conectado ? 'ONLINE / CONECTADO' : 'DESCONECTADO'}
                  </span>
                </div>

                <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: '#94a3b8', lineHeight: 1.4 }}>
                  {sessaoWpp.conectado
                    ? `Disparos e IA autônoma rodando via ${sessaoWpp.numero || configSalao.telefone}. O robô atende e agenda 24 horas por dia.`
                    : 'Conecte o WhatsApp lendo o QR Code para ativar o robô autônomo e disparos automáticos de lembretes.'}
                </p>

                <button
                  type="button"
                  className={sessaoWpp.conectado ? 'btn-salao-secondary' : 'btn-salao-wpp'}
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => setAbaAtiva('whatsapp')}
                >
                  {sessaoWpp.conectado ? '💬 Acessar Robô & Simulador' : '📲 Ler QR Code para Conectar'}
                </button>
              </div>

              {/* Equipe / Profissionais */}
              <div className="salao-panel-card">
                <div className="salao-panel-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <h3 style={{ margin: 0 }}>
                    <span>👩‍🎨</span> Equipe de Profissionais
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={handleNovoProfissional}
                      style={{
                        background: 'rgba(236, 72, 153, 0.15)',
                        border: '1px solid rgba(236, 72, 153, 0.4)',
                        color: '#f472b6',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        padding: '4px 8px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Cadastrar novo atendente / colaborador"
                    >
                      <span>➕</span> Cadastrar
                    </button>
                    <button
                      type="button"
                      onClick={() => setAbaAtiva('servicos')}
                      style={{ background: 'transparent', border: 'none', color: '#ec4899', fontSize: '12px', cursor: 'pointer', fontWeight: 700 }}
                    >
                      Ver Todos →
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {profissionais.map((pro) => (
                    <div
                      key={pro.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        background: '#0f172a',
                        borderRadius: '10px',
                        border: '1px solid #1e293b',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '20px' }}>{pro.avatar}</span>
                        <div>
                          <strong style={{ fontSize: '13px', color: '#f8fafc', display: 'block' }}>{pro.nome}</strong>
                          <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>{pro.especialidade}</span>
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', color: '#34d399', fontWeight: 700 }}>Disponível</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 2: GRADE & LISTA COMPLETA DE AGENDAMENTOS             */}
      {/* ========================================================= */}
      {abaAtiva === 'agenda' && (
        <div className="salao-panel-card">
          <div className="salao-panel-header">
            <h3>
              <span>📅</span> Grade de Agendamentos do Salão
            </h3>
            <button
              type="button"
              className="btn-salao-primary"
              onClick={() => {
                setAgendamentoParaEditar(null);
                setModalNovoAgdAberto(true);
              }}
            >
              <span>➕</span> Novo Agendamento
            </button>
          </div>

          {/* Filtros da Grade */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              alignItems: 'center',
              marginBottom: '18px',
              background: '#0f172a',
              padding: '14px',
              borderRadius: '12px',
              border: '1px solid #1e293b',
            }}
          >
            <input
              type="text"
              placeholder="🔍 Buscar por cliente, serviço ou telefone..."
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              style={{
                flex: 1,
                minWidth: '220px',
                padding: '9px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
              }}
            />

            <select
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              style={{
                padding: '9px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
              }}
            >
              <option value="todos">Todos os Períodos</option>
              <option value="hoje">Hoje ({hoje})</option>
              <option value="amanha">Amanhã ({amanha})</option>
            </select>

            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              style={{
                padding: '9px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
              }}
            >
              <option value="todos">Todos os Status</option>
              <option value="aguardando_aprovacao">🔔 Aguardando Aprovação (Bot)</option>
              <option value="confirmado">Confirmados</option>
              <option value="pendente">Pendentes</option>
              <option value="concluido">Concluídos</option>
              <option value="cancelado">Cancelados</option>
            </select>

            <select
              value={filtroProfissional}
              onChange={(e) => setFiltroProfissional(e.target.value)}
              style={{
                padding: '9px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px',
              }}
            >
              <option value="todos">Todos os Profissionais</option>
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>

          {/* Tabela de Agendamentos */}
          <div className="salao-table-wrapper">
            <table className="salao-table">
              <thead>
                <tr>
                  <th>Data & Hora</th>
                  <th>Cliente</th>
                  <th>WhatsApp</th>
                  <th>Procedimento / Serviço</th>
                  <th>Profissional</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Origem</th>
                  <th style={{ textAlign: 'center' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {agendamentosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                      Nenhum agendamento encontrado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  agendamentosFiltrados.map((item) => {
                    const [ano, mes, dia] = (item.data || '').split('-');
                    const dataFormatada = dia && mes ? `${dia}/${mes}/${ano}` : item.data;

                    return (
                      <tr key={item.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <strong style={{ color: '#ec4899' }}>{item.horario}</strong>
                          <span style={{ display: 'block', fontSize: '11px', color: '#64748b' }}>
                            {dataFormatada}
                          </span>
                        </td>
                        <td>
                          <strong style={{ color: '#f8fafc' }}>{item.clienteNome}</strong>
                          {item.observacoes && (
                            <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }} title={item.observacoes}>
                              {item.observacoes.slice(0, 30)}...
                            </span>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', color: '#38bdf8' }}>{item.clienteTelefone}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ color: '#f8fafc', fontWeight: 600 }}>{item.servicoNome}</span>
                            {item.tipoOferta === 'combo' && (
                              <span style={{ background: '#10b981', color: '#0f172a', fontWeight: 800, fontSize: '9px', padding: '1px 5px', borderRadius: '4px' }}>
                                🎁 COMBO
                              </span>
                            )}
                            {(item.tipoOferta === 'promocao' || item.tipoOferta === 'oferta') && (
                              <span style={{ background: '#ec4899', color: '#ffffff', fontWeight: 800, fontSize: '9px', padding: '1px 5px', borderRadius: '4px' }}>
                                {item.tipoOferta === 'oferta' ? '🔥 OFERTA' : '🎉 PROMO'}
                              </span>
                            )}
                          </div>
                          {item.descricaoOferta && (
                            <span style={{ display: 'block', fontSize: '10.5px', color: '#6ee7b7' }}>
                              ↳ {item.descricaoOferta}
                            </span>
                          )}
                        </td>
                        <td>{item.profissionalNome}</td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#34d399' }}>
                          R$ {Number(item.valor || 0).toFixed(2).replace('.', ',')}
                        </td>
                        <td>
                          <span className={`badge-status-salao badge-status-${item.status}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>
                          {item.origem === 'whatsapp_ia' ? (
                            <span className="badge-origem-ia" title="Agendado autonomamente por IA via WhatsApp">
                              🤖 Robô IA
                            </span>
                          ) : (
                            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Manual</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', gap: '5px', justifyContent: 'center', alignItems: 'center' }}>
                            {/* Ações Especiais para Solicitações do Bot */}
                            {item.status === 'aguardando_aprovacao' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleAceitarSolicitacaoDireto(item)}
                                  style={{
                                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                  title="Aceitar Horário e Confirmar no WhatsApp"
                                >
                                  ✅ Aceitar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditarSolicitacao(item)}
                                  style={{
                                    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                  title="Ajustar dia ou horário antes de confirmar"
                                >
                                  ✏️ Validar
                                </button>
                              </>
                            )}

                            {/* Cobrar Pix */}
                            <button
                              type="button"
                              onClick={() => handleAbrirPix(item)}
                              style={{
                                background: 'rgba(16, 185, 129, 0.15)',
                                color: '#34d399',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                padding: '4px 7px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                              title="Gerar Cobrança PIX e QR Code"
                            >
                              💳 Pix
                            </button>

                            {/* Confirmar Recebimento */}
                            {item.status !== 'concluido' && (
                              <button
                                type="button"
                                onClick={() => handleConfirmarRecebimento(item, item.formaPagamento || 'PIX')}
                                style={{
                                  background: 'rgba(16, 185, 129, 0.2)',
                                  color: '#34d399',
                                  border: '1px solid rgba(16, 185, 129, 0.45)',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                                title="Confirmar recebimento e emitir comprovante oficial"
                              >
                                💰 Receber
                              </button>
                            )}

                            {/* Comprovante / Recibo */}
                            <button
                              type="button"
                              onClick={() => handleAbrirComprovante(item, 'PIX')}
                              style={{
                                background: 'rgba(236, 72, 153, 0.12)',
                                color: '#f472b6',
                                border: '1px solid rgba(236, 72, 153, 0.3)',
                                padding: '4px 7px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                              title="Emitir Comprovante de Pagamento"
                            >
                              🧾 Recibo
                            </button>

                            {/* Editar / Horário */}
                            <button
                              type="button"
                              onClick={() => {
                                setAgendamentoParaEditar(item);
                                setModalNovoAgdAberto(true);
                              }}
                              style={{
                                background: '#1e293b',
                                color: '#38bdf8',
                                border: '1px solid #334155',
                                padding: '4px 7px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                              title="Editar agendamento ou alterar horário"
                            >
                              ✏️
                            </button>

                            {/* Cancelar */}
                            {item.status !== 'cancelado' && (
                              <button
                                type="button"
                                onClick={() => handleCancelarDireto(item)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.12)',
                                  color: '#f87171',
                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                  padding: '4px 7px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                                title="Cancelar agendamento"
                              >
                                🚫
                              </button>
                            )}

                            {/* WhatsApp */}
                            <button
                              type="button"
                              onClick={() => handleDispararWhatsappCliente(item)}
                              style={{
                                background: '#064e3b',
                                color: '#34d399',
                                border: '1px solid #059669',
                                padding: '4px 7px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                              title="Enviar confirmação no WhatsApp"
                            >
                              📲
                            </button>

                            {/* Excluir Agendamento */}
                            <button
                              type="button"
                              onClick={() => handleExcluirAgendamento(item.id, item.clienteNome)}
                              style={{
                                background: 'rgba(239, 68, 68, 0.15)',
                                color: '#f87171',
                                border: '1px solid rgba(239, 68, 68, 0.35)',
                                padding: '4px 7px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                              title="Excluir agendamento (sem notificar cliente)"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 3: WHATSAPP & ATENDENTE AUTÔNOMO DE IA                */}
      {/* ========================================================= */}
      {abaAtiva === 'whatsapp' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', alignItems: 'start' }}>
          {/* Coluna 1: Simulador / Chat Interativo da IA Autônoma */}
          <div className="salao-panel-card">
            <div className="salao-panel-header">
              <h3>
                <span>🤖</span> Simulador de Conversa do WhatsApp (IA Autônoma)
              </h3>
              <span style={{ fontSize: '12px', color: '#34d399', fontWeight: 700 }}>
                ● IA Ativa & Respondendo
              </span>
            </div>

            <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: '#94a3b8' }}>
              Teste como seus clientes conversam com o robô de IA do salão. A IA compreende a linguagem natural,
              verifica a disponibilidade de horários na grade real e fecha agendamentos de forma 100% autônoma!
            </p>

            <div className="salao-chat-box">
              <div className="salao-chat-header">
                <div className="salao-chat-user-info">
                  <div className="salao-chat-avatar" style={{ overflow: 'hidden' }}>
                    {configSalao?.fotoEstabelecimento ? (
                      <img
                        src={configSalao.fotoEstabelecimento}
                        alt={configSalao.nomeSalao}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                      />
                    ) : (
                      <span>{(configSalao.nomeSalao || 'S').charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <h4>{configSalao.nomeSalao} • Robô IA</h4>
                    <span>{sessaoWpp.conectado ? 'Online no WhatsApp' : 'Modo Simulação & Treinamento'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChatConversas(listarConversasIASalao());
                    toast.info('Chat reiniciado com conversa de teste.');
                  }}
                  style={{
                    background: '#334155',
                    color: '#cbd5e1',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  Reiniciar Chat
                </button>
              </div>

              <div className="salao-chat-messages" ref={chatScrollRef}>
                {(chatConversas[conversaAtivaIdx]?.mensagens || []).map((msg, idx) => (
                  <div key={idx} className={`salao-chat-msg ${msg.autor}`}>
                    <div>{msg.texto}</div>
                    <span className="salao-chat-time">{msg.hora}</span>
                  </div>
                ))}

                {iaDigitando && (
                  <div className="salao-chat-msg ia" style={{ fontStyle: 'italic', color: '#6ee7b7' }}>
                    Digitando e consultando a grade de horários... ⏳
                  </div>
                )}
              </div>

              <form onSubmit={handleEnviarMensagemSimulador} className="salao-chat-input-area">
                <input
                  type="text"
                  className="salao-chat-input"
                  placeholder="Ex: Gostaria de agendar corte amanhã às 15:00..."
                  value={inputMensagemChat}
                  onChange={(e) => setInputMensagemChat(e.target.value)}
                />
                <button type="submit" className="salao-chat-send-btn">
                  <span>Enviar</span> ✈️
                </button>
              </form>
            </div>

            {/* Sugestões de teste rápido */}
            <div style={{ marginTop: '14px' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                💡 Testes rápidos para clicar e enviar:
              </span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  'Quero fazer as unhas amanhã à tarde',
                  'Quanto custa corte feminino e mechas?',
                  'Pode agendar para hoje às 14:00 por favor?',
                  'Vocês têm horário pra sábado de manhã?',
                ].map((sugestao, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setInputMensagemChat(sugestao)}
                    style={{
                      background: '#1e293b',
                      color: '#cbd5e1',
                      border: '1px solid #334155',
                      padding: '5px 10px',
                      borderRadius: '6px',
                      fontSize: '11.5px',
                      cursor: 'pointer',
                    }}
                  >
                    "{sugestao}"
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Coluna 2: Pareamento WhatsApp com Leitor de QR Code */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="salao-panel-card">
              <div className="salao-panel-header">
                <h3>
                  <span>📲</span> Conexão WhatsApp via QR Code
                </h3>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: sessaoWpp.conectado ? '#34d399' : '#f87171',
                  }}
                >
                  {sessaoWpp.conectado ? '● Conectado' : '○ Desconectado'}
                </span>
              </div>

              {sessaoWpp.conectado ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
                  {/* Status da Conexão */}
                  <div
                    style={{
                      background: 'rgba(16, 185, 129, 0.08)',
                      border: '1.5px solid rgba(16, 185, 129, 0.35)',
                      borderRadius: '12px',
                      padding: '16px',
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '50%',
                        background: 'rgba(16, 185, 129, 0.2)',
                        color: '#34d399',
                        fontSize: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 12px auto',
                        border: '2px solid #059669',
                      }}
                    >
                      ✓
                    </div>
                    <h4 style={{ margin: '0 0 6px 0', fontSize: '1.1rem', color: '#ffffff' }}>
                      WhatsApp Web Conectado com Sucesso!
                    </h4>
                    <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#cbd5e1' }}>
                      Número conectado: <strong style={{ color: '#38bdf8' }}>{sessaoWpp.numero || configSalao.telefone}</strong>
                    </p>
                    <p style={{ margin: '0 0 14px 0', fontSize: '12px', color: '#94a3b8' }}>
                      Dispositivo: {sessaoWpp.nomeDispositivo || 'WhatsApp Web Multi-Device'} • Bateria: {sessaoWpp.bateria || 95}%
                    </p>
                    <button
                      type="button"
                      onClick={handleDesconectarWhatsapp}
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        padding: '7px 16px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Desconectar Sessão
                    </button>
                  </div>

                  {/* Informação do Bot de Saudação e Procedimentos */}
                  <div
                    style={{
                      background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)',
                      border: '1px solid rgba(236, 72, 153, 0.35)',
                      borderRadius: '12px',
                      padding: '14px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '18px' }}>🤖</span>
                      <strong style={{ fontSize: '13px', color: '#f472b6' }}>
                        Bot de Saudação & Procedimentos Ativo
                      </strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                      Quando um cliente manda mensagem no WhatsApp, o Bot responde com a <strong>saudação personalizada</strong>, apresenta os <strong>procedimentos e valores</strong> (Cílios, Cabelos, Barbearia, Unhas, Estética, Makers e Combos) e colhe a data/horário para sua confirmação.
                    </p>
                  </div>

                  {/* Lista de Contatos Sincronizados do WhatsApp */}
                  <div
                    style={{
                      background: '#0d131f',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '16px' }}>👥</span>
                        <strong style={{ fontSize: '13px', color: '#f8fafc' }}>
                          Contatos Sincronizados ({contatosWpp.length})
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={carregarContatosWpp}
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.3)',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {carregandoContatos ? 'Atualizando...' : '🔄 Atualizar'}
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder="Buscar contato por nome ou número..."
                      value={buscaContatoWpp}
                      onChange={(e) => setBuscaContatoWpp(e.target.value)}
                      style={{
                        padding: '7px 10px',
                        background: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />

                    <div
                      style={{
                        maxHeight: '260px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      {contatosWpp
                        .filter((c) => {
                          if (!buscaContatoWpp) return true;
                          const t = buscaContatoWpp.toLowerCase();
                          return (
                            (c.nome && c.nome.toLowerCase().includes(t)) ||
                            (c.numero && c.numero.includes(t)) ||
                            (c.pushName && c.pushName.toLowerCase().includes(t))
                          );
                        })
                        .slice(0, 30)
                        .map((c) => (
                          <div
                            key={c.id || c.numero}
                            style={{
                              background: '#1e293b',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '50%',
                                  background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                                  color: '#ffffff',
                                  fontWeight: 800,
                                  fontSize: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {(c.nome || c.pushName || 'C')[0].toUpperCase()}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {c.nome || c.pushName || 'Contato WhatsApp'}
                                </div>
                                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                                  📱 {c.numero}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setAgendamentoParaEditar({
                                  clienteNome: c.nome || c.pushName || 'Cliente WhatsApp',
                                  clienteTelefone: c.numero,
                                });
                                setModalNovoAgdAberto(true);
                              }}
                              style={{
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '5px 10px',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                              title="Agendar procedimento para este contato"
                            >
                              📅 Agendar
                            </button>
                          </div>
                        ))}

                      {contatosWpp.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '16px', color: '#64748b', fontSize: '12px' }}>
                          Nenhum contato sincronizado ainda. Ao receber mensagens ou atualizar a conexão, seus contatos aparecem aqui automaticamente.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="salao-qr-container">
                  <p style={{ fontSize: '12.5px', color: '#cbd5e1', margin: '0 0 14px 0', textAlign: 'center' }}>
                    Abra o <strong>WhatsApp</strong> no celular, vá em <strong>Aparelhos Conectados</strong> e aponte para o QR Code oficial:
                  </p>

                  <div className="salao-qr-frame">
                    {loadingQR ? (
                      <div style={{ width: '220px', height: '220px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#38bdf8', gap: '8px', textAlign: 'center', padding: '10px' }}>
                        <span style={{ fontSize: '28px' }}>⏳</span>
                        <span style={{ fontSize: '12px', fontWeight: 600 }}>Gerando QR Code oficial WhatsApp...</span>
                      </div>
                    ) : qrCodeDataUrl ? (
                      <img src={qrCodeDataUrl} alt="QR Code WhatsApp Oficial" style={{ width: '220px', height: '220px', display: 'block' }} />
                    ) : (
                      <div style={{ width: '220px', height: '220px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', gap: '8px', textAlign: 'center', padding: '10px' }}>
                        <span style={{ fontSize: '26px' }}>📱</span>
                        <span style={{ fontSize: '12px' }}>Iniciando conexão segura...</span>
                        <button
                          type="button"
                          onClick={carregarQRCode}
                          style={{
                            background: '#1e293b',
                            color: '#38bdf8',
                            border: '1px solid #38bdf8',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontSize: '11px',
                            cursor: 'pointer',
                            marginTop: '4px',
                          }}
                        >
                          🔄 Gerar QR Code
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', margin: '10px 0 14px 0' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      Atualizando em <strong style={{ color: '#ec4899' }}>{qrCountdown}s</strong>
                    </span>
                    <button
                      type="button"
                      onClick={carregarQRCode}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#38bdf8',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Atualizar Agora
                    </button>
                  </div>

                  {/* Opção de Pareamento por Código / Número de Telefone */}
                  <div style={{ width: '100%', borderTop: '1px solid #1e293b', paddingTop: '16px' }}>
                    <label style={{ display: 'block', fontSize: '11.5px', color: '#94a3b8', marginBottom: '6px' }}>
                      Ou conecte informando o número do WhatsApp do seu estabelecimento:
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={numeroSimulado}
                        onChange={(e) => setNumeroSimulado(e.target.value)}
                        placeholder="(65) 98402-7342"
                        style={{
                          flex: 1,
                          minWidth: '150px',
                          padding: '8px 12px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          color: '#f8fafc',
                          fontSize: '12.5px',
                        }}
                      />
                      <button
                        type="button"
                        className="btn-salao-wpp"
                        style={{ padding: '8px 14px', fontSize: '12px' }}
                        onClick={handleSolicitarCodigoPareamento}
                        disabled={solicitandoPareamento}
                        title="Gera o código oficial de 8 dígitos para digitar no WhatsApp do celular"
                      >
                        {solicitandoPareamento ? 'Gerando Código...' : 'Conectar via Código'}
                      </button>
                      <button
                        type="button"
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        onClick={handleConectarWhatsapp}
                        title="Ativar conexão no sistema"
                      >
                        Conectar Agora
                      </button>
                    </div>

                    {codigoPareamento && (
                      <div
                        style={{
                          marginTop: '14px',
                          background: 'rgba(16, 185, 129, 0.1)',
                          border: '1.5px dashed #10b981',
                          borderRadius: '10px',
                          padding: '12px',
                          textAlign: 'center',
                        }}
                      >
                        <span style={{ fontSize: '11px', color: '#a7f3d0', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                          🔑 Código de Pareamento Oficial do WhatsApp:
                        </span>
                        <div
                          style={{
                            fontSize: '24px',
                            fontWeight: 900,
                            letterSpacing: '4px',
                            color: '#34d399',
                            margin: '6px 0',
                            fontFamily: 'monospace',
                          }}
                        >
                          {codigoPareamento}
                        </div>
                        <p style={{ margin: 0, fontSize: '11.5px', color: '#cbd5e1' }}>
                          No seu celular: abra o <strong>WhatsApp</strong> &gt; <strong>Aparelhos Conectados</strong> &gt; <strong>Conectar com número de telefone</strong> e digite o código acima.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 4: SERVIÇOS, COMBOS & EQUIPE DO SALÃO                 */}
      {/* ========================================================= */}
      {abaAtiva === 'servicos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Barra Superior da Aba de Serviços */}
          <div
            style={{
              background: '#0d131f',
              border: '1.5px solid #1e293b',
              borderRadius: '16px',
              padding: '18px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#ffffff', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span>✂️</span> Catálogo de Procedimentos, Promoções & Combos
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Adaptado para Salão de Beleza, Barbearia, Nail Designer, Spa, Estética e Makers (Masculino & Feminino)
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleRestaurarPadraoServicos}
                style={{
                  background: '#1e293b',
                  color: '#cbd5e1',
                  border: '1px solid #334155',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                title="Restaura a lista completa de procedimentos e combos padrão"
              >
                <span>🔄</span> Restaurar Padrão
              </button>

              <button
                type="button"
                className="btn-salao-primary"
                onClick={handleNovoServico}
                style={{
                  padding: '10px 18px',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>➕</span> Novo Procedimento / Combo
              </button>
            </div>
          </div>

          {/* Barra de Filtros: Categorias, Públicos e Busca */}
          <div
            style={{
              background: '#090d16',
              border: '1px solid #1e293b',
              borderRadius: '12px',
              padding: '14px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Linha 1: Filtro por Público e Busca */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#94a3b8' }}>Público:</span>
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'Feminino', label: '👩 Feminino' },
                  { id: 'Masculino', label: '👨 Masculino' },
                  { id: 'Unissex', label: '✨ Unissex' },
                ].map((pub) => (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => setFiltroPublicoServico(pub.id)}
                    style={{
                      background: filtroPublicoServico === pub.id ? '#ec4899' : '#1e293b',
                      color: filtroPublicoServico === pub.id ? '#ffffff' : '#cbd5e1',
                      border: `1px solid ${filtroPublicoServico === pub.id ? '#f472b6' : '#334155'}`,
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {pub.label}
                  </button>
                ))}
              </div>

              {/* Campo de Busca */}
              <div style={{ minWidth: '260px', flex: 1, maxWidth: '400px' }}>
                <input
                  type="text"
                  placeholder="🔍 Buscar por nome, combo, procedimento..."
                  value={buscaServico}
                  onChange={(e) => setBuscaServico(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Linha 2: Filtro por Categorias / Especialidades */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#94a3b8', marginRight: '4px' }}>Especialidade:</span>
              <button
                type="button"
                onClick={() => setFiltroCategoriaServico('todas')}
                style={{
                  background: filtroCategoriaServico === 'todas' ? '#38bdf8' : '#1e293b',
                  color: filtroCategoriaServico === 'todas' ? '#0f172a' : '#cbd5e1',
                  border: `1px solid ${filtroCategoriaServico === 'todas' ? '#38bdf8' : '#334155'}`,
                  borderRadius: '6px',
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Todas ({servicosDoRamo.length})
              </button>

              {categoriasDisponiveis.map((cat) => {
                const ativo = filtroCategoriaServico === cat;
                const isCombo = cat === 'Combos & Pacotes';
                const count = servicosDoRamo.filter((s) => s.categoria === cat || (isCombo && s.tipoOferta === 'combo')).length;

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFiltroCategoriaServico(cat)}
                    style={{
                      background: ativo ? (isCombo ? '#10b981' : '#a855f7') : '#1e293b',
                      color: ativo ? (isCombo ? '#0f172a' : '#ffffff') : '#cbd5e1',
                      border: `1px solid ${ativo ? (isCombo ? '#34d399' : '#c084fc') : '#334155'}`,
                      borderRadius: '6px',
                      padding: '4px 9px',
                      fontSize: '11px',
                      fontWeight: ativo ? 800 : 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <span>{isCombo ? '🎁' : '•'}</span>
                    <span>{cat}</span>
                    <small style={{ opacity: 0.8 }}>({count})</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid Principal: Lista de Procedimentos e Sidebar da Equipe */}
          <div className="salao-servicos-grid">
            {/* Tabela de Procedimentos e Combos */}
            <div className="salao-panel-card" style={{ minWidth: 0, boxSizing: 'border-box' }}>
              <div className="salao-panel-header">
                <h3>
                  <span>📋</span> Procedimentos Cadastrados ({servicosFiltrados.length})
                </h3>
                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  Clique em <strong>✏️ Editar</strong> para alterar valor ou promoção
                </span>
              </div>

              {servicosFiltrados.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>🔍</div>
                  <p style={{ margin: 0, fontSize: '13.5px' }}>Nenhum procedimento encontrado para os filtros selecionados.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setFiltroCategoriaServico('todas');
                      setFiltroPublicoServico('todos');
                      setBuscaServico('');
                    }}
                    style={{
                      background: '#1e293b',
                      color: '#38bdf8',
                      border: '1px solid #334155',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '11.5px',
                      marginTop: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    Limpar Filtros
                  </button>
                </div>
              ) : (
                <div className="salao-table-wrapper-procedimentos">
                  <table className="salao-table-procedimentos">
                    <thead>
                      <tr>
                        <th style={{ width: '38%', minWidth: '130px' }}>Procedimento / Condição</th>
                        <th style={{ width: '18%', minWidth: '85px' }}>Especialidade</th>
                        <th style={{ width: '11%', minWidth: '55px', textAlign: 'center' }}>Duração</th>
                        <th style={{ width: '16%', minWidth: '85px' }}>Valor & Oferta</th>
                        <th style={{ width: '17%', minWidth: '145px', textAlign: 'right', paddingRight: '8px' }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {servicosFiltrados.map((s) => {
                        const temPromo = s.tipoOferta !== 'normal' && s.valorPromocional && Number(s.valorPromocional) > 0;
                        const valorNormalNum = Number(s.valor || 0);
                        const valorPromoNum = temPromo ? Number(s.valorPromocional) : valorNormalNum;
                        const economia = temPromo ? valorNormalNum - valorPromoNum : 0;
                        const pctOff = temPromo && valorNormalNum > 0 ? Math.round((economia / valorNormalNum) * 100) : 0;

                        return (
                          <tr key={s.id} style={{ borderBottom: '1px solid #1e293b' }}>
                            <td style={{ verticalAlign: 'top', padding: '9px 8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <strong style={{ color: '#f8fafc', fontSize: '13px', lineHeight: 1.3 }}>{s.nome}</strong>

                                {/* Badge do Tipo de Oferta */}
                                {s.tipoOferta === 'combo' && (
                                  <span style={{ background: '#10b981', color: '#0f172a', fontWeight: 800, fontSize: '9.5px', padding: '2px 6px', borderRadius: '4px' }}>
                                    🎁 COMBO
                                  </span>
                                )}
                                {s.tipoOferta === 'promocao' && (
                                  <span style={{ background: '#ec4899', color: '#ffffff', fontWeight: 800, fontSize: '9.5px', padding: '2px 6px', borderRadius: '4px' }}>
                                    🎉 PROMOÇÃO
                                  </span>
                                )}
                                {s.tipoOferta === 'oferta' && (
                                  <span style={{ background: '#f59e0b', color: '#0f172a', fontWeight: 800, fontSize: '9.5px', padding: '2px 6px', borderRadius: '4px' }}>
                                    🔥 OFERTA
                                  </span>
                                )}
                              </div>

                              {/* Descrição da Oferta ou Itens Inclusos */}
                              {s.descricaoOferta && (
                                <span style={{ display: 'block', fontSize: '10.5px', color: '#6ee7b7', marginTop: '2px', lineHeight: 1.3 }}>
                                  ↳ 📢 {s.descricaoOferta}
                                </span>
                              )}
                              {s.itensInclusos && (
                                <span style={{ display: 'block', fontSize: '10.5px', color: '#38bdf8', marginTop: '2px', lineHeight: 1.3 }}>
                                  ↳ 📦 Inclusos: {s.itensInclusos}
                                </span>
                              )}
                              {s.descricao && (
                                <span style={{ display: 'block', fontSize: '10.5px', color: '#94a3b8', marginTop: '2px', lineHeight: 1.3 }}>
                                  {s.descricao}
                                </span>
                              )}
                            </td>

                            <td style={{ verticalAlign: 'top', padding: '9px 8px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <span style={{ background: '#1e293b', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', color: '#cbd5e1', width: 'fit-content', whiteSpace: 'nowrap' }}>
                                  {s.categoria}
                                </span>
                                <small style={{ fontSize: '9.5px', color: '#64748b' }}>
                                  {s.publico === 'Feminino' ? '👩 Fem' : s.publico === 'Masculino' ? '👨 Masc' : '✨ Unissex'}
                                </small>
                              </div>
                            </td>

                            <td style={{ verticalAlign: 'top', textAlign: 'center', padding: '9px 8px', color: '#38bdf8', fontSize: '11.5px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                              {s.duracaoMinutos} min
                            </td>

                            <td style={{ verticalAlign: 'top', padding: '9px 8px', whiteSpace: 'nowrap' }}>
                              {temPromo ? (
                                <div>
                                  <span style={{ textDecoration: 'line-through', color: '#64748b', fontSize: '10.5px', display: 'block' }}>
                                    R$ {valorNormalNum.toFixed(2).replace('.', ',')}
                                  </span>
                                  <strong style={{ color: '#34d399', fontSize: '13.5px', fontWeight: 800, display: 'block' }}>
                                    R$ {valorPromoNum.toFixed(2).replace('.', ',')}
                                  </strong>
                                  <span style={{ fontSize: '9.5px', color: '#10b981', fontWeight: 700 }}>
                                    {pctOff}% OFF (-R$ {economia.toFixed(2).replace('.', ',')})
                                  </span>
                                </div>
                              ) : (
                                <strong style={{ color: '#34d399', fontSize: '13.5px', fontWeight: 800 }}>
                                  R$ {valorNormalNum.toFixed(2).replace('.', ',')}
                                </strong>
                              )}
                            </td>

                            <td style={{ verticalAlign: 'top', textAlign: 'right', padding: '9px 8px 9px 4px' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', flexWrap: 'nowrap' }}>
                                <button
                                  type="button"
                                  onClick={() => handleAgendarServicoDireto(s)}
                                  style={{
                                    background: 'rgba(236, 72, 153, 0.15)',
                                    color: '#f472b6',
                                    border: '1px solid rgba(236, 72, 153, 0.3)',
                                    padding: '4px 7px',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                  title="Criar novo agendamento com este procedimento"
                                >
                                  <span>📅</span> Agendar
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleEditarServico(s)}
                                  style={{
                                    background: '#1e293b',
                                    color: '#38bdf8',
                                    border: '1px solid #334155',
                                    padding: '4px 7px',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                  title="Editar valores, promoção ou detalhes"
                                >
                                  <span>✏️</span> Editar
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleExcluirServico(s)}
                                  style={{
                                    background: 'rgba(239, 68, 68, 0.12)',
                                    color: '#f87171',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    padding: '4px 6px',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                  title="Excluir procedimento"
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Coluna da Direita: Equipe e Especialidades de Beleza */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0, boxSizing: 'border-box' }}>
              {/* Card de Profissionais */}
              <div className="salao-panel-card">
                <div
                  className="salao-panel-header"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <h3 style={{ margin: 0 }}>
                      <span>👩‍🎨</span> Profissionais & Equipe
                    </h3>
                    <span style={{ fontSize: '11px', color: '#34d399', fontWeight: 700 }}>
                      {profissionais.length} Ativos
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-salao-primary"
                    style={{
                      padding: '6px 14px',
                      fontSize: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    onClick={handleNovoProfissional}
                    title="Cadastrar novo atendente / profissional na equipe"
                  >
                    <span>➕</span> Cadastrar Atendente
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {profissionais.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 10px', color: '#64748b' }}>
                      <p style={{ margin: 0, fontSize: '13px' }}>Nenhum atendente cadastrado na equipe.</p>
                      <button
                        type="button"
                        onClick={handleNovoProfissional}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ec4899',
                          fontWeight: 700,
                          cursor: 'pointer',
                          marginTop: '6px',
                          fontSize: '12px',
                        }}
                      >
                        ➕ Cadastrar Primeiro Atendente
                      </button>
                    </div>
                  ) : (
                    profissionais.map((pro) => (
                      <div
                        key={pro.id}
                        style={{
                          background: '#0f172a',
                          border: '1px solid #1e293b',
                          borderRadius: '10px',
                          padding: '12px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              width: '42px',
                              height: '42px',
                              borderRadius: '10px',
                              background: pro.cor || '#ec4899',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '22px',
                              flexShrink: 0,
                              boxShadow: `0 4px 12px ${pro.cor || '#ec4899'}40`,
                            }}
                          >
                            {pro.avatar}
                          </div>
                          <div>
                            <strong style={{ fontSize: '13.5px', color: '#f8fafc', display: 'block' }}>{pro.nome}</strong>
                            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>{pro.especialidade}</span>
                            <span style={{ display: 'block', fontSize: '11px', color: '#38bdf8', marginTop: '1px' }}>
                              {pro.telefone}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              background: pro.ativo !== false ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                              color: pro.ativo !== false ? '#34d399' : '#f87171',
                              border: pro.ativo !== false ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                              padding: '3px 8px',
                              borderRadius: '999px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                            }}
                          >
                            {pro.ativo !== false ? 'Grade Ativa' : 'Inativo'}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleEditarProfissional(pro)}
                            style={{
                              background: '#1e293b',
                              color: '#38bdf8',
                              border: '1px solid #334155',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                            title={`Editar dados do atendente ${pro.nome}`}
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExcluirProfissional(pro)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title={`Excluir atendente ${pro.nome} da equipe`}
                          >
                            <span>🗑️</span> Excluir
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Banner Rotativo de Anúncios & Propagandas de Melhorias do Sistema */}
              <BannerAnunciosMelhorias
                salaoAtivo={salaoAtivo}
                configSalao={configSalao}
                ramosLiberados={ramosLiberados}
                usuarioAtual={usuarioAtual}
              />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 5: GESTÃO FINANCEIRA INTEGRADA DO SALÃO               */}
      {/* ========================================================= */}
      {abaAtiva === 'financeiro' && (
        <GestaoFinanceiraSalao
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 6: LASH DESIGN, PRONTUÁRIOS & RETORNO DE CÍLIOS       */}
      {/* ========================================================= */}
      {abaAtiva === 'lash' && (
        <PainelLashDesign
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 7: BOTOX & HARMONIZAÇÃO FACIAL (INJETÁVEIS)           */}
      {/* ========================================================= */}
      {abaAtiva === 'botox' && ramosLiberados.includes('botox') && (
        <PainelBotoxHarmonizacao
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 8: BARBEARIA, FADE & BARBOTERAPIA MASCULINA           */}
      {/* ========================================================= */}
      {abaAtiva === 'barbearia' && ramosLiberados.includes('barbearia') && (
        <PainelBarbearia
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 9: NAILS & ESMALTAÇÃO EM GEL (FIBRA DE VIDRO)         */}
      {/* ========================================================= */}
      {abaAtiva === 'esmaltacao' && ramosLiberados.includes('esmaltacao') && (
        <PainelEsmaltacaoNails
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 10: CABELO FEMININO, MECHAS & CRONOGRAMA CAPILAR      */}
      {/* ========================================================= */}
      {abaAtiva === 'cabelo' && ramosLiberados.includes('cabelo') && (
        <PainelCabeloFeminino
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 11: SPA, MASSOTERAPIA & RELAXAMENTO BEM-ESTAR         */}
      {/* ========================================================= */}
      {abaAtiva === 'spa' && ramosLiberados.includes('spa') && (
        <PainelSpaBemEstar
          salaoId={salaoIdAtivo}
          salao={salaoAtivo}
          configSalao={configSalao}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL NOVO / EDITAR SERVIÇO / PROCEDIMENTO / COMBO        */}
      {/* ========================================================= */}
      <ModalServicoSalao
        isOpen={modalServicoAberto}
        onClose={() => {
          setModalServicoAberto(false);
          setServicoParaEditar(null);
        }}
        onSucesso={() => recarregarDados()}
        servicoEdicao={servicoParaEditar}
        salaoId={salaoIdAtivo}
      />

      {/* ========================================================= */}
      {/* MODAL NOVO / EDITAR AGENDAMENTO                           */}
      {/* ========================================================= */}
      <ModalNovoAgendamentoSalao
        isOpen={modalNovoAgdAberto}
        onClose={() => {
          setModalNovoAgdAberto(false);
          setAgendamentoParaEditar(null);
        }}
        onSucesso={() => recarregarDados()}
        agendamentoEdicao={agendamentoParaEditar}
        salaoId={salaoIdAtivo}
        ramosLiberados={ramosLiberados}
        servicosDisponiveis={servicosDoRamo}
      />

      {/* ========================================================= */}
      {/* MODAL CONFIGURAÇÃO DO SALÃO (ADMIN / INDIVIDUAL)           */}
      {/* ========================================================= */}
      <ModalConfigSalao
        isOpen={modalConfigAberto}
        onClose={() => setModalConfigAberto(false)}
        onSalvo={(novaCfg) => {
          if (novaCfg) {
            setConfigSalao(novaCfg);
          }
          recarregarDados();
        }}
        usuarioAtual={usuarioAtual}
        ehAdmin={isAdmin(usuarioAtual)}
        salaoAtivo={salaoAtivo}
      />

      {/* ========================================================= */}
      {/* MODAL EDITAR / VALIDAR SOLICITAÇÃO DO BOT WHATSAPP        */}
      {/* ========================================================= */}
      <ModalEditarSolicitacaoBot
        isOpen={modalEditarSolicitacaoAberto}
        onClose={() => {
          setModalEditarSolicitacaoAberto(false);
          setSolicitacaoParaEditar(null);
        }}
        solicitacao={solicitacaoParaEditar}
        configSalao={configSalao}
        onAprovado={() => recarregarDados()}
      />

      {/* ========================================================= */}
      {/* MODAL COBRANÇA PIX & QR CODE DINÂMICO                     */}
      {/* ========================================================= */}
      <ModalPixAgendamento
        isOpen={modalPixAberto}
        onClose={() => {
          setModalPixAberto(false);
          setAgendamentoParaPix(null);
        }}
        agendamento={agendamentoParaPix}
        onPagamentoConfirmado={(agd) => {
          recarregarDados();
          handleAbrirComprovante(agd, 'PIX');
        }}
      />

      {/* ========================================================= */}
      {/* MODAL COMPROVANTE OFICIAL DE PAGAMENTO                     */}
      {/* ========================================================= */}
      <ModalComprovanteSalao
        isOpen={modalComprovanteAberto}
        onClose={() => {
          setModalComprovanteAberto(false);
          setAgendamentoParaComprovante(null);
        }}
        agendamento={agendamentoParaComprovante}
        formaPagamento={formaPagamentoComprovante}
        salaoId={salaoIdAtivo}
      />

      {/* ========================================================= */}
      {/* MODAL CALENDÁRIO / AGENDA DE ANOTAÇÕES                    */}
      {/* ========================================================= */}
      <ModalCalendarioAgenda
        isOpen={modalCalendarioAberto}
        onClose={() => setModalCalendarioAberto(false)}
        agendamentos={agendamentos}
        onNovoAgendamentoData={(dataEscolhida) => {
          setAgendamentoParaEditar({
            data: dataEscolhida,
            horario: '09:00',
          });
          setModalNovoAgdAberto(true);
        }}
        onEditarAgendamento={(item) => {
          setAgendamentoParaEditar(item);
          setModalNovoAgdAberto(true);
        }}
        onAbrirPix={(item) => handleAbrirPix(item)}
        onAbrirComprovante={(item, forma) => handleAbrirComprovante(item, forma)}
        onDispararWhatsapp={(item) => handleDispararWhatsappCliente(item)}
        onExcluirAgendamento={(item) => handleExcluirAgendamento(item.id, item.clienteNome)}
      />

      {/* ========================================================= */}
      {/* MODAL CADASTRAR / EDITAR ATENDENTE / PROFISSIONAL          */}
      {/* ========================================================= */}
      <ModalProfissionalSalao
        isOpen={modalProfissionalAberto}
        onClose={() => {
          setModalProfissionalAberto(false);
          setProfissionalParaEditar(null);
        }}
        profissionalEdicao={profissionalParaEditar}
        onSucesso={() => recarregarDados()}
      />

      {/* ========================================================= */}
      {/* MODAL DE VÍNCULO MULTI-SALÃO (EXCLUSIVO PARA ADMIN)       */}
      {/* ========================================================= */}
      {isAdmin(usuarioAtual) && (
        <ModalVinculoSalao
          isOpen={modalVinculoAberto}
          podeFechar={permiteFecharModalVinculo}
          onClose={() => setModalVinculoAberto(false)}
          usuarioAtual={usuarioAtual}
          onVinculado={(salaoId) => {
            setModalVinculoAberto(false);
            setPermiteFecharModalVinculo(true);
            recarregarDados();
          }}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL DE CONFIRMAÇÃO & ALERTAS NATIVOS DO SISTEMA         */}
      {/* ========================================================= */}
      <ModalConfirmacaoSalao
        isOpen={modalConfirmacao.isOpen}
        onClose={() => setModalConfirmacao((prev) => ({ ...prev, isOpen: false }))}
        onConfirmar={modalConfirmacao.onConfirmar}
        titulo={modalConfirmacao.titulo}
        mensagem={modalConfirmacao.mensagem}
        tipo={modalConfirmacao.tipo}
        icone={modalConfirmacao.icone}
        textoConfirmar={modalConfirmacao.textoConfirmar}
        textoCancelar={modalConfirmacao.textoCancelar}
      />

      {/* ========================================================= */}
      {/* MODAL DE FATURA PIX & ANEXO DE COMPROVANTE DO SALÃO       */}
      {/* ========================================================= */}
      <ModalFaturaSalaoPix
        isOpen={modalFaturaPixAberto}
        onClose={() => setModalFaturaPixAberto(false)}
        fatura={faturaPendente}
        salaoId={salaoIdAtivo}
        onComprovanteEnviado={() => {
          setModalFaturaPixAberto(false);
          setFaturaPendente(obterFaturaAtivaSalao(salaoIdAtivo));
        }}
      />

      {/* ========================================================= */}
      {/* MODAL PARA ESCOLHER O MELHOR DIA DE PAGAMENTO MENSAL      */}
      {/* ========================================================= */}
      <ModalDefinirDiaPagamento
        isOpen={modalDiaPagamentoAberto}
        onClose={() => setModalDiaPagamentoAberto(false)}
        salaoId={salaoIdAtivo}
        salaoNome={configSalao?.nomeSalao || salaoAtivo?.nome}
        faturaAtiva={faturaPendente}
        diaAtual={diaVencimentoAtivo}
        onConfirmado={(novoDia) => {
          setDiaVencimentoAtivo(novoDia);
          recarregarDados();
        }}
      />

      {/* ========================================================= */}
      {/* MODAL DE SUGESTÃO DE RETORNO INTELIGENTE DE CÍLIOS        */}
      {/* ========================================================= */}
      <ModalSugestaoRetornoLash
        isOpen={Boolean(sugestaoRetornoAgd)}
        onClose={() => setSugestaoRetornoAgd(null)}
        agendamento={sugestaoRetornoAgd}
        salaoId={salaoIdAtivo}
        configSalao={configSalao}
        onAgendado={() => recarregarDados()}
      />

      {/* ========================================================= */}
      {/* MODAL / PÁGINA LINK NA BIO PARA AGENDAMENTO ONLINE COM PIX */}
      {/* ========================================================= */}
      <ModalAgendamentoOnlineBio
        isOpen={modalBioAberto}
        onClose={() => setModalBioAberto(false)}
        salaoId={salaoIdAtivo}
        salao={salaoAtivo}
        configSalao={configSalao}
        ramosLiberados={ramosLiberados}
      />
    </div>
  );
}
