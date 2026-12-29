import React, { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import { logout, getUser, setUser, isAdmin, getExpiry } from "../auth/auth";
import { api } from "../api/client";
import { useSystemStatus, verificarManutencaoTela } from "../services/systemStatusService";
import ModalEditarTema from './Visual Geral do Sistema/ModalEditarTema';
import ContainerClimaGlobal from './Visual Geral do Sistema/ContainerClimaGlobal';
import brasaoImg from "../assets/brasao.png";
import { determinarPerfilMarcaUsuario } from "../utils/filialUtils";
import { canUserAccessScreen, normalizePermissionKey } from "../services/permissionService";
import './Visual Geral do Sistema/Navbar.css';

// --- CONFIGURAÇÕES E CONSTANTES DE SESSÃO ---
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 Horas
const BANNER_DURATION_MS = 90 * 1000; // 1m 30s
const ADMIN_EMAIL = "jsa@jsa.com";
// -------------------------------------------------

const formatWhatsApp = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

export default function Navbar({ onOpenAccessModal }) {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const systemStatus = useSystemStatus();

  // Estados do Usuário e Permissões
  const [userPermissions, setUserPermissions] = useState(() => {
    try {
      const authUser = getUser?.() || {};
      const raw =
        localStorage.getItem("currentUser") ||
        localStorage.getItem("user") ||
        localStorage.getItem("auth_user") ||
        "{}";
      const sessionRaw = JSON.parse(raw);
      const user = { ...(sessionRaw.user || sessionRaw.data || sessionRaw), ...authUser };
      let p = [];
      if (Array.isArray(user.permissions) && user.permissions.length > 0) p = user.permissions;
      else if (Array.isArray(authUser.permissions) && authUser.permissions.length > 0) p = authUser.permissions;
      else if (Array.isArray(user.permissoes) && user.permissoes.length > 0) p = user.permissoes;
      return p.map(normalizePermissionKey).filter(Boolean);
    } catch {}
    return [];
  });
  const [userName, setUserName] = useState(() => {
    try {
      const authUser = getUser?.() || {};
      const raw =
        localStorage.getItem("currentUser") ||
        localStorage.getItem("user") ||
        "{}";
      const u = { ...JSON.parse(raw), ...authUser };
      return u.name || u.nome || u.username || "Usuário";
    } catch {
      return "Usuário";
    }
  });
  const [isFullAccess, setIsFullAccess] = useState(() => {
    try {
      const authUser = getUser?.() || {};
      const raw =
        localStorage.getItem("currentUser") ||
        localStorage.getItem("user") ||
        "{}";
      const u = { ...JSON.parse(raw), ...authUser };
      const email = String(u.email || "").toLowerCase().trim();
      const name = String(u.name || u.nome || "").trim();
      const role = String(u.role || "").toLowerCase();
      return (
        email === "jsa@jsa.com" ||
        email === "josafa.santos.jss@gmail.com" ||
        name === "JSA Admin" ||
        role === "admin" ||
        (Array.isArray(u.permissions) && u.permissions.includes("*"))
      );
    } catch {
      return false;
    }
  });
  const [timeLeft, setTimeLeft] = useState("12:00:00");
  const [userAvatar, setUserAvatar] = useState("");
  const [currentUserData, setCurrentUserData] = useState(null);

  // Estados de Modais e Overlays
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Estado do Tooltip Flutuante da Sidebar (Renderizado fora do container com overflow)
  const [floatingTooltip, setFloatingTooltip] = useState({
    visible: false,
    top: 0,
    left: 0,
    label: "",
    sub: "",
    emManut: false,
  });

  const showTooltip = (e, label, sub = "", emManut = false) => {
    if (typeof window !== "undefined" && window.innerWidth <= 768) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setFloatingTooltip({
      visible: true,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
      label,
      sub,
      emManut,
    });
  };

  const hideTooltip = () => {
    setFloatingTooltip((prev) => ({ ...prev, visible: false }));
  };

  // Estados do Formulário do Perfil
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editWhatsapp, setEditWhatsapp] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const userAtual = currentUserData || getUser() || {};
  const perfilMarca = determinarPerfilMarcaUsuario(userAtual);

  // Filiais 1 até 7 -> Big Master Supermercados (fixado)
  // Filial Particular -> JSA Soluções Tecnológicas (fixado)
  // Fazendas -> JSA Soluções Tecnológicas (fixado mesmo com Recursos Humanos liberado)
  const isBigMaster = perfilMarca.isBigMaster;
  const brandName = perfilMarca.brandFullName || perfilMarca.brandName;
  const brandIcon = isBigMaster ? "🛒" : null;

  /* ===================================================== */
  /* DEFINIÇÃO DOS ITENS DE NAVEGAÇÃO                      */
  /* ===================================================== */
  const navItems = [
    { id: "dashboard", path: "/dashboard", label: "Dashboard", icon: "📊" },
    { id: "chamados", path: "/chamados", label: "Atendimentos / Chamados", icon: "🎧" },
    { id: "contas", path: "/contas", label: "Gestão de Contas", icon: "💳" },
    { id: "fluxo", path: "/fluxo", label: "Fluxo de Caixa", icon: "📈" },
    { id: "simulador", path: "/simulador", label: "Simulador de Créditos", icon: "🧮" },
    { id: "notas", path: "/notas", label: "Notas Fiscais", icon: "📑" },
    { id: "controle-notas", path: "/controle-notas", label: "Controle de Notas", icon: "📋" },
    { id: "ordem-servico", path: "/ordem-servico", label: "Ordem de Serviços (O.S)", icon: "🛠️" },
    { id: "contratos", path: "/contratos", label: "Gestão de Contratos", icon: "📝" },
    { id: "contrato-internet", path: "/contrato-internet", label: "Contrato Internet", icon: "🌐" },
    { id: "estoque", path: "/estoque", label: "Controle de Estoque", icon: "📦" },
    { id: "combustivel", path: "/combustivel", label: "Combustível & Herbicidas", icon: "⛽" },
    { id: "pecuaria", path: "/pecuaria", label: "Pecuária (Campo / Curral)", icon: "🐄" },
    { id: "jsa-agro", path: "/jsa-agro", label: "JSA-AGRO", icon: "🚜" },
    { id: "bloco-notas", path: "/bloco-notas", label: "Bloco de Notas", icon: "🗒️" },
    { id: "consulta-produtos", path: "/consulta-produtos", label: "Consulta de Produtos (QR)", icon: "📷" },
    { id: "vendas", path: "/vendas", label: "Venda (PDV)", icon: "🛒" },
    { id: "prevencao", path: "/prevencao", label: "Prevenção de Perdas", icon: "🛡️" },
    { id: "uniformes", path: "/uniformes", label: "Controle de Uniformes", icon: "👔" },
    { id: "agendamento", path: "/agendamento", label: "Gestão de Agendamento", icon: "📅" },
    { id: "salao-beleza", path: "/salao-beleza", label: "Salão de Beleza", icon: "✂️" },
    { id: "recursos-humanos", path: "/recursos-humanos", label: "Recursos Humanos", icon: "👥" },
    { id: "whatsapp", path: "/whatsapp", label: "Central WhatsApp & Bot", icon: "💬" },
    { id: "usuarios", path: "/admin/users", label: "Gerenciamento de Usuários", icon: "👤" },
    { id: "whatsapp-conexoes", path: "/admin/whatsapp-conexoes", label: "Conexões WhatsApp", icon: "📲" },
    { id: "logs", path: "/admin/log", label: "Logs do Sistema", icon: "📜" },
  ];

  const isDashboard =
    location.pathname === "/" ||
    location.pathname === "/dashboard" ||
    location.pathname.startsWith("/dashboard/");

  const currentScreenItem = navItems.find((item) =>
    item.path !== "/" &&
    item.path !== "/dashboard" &&
    (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`))
  );
  const currentScreenTitle = currentScreenItem?.label || "";

  /* ===================================================== */
  /* NAVEGAÇÃO COM CARREGAMENTO E TOAST                   */
  /* ===================================================== */
  const handleNavClick = (e, path, label) => {
    e.preventDefault();
    setMobileMenuOpen(false);

    if (location.pathname === path) {
      toast.info(`Você já está na tela: ${label}`);
      return;
    }

    const checkManutencao = verificarManutencaoTela(path, systemStatus);
    if (checkManutencao?.emManutencao && !isFullAccess) {
      const msgManutencao = checkManutencao.isGeral
        ? "⚠️ Sistema em Manutenção em Múltiplas Telas! O acesso está temporariamente bloqueado."
        : `⚠️ ${checkManutencao.nomeTela} Em Manutenção... O acesso está bloqueado.`;
      toast.warn(msgManutencao, {
        toastId: `manutencao-${path}`,
      });
    } else {
      toast.info(`📍 Acessando: ${label}`);
    }

    setLoadingText(`Redirecionando para ${label}...`);
    setIsNavigating(true);

    setTimeout(() => {
      setIsNavigating(false);
      navigate(path);
    }, 400);
  };

  /* ===================================================== */
  /* LOGOUT COM ANIMAÇÃO E NOTIFICAÇÃO                    */
  /* ===================================================== */
  const handleLogout = () => {
    const nameToDisconnect = userName;
    toast.warn(`Encerrando sessão de ${nameToDisconnect}...`);
    setLoadingText("Encerrando sessão de usuário...");
    setIsNavigating(true);

    setTimeout(() => {
      setIsNavigating(false);
      localStorage.removeItem("session_start_time");
      localStorage.removeItem("has_seen_banner");
      logout("Saída manual do sistema");
      toast.info(`${nameToDisconnect} desconectado com sucesso.`);
      navigate("/login", { replace: true });
    }, 550);
  };

  /* ===================================================== */
  /* CARREGAMENTO DE DADOS DO USUÁRIO E PERMISSÕES         */
  /* ===================================================== */
  useEffect(() => {
    const authUser = getUser?.() || {};
    let sessionRaw = {};

    try {
      sessionRaw = JSON.parse(
        localStorage.getItem("currentUser") ||
        localStorage.getItem("user") ||
        localStorage.getItem("auth_user") ||
        localStorage.getItem("auth") ||
        "{}"
      );
    } catch (error) {
      console.error("Erro ao carregar sessão:", error);
      sessionRaw = {};
    }

    const rawUser = sessionRaw.user || sessionRaw.data || sessionRaw;
    const user = { ...rawUser, ...authUser };

    const email = String(user.email || "").toLowerCase().trim();
    const userClean = String(user.username || user.login || "").toLowerCase().trim();
    const nameClean = String(user.name || user.nome || "").toLowerCase().trim();
    const targetFirst = nameClean.split(/\s+/)[0] || userClean.split(".")[0] || "";

    // 1. Prioriza SEMPRE as permissões ativas autenticadas da sessão do usuário
    let rawSessionPerms = [];
    if (Array.isArray(user.permissions) && user.permissions.length > 0) {
      rawSessionPerms = user.permissions;
    } else if (Array.isArray(authUser.permissions) && authUser.permissions.length > 0) {
      rawSessionPerms = authUser.permissions;
    } else if (Array.isArray(user.permissoes) && user.permissoes.length > 0) {
      rawSessionPerms = user.permissoes;
    }

    let permissions = rawSessionPerms.map(normalizePermissionKey).filter(Boolean);

    // 2. Se as permissões estiverem vazias ou apenas com chamados, verifica se há usuário correspondente na lista local com permissões adicionais
    let matchedUser = null;
    try {
      const rawUsers = JSON.parse(localStorage.getItem("users") || "[]");
      matchedUser = rawUsers.find((u) => {
        if (!u) return false;
        const uId = String(u.id || "");
        const uEmail = String(u.email || "").toLowerCase().trim();
        const uUsername = String(u.username || "").toLowerCase().trim();
        const uName = String(u.name || u.nome || "").toLowerCase().trim();

        return (
          (user.id && uId === String(user.id)) ||
          (email && uEmail === email) ||
          (userClean && uUsername === userClean) ||
          (nameClean && uName === nameClean)
        );
      });

      if (matchedUser) {
        if (matchedUser.filial && (!user.filial || user.filial === "Filial 1")) {
          user.filial = matchedUser.filial;
        }
        if (matchedUser.name && (!user.name || user.name === user.username)) {
          user.name = matchedUser.name;
        }
        if (matchedUser.email && !user.email) {
          user.email = matchedUser.email;
        }
        const matchedPerms = (matchedUser.permissions || []).map(normalizePermissionKey).filter(Boolean);
        // Só complementa se a sessão tiver menos permissões e for vazia ou apenas chamados
        if (matchedPerms.length > permissions.length && (permissions.length <= 1 || permissions.every((p) => p === "chamados"))) {
          permissions = matchedPerms;
          user.permissions = permissions;
        } else if (permissions.length > matchedPerms.length) {
          // Atualiza o cache local para refletir a sessão mais recente do usuário
          matchedUser.permissions = permissions;
          localStorage.setItem("users", JSON.stringify(rawUsers));
        }
      }
    } catch {}

    const isAdminAcc =
      email === "jsa@jsa.com" ||
      email === "josafa.santos.jss@gmail.com" ||
      user.name === "JSA Admin" ||
      user.role === "ADMIN" ||
      user.role === "admin";

    if (!isAdminAcc) {
      permissions = permissions.filter((p) => p !== "*");
    }

    setUserPermissions(permissions);

    // Sincroniza em background com a API do servidor se online (fonte de verdade MySQL)
    const queryParam = user.id || email || user.username || user.name;
    if (queryParam) {
      api.get(`/users/${encodeURIComponent(queryParam)}`)
        .then((resp) => {
          if (resp.data && Array.isArray(resp.data.permissions)) {
            const apiPerms = resp.data.permissions.map(normalizePermissionKey).filter(Boolean);
            const finalPerms = isAdminAcc ? apiPerms : apiPerms.filter((p) => p !== "*");
            const hasPermDiff =
              finalPerms.length !== permissions.length ||
              finalPerms.some((p) => !permissions.includes(p));

            if (hasPermDiff || (resp.data.name && resp.data.name !== user.name)) {
              setUserPermissions(finalPerms);
              user.permissions = finalPerms;
              if (resp.data.filial) user.filial = resp.data.filial;
              if (resp.data.name) {
                user.name = resp.data.name;
                setUserName(resp.data.name);
              }
              if (resp.data.email) user.email = resp.data.email;
              try {
                localStorage.setItem("user", JSON.stringify(user));
                localStorage.setItem("auth_user", JSON.stringify(user));
                localStorage.setItem("currentUser", JSON.stringify(user));
              } catch {}

              // Sincroniza também na lista local de usuários para não haver regressão
              try {
                const rawUsers = JSON.parse(localStorage.getItem("users") || "[]");
                let found = false;
                const updatedUsers = rawUsers.map((u) => {
                  if (!u) return u;
                  const mId = user.id && String(u.id) === String(user.id);
                  const mEmail = email && String(u.email || "").toLowerCase() === email;
                  const mUser = userClean && String(u.username || "").toLowerCase() === userClean;
                  if (mId || mEmail || mUser) {
                    found = true;
                    return { ...u, permissions: finalPerms, filial: user.filial, name: user.name };
                  }
                  return u;
                });
                if (!found && email) {
                  updatedUsers.push({ ...user, permissions: finalPerms });
                }
                localStorage.setItem("users", JSON.stringify(updatedUsers));
                localStorage.setItem("auth_users", JSON.stringify(updatedUsers));
              } catch {}
            }
          }
        })
        .catch(() => {});
    }

    const resolvedName = String(
      user.name ||
      user.nome ||
      user.displayName ||
      user.nomeUsuario ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      (email ? email.split("@")[0] : "") ||
      user.username ||
      "Usuário"
    ).trim();

    setUserName(resolvedName || "Usuário");
    setUserAvatar(
      user.avatar || user.foto || user.user_metadata?.avatar_url || ""
    );
    setCurrentUserData(user);
  }, [location]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setShowProfileModal(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  useEffect(() => {
    const authUser = getUser?.() || {};
    const email = String(authUser.email || "").toLowerCase().trim();
    const name = String(authUser.name || authUser.nome || "").trim();

    const isAdminUser =
      email === "jsa@jsa.com" ||
      email === "josafa.santos.jss@gmail.com" ||
      name === "JSA Admin";

    setIsFullAccess(isAdminUser);
  }, [location]);

  useEffect(() => {
    const handlePermissionsUpdated = (e) => {
      const detail = e.detail || {};
      const targetEmail = String(detail.email || "").toLowerCase().trim();
      const targetUsername = String(detail.username || "").toLowerCase().trim();
      const targetName = String(detail.name || "").toLowerCase().trim();
      const targetId = detail.id ? String(detail.id) : null;
      const newPerms = detail.permissions;

      const currentUser = getUser();
      const currentEmail = String(currentUser?.email || "").toLowerCase().trim();
      const currentUsername = String(currentUser?.username || "").toLowerCase().trim();
      const currentName = String(currentUser?.name || currentUser?.nome || "").toLowerCase().trim();
      const currentId = currentUser?.id ? String(currentUser.id) : null;
      const currentFirst = currentName.split(/\s+/)[0] || currentUsername.split(".")[0] || "";

      const isTarget =
        !targetEmail && !targetUsername && !targetId && !targetName
          ? true
          : (targetEmail && currentEmail === targetEmail) ||
            (targetUsername && currentUsername === targetUsername) ||
            (targetId && currentId === targetId) ||
            (targetName && currentName === targetName) ||
            (targetEmail && currentEmail.split("@")[0] === targetEmail.split("@")[0]) ||
            (targetUsername && currentFirst === targetUsername) ||
            (currentFirst && targetName.split(/\s+/)[0] === currentFirst);

      if (isTarget && Array.isArray(newPerms)) {
        const isAdminAcc =
          currentEmail === "jsa@jsa.com" ||
          currentEmail === "josafa.santos.jss@gmail.com" ||
          currentUser?.name === "JSA Admin" ||
          currentUser?.role === "ADMIN" ||
          currentUser?.role === "admin";

        const filtered = isAdminAcc ? newPerms : newPerms.filter((p) => p !== "*");
        setUserPermissions(filtered);

        if (currentUser) {
          const updated = { ...currentUser, permissions: filtered };
          try {
            localStorage.setItem("user", JSON.stringify(updated));
            localStorage.setItem("auth_user", JSON.stringify(updated));
            localStorage.setItem("currentUser", JSON.stringify(updated));
          } catch {}

          try {
            const rawUsers = JSON.parse(localStorage.getItem("users") || "[]");
            const updatedUsers = rawUsers.map((u) => {
              if (!u) return u;
              const mId = currentUser.id && String(u.id) === String(currentUser.id);
              const mEmail = currentEmail && String(u.email || "").toLowerCase() === currentEmail;
              const mUser = currentUsername && String(u.username || "").toLowerCase() === currentUsername;
              if (mId || mEmail || mUser) {
                return { ...u, permissions: filtered };
              }
              return u;
            });
            localStorage.setItem("users", JSON.stringify(updatedUsers));
            localStorage.setItem("auth_users", JSON.stringify(updatedUsers));
          } catch {}
        }
      }
    };

    window.addEventListener("permissoes_alteradas_evento", handlePermissionsUpdated);
    const handleStorage = (e) => {
      if (e.key === "permissoes_alteradas_evento" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          handlePermissionsUpdated({ detail: parsed });
        } catch {}
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("permissoes_alteradas_evento", handlePermissionsUpdated);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    const handleAvatarUpdated = (e) => {
      const u = e.detail || getUser();
      if (u) {
        setCurrentUserData(u);
        setUserAvatar(u.avatar || u.foto || "");
        if (u.name || u.nome) setUserName(u.name || u.nome);
      }
    };
    window.addEventListener("profile_avatar_updated", handleAvatarUpdated);
    window.addEventListener("storage", handleAvatarUpdated);
    return () => {
      window.removeEventListener("profile_avatar_updated", handleAvatarUpdated);
      window.removeEventListener("storage", handleAvatarUpdated);
    };
  }, []);

  /* ===================================================== */
  /* TIMING DA SESSÃO E CONTAGEM REGRESSIVA (12h - NÃO ADMIN) */
  /* ===================================================== */
  useEffect(() => {
    const authUser = getUser();
    if (!authUser) return;

    // ADMIN NUNCA EXPIRA E NÃO POSSUI TEMPO LIMITE DE SESSÃO
    if (isAdmin(authUser) || isFullAccess) {
      setTimeLeft("Ilimitado");
      return;
    }

    let startTime = localStorage.getItem("session_start_time");

    if (!startTime) {
      startTime = Date.now().toString();
      localStorage.setItem("session_start_time", startTime);
    }

    const startTimestamp = parseInt(startTime, 10);

    if (!Number.isFinite(startTimestamp)) {
      const novoInicio = Date.now().toString();
      localStorage.setItem("session_start_time", novoInicio);
      startTime = novoInicio;
    }

    const updateTimer = () => {
      const currentUser = getUser();
      if (!currentUser) return;

      // Se for Admin, garante tempo ilimitado
      if (isAdmin(currentUser) || isFullAccess) {
        setTimeLeft("Ilimitado");
        return;
      }

      // Sincroniza com a expiração oficial de auth.js se presente
      const authExp = getExpiry();
      let remaining = 0;
      if (authExp && authExp > 0) {
        remaining = authExp - Date.now();
      } else {
        const elapsed = Date.now() - parseInt(startTime, 10);
        remaining = SESSION_DURATION_MS - elapsed;
      }

      if (remaining <= 0) {
        localStorage.removeItem("session_start_time");
        localStorage.removeItem("has_seen_banner");
        const tempoAposExp = Math.abs(remaining);
        if (tempoAposExp <= 60_000) {
          toast.info("Sua sessão de 12 horas expirou. Faça login novamente para continuar.", {
            toastId: "session_expired_12h",
            autoClose: 3500,
          });
          logout("Sessão expirada (12h)");
        } else {
          logout("Sessão antiga expirada (limpeza silenciosa)");
        }
        navigate("/login", { replace: true });
        return;
      }

      const totalSeconds = Math.floor(remaining / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      const formatted = `${String(hours).padStart(2, "0")}:${String(
        minutes
      ).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

      setTimeLeft(formatted);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [navigate, isFullAccess]);

  /* ===================================================== */
  /* CHECKER DE PERMISSÕES                                 */
  /* ===================================================== */
  const canAccess = (permissionKey) => {
    if (isFullAccess) return true;
    if (currentUserData?.blocked) return false;
    return canUserAccessScreen(userPermissions, permissionKey, isFullAccess);
  };

  /* ===================================================== */
  /* GERENCIAMENTO DO MODAL DE PERFIL                      */
  /* ===================================================== */
  const handleOpenProfileModal = () => {
    setEditName(userName);
    setEditAvatar(userAvatar);
    setEditWhatsapp(
      currentUserData?.whatsapp ||
      currentUserData?.telefone ||
      localStorage.getItem("usuario_whatsapp") ||
      ""
    );
    setCurrentPassword("");
    setEditPassword("");
    setConfirmPassword("");
    setShowProfileModal(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("A imagem deve ter no máximo 2MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();

    if (editPassword) {
      if (!currentPassword) {
        toast.error("Informe a senha antiga para cadastrar uma nova senha.");
        return;
      }
      if (editPassword !== confirmPassword) {
        toast.error("A nova senha e a confirmação não coincidem.");
        return;
      }
      if (editPassword.length < 4) {
        toast.error("A nova senha deve ter no mínimo 4 caracteres.");
        return;
      }
    }

    try {
      const activeUser = getUser() || {};
      const updatedUser = {
        ...activeUser,
        name: editName,
        nome: editName,
        avatar: editAvatar,
        foto: editAvatar,
        whatsapp: editWhatsapp,
      };

      setUser(updatedUser);

      if (typeof window !== "undefined") {
        try {
          const rawUsers = localStorage.getItem("users");
          if (rawUsers) {
            const list = JSON.parse(rawUsers);
            const updatedList = list.map((u) => {
              if (
                (u.email && updatedUser.email && u.email.toLowerCase() === updatedUser.email.toLowerCase()) ||
                u.id === updatedUser.id
              ) {
                return {
                  ...u,
                  name: editName,
                  nome: editName,
                  avatar: editAvatar,
                  foto: editAvatar,
                  whatsapp: editWhatsapp,
                  ...(editPassword ? { password: editPassword } : {}),
                };
              }
              return u;
            });

            localStorage.setItem("users", JSON.stringify(updatedList));
          }
        } catch (error) {
          console.error("Erro ao atualizar lista de usuários:", error);
        }
      }

      setCurrentUserData(updatedUser);
      setUserName(editName);
      setUserAvatar(editAvatar);
      setShowProfileModal(false);

      api.put(`/users/${updatedUser.id || updatedUser.email}`, {
        name: editName,
        email: updatedUser.email,
        avatar: editAvatar,
        whatsapp: editWhatsapp,
        ...(editPassword ? { password: editPassword } : {}),
      }).catch((err) => console.warn("Aviso ao sincronizar perfil com API:", err.message));

      try {
        window.dispatchEvent(new CustomEvent("profile_avatar_updated", { detail: updatedUser }));
      } catch (e) {}

      toast.success("✅ Alteração de perfil realizada com sucesso!", {
        position: "top-right",
        autoClose: 3500,
      });
    } catch (error) {
      console.error("Erro ao salvar perfil:", error);
      toast.error("Erro ao salvar alterações no perfil.");
    }
  };

  /* ===================================================== */
  /* RENDERIZAÇÃO: SIDEBAR LATERAL ESQUERDA                */
  /* ===================================================== */
  return (
    <>
      {/* 📱 TOPBAR APENAS PARA TELAS MOBILE (< 768px) */}
      <header className="mobile-topbar">
        <Link
          to="/"
          onClick={(e) => handleNavClick(e, "/", "Início")}
          className="mobile-topbar-brand"
        >
          <span>{brandIcon ? `${brandIcon} ${brandName}` : "⚡ JSA Soluções Tecnológicas"}</span>
        </Link>
        <div className="mobile-topbar-actions">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("abrir_tutorial_tela"))}
            style={{
              background: "rgba(168, 85, 247, 0.2)",
              border: "1px solid rgba(168, 85, 247, 0.45)",
              color: "#c084fc",
              borderRadius: "5px",
              padding: "2px 7px",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "3px",
            }}
            title="Abrir Tutorial desta Tela"
          >
            <span>🎓</span> Tutorial
          </button>
          <div className="timer-badge" style={{ fontSize: "0.75rem", padding: "3px 7px" }}>
            {isFullAccess ? "👑 Ilimitado" : `⏳ ${timeLeft}`}
          </div>
          <button
            type="button"
            className="mobile-topbar-hamburger"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            title="Menu"
            aria-label="Menu de Navegação"
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </header>

      {/* 🖥️ TOPBAR DE MARCA NAS TELAS COM CONTROLES NO TOPO DIREITO */}
      <header
        className={`desktop-screens-brand-topbar ${isDashboard ? "on-dashboard" : ""}`}
        aria-label="Cabeçalho Institucional"
      >
        <div className="brand-topbar-left">
          <Link
            to="/"
            onClick={(e) => handleNavClick(e, "/", "Início")}
            className="brand-topbar-link"
            title="Ir para o Início / Dashboard"
          >
            {brandIcon ? (
              <span className="brand-topbar-icon" style={{ fontSize: "20px" }}>{brandIcon}</span>
            ) : (
              <img src={brasaoImg} alt="Logo JSA" className="brand-topbar-logo-img" />
            )}
            <span className="brand-topbar-name">{brandName}</span>
          </Link>
          {currentScreenTitle && (
            <div className="brand-topbar-breadcrumb">
              <span className="brand-topbar-divider">/</span>
              <span className="brand-topbar-screen-badge">
                <span>{currentScreenItem?.icon}</span>
                <span>{currentScreenTitle}</span>
              </span>
            </div>
          )}
        </div>

        {/* 🌤️ CENTRO: PAINEL CENTRAL DE HORA, CLIMA, DÓLAR E EURO EM TEMPO REAL */}
        <div className="brand-topbar-center">
          <ContainerClimaGlobal />
        </div>

        <div className="brand-topbar-right">
          {/* BOTÃO TUTORIAL DA TELA (GUIA INTERATIVO) */}
          <button
            type="button"
            className="brand-topbar-access-btn"
            onClick={() => window.dispatchEvent(new CustomEvent("abrir_tutorial_tela"))}
            title="Abrir Tutorial Passo a Passo desta Tela"
            style={{
              background: 'rgba(168, 85, 247, 0.12)',
              border: '1px solid rgba(168, 85, 247, 0.35)',
              color: '#c084fc',
            }}
          >
            <span className="access-icon">🎓</span>
            <span className="access-btn-label">Tutorial</span>
          </button>

          {/* BOTÃO LEITOR & CONSULTA DE QR CODE DO SISTEMA (LIBERADO VIA CONTROLE DE ACESSO) */}
          {canAccess("consulta-produtos") && (
            <button
              type="button"
              className="brand-topbar-access-btn"
              onClick={() => navigate('/consulta-produtos')}
              title="Abrir Leitor de QR Code para Consulta de Produtos"
              style={{
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#38bdf8',
              }}
            >
              <span className="access-icon">📷</span>
              <span className="access-btn-label">Ler QR Code</span>
            </button>
          )}
          {/* BOTÃO CONCEDER / CRIAR ACESSO (SE FULL ACCESS) */}
          {onOpenAccessModal && isFullAccess && (
            <button
              type="button"
              className="brand-topbar-access-btn"
              onClick={onOpenAccessModal}
              title="Conceder / Criar Acessos (Permissões de Usuários)"
            >
              <span className="access-icon">⚙️</span>
              <span className="access-btn-label">Acessos</span>
            </button>
          )}

          {/* 1. TEMPO DE SESSÃO */}
          <div
            className="brand-topbar-timer"
            title={isFullAccess ? "Sessão Ilimitada (Administrador)" : `Sessão expira em: ${timeLeft} (Limite de 12 horas)`}
            style={
              isFullAccess
                ? { borderColor: "rgba(245, 158, 11, 0.4)", background: "rgba(245, 158, 11, 0.12)" }
                : undefined
            }
          >
            <span className="timer-icon">{isFullAccess ? "👑" : "⏳"}</span>
            <span className="timer-text" style={isFullAccess ? { color: "#fde047", fontWeight: 700 } : undefined}>
              {isFullAccess ? "Ilimitado" : timeLeft}
            </span>
          </div>

          {/* 2. MEU PERFIL */}
          <button
            type="button"
            className="brand-topbar-user-btn"
            onClick={handleOpenProfileModal}
            title={`Perfil de ${userName} (Clique para editar perfil e tema)`}
          >
            {userAvatar ? (
              <img src={userAvatar} alt="Perfil" className="brand-topbar-avatar-img" />
            ) : (
              <span className="brand-topbar-avatar-placeholder">👤</span>
            )}
            <span className="brand-topbar-username">{userName}</span>
          </button>

          {/* 3. BOTÃO SAIR / LOGOUT */}
          <button
            type="button"
            className="brand-topbar-logout-btn"
            onClick={handleLogout}
            title="Sair da Conta (Encerrar sessão ativa)"
            aria-label="Sair da Conta"
          >
            <span className="logout-icon">🚪</span>
            <span className="logout-text">Sair</span>
          </button>
        </div>
      </header>

      {/* 🖥️ BARRA DE MENU LATERAL ESQUERDA (DESKTOP & TABLET) */}
      <aside className="navbar-sidebar" aria-label="Navegação Principal">
        {/* TOPO: LOGO / ÍCONE DA MARCA */}
        <div className="sidebar-brand-wrapper">
          <Link
            to="/"
            onClick={(e) => handleNavClick(e, "/", "Início")}
            className="sidebar-brand-link"
            aria-label={brandName}
            title={brandName}
            onMouseEnter={(e) => showTooltip(e, brandName)}
            onMouseLeave={hideTooltip}
          >
            {isBigMaster ? (
              <span>🛒</span>
            ) : (
              <img src={brasaoImg} alt="Logo" className="sidebar-brasao-img" />
            )}
          </Link>
        </div>

        {/* CENTRO: ÍCONES DE TODAS AS TELAS DISPONÍVEIS */}
        <nav className="sidebar-nav-list">
          {navItems.map((item) => {
            if (!canAccess(item.id)) return null;

            const statusManut = verificarManutencaoTela(item.path, systemStatus);
            const emManut = statusManut?.emManutencao;
            const isActive = location.pathname === item.path;

            return (
              <div key={item.id} className="sidebar-nav-wrapper">
                <Link
                  to={item.path}
                  onClick={(e) => handleNavClick(e, item.path, item.label)}
                  className={`sidebar-nav-item ${isActive ? "active" : ""}`}
                  aria-label={item.label}
                  title={item.label}
                  onMouseEnter={(e) => showTooltip(e, item.label, "", emManut)}
                  onMouseLeave={hideTooltip}
                >
                  <span className="sidebar-icon">{item.icon}</span>
                  {emManut && (
                    <span
                      className="sidebar-maintenance-dot"
                      title={statusManut?.isGeral ? "Sistema em Manutenção" : "Tela em Manutenção"}
                    />
                  )}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* BASE: CONTROLE DE ACESSO (SE FULL ACCESS) */}
        {onOpenAccessModal && isFullAccess && (
          <div className="sidebar-user-controls">
            <div className="sidebar-nav-wrapper">
              <button
                type="button"
                onClick={onOpenAccessModal}
                className="sidebar-action-btn access"
                aria-label="Conceder / Criar Acesso"
                title="Conceder / Criar Acessos"
                onMouseEnter={(e) => showTooltip(e, "Conceder / Criar Acessos", "Permissões de Usuários")}
                onMouseLeave={hideTooltip}
              >
                <span className="sidebar-icon">⚙️</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* OVERLAY DA ANIMAÇÃO DE REDIRECIONAMENTO */}
      {isNavigating && (
        <div className="nav-loading-overlay">
          <div className="nav-loading-card">
            <div className="nav-hourglass-icon">⏳</div>
            <h3 className="nav-loading-title">Aguarde...</h3>
            <p className="nav-loading-subtitle">{loadingText}</p>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO DE PERFIL */}
      {showProfileModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowProfileModal(false);
            }
          }}
        >
          <div className="modal-content" style={{ maxWidth: "440px" }}>
            <h3 className="modal-title">👤 Editar Perfil</h3>

            <div className="modal-avatar-container-with-actions">
              <div
                className="modal-avatar-wrapper"
                onClick={() => fileInputRef.current?.click()}
                title="Clique para alterar sua foto de perfil"
              >
                {editAvatar ? (
                  <img
                    src={editAvatar}
                    alt="Preview Avatar"
                    className="modal-avatar-img"
                  />
                ) : (
                  <div className="modal-avatar-placeholder">👤</div>
                )}
                <div className="avatar-edit-overlay">
                  <span className="avatar-pencil-icon">✏️</span>
                  <span className="avatar-edit-hint">Editar</span>
                </div>
              </div>

              <button
                type="button"
                className="btn-modal-alterar-tema"
                onClick={() => setShowThemeModal(true)}
                title="Personalizar cores e tema do sistema"
              >
                <span>🎨</span>
                <span>Alterar Tema</span>
              </button>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: "none" }}
              />
            </div>

            <form onSubmit={handleSaveProfile}>
              <div className="field-group">
                <label className="field-label">Nome Completo:</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="form-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label">Número do WhatsApp:</label>
                <input
                  type="text"
                  placeholder="(00) 00000-0000"
                  value={editWhatsapp}
                  onChange={(e) => setEditWhatsapp(formatWhatsApp(e.target.value))}
                  className="form-input"
                />
              </div>

              <div style={{ margin: "14px 0 10px", borderTop: "1px solid #334155", paddingTop: "12px" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>
                  🔒 Alteração de Senha (Opcional)
                </span>
              </div>

              <div className="field-group">
                <label className="field-label">Senha Antiga:</label>
                <input
                  type="password"
                  placeholder="Digite sua senha atual"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label">Nova Senha:</label>
                <input
                  type="password"
                  placeholder="Digite a nova senha"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label">Repetir Senha:</label>
                <input
                  type="password"
                  placeholder="Repita a nova senha"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="form-input"
                />
              </div>

              <div style={{ marginTop: "14px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "12px", marginBottom: "4px" }}>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent("reiniciar_todos_tutoriais"));
                    setShowProfileModal(false);
                    toast.info("🎓 Tutoriais prontos! Para visualizar o tutorial de qualquer tela, basta clicar no botão '🎓 Tutorial'.");
                  }}
                  style={{
                    width: "100%",
                    background: "rgba(168, 85, 247, 0.12)",
                    border: "1px solid rgba(168, 85, 247, 0.35)",
                    color: "#c084fc",
                    borderRadius: "6px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                  title="Reiniciar os tutoriais interativos de todas as telas"
                >
                  <span>🔄</span> Reiniciar Todos os Tutoriais do Sistema
                </button>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="btn-cancel"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-save">
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MENU RESPONSIVO MOBILE DROPDOWN / DRAWER */}
      {mobileMenuOpen && (
        <div className="mobile-navbar-dropdown" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-navbar-content" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-navbar-header">
              <span className="mobile-navbar-title">📱 Menu do Sistema</span>
              <button
                type="button"
                className="mobile-navbar-close"
                onClick={() => setMobileMenuOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="mobile-navbar-links">
              {navItems.map((item) => {
                if (!canAccess(item.id)) return null;
                const emManut = verificarManutencaoTela(item.path, systemStatus)?.emManutencao;
                const isActive = location.pathname === item.path;

                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    onClick={(e) => handleNavClick(e, item.path, item.label)}
                    className={`mobile-nav-item ${isActive ? "active" : ""}`}
                  >
                    <span>{item.icon}</span> {item.label}
                    {emManut && (
                      <span
                        style={{
                          marginLeft: "auto",
                          fontSize: "0.7rem",
                          color: "#f59e0b",
                          background: "rgba(245, 158, 11, 0.2)",
                          padding: "1px 6px",
                          borderRadius: "4px",
                        }}
                      >
                        Ajuste
                      </span>
                    )}
                  </Link>
                );
              })}
              <div style={{ height: "1px", background: "rgba(255, 255, 255, 0.08)", margin: "8px 0" }} />
              <button
                type="button"
                className="mobile-nav-item"
                style={{ color: "#c084fc", fontWeight: 700 }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.dispatchEvent(new CustomEvent("abrir_tutorial_tela"));
                }}
              >
                <span>🎓</span> Tutorial da Tela Atual
              </button>
              <button
                type="button"
                className="mobile-nav-item logout"
                onClick={handleLogout}
              >
                <span>🚪</span> Sair da Conta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO DE TEMA */}
      <ModalEditarTema
        isOpen={showThemeModal}
        onClose={() => setShowThemeModal(false)}
      />

      {/* TOOLTIP FLUTUANTE GLOBAL DA SIDEBAR (PORTAL FIXO NO VIEWPORT) */}
      {floatingTooltip.visible && (
        <div
          className="sidebar-floating-portal-tooltip"
          style={{
            top: `${floatingTooltip.top}px`,
            left: `${floatingTooltip.left}px`,
          }}
        >
          <span className="tooltip-label">{floatingTooltip.label}</span>
          {floatingTooltip.sub && (
            <span className="tooltip-sub">{floatingTooltip.sub}</span>
          )}
          {floatingTooltip.emManut && (
            <span className="tooltip-maintenance-badge">
              🟡 Em Ajuste / Manutenção
            </span>
          )}
        </div>
      )}
    </>
  );
}