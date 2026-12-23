import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  listUsers,
  updateUserRole,
  updateUserPassword,
  updateUserPermissions,
  resetPasswordRandom,
  ROLES,
  getUser,
} from "../../auth/auth";
import { api } from "../../api/client";
import { sendTelegramEvent } from "../../utils/telegram";
import { salvarConta, listarContas, sincronizarContasDoServidor } from "../../services/contasService";
import { calcularVencimentoMesAtual } from "../../services/bankPaymentService";
import ModalPortal from '../../components/Visual Geral do Sistema/ModalPortal.jsx';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import { determinarPerfilMarcaUsuario } from "../../utils/filialUtils";
import BannerPlantonistaTI from "../../components/BannerPlantonista/BannerPlantonistaTI";
import {
  enviarMensagemWhatsAppReal,
  normalizarTelefoneKey,
  registrarMensagemEnviadaBot,
} from "../../services/whatsappWebService";
import { logEvent } from "../../utils/logger";
import {
  listarCatalogoSaloes,
  criarNovoSalao,
  adicionarUsuarioAoSalao,
  removerUsuarioDoSalao,
  vincularUsuarioAoSalao,
  verificarEGerarFaturasMensaisSaloes,
  RAMOS_SALOES,
  aplicarRamosAoCatalogoSalao,
  obterRamosLiberadosSalao,
  atualizarSalaoNoCatalogo,
  alternarBloqueioSalao,
  excluirSalaoDoCatalogo,
  salaoEstaBloqueado,
  obterSolicitacaoUpgradeSalao,
  liberarRecursoSolicitadoAdmin,
  sincronizarCatalogoComBackend,
} from "../../services/salaoBelezaService";
import ModalGerarFaturaSalao from "./ModalGerarFaturaSalao";
import ModalOpcoesSalaoAdmin from "./ModalOpcoesSalaoAdmin";
import ModalGerenciarFaturasUsuario from "./ModalGerenciarFaturasUsuario";
import ModalTodasFaturasAdmin from "./ModalTodasFaturasAdmin";
import ModalPecuariaPerfisAdmin from "./ModalPecuariaPerfisAdmin";
import './Admin.css';

export const FAZENDAS = [
  "Fazendas",
  "Fazenda Triunfo",
  "Fazenda Água Boa",
  "Fazenda Nego Velho",
];

export const FILIAIS = [
  "Filial 1",
  "Filial 2",
  "Filial 3",
  "Filial 4",
  "Filial 5",
  "Filial 6",
  "Filial 7",
  "Filial Particular",
  "RH",
  "Fazendas",
];

export const getFazendaConfig = (filialName) => {
  if (!filialName) return null;
  const str = String(filialName).toLowerCase();
  if (str.includes("triunfo")) {
    return {
      key: "triunfo",
      name: "Fazenda Triunfo",
      icon: "🌾",
      subtitle: "Gestão Agrícola & Produção Rural",
      accentColor: "#eab308",
      gradient: "linear-gradient(135deg, rgba(21, 128, 61, 0.45) 0%, rgba(180, 83, 9, 0.5) 50%, rgba(22, 163, 74, 0.45) 100%)",
      glowColor: "rgba(234, 179, 8, 0.45)",
      badgeClass: "fazenda-triunfo",
    };
  }
  if (str.includes("água boa") || str.includes("agua boa")) {
    return {
      key: "agua-boa",
      name: "Fazenda Água Boa",
      icon: "🌱",
      subtitle: "Gestão Rural & Recursos Hídricos",
      accentColor: "#10b981",
      gradient: "linear-gradient(135deg, rgba(6, 95, 70, 0.45) 0%, rgba(13, 148, 136, 0.5) 50%, rgba(5, 150, 105, 0.45) 100%)",
      glowColor: "rgba(16, 185, 129, 0.45)",
      badgeClass: "fazenda-agua-boa",
    };
  }
  if (str.includes("nego velho")) {
    return {
      key: "nego-velho",
      name: "Fazenda Nego Velho",
      icon: "🚜",
      subtitle: "Operações de Campo & Agronegócio",
      accentColor: "#f97316",
      gradient: "linear-gradient(135deg, rgba(124, 45, 18, 0.45) 0%, rgba(194, 65, 12, 0.5) 50%, rgba(21, 128, 61, 0.45) 100%)",
      glowColor: "rgba(249, 115, 22, 0.45)",
      badgeClass: "fazenda-nego-velho",
    };
  }
  if (str.includes("fazenda")) {
    return {
      key: "fazendas",
      name: "Fazendas",
      icon: "🌾",
      subtitle: "Gestão Agrícola & Unidades Rurais",
      accentColor: "#eab308",
      gradient: "linear-gradient(135deg, rgba(21, 128, 61, 0.45) 0%, rgba(180, 83, 9, 0.5) 50%, rgba(22, 163, 74, 0.45) 100%)",
      glowColor: "rgba(234, 179, 8, 0.45)",
      badgeClass: "fazenda-triunfo",
    };
  }
  return null;
};

export const normalizeFilial = (rawFilial) => {
  if (!rawFilial) return "Filial 1";
  if (/^rh/i.test(rawFilial) || /recursos\s*humanos/i.test(rawFilial)) return "RH";
  if (/particular/i.test(rawFilial)) return "Filial Particular";
  const fazenda = getFazendaConfig(rawFilial);
  if (fazenda) {
    if (fazenda.key === "fazendas") return "Fazendas";
    return fazenda.name;
  }
  if (FILIAIS.includes(rawFilial)) return rawFilial;
  const matchNum = String(rawFilial).match(/\d+/);
  if (matchNum) {
    const num = parseInt(matchNum[0], 10);
    if (num >= 1 && num <= 7) return `Filial ${num}`;
  }
  return "Filial 1";
};

import { SYSTEM_SCREENS, FIXED_SCREEN_KEYS, normalizePermissionKey } from "../../services/permissionService";
export { SYSTEM_SCREENS, FIXED_SCREEN_KEYS, normalizePermissionKey };

const formatWhatsApp = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

const formatCPF = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
};

const validarCPF = (cpf) => {
  const clean = String(cpf || "").replace(/\D/g, "");
  if (clean.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(clean)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(clean.charAt(i), 10) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(clean.charAt(i), 10) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(10), 10)) return false;

  return true;
};

function formatarTempo(segundos) {
  if (segundos === null || segundos === undefined || isNaN(segundos)) {
    return "Sem registros";
  }
  const s = Math.max(0, Math.floor(segundos));
  if (s < 60) return `${s} seg${s === 1 ? "" : "s"}`;
  const min = Math.floor(s / 60);
  if (min < 60) {
    const restoS = s % 60;
    return restoS > 0 ? `${min} min ${restoS}s` : `${min} min`;
  }
  const horas = Math.floor(min / 60);
  const restoMin = min % 60;
  if (horas < 24) {
    return restoMin > 0 ? `${horas}h ${restoMin}m` : `${horas}h`;
  }
  const dias = Math.floor(horas / 24);
  const restoH = horas % 24;
  return restoH > 0 ? `${dias}d ${restoH}h` : `${dias} dia${dias > 1 ? "s" : ""}`;
}

function formatarDataHora(dt) {
  if (!dt) return "Sem registros";
  try {
    const d = new Date(dt);
    if (isNaN(d.getTime())) return "Sem registros";
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return String(dt);
  }
}

function obterIniciais(nome) {
  if (!nome || typeof nome !== "string") return "👤";
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function UserAvatarView({ user, isOnline }) {
  const [imgError, setImgError] = useState(false);
  const avatarSrc = user.avatar || user.foto;

  useEffect(() => {
    setImgError(false);
  }, [avatarSrc]);

  return (
    <div className="user-avatar-wrapper">
      {avatarSrc && !imgError ? (
        <img
          src={avatarSrc}
          alt={user.name}
          className="user-card-avatar-img"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="user-card-avatar-placeholder">
          <span>{obterIniciais(user.name)}</span>
        </div>
      )}
      <span
        className={`user-avatar-status-dot ${isOnline ? "online" : "offline"}`}
        title={isOnline ? "Online agora" : "Offline"}
      />
    </div>
  );
}

function MiniAvatarItem({ user }) {
  const [imgErr, setImgErr] = useState(false);
  const src = user.avatar || user.foto;
  if (src && !imgErr) {
    return (
      <img
        src={src}
        alt={user.name}
        className="filial-card-avatar-mini"
        title={user.name}
        onError={() => setImgErr(true)}
      />
    );
  }
  return (
    <div className="filial-card-avatar-mini" title={user.name}>
      {obterIniciais(user.name)}
    </div>
  );
}

export default function AdminUsersPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [searchTermInput, setSearchTermInput] = useState("");
  const [appliedSearchTerm, setAppliedSearchTerm] = useState("");
  const [filtrandoUsuarios, setFiltrandoUsuarios] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);

  const dispararPesquisaUsuarios = () => {
    setAppliedSearchTerm(searchTermInput);
    setFiltrandoUsuarios(true);
    setProgressoFiltro(0);
    const duracaoMs = 800;
    const inicioTs = Date.now();
    const interval = setInterval(() => {
      const decorrido = Date.now() - inicioTs;
      const porcentagem = Math.min(100, Math.floor((decorrido / duracaoMs) * 100));
      setProgressoFiltro(porcentagem);
      if (decorrido >= duracaoMs) {
        clearInterval(interval);
        setFiltrandoUsuarios(false);
      }
    }, 25);
  };
  const [isLoading, setIsLoading] = useState(false);
  const [loadingUser, setLoadingUser] = useState(null);
  const [nowTs, setNowTs] = useState(Date.now());

  // Estados do Modal de Edição de Acesso
  const [selectedUser, setSelectedUser] = useState(null);
  const [manualPassword, setManualPassword] = useState("");
  const [editAvatar, setEditAvatar] = useState(null);
  const [editFilial, setEditFilial] = useState("Filial 1");
  const [editAtivo, setEditAtivo] = useState(true);
  const [editRole, setEditRole] = useState("USER");
  const [showPermissionsSection, setShowPermissionsSection] = useState(true);
  const [selectedPermissions, setSelectedPermissions] = useState(FIXED_SCREEN_KEYS);
  const [initialPermissions, setInitialPermissions] = useState([]);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState({ text: "", type: "" });
  const modalFileInputRef = useRef(null);

  const gerarUsername = (texto) => {
    if (!texto) return "";
    const semAcentos = String(texto)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    const partes = semAcentos.split(/\s+/).filter(Boolean);
    if (partes.length === 0) return "";
    if (partes.length === 1) return partes[0];
    return `${partes[0]}.${partes[partes.length - 1]}`;
  };

  // Estados do Modal de Cadastro de Novo Usuário pelo Admin
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newUserData, setNewUserData] = useState({
    nomeCompleto: "",
    username: "",
    cpf: "",
    dataNascimento: "",
    email: "",
    whatsapp: "",
    filial: "Filial 1",
    senha: "",
    confirmarSenha: "",
  });

  // Estados do Modal de Desconexão Geral
  const [showDisconnectAllModal, setShowDisconnectAllModal] = useState(false);
  const [isDisconnectingAll, setIsDisconnectingAll] = useState(false);

  // Estados para Exclusão de Usuário com Confirmação
  const [userParaExcluir, setUserParaExcluir] = useState(null);
  const [showDeleteUserModal, setShowDeleteUserModal] = useState(false);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // =========================================================
  // ESTADOS PARA O CONTAINER BELEZA E ESTÉTICA & MULTI-SALÃO
  // =========================================================
  const [saloesCadastrados, setSaloesCadastrados] = useState([]);
  const [salaoModalOpen, setSalaoModalOpen] = useState(null); // Objeto do salão atualmente em foco no modal de membros
  const [salaoOpcoesModal, setSalaoOpcoesModal] = useState(null); // Objeto do salão aberto no modal de opções & ramos
  const [salaoParaExcluir, setSalaoParaExcluir] = useState(null); // Salão em confirmação de exclusão
  const [salaoParaFatura, setSalaoParaFatura] = useState(null); // Salão selecionado para emissão de fatura de manutenção
  const [usuarioParaFaturas, setUsuarioParaFaturas] = useState(null); // Usuário selecionado para gerenciar/editar/cancelar faturas
  const [modalTodasFaturasOpen, setModalTodasFaturasOpen] = useState(false); // Modal consolidado Container FATURAS
  const [modalPecuariaPerfisOpen, setModalPecuariaPerfisOpen] = useState(false); // Modal Container PECUÁRIA (PEÃO / GESTOR)
  const [upgradeParaFatura, setUpgradeParaFatura] = useState(null); // Solicitação de upgrade de módulo vinculada à fatura
  const [abaUsuarioSalao, setAbaUsuarioSalao] = useState('membros'); // 'membros' | 'existente' | 'novo'
  const [showCreateSalaoModal, setShowCreateSalaoModal] = useState(false);
  const [novoCadSalao, setNovoCadSalao] = useState({
    nome: '',
    responsavel: '',
    telefone: '',
    cidade: 'Tangará da Serra - MT',
    slogan: 'Realçando sua beleza natural com sofisticação e excelência',
    ramosAtivos: ['cilios', 'esmaltacao'],
    ramoPrincipal: 'cilios',
  });
  const [usuarioExistenteParaSalao, setUsuarioExistenteParaSalao] = useState('');
  const [novoUsuarioParaSalao, setNovoUsuarioParaSalao] = useState({
    nomeCompleto: '',
    username: '',
    email: '',
    whatsapp: '',
    senha: '',
    confirmarSenha: '',
  });

  const recarregarSaloes = () => {
    verificarEGerarFaturasMensaisSaloes();
    const lista = listarCatalogoSaloes();
    setSaloesCadastrados(lista);
    if (salaoModalOpen) {
      const atualizado = lista.find((s) => s.id === salaoModalOpen.id);
      if (atualizado) setSalaoModalOpen(atualizado);
    }
  };

  useEffect(() => {
    recarregarSaloes();
    sincronizarCatalogoComBackend().then((lista) => {
      if (Array.isArray(lista) && lista.length > 0) {
        setSaloesCadastrados(lista);
      }
    }).catch(() => {});
    const handleConfigChange = () => recarregarSaloes();
    window.addEventListener('salao_config_alterada', handleConfigChange);
    window.addEventListener('salao_alterado', handleConfigChange);
    window.addEventListener('storage', handleConfigChange);
    return () => {
      window.removeEventListener('salao_config_alterada', handleConfigChange);
      window.removeEventListener('salao_alterado', handleConfigChange);
      window.removeEventListener('storage', handleConfigChange);
    };
  }, []);

  const handleToggleRamoSalao = (salaoId, ramoId) => {
    const salao = saloesCadastrados.find((s) => s.id === salaoId);
    if (!salao) return;
    const ramosAtuais = Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0
      ? [...salao.ramosAtivos]
      : ['cilios', 'esmaltacao', 'cabelo'];
    
    let novosRamos;
    if (ramosAtuais.includes(ramoId)) {
      if (ramosAtuais.length === 1) {
        toast.warn("O salão deve manter ao menos um ramo de atuação liberado.");
        return;
      }
      novosRamos = ramosAtuais.filter((r) => r !== ramoId);
    } else {
      novosRamos = [...ramosAtuais, ramoId];
    }
    
    const ramoPrincipal = salao.ramoPrincipal && novosRamos.includes(salao.ramoPrincipal)
      ? salao.ramoPrincipal
      : novosRamos[0];

    aplicarRamosAoCatalogoSalao(salaoId, novosRamos, ramoPrincipal);
    const rObj = RAMOS_SALOES.find((r) => r.id === ramoId);
    toast.success(`✨ Ramo "${rObj?.curto || ramoId}" ${novosRamos.includes(ramoId) ? 'liberado' : 'desativado'} para ${salao.nome}!`);
    recarregarSaloes();
  };

  const handleDefinirRamoPrincipal = (salaoId, novoRamoPrincipal) => {
    const salao = saloesCadastrados.find((s) => s.id === salaoId);
    if (!salao) return;
    const ramosAtuais = Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0
      ? salao.ramosAtivos
      : ['cilios', 'esmaltacao', 'cabelo'];
    
    aplicarRamosAoCatalogoSalao(salaoId, ramosAtuais, novoRamoPrincipal);
    const rObj = RAMOS_SALOES.find((r) => r.id === novoRamoPrincipal);
    toast.success(`🎯 Ramo principal de "${salao.nome}" alterado para ${rObj?.nome || novoRamoPrincipal}!`);
    recarregarSaloes();
  };

  const handleAplicarTodosOsRamosAoSalão = (salaoId) => {
    const salao = saloesCadastrados.find((s) => s.id === salaoId);
    if (!salao) return;
    const ramosAtuais = Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0
      ? salao.ramosAtivos
      : ['cilios', 'esmaltacao', 'cabelo'];
    const ramoPrincipal = salao.ramoPrincipal || ramosAtuais[0] || 'cilios';
    
    aplicarRamosAoCatalogoSalao(salaoId, ramosAtuais, ramoPrincipal);
    toast.success(`✅ Serviços especializados sincronizados com sucesso no salão "${salao.nome}"!`);
    recarregarSaloes();
  };

  const handleBloquearDesbloquearSalao = (salao) => {
    const estaBloqueado = Boolean(salao.bloqueado || salao.bloqueadoPorFaltaPagamento);
    const novoStatus = !estaBloqueado;
    alternarBloqueioSalao(salao.id, novoStatus, 'Falta de Pagamento da Mensalidade SYS_JSA');
    if (novoStatus) {
      toast.error(`🚫 Sistema do salão "${salao.nome}" foi BLOQUEADO por falta de pagamento!`);
    } else {
      toast.success(`🔓 Sistema do salão "${salao.nome}" foi DESBLOQUEADO com sucesso!`);
    }
    recarregarSaloes();
  };

  const handleExcluirSalaoConfirmado = () => {
    if (!salaoParaExcluir) return;
    const nome = salaoParaExcluir.nome;
    excluirSalaoDoCatalogo(salaoParaExcluir.id);
    toast.info(`🗑️ Salão "${nome}" excluído do sistema.`);
    setSalaoParaExcluir(null);
    recarregarSaloes();
  };

  const handleCriarNovoSalaoAdmin = (e) => {
    e.preventDefault();
    if (!novoCadSalao.nome?.trim()) {
      toast.warn("Por favor, informe o Nome do Salão.");
      return;
    }
    try {
      const novo = criarNovoSalao(
        {
          nome: novoCadSalao.nome.trim(),
          responsavel: novoCadSalao.responsavel.trim(),
          telefone: novoCadSalao.telefone.trim(),
          cidade: novoCadSalao.cidade.trim(),
          slogan: novoCadSalao.slogan.trim(),
          ramosAtivos: novoCadSalao.ramosAtivos || ['cilios', 'esmaltacao'],
          ramoPrincipal: novoCadSalao.ramoPrincipal || 'cilios',
        },
        getUser()
      );

      aplicarRamosAoCatalogoSalao(novo.id, novoCadSalao.ramosAtivos || ['cilios', 'esmaltacao'], novoCadSalao.ramoPrincipal || 'cilios');

      toast.success(`✨ Salão "${novo.nome}" cadastrado com sucesso!`);
      setShowCreateSalaoModal(false);
      setNovoCadSalao({
        nome: '',
        responsavel: '',
        telefone: '',
        cidade: 'Tangará da Serra - MT',
        slogan: 'Realçando sua beleza natural com sofisticação e excelência',
        ramosAtivos: ['cilios', 'esmaltacao'],
        ramoPrincipal: 'cilios',
      });
      recarregarSaloes();
    } catch (err) {
      toast.error("Erro ao criar salão: " + (err.message || "Tente novamente."));
    }
  };

  const handleVincularUsuarioExistenteAoContainerSalao = (salaoId) => {
    if (!usuarioExistenteParaSalao) {
      toast.warn("Selecione um usuário para vincular a este salão.");
      return;
    }
    try {
      const targetUser = users.find(
        (u) =>
          String(u.id) === String(usuarioExistenteParaSalao) ||
          String(u.username) === String(usuarioExistenteParaSalao) ||
          String(u.email).toLowerCase() === String(usuarioExistenteParaSalao).toLowerCase()
      );

      const userKey = targetUser ? (targetUser.username || targetUser.email || targetUser.id) : usuarioExistenteParaSalao;
      adicionarUsuarioAoSalao(salaoId, userKey);

      // Concede permissão de acesso à tela de Salão de Beleza ao usuário
      if (targetUser && targetUser.id) {
        const perms = Array.isArray(targetUser.permissions) ? targetUser.permissions : [];
        if (!perms.includes("salao-beleza") && !perms.includes("*")) {
          const novasPerms = [...perms, "salao-beleza"];
          updateUserPermissions(targetUser.id, novasPerms);
        }
      }

      toast.success(`👤 Usuário vinculado com sucesso ao salão com acesso específico concedido!`);
      setUsuarioExistenteParaSalao("");
      recarregarSaloes();
      loadUsers();
    } catch (err) {
      toast.error("Erro ao vincular usuário ao salão: " + (err.message || "Tente novamente."));
    }
  };

  const handleCriarNovoUsuarioParaSalaoSubmit = async (salaoId, e) => {
    e.preventDefault();
    const { nomeCompleto, email, whatsapp, senha, confirmarSenha } = novoUsuarioParaSalao;

    if (!nomeCompleto?.trim() || !email?.trim() || !whatsapp?.trim() || !senha || !confirmarSenha) {
      toast.warn("Preencha todos os campos obrigatórios.");
      return;
    }

    if (senha !== confirmarSenha) {
      toast.error("As senhas digitadas não coincidem.");
      return;
    }

    if (senha.length < 3) {
      toast.warn("A senha deve ter no mínimo 3 caracteres.");
      return;
    }

    const salaoAlvo = saloesCadastrados.find((s) => s.id === salaoId);
    const targetNome = nomeCompleto.trim();
    const targetEmail = email.trim().toLowerCase();
    const targetUsername = (novoUsuarioParaSalao.username?.trim() || gerarUsername(targetNome)).toLowerCase().replace(/\s+/g, ".");
    const targetWhatsapp = whatsapp.trim();
    const targetFilial = salaoAlvo ? `Salão: ${salaoAlvo.nome}` : "Beleza e Estética";

    // Garante que o usuário possua a tela salao-beleza liberada
    const defaultPerms = [...new Set([...FIXED_SCREEN_KEYS, "salao-beleza"])];

    try {
      try {
        await api.post("/users", {
          name: targetNome,
          username: targetUsername,
          email: targetEmail,
          password: senha,
          whatsapp: targetWhatsapp,
          role: "user",
          filial: targetFilial,
          permissions: defaultPerms,
        });
      } catch (apiErr) {
        if (apiErr.response && apiErr.response.status === 409) {
          toast.error(apiErr.response.data?.error || "Este usuário ou e-mail já está cadastrado!");
          return;
        }
        console.warn("Aviso ao salvar novo usuário de salão via API:", apiErr);
      }

      // Salva no localStorage (users e auth_users)
      const rawUsers = localStorage.getItem("users");
      const usersList = rawUsers ? JSON.parse(rawUsers) : [];
      const newUserObj = {
        id: Date.now(),
        name: targetNome,
        nome: targetNome,
        username: targetUsername,
        email: targetEmail,
        whatsapp: targetWhatsapp,
        filial: targetFilial,
        password: senha,
        role: ROLES.USER,
        permissions: defaultPerms,
        createdAt: new Date().toISOString(),
      };
      usersList.push(newUserObj);
      localStorage.setItem("users", JSON.stringify(usersList));

      const rawAuth = localStorage.getItem("auth_users");
      const authList = rawAuth ? JSON.parse(rawAuth) : [];
      authList.push(newUserObj);
      localStorage.setItem("auth_users", JSON.stringify(authList));

      // Vincula o novo usuário ao salão
      adicionarUsuarioAoSalao(salaoId, targetUsername);
      adicionarUsuarioAoSalao(salaoId, targetEmail);
      adicionarUsuarioAoSalao(salaoId, String(newUserObj.id));

      toast.success(`🎉 Colaborador "${targetNome}" cadastrado e vinculado ao salão com acesso específico!`);
      setNovoUsuarioParaSalao({
        nomeCompleto: "",
        username: "",
        email: "",
        whatsapp: "",
        senha: "",
        confirmarSenha: "",
      });
      recarregarSaloes();
      loadUsers();
    } catch (err) {
      toast.error("Erro ao cadastrar usuário do salão: " + (err.message || "Tente novamente."));
    }
  };

  const handleRemoverUsuarioDoContainerSalao = (salaoId, userKey) => {
    try {
      removerUsuarioDoSalao(salaoId, userKey);
      toast.info("Colaborador desvinculado deste salão.");
      recarregarSaloes();
    } catch (err) {
      toast.error("Erro ao desvincular usuário: " + (err.message || "Tente novamente."));
    }
  };

  const handleAcessarSalaoPeloAdmin = (salaoId) => {
    try {
      vincularUsuarioAoSalao(getUser(), salaoId);
      navigate("/salao-beleza");
    } catch (err) {
      navigate("/salao-beleza");
    }
  };

  const isMasterAdminAccount = (u) => {
    if (!u) return false;
    const email = String(u.email || "").toLowerCase().trim();
    const name = String(u.name || "").trim();
    return email === "jsa@jsa.com" || email === "josafa.santos.jss@gmail.com" || name === "JSA Admin";
  };

  const loadUsers = async () => {
    let apiList = [];
    try {
      const resp = await api.get("/users");
      if (Array.isArray(resp.data)) {
        apiList = resp.data;
      }
    } catch (e) {
      console.warn("Aviso ao buscar usuários via API:", e);
    }

    // Coleta todas as fontes locais de usuários já cadastrados ou logados
    let rawLocalUsers = [];
    try {
      const u1 = JSON.parse(localStorage.getItem("users") || "[]");
      if (Array.isArray(u1)) rawLocalUsers.push(...u1);
    } catch { }

    try {
      const u2 = JSON.parse(localStorage.getItem("auth_users") || "[]");
      if (Array.isArray(u2)) rawLocalUsers.push(...u2);
    } catch { }

    try {
      const u3 = JSON.parse(localStorage.getItem("user") || "null");
      if (u3 && u3.email) rawLocalUsers.push(u3);
    } catch { }

    try {
      const u4 = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (u4 && u4.email) rawLocalUsers.push(u4);
    } catch { }

    const authList = listUsers() || [];
    rawLocalUsers.push(...authList);

    // Mapa unificado de todos os usuários indexado por e-mail
    const usersMap = new Map();

    // 1. Adiciona todos os usuários locais como base
    rawLocalUsers.forEach((lu) => {
      if (!lu || !lu.email) return;
      const emailKey = String(lu.email).trim().toLowerCase();

      let isLocalOnline = false;
      let localLastSeen = lu.lastSeenAt || lu.lastActive || lu.createdAt || null;
      try {
        const pRaw = localStorage.getItem(`user_presence_${emailKey}`);
        if (pRaw) {
          const p = JSON.parse(pRaw);
          if (p && p.lastSeen) {
            localLastSeen = new Date(p.lastSeen).toISOString();
            if (p.isOnline && Date.now() - p.lastSeen < 30000) {
              isLocalOnline = true;
            }
          }
        }
      } catch { }

      if (!usersMap.has(emailKey)) {
        usersMap.set(emailKey, {
          id: lu.id || Date.now(),
          name: lu.name || lu.nome || lu.nomeCompleto || emailKey.split("@")[0],
          surname: lu.surname || "",
          username: lu.username || "",
          email: lu.email,
          password: lu.password || lu.senha || "",
          whatsapp: lu.whatsapp || lu.telefone || "",
          telefone: lu.telefone || lu.cpf || "",
          role: "USER",
          filial: lu.filial || "Filial 1",
          permissions: lu.permissions || FIXED_SCREEN_KEYS,
          avatar: lu.avatar || lu.foto || null,
          foto: lu.avatar || lu.foto || null,
          isOnline: isLocalOnline,
          lastLoginAt: lu.lastLoginAt || lu.createdAt || null,
          lastSeenAt: localLastSeen,
          createdAt: lu.createdAt || null,
        });
      }
    });

    // Seed demonstrativo para as Fazendas (Triunfo, Água Boa, Nego Velho e Fazendas Geral)
    const SEED_FAZENDAS = [
      {
        id: 9101,
        name: "Carlos Eduardo",
        surname: "Silveira",
        username: "carlos.triunfo",
        email: "carlos.triunfo@jsa.com",
        password: "123",
        whatsapp: "(65) 99821-4411",
        role: "USER",
        filial: "Fazenda Triunfo",
        permissions: FIXED_SCREEN_KEYS,
        isOnline: true,
        lastLoginAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        createdAt: "2025-01-10T08:00:00.000Z",
      },
      {
        id: 9102,
        name: "Ana Beatriz",
        surname: "Nogueira",
        username: "ana.aguaboa",
        email: "ana.aguaboa@jsa.com",
        password: "123",
        whatsapp: "(66) 99732-5522",
        role: "USER",
        filial: "Fazenda Água Boa",
        permissions: FIXED_SCREEN_KEYS,
        isOnline: true,
        lastLoginAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        createdAt: "2025-01-12T08:00:00.000Z",
      },
      {
        id: 9103,
        name: "Marcos Vinicius",
        surname: "Prado",
        username: "marcos.negovelho",
        email: "marcos.negovelho@jsa.com",
        password: "123",
        whatsapp: "(65) 99614-7733",
        role: "USER",
        filial: "Fazenda Nego Velho",
        permissions: FIXED_SCREEN_KEYS,
        isOnline: false,
        lastLoginAt: new Date(Date.now() - 3600000).toISOString(),
        lastSeenAt: new Date(Date.now() - 3600000).toISOString(),
        createdAt: "2025-01-15T08:00:00.000Z",
      },
      {
        id: 9104,
        name: "Sebastião Ferreira",
        surname: "Rural",
        username: "sebastiao.fazendas",
        email: "sebastiao.fazendas@jsa.com",
        password: "123",
        whatsapp: "(65) 99912-3344",
        role: "USER",
        filial: "Fazendas",
        permissions: [...FIXED_SCREEN_KEYS, "recursos-humanos"],
        isOnline: true,
        lastLoginAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        createdAt: "2025-01-18T08:00:00.000Z",
      },
    ];

    SEED_FAZENDAS.forEach((sf) => {
      const emailKey = sf.email.toLowerCase();
      if (!usersMap.has(emailKey)) {
        usersMap.set(emailKey, sf);
      }
    });

    // 2. Sobrepõe com os dados de presença e dados em tempo real da API do MySQL
    apiList.forEach((au) => {
      if (!au || !au.email) return;
      const emailKey = String(au.email).trim().toLowerCase();
      const existing = usersMap.get(emailKey) || {};

      let isLocalOnline = false;
      let localLastSeen = null;
      try {
        const pRaw = localStorage.getItem(`user_presence_${emailKey}`);
        if (pRaw) {
          const p = JSON.parse(pRaw);
          if (p && p.lastSeen) {
            localLastSeen = new Date(p.lastSeen).toISOString();
            if (p.isOnline && Date.now() - p.lastSeen < 30000) {
              isLocalOnline = true;
            }
          }
        }
      } catch { }

      // Se veio da API MySQL, respeita o status retornado do servidor
      const isOnlineFinal = au.isOnline !== undefined ? Boolean(au.isOnline) : isLocalOnline;

      usersMap.set(emailKey, {
        ...existing,
        ...au,
        id: au.id || existing.id,
        name: au.name || existing.name || emailKey.split("@")[0],
        username: au.username || existing.username || "",
        email: au.email,
        password: existing.password || au.password || au.senha || "",
        whatsapp: au.whatsapp || existing.whatsapp || "",
        filial: au.filial || existing.filial || "Filial 1",
        avatar: au.avatar || existing.avatar || null,
        foto: au.avatar || existing.foto || null,
        permissions: au.permissions || existing.permissions || FIXED_SCREEN_KEYS,
        isOnline: isOnlineFinal,
        lastLoginAt: au.lastLoginAt || existing.lastLoginAt,
        lastSeenAt: au.lastSeenAt || localLastSeen || existing.lastSeenAt,
      });
    });

    // 3. Sincroniza em segundo plano no MySQL os usuários locais que ainda não constavam no banco
    usersMap.forEach((userObj, emailKey) => {
      const inApi = apiList.some((au) => String(au.email || "").trim().toLowerCase() === emailKey);
      if (!inApi && userObj.email) {
        api.post("/users", {
          name: userObj.name,
          email: userObj.email,
          password: userObj.password || "123456",
          whatsapp: userObj.whatsapp || null,
          telefone: userObj.telefone || null,
          role: isMasterAdminAccount(userObj) || String(userObj.role || "").toLowerCase() === "admin" ? "admin" : "user",
          filial: userObj.filial || "Filial 1",
          avatar: userObj.avatar || null,
          permissions: userObj.permissions || FIXED_SCREEN_KEYS,
        }).catch(() => { });
      }
    });

    // 4. Remove contas dummy/fantasmas e duplicatas inválidas
    usersMap.delete("jsa.admin@gmail.com");
    usersMap.delete("symoncruz48@gmail.com");

    // Limpa do localStorage
    try {
      const raw = localStorage.getItem("users");
      if (raw) {
        const filtered = JSON.parse(raw).filter(
          (u) =>
            u &&
            String(u.email || "").toLowerCase() !== "symoncruz48@gmail.com" &&
            String(u.email || "").toLowerCase() !== "jsa.admin@gmail.com"
        );
        localStorage.setItem("users", JSON.stringify(filtered));
      }
    } catch { }

    const currentLoggedUser = getUser();

    // 5. REGRA DE PERFIS: JSA ADMIN É O ADMINISTRADOR MASTER, DEMAIS USUÁRIOS PRESERVAM SEUS PAPÉIS (ADMIN OU USER)
    usersMap.forEach((u, key) => {
      if (isMasterAdminAccount(u) || key === "jsa@jsa.com" || key === "josafa.santos.jss@gmail.com") {
        u.role = ROLES.ADMIN;
        u.name = "JSA Admin";
        u.isOnline = true;
        u.lastSeenAt = new Date().toISOString();
        if (currentLoggedUser?.avatar) u.avatar = currentLoggedUser.avatar;
        if (currentLoggedUser?.foto) u.foto = currentLoggedUser.foto;
      } else {
        const uRole = String(u.role || "").toUpperCase();
        u.role = uRole === "ADMIN" ? ROLES.ADMIN : ROLES.USER;
      }
    });

    // Ordena: JSA Admin primeiro, depois usuários online, depois por nome
    const allUsersArray = Array.from(usersMap.values()).sort((a, b) => {
      const aIsMaster = isMasterAdminAccount(a);
      const bIsMaster = isMasterAdminAccount(b);
      if (aIsMaster && !bIsMaster) return -1;
      if (!aIsMaster && bIsMaster) return 1;

      if (a.isOnline === b.isOnline) {
        return (a.name || "").localeCompare(b.name || "");
      }
      return a.isOnline ? -1 : 1;
    });

    setUsers(allUsersArray);
  };

  useEffect(() => {
    loadUsers();

    // Atualiza o relógio a cada 1 segundo para tickers ao vivo
    const timerInterval = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);

    // Consulta os status no banco a cada 5 segundos
    const pollInterval = setInterval(() => {
      loadUsers();
    }, 5000);

    // Escuta atualizações imediatas de status e foto de perfil
    const handleAvatarUpdate = () => loadUsers();
    window.addEventListener("profile_avatar_updated", handleAvatarUpdate);
    window.addEventListener("users_presence_updated", handleAvatarUpdate);
    window.addEventListener("storage", handleAvatarUpdate);

    return () => {
      clearInterval(timerInterval);
      clearInterval(pollInterval);
      window.removeEventListener("profile_avatar_updated", handleAvatarUpdate);
      window.removeEventListener("users_presence_updated", handleAvatarUpdate);
      window.removeEventListener("storage", handleAvatarUpdate);
    };
  }, []);

  const filteredUsers = users.filter((u) => {
    const term = (appliedSearchTerm || "").toLowerCase();
    if (!term) return true;
    return (
      u.name?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.username?.toLowerCase().includes(term) ||
      u.filial?.toLowerCase().includes(term) ||
      u.role?.toLowerCase().includes(term)
    );
  });

  // Estados e agrupamento para os Containers de Filiais
  const [filialModalOpen, setFilialModalOpen] = useState(null);
  const [filialModalSearch, setFilialModalSearch] = useState("");
  const [filtroFilialAtiva, setFiltroFilialAtiva] = useState("TODAS");
  const [subFiltroFazenda, setSubFiltroFazenda] = useState("Todas as Fazendas");

  // Agrupamento de TODOS os usuários por Filial e Setor (incluindo Container RH e Container Fazendas)
  const allUsersByFilial = useMemo(() => {
    const map = {};
    FILIAIS.forEach((f) => {
      map[f] = [];
    });
    users.forEach((u) => {
      const uFilial = normalizeFilial(u.filial);
      if (map[uFilial]) {
        map[uFilial].push(u);
      }
      // Se for de qualquer fazenda rural, agrupa também dentro do Container "Fazendas"
      const isRural = Boolean(getFazendaConfig(u.filial) || (u.filial && String(u.filial).toLowerCase().includes("fazenda")));
      if (isRural && map["Fazendas"] && !map["Fazendas"].some((x) => (x.id && x.id === u.id) || (x.email && x.email.toLowerCase() === (u.email || '').toLowerCase()))) {
        map["Fazendas"].push(u);
      }

      // Se o usuário tiver filial RH ou acesso ao módulo de Recursos Humanos, garante presença no Container RH
      const isRh = uFilial === "RH" || (Array.isArray(u.permissions) && (u.permissions.includes("recursos-humanos") || u.permissions.includes("*")));
      if (isRh && map["RH"] && !map["RH"].some((x) => (x.id && x.id === u.id) || (x.email && x.email.toLowerCase() === (u.email || '').toLowerCase()))) {
        map["RH"].push(u);
      }
    });
    return map;
  }, [users]);

  // Usuários exibidos dentro do Modal da Filial Aberta (com suporte a busca local e subfiltro de fazendas)
  const usersDaFilialAtual = useMemo(() => {
    if (!filialModalOpen) return [];
    let baseList = allUsersByFilial[filialModalOpen] || [];

    // Se o modal aberto for o Container Fazendas, aplica o subfiltro por unidade rural
    if (filialModalOpen === "Fazendas" && subFiltroFazenda !== "Todas as Fazendas") {
      const subLower = subFiltroFazenda.toLowerCase();
      if (subLower.includes("triunfo")) {
        baseList = baseList.filter((u) => String(u.filial || "").toLowerCase().includes("triunfo"));
      } else if (subLower.includes("água boa") || subLower.includes("agua boa")) {
        baseList = baseList.filter((u) => {
          const fil = String(u.filial || "").toLowerCase();
          return fil.includes("água boa") || fil.includes("agua boa");
        });
      } else if (subLower.includes("nego velho")) {
        baseList = baseList.filter((u) => String(u.filial || "").toLowerCase().includes("nego velho"));
      } else if (subLower.includes("geral")) {
        baseList = baseList.filter((u) => {
          const fil = String(u.filial || "").toLowerCase();
          return !fil.includes("triunfo") && !fil.includes("água boa") && !fil.includes("agua boa") && !fil.includes("nego velho");
        });
      }
    }

    if (!filialModalSearch.trim()) return baseList;
    const term = filialModalSearch.toLowerCase().trim();
    return baseList.filter((u) => (
      u.name?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.username?.toLowerCase().includes(term) ||
      u.whatsapp?.includes(term) ||
      u.filial?.toLowerCase().includes(term) ||
      u.role?.toLowerCase().includes(term)
    ));
  }, [allUsersByFilial, filialModalOpen, filialModalSearch, subFiltroFazenda]);

  const handleOpenFilialModal = (filial) => {
    setFilialModalOpen(filial);
    setFilialModalSearch("");
    setSubFiltroFazenda("Todas as Fazendas");
  };

  const handleOpenCreateForFilial = (filial) => {
    setNewUserData((prev) => ({
      ...prev,
      filial: filial && (FILIAIS.includes(filial) || FAZENDAS.includes(filial)) ? filial : "Filial 1",
    }));
    setShowCreateModal(true);
  };

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        if (selectedUser) {
          setSelectedUser(null);
        } else if (showCreateModal) {
          setShowCreateModal(false);
        } else if (showDisconnectAllModal) {
          setShowDisconnectAllModal(false);
        } else if (filialModalOpen) {
          setFilialModalOpen(null);
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [selectedUser, showCreateModal, showDisconnectAllModal, filialModalOpen]);

  const handleOpenEdit = (user) => {
    setLoadingUser(user);
    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      setSelectedUser(user);
      setManualPassword("");
      setEditAvatar(user.avatar || user.foto || null);
      setEditFilial(user.filial || "Filial 1");
      const isUserAtivo = user.status !== "inativo" && user.ativo !== false && !user.blocked;
      setEditAtivo(isUserAtivo);
      setFeedbackMsg({ text: "", type: "" });

      const isUserAdmin = isMasterAdminAccount(user) || String(user.role || "").toUpperCase() === "ADMIN";
      setEditRole(isUserAdmin ? "ADMIN" : "USER");
      setShowPermissionsSection(true);

      const validKeys = SYSTEM_SCREENS.map((s) => s.key);
      let rawPerms = [];
      if (user.permissions && Array.isArray(user.permissions)) {
        rawPerms = user.permissions;
      } else if (typeof user.permissions === "string") {
        try {
          rawPerms = JSON.parse(user.permissions);
        } catch { }
      }

      let perms = [];
      if (rawPerms.includes("*")) {
        perms = [...validKeys];
      } else {
        // Normaliza legados e apelidos e filtra estritamente chaves válidas
        const normalized = rawPerms
          .map(normalizePermissionKey)
          .filter((k) => validKeys.includes(k));

        perms = Array.from(new Set([...normalized, ...FIXED_SCREEN_KEYS]));
      }

      setSelectedPermissions(perms);
      setInitialPermissions(perms);
      setLoadingUser(null);
    }, 1000);
  };

  const handleToggleAtivo = () => {
    if (!selectedUser) return;
    if (isMasterAdminAccount(selectedUser)) {
      toast.warn("O Administrador Master não pode ser inativado!");
      return;
    }
    const novoStatus = !editAtivo;
    setEditAtivo(novoStatus);
    const userName = selectedUser.name || selectedUser.username || "Usuário";
    if (!novoStatus) {
      toast.warn(`${userName} bloqueado ou Inativo!`, {
        toastId: `user-blocked-${selectedUser.id || selectedUser.email}`,
      });
    } else {
      toast.success(`${userName} ativado com sucesso!`, {
        toastId: `user-active-${selectedUser.id || selectedUser.email}`,
      });
    }
  };

  const handleSelectRole = (newRole) => {
    if (isMasterAdminAccount(selectedUser)) {
      toast.warn("O Administrador Master sempre possui privilégios totais de ADMIN!");
      return;
    }

    setEditRole(newRole);
    setShowPermissionsSection(true);

    if (newRole === "ADMIN") {
      // "se selecionar ADMIN, carregue todas as telas existentes para poder selecionar a que concedarar privilegios"
      const allKeys = SYSTEM_SCREENS.map((s) => s.key);
      setSelectedPermissions(allKeys);
      toast.info("👑 Perfil ADMIN ativado: Todas as telas existentes foram carregadas e selecionadas! Ajuste os privilégios desejados abaixo.", {
        toastId: "toast-admin-role-selected",
      });
    } else {
      toast.info("👤 Perfil USUÁRIO selecionado. Ajuste as telas de acesso permitidas abaixo.", {
        toastId: "toast-user-role-selected",
      });
    }

    setTimeout(() => {
      const el = document.getElementById("secao-telas-modulos");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 100);
  };

  const handleModalAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;

      img.onload = () => {
        const MAX_WIDTH = 250;
        const MAX_HEIGHT = 250;

        let width = img.width;
        let height = img.height;

        if (width > height && width > MAX_WIDTH) {
          height = height * (MAX_WIDTH / width);
          width = MAX_WIDTH;
        } else if (height >= width && height > MAX_HEIGHT) {
          width = width * (MAX_HEIGHT / height);
          height = MAX_HEIGHT;
        }

        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width);
        canvas.height = Math.round(height);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedBase64 = canvas.toDataURL("image/jpeg", 0.7);

        setEditAvatar(compressedBase64);
        toast.info("Foto selecionada! Clique em Salvar Alterações para confirmar.");
      };
    };

    reader.readAsDataURL(file);
  };

  // Alternar permissão de tela (telas fixas não podem ser desmarcadas)
  const handleTogglePermission = (screenKey) => {
    if (FIXED_SCREEN_KEYS.includes(screenKey)) {
      toast.info("🔒 Esta tela é padrão e fixa para todos os usuários.");
      return;
    }
    setSelectedPermissions((prev) => {
      if (prev.includes(screenKey)) {
        return prev.filter((k) => k !== screenKey);
      } else {
        const next = [...prev, screenKey];
        // Ao conceder acesso à tela JSA-AGRO, seleciona Combustível & Herbicidas automaticamente
        if (screenKey === "jsa-agro" && !next.includes("combustivel")) {
          next.push("combustivel");
          toast.info("⛽ Combustível & Herbicidas selecionado automaticamente com JSA-AGRO.");
        }
        return next;
      }
    });
  };

  const handleSelectAllPermissions = () => {
    setSelectedPermissions(SYSTEM_SCREENS.map((s) => s.key));
  };

  const handleClearAllPermissions = () => {
    setSelectedPermissions([...FIXED_SCREEN_KEYS]);
    toast.info("Mantida apenas a opção fixa padrão (Atendimento & Chamados).");
  };

  // Dispara o evento de revogação via localStorage
  const notificarLogoutUsuario = (email) => {
    localStorage.setItem(
      "senha_alterada_evento",
      JSON.stringify({
        email: email,
        timestamp: Date.now(),
      })
    );
  };

  // Função para desconectar usuário
  const handleDisconnectUser = async (user) => {
    if (isMasterAdminAccount(user)) {
      toast.warn("O Administrador Principal (JSA Admin) não pode ser desconectado por terceiros.");
      return;
    }

    const targetEmail = String(user.email || "").toLowerCase().trim();
    const targetUsername = String(user.username || "").toLowerCase().trim();
    const targetName = user.name || user.username || targetEmail;
    const targetId = user.id;

    // 1. Atualiza imediatamente a lista em tela para desconectado
    setUsers((prev) =>
      prev.map((u) => {
        const uEmail = String(u.email || "").toLowerCase().trim();
        const uUser = String(u.username || "").toLowerCase().trim();
        if (
          (targetEmail && uEmail === targetEmail) ||
          (targetUsername && uUser === targetUsername) ||
          (targetId && u.id === targetId)
        ) {
          return {
            ...u,
            isOnline: false,
            lastSeenAt: new Date().toISOString(),
          };
        }
        return u;
      })
    );

    // 2. Limpa dados de presença local
    try {
      if (targetEmail) {
        localStorage.removeItem(`user_presence_${targetEmail}`);
        localStorage.setItem(`user_presence_${targetEmail}`, JSON.stringify({ isOnline: false, lastSeen: Date.now() }));
      }
      if (targetUsername) {
        localStorage.removeItem(`user_presence_${targetUsername}`);
        localStorage.setItem(`user_presence_${targetUsername}`, JSON.stringify({ isOnline: false, lastSeen: Date.now() }));
      }
    } catch { }

    // 3. Atualiza nos arrays locais de usuários
    try {
      const raw = localStorage.getItem("users");
      if (raw) {
        const list = JSON.parse(raw);
        const updatedList = list.map((lu) => {
          const luEmail = String(lu.email || "").toLowerCase().trim();
          const luUser = String(lu.username || "").toLowerCase().trim();
          if (
            (targetEmail && luEmail === targetEmail) ||
            (targetUsername && luUser === targetUsername) ||
            (targetId && lu.id === targetId)
          ) {
            return { ...lu, isOnline: false, lastSeenAt: new Date().toISOString() };
          }
          return lu;
        });
        localStorage.setItem("users", JSON.stringify(updatedList));
      }
    } catch { }

    // 4. Envia para o backend MySQL com force: true
    try {
      await api.post("/auth/logout", {
        email: targetEmail,
        username: targetUsername,
        userId: targetId,
        force: true,
      });
    } catch (e) {
      console.warn("Aviso na API de logout:", e);
    }

    // 5. Notifica abas locais e máquinas remotas
    notificarLogoutUsuario(targetEmail);
    try {
      localStorage.setItem(
        "usuario_desconectado_admin",
        JSON.stringify({
          email: targetEmail,
          username: targetUsername,
          userId: targetId,
          timestamp: Date.now(),
        })
      );
    } catch { }

    window.dispatchEvent(
      new CustomEvent("force_user_logout", {
        detail: { email: targetEmail, username: targetUsername, userId: targetId },
      })
    );
    window.dispatchEvent(new CustomEvent("users_presence_updated"));

    toast.success(`Usuário ${targetName} foi desconectado com sucesso!`);

    await sendTelegramEvent({
      title: "Usuário Desconectado pelo Admin",
      emoji: "🚫",
      lines: [
        `Usuário: ${targetName}`,
        `Login: ${targetUsername || targetEmail}`,
        `Perfil: USER`,
        `Ação: Redirecionamento forçado para tela de login`,
      ],
    });

    setTimeout(() => {
      loadUsers();
    }, 500);
  };

  // Abre Modal de Confirmação para Excluir Usuário
  const handlePromptExcluirUsuario = (user) => {
    if (isMasterAdminAccount(user)) {
      toast.warn("O Administrador Principal (JSA Admin) não pode ser excluído.");
      return;
    }
    setUserParaExcluir(user);
    setShowDeleteUserModal(true);
  };

  // Executa a Exclusão Definitiva do Usuário
  const handleConfirmExcluirUsuario = async () => {
    if (!userParaExcluir) return;
    if (isMasterAdminAccount(userParaExcluir)) {
      toast.warn("O Administrador Principal (JSA Admin) não pode ser excluído.");
      setShowDeleteUserModal(false);
      setUserParaExcluir(null);
      return;
    }

    setIsDeletingUser(true);
    const targetId = userParaExcluir.id;
    const targetEmail = String(userParaExcluir.email || "").toLowerCase().trim();
    const targetUsername = String(userParaExcluir.username || "").toLowerCase().trim();
    const targetName = userParaExcluir.name || userParaExcluir.username || "Usuário";

    try {
      // 1. Tenta excluir no backend via API se houver targetId
      if (targetId) {
        try {
          await api.delete(`/users/${targetId}`);
        } catch (apiErr) {
          console.warn("Aviso ao excluir via API:", apiErr);
        }
      }

      // 2. Remove do localStorage (users e auth_users)
      try {
        const raw = localStorage.getItem("users");
        if (raw) {
          const list = JSON.parse(raw);
          const updated = list.filter((u) => {
            if (targetId && u.id && String(u.id) === String(targetId)) return false;
            if (targetEmail && u.email && String(u.email).toLowerCase() === targetEmail) return false;
            if (targetUsername && u.username && String(u.username).toLowerCase() === targetUsername) return false;
            return true;
          });
          localStorage.setItem("users", JSON.stringify(updated));
        }
      } catch { }

      try {
        const rawAuth = localStorage.getItem("auth_users");
        if (rawAuth) {
          const list = JSON.parse(rawAuth);
          const updated = list.filter((u) => {
            if (targetId && u.id && String(u.id) === String(targetId)) return false;
            if (targetEmail && u.email && String(u.email).toLowerCase() === targetEmail) return false;
            if (targetUsername && u.username && String(u.username).toLowerCase() === targetUsername) return false;
            return true;
          });
          localStorage.setItem("auth_users", JSON.stringify(updated));
        }
      } catch { }

      // 3. Remove de qualquer salão vinculado
      try {
        const saloes = listarCatalogoSaloes();
        saloes.forEach((s) => {
          removerUsuarioDoSalao(s.id, targetUsername || targetEmail || targetId);
        });
      } catch { }

      // 4. Limpa dados de presença local
      try {
        if (targetEmail) localStorage.removeItem(`user_presence_${targetEmail}`);
        if (targetUsername) localStorage.removeItem(`user_presence_${targetUsername}`);
      } catch { }

      // 5. Atualiza o estado da lista em tela imediatamente
      setUsers((prev) =>
        prev.filter((u) => {
          if (targetId && u.id && String(u.id) === String(targetId)) return false;
          if (targetEmail && u.email && String(u.email).toLowerCase() === targetEmail) return false;
          if (targetUsername && u.username && String(u.username).toLowerCase() === targetUsername) return false;
          return true;
        })
      );

      // Notifica no Telegram
      sendTelegramEvent({
        title: "Usuário Excluído pelo Admin",
        emoji: "🗑️",
        lines: [
          `Usuário: ${targetName}`,
          `Login: ${targetUsername || targetEmail}`,
          `Ação: Usuário excluído permanentemente do sistema`,
        ],
      });

      toast.success(`🗑️ Colaborador "${targetName}" excluído com sucesso!`);
      setShowDeleteUserModal(false);
      setUserParaExcluir(null);

      setTimeout(() => {
        loadUsers();
      }, 300);
    } catch (err) {
      toast.error("Erro ao excluir usuário: " + (err.message || "Tente novamente."));
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Abre o Modal Customizado do Sistema para Desconexão Geral
  const handleDisconnectAllUsers = () => {
    setShowDisconnectAllModal(true);
  };

  // Executa a Desconexão Geral após confirmação no Modal do Sistema
  const handleConfirmDisconnectAll = async () => {
    setIsDisconnectingAll(true);
    try {
      // 1. Atualiza imediatamente a lista em tela para desconectados (exceto Master Admin)
      setUsers((prev) =>
        prev.map((u) => {
          if (isMasterAdminAccount(u)) return u;
          return {
            ...u,
            isOnline: false,
            lastSeenAt: new Date().toISOString(),
          };
        })
      );

      // 2. Limpa dados de presença local dos usuários
      try {
        const raw = localStorage.getItem("users");
        if (raw) {
          const list = JSON.parse(raw);
          const updated = list.map((lu) => {
            const emailKey = String(lu.email || "").toLowerCase().trim();
            if (emailKey !== "jsa@jsa.com" && emailKey !== "josafa.santos.jss@gmail.com") {
              try {
                localStorage.removeItem(`user_presence_${emailKey}`);
                localStorage.setItem(`user_presence_${emailKey}`, JSON.stringify({ isOnline: false, lastSeen: Date.now() }));
              } catch { }
              return { ...lu, isOnline: false, lastSeenAt: new Date().toISOString() };
            }
            return lu;
          });
          localStorage.setItem("users", JSON.stringify(updated));
        }
      } catch { }

      // 3. Executa a requisição no Backend MySQL para forçar logout de todos
      try {
        await api.post("/auth/disconnect-all");
      } catch (e) {
        console.warn("Aviso na API de disconnect-all:", e);
      }

      // 4. Notifica as outras abas e conexões em tempo real
      localStorage.setItem(
        "desconectar_todos_usuarios_evento",
        JSON.stringify({
          timestamp: Date.now(),
        })
      );

      window.dispatchEvent(
        new CustomEvent("force_user_logout", {
          detail: { all: true },
        })
      );
      window.dispatchEvent(new CustomEvent("users_presence_updated"));

      toast.success("✅ Todos os usuários foram desconectados com sucesso!");

      await sendTelegramEvent({
        title: "Desconexão Geral de Usuários",
        emoji: "🚨",
        lines: [
          "Ação: Desconectar TODOS os usuários",
          "Executado por: JSA Admin",
          "Status: Todos os operadores desconectados e enviados para o login",
        ],
      });

      setShowDisconnectAllModal(false);
      setTimeout(() => {
        loadUsers();
      }, 500);
    } catch (err) {
      console.error("Erro ao desconectar todos:", err);
      toast.error("Erro ao desconectar todos os usuários.");
    } finally {
      setIsDisconnectingAll(false);
    }
  };

  // Envio de Relatório Completo de Usuários e Credenciais para o Telegram (Exclusivo Admin)
  const handleEnviarRelatorioTelegram = async () => {
    const currentLogged = getUser();
    if (!currentLogged || !isMasterAdminAccount(currentLogged)) {
      toast.error("Acesso restrito: apenas o Administrador Principal pode emitir este relatório.");
      return;
    }

    if (!users || users.length === 0) {
      toast.warn("Nenhum usuário cadastrado para gerar o relatório.");
      return;
    }

    toast.info("Enviando relatório completo de usuários para o Telegram...");

    const linhasRelatorio = [
      `📊 <b>RESUMO GERAL DO SISTEMA</b>`,
      `Total Cadastrados: <b>${totalCadastrados}</b>`,
      `🟢 Online Agora: <b>${totalOnline}</b>`,
      `⚪ Desconectados: <b>${totalOffline}</b>`,
      `📅 Data/Hora: <b>${new Date().toLocaleString("pt-BR")}</b>`,
      `------------------------------------------`,
      `👥 <b>RELAÇÃO DE USUÁRIOS & CREDENCIAIS</b>`,
    ];

    users.forEach((u, index) => {
      const isOnline = Boolean(u.isOnline || u.is_currently_online || u.online);
      const userLogin = u.username || `${u.name?.toLowerCase().replace(/\s+/g, "") || "usuario"}.${u.surname?.toLowerCase().replace(/\s+/g, "") || ""}`;
      const statusIcon = isOnline ? "🟢 [ONLINE]" : "⚪ [OFFLINE]";
      const senhaInfo = u.password || u.senha || "(Criptografada / Não exposta)";

      linhasRelatorio.push(
        `\n<b>#${index + 1} - ${u.name || "Sem Nome"} ${u.surname || ""}</b>`,
        `  • <b>Login:</b> <code>${userLogin}</code>`,
        `  • <b>E-mail:</b> ${u.email || "-"}`,
        `  • <b>Senha:</b> <code>${senhaInfo}</code>`,
        `  • <b>Perfil:</b> ${isMasterAdminAccount(u) ? "👑 ADMIN (Master)" : "👤 USUÁRIO"}`,
        `  • <b>Status:</b> ${statusIcon}`,
        `  • <b>WhatsApp:</b> ${u.whatsapp || "-"}`
      );
    });

    try {
      await sendTelegramEvent({
        title: "Relatório de Usuários & Credenciais (Exclusivo Admin)",
        emoji: "🔐",
        screen: "Admin Usuários",
        lines: linhasRelatorio,
      });

      toast.success("Relatório com todos os usuários e credenciais enviado para o Telegram!");
    } catch (err) {
      console.error("Erro ao enviar relatório para o Telegram:", err);
      toast.error("Erro ao enviar relatório para o Telegram.");
    }
  };

  // Gerar Senha Aleatória no Campo
  const handleGenerateRandomPassword = () => {
    if (!selectedUser) return;
    const res = resetPasswordRandom(selectedUser.email, selectedUser.username, selectedUser.name);
    if (res && res.newPassword) {
      setManualPassword(res.newPassword);
      toast.success(`Nova senha gerada: ${res.newPassword}`);
      setFeedbackMsg({
        text: `Nova senha gerada: ${res.newPassword}`,
        type: "success",
      });
    }
  };

  // Salvar Todas as Alterações do Modal de Edição (com trava anti-clique duplo)
  const handleSaveAll = async () => {
    if (!selectedUser || isSavingUser) return;
    setIsSavingUser(true);
    let changesMade = [];

    const targetEmail = selectedUser.email;
    const targetId = selectedUser.id;
    const isMasterAdmin = isMasterAdminAccount(selectedUser);
    const isRoleAdmin = editRole === "ADMIN" || isMasterAdmin;
    const validKeys = SYSTEM_SCREENS.map((s) => s.key);

    const sanitizedSelected = selectedPermissions
      .map(normalizePermissionKey)
      .filter((k) => validKeys.includes(k));

    const finalPermissions = isMasterAdmin
      ? ["*"]
      : Array.from(new Set([...sanitizedSelected, ...FIXED_SCREEN_KEYS]));

    const totalTelasLiberadas = finalPermissions.includes("*")
      ? SYSTEM_SCREENS.length
      : finalPermissions.length;

    try {
      const payload = {
        id: targetId,
        name: selectedUser.name,
        surname: selectedUser.surname || null,
        username: selectedUser.username || null,
        email: targetEmail,
        role: isRoleAdmin ? "admin" : "user",
        filial: editFilial || "Filial 1",
        permissions: finalPermissions,
        status: editAtivo ? "ativo" : "inativo",
        ativo: editAtivo,
        blocked: !editAtivo,
      };
      if (manualPassword.trim()) {
        payload.password = manualPassword.trim();
        payload.must_change_password = 0;
      }
      if (editAvatar !== undefined) {
        payload.avatar = editAvatar;
      }

      await api.put(`/users/${targetId || targetEmail || selectedUser.username || selectedUser.name}`, {
        ...payload,
        email: targetEmail,
      });

      if (manualPassword.trim()) {
        try {
          await api.post("/auth/reset-password", {
            id: targetId,
            email: targetEmail,
            username: selectedUser.username,
            name: selectedUser.name,
            password: manualPassword.trim(),
          });
        } catch (pwErr) {
          console.warn("Aviso ao sincronizar senha no reset-password:", pwErr);
        }
      }
    } catch (apiErr) {
      console.warn("Aviso ao salvar usuário via API:", apiErr);
    }

    // 1. Atualizar Permissões e Filial no auth
    updateUserRole(targetId, isRoleAdmin ? ROLES.ADMIN : ROLES.USER, targetEmail);
    updateUserPermissions(targetId, finalPermissions, targetEmail);

    try {
      const rawUsers = localStorage.getItem("users");
      if (rawUsers) {
        const list = JSON.parse(rawUsers);
        const updated = list.map((u) => {
          const matchId = targetId && String(u.id) === String(targetId);
          const matchEmail = targetEmail && String(u.email || "").toLowerCase() === String(targetEmail).toLowerCase();
          const matchUser = selectedUser.username && String(u.username || "").toLowerCase() === String(selectedUser.username).toLowerCase();
          const matchName = selectedUser.name && String(u.name || "").toLowerCase() === String(selectedUser.name).toLowerCase();

          if (matchId || matchEmail || matchUser || matchName) {
            const updatedUser = {
              ...u,
              permissions: finalPermissions,
              role: isRoleAdmin ? "admin" : "user",
              filial: editFilial || "Filial 1",
              avatar: editAvatar !== undefined ? editAvatar : u.avatar,
              foto: editAvatar !== undefined ? editAvatar : u.foto,
              status: editAtivo ? "ativo" : "inativo",
              ativo: editAtivo,
              blocked: !editAtivo,
            };
            if (manualPassword.trim()) {
              updatedUser.password = manualPassword.trim();
              updatedUser.senha = manualPassword.trim();
              updatedUser.mustChangePassword = false;
              updatedUser.must_change_password = false;
            }
            return updatedUser;
          }
          return u;
        });
        localStorage.setItem("users", JSON.stringify(updated));
        localStorage.setItem("auth_users", JSON.stringify(updated));
      }

      const curr = getUser();
      if (
        curr &&
        ((targetEmail && String(curr.email || "").toLowerCase() === String(targetEmail).toLowerCase()) ||
          (targetId && String(curr.id) === String(targetId)))
      ) {
        const updatedCurr = {
          ...curr,
          permissions: finalPermissions,
          role: isRoleAdmin ? "admin" : "user",
          filial: editFilial || "Filial 1",
          status: editAtivo ? "ativo" : "inativo",
          ativo: editAtivo,
          blocked: !editAtivo,
        };
        if (manualPassword.trim()) {
          updatedCurr.password = manualPassword.trim();
          updatedCurr.senha = manualPassword.trim();
          updatedCurr.mustChangePassword = false;
          updatedCurr.must_change_password = false;
        }
        if (editAvatar !== undefined) {
          updatedCurr.avatar = editAvatar;
          updatedCurr.foto = editAvatar;
        }
        localStorage.setItem("auth_user", JSON.stringify(updatedCurr));
        localStorage.setItem("user", JSON.stringify(updatedCurr));
        localStorage.setItem("currentUser", JSON.stringify(updatedCurr));
      }
    } catch { }

    // Atualiza imediatamente a lista em tela
    setUsers((prev) =>
      prev.map((u) => {
        const matchId = targetId && String(u.id) === String(targetId);
        const matchEmail = targetEmail && String(u.email || "").toLowerCase() === String(targetEmail).toLowerCase();
        const matchUser = selectedUser.username && String(u.username || "").toLowerCase() === String(selectedUser.username).toLowerCase();
        const matchName = selectedUser.name && String(u.name || "").toLowerCase() === String(selectedUser.name).toLowerCase();

        if (matchId || matchEmail || matchUser || matchName) {
          const updatedUser = {
            ...u,
            permissions: finalPermissions,
            role: isRoleAdmin ? "admin" : "user",
            filial: editFilial || "Filial 1",
            avatar: editAvatar !== undefined ? editAvatar : u.avatar,
            foto: editAvatar !== undefined ? editAvatar : u.foto,
            status: editAtivo ? "ativo" : "inativo",
            ativo: editAtivo,
            blocked: !editAtivo,
          };
          if (manualPassword.trim()) {
            updatedUser.password = manualPassword.trim();
            updatedUser.senha = manualPassword.trim();
            updatedUser.mustChangePassword = false;
            updatedUser.must_change_password = false;
          }
          return updatedUser;
        }
        return u;
      })
    );

    changesMade.push(`Perfil: ${isRoleAdmin ? "ADMIN" : "USER"}`);
    changesMade.push(`Filial: ${editFilial || "Filial 1"}`);
    changesMade.push(`Telas: ${finalPermissions.includes("*") ? "Todas" : `${totalTelasLiberadas} ${totalTelasLiberadas === 1 ? 'liberada' : 'liberadas'}`}`);

    const userName = selectedUser.name || selectedUser.username || "Usuário";
    if (!editAtivo) {
      toast.warn(`${userName} bloqueado ou Inativo!`, {
        toastId: `user-blocked-toast-${selectedUser.id || selectedUser.email}`,
      });
      changesMade.push("Status: Inativo (Bloqueado)");
      try {
        notificarLogoutUsuario(selectedUser.email, "Usuário inativado pelo Administrador");
      } catch { }
    } else {
      changesMade.push("Status: Ativo (Liberado)");
    }

    // Verificação de alteração de filial: desconecta o usuário caso a filial seja alterada pelo Admin
    const oldFilial = String(selectedUser.filial || "Filial 1").trim();
    const newFilial = String(editFilial || "Filial 1").trim();
    const filialMudou = oldFilial.toLowerCase() !== newFilial.toLowerCase();

    if (filialMudou && !isMasterAdmin) {
      changesMade.push(`Filial alterada: ${oldFilial} ➔ ${newFilial} (Desconectado para atualização)`);

      // 1. Notifica o backend MySQL para forçar logout imediato (force_disconnect = 1)
      try {
        api.post("/auth/logout", {
          email: targetEmail,
          username: selectedUser.username,
          userId: targetId,
          force: true,
          motivo: `Filial alterada de ${oldFilial} para ${newFilial}. Conecte-se novamente para atualizar suas atividades.`,
        }).catch(() => { });
      } catch { }

      // 2. Dispara evento via localStorage para abas locais e remotas
      notificarLogoutUsuario(selectedUser.email);
      try {
        localStorage.setItem(
          "usuario_desconectado_admin",
          JSON.stringify({
            email: targetEmail,
            username: selectedUser.username,
            userId: targetId,
            filialMudou: true,
            novaFilial: newFilial,
            motivo: `Sua filial de atuação foi alterada para ${newFilial} pela administração. Por favor, conecte-se novamente para atualizar suas atividades.`,
            timestamp: Date.now(),
          })
        );
      } catch { }

      // 3. Dispara evento customizado na mesma janela/aba
      window.dispatchEvent(
        new CustomEvent("force_user_logout", {
          detail: {
            email: targetEmail,
            username: selectedUser.username,
            userId: targetId,
            motivo: `Sua filial foi alterada para ${newFilial}. Conecte-se novamente para atualizar suas atividades.`,
          },
        })
      );

      // 4. Se o usuário editado for o próprio usuário logado nesta aba
      const curr = getUser();
      const matchCurr =
        curr &&
        ((targetEmail && String(curr.email || "").toLowerCase() === String(targetEmail).toLowerCase()) ||
          (targetId && String(curr.id) === String(targetId)));
      if (matchCurr) {
        toast.info(
          `Sua filial foi alterada para ${newFilial}. Desconectando para atualizar suas atividades...`,
          { autoClose: 2500 }
        );
        setTimeout(() => {
          clearUser();
          window.location.href = "/login";
        }, 1500);
      } else {
        toast.info(
          `🏢 A filial de ${userName} foi alterada para ${newFilial}. O usuário foi desconectado e deverá realizar login novamente para atualizar suas atividades.`,
          { autoClose: 4000 }
        );
      }
    }

    // 2. Atualizar Avatar na lista de usuários
    if (editAvatar !== undefined) {
      try {
        window.dispatchEvent(
          new CustomEvent("profile_avatar_updated", {
            detail: { email: targetEmail, avatar: editAvatar },
          })
        );
        changesMade.push("Foto atualizada");
      } catch { }
    }

    // 3. Atualizar Senha se preenchida/gerada
    if (manualPassword.trim()) {
      updateUserPassword(targetId, manualPassword.trim(), targetEmail, selectedUser.username, selectedUser.name);
      changesMade.push("Senha atualizada");
      notificarLogoutUsuario(selectedUser.email);
    }

    // 4. Verificação de concessão ou remoção de acesso / permissões:
    // Toda vez que conceder acesso a um usuário ou remover o acesso, desconecte-o, fazendo com que o mesmo tenha que realizar login novamente, já com a atualização aplicada.
    const finalPermsEffective = finalPermissions.includes("*") ? validKeys : finalPermissions;
    const initialPermsEffective = (initialPermissions || []).includes("*") ? validKeys : (initialPermissions || []);
    const novasPermissoesKeys = finalPermsEffective.filter(
      (k) => !initialPermsEffective.includes(k)
    );
    const removidasPermissoesKeys = initialPermsEffective.filter(
      (k) => !finalPermsEffective.includes(k)
    );
    const permissoesMudaram = novasPermissoesKeys.length > 0 || removidasPermissoesKeys.length > 0;
    const roleMudou = String(selectedUser.role || "USER").toUpperCase() !== String(editRole || "USER").toUpperCase();
    const oldStatusAtivo = selectedUser.status !== "inativo" && selectedUser.ativo !== false && !selectedUser.blocked;
    const statusMudou = Boolean(oldStatusAtivo) !== Boolean(editAtivo);

    const acessoAlterado = (permissoesMudaram || roleMudou || statusMudou) && !isMasterAdmin;

    if (acessoAlterado && !filialMudou) {
      let motivoDesconexao = "Suas permissões de acesso foram atualizadas pela administração. Por favor, conecte-se novamente com as alterações aplicadas.";
      if (novasPermissoesKeys.length > 0 && removidasPermissoesKeys.length === 0) {
        motivoDesconexao = "Novos acessos foram concedidos à sua conta pela administração. Conecte-se novamente para acessar as novas telas.";
        changesMade.push(`Acessos concedidos: +${novasPermissoesKeys.length} telas (Desconectado para atualização)`);
      } else if (removidasPermissoesKeys.length > 0 && novasPermissoesKeys.length === 0) {
        motivoDesconexao = "Acessos foram revogados pela administração. Conecte-se novamente para atualizar suas permissões.";
        changesMade.push(`Acessos removidos: -${removidasPermissoesKeys.length} telas (Desconectado para atualização)`);
      } else if (permissoesMudaram) {
        motivoDesconexao = "Suas permissões de acesso a módulos foram alteradas pela administração. Conecte-se novamente para aplicar as novas permissões.";
        changesMade.push("Acessos reconfigurados (Desconectado para atualização)");
      } else if (roleMudou) {
        motivoDesconexao = `Seu perfil foi alterado para ${isRoleAdmin ? "ADMIN" : "USER"}. Conecte-se novamente para atualizar seus privilégios.`;
        changesMade.push(`Perfil alterado: ${selectedUser.role || 'USER'} ➔ ${isRoleAdmin ? "ADMIN" : "USER"} (Desconectado)`);
      } else if (statusMudou) {
        motivoDesconexao = editAtivo ? "Seu usuário foi ativado. Conecte-se para iniciar." : "Seu usuário foi inativado pela administração.";
        changesMade.push(`Status alterado para ${editAtivo ? 'Ativo' : 'Inativo'} (Desconectado)`);
      }

      // 1. Notifica o backend MySQL para forçar logout imediato (force_disconnect = 1)
      try {
        api.post("/auth/logout", {
          email: targetEmail,
          username: selectedUser.username,
          userId: targetId,
          force: true,
          motivo: motivoDesconexao,
        }).catch(() => { });
      } catch { }

      // 2. Dispara evento via localStorage para abas locais e remotas
      notificarLogoutUsuario(selectedUser.email);
      try {
        localStorage.setItem(
          "usuario_desconectado_admin",
          JSON.stringify({
            email: targetEmail,
            username: selectedUser.username,
            userId: targetId,
            acessoAlterado: true,
            motivo: motivoDesconexao,
            timestamp: Date.now(),
          })
        );
        localStorage.setItem(
          "permissoes_alteradas_evento",
          JSON.stringify({
            email: targetEmail,
            username: selectedUser.username,
            userId: targetId,
            permissions: finalPermissions,
            timestamp: Date.now(),
          })
        );
      } catch { }

      // 3. Dispara evento customizado na mesma janela/aba
      window.dispatchEvent(
        new CustomEvent("force_user_logout", {
          detail: {
            email: targetEmail,
            username: selectedUser.username,
            userId: targetId,
            motivo: motivoDesconexao,
          },
        })
      );
      window.dispatchEvent(new CustomEvent("users_presence_updated"));

      // 4. Se o usuário editado for o próprio usuário logado nesta aba
      const curr = getUser();
      const matchCurr =
        curr &&
        ((targetEmail && String(curr.email || "").toLowerCase() === String(targetEmail).toLowerCase()) ||
          (targetId && String(curr.id) === String(targetId)));
      if (matchCurr) {
        toast.info(
          `Seus acessos foram atualizados. Desconectando para aplicar as permissões...`,
          { autoClose: 2500 }
        );
        setTimeout(() => {
          clearUser();
          window.location.href = "/login";
        }, 1500);
      } else {
        toast.info(
          `🔒 Os acessos de ${userName} foram alterados. O usuário foi desconectado e deverá realizar login novamente para aplicar os novos acessos.`,
          { autoClose: 4000 }
        );
      }
    }

    const nomesNovasTelas = novasPermissoesKeys
      .map((k) => {
        const sc = SYSTEM_SCREENS.find((s) => s.key === k);
        return sc ? sc.label : k;
      })
      .filter(Boolean);

    // 5. Envio de notificações automáticas via Bot do WhatsApp (Senha e/ou Novos Acessos)
    let telDestino = selectedUser.whatsapp || selectedUser.telefone || "";
    if (!telDestino) {
      try {
        const rawStorage = localStorage.getItem("users") || localStorage.getItem("auth_users");
        if (rawStorage) {
          const list = JSON.parse(rawStorage);
          const found = list.find(
            (u) =>
              (targetId && String(u.id) === String(targetId)) ||
              (targetEmail && String(u.email || "").toLowerCase() === String(targetEmail).toLowerCase()) ||
              (selectedUser.username && String(u.username || "").toLowerCase() === String(selectedUser.username).toLowerCase())
          );
          if (found && (found.whatsapp || found.telefone)) {
            telDestino = found.whatsapp || found.telefone;
          }
        }
      } catch (_) { }
    }

    if (!telDestino && (targetId || targetEmail || selectedUser.username)) {
      try {
        const res = await api.get(`/users/${targetId || targetEmail || selectedUser.username}`);
        if (res?.data?.whatsapp || res?.data?.telefone) {
          telDestino = res.data.whatsapp || res.data.telefone;
        }
      } catch (_) { }
    }

    if (telDestino) {
      const digitsOnly = String(telDestino).replace(/\D/g, "");
      if (digitsOnly.length >= 10) {
        const numeroNormalizado = normalizarTelefoneKey(digitsOnly);

        // Caso 1: Troca de senha realizada pelo ADMIN
        if (manualPassword.trim()) {
          const emailLogin = selectedUser.email || targetEmail || selectedUser.username;
          const msgSenha =
            `Olá ${userName}, tudo bem?
Sua senha de acesso ao sistema JSA Soluções Tecnológicas foi alterada pelo Administrador.

👤 Usuário / Login: ${emailLogin}
🔑 Nova Senha: ${manualPassword.trim()}

Por favor, utilize sua nova senha no seu próximo login.
A JSA Soluções Tecnológicas agradece a preferencia, tenha um excelente trabalho! 🚀`;

          try {
            await enviarMensagemWhatsAppReal(numeroNormalizado, msgSenha);
            try {
              registrarMensagemEnviadaBot(
                numeroNormalizado,
                msgSenha,
                {
                  nome: userName,
                  origem: "troca_senha_admin",
                  dispararReal: false,
                },
                false
              );
            } catch (_) { }
            changesMade.push("WhatsApp com nova senha enviado");
          } catch (errZap) {
            console.warn("[AdminUsers] Falha ao enviar WhatsApp com nova senha:", errZap.message);
          }
        }

        // Caso 2: ADMIN cede mais acesso a telas
        if (nomesNovasTelas.length > 0) {
          const telasTexto = nomesNovasTelas.length === 1
            ? `"${nomesNovasTelas[0]}"`
            : nomesNovasTelas.map((t) => `"${t}"`).join(", ");

          const msgAcesso =
            `Parabens ${userName}, agora voce tem acesso a ${telasTexto}.
A JSA Soluções Tecnológicas agradece a preferencia, tenha um excelente trabalho! 🚀`;

          try {
            await enviarMensagemWhatsAppReal(numeroNormalizado, msgAcesso);
            try {
              registrarMensagemEnviadaBot(
                numeroNormalizado,
                msgAcesso,
                {
                  nome: userName,
                  origem: "novos_acessos_admin",
                  dispararReal: false,
                },
                false
              );
            } catch (_) { }
            changesMade.push("WhatsApp com novos acessos enviado");
          } catch (errZap) {
            console.warn("[AdminUsers] Falha ao enviar WhatsApp com novos acessos:", errZap.message);
          }
        }
      }
    }

    await sendTelegramEvent({
      title: "Permissões e Filial de Usuário Atualizadas",
      emoji: "🛡️",
      lines: [
        `Usuário: ${selectedUser.name}`,
        `Email: ${selectedUser.email}`,
        `Perfil: ${isMasterAdmin ? "ADMIN" : "USER"}`,
        `Status: ${editAtivo ? "Ativo (Liberado)" : "Inativo (Bloqueado)"}`,
        `Filial: ${editFilial || "Filial 1"}`,
        `Telas Liberadas: ${finalPermissions.includes("*") ? "Todas (*)" : finalPermissions.join(", ")}`,
      ],
    });

    try {
      logEvent({
        modulo: "Usuários & Permissões",
        tela: "Gestão de Usuários",
        acao: "Configuração / Permissão",
        title: `Alteração de Usuário: ${selectedUser.name}`,
        descricao: `Usuário ${selectedUser.name} (${selectedUser.email}) atualizado. Modificações: ${changesMade.join(", ")} (Perfil: ${isMasterAdmin ? "ADMIN" : "USER"}, Filial: ${editFilial || "Filial 1"}).`,
        details: {
          usuarioAlvo: selectedUser.email,
          perfil: isMasterAdmin ? "ADMIN" : "USER",
          filial: editFilial || "Filial 1",
          mudancas: changesMade,
          permissoes: finalPermissions,
        },
        filial: editFilial || "Filial 1",
      });
    } catch (_) { }

    toast.success(`Alterações salvas com sucesso! (${changesMade.join(" | ")})`);
    setFeedbackMsg({
      text: `Alterações salvas com sucesso! (${changesMade.join(" | ")})`,
      type: "success",
    });
    loadUsers();
    setTimeout(() => {
      setSelectedUser(null);
      setIsSavingUser(false);
    }, 1200);
  };

  // Cadastro de Novo Usuário pelo Admin
  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    const { nomeCompleto, cpf = "", dataNascimento = "", email, whatsapp, senha, confirmarSenha } = newUserData;

    if (
      !nomeCompleto?.trim() ||
      !email?.trim() ||
      !whatsapp?.trim() ||
      !senha ||
      !confirmarSenha
    ) {
      toast.warn("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    const partesNome = nomeCompleto.trim().split(/\s+/).filter(Boolean);
    if (partesNome.length === 0) {
      toast.warn("Por favor, informe o Nome do usuário.");
      return;
    }

    // CPF é opcional no cadastro feito pelo Admin
    const cleanCpfDigits = String(cpf || "").replace(/\D/g, "");
    if (cleanCpfDigits.length > 0 && !validarCPF(cpf)) {
      toast.error("CPF informado é inválido. Verifique os números digitados ou deixe em branco.");
      return;
    }

    if (senha !== confirmarSenha) {
      toast.error("As senhas digitadas não coincidem.");
      return;
    }

    if (senha.length < 3) {
      toast.warn("A senha deve ter no mínimo 3 caracteres.");
      return;
    }

    setIsCreating(true);
    const targetEmail = email.trim().toLowerCase();
    const targetNome = nomeCompleto.trim();
    const targetSurname = partesNome.length > 1 ? partesNome.slice(1).join(" ") : "";
    const targetUsername = (newUserData.username?.trim() || gerarUsername(targetNome)).toLowerCase().replace(/\s+/g, ".");
    const targetCpf = cpf ? String(cpf).trim() : "";
    const targetWhatsapp = whatsapp.trim();
    const targetFilial = newUserData.filial || "Filial 1";
    const isRhFilial = targetFilial === "RH" || String(targetFilial).toLowerCase().includes("recursos");
    const defaultPerms = isRhFilial
      ? [...new Set([...FIXED_SCREEN_KEYS, "recursos-humanos"])]
      : [...FIXED_SCREEN_KEYS];

    try {
      try {
        await api.post("/users", {
          name: targetNome,
          surname: targetSurname,
          username: targetUsername,
          email: targetEmail,
          password: senha,
          whatsapp: targetWhatsapp,
          telefone: targetCpf,
          role: "user",
          filial: targetFilial,
          permissions: defaultPerms,
        });
      } catch (apiErr) {
        if (apiErr.response && apiErr.response.status === 409) {
          toast.error(apiErr.response.data?.error || "Este usuário ou e-mail já está cadastrado!");
          setIsCreating(false);
          return;
        }
        console.warn("Aviso ao salvar usuário via API:", apiErr);
      }

      // Salva no localStorage (users e auth_users)
      const raw = localStorage.getItem("users");
      const usersList = raw ? JSON.parse(raw) : [];
      const newUserObj = {
        id: Date.now(),
        name: targetNome,
        nome: targetNome,
        surname: targetSurname,
        username: targetUsername,
        cpf: targetCpf,
        documento: targetCpf,
        dataNascimento,
        email: targetEmail,
        whatsapp: targetWhatsapp,
        filial: targetFilial,
        password: senha,
        role: ROLES.USER,
        permissions: defaultPerms,
        isOnline: false,
        createdAt: new Date().toISOString(),
      };

      const semEsse = usersList.filter((u) => {
        const uEmail = String(u.email || "").toLowerCase();
        const uUser = String(u.username || "").toLowerCase();
        return uEmail !== targetEmail && uUser !== targetUsername;
      });
      semEsse.push(newUserObj);
      localStorage.setItem("users", JSON.stringify(semEsse));
      try {
        localStorage.setItem("auth_users", JSON.stringify(semEsse));
      } catch { }

      try {
        await sendTelegramEvent({
          title: "Novo Usuário Cadastrado pelo Admin",
          emoji: "👤",
          screen: "Admin / Usuários",
          lines: [
            `Nome: ${targetNome}`,
            `Username: ${targetUsername}`,
            `CPF: ${targetCpf || "Não informado"}`,
            `E-mail: ${targetEmail}`,
            `WhatsApp: ${targetWhatsapp}`,
            `Filial: ${targetFilial}`,
            `Perfil: USUÁRIO`,
            `Telas Liberadas: ${defaultPerms.join(", ")}`,
          ],
        });
      } catch (tgErr) {
        console.warn("Aviso Telegram:", tgErr);
      }

      // Envia credenciais e telas liberadas para o WhatsApp do novo usuário
      if (targetWhatsapp) {
        const cleanDigits = String(targetWhatsapp).replace(/\D/g, "");
        if (cleanDigits.length >= 10) {
          const numNorm = normalizarTelefoneKey(cleanDigits);
          const nomesTelasIniciais = defaultPerms
            .map((k) => {
              const sc = SYSTEM_SCREENS.find((s) => s.key === k);
              return sc ? sc.label : k;
            })
            .filter(Boolean);

          const telasTexto = nomesTelasIniciais.length === 1
            ? `"${nomesTelasIniciais[0]}"`
            : nomesTelasIniciais.map((t) => `"${t}"`).join(", ");

          const msgCriacao =
            `Olá ${targetNome}, tudo bem?
Seu cadastro no sistema JSA Soluções Tecnológicas foi criado com sucesso pelo Administrador!

👤 Usuário / Login: ${targetEmail || targetUsername}
🔑 Senha Inicial: ${senha}

Parabens ${targetNome}, agora voce tem acesso a ${telasTexto}.
A JSA Soluções Tecnológicas agradece a preferencia, tenha um excelente trabalho! 🚀`;

          try {
            await enviarMensagemWhatsAppReal(numNorm, msgCriacao);
            try {
              registrarMensagemEnviadaBot(
                numNorm,
                msgCriacao,
                {
                  nome: targetNome,
                  origem: "novo_usuario_admin",
                  dispararReal: false,
                },
                false
              );
            } catch (_) { }
          } catch (zapErr) {
            console.warn("[AdminUsers] Falha ao enviar WhatsApp de novo usuário:", zapErr.message);
          }
        }
      }

      toast.success(`Usuário ${targetNome} cadastrado com sucesso!`);
      setShowCreateModal(false);
      setNewUserData({
        nomeCompleto: "",
        username: "",
        cpf: "",
        dataNascimento: "",
        email: "",
        whatsapp: "",
        filial: "Filial 1",
        senha: "",
        confirmarSenha: "",
      });
      await loadUsers();
    } catch (err) {
      console.error("Erro no cadastro:", err);
      toast.error("Erro ao cadastrar usuário. Tente novamente.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleGerarFaturaManual = async (targetUser) => {
    if (!targetUser) return;
    try {
      const filialUser = targetUser.filial || "Filial 1";
      const isAdmin = targetUser.role === "admin" || targetUser.role === "ADMIN";
      const isFilialParticular = filialUser === "Filial Particular";

      // Verifica se o usuário pertence a algum Salão de Beleza cadastrado
      const saloes = listarCatalogoSaloes();
      const salaoVinculado = saloes.find((s) =>
        s.usuariosVinculados?.some((u) => {
          const uStr = String(u || "").toLowerCase();
          return (
            uStr === String(targetUser.id || "").toLowerCase() ||
            uStr === String(targetUser.username || "").toLowerCase() ||
            uStr === String(targetUser.email || "").toLowerCase()
          );
        })
      );

      // Se o usuário pertencer a um Salão de Beleza, abre o modal de fatura do Salão
      if (salaoVinculado) {
        setSalaoParaFatura(salaoVinculado);
        return;
      }

      // Abre o modal completo para o Admin gerar, editar valor/data ou cancelar faturas deste usuário
      setUsuarioParaFaturas(targetUser);
    } catch (err) {
      console.error("Erro ao abrir gerenciador de faturas:", err);
      toast.error("Erro ao abrir faturas do usuário.");
    }
  };

  const totalCadastrados = users.length;
  const totalOnline = users.filter((u) => Boolean(u.isOnline || u.is_currently_online || u.online)).length;
  const totalOffline = Math.max(0, totalCadastrados - totalOnline);

  return (
    <div className="admin-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Header */}
      <div className="admin-header">
        <div>
          <h1 className="admin-title">👥 Usuários & Gerenciador de Telas</h1>
          <p className="admin-subtitle">
            Painel exclusivo do <strong>JSA Admin</strong> para liberação de módulos e monitoramento de presença em tempo real.
          </p>
        </div>
      </div>

      {/* Painel de Estatísticas em Tempo Real (Total, Online, Offline) */}
      <div className="users-stats-bar">
        <div className="stat-chip total">
          <span className="stat-icon">👥</span>
          <div className="stat-info">
            <span className="stat-label">Cadastrados</span>
            <span className="stat-value">{totalCadastrados}</span>
          </div>
        </div>

        <div className="stat-chip online">
          <span className="stat-icon">🟢</span>
          <div className="stat-info">
            <span className="stat-label">Conectados (Online)</span>
            <span className="stat-value" style={{ color: "#4ade80" }}>{totalOnline}</span>
          </div>
        </div>

        <div className="stat-chip offline">
          <span className="stat-icon">⚪</span>
          <div className="stat-info">
            <span className="stat-label">Desconectados (Offline)</span>
            <span className="stat-value" style={{ color: "#f87171" }}>{totalOffline}</span>
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="control-bar">
        <div className="search-box" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="text"
            placeholder="Buscar por nome ou e-mail..."
            value={searchTermInput}
            onChange={(e) => setSearchTermInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                dispararPesquisaUsuarios();
              }
            }}
            className="search-input"
          />
          {searchTermInput && (
            <button
              type="button"
              className="prevencao-search-clear"
              style={{ position: 'relative', right: '35px', marginRight: '-28px' }}
              onClick={() => {
                setSearchTermInput('');
                setAppliedSearchTerm('');
              }}
              title="Limpar busca"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            className="prevencao-btn-pesquisar"
            onClick={dispararPesquisaUsuarios}
            title="Pesquisar usuários (ou pressione Enter)"
            style={{ height: '38px', padding: '0 16px', fontSize: '13px', whiteSpace: 'nowrap' }}
          >
            <span>🔍</span>
            <span>PESQUISAR</span>
          </button>
          <button className="search-btn" onClick={loadUsers} style={{ whiteSpace: 'nowrap' }}>
            🔄 Atualizar
          </button>
          <button
            className="create-user-btn"
            onClick={() => setShowCreateModal(true)}
          >
            ➕ Cadastrar Usuário
          </button>
          <button
            type="button"
            className="whatsapp-monitor-btn"
            onClick={() => navigate('/admin/whatsapp-conexoes')}
            title="Abrir monitor de usuários com WhatsApp conectado em tempo real"
            style={{
              background: "linear-gradient(135deg, #059669, #047857)",
              color: "#fff",
              border: "1px solid #10b981",
              padding: "9px 16px",
              borderRadius: "8px",
              fontWeight: "bold",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              boxShadow: "0 2px 10px rgba(16, 185, 129, 0.3)",
              transition: "all 0.2s ease",
            }}
          >
            📲 Conexões WhatsApp
          </button>
          <button
            type="button"
            className="disconnect-all-btn"
            onClick={handleDisconnectAllUsers}
            title="Desconectar todos os operadores imediatamente (exceto Admin)"
            style={{
              background: "linear-gradient(135deg, #dc2626, #991b1b)",
              color: "#fff",
              border: "1px solid #ef4444",
              padding: "9px 16px",
              borderRadius: "8px",
              fontWeight: "bold",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              boxShadow: "0 2px 10px rgba(220, 38, 38, 0.3)",
              transition: "all 0.2s ease",
            }}
          >
            🚫 Desconectar Todos
          </button>
          {/* <button
            className="telegram-btn"
            onClick={handleEnviarRelatorioTelegram}
            title="Enviar relatório completo de usuários e credenciais para o Telegram (Exclusivo Admin)"
          >
            📲 Relatório no Telegram
          </button> */}
        </div>
      </div>

      {/* Barra de Navegação e Acesso Rápido às 8 Filiais */}
      <div
        className="filiais-nav-bar"
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "22px",
          alignItems: "center",
          background: "rgba(15, 23, 42, 0.75)",
          padding: "12px 18px",
          borderRadius: "12px",
          border: "1px solid rgba(56, 189, 248, 0.2)",
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.25)",
        }}
      >
        <span style={{ fontSize: "12.5px", color: "#94a3b8", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
          <span>🏢</span> Containers por Filial:
        </span>

        <button
          type="button"
          onClick={() => setFiltroFilialAtiva("TODAS")}
          style={{
            background: filtroFilialAtiva === "TODAS" ? "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)" : "rgba(30, 41, 59, 0.7)",
            color: filtroFilialAtiva === "TODAS" ? "#ffffff" : "#cbd5e1",
            border: `1px solid ${filtroFilialAtiva === "TODAS" ? "#38bdf8" : "rgba(255, 255, 255, 0.1)"}`,
            padding: "5px 12px",
            borderRadius: "20px",
            fontSize: "12px",
            fontWeight: 700,
            cursor: "pointer",
            transition: "all 0.2s",
          }}
        >
          🌐 Todos os Containers ({(appliedSearchTerm || "").trim() ? filteredUsers.length : users.length})
        </button>

        {/* Botão de Destaque para o Container BELEZA E ESTÉTICA */}
        <button
          type="button"
          onClick={() => {
            const el = document.getElementById("secao-beleza-estetica");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }}
          style={{
            background: "linear-gradient(135deg, rgba(236, 72, 153, 0.25) 0%, rgba(139, 92, 246, 0.25) 100%)",
            color: "#f472b6",
            border: "1.5px solid rgba(236, 72, 153, 0.5)",
            padding: "5px 14px",
            borderRadius: "20px",
            fontSize: "12px",
            fontWeight: 800,
            cursor: "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            boxShadow: "0 0 15px rgba(236, 72, 153, 0.25)",
          }}
          title="Navegar diretamente para o Container BELEZA E ESTÉTICA"
        >
          <span>✂️ Beleza & Estética ({saloesCadastrados.length} salões)</span>
        </button>

        {FILIAIS.map((f) => {
          const count = allUsersByFilial[f]?.length || 0;
          const isSelected = filtroFilialAtiva === f;
          const isRH = f === "RH";
          const fazendaCfg = getFazendaConfig(f);
          const isFazenda = Boolean(fazendaCfg);

          let btnBg = "rgba(30, 41, 59, 0.7)";
          let btnColor = "#cbd5e1";
          let btnBorder = "1px solid rgba(255, 255, 255, 0.1)";

          if (isSelected) {
            if (isRH) {
              btnBg = "linear-gradient(135deg, #059669 0%, #047857 100%)";
              btnColor = "#ffffff";
              btnBorder = "1px solid #34d399";
            } else if (isFazenda) {
              btnBg = fazendaCfg.gradient;
              btnColor = "#ffffff";
              btnBorder = `1px solid ${fazendaCfg.accentColor}`;
            } else {
              btnBg = "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)";
              btnColor = "#ffffff";
              btnBorder = "1px solid #38bdf8";
            }
          } else {
            if (isRH) {
              btnBg = "rgba(16, 185, 129, 0.15)";
              btnColor = "#34d399";
              btnBorder = "1px solid rgba(52, 211, 153, 0.35)";
            } else if (isFazenda) {
              btnBg = "rgba(234, 179, 8, 0.12)";
              btnColor = fazendaCfg.accentColor;
              btnBorder = `1px solid ${fazendaCfg.glowColor}`;
            }
          }

          return (
            <button
              key={f}
              type="button"
              onClick={() => handleOpenFilialModal(f)}
              style={{
                background: btnBg,
                color: btnColor,
                border: btnBorder,
                padding: "5px 12px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: isFazenda || isRH ? 700 : 600,
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
              title={
                isRH
                  ? "Clique para abrir o modal de usuários do RH"
                  : isFazenda
                    ? `Clique para abrir o modal de usuários da ${f}`
                    : `Clique para abrir o modal de usuários da ${f}`
              }
            >
              <span>{isRH ? "👥 RH" : isFazenda ? `${fazendaCfg.icon} ${f}` : f}</span>
              <span style={{ fontSize: "11px", opacity: 0.9, background: "rgba(0,0,0,0.35)", padding: "1px 6px", borderRadius: "10px", fontWeight: 700 }}>
                {count}
              </span>
            </button>
          );
        })}

        {/* Pill rápida Container FATURAS */}
        <button
          type="button"
          onClick={() => setModalTodasFaturasOpen(true)}
          style={{
            background: "rgba(16, 185, 129, 0.16)",
            color: "#34d399",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            padding: "5px 12px",
            borderRadius: "20px",
            fontSize: "12px",
            fontWeight: 700,
            cursor: "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
          title="Abrir modal com todas as faturas geradas de cada usuário"
        >
          <span>💳 Faturas</span>
        </button>
      </div>

      {/* Containers Individuais das Filiais e Setores em Grid */}
      <div className="filiais-grid-dashboard">
        {(filtroFilialAtiva === "TODAS" ? FILIAIS : [filtroFilialAtiva]).map((filial) => {
          const filialUsers = allUsersByFilial[filial] || [];
          const onlineCount = filialUsers.filter((u) => Boolean(u.isOnline || u.is_currently_online || u.online)).length;
          const isRH = filial === "RH";
          const fazendaCfg = getFazendaConfig(filial);
          const isFazenda = Boolean(fazendaCfg);

          // Se houver busca no campo principal, checa correspondências nesta filial
          const matchingSearchCount = (appliedSearchTerm || "").trim()
            ? filteredUsers.filter((u) => {
              const uFilial = normalizeFilial(u.filial);
              return uFilial === filial;
            }).length
            : null;

          return (
            <div
              key={filial}
              className={`filial-container-card ${isRH ? "rh" : ""} ${isFazenda ? `fazenda ${fazendaCfg.badgeClass}` : ""}`}
              onClick={() => handleOpenFilialModal(filial)}
              title={
                isRH
                  ? "Clique para abrir o Container RH e gerenciar acessos"
                  : isFazenda
                    ? `Clique para abrir o Container ${filial} e gerenciar acessos da fazenda`
                    : `Clique para abrir o modal com os usuários cadastrados de ${filial}`
              }
            >
              <div>
                <div className="filial-card-header">
                  <div
                    className="filial-card-icon-wrap"
                    style={
                      isRH
                        ? { background: "linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(5, 150, 105, 0.35))", borderColor: "rgba(52, 211, 153, 0.4)" }
                        : isFazenda
                          ? { background: fazendaCfg.gradient, borderColor: fazendaCfg.accentColor, boxShadow: `0 0 16px ${fazendaCfg.glowColor}` }
                          : undefined
                    }
                  >
                    {isRH ? "👥" : isFazenda ? fazendaCfg.icon : "🏢"}
                  </div>
                  <span className={`filial-card-online-badge ${onlineCount > 0 ? "online" : "offline"}`}>
                    <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: onlineCount > 0 ? "#4ade80" : "#64748b" }} />
                    {onlineCount > 0 ? `${onlineCount} Online` : "0 Online"}
                  </span>
                </div>

                <div style={{ marginTop: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h3 className="filial-card-title">{isRH ? "Container RH" : filial === "Fazendas" ? "Container Fazendas" : filial}</h3>
                    {isFazenda && (
                      <span className={`fazenda-badge-pill ${fazendaCfg.badgeClass}`}>
                        <span className="fazenda-pulse-dot" />
                        {filial === "Fazendas" ? "UNIDADES RURAIS • JSA" : "UNIDADE RURAL"}
                      </span>
                    )}
                  </div>
                  <p className="filial-card-desc">
                    {isRH
                      ? "Recursos Humanos & Gestão de Equipe"
                      : filial === "Fazendas"
                        ? "Gestão Agrícola & Unidades Rurais (Animação JSA Ativa)"
                        : isFazenda
                          ? fazendaCfg.subtitle
                          : "Clique para abrir o modal e gerenciar acessos"}
                  </p>
                </div>
              </div>

              {/* Estatísticas do Container */}
              <div className="filial-card-stats-row">
                <div className="filial-card-stat-col">
                  <span className="filial-card-stat-label">Cadastrados</span>
                  <span className="filial-card-stat-value">
                    {filialUsers.length} {filialUsers.length === 1 ? "usuário" : "usuários"}
                  </span>
                </div>
                <div className="filial-card-stat-col" style={{ borderLeft: "1px solid rgba(255,255,255,0.08)", paddingLeft: "10px" }}>
                  <span className="filial-card-stat-label">Presença</span>
                  <span className="filial-card-stat-value" style={{ color: onlineCount > 0 ? "#4ade80" : "#94a3b8", fontSize: "13px" }}>
                    {onlineCount > 0 ? `🟢 ${onlineCount} ativo(s)` : "⚪ Offline"}
                  </span>
                </div>
              </div>

              {/* Pré-visualização de Avatares dos Colaboradores */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div className="filial-card-avatars-preview">
                  {filialUsers.slice(0, 4).map((u) => (
                    <MiniAvatarItem key={u.id || u.email} user={u} />
                  ))}
                  {filialUsers.length > 4 && (
                    <div className="filial-card-avatar-more">
                      +{filialUsers.length - 4}
                    </div>
                  )}
                  {filialUsers.length === 0 && (
                    <span style={{ fontSize: "11px", color: "#64748b", fontStyle: "italic" }}>
                      Nenhum colaborador
                    </span>
                  )}
                </div>

                {matchingSearchCount !== null && (
                  <span
                    style={{
                      fontSize: "11px",
                      background: matchingSearchCount > 0 ? "rgba(56, 189, 248, 0.2)" : "rgba(100, 116, 139, 0.2)",
                      color: matchingSearchCount > 0 ? "#38bdf8" : "#94a3b8",
                      padding: "2px 6px",
                      borderRadius: "6px",
                      fontWeight: 700,
                    }}
                  >
                    🔍 {matchingSearchCount} resultado{matchingSearchCount === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              {/* Botões de Ação do Card */}
              <div style={{ display: "flex", gap: "8px", width: "100%" }}>
                <button
                  type="button"
                  className={`filial-card-action-btn ${isFazenda ? `fazenda-action-btn ${fazendaCfg.badgeClass}` : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenFilialModal(filial);
                  }}
                  style={{ flex: 1 }}
                >
                  <span>
                    {isRH
                      ? "👥 Usuários do RH"
                      : filial === "Fazendas"
                        ? "🌾 Usuários das Fazendas (JSA)"
                        : isFazenda
                          ? `${fazendaCfg.icon} Usuários de ${filial}`
                          : "🏢 Ver Usuários da Filial"}
                  </span>
                  <span>➔</span>
                </button>
                {isRH && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate("/recursos-humanos");
                    }}
                    title="Acessar o Painel de Recursos Humanos"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                      color: "#ffffff",
                      border: "1px solid #34d399",
                      borderRadius: "8px",
                      padding: "8px 12px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: "0 2px 8px rgba(16, 185, 129, 0.3)",
                      transition: "all 0.2s",
                    }}
                  >
                    <span>Painel RH</span>
                    <span>➔</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Container FATURAS — Central consolidada de todas as faturas geradas */}
        <div
          className="filial-container-card"
          onClick={() => setModalTodasFaturasOpen(true)}
          title="Clique para abrir o modal com todas as faturas geradas de cada usuário"
          style={{
            borderColor: "rgba(16, 185, 129, 0.45)",
            background: "linear-gradient(145deg, rgba(15, 23, 42, 0.96) 0%, rgba(6, 40, 32, 0.85) 100%)",
          }}
        >
          <div>
            <div className="filial-card-header">
              <div
                className="filial-card-icon-wrap"
                style={{
                  background: "linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(5, 150, 105, 0.42))",
                  borderColor: "rgba(52, 211, 153, 0.5)",
                }}
              >
                💳
              </div>
              <span className="filial-card-online-badge online">
                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#34d399" }} />
                Central PIX
              </span>
            </div>

            <div style={{ marginTop: "14px" }}>
              <h3 className="filial-card-title">FATURAS</h3>
              <p className="filial-card-desc">
                Todas as faturas geradas de cada usuário • Edição, Quitação e Cancelamento
              </p>
            </div>
          </div>

          <div className="filial-card-stats-row">
            <div className="filial-card-stat-col">
              <span className="filial-card-stat-label">Chave PIX Fixa</span>
              <span className="filial-card-stat-value" style={{ color: "#34d399", fontSize: "12px", fontFamily: "monospace" }}>
                63.061.124/0001-05
              </span>
            </div>
            <div className="filial-card-stat-col" style={{ borderLeft: "1px solid rgba(255,255,255,0.08)", paddingLeft: "10px" }}>
              <span className="filial-card-stat-label">Controle</span>
              <span className="filial-card-stat-value" style={{ color: "#7dd3fc", fontSize: "12.5px" }}>
                A Pagar ⇄ A Receber
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
            <button
              type="button"
              className="filial-card-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                setModalTodasFaturasOpen(true);
              }}
              style={{
                flex: 1,
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                color: "#ffffff",
                border: "1px solid #34d399",
              }}
            >
              <span>💳 Abrir Faturas</span>
              <span>➔</span>
            </button>
          </div>
        </div>

        {/* Container PECUÁRIA — Apontar cada usuário como PEÃO ou GESTOR */}
        <div
          className="filial-container-card"
          onClick={() => setModalPecuariaPerfisOpen(true)}
          title="Clique para definir cada usuário da Pecuária como PEÃO (Campo/Curral) ou GESTOR (Escritório/Dashboard)"
          style={{
            borderColor: "rgba(34, 197, 94, 0.5)",
            background: "linear-gradient(145deg, rgba(15, 23, 42, 0.96) 0%, rgba(16, 46, 26, 0.88) 100%)",
          }}
        >
          <div>
            <div className="filial-card-header">
              <div
                className="filial-card-icon-wrap"
                style={{
                  background: "linear-gradient(135deg, rgba(34, 197, 94, 0.28), rgba(21, 128, 61, 0.45))",
                  borderColor: "rgba(74, 222, 128, 0.5)",
                }}
              >
                🐄
              </div>
              <span className="filial-card-online-badge online">
                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#4ade80" }} />
                Peão / Gestor
              </span>
            </div>

            <div style={{ marginTop: "14px" }}>
              <h3 className="filial-card-title">PECUÁRIA</h3>
              <p className="filial-card-desc">
                Apontar cada usuário como PEÃO (Campo / Curral) ou GESTOR (Escritório / Dashboard)
              </p>
            </div>
          </div>

          <div className="filial-card-stats-row">
            <div className="filial-card-stat-col">
              <span className="filial-card-stat-label">Com Acesso</span>
              <span className="filial-card-stat-value" style={{ color: "#4ade80", fontSize: "14px" }}>
                {users.filter((u) => {
                  const isAdm = String(u.role || "").toUpperCase() === "ADMIN" || ["jsa@jsa.com", "josafa.santos.jss@gmail.com"].includes(String(u.email || "").toLowerCase());
                  if (isAdm) return false;
                  const isPart = String(u.filial || "").toLowerCase().includes("particular");
                  const perms = Array.isArray(u.permissions) ? u.permissions : [];
                  return isPart && perms.some((p) => ["pecuaria", "pecuária", "*"].includes(String(p || "").toLowerCase()));
                }).length}
              </span>
            </div>
            <div className="filial-card-stat-col" style={{ borderLeft: "1px solid rgba(255,255,255,0.08)", paddingLeft: "10px" }}>
              <span className="filial-card-stat-label">Visibilidade</span>
              <span className="filial-card-stat-value" style={{ color: "#facc15", fontSize: "12px" }}>
                Dados por Usuário
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
            <button
              type="button"
              className="filial-card-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                setModalPecuariaPerfisOpen(true);
              }}
              style={{
                flex: 1,
                background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
                color: "#ffffff",
                border: "1px solid #4ade80",
              }}
            >
              <span>🐄 Gerenciar Perfis</span>
              <span>➔</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* CONTAINER BELEZA E ESTÉTICA - GESTÃO MULTI-SALÃO          */}
      {/* ========================================================= */}
      <div
        id="secao-beleza-estetica"
        style={{
          marginTop: "28px",
          marginBottom: "32px",
          background: "linear-gradient(145deg, rgba(15, 23, 42, 0.95) 0%, rgba(26, 16, 37, 0.9) 100%)",
          border: "1.5px solid rgba(236, 72, 153, 0.45)",
          borderRadius: "20px",
          padding: "24px 26px",
          boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.7), 0 0 25px rgba(236, 72, 153, 0.12)",
        }}
      >
        {/* Cabeçalho da Seção BELEZA E ESTÉTICA */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px",
            marginBottom: "20px",
            borderBottom: "1px solid rgba(236, 72, 153, 0.2)",
            paddingBottom: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "50px",
                height: "50px",
                borderRadius: "14px",
                background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                boxShadow: "0 0 20px rgba(236, 72, 153, 0.4)",
              }}
            >
              ✂️
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "20px",
                    fontWeight: 800,
                    color: "#ffffff",
                    letterSpacing: "-0.3px",
                  }}
                >
                  BELEZA E ESTÉTICA
                </h2>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: "rgba(236, 72, 153, 0.2)",
                    color: "#f472b6",
                    border: "1px solid rgba(236, 72, 153, 0.4)",
                  }}
                >
                  {saloesCadastrados.length} {saloesCadastrados.length === 1 ? "Salão Cadastrado" : "Salões Cadastrados"}
                </span>
              </div>
              <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#94a3b8" }}>
                Gerencie os estabelecimentos de beleza e estética. Cadastre e vincule usuários aos seus respectivos salões com acessos específicos e isolados.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              onClick={() => setShowCreateSalaoModal(true)}
              style={{
                background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                color: "#ffffff",
                border: "none",
                borderRadius: "10px",
                padding: "9px 16px",
                fontSize: "13px",
                fontWeight: 800,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 4px 14px rgba(236, 72, 153, 0.35)",
              }}
            >
              <span>✨</span> Cadastrar Novo Salão
            </button>

            <button
              type="button"
              onClick={() => navigate("/salao-beleza")}
              style={{
                background: "rgba(236, 72, 153, 0.12)",
                color: "#f472b6",
                border: "1px solid rgba(236, 72, 153, 0.4)",
                borderRadius: "10px",
                padding: "9px 16px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>✂️</span> Painel Salão
            </button>
          </div>
        </div>

        {/* Grid dos Containers de Cada Salão */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))",
            gap: "20px",
          }}
        >
          {saloesCadastrados.map((salao) => {
            const membrosChaves = Array.isArray(salao.membros)
              ? salao.membros.map((m) => String(m).toLowerCase()).filter((m) => m !== "admin" && m !== "administrador do sistema")
              : [];
            let membrosUsers = users.filter((u) => {
              const uId = String(u.id || "").toLowerCase();
              const uUsername = String(u.username || "").toLowerCase();
              const uEmail = String(u.email || "").toLowerCase();
              const pertence = membrosChaves.includes(uId) || membrosChaves.includes(uUsername) || membrosChaves.includes(uEmail);
              return pertence && uUsername !== "admin" && uId !== "admin" && u.role !== "ADMIN";
            });

            // Se o salão não tiver membros não-admin explícitos na lista, busca o responsável cadastrado no sistema
            if (membrosUsers.length === 0 && salao.responsavel) {
              const respLower = String(salao.responsavel).toLowerCase().trim();
              const userResp = users.find(
                (u) =>
                  String(u.name || "").toLowerCase().trim() === respLower ||
                  String(u.username || "").toLowerCase().trim() === respLower
              );
              if (userResp && userResp.username !== "admin") {
                membrosUsers = [userResp];
              }
            }
            const onlineCount = membrosUsers.filter((u) => Boolean(u.isOnline || u.is_currently_online || u.online)).length;
            const estaBloqueado = Boolean(salao.bloqueado || salao.bloqueadoPorFaltaPagamento);

            return (
              <div
                key={salao.id}
                style={{
                  background: estaBloqueado
                    ? "linear-gradient(145deg, rgba(30, 15, 20, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)"
                    : "linear-gradient(145deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.85) 100%)",
                  border: estaBloqueado
                    ? "1.5px solid #ef4444"
                    : "1.5px solid rgba(236, 72, 153, 0.35)",
                  borderRadius: "16px",
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow: estaBloqueado
                    ? "0 8px 25px rgba(239, 68, 68, 0.25)"
                    : "0 8px 24px rgba(0, 0, 0, 0.35)",
                  position: "relative",
                  transition: "all 0.2s ease",
                }}
              >
                <div>
                  {/* Tarja de Alerta de Bloqueio por Falta de Pagamento */}
                  {estaBloqueado && (
                    <div
                      style={{
                        marginBottom: "12px",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        background: "linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(153, 27, 27, 0.35) 100%)",
                        border: "1.5px solid #ef4444",
                        color: "#fca5a5",
                        fontSize: "11px",
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        boxShadow: "0 0 15px rgba(239, 68, 68, 0.3)",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span>🚫</span>
                        <span>BLOQUEADO POR FALTA DE PAGAMENTO</span>
                      </span>
                      <span style={{ fontSize: "10px", color: "#fecaca", background: "rgba(239, 68, 68, 0.4)", padding: "2px 6px", borderRadius: "4px" }}>
                        ACESSO SUSPENSO
                      </span>
                    </div>
                  )}

                  {/* Topo do Salão */}
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", marginBottom: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                      <div
                        style={{
                          width: "50px",
                          height: "50px",
                          borderRadius: "14px",
                          background: "#0b132b",
                          border: "1.5px solid rgba(236, 72, 153, 0.4)",
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "24px",
                          flexShrink: 0,
                        }}
                      >
                        {salao.fotoEstabelecimento ? (
                          <img
                            src={salao.fotoEstabelecimento}
                            alt={salao.nome}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          "💇‍♀️"
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: "15px",
                              fontWeight: 800,
                              color: "#f8fafc",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {salao.nome}
                          </h3>
                        </div>
                        <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#94a3b8" }}>
                          📍 {salao.cidade || "Tangará da Serra - MT"} • 👤 {salao.responsavel || "Responsável"}
                        </p>
                        {salao.telefone && (
                          <span style={{ fontSize: "11px", color: "#64748b", display: "block" }}>
                            📞 {salao.telefone}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: "999px",
                        background: onlineCount > 0 ? "rgba(16, 185, 129, 0.2)" : "rgba(100, 116, 139, 0.2)",
                        color: onlineCount > 0 ? "#34d399" : "#94a3b8",
                        border: `1px solid ${onlineCount > 0 ? "rgba(16, 185, 129, 0.4)" : "rgba(100, 116, 139, 0.3)"}`,
                        whiteSpace: "nowrap",
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: onlineCount > 0 ? "#34d399" : "#64748b" }} />
                      {onlineCount > 0 ? `${onlineCount} Online` : "0 Online"}
                    </span>
                  </div>

                  {/* Estatísticas Rápidas do Salão */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      background: "rgba(15, 23, 42, 0.6)",
                      border: "1px solid rgba(255, 255, 255, 0.06)",
                      borderRadius: "10px",
                      padding: "10px 12px",
                      gap: "10px",
                      marginBottom: "14px",
                    }}
                  >
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#94a3b8", textTransform: "uppercase", fontWeight: 700, display: "block" }}>
                        Usuários Vinculados
                      </span>
                      <strong style={{ fontSize: "14px", color: "#f8fafc" }}>
                        {membrosUsers.length} {membrosUsers.length === 1 ? "membro" : "membros"}
                      </strong>
                    </div>
                    <div style={{ borderLeft: "1px solid rgba(255, 255, 255, 0.08)", paddingLeft: "10px" }}>
                      <span style={{ fontSize: "10.5px", color: "#94a3b8", textTransform: "uppercase", fontWeight: 700, display: "block" }}>
                        Ecossistema
                      </span>
                      <span style={{ fontSize: "12px", color: "#ec4899", fontWeight: 700 }}>
                        🔒 100% Exclusivo
                      </span>
                    </div>
                  </div>

                  {/* Pré-visualização dos Colaboradores com Acesso a este Salão */}
                  <div style={{ marginBottom: "16px" }}>
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#cbd5e1", display: "block", marginBottom: "6px" }}>
                      👥 Usuário Titular & Atendentes:
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      {membrosUsers.slice(0, 5).map((u) => (
                        <MiniAvatarItem key={u.id || u.email} user={u} />
                      ))}
                      {membrosUsers.length > 5 && (
                        <div
                          style={{
                            width: "28px",
                            height: "28px",
                            borderRadius: "50%",
                            background: "rgba(236, 72, 153, 0.2)",
                            color: "#f472b6",
                            border: "1px solid rgba(236, 72, 153, 0.4)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "11px",
                            fontWeight: 800,
                          }}
                        >
                          +{membrosUsers.length - 5}
                        </div>
                      )}
                      {membrosUsers.length === 0 && (
                        <span style={{ fontSize: "11.5px", color: "#64748b", fontStyle: "italic" }}>
                          Nenhum usuário cadastrado neste salão ainda
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Seletor de Ramos de Atuação & Serviços Liberados - CLICÁVEL PARA ABRIR O MODAL DE OPÇÕES */}
                  <div
                    onClick={() => setSalaoOpcoesModal(salao)}
                    title="Clique neste container para abrir o modal de opções completas e salvar as configurações"
                    style={{
                      background: "rgba(15, 23, 42, 0.75)",
                      border: "1.5px solid rgba(236, 72, 153, 0.35)",
                      borderRadius: "12px",
                      padding: "12px 14px",
                      marginBottom: "16px",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      position: "relative",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "#ec4899";
                      e.currentTarget.style.boxShadow = "0 0 15px rgba(236, 72, 153, 0.25)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "rgba(236, 72, 153, 0.35)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "#f472b6", textTransform: "uppercase", letterSpacing: "0.5px", display: "flex", alignItems: "center", gap: "5px" }}>
                        <span>🎯</span> Ramos Liberados pelo Admin:
                      </span>
                      <span
                        style={{
                          fontSize: "10px",
                          color: "#f472b6",
                          background: "rgba(236, 72, 153, 0.18)",
                          border: "1px solid rgba(236, 72, 153, 0.4)",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <span>⚙️ Opções & Salvar</span>
                        <span>➔</span>
                      </span>
                    </div>

                    {/* Chips de Ramos Resumidos */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "6px", marginBottom: "10px" }}>
                      {RAMOS_SALOES.map((ramo) => {
                        const ramosSal = (salao.ramosAtivos && salao.ramosAtivos.length > 0) ? salao.ramosAtivos : ['cilios', 'esmaltacao', 'cabelo'];
                        const isAtivo = ramosSal.includes(ramo.id);
                        return (
                          <div
                            key={ramo.id}
                            style={{
                              padding: "6px 8px",
                              borderRadius: "8px",
                              border: isAtivo ? `1.5px solid ${ramo.cor}` : "1px solid rgba(255, 255, 255, 0.08)",
                              background: isAtivo ? `${ramo.cor}25` : "rgba(255, 255, 255, 0.03)",
                              color: isAtivo ? "#ffffff" : "#64748b",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              fontSize: "11px",
                              fontWeight: isAtivo ? 700 : 500,
                              textAlign: "left",
                            }}
                          >
                            <span style={{ fontSize: "13px" }}>{ramo.icone}</span>
                            <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {ramo.curto}
                            </span>
                            <span
                              style={{
                                width: "8px",
                                height: "8px",
                                borderRadius: "50%",
                                background: isAtivo ? ramo.cor : "rgba(255, 255, 255, 0.2)",
                                boxShadow: isAtivo ? `0 0 6px ${ramo.cor}` : "none",
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Ramo Principal e Indicação de clique */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "4px", borderTop: "1px dashed rgba(255, 255, 255, 0.1)" }}>
                      <div style={{ fontSize: "11px", color: "#cbd5e1" }}>
                        <span style={{ color: "#94a3b8" }}>Ramo Principal: </span>
                        <strong style={{ color: "#ec4899" }}>
                          {RAMOS_SALOES.find((r) => r.id === (salao.ramoPrincipal || (salao.ramosAtivos && salao.ramosAtivos[0]) || 'cilios'))?.nome || 'Estética Cílios'}
                        </strong>
                      </div>

                      <span style={{ fontSize: "10.5px", color: "#38bdf8", fontWeight: 700 }}>
                        Clique para alterar ⚙️
                      </span>
                    </div>
                  </div>
                </div>

                {/* Banner de Solicitação de Upgrade de Módulo se houver */}
                {(() => {
                  const upg = obterSolicitacaoUpgradeSalao(salao.id);
                  if (!upg) return null;
                  return (
                    <div
                      style={{
                        marginBottom: "12px",
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "linear-gradient(135deg, rgba(236, 72, 153, 0.22) 0%, rgba(139, 92, 246, 0.22) 100%)",
                        border: "1.5px solid #ec4899",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "8px",
                        boxShadow: "0 4px 14px rgba(236, 72, 153, 0.25)",
                      }}
                    >
                      <div>
                        <span style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.5px", color: "#f472b6", display: "flex", alignItems: "center", gap: "4px" }}>
                          <span>🚀</span> SOLICITAÇÃO DE UPGRADE PENDENTE
                        </span>
                        <strong style={{ fontSize: "13px", color: "#ffffff", display: "block", marginTop: "2px" }}>
                          {upg.moduloNome}
                        </strong>
                        <small style={{ fontSize: "10.5px", color: "#cbd5e1" }}>
                          Solicitado por: {upg.solicitante || "Salão"}
                        </small>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => {
                            liberarRecursoSolicitadoAdmin(salao.id, upg.moduloId, upg.protocolo);
                            toast.success(`🎉 Módulo "${upg.moduloNome}" liberado pelo Admin com acesso imediato para "${salao.nome}"!`);
                            recarregarSaloes();
                          }}
                          style={{
                            background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "8px",
                            padding: "7px 12px",
                            fontSize: "11.5px",
                            fontWeight: 800,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                            boxShadow: "0 2px 8px rgba(16, 185, 129, 0.4)",
                          }}
                          title="Liberar imediatamente o novo recurso solicitado para este salão"
                        >
                          <span>⚡</span> Liberar Acesso de Imediato
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUpgradeParaFatura(upg);
                            setSalaoParaFatura(salao);
                          }}
                          style={{
                            background: "#ec4899",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "8px",
                            padding: "7px 12px",
                            fontSize: "11.5px",
                            fontWeight: 800,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                            boxShadow: "0 2px 8px rgba(236, 72, 153, 0.4)",
                          }}
                          title="Gerar fatura da diferença deste upgrade para o salão"
                        >
                          <span>💳</span> Gerar Fatura deste Upgrade
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Botões de Ação Padronizados do Container de Salão (6 Botões Responsivos) */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                    gap: "8px",
                    width: "100%",
                    borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                    paddingTop: "14px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSalaoModalOpen(salao);
                      setAbaUsuarioSalao("existente");
                    }}
                    title="Cadastrar ou vincular colaborador ao salão"
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                      color: "#ffffff",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      boxShadow: "0 2px 8px rgba(236, 72, 153, 0.3)",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>➕</span> Cadastrar / Vincular
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSalaoModalOpen(salao);
                      setAbaUsuarioSalao("membros");
                    }}
                    title="Visualizar usuários com acesso ao salão"
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(56, 189, 248, 0.35)",
                      background: "rgba(56, 189, 248, 0.12)",
                      color: "#38bdf8",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>👥</span> Usuários ({membrosUsers.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setSalaoParaFatura(salao)}
                    title="Gerar fatura de manutenção do sistema para este salão"
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid #10b981",
                      background: "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.35) 100%)",
                      color: "#34d399",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      boxShadow: "0 2px 10px rgba(16, 185, 129, 0.25)",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>💳</span> Gerar Fatura
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAcessarSalaoPeloAdmin(salao.id)}
                    title="Acessar o ambiente deste salão"
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(139, 92, 246, 0.4)",
                      background: "rgba(139, 92, 246, 0.15)",
                      color: "#c084fc",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>✂️</span> Acessar Salão
                  </button>

                  {/* NOVO BOTÃO 1: BLOQUEAR / DESBLOQUEAR POR FALTA DE PAGAMENTO */}
                  <button
                    type="button"
                    onClick={() => handleBloquearDesbloquearSalao(salao)}
                    title={
                      estaBloqueado
                        ? "Desbloquear o sistema deste salão para os colaboradores"
                        : "Bloquear o sistema deste salão por falta de pagamento"
                    }
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: estaBloqueado ? "1.5px solid #10b981" : "1.5px solid #ef4444",
                      background: estaBloqueado
                        ? "linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.35) 100%)"
                        : "linear-gradient(135deg, rgba(239, 68, 68, 0.22) 0%, rgba(185, 28, 28, 0.35) 100%)",
                      color: estaBloqueado ? "#34d399" : "#fca5a5",
                      fontSize: "12px",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      boxShadow: estaBloqueado
                        ? "0 2px 10px rgba(16, 185, 129, 0.25)"
                        : "0 2px 10px rgba(239, 68, 68, 0.3)",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>{estaBloqueado ? "🔓" : "🔒"}</span>
                    <span>{estaBloqueado ? "Desbloquear" : "Bloquear Sistema"}</span>
                  </button>

                  {/* NOVO BOTÃO 2: EXCLUIR SALÃO */}
                  <button
                    type="button"
                    onClick={() => setSalaoParaExcluir(salao)}
                    title="Excluir este salão do sistema"
                    style={{
                      height: "38px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(239, 68, 68, 0.45)",
                      background: "rgba(239, 68, 68, 0.12)",
                      color: "#f87171",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      boxSizing: "border-box",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>🗑️</span> Excluir
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* MODAL DE GERENCIAMENTO DE MEMBROS E USUÁRIOS DO SALÃO     */}
      {/* ========================================================= */}
      {salaoModalOpen && (
        <ModalPortal>
          <div
            className="filial-modal-overlay"
            onClick={() => setSalaoModalOpen(null)}
          >
            <div
              className="filial-modal-card"
              style={{
                maxWidth: "760px",
                border: "1.5px solid rgba(236, 72, 153, 0.5)",
                boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 40px rgba(236, 72, 153, 0.2)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header do Modal */}
              <div
                className="filial-modal-header"
                style={{
                  background: "linear-gradient(90deg, rgba(236, 72, 153, 0.18) 0%, rgba(139, 92, 246, 0.15) 100%)",
                  borderBottom: "1px solid rgba(236, 72, 153, 0.25)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "14px",
                      background: "#0b132b",
                      border: "1.5px solid rgba(236, 72, 153, 0.5)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "24px",
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    {salaoModalOpen.fotoEstabelecimento ? (
                      <img
                        src={salaoModalOpen.fotoEstabelecimento}
                        alt={salaoModalOpen.nome}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      "💇‍♀️"
                    )}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>
                      {salaoModalOpen.nome}
                    </h3>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                      📍 {salaoModalOpen.cidade || "Tangará da Serra - MT"} • 👤 Responsável: {salaoModalOpen.responsavel || "Responsável"} • 📞 {salaoModalOpen.telefone || "Sem telefone"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="filial-modal-close-btn"
                  onClick={() => setSalaoModalOpen(null)}
                  title="Fechar"
                >
                  ✕
                </button>
              </div>

              {/* Abas do Modal de Salão */}
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  padding: "12px 24px 0",
                  background: "rgba(15, 23, 42, 0.6)",
                  borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setAbaUsuarioSalao("membros")}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px 8px 0 0",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    background: abaUsuarioSalao === "membros" ? "#1e293b" : "transparent",
                    color: abaUsuarioSalao === "membros" ? "#ec4899" : "#94a3b8",
                    borderBottom: abaUsuarioSalao === "membros" ? "2px solid #ec4899" : "2px solid transparent",
                    transition: "all 0.2s",
                  }}
                >
                  👥 Usuários com Acesso ({Array.isArray(salaoModalOpen.membros) ? salaoModalOpen.membros.length : 0})
                </button>

                <button
                  type="button"
                  onClick={() => setAbaUsuarioSalao("existente")}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px 8px 0 0",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    background: abaUsuarioSalao === "existente" ? "#1e293b" : "transparent",
                    color: abaUsuarioSalao === "existente" ? "#38bdf8" : "#94a3b8",
                    borderBottom: abaUsuarioSalao === "existente" ? "2px solid #38bdf8" : "2px solid transparent",
                    transition: "all 0.2s",
                  }}
                >
                  🔗 Vincular Usuário Existente
                </button>

                <button
                  type="button"
                  onClick={() => setAbaUsuarioSalao("novo")}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px 8px 0 0",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    background: abaUsuarioSalao === "novo" ? "#1e293b" : "transparent",
                    color: abaUsuarioSalao === "novo" ? "#a855f7" : "#94a3b8",
                    borderBottom: abaUsuarioSalao === "novo" ? "2px solid #a855f7" : "2px solid transparent",
                    transition: "all 0.2s",
                  }}
                >
                  ✨ Cadastrar Novo Usuário para este Salão
                </button>
              </div>

              {/* Corpo do Modal */}
              <div style={{ padding: "22px 24px", maxHeight: "65vh", overflowY: "auto" }}>
                {abaUsuarioSalao === "membros" && (
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                      <span style={{ fontSize: "13px", color: "#cbd5e1" }}>
                        Usuários e operadores que possuem acesso específico a este salão:
                      </span>
                      <button
                        type="button"
                        onClick={() => setAbaUsuarioSalao("existente")}
                        style={{
                          background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                          color: "#fff",
                          border: "none",
                          borderRadius: "8px",
                          padding: "6px 14px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ➕ Adicionar Usuário
                      </button>
                    </div>

                    {/* Lista dos membros */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {(() => {
                        const mKeys = Array.isArray(salaoModalOpen.membros) ? salaoModalOpen.membros.map((k) => String(k).toLowerCase()) : [];
                        const mUsers = users.filter((u) => {
                          const uId = String(u.id || "").toLowerCase();
                          const uUsername = String(u.username || "").toLowerCase();
                          const uEmail = String(u.email || "").toLowerCase();
                          return mKeys.includes(uId) || mKeys.includes(uUsername) || mKeys.includes(uEmail);
                        });

                        if (mUsers.length === 0) {
                          return (
                            <div style={{ padding: "30px 20px", textAlign: "center", background: "#1e293b", borderRadius: "10px" }}>
                              <p style={{ margin: 0, color: "#94a3b8", fontSize: "13px" }}>
                                Nenhum usuário vinculado a este salão no momento.
                              </p>
                              <button
                                type="button"
                                onClick={() => setAbaUsuarioSalao("existente")}
                                style={{
                                  marginTop: "10px",
                                  background: "#ec4899",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: "6px",
                                  padding: "6px 12px",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Vincular Primeiro Usuário
                              </button>
                            </div>
                          );
                        }

                        return mUsers.map((mUser) => (
                          <div
                            key={mUser.id || mUser.email}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "10px 14px",
                              borderRadius: "10px",
                              background: "#1e293b",
                              border: "1px solid #334155",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                              <MiniAvatarItem user={mUser} />
                              <div>
                                <strong style={{ color: "#f8fafc", fontSize: "13.5px", display: "block" }}>
                                  {mUser.name}
                                </strong>
                                <span style={{ fontSize: "11.5px", color: "#94a3b8" }}>
                                  {mUser.email} • {mUser.whatsapp || "Sem telefone"} • {mUser.role}
                                </span>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  padding: "2px 8px",
                                  borderRadius: "6px",
                                  background: "rgba(16, 185, 129, 0.15)",
                                  color: "#34d399",
                                  border: "1px solid rgba(16, 185, 129, 0.3)",
                                }}
                              >
                                Acesso Salão ✓
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoverUsuarioDoContainerSalao(salaoModalOpen.id, mUser.username || mUser.email || mUser.id)}
                                title="Desvincular deste salão"
                                style={{
                                  background: "rgba(239, 68, 68, 0.15)",
                                  border: "1px solid rgba(239, 68, 68, 0.35)",
                                  color: "#f87171",
                                  borderRadius: "6px",
                                  padding: "5px 10px",
                                  fontSize: "11.5px",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                🗑️ Desvincular
                              </button>
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {abaUsuarioSalao === "existente" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        background: "rgba(56, 189, 248, 0.08)",
                        border: "1px solid rgba(56, 189, 248, 0.25)",
                        fontSize: "12.5px",
                        color: "#cbd5e1",
                      }}
                    >
                      <strong style={{ color: "#38bdf8", display: "block", marginBottom: "3px" }}>
                        🔗 Vincular Usuário Já Cadastrado no Sistema:
                      </strong>
                      Selecione qualquer usuário já existente para conceder acesso imediato e exclusivo ao salão <strong>"{salaoModalOpen.nome}"</strong>. A permissão da tela Salão de Beleza será concedida automaticamente.
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "6px" }}>
                        Selecione o Usuário:
                      </label>
                      <select
                        value={usuarioExistenteParaSalao}
                        onChange={(e) => setUsuarioExistenteParaSalao(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "11px 14px",
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "10px",
                          color: "#f8fafc",
                          fontSize: "13px",
                          outline: "none",
                        }}
                      >
                        <option value="">Escolha um usuário cadastrado no sistema...</option>
                        {users.map((u) => {
                          const jaVinculado = Array.isArray(salaoModalOpen.membros) && (
                            salaoModalOpen.membros.includes(String(u.id).toLowerCase()) ||
                            salaoModalOpen.membros.includes(String(u.username).toLowerCase()) ||
                            salaoModalOpen.membros.includes(String(u.email).toLowerCase())
                          );
                          return (
                            <option key={u.id || u.email} value={u.username || u.email || u.id}>
                              {u.name} ({u.email || u.username}) • {u.role} {jaVinculado ? " [Já Vinculado]" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={!usuarioExistenteParaSalao}
                      onClick={() => handleVincularUsuarioExistenteAoContainerSalao(salaoModalOpen.id)}
                      style={{
                        padding: "11px 20px",
                        background: usuarioExistenteParaSalao
                          ? "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)"
                          : "#334155",
                        color: usuarioExistenteParaSalao ? "#ffffff" : "#94a3b8",
                        border: "none",
                        borderRadius: "10px",
                        fontSize: "13px",
                        fontWeight: 800,
                        cursor: usuarioExistenteParaSalao ? "pointer" : "not-allowed",
                        alignSelf: "flex-end",
                      }}
                    >
                      🔗 Confirmar Vínculo ao Salão
                    </button>
                  </div>
                )}

                {abaUsuarioSalao === "novo" && (
                  <form onSubmit={(e) => handleCriarNovoUsuarioParaSalaoSubmit(salaoModalOpen.id, e)}>
                    <div
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        background: "rgba(168, 85, 247, 0.08)",
                        border: "1px solid rgba(168, 85, 247, 0.25)",
                        fontSize: "12.5px",
                        color: "#cbd5e1",
                        marginBottom: "16px",
                      }}
                    >
                      <strong style={{ color: "#c084fc", display: "block", marginBottom: "3px" }}>
                        ✨ Cadastrar Novo Usuário Diretamente para este Salão:
                      </strong>
                      O novo usuário será registrado no sistema e vinculado diretamente ao salão <strong>"{salaoModalOpen.nome}"</strong> com acesso específico e isolado.
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          Nome Completo: *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Beatriz Vasconcelos"
                          value={novoUsuarioParaSalao.nomeCompleto}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, nomeCompleto: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          E-mail de Acesso: *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="Ex: beatriz@salao.com"
                          value={novoUsuarioParaSalao.email}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, email: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          WhatsApp / Telefone: *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: (66) 99723-5560"
                          value={novoUsuarioParaSalao.whatsapp}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, whatsapp: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          Nome de Usuário (Username):
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: beatriz.salao"
                          value={novoUsuarioParaSalao.username}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, username: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          Senha Inicial: *
                        </label>
                        <input
                          type="password"
                          required
                          placeholder="Mínimo 3 dígitos"
                          value={novoUsuarioParaSalao.senha}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, senha: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                          Confirmar Senha: *
                        </label>
                        <input
                          type="password"
                          required
                          placeholder="Confirme a senha"
                          value={novoUsuarioParaSalao.confirmarSenha}
                          onChange={(e) => setNovoUsuarioParaSalao({ ...novoUsuarioParaSalao, confirmarSenha: e.target.value })}
                          style={{
                            width: "100%",
                            padding: "9px 12px",
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "18px" }}>
                      <button
                        type="submit"
                        style={{
                          padding: "10px 20px",
                          background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "10px",
                          fontSize: "13px",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          boxShadow: "0 4px 14px rgba(236, 72, 153, 0.4)",
                        }}
                      >
                        <span>🚀</span> Cadastrar e Conceder Acesso
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ========================================================= */}
      {/* MODAL DE CADASTRO DE NOVO SALÃO PELO ADMIN                */}
      {/* ========================================================= */}
      {showCreateSalaoModal && (
        <ModalPortal>
          <div
            className="filial-modal-overlay"
            onClick={() => setShowCreateSalaoModal(false)}
          >
            <div
              className="filial-modal-card"
              style={{
                maxWidth: "620px",
                border: "1.5px solid rgba(236, 72, 153, 0.5)",
                boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 40px rgba(236, 72, 153, 0.2)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="filial-modal-header"
                style={{
                  background: "linear-gradient(90deg, rgba(236, 72, 153, 0.18) 0%, rgba(139, 92, 246, 0.15) 100%)",
                  borderBottom: "1px solid rgba(236, 72, 153, 0.25)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                    }}
                  >
                    ✨
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "#ffffff" }}>
                      Cadastrar Novo Salão / Estúdio
                    </h3>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                      Cria um novo estabelecimento com ecossistema de dados 100% independente.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="filial-modal-close-btn"
                  onClick={() => setShowCreateSalaoModal(false)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCriarNovoSalaoAdmin} style={{ padding: "22px 24px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "5px" }}>
                      Nome do Salão / Estúdio: *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Studio Bella • Cabelo & Estética"
                      value={novoCadSalao.nome}
                      onChange={(e) => setNovoCadSalao({ ...novoCadSalao, nome: e.target.value })}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        background: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: "8px",
                        color: "#f8fafc",
                        fontSize: "13px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "5px" }}>
                        Responsável:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Josafá Santos"
                        value={novoCadSalao.responsavel}
                        onChange={(e) => setNovoCadSalao({ ...novoCadSalao, responsavel: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#f8fafc",
                          fontSize: "13px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "5px" }}>
                        WhatsApp do Salão:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: (66) 99723-5560"
                        value={novoCadSalao.telefone}
                        onChange={(e) => setNovoCadSalao({ ...novoCadSalao, telefone: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#f8fafc",
                          fontSize: "13px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "5px" }}>
                        Cidade & Estado:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Tangará da Serra - MT"
                        value={novoCadSalao.cidade}
                        onChange={(e) => setNovoCadSalao({ ...novoCadSalao, cidade: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#f8fafc",
                          fontSize: "13px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#cbd5e1", marginBottom: "5px" }}>
                        Slogan:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Realçando sua melhor versão"
                        value={novoCadSalao.slogan}
                        onChange={(e) => setNovoCadSalao({ ...novoCadSalao, slogan: e.target.value })}
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "8px",
                          color: "#f8fafc",
                          fontSize: "13px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  </div>

                  {/* Ramos de Atuação Liberados para o Novo Salão */}
                  <div
                    style={{
                      background: "rgba(15, 23, 42, 0.6)",
                      border: "1px solid rgba(236, 72, 153, 0.3)",
                      borderRadius: "10px",
                      padding: "12px 14px",
                    }}
                  >
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#f472b6", marginBottom: "8px" }}>
                      🎯 Ramos & Serviços Liberados para este Salão:
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
                      {RAMOS_SALOES.map((ramo) => {
                        const sel = (novoCadSalao.ramosAtivos || []).includes(ramo.id);
                        return (
                          <button
                            key={ramo.id}
                            type="button"
                            onClick={() => {
                              const atuais = novoCadSalao.ramosAtivos || [];
                              let novos;
                              if (atuais.includes(ramo.id)) {
                                if (atuais.length === 1) return;
                                novos = atuais.filter((r) => r !== ramo.id);
                              } else {
                                novos = [...atuais, ramo.id];
                              }
                              setNovoCadSalao({
                                ...novoCadSalao,
                                ramosAtivos: novos,
                                ramoPrincipal: novos.includes(novoCadSalao.ramoPrincipal) ? novoCadSalao.ramoPrincipal : novos[0],
                              });
                            }}
                            style={{
                              padding: "7px 10px",
                              borderRadius: "8px",
                              border: sel ? `1.5px solid ${ramo.cor}` : "1px solid rgba(255, 255, 255, 0.1)",
                              background: sel ? `${ramo.cor}25` : "rgba(30, 41, 59, 0.6)",
                              color: sel ? "#fff" : "#94a3b8",
                              fontSize: "11.5px",
                              fontWeight: sel ? 700 : 500,
                              cursor: "pointer",
                              textAlign: "left",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <span>{ramo.icone}</span>
                            <span style={{ flex: 1 }}>{ramo.curto}</span>
                            <span>{sel ? "✓" : "+"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
                  <button
                    type="button"
                    onClick={() => setShowCreateSalaoModal(false)}
                    style={{
                      padding: "9px 16px",
                      background: "#334155",
                      color: "#cbd5e1",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: "9px 20px",
                      background: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "13px",
                      fontWeight: 800,
                      cursor: "pointer",
                      boxShadow: "0 4px 14px rgba(236, 72, 153, 0.4)",
                    }}
                  >
                    ✨ Salvar e Criar Container
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
      {filialModalOpen && (
        <ModalPortal>
          <div
            className="filial-modal-overlay"
            onClick={() => setFilialModalOpen(null)}
          >
            <div
              className="filial-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header do Modal */}
              <div className="filial-modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      background: filialModalOpen === "RH"
                        ? "linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(5, 150, 105, 0.35))"
                        : getFazendaConfig(filialModalOpen)
                          ? getFazendaConfig(filialModalOpen).gradient
                          : "linear-gradient(135deg, rgba(56, 189, 248, 0.2), rgba(37, 99, 235, 0.25))",
                      border: `1px solid ${filialModalOpen === "RH"
                        ? "rgba(52, 211, 153, 0.4)"
                        : getFazendaConfig(filialModalOpen)
                          ? getFazendaConfig(filialModalOpen).accentColor
                          : "rgba(56, 189, 248, 0.4)"
                        }`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                      boxShadow: getFazendaConfig(filialModalOpen)
                        ? `0 0 16px ${getFazendaConfig(filialModalOpen).glowColor}`
                        : undefined,
                    }}
                  >
                    {filialModalOpen === "RH"
                      ? "👥"
                      : getFazendaConfig(filialModalOpen)
                        ? getFazendaConfig(filialModalOpen).icon
                        : "🏢"}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: "19px", color: "#f8fafc", fontWeight: 800 }}>
                        {filialModalOpen === "RH"
                          ? "Container RH - Recursos Humanos"
                          : filialModalOpen === "Fazendas"
                            ? "Container Fazendas - Unidades Rurais"
                            : getFazendaConfig(filialModalOpen)
                              ? `${filialModalOpen} - Unidade Rural`
                              : filialModalOpen}
                      </h2>
                      {filialModalOpen === "Fazendas" ? (
                        <span className="fazenda-modal-badge fazenda-triunfo">
                          <span className="fazenda-modal-pulse-dot" />
                          🚀 ANIMAÇÃO JSA ATIVA (Mesmo com Recursos Humanos)
                        </span>
                      ) : getFazendaConfig(filialModalOpen) ? (
                        <span className={`fazenda-modal-badge ${getFazendaConfig(filialModalOpen).badgeClass}`}>
                          <span className="fazenda-modal-pulse-dot" />
                          🚀 ANIMAÇÃO JSA ATIVA
                        </span>
                      ) : null}
                      <span
                        style={{
                          fontSize: "11.5px",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          background: usersDaFilialAtual.length > 0
                            ? filialModalOpen === "RH"
                              ? "rgba(16, 185, 129, 0.15)"
                              : getFazendaConfig(filialModalOpen)
                                ? "rgba(34, 197, 94, 0.15)"
                                : "rgba(56, 189, 248, 0.15)"
                            : "rgba(148, 163, 184, 0.1)",
                          color: usersDaFilialAtual.length > 0
                            ? filialModalOpen === "RH"
                              ? "#34d399"
                              : getFazendaConfig(filialModalOpen)
                                ? getFazendaConfig(filialModalOpen).accentColor
                                : "#38bdf8"
                            : "#94a3b8",
                          border: `1px solid ${usersDaFilialAtual.length > 0
                            ? filialModalOpen === "RH"
                              ? "rgba(52, 211, 153, 0.3)"
                              : getFazendaConfig(filialModalOpen)
                                ? getFazendaConfig(filialModalOpen).accentColor
                                : "rgba(56, 189, 248, 0.3)"
                            : "rgba(148, 163, 184, 0.2)"
                            }`,
                          fontWeight: 700,
                        }}
                      >
                        {usersDaFilialAtual.length} {usersDaFilialAtual.length === 1 ? "usuário" : "usuários"}
                      </span>
                      {usersDaFilialAtual.filter((u) => Boolean(u.isOnline || u.is_currently_online || u.online)).length > 0 && (
                        <span
                          style={{
                            fontSize: "11.5px",
                            padding: "2px 8px",
                            borderRadius: "12px",
                            background: "rgba(34, 197, 94, 0.15)",
                            color: "#4ade80",
                            border: "1px solid rgba(34, 197, 94, 0.3)",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#4ade80" }} />
                          {usersDaFilialAtual.filter((u) => Boolean(u.isOnline || u.is_currently_online || u.online)).length} online
                        </span>
                      )}
                    </div>
                    <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#94a3b8" }}>
                      {filialModalOpen === "RH"
                        ? "Usuários e colaboradores vinculados ao setor de Recursos Humanos"
                        : filialModalOpen === "Fazendas"
                          ? "Unidades Rurais integradas. Usuários mantêm a animação e marca JSA Soluções Tecnológicas (inclusive ao receber liberação de RH)."
                          : getFazendaConfig(filialModalOpen)
                            ? `Colaboradores cadastrados e vinculados às operações da ${filialModalOpen} (Animação JSA)`
                            : `Usuários cadastrados e designados para a ${filialModalOpen} (Animação Big Master)`}
                    </p>
                  </div>
                </div>

                {/* Barra de Ações do Header do Modal */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  {filialModalOpen === "RH" && (
                    <button
                      type="button"
                      onClick={() => navigate("/recursos-humanos")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                        color: "#ffffff",
                        border: "1px solid #34d399",
                        borderRadius: "8px",
                        padding: "6px 12px",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        boxShadow: "0 2px 8px rgba(16, 185, 129, 0.3)",
                        transition: "all 0.2s",
                      }}
                    >
                      <span>👥 Painel de Recursos Humanos</span>
                      <span>➔</span>
                    </button>
                  )}
                  <input
                    type="text"
                    placeholder={`Buscar em ${filialModalOpen}...`}
                    value={filialModalSearch}
                    onChange={(e) => setFilialModalSearch(e.target.value)}
                    style={{
                      background: "rgba(15, 23, 42, 0.8)",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#fff",
                      padding: "7px 12px",
                      fontSize: "12.5px",
                      outline: "none",
                      minWidth: "180px",
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => handleOpenCreateForFilial(filialModalOpen)}
                    style={{
                      background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                      border: "none",
                      color: "#fff",
                      borderRadius: "8px",
                      padding: "7px 12px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      whiteSpace: "nowrap",
                    }}
                    title="Cadastrar novo usuário diretamente nesta filial"
                  >
                    ➕ Novo Usuário
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilialModalOpen(null)}
                    className="close-btn"
                    style={{
                      fontSize: "22px",
                      lineHeight: 1,
                      padding: "4px 8px",
                      color: "#94a3b8",
                      cursor: "pointer",
                    }}
                    title="Fechar (ESC)"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Corpo do Modal: Grid com os Cards Originais dos Usuários */}
              <div className="filial-modal-body">
                {filialModalOpen === "Fazendas" && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "wrap",
                      padding: "10px 14px",
                      marginBottom: "14px",
                      background: "rgba(15, 23, 42, 0.75)",
                      borderRadius: "8px",
                      border: "1px solid rgba(234, 179, 8, 0.25)",
                    }}
                  >
                    <span style={{ fontSize: "11.5px", color: "#eab308", fontWeight: 700, marginRight: "4px" }}>
                      🌾 Filtrar Unidade Rural:
                    </span>
                    {["Todas as Fazendas", "Fazenda Triunfo", "Fazenda Água Boa", "Fazenda Nego Velho", "Geral"].map((sub) => {
                      const isSel = subFiltroFazenda === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setSubFiltroFazenda(sub)}
                          style={{
                            background: isSel ? "linear-gradient(135deg, #eab308 0%, #ca8a04 100%)" : "rgba(30, 41, 59, 0.8)",
                            color: isSel ? "#000000" : "#cbd5e1",
                            border: `1px solid ${isSel ? "#fde047" : "rgba(255, 255, 255, 0.12)"}`,
                            padding: "4px 10px",
                            borderRadius: "14px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {sub === "Todas as Fazendas" ? "🌐 Todas as Fazendas" : sub}
                        </button>
                      );
                    })}
                  </div>
                )}
                {usersDaFilialAtual.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "48px 20px",
                      background: "rgba(15, 23, 42, 0.4)",
                      borderRadius: "12px",
                      border: "1px dashed rgba(255, 255, 255, 0.12)",
                      color: "#94a3b8",
                      fontSize: "14px",
                    }}
                  >
                    <span style={{ fontSize: "36px", display: "block", marginBottom: "10px" }}>👥</span>
                    Nenhum usuário encontrado para a <strong>{filialModalOpen}</strong>
                    {filialModalSearch ? ` com o termo "${filialModalSearch}"` : ""}.
                    <div style={{ marginTop: "16px" }}>
                      <button
                        type="button"
                        onClick={() => handleOpenCreateForFilial(filialModalOpen)}
                        className="create-user-btn"
                        style={{ margin: "0 auto", display: "inline-flex" }}
                      >
                        ➕ Cadastrar Usuário para {filialModalOpen}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="users-grid">
                    {usersDaFilialAtual.map((u) => {
                      const isMasterAdmin = isMasterAdminAccount(u);
                      const isOnline = Boolean(u.isOnline || u.is_currently_online || u.online);

                      // Cálculo do tempo de atividade (Online)
                      let tempoAtivoTexto = "-";
                      if (isOnline) {
                        const loginTs = u.lastLoginAt
                          ? new Date(u.lastLoginAt).getTime()
                          : (u.lastSeenAt ? new Date(u.lastSeenAt).getTime() : nowTs);
                        const segsAtivo = Math.max(0, Math.floor((nowTs - loginTs) / 1000));
                        tempoAtivoTexto = `Ativo há ${formatarTempo(segsAtivo)}`;
                      }

                      // Cálculo do tempo de inatividade (Offline)
                      let tempoInativoTexto = "-";
                      if (!isOnline) {
                        const ultimoVistoTs = u.lastSeenAt
                          ? new Date(u.lastSeenAt).getTime()
                          : (u.lastLogoutAt
                            ? new Date(u.lastLogoutAt).getTime()
                            : (u.lastLoginAt
                              ? new Date(u.lastLoginAt).getTime()
                              : (u.createdAt ? new Date(u.createdAt).getTime() : null)));

                        if (ultimoVistoTs) {
                          const segsInativo = Math.max(0, Math.floor((nowTs - ultimoVistoTs) / 1000));
                          tempoInativoTexto = `Offline há ${formatarTempo(segsInativo)}`;
                        } else {
                          tempoInativoTexto = "Sem registros de acesso";
                        }
                      }

                      const uFazenda = getFazendaConfig(u.filial);

                      return (
                        <div
                          key={u.id || u.email}
                          className={`user-card ${uFazenda ? `fazenda-user-card ${uFazenda.badgeClass}` : ""}`}
                          style={{
                            borderColor: isOnline
                              ? uFazenda
                                ? uFazenda.accentColor
                                : "#38a169"
                              : uFazenda
                                ? "rgba(234, 179, 8, 0.35)"
                                : "#2a2a2a",
                          }}
                        >
                          {/* Header do Card */}
                          <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                              {isOnline ? (
                                <span className="status-badge status-online">
                                  <span className="status-dot"></span> Online
                                </span>
                              ) : (
                                <span className="status-badge status-offline">
                                  <span className="status-dot"></span> Offline
                                </span>
                              )}
                            </div>

                            <div>
                              {isMasterAdmin ? (
                                <span className="badge-admin">👑 JSA ADMIN</span>
                              ) : String(u.role || "").toUpperCase() === "ADMIN" ? (
                                <span className="badge-admin" style={{ background: "linear-gradient(135deg, rgba(217,119,6,0.35) 0%, rgba(245,158,11,0.2) 100%)", color: "#fbbf24", border: "1px solid rgba(245,158,11,0.4)" }}>👑 ADMIN</span>
                              ) : (
                                <span className="badge-user">👤 USUÁRIO</span>
                              )}
                            </div>
                          </div>

                          {/* Informações do Usuário */}
                          <div className="card-body">
                            {/* Topo do Card: Avatar do Usuário com Indicador */}
                            <div className="user-card-top">
                              <UserAvatarView user={u} isOnline={isOnline} />

                              <div className="user-card-title-group">
                                <h3 className="user-name" title={`${u.name} ${u.surname || ""}`}>
                                  {u.name} {u.surname ? u.surname : ""}
                                </h3>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
                                  <span className="user-subtitle">ID #{u.id}</span>
                                  {(() => {
                                    const isUserBlocked = u.status === "inativo" || u.ativo === false || u.blocked;
                                    return (
                                      <span
                                        style={{
                                          fontSize: "10.5px",
                                          fontWeight: 700,
                                          padding: "1px 7px",
                                          borderRadius: "10px",
                                          border: isUserBlocked ? "1px solid rgba(239, 68, 68, 0.45)" : "1px solid rgba(34, 197, 94, 0.45)",
                                          background: isUserBlocked ? "rgba(239, 68, 68, 0.15)" : "rgba(34, 197, 94, 0.15)",
                                          color: isUserBlocked ? "#fca5a5" : "#86efac",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "4px",
                                        }}
                                        title={isUserBlocked ? "Usuário com acesso bloqueado ao sistema" : "Usuário ativo com acesso liberado"}
                                      >
                                        <span>{isUserBlocked ? "🔴" : "🟢"}</span>
                                        {isUserBlocked ? "Inativo (Bloqueado)" : "Ativo"}
                                      </span>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>

                            {/* ANIMAÇÃO COM O NOME DA FAZENDA DE CADASTRO */}
                            {uFazenda && (
                              <div className={`fazenda-user-animated-banner ${uFazenda.badgeClass}`}>
                                <div className="fazenda-banner-shimmer"></div>
                                <div className="fazenda-banner-inner">
                                  <div className="fazenda-banner-left">
                                    <span className="fazenda-banner-icon">{uFazenda.icon}</span>
                                    <div className="fazenda-banner-texts">
                                      <span className="fazenda-banner-tagline">FAZENDA DE CADASTRO</span>
                                      <span className="fazenda-banner-farm-name">{String(uFazenda?.name || '').toUpperCase()}</span>
                                    </div>
                                  </div>
                                  <div className="fazenda-banner-right">
                                    <span className="fazenda-banner-status-badge">
                                      <span className="fazenda-badge-pulse-ring"></span>
                                      CADASTRADO
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            <p className="user-detail">
                              <strong>Usuário (Login):</strong>{" "}
                              <span style={{ color: "#38bdf8", fontFamily: "monospace", fontWeight: 700 }}>
                                {u.username || `${u.name?.toLowerCase().replace(/\s+/g, '') || 'usuario'}.${u.surname?.toLowerCase().replace(/\s+/g, '') || ''}`}
                              </span>
                            </p>
                            <p className="user-detail">
                              <strong>E-mail:</strong> {u.email}
                            </p>
                            <p className="user-detail" style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              <strong>🏢 Filial:</strong>{" "}
                              {uFazenda ? (
                                <span className={`fazenda-filial-animated-pill ${uFazenda.badgeClass}`}>
                                  <span className="fazenda-pill-pulse-dot" />
                                  <span className="fazenda-pill-icon">{uFazenda.icon}</span>
                                  <strong className="fazenda-pill-name">{uFazenda.name}</strong>
                                </span>
                              ) : (
                                <span
                                  style={{
                                    color: "#38bdf8",
                                    fontWeight: 700,
                                    background: "rgba(56, 189, 248, 0.12)",
                                    border: "1px solid rgba(56, 189, 248, 0.3)",
                                    borderRadius: "4px",
                                    padding: "1px 8px",
                                    fontSize: "12px",
                                  }}
                                >
                                  {u.filial || "Filial 1"}
                                </span>
                              )}
                            </p>
                            {u.whatsapp && (
                              <p className="user-detail">
                                <strong>WhatsApp:</strong> {u.whatsapp}
                              </p>
                            )}

                            {/* Bloco de Atividade / Inatividade Detalhado */}
                            <div className="user-activity-box">
                              <div className="user-activity-row">
                                <span className="activity-label">
                                  <span>⏱️</span> Tempo de Atividade:
                                </span>
                                <span
                                  className="activity-value"
                                  style={{ color: isOnline ? "#4ade80" : "#64748b" }}
                                >
                                  {isOnline ? `🟢 ${tempoAtivoTexto}` : "Desconectado"}
                                </span>
                              </div>

                              <div className="user-activity-row">
                                <span className="activity-label">
                                  <span>💤</span> Tempo de Inatividade:
                                </span>
                                <span
                                  className="activity-value"
                                  style={{ color: !isOnline ? "#f87171" : "#4ade80" }}
                                >
                                  {!isOnline ? `⚪ ${tempoInativoTexto}` : "0s (Operando)"}
                                </span>
                              </div>

                              <div className="user-activity-row" style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "6px" }}>
                                <span className="activity-label" style={{ fontSize: "12px" }}>
                                  <span>📅</span> Último Acesso:
                                </span>
                                <span style={{ fontSize: "12px", color: "#cbd5e1" }}>
                                  {formatarDataHora(u.lastLoginAt || u.lastSeenAt || u.createdAt)}
                                </span>
                              </div>
                            </div>

                            {/* Telas Liberadas para o Usuário */}
                            <div style={{ marginTop: "10px", borderTop: "1px solid #283340", paddingTop: "8px" }}>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", display: "block", marginBottom: "4px" }}>
                                🖥️ Telas Liberadas:
                              </span>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                                {isMasterAdmin ? (
                                  <span style={{ fontSize: "10.5px", background: "rgba(239, 68, 68, 0.2)", color: "#fca5a5", border: "1px solid rgba(239, 68, 68, 0.4)", borderRadius: "4px", padding: "1px 6px", fontWeight: 700 }}>
                                    👑 Todas as Telas (*)
                                  </span>
                                ) : (
                                  SYSTEM_SCREENS.filter((s) => {
                                    const userPerms = Array.isArray(u.permissions) ? u.permissions : [];
                                    return userPerms.includes("*") || userPerms.includes(s.key) || s.isFixed;
                                  }).map((s) => (
                                    <span
                                      key={s.key}
                                      style={{
                                        fontSize: "10.5px",
                                        background: s.key === "prevencao" ? "rgba(0, 210, 255, 0.15)" : "#1e2632",
                                        color: s.key === "prevencao" ? "#38bdf8" : "#cbd5e1",
                                        border: s.key === "prevencao" ? "1px solid rgba(0, 210, 255, 0.35)" : "1px solid #334155",
                                        borderRadius: "4px",
                                        padding: "1px 6px",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "3px",
                                      }}
                                    >
                                      {s.icon} {s.label.split(" ")[0]}
                                    </span>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Botões de Ação Padronizados: Editar, Gerar Fatura, Desconectar e Excluir */}
                          <div className="card-footer">
                            <button
                              type="button"
                              className="edit-btn"
                              onClick={() => handleOpenEdit(u)}
                              title={`Editar ${u.name || u.username}`}
                            >
                              📝 Editar
                            </button>
                            <button
                              type="button"
                              className="fatura-btn"
                              onClick={() => handleGerarFaturaManual(u)}
                              title={`Gerar, editar ou cancelar faturas de ${u.name || u.username}`}
                            >
                              💳 Gerar Fatura
                            </button>
                            <button
                              type="button"
                              className="disconnect-btn"
                              disabled={isMasterAdmin}
                              onClick={() => handleDisconnectUser(u)}
                              title={isMasterAdmin ? "Administrador Principal não pode ser desconectado" : isOnline ? "Desconectar sessão imediatamente" : "Usuário já desconectado"}
                            >
                              🚫 Desconectar
                            </button>
                            <button
                              type="button"
                              className="delete-user-btn"
                              disabled={isMasterAdmin}
                              onClick={() => handlePromptExcluirUsuario(u)}
                              title={isMasterAdmin ? "Administrador Principal não pode ser excluído" : `Excluir permanentemente ${u.name || u.username}`}
                            >
                              🗑️ Excluir
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Rodapé do Modal */}
              <div className="filial-modal-footer">
                <span style={{ fontSize: "12.5px", color: "#94a3b8" }}>
                  Mostrando <strong>{usersDaFilialAtual.length}</strong> de <strong>{allUsersByFilial[filialModalOpen]?.length || 0}</strong> colaboradores de {filialModalOpen}
                </span>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => handleOpenCreateForFilial(filialModalOpen)}
                    style={{
                      background: "rgba(56, 189, 248, 0.15)",
                      border: "1px solid rgba(56, 189, 248, 0.35)",
                      color: "#38bdf8",
                      padding: "6px 14px",
                      borderRadius: "8px",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ➕ Novo Usuário nesta Filial
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilialModalOpen(null)}
                    style={{
                      background: "#334155",
                      border: "none",
                      color: "#fff",
                      padding: "6px 16px",
                      borderRadius: "8px",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal de Cadastro de Novo Usuário pelo Admin */}
      {showCreateModal && (
        <ModalPortal>
          <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
            <div className="modal-card" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>➕ Cadastrar Novo Usuário</h2>
              </div>

              <form onSubmit={handleCreateUserSubmit}>
                <div className="create-user-grid-form" style={{ marginTop: "14px" }}>
                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Nome Completo *</label>
                    <input
                      type="text"
                      placeholder="Ex: João da Silva"
                      value={newUserData.nomeCompleto}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewUserData({
                          ...newUserData,
                          nomeCompleto: val,
                          username: gerarUsername(val),
                        });
                      }}
                      required
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Login (nome.sobrenome) *</label>
                    <input
                      type="text"
                      placeholder="nome.sobrenome"
                      value={newUserData.username}
                      onChange={(e) => setNewUserData({ ...newUserData, username: e.target.value.toLowerCase().replace(/\s+/g, ".") })}
                      required
                      className="modal-input"
                      style={{ fontFamily: "monospace", color: "#38bdf8", fontWeight: 600 }}
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">CPF (Opcional)</label>
                    <input
                      type="text"
                      placeholder="000.000.000-00 (Opcional)"
                      value={newUserData.cpf}
                      onChange={(e) => setNewUserData({ ...newUserData, cpf: formatCPF(e.target.value) })}
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Data de Nascimento (Opcional)</label>
                    <input
                      type="date"
                      value={newUserData.dataNascimento}
                      onChange={(e) => setNewUserData({ ...newUserData, dataNascimento: e.target.value })}
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">E-mail *</label>
                    <input
                      type="email"
                      placeholder="usuario@jsa.com"
                      value={newUserData.email}
                      onChange={(e) => setNewUserData({ ...newUserData, email: e.target.value })}
                      required
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">WhatsApp *</label>
                    <input
                      type="text"
                      placeholder="(00) 00000-0000"
                      value={newUserData.whatsapp}
                      onChange={(e) => setNewUserData({ ...newUserData, whatsapp: formatWhatsApp(e.target.value) })}
                      required
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Filial *</label>
                    <select
                      value={newUserData.filial || "Filial 1"}
                      onChange={(e) => setNewUserData({ ...newUserData, filial: e.target.value })}
                      required
                      className="modal-input"
                      style={{
                        background: "#181d24",
                        color: "#38bdf8",
                        fontWeight: "bold",
                        cursor: "pointer",
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "6px",
                        border: "1px solid #334155",
                      }}
                    >
                      <optgroup label="🏢 Filiais Gerais (Animação Big Master & JSA)">
                        <option value="Todas as Filiais">🌐 Todas as Filiais (Acesso Global)</option>
                        {FILIAIS.filter((f) => !FAZENDAS.includes(f) && f !== "RH").map((f) => (
                          <option key={f} value={f}>
                            {f.startsWith("Filial ") && f !== "Filial Particular" ? `🛒 ${f} (Big Master)` : `🚀 ${f} (JSA Soluções)`}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="👥 Departamentos Especiais">
                        <option value="RH">👥 RH - Recursos Humanos</option>
                      </optgroup>
                      <optgroup label="🌾 Unidades Rurais / Fazendas (Animação JSA Fixada)">
                        {FAZENDAS.map((f) => {
                          const cfg = getFazendaConfig(f);
                          return (
                            <option key={f} value={f}>
                              {cfg?.icon || "🌾"} {f} (🚀 Animação JSA)
                            </option>
                          );
                        })}
                      </optgroup>
                    </select>

                    {/* Indicador de Marca e Animação Oficial */}
                    {(() => {
                      const brandInfo = determinarPerfilMarcaUsuario({ filial: newUserData.filial });
                      const isFaz = Boolean(getFazendaConfig(newUserData.filial) || String(newUserData.filial || "").toLowerCase().includes("fazenda"));
                      const isRh = String(newUserData.filial || "").toUpperCase() === "RH" || String(newUserData.filial || "").toLowerCase().includes("recursos");
                      return (
                        <div
                          style={{
                            marginTop: "8px",
                            padding: "8px 12px",
                            borderRadius: "8px",
                            background: brandInfo.isBigMaster ? "rgba(56, 189, 248, 0.1)" : "rgba(34, 197, 94, 0.1)",
                            border: `1px solid ${brandInfo.isBigMaster ? "rgba(56, 189, 248, 0.3)" : "rgba(34, 197, 94, 0.3)"}`,
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            fontSize: "12px",
                          }}
                        >
                          <span style={{ fontSize: "18px" }}>{brandInfo.isBigMaster ? "🛒" : "🚀"}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ color: brandInfo.isBigMaster ? "#38bdf8" : "#4ade80", display: "block" }}>
                              {brandInfo.isBigMaster ? "Animação & Marca: Big Master Supermercados" : "Animação & Marca: JSA Soluções Tecnológicas"}
                            </strong>
                            <span style={{ color: "#94a3b8", fontSize: "11px" }}>
                              {brandInfo.isBigMaster
                                ? "Usuários das Filiais 1 a 7 iniciam com a animação Big Master e têm a marca fixada no sistema."
                                : isFaz
                                  ? "Unidades Rurais / Fazendas utilizam a animação JSA (mantida mesmo ao conceder acesso a Recursos Humanos)."
                                  : isRh
                                    ? "Colaboradores do setor de Recursos Humanos utilizam a animação e marca institucional JSA Soluções Tecnológicas."
                                    : "Filial Particular utiliza a animação e marca institucional JSA Soluções Tecnológicas."}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Senha *</label>
                    <input
                      type="password"
                      placeholder="Mínimo 3 dígitos"
                      value={newUserData.senha}
                      onChange={(e) => setNewUserData({ ...newUserData, senha: e.target.value })}
                      required
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-section" style={{ margin: 0 }}>
                    <label className="modal-label">Confirmar Senha *</label>
                    <input
                      type="password"
                      placeholder="Repita a senha"
                      value={newUserData.confirmarSenha}
                      onChange={(e) => setNewUserData({ ...newUserData, confirmarSenha: e.target.value })}
                      required
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-footer" style={{ marginTop: "20px" }}>
                  <button type="submit" className="modal-btn modal-btn-save" disabled={isCreating}>
                    {isCreating ? "⏳ Cadastrando..." : "💾 Concluir Cadastro"}
                  </button>
                  <button type="button" className="modal-btn modal-btn-close" onClick={() => setShowCreateModal(false)}>
                    Fechar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Overlay de Loading (Ampulheta) */}
      {isLoading && (
        <ModalPortal>
          <div className="modal-overlay">
            <div className="loading-card">
              <div className="hourglass-icon">⏳</div>
              <h3 style={{ marginTop: "15px", color: "#fff" }}>
                Verificando permissões...
              </h3>
              <p style={{ color: "#aaa", fontSize: "14px", marginTop: "5px" }}>
                Carregando painel de acesso para <strong>{loadingUser?.name}</strong>
              </p>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal de Edição de Acesso */}
      {selectedUser && !isLoading && (
        <ModalPortal>
          <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
            <div className="modal-card edit-access-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header" style={{ marginBottom: "6px", display: "flex", justifyContent: "space-between", alignItems: "center", minWidth: 0, width: "100%", gap: "10px", flexWrap: "wrap" }}>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "16px",
                    color: "#f87171",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                    minWidth: "180px",
                  }}
                  title={`Editar Acesso: ${selectedUser.name}`}
                >
                  Editar Acesso: {selectedUser.name}
                </h2>

                {/* Botão de Aferição de Status: Ativo / Inativo */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={handleToggleAtivo}
                    disabled={isMasterAdminAccount(selectedUser)}
                    style={{
                      padding: "5px 14px",
                      borderRadius: "20px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: isMasterAdminAccount(selectedUser) ? "not-allowed" : "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      border: editAtivo ? "1px solid rgba(74, 222, 128, 0.5)" : "1px solid rgba(239, 68, 68, 0.5)",
                      background: editAtivo
                        ? "linear-gradient(135deg, rgba(22, 101, 52, 0.6) 0%, rgba(34, 197, 94, 0.25) 100%)"
                        : "linear-gradient(135deg, rgba(153, 27, 27, 0.6) 0%, rgba(239, 68, 68, 0.25) 100%)",
                      color: editAtivo ? "#86efac" : "#fca5a5",
                      boxShadow: editAtivo ? "0 0 10px rgba(34, 197, 94, 0.2)" : "0 0 10px rgba(239, 68, 68, 0.25)",
                      transition: "all 0.2s ease",
                    }}
                    title={
                      isMasterAdminAccount(selectedUser)
                        ? "Administrador Master é sempre ativo"
                        : editAtivo
                          ? "Clique para inativar / bloquear usuário"
                          : "Clique para ativar / liberar usuário"
                    }
                  >
                    <span style={{ fontSize: "13px" }}>{editAtivo ? "🟢" : "🔴"}</span>
                    <span>{editAtivo ? "Usuário Ativo" : "Usuário Inativo"}</span>
                    <span
                      style={{
                        fontSize: "9.5px",
                        padding: "1px 6px",
                        borderRadius: "8px",
                        background: editAtivo ? "rgba(34, 197, 94, 0.35)" : "rgba(239, 68, 68, 0.4)",
                        color: "#fff",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {editAtivo ? "LIBERADO" : "BLOQUEADO"}
                    </span>
                  </button>
                </div>
              </div>

              {feedbackMsg.text && (
                <div className={`feedback-msg ${feedbackMsg.type}`} style={{ padding: "6px", fontSize: "13px", marginBottom: "6px" }}>
                  {feedbackMsg.text}
                </div>
              )}

              {/* Alerta de Usuário Inativo */}
              {!editAtivo && (
                <div
                  style={{
                    background: "linear-gradient(135deg, rgba(153, 27, 27, 0.3) 0%, rgba(239, 68, 68, 0.12) 100%)",
                    border: "1px solid rgba(239, 68, 68, 0.5)",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    marginBottom: "6px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    color: "#fca5a5",
                    fontSize: "12px",
                  }}
                >
                  <span style={{ fontSize: "18px" }}>🚫</span>
                  <div>
                    <strong style={{ color: "#ef4444", display: "block" }}>
                      Usuário Inativo & Bloqueado no Sistema
                    </strong>
                    <span>
                      Quando inativo, o usuário fica completamente bloqueado sem acesso ao sistema. Suas permissões e privilégios de liberação ficam suspensos.
                    </span>
                  </div>
                </div>
              )}

              {/* Painel Superior 100% Fluido em 2 Colunas (Foto/Perfil/Filial + Senha) */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "8px", margin: "2px 0 6px 0", width: "100%", boxSizing: "border-box" }}>
                {/* Coluna Esquerda: Avatar + Nome + Perfil + Filial */}
                <div style={{ background: "#181d24", border: "1px solid #283340", borderRadius: "8px", padding: "8px 10px", display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                    <div
                      style={{
                        width: "38px",
                        height: "38px",
                        borderRadius: "50%",
                        overflow: "hidden",
                        cursor: "pointer",
                        border: "2px solid #3b82f6",
                        position: "relative",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "#1e2632",
                      }}
                      onClick={() => modalFileInputRef.current?.click()}
                      title="Clique para alterar foto"
                    >
                      {editAvatar ? (
                        <img src={editAvatar} alt={selectedUser.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <span style={{ fontSize: "1rem", fontWeight: "bold", color: "#93c5fd" }}>
                          {obterIniciais(selectedUser.name)}
                        </span>
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#f1f5f9",
                          display: "block",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={selectedUser.name}
                      >
                        {selectedUser.name}
                      </span>
                      <span style={{ fontSize: "11px", color: isMasterAdminAccount(selectedUser) ? "#f87171" : editRole === "ADMIN" ? "#fbbf24" : "#94a3b8", display: "block" }}>
                        {isMasterAdminAccount(selectedUser) ? "👑 Administrador Master" : editRole === "ADMIN" ? "👑 Administrador" : "👤 Operador de Sistema"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => modalFileInputRef.current?.click()}
                      style={{
                        background: "rgba(59, 130, 246, 0.15)",
                        border: "1px solid #3b82f6",
                        color: "#93c5fd",
                        padding: "4px 8px",
                        borderRadius: "5px",
                        cursor: "pointer",
                        fontSize: "11px",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      📷 Foto
                    </button>
                    {editAvatar && (
                      <button
                        type="button"
                        onClick={() => setEditAvatar(null)}
                        style={{
                          background: "rgba(239, 68, 68, 0.15)",
                          border: "1px solid #ef4444",
                          color: "#fca5a5",
                          padding: "4px 6px",
                          borderRadius: "5px",
                          cursor: "pointer",
                          fontSize: "11px",
                          flexShrink: 0,
                        }}
                        title="Remover foto"
                      >
                        🗑️
                      </button>
                    )}
                    <input
                      type="file"
                      ref={modalFileInputRef}
                      accept="image/*"
                      onChange={handleModalAvatarUpload}
                      style={{ display: "none" }}
                    />
                  </div>

                  {/* Seleção de Filial Integrada */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "4px", minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <label style={{ fontSize: "11.5px", color: "#94a3b8", fontWeight: 700, whiteSpace: "nowrap" }}>
                        🏢 Filial:
                      </label>
                      <select
                        value={editFilial}
                        onChange={(e) => setEditFilial(e.target.value)}
                        className="modal-input"
                        style={{
                          padding: "4px 8px",
                          background: "#11161d",
                          color: "#38bdf8",
                          fontWeight: "bold",
                          fontSize: "12px",
                          border: "1px solid #334155",
                          borderRadius: "5px",
                          cursor: "pointer",
                          height: "28px",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <optgroup label="🏢 Filiais Gerais (Animação Big Master & JSA)">
                          <option value="Todas as Filiais">🌐 Todas as Filiais (Acesso Global)</option>
                          {FILIAIS.filter((f) => !FAZENDAS.includes(f) && f !== "RH").map((f) => (
                            <option key={f} value={f}>
                              {f.startsWith("Filial ") && f !== "Filial Particular" ? `🛒 ${f} (Big Master)` : `🚀 ${f} (JSA Soluções)`}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="👥 Departamentos Especiais">
                          <option value="RH">👥 RH - Recursos Humanos</option>
                        </optgroup>
                        <optgroup label="🌾 Unidades Rurais / Fazendas (Animação JSA Fixada)">
                          {FAZENDAS.map((f) => {
                            const cfg = getFazendaConfig(f);
                            return (
                              <option key={f} value={f}>
                                {cfg?.icon || "🌾"} {f} (🚀 Animação JSA)
                              </option>
                            );
                          })}
                        </optgroup>
                      </select>
                    </div>

                    {/* Indicador Visual de Marca e Animação Oficial */}
                    {(() => {
                      const brandInfo = determinarPerfilMarcaUsuario({ filial: editFilial, permissions: selectedPermissions });
                      const isFaz = Boolean(getFazendaConfig(editFilial) || String(editFilial || "").toLowerCase().includes("fazenda"));
                      return (
                        <div
                          style={{
                            marginTop: "2px",
                            padding: "5px 8px",
                            borderRadius: "5px",
                            background: brandInfo.isBigMaster ? "rgba(56, 189, 248, 0.1)" : "rgba(34, 197, 94, 0.1)",
                            border: `1px solid ${brandInfo.isBigMaster ? "rgba(56, 189, 248, 0.3)" : "rgba(34, 197, 94, 0.3)"}`,
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "10.5px",
                          }}
                        >
                          <span style={{ fontSize: "14px" }}>{brandInfo.isBigMaster ? "🛒" : "🚀"}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ color: brandInfo.isBigMaster ? "#38bdf8" : "#4ade80", display: "block" }}>
                              {brandInfo.isBigMaster ? "Marca & Animação: Big Master Supermercados" : "Marca & Animação: JSA Soluções Tecnológicas"}
                            </strong>
                            <span style={{ color: "#94a3b8", fontSize: "10px" }}>
                              {brandInfo.isBigMaster
                                ? "Filiais 1 a 7: animação Big Master e marca fixada no sistema."
                                : isFaz
                                  ? "Fazendas: Animação JSA garantida (mantida mesmo com permissões de RH)."
                                  : "Filial Particular: Animação e marca institucional JSA."}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Aferição de Status: Ativo / Inativo com Botão */}
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    borderTop: "1px solid rgba(255,255,255,0.06)",
                    paddingTop: "6px",
                    marginTop: "2px",
                  }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 700 }}>
                        ⚡ Status da Conta:
                      </span>
                      <span style={{ fontSize: "11.5px", color: editAtivo ? "#4ade80" : "#f87171", fontWeight: 700 }}>
                        {editAtivo ? "🟢 Ativo (Acesso Liberado)" : "🔴 Inativo (Bloqueado sem Acesso)"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAtivo}
                      disabled={isMasterAdminAccount(selectedUser)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: isMasterAdminAccount(selectedUser) ? "not-allowed" : "pointer",
                        border: editAtivo ? "1px solid #ef4444" : "1px solid #22c55e",
                        background: editAtivo ? "rgba(239, 68, 68, 0.15)" : "rgba(34, 197, 94, 0.2)",
                        color: editAtivo ? "#fca5a5" : "#86efac",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                      title={isMasterAdminAccount(selectedUser) ? "Administrador Master é sempre ativo" : editAtivo ? "Inativar este usuário" : "Ativar este usuário"}
                    >
                      {editAtivo ? "🚫 Inativar / Bloquear" : "✅ Ativar Usuário"}
                    </button>
                  </div>
                </div>

                {/* Coluna Direita: Tipo de Acesso e Alterar Senha */}
                <div style={{ background: "#181d24", border: "1px solid #283340", borderRadius: "8px", padding: "10px", display: "flex", flexDirection: "column", justifyContent: "center", gap: "8px", minWidth: 0 }}>
                  {/* Seletor de Perfil: USUÁRIO ou ADMIN */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingBottom: "8px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <label style={{ fontSize: "11.5px", color: "#94a3b8", fontWeight: 700, display: "flex", alignItems: "center", gap: "5px" }}>
                        <span>🛡️ Perfil de Acesso:</span>
                      </label>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 800,
                          padding: "2px 7px",
                          borderRadius: "4px",
                          letterSpacing: "0.5px",
                          background: editRole === "ADMIN" ? "rgba(245, 158, 11, 0.2)" : "rgba(59, 130, 246, 0.2)",
                          color: editRole === "ADMIN" ? "#fbbf24" : "#60a5fa",
                          border: `1px solid ${editRole === "ADMIN" ? "rgba(245, 158, 11, 0.4)" : "rgba(59, 130, 246, 0.4)"}`,
                        }}
                      >
                        {editRole === "ADMIN" ? "👑 ADMIN ATIVO" : "👤 USUÁRIO ATIVO"}
                      </span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => handleSelectRole("USER")}
                        disabled={isMasterAdminAccount(selectedUser)}
                        title={isMasterAdminAccount(selectedUser) ? "O Administrador Master não pode ser alterado para Usuário Comum" : "Conceder perfil padrão de Usuário Comum"}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: isMasterAdminAccount(selectedUser) ? "not-allowed" : "pointer",
                          transition: "all 0.2s ease",
                          border: editRole === "USER" ? "1.5px solid #3b82f6" : "1px solid #334155",
                          background: editRole === "USER"
                            ? "linear-gradient(135deg, rgba(37,99,235,0.35) 0%, rgba(59,130,246,0.18) 100%)"
                            : "#0f172a",
                          color: editRole === "USER" ? "#93c5fa" : "#64748b",
                          boxShadow: editRole === "USER" ? "0 0 10px rgba(59,130,246,0.25)" : "none",
                          opacity: isMasterAdminAccount(selectedUser) ? 0.4 : 1,
                        }}
                      >
                        <span>👤 USUÁRIO</span>
                        {editRole === "USER" && <span style={{ fontSize: "11px", fontWeight: "bold" }}>●</span>}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectRole("ADMIN")}
                        disabled={isMasterAdminAccount(selectedUser)}
                        title={isMasterAdminAccount(selectedUser) ? "Administrador Master já possui privilégios de Admin" : "Conceder perfil de Administrador e carregar todas as telas"}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: isMasterAdminAccount(selectedUser) ? "not-allowed" : "pointer",
                          transition: "all 0.2s ease",
                          border: editRole === "ADMIN" ? "1.5px solid #f59e0b" : "1px solid #334155",
                          background: editRole === "ADMIN"
                            ? "linear-gradient(135deg, rgba(217,119,6,0.35) 0%, rgba(245,158,11,0.18) 100%)"
                            : "#0f172a",
                          color: editRole === "ADMIN" ? "#fde047" : "#64748b",
                          boxShadow: editRole === "ADMIN" ? "0 0 10px rgba(245,158,11,0.25)" : "none",
                          opacity: isMasterAdminAccount(selectedUser) ? 0.4 : 1,
                        }}
                      >
                        <span>👑 ADMIN</span>
                        {editRole === "ADMIN" && <span style={{ fontSize: "11px", fontWeight: "bold" }}>●</span>}
                      </button>
                    </div>
                  </div>

                  {/* Alterar Senha */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "11.5px", color: "#94a3b8", fontWeight: 700 }}>
                      🔑 Alterar Senha do Usuário:
                    </label>
                    <div className="inline-form" style={{ display: "flex", gap: "6px", width: "100%", minWidth: 0 }}>
                      <input
                        type="text"
                        placeholder="Nova senha..."
                        value={manualPassword}
                        onChange={(e) => setManualPassword(e.target.value)}
                        className="modal-input"
                        style={{ padding: "4px 8px", fontSize: "12px", height: "28px", flex: 1, minWidth: 0 }}
                      />
                      <button
                        className="modal-btn modal-btn-generate"
                        onClick={handleGenerateRandomPassword}
                        type="button"
                        style={{ height: "28px", padding: "0 10px", fontSize: "11px", fontWeight: "bold", whiteSpace: "nowrap", flexShrink: 0 }}
                      >
                        ⚡ Gerar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Seção 3: Permissões de Telas e Módulos do Sistema */}
              {showPermissionsSection && !isMasterAdminAccount(selectedUser) && (() => {
                const countLiberadas = SYSTEM_SCREENS.filter(
                  (s) => selectedPermissions.includes(s.key) || s.isFixed
                ).length;

                return (
                  <div
                    id="secao-telas-modulos"
                    className="modal-section"
                    style={{
                      marginTop: "8px",
                      opacity: editAtivo ? 1 : 0.45,
                      pointerEvents: editAtivo ? "auto" : "none",
                      transition: "opacity 0.2s ease",
                      border: editRole === "ADMIN" ? "1px solid rgba(245, 158, 11, 0.35)" : "1px solid rgba(59, 130, 246, 0.25)",
                      borderRadius: "8px",
                      padding: "10px",
                      background: editRole === "ADMIN" ? "rgba(245, 158, 11, 0.03)" : "rgba(15, 23, 42, 0.3)",
                    }}
                  >
                    <div className="permissions-header-bar">
                      <div className="permissions-title-count" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span>🖥️ Telas e Módulos do Sistema</span>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "4px",
                            background: editRole === "ADMIN" ? "rgba(245, 158, 11, 0.2)" : "rgba(59, 130, 246, 0.2)",
                            color: editRole === "ADMIN" ? "#fbbf24" : "#60a5fa",
                            border: `1px solid ${editRole === "ADMIN" ? "rgba(245, 158, 11, 0.4)" : "rgba(59, 130, 246, 0.4)"}`,
                          }}
                        >
                          {editRole === "ADMIN" ? "👑 Privilégios ADMIN (Telas Liberadas)" : "👤 Acesso USUÁRIO (Telas Liberadas)"}
                        </span>
                        {editAtivo ? (
                          <span className="permissions-count-badge">
                            {countLiberadas} de {SYSTEM_SCREENS.length} {countLiberadas === 1 ? "liberada" : "liberadas"}
                          </span>
                        ) : (
                          <span style={{ fontSize: "11px", color: "#fca5a5", background: "rgba(239, 68, 68, 0.25)", border: "1px solid rgba(239, 68, 68, 0.4)", padding: "2px 8px", borderRadius: "4px", fontWeight: "bold" }}>
                            🔒 Permissões Suspensas (Usuário Inativo)
                          </span>
                        )}
                      </div>

                      <div className="permissions-quick-actions">
                        <button
                          type="button"
                          className="quick-action-btn"
                          onClick={handleSelectAllPermissions}
                        >
                          ✅ Marcar Todas
                        </button>
                        <button
                          type="button"
                          className="quick-action-btn"
                          onClick={handleClearAllPermissions}
                          title="Voltar apenas para a tela padrão (Atendimento & Chamados)"
                        >
                          🔒 Padrão (Fixas)
                        </button>
                      </div>
                    </div>

                    <div className="permissions-grid-modal">
                      {SYSTEM_SCREENS.map((screen) => {
                        const isGranted = selectedPermissions.includes(screen.key) || screen.isFixed;
                        return (
                          <div
                            key={screen.key}
                            className={`permission-item-card ${isGranted ? "granted" : ""} ${screen.isFixed ? "fixed-card" : ""}`}
                            onClick={() => handleTogglePermission(screen.key)}
                            title={screen.isFixed ? "Tela fixa padrão para todos os usuários" : screen.desc}
                          >
                            <div className="permission-item-left">
                              <span className="permission-item-icon">{screen.icon}</span>
                              <div className="permission-item-info">
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span className="permission-item-name">{screen.label}</span>
                                  {screen.isFixed && (
                                    <span style={{ fontSize: "10px", background: "rgba(59, 130, 246, 0.2)", color: "#60a5fa", padding: "1px 5px", borderRadius: "4px", fontWeight: "bold" }}>
                                      FIXA
                                    </span>
                                  )}
                                </div>
                                <span className="permission-item-route">{screen.path}</span>
                              </div>
                            </div>

                            <div className="permission-switch" />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Rodapé do Modal */}
              <div className="modal-footer" style={{ marginTop: "15px" }}>
                <button className="modal-btn modal-btn-save" onClick={handleSaveAll} disabled={isSavingUser}>
                  {isSavingUser ? "💾 Salvando..." : "💾 Salvar Alterações"}
                </button>
                <button className="modal-btn modal-btn-close" onClick={() => setSelectedUser(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal Customizado do Sistema: Confirmar Desconectar Todos os Usuários */}
      {showDisconnectAllModal && (
        <ModalPortal>
          <div className="modal-overlay" onClick={() => !isDisconnectingAll && setShowDisconnectAllModal(false)}>
            <div
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: "460px",
                width: "92%",
                padding: "22px 24px",
                borderRadius: "14px",
                background: "linear-gradient(145deg, #1b1e24 0%, #13161a 100%)",
                border: "1px solid rgba(239, 68, 68, 0.4)",
                boxShadow: "0 12px 40px rgba(0, 0, 0, 0.7), 0 0 25px rgba(220, 38, 38, 0.2)",
                textAlign: "center",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "50%",
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "2px solid #ef4444",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "26px",
                  margin: "0 auto 12px auto",
                }}
              >
                ⚠️
              </div>

              <h3 style={{ margin: "0 0 8px 0", fontSize: "18px", color: "#f87171", fontWeight: 800 }}>
                Desconectar Todos os Usuários
              </h3>

              <p style={{ margin: "0 0 14px 0", fontSize: "13.5px", color: "#cbd5e1", lineHeight: 1.5 }}>
                Tem certeza que deseja desconectar <strong>TODOS os usuários</strong> do sistema agora?
              </p>

              <div
                style={{
                  background: "rgba(0, 0, 0, 0.35)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: "8px",
                  padding: "10px 14px",
                  marginBottom: "18px",
                  textAlign: "left",
                  fontSize: "12px",
                  color: "#94a3b8",
                  lineHeight: 1.45,
                }}
              >
                <p style={{ margin: "0 0 6px 0", display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>🔄</span> <span>Todos os operadores e usuários online serão deslogados imediatamente e redirecionados para a tela de login.</span>
                </p>
                <p style={{ margin: 0, display: "flex", alignItems: "center", gap: "6px", color: "#38bdf8", fontWeight: 600 }}>
                  <span>👑</span> <span>O seu acesso de ADMIN permanecerá 100% ativo.</span>
                </p>
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  disabled={isDisconnectingAll}
                  onClick={handleConfirmDisconnectAll}
                  style={{
                    flex: 1,
                    height: "42px",
                    background: isDisconnectingAll
                      ? "#555"
                      : "linear-gradient(135deg, #dc2626 0%, #991b1b 100%)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "8px",
                    fontWeight: "bold",
                    fontSize: "13.5px",
                    cursor: isDisconnectingAll ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    boxShadow: "0 4px 12px rgba(220, 38, 38, 0.35)",
                    transition: "all 0.2s ease",
                  }}
                >
                  {isDisconnectingAll ? "⏳ Desconectando..." : "🚫 Sim, Desconectar"}
                </button>

                <button
                  type="button"
                  disabled={isDisconnectingAll}
                  onClick={() => setShowDisconnectAllModal(false)}
                  style={{
                    flex: 1,
                    height: "42px",
                    background: "#242b35",
                    color: "#cbd5e1",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    fontWeight: 600,
                    fontSize: "13.5px",
                    cursor: isDisconnectingAll ? "not-allowed" : "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal de Confirmação para Exclusão Definitiva de Usuário */}
      <ModalConfirmacaoSistema
        isOpen={showDeleteUserModal}
        onClose={() => {
          if (!isDeletingUser) {
            setShowDeleteUserModal(false);
            setUserParaExcluir(null);
          }
        }}
        onConfirmar={handleConfirmExcluirUsuario}
        titulo="Excluir Colaborador"
        subtitulo="Painel do Administrador • JSA Soluções Tecnológicas"
        mensagem={`Deseja realmente excluir permanentemente o colaborador "${userParaExcluir?.name || userParaExcluir?.username}"? Todos os acessos, permissões e histórico deste usuário serão removidos do sistema.`}
        textoConfirmar={isDeletingUser ? "Excluindo..." : "Sim, Excluir"}
        textoCancelar="Cancelar"
        tipo="perigo"
      />

      {/* Modal de Emissão de Fatura de Manutenção ou Upgrade do Salão */}
      <ModalGerarFaturaSalao
        isOpen={Boolean(salaoParaFatura)}
        salao={salaoParaFatura}
        upgradeData={upgradeParaFatura}
        onClose={() => {
          setSalaoParaFatura(null);
          setUpgradeParaFatura(null);
        }}
        onSucesso={() => {
          setSalaoParaFatura(null);
          setUpgradeParaFatura(null);
          loadUsers();
          recarregarSaloes();
        }}
      />

      {/* Modal de Gerenciamento Completo de Faturas do Usuário (Gerar / Editar Valor e Data / Cancelar) */}
      <ModalGerenciarFaturasUsuario
        isOpen={Boolean(usuarioParaFaturas)}
        user={usuarioParaFaturas}
        onClose={() => setUsuarioParaFaturas(null)}
      />

      {/* Modal Consolidado Container FATURAS (Todas as faturas de todos os usuários) */}
      <ModalTodasFaturasAdmin
        isOpen={modalTodasFaturasOpen}
        onClose={() => setModalTodasFaturasOpen(false)}
      />

      {/* Modal Container PECUÁRIA (Definir cada usuário Filial Particular / ADMIN como PEÃO ou GESTOR + Ações) */}
      <ModalPecuariaPerfisAdmin
        isOpen={modalPecuariaPerfisOpen}
        onClose={() => setModalPecuariaPerfisOpen(false)}
        users={users}
        onEditarUser={(u) => {
          setModalPecuariaPerfisOpen(false);
          handleOpenEdit(u);
        }}
        onToggleInativarUser={async (u) => {
          if (isMasterAdminAccount(u)) {
            toast.warn("O Administrador Master não pode ser inativado!");
            return;
          }
          const isInativoAtual = u.status === "inativo" || u.ativo === false || u.blocked === true;
          const novoAtivo = isInativoAtual;
          const novoStatus = novoAtivo ? "ativo" : "inativo";
          const atualizado = { ...u, ativo: novoAtivo, status: novoStatus, blocked: !novoAtivo };
          try {
            if (u.id) {
              await api.put(`/users/${u.id}`, { ativo: novoAtivo, status: novoStatus, blocked: !novoAtivo });
            }
          } catch {}
          setUsers((prev) => {
            const next = prev.map((item) =>
              (u.id && String(item.id) === String(u.id)) ||
              (u.email && String(item.email || "").toLowerCase() === String(u.email || "").toLowerCase())
                ? atualizado
                : item
            );
            try {
              localStorage.setItem("users", JSON.stringify(next));
              localStorage.setItem("auth_users", JSON.stringify(next));
            } catch {}
            return next;
          });
          if (!novoAtivo) {
            try { handleDisconnectUser(u); } catch {}
            toast.warn(`⏸️ ${u.name || u.username || u.email} foi inativado!`);
          } else {
            toast.success(`✅ ${u.name || u.username || u.email} foi reativado!`);
          }
        }}
        onDesconectarUser={(u) => handleDisconnectUser(u)}
        onDefinirPerfilUser={async (u, novoPerfil) => {
          const permsAtuais = Array.isArray(u.permissions) ? u.permissions : [];
          const semPerfilAntigo = permsAtuais.filter((p) => {
            const k = String(p || "").trim().toLowerCase();
            return k !== "pecuaria-gestor" && k !== "pecuaria-peao";
          });
          const tagPerfil = novoPerfil === "GESTOR" ? "pecuaria-gestor" : "pecuaria-peao";
          const novasPerms = Array.from(new Set([...semPerfilAntigo, "pecuaria", tagPerfil]));
          try {
            if (u.id) {
              await api.put(`/users/${u.id}`, { permissions: novasPerms });
            }
          } catch {}
          setUsers((prev) => {
            const next = prev.map((item) =>
              (u.id && String(item.id) === String(u.id)) ||
              (u.email && String(item.email || "").toLowerCase() === String(u.email || "").toLowerCase())
                ? { ...item, permissions: novasPerms, pecuariaPerfil: novoPerfil }
                : item
            );
            try {
              localStorage.setItem("users", JSON.stringify(next));
              localStorage.setItem("auth_users", JSON.stringify(next));
            } catch {}
            return next;
          });
        }}
        onAdicionarUser={async (u) => {
          const permsAtuais = Array.isArray(u.permissions) ? u.permissions : [];
          const novasPerms = Array.from(new Set([...permsAtuais, "pecuaria"]));
          try {
            if (u.id) {
              await api.put(`/users/${u.id}`, { permissions: novasPerms });
            }
          } catch {}
          setUsers((prev) => {
            const next = prev.map((item) =>
              (u.id && String(item.id) === String(u.id)) ||
              (u.email && String(item.email || "").toLowerCase() === String(u.email || "").toLowerCase())
                ? { ...item, permissions: novasPerms }
                : item
            );
            try {
              localStorage.setItem("users", JSON.stringify(next));
              localStorage.setItem("auth_users", JSON.stringify(next));
            } catch {}
            return next;
          });
        }}
        onExcluirUser={async (u, perfilRegistroId) => {
          if (isMasterAdminAccount(u)) {
            toast.warn("O Administrador Master não pode perder acesso à tela!");
            return;
          }
          const nomeU = u.name || u.username || u.email || "Usuário";
          const permsAtuais = Array.isArray(u.permissions) ? u.permissions : [];
          const novasPerms = permsAtuais.filter((p) => {
            const k = String(p || "").trim().toLowerCase();
            return k !== "pecuaria" && k !== "pecuária";
          });
          try {
            if (u.id) {
              await api.put(`/users/${u.id}`, { permissions: novasPerms });
            }
          } catch {}
          try {
            if (perfilRegistroId) {
              await api.delete(`/pecuaria/${encodeURIComponent(perfilRegistroId)}`);
            }
          } catch {}
          setUsers((prev) => {
            const next = prev.map((item) =>
              (u.id && String(item.id) === String(u.id)) ||
              (u.email && String(item.email || "").toLowerCase() === String(u.email || "").toLowerCase())
                ? { ...item, permissions: novasPerms }
                : item
            );
            try {
              localStorage.setItem("users", JSON.stringify(next));
              localStorage.setItem("auth_users", JSON.stringify(next));
            } catch {}
            return next;
          });
          toast.success(`🗑️ Acesso à tela Pecuária removido de ${nomeU}! (Conta mantida no sistema.)`);
        }}
      />

      {/* Modal de Gerenciamento Completo de Opções & Ramos do Salão */}
      <ModalOpcoesSalaoAdmin
        isOpen={Boolean(salaoOpcoesModal)}
        salao={salaoOpcoesModal}
        onClose={() => setSalaoOpcoesModal(null)}
        onSalvo={(salaoAtualizado) => {
          setSalaoOpcoesModal(null);
          recarregarSaloes();
        }}
      />

      {/* Modal de Confirmação para Exclusão de Salão */}
      {salaoParaExcluir && (
        <ModalPortal>
          <div
            className="filial-modal-overlay"
            onClick={() => setSalaoParaExcluir(null)}
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(5, 7, 15, 0.88)",
              backdropFilter: "blur(10px)",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              className="filial-modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: "480px",
                width: "100%",
                background: "linear-gradient(155deg, #130f1e 0%, #1e1329 100%)",
                borderRadius: "18px",
                border: "1.5px solid #ef4444",
                boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(239, 68, 68, 0.25)",
                padding: "24px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "50%",
                  background: "rgba(239, 68, 68, 0.18)",
                  border: "2px solid #ef4444",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "26px",
                  margin: "0 auto 16px auto",
                }}
              >
                🗑️
              </div>
              <h3 style={{ margin: "0 0 8px 0", fontSize: "1.2rem", color: "#f8fafc", fontWeight: 800 }}>
                Excluir Estabelecimento?
              </h3>
              <p style={{ margin: "0 0 20px 0", fontSize: "0.88rem", color: "#cbd5e1", lineHeight: 1.45 }}>
                Tem certeza que deseja excluir o salão <strong style={{ color: "#fca5a5" }}>"{salaoParaExcluir.nome}"</strong>?
                <br />
                Esta ação removerá o estabelecimento do catálogo e desvinculará todos os colaboradores associados a ele.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() => setSalaoParaExcluir(null)}
                  style={{
                    padding: "10px 20px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: "1px solid #475569",
                    color: "#94a3b8",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExcluirSalaoConfirmado}
                  style={{
                    padding: "10px 22px",
                    borderRadius: "8px",
                    background: "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
                    border: "none",
                    color: "#ffffff",
                    fontSize: "0.85rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "0 4px 15px rgba(239, 68, 68, 0.4)",
                  }}
                >
                  Sim, Excluir Salão
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}