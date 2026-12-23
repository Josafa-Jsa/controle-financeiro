// src/auth/auth.js
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { sendTelegramEvent } from "../utils/telegram";
import { api } from "../api/client";

/* ==================== Constantes & Roles ==================== */
const USER_KEY = "auth_user";
const EXPIRES_KEY = "auth_expires_at";
const USERS_KEY = "auth_users";
const MUST_CHANGE_KEY = "auth_must_change_pass";
const LOGIN_SESSION_KEY = "auth_login_session_id";
const UNIFORMES_ALERTA_VISTO_KEY = "uniformes_alerta_estoque_baixo_visto_sessao";
const DURATION_MS = 12 * 60 * 60 * 1000; // 12h

export const ROLES = {
  ADMIN: "ADMIN",
  USER: "USER",
};

/* ==================== Usuários Padrão ==================== */
const DEFAULT_USERS = [];

/* ==================== Storage helpers ==================== */
function readUsers() {
  try {
    const rawAuth = localStorage.getItem(USERS_KEY);
    const rawUsers = localStorage.getItem("users");
    const listAuth = rawAuth ? JSON.parse(rawAuth) : [];
    const listUsers = rawUsers ? JSON.parse(rawUsers) : [];

    const map = new Map();
    [...listAuth, ...listUsers].forEach((u) => {
      if (!u) return;
      const key = String(u.email || u.username || u.name || u.id || "").toLowerCase().trim();
      if (key && key !== "jsa@jsa.com" && key !== "jsa.admin@gmail.com") {
        map.set(key, { ...(map.get(key) || {}), ...u });
      }
    });

    return Array.from(map.values());
  } catch {
    return [];
  }
}

function writeUsers(list) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(list));
    localStorage.setItem("users", JSON.stringify(list));
  } catch {}
}

/* ==================== Sessão ==================== */
export function getUser() {
  try {
    const raw =
      localStorage.getItem(USER_KEY) ||
      localStorage.getItem("user") ||
      localStorage.getItem("currentUser");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getCurrentUser() {
  return getUser();
}

export function setUser(u) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    localStorage.setItem("user", JSON.stringify(u));
    localStorage.setItem("currentUser", JSON.stringify(u));
  } catch {}
}

export function clearUser() {
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(MUST_CHANGE_KEY);
    localStorage.removeItem(LOGIN_SESSION_KEY);
    localStorage.removeItem(UNIFORMES_ALERTA_VISTO_KEY);
  } catch {}
}

export function getLoginSessionId() {
  try {
    let sessId = localStorage.getItem(LOGIN_SESSION_KEY);
    if (!sessId) {
      const u = getUser();
      const ident = String(u?.email || u?.username || u?.id || "anon").toLowerCase().trim();
      const exp = getExpiry() || "ativa";
      sessId = `sess_${ident}_${exp}`;
      localStorage.setItem(LOGIN_SESSION_KEY, sessId);
    }
    return sessId;
  } catch {
    return "sess_padrao";
  }
}

export function getExpiry() {
  const ts = Number(localStorage.getItem(EXPIRES_KEY));
  return Number.isFinite(ts) ? ts : 0;
}

export function setExpiry(ts) {
  try {
    localStorage.setItem(EXPIRES_KEY, String(ts));
  } catch {}
}

export function isLoggedIn() {
  const u = getUser();
  if (!u) return false;
  // Se estiver marcado como inativo ou bloqueado, não permite sessão ativa
  if (u.status === "inativo" || u.ativo === false || u.blocked) return false;
  // ADMIN nunca expira por tempo de atividade
  if (isAdmin(u)) return true;
  const exp = getExpiry();
  return exp > Date.now();
}

export function isAdmin(customUser) {
  const u = customUser || getUser();
  if (!u) return false;
  const email = String(u.email || "").toLowerCase().trim();
  const username = String(u.username || "").toLowerCase().trim();
  const name = String(u.name || u.nome || "").trim();
  const role = String(u.role || "").toUpperCase().trim();
  const perms = Array.isArray(u.permissions) ? u.permissions : [];

  return (
    role === "ADMIN" ||
    email === "jsa@jsa.com" ||
    email === "josafa.santos.jss@gmail.com" ||
    username === "jsa.admin" ||
    name === "JSA Admin" ||
    perms.includes("*") ||
    perms.includes("admin")
  );
}

/* Flag de troca obrigatória de senha */
export function getMustChangePassword() {
  return localStorage.getItem(MUST_CHANGE_KEY) === "true";
}

export function setMustChangePassword(val) {
  if (val) {
    localStorage.setItem(MUST_CHANGE_KEY, "true");
  } else {
    localStorage.removeItem(MUST_CHANGE_KEY);
  }
}

/* ==================== Gestão de Acessos & Permissões ==================== */
export function updateUserRole(userIdOrEmail, newRole, optionalEmail) {
  const users = readUsers();
  const searchId = String(userIdOrEmail || "").trim().toLowerCase();
  const searchEmail = String(optionalEmail || "").trim().toLowerCase();

  const idx = users.findIndex(
    (u) =>
      String(u.id).toLowerCase() === searchId ||
      String(u.email || "").toLowerCase() === searchId ||
      (searchEmail && String(u.email || "").toLowerCase() === searchEmail)
  );

  if (idx !== -1) {
    users[idx] = {
      ...users[idx],
      role: newRole,
    };
    writeUsers(users);
  }

  const currentUser = getUser();
  if (
    currentUser &&
    (String(currentUser.id) === searchId ||
      String(currentUser.email || "").toLowerCase() === searchId ||
      (searchEmail && String(currentUser.email || "").toLowerCase() === searchEmail))
  ) {
    setUser({ ...currentUser, role: newRole });
  }

  return { ok: true };
}

export function updateUserPermissions(userIdOrEmail, newPermissions, optionalEmail) {
  const users = readUsers();
  const searchId = String(userIdOrEmail || "").trim().toLowerCase();
  const searchEmail = String(optionalEmail || "").trim().toLowerCase();
  const targetEmail = searchEmail || (searchId.includes("@") ? searchId : null);

  const idx = users.findIndex(
    (u) =>
      String(u.id).toLowerCase() === searchId ||
      String(u.email || "").toLowerCase() === searchId ||
      (searchEmail && String(u.email || "").toLowerCase() === searchEmail) ||
      (searchId && String(u.username || "").toLowerCase() === searchId) ||
      (searchId && String(u.name || "").toLowerCase() === searchId)
  );

  if (idx !== -1) {
    users[idx] = {
      ...users[idx],
      permissions: newPermissions,
    };
  } else if (targetEmail) {
    users.push({
      id: !isNaN(Number(searchId)) ? Number(searchId) : Date.now(),
      email: targetEmail,
      name: targetEmail.split("@")[0],
      role: "USER",
      permissions: newPermissions,
    });
  }
  writeUsers(users);

  const currentUser = getUser();
  if (
    currentUser &&
    (String(currentUser.id) === searchId ||
      String(currentUser.email || "").toLowerCase() === searchId ||
      (targetEmail && String(currentUser.email || "").toLowerCase() === targetEmail) ||
      (searchId && String(currentUser.username || "").toLowerCase() === searchId))
  ) {
    setUser({ ...currentUser, permissions: newPermissions });
  }

  // Notifica o evento globalmente para abas e componentes locais
  if (targetEmail || searchId) {
    const notifyEmail = targetEmail || (idx !== -1 ? users[idx]?.email : searchId);
    const matchedU = idx !== -1 ? users[idx] : null;
    const eventPayload = {
      email: notifyEmail,
      username: matchedU?.username || searchId,
      name: matchedU?.name,
      id: matchedU?.id || searchId,
      permissions: newPermissions,
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem("permissoes_alteradas_evento", JSON.stringify(eventPayload));
    } catch {}

    window.dispatchEvent(
      new CustomEvent("permissoes_alteradas_evento", {
        detail: eventPayload,
      })
    );
  }

  return { ok: true };
}

/* ==================== Notificações Telegram ==================== */
async function notifyLogin(u) {
  try {
    const users = readUsers();
    await sendTelegramEvent({
      title: "Login realizado",
      emoji: "🔐",
      lines: [
        `Usuário: ${u?.name || u?.email || "desconhecido"}`,
        `Email: ${u?.email || "-"}`,
        `Perfil: ${u?.role || ROLES.USER}`,
        `Total de cadastrados: ${users.length}`,
        `Expira em: ${isAdmin(u) ? "Ilimitado (Admin)" : "12h"}`,
        `Data: ${new Date().toLocaleString("pt-BR")}`,
      ],
    });
  } catch {}
}

async function notifyLogout(u, reason) {
  try {
    await sendTelegramEvent({
      title: "Logout",
      emoji: "🚪",
      lines: [
        `Usuário: ${u?.name || u?.email || "desconhecido"}`,
        `Motivo: ${reason || "-"}`,
        `Data: ${new Date().toLocaleString("pt-BR")}`,
      ],
    });
  } catch {}
}

/* ==================== Fluxo de login/logout ==================== */
export async function login(user) {
  const now = Date.now();
  const userIsAdmin = isAdmin(user);
  setUser(user);

  // Gera novo ID único de sessão de login e limpa alertas vistos da sessão anterior
  try {
    const newSessionId = `sess_${now}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LOGIN_SESSION_KEY, newSessionId);
    localStorage.removeItem(UNIFORMES_ALERTA_VISTO_KEY);
  } catch {}

  if (userIsAdmin) {
    // ADMIN não possui expiração por tempo nem contador (Sessão Ilimitada)
    try {
      localStorage.removeItem(EXPIRES_KEY);
    } catch {}
  } else {
    // Usuários comuns: exatamente 12 horas de sessão ativa
    const exp = now + DURATION_MS;
    setExpiry(exp);
  }

  const emailKey = String(user?.email || "").toLowerCase().trim();
  if (emailKey) {
    try {
      localStorage.setItem(
        `user_presence_${emailKey}`,
        JSON.stringify({ email: user?.email, name: user?.name, lastSeen: Date.now(), isOnline: true })
      );
    } catch {}
  }
  const deviceType =
    (typeof window !== "undefined" &&
      (Boolean(window.Capacitor?.isNativePlatform?.()) ||
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "") ||
        window.innerWidth <= 768))
      ? "Smartphone"
      : "Desktop";
  api.post("/auth/heartbeat", { email: user?.email, userId: user?.id, name: user?.name, deviceType }).catch(() => {});
  try {
    localStorage.setItem(
      "user_presence_event",
      JSON.stringify({ type: "login", email: user?.email, name: user?.name, ts: Date.now() })
    );
  } catch {}
  await notifyLogin(user);
}

export async function logout(reason = "User logout") {
  const isSilent = /antiga|silent|silenciosa|limpeza|invalida/i.test(reason);
  const isExpired = !isSilent && (String(reason || "").includes("12h") || String(reason || "").toLowerCase().includes("expirad"));

  const u = getUser();
  const emailKey = String(u?.email || "").toLowerCase().trim();
  if (emailKey) {
    try {
      localStorage.setItem(
        `user_presence_${emailKey}`,
        JSON.stringify({ email: u?.email, name: u?.name, lastSeen: Date.now(), isOnline: false })
      );
    } catch {}
  }
  if ((u?.email || u?.id) && !isSilent) {
    api.post("/auth/logout", {
      email: u.email,
      userId: u.id,
      username: u.username,
      name: u.name || u.nome,
      whatsapp: u.whatsapp || u.telefone,
      reason,
      expired: isExpired,
      silent: isSilent,
      force: false,
    }).catch(() => {});
  }
  try {
    localStorage.setItem(
      "user_presence_event",
      JSON.stringify({ type: "logout", email: u?.email, name: u?.name, ts: Date.now() })
    );
  } catch {}
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    localStorage.removeItem(MUST_CHANGE_KEY);
    localStorage.removeItem(LOGIN_SESSION_KEY);
    localStorage.removeItem(UNIFORMES_ALERTA_VISTO_KEY);
  } catch {}
  if (!isSilent) {
    await notifyLogout(u, reason);
  }

  try {
    if (typeof window !== "undefined") {
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      } else {
        window.location.reload();
      }
    }
  } catch {}
}

/* ==================== Validação ESTRITA de Login ==================== */
export async function validateLogin(email, password) {
  const users = readUsers();
  const normalizedEmail = String(email || "").toLowerCase().trim();
  const inputPassword = String(password || "").trim();

  const idx = users.findIndex(
    (u) =>
      String(u.email || "").toLowerCase() === normalizedEmail ||
      String(u.username || "").toLowerCase() === normalizedEmail ||
      String(u.name || "").toLowerCase() === normalizedEmail
  );

  if (idx === -1) {
    return { ok: false, error: "Usuário não encontrado." };
  }

  const found = users[idx];

  // Se o usuário estiver inativo ou bloqueado, bloqueia totalmente o acesso
  const isInactive = found.status === "inativo" || found.ativo === false || found.blocked;
  if (isInactive) {
    const nomeAlvo = found.name || found.username || "Usuário";
    toast.error(`${nomeAlvo} bloqueado ou Inativo!`);
    return { ok: false, error: `${nomeAlvo} bloqueado ou Inativo!`, isBlocked: true };
  }

  if (String(found.password) !== inputPassword) {
    return { ok: false, error: "Senha incorreta!" };
  }

  const dataFormatada = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  users[idx] = {
    ...found,
    lastSeen: dataFormatada,
  };
  writeUsers(users);

  const loggedUser = {
    id: found.id,
    name: found.name,
    username: found.username || normalizedEmail,
    email: found.email,
    password: found.password,
    role: found.role || ROLES.USER,
    filial: found.filial || "Filial 1",
    avatar: found.avatar || found.foto || null,
    permissions: Array.isArray(found.permissions) ? found.permissions : ["chamados"],
    lastSeen: dataFormatada,
  };

  await login(loggedUser);

  if (found.mustChangePassword) {
    setMustChangePassword(true);
    return { ok: true, user: loggedUser, mustChangePassword: true };
  }

  setMustChangePassword(false);
  return { ok: true, user: loggedUser, mustChangePassword: false };
}

/* ==================== Troca e Reset de Senha ==================== */

export function updateUserPassword(userIdOrEmail, newPassword, optionalEmail, optionalUsername, optionalName) {
  const users = readUsers();
  const searchId = String(userIdOrEmail || "").trim().toLowerCase();
  const searchEmail = String(optionalEmail || "").trim().toLowerCase();
  const searchUser = String(optionalUsername || "").trim().toLowerCase();
  const searchName = String(optionalName || "").trim().toLowerCase();
  const cleanPass = String(newPassword || "").trim();

  let targetUser = null;
  const updated = users.map((u) => {
    const uId = String(u.id || "").trim().toLowerCase();
    const uEmail = String(u.email || "").trim().toLowerCase();
    const uUser = String(u.username || "").trim().toLowerCase();
    const uName = String(u.name || u.nome || "").trim().toLowerCase();
    const partes = uName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
    const shortUser = partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : (partes[0] || "");

    const match =
      (searchId && uId === searchId) ||
      (searchEmail && uEmail === searchEmail) ||
      (searchUser && uUser === searchUser) ||
      (searchName && uName === searchName) ||
      (searchId && (uEmail === searchId || uUser === searchId || uName === searchId || shortUser === searchId)) ||
      (searchUser && shortUser === searchUser);

    if (match) {
      targetUser = u;
      return {
        ...u,
        password: cleanPass,
        senha: cleanPass,
        mustChangePassword: false,
      };
    }
    return u;
  });

  if (targetUser) {
    writeUsers(updated);
  } else if (searchEmail || searchUser || searchName || searchId) {
    const newUser = {
      id: !isNaN(Number(userIdOrEmail)) ? Number(userIdOrEmail) : Date.now(),
      email: searchEmail || (searchId.includes("@") ? searchId : `${searchUser || searchName || 'usuario'}@jsa.com`),
      username: searchUser || (searchId.includes("@") ? searchId.split("@")[0] : searchId),
      name: optionalName || searchName || searchUser || "Usuário",
      password: cleanPass,
      senha: cleanPass,
      mustChangePassword: false,
      role: "USER",
      filial: "Filial 1",
    };
    writeUsers([...users, newUser]);
    targetUser = newUser;
  }

  // Sincroniza em background com o backend MySQL
  try {
    api.post("/auth/reset-password", {
      id: userIdOrEmail,
      email: optionalEmail || targetUser?.email || searchEmail,
      username: optionalUsername || targetUser?.username || searchUser,
      name: optionalName || targetUser?.name || searchName,
      password: cleanPass,
    }).catch(() => {});
  } catch {}

  const targetEmail = searchEmail || targetUser?.email || (searchId.includes("@") ? searchId : null);
  if (targetEmail) {
    dispararEventoLogout(targetEmail);
  }

  return { ok: true };
}

export function updatePassword(email, newPassword) {
  return updateUserPassword(email, newPassword, email);
}

export function resetPasswordRandom(email, optionalUsername, optionalName) {
  const users = readUsers();
  const normalizedEmail = String(email || "").toLowerCase().trim();
  const searchUser = String(optionalUsername || "").toLowerCase().trim();
  const searchName = String(optionalName || "").toLowerCase().trim();

  const newPass = Math.random().toString(36).slice(2, 10).toUpperCase();

  const updated = users.map((u) => {
    const uEmail = String(u.email || "").toLowerCase().trim();
    const uUser = String(u.username || "").toLowerCase().trim();
    const uName = String(u.name || u.nome || "").toLowerCase().trim();

    if (
      (normalizedEmail && uEmail === normalizedEmail) ||
      (searchUser && uUser === searchUser) ||
      (searchName && uName === searchName)
    ) {
      return {
        ...u,
        password: newPass,
        senha: newPass,
        mustChangePassword: true,
      };
    }
    return u;
  });

  writeUsers(updated);

  // Sincroniza com backend MySQL
  try {
    api.post("/auth/forgot-password", {
      email: normalizedEmail,
      loginInput: normalizedEmail || searchUser || searchName,
      tempPassword: newPass,
    }).catch(() => {});
  } catch {}

  if (normalizedEmail) {
    dispararEventoLogout(normalizedEmail);
  }
  return { ok: true, newPassword: newPass };
}

/* Dispara evento e trata logout local imediato caso seja o próprio usuário logado */
function dispararEventoLogout(emailAlvo) {
  const currentUser = getUser();
  
  if (currentUser && currentUser.email?.toLowerCase() === emailAlvo.toLowerCase()) {
    toast.warn("Você será direcionado para tela de login!", { autoClose: 3000 });
    setTimeout(() => {
      logout("Senha alterada pelo sistema");
    }, 3000);
  } else {
    localStorage.setItem(
      "senha_alterada_evento",
      JSON.stringify({
        email: emailAlvo,
        timestamp: Date.now(),
      })
    );
  }
}

export function listUsers() {
  if (!isAdmin()) return [];

  const users = readUsers();
  const currentUser = getUser();
  const exp = getExpiry();
  const isSessionActive = !!currentUser && exp > Date.now();

  // Retorna a lista calculando se o usuário está online no momento
  return users.map((u) => {
    const isThisUserLoggedIn =
      isSessionActive && u.email.toLowerCase() === currentUser.email.toLowerCase();

    return {
      ...u,
      isOnline: isThisUserLoggedIn,
      lastSeen: isThisUserLoggedIn ? "Ativo agora" : u.lastSeen || "Sem registros de acesso",
    };
  });
}

/* ==================== Watcher de Expiração & Eventos ==================== */
export function initAuthWatcher() {
  if (typeof window === "undefined") return;
  if (window.__authWatcherStarted) return;
  window.__authWatcherStarted = true;

  const tick = () => {
    try {
      if (typeof window !== "undefined") {
        const path = window.location.pathname;
        if (path === "/login" || path === "/register") {
          const exp = getExpiry();
          if (exp && Date.now() >= exp) {
            clearUser();
            try { localStorage.removeItem(EXPIRES_KEY); } catch {}
          }
          return;
        }
      }

      const u = getUser();
      if (!u) return;
      // ADMIN NUNCA EXPIRA POR TEMPO DE ATIVIDADE (Sessão Ilimitada)
      if (isAdmin(u)) {
        try {
          localStorage.removeItem(EXPIRES_KEY);
        } catch {}
        return;
      }

      const exp = getExpiry();
      if (!exp) return;
      if (Date.now() >= exp) {
        const tempoAposExp = Date.now() - exp;
        // Expiração real no momento em que o sistema desloga o usuário (menos de 60 segundos)
        if (tempoAposExp <= 60_000) {
          toast.info("Sua sessão de 12 horas expirou. Faça login novamente para continuar.", {
            toastId: "session_expired_12h",
            autoClose: 3500,
          });
          logout("Sessão expirada (12h)");
        } else {
          // Sessão antiga (offline ou aberta após horas/dias): limpeza silenciosa
          logout("Sessão antiga expirada (limpeza silenciosa)");
        }
      }
    } catch (e) {
      console.error("[auth] watcher error", e);
    }
  };

  tick();
  const id = window.setInterval(tick, 10_000);
  window.__authWatcherId = id;

  let isForcedLoggingOut = false;

  const performForcedLogout = (msg) => {
    if (isForcedLoggingOut) return;
    const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
    if (currentPath === "/login" || currentPath === "/register") {
      clearUser();
      return;
    }
    isForcedLoggingOut = true;
    clearUser();
    try {
      localStorage.removeItem("usuario_desconectado_admin");
      localStorage.removeItem("desconectar_todos_usuarios_evento");
    } catch {}

    toast.warn(msg || "Sua sessão foi encerrada pela administração. Redirecionando...", {
      toastId: "forced_logout_toast",
      autoClose: 2000,
    });

    setTimeout(() => {
      window.location.href = "/login";
    }, 1200);
  };

  const sendHeartbeat = async () => {
    if (isForcedLoggingOut) return;
    if (typeof window !== "undefined") {
      const path = window.location.pathname;
      if (path === "/login" || path === "/register") return;
    }

    const u = getUser();
    if (!u || (!u.email && !u.username && !u.id)) return;

    try {
      const emailKey = String(u.email || "").toLowerCase().trim();
      const userKey = String(u.username || "").toLowerCase().trim();

      if (emailKey) {
        try {
          localStorage.setItem(
            `user_presence_${emailKey}`,
            JSON.stringify({ email: u.email, username: u.username, name: u.name || u.nome, lastSeen: Date.now(), isOnline: true })
          );
        } catch {}
      }
      if (userKey && userKey !== emailKey) {
        try {
          localStorage.setItem(
            `user_presence_${userKey}`,
            JSON.stringify({ email: u.email, username: u.username, name: u.name || u.nome, lastSeen: Date.now(), isOnline: true })
          );
        } catch {}
      }

      const deviceType =
        typeof window !== "undefined" &&
        (Boolean(window.Capacitor?.isNativePlatform?.()) ||
          /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "") ||
          window.innerWidth <= 768)
          ? "Smartphone"
          : "Desktop";

      const resp = await api.post("/auth/heartbeat", {
        email: u.email || u.username,
        username: u.username,
        userId: u.id,
        name: u.name || u.nome || u.username || u.email,
        deviceType,
      });

      if (resp && resp.data && resp.data.forceDisconnect) {
        performForcedLogout("Sua sessão foi encerrada pela administração. Redirecionando...");
        return;
      }

      // Se a filial cadastrada do usuário foi alterada pela administração, desconecta para atualizar as atividades
      if (resp && resp.data && resp.data.filial && !isAdmin(u)) {
        const serverFilial = String(resp.data.filial).trim().toLowerCase();
        const localFilial = String(u.filial || 'Filial 1').trim().toLowerCase();
        if (serverFilial && localFilial && serverFilial !== localFilial) {
          performForcedLogout(
            `Sua filial foi alterada para ${resp.data.filial} pela administração. Por favor, conecte-se novamente para atualizar suas atividades.`
          );
          return;
        }
      }

      if (resp && resp.data && Array.isArray(resp.data.permissions)) {
        // Toda vez que conceder acesso ou remover acesso, desconecta o usuário para que faça login novamente com a atualização
        const serverPerms = resp.data.permissions;
        const currentPerms = Array.isArray(u.permissions) ? u.permissions : [];
        const hasDiff =
          serverPerms.length !== currentPerms.length ||
          serverPerms.some((p) => !currentPerms.includes(p)) ||
          currentPerms.some((p) => !serverPerms.includes(p));

        const serverRole = resp.data.role;
        const roleChanged = serverRole && u.role && String(serverRole).toLowerCase() !== String(u.role).toLowerCase();

        if ((hasDiff || roleChanged) && !isAdmin(u)) {
          performForcedLogout(
            "Suas permissões de acesso foram atualizadas pela administração. Por favor, realize login novamente para aplicar os novos acessos."
          );
          return;
        }
      }
    } catch {}
  };
  sendHeartbeat();
  window.setInterval(sendHeartbeat, 5_000);

  // Escutador global de desconexão na mesma aba
  window.addEventListener("force_user_logout", (e) => {
    const detail = e.detail || {};
    const currentUser = getUser();
    if (currentUser) {
      const matchEmail =
        detail.email && currentUser.email &&
        currentUser.email.toLowerCase() === detail.email.toLowerCase();
      const matchUser =
        detail.username && currentUser.username &&
        currentUser.username.toLowerCase() === detail.username.toLowerCase();
      const matchId =
        detail.userId && currentUser.id &&
        String(currentUser.id) === String(detail.userId);

      const isCurrentUserAdmin = isAdmin(currentUser);

      if (detail.all && !isCurrentUserAdmin) {
        performForcedLogout("Todas as sessões de usuários foram encerradas pela administração. Redirecionando...");
        return;
      }

      if (matchEmail || matchUser || matchId) {
        performForcedLogout(detail.motivo || "Sua sessão foi encerrada pela administração. Redirecionando...");
      }
    }
  });

  // Escutador global para abas secundárias
  window.addEventListener("storage", (ev) => {
    if (ev.key === EXPIRES_KEY || ev.key === USER_KEY) tick();

    if (ev.key === "desconectar_todos_usuarios_evento") {
      const currentUser = getUser();
      if (currentUser && !isAdmin(currentUser)) {
        performForcedLogout("Todas as sessões de usuários foram encerradas pela administração. Redirecionando...");
      }
      return;
    }

    if (
      (ev.key === "senha_alterada_evento" || ev.key === "usuario_desconectado_admin") &&
      ev.newValue
    ) {
      try {
        const payload = JSON.parse(ev.newValue);
        const currentUser = getUser();

        if (currentUser && payload) {
          const matchEmail =
            payload.email && currentUser.email &&
            currentUser.email.toLowerCase() === payload.email.toLowerCase();
          const matchUser =
            payload.username && currentUser.username &&
            currentUser.username.toLowerCase() === payload.username.toLowerCase();
          const matchId =
            payload.userId && currentUser.id &&
            String(currentUser.id) === String(payload.userId);

          if (matchEmail || matchUser || matchId) {
            performForcedLogout(payload.motivo || "Sua sessão foi encerrada pela administração. Redirecionando...");
          }
        }
      } catch (err) {
        console.error("Erro no watcher de desconexão:", err);
      }
    }

    if (ev.key === "permissoes_alteradas_evento" && ev.newValue) {
      try {
        const payload = JSON.parse(ev.newValue);
        const currentUser = getUser();
        if (
          currentUser &&
          !isAdmin(currentUser) &&
          ((payload.email && currentUser.email && currentUser.email.toLowerCase() === payload.email.toLowerCase()) ||
            (payload.username && currentUser.username && currentUser.username.toLowerCase() === payload.username.toLowerCase()) ||
            (payload.id && currentUser.id && String(currentUser.id) === String(payload.id)))
        ) {
          performForcedLogout(
            "Suas permissões de acesso foram atualizadas pela administração. Por favor, realize login novamente para aplicar os novos acessos."
          );
          return;
        }
      } catch {}
    }
  });
}

/* ==================== Countdown Hook ==================== */
export function useSessionCountdown() {
  const [left, setLeft] = useState(() => {
    const u = getUser();
    if (!u || isAdmin(u)) return 0; // Admin SEM contador de tempo (Sessão Ilimitada)
    const exp = getExpiry();
    return exp > 0 ? Math.max(0, exp - Date.now()) : 0;
  });

  useEffect(() => {
    const upd = () => {
      const u = getUser();
      if (!u || isAdmin(u)) {
        setLeft(0);
        return;
      }
      const exp = getExpiry();
      if (!exp) {
        setLeft(0);
        return;
      }
      const remaining = Math.max(0, exp - Date.now());
      setLeft(remaining);
      if (remaining <= 0 && exp > 0) {
        const tempoAposExp = Date.now() - exp;
        if (tempoAposExp <= 60_000) {
          toast.info("Sua sessão de 12 horas expirou. Faça login novamente para continuar.", {
            toastId: "session_expired_12h",
            autoClose: 3500,
          });
          logout("Sessão expirada (12h)");
        } else {
          logout("Sessão antiga expirada (limpeza silenciosa)");
        }
      }
    };
    upd();
    const id = setInterval(upd, 1000);
    return () => clearInterval(id);
  }, []);

  return left;
}

export function formatRemaining(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "00:00:00";
  const s = Math.floor(ms / 1000);
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${ss}`;
}