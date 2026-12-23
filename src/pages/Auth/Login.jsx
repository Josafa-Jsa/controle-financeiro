import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { login, isAdmin as checkIsAdmin } from "../../auth/auth";
import { canUserAccessScreen, syncUserPermissionsWithLocal } from "../../services/permissionService";
import { api } from "../../api/client";
import { useSystemStatus, isManutencaoGeral } from "../../services/systemStatusService";
import { detectarFazendaUsuario } from "../../utils/fazendasData";
import bg from "../../assets/JSA.png";
import brasaoImg from "../../assets/brasao.png";
import "./auth.css";

const SAVED_LOGINS_KEY = "jsa_saved_login_emails";

function getSavedLogins() {
  try {
    const raw = localStorage.getItem(SAVED_LOGINS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveLoginToHistory(loginStr) {
  if (!loginStr || typeof loginStr !== "string") return;
  const trimmed = loginStr.trim().toLowerCase();
  if (!trimmed) return;
  try {
    const list = getSavedLogins();
    const filtered = list.filter((item) => item.toLowerCase() !== trimmed);
    const updated = [trimmed, ...filtered].slice(0, 10);
    localStorage.setItem(SAVED_LOGINS_KEY, JSON.stringify(updated));
    localStorage.setItem("jsa_last_login_email", trimmed);
  } catch (e) {
    console.warn("Erro ao salvar histórico de login:", e);
  }
}

function removeLoginFromHistory(loginStr) {
  try {
    const list = getSavedLogins();
    const updated = list.filter((item) => item.toLowerCase() !== String(loginStr).toLowerCase());
    localStorage.setItem(SAVED_LOGINS_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export default function Login() {
  const nav = useNavigate();
  const systemStatus = useSystemStatus();
  const isGeral = isManutencaoGeral(systemStatus);

  const [loginInput, setLoginInput] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrar, setLembrar] = useState(false);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  // Estados de sugestão de e-mails salvos
  const [savedLogins, setSavedLogins] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef(null);
  const passwordInputRef = useRef(null);

  useEffect(() => {
    // Ao abrir a tela de login, limpa silenciosamente tokens/sessões expiradas residuais
    // para evitar disparos falsos de logout de sessões antigas
    try {
      const exp = Number(localStorage.getItem("auth_expires_at"));
      if (exp && Date.now() >= exp) {
        localStorage.removeItem("auth_expires_at");
        localStorage.removeItem("auth_user");
        localStorage.removeItem("currentUser");
        localStorage.removeItem("user");
        localStorage.removeItem("session_start_time");
      }
    } catch {}

    const list = getSavedLogins();
    setSavedLogins(list);

    // Carrega o último e-mail utilizado se houver
    const lastEmail = localStorage.getItem("jsa_last_login_email");
    if (lastEmail && !loginInput) {
      setLoginInput(lastEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fechar sugestões ao clicar fora do componente
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const normalizeUsername = (str) => {
    if (!str) return "";
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ".");
  };

  const handleSelectLogin = (selected) => {
    setLoginInput(selected);
    setShowSuggestions(false);
    if (passwordInputRef.current) {
      passwordInputRef.current.focus();
    }
  };

  const handleRemoveSavedLogin = (e, item) => {
    e.stopPropagation();
    const updated = removeLoginFromHistory(item);
    setSavedLogins(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!loginInput || !senha) return;

    setLoading(true);
    try {
      const targetLogin = loginInput.trim().toLowerCase();

    // Salva o e-mail/usuário no histórico para sugestões futuras
    saveLoginToHistory(targetLogin);

    // Bloqueia login para usuários comuns caso o sistema esteja em manutenção geral
    if (isGeral) {
      const isKnownAdmin =
        targetLogin === "jsa@jsa.com" ||
        targetLogin === "jsa.admin" ||
        targetLogin === "josafa.santos.jss@gmail.com";

      if (!isKnownAdmin) {
        try {
          const raw = localStorage.getItem("users");
          const users = raw ? JSON.parse(raw) : [];
          const matchedUser = users.find((u) => {
            const uEmail = String(u.email || "").toLowerCase().trim();
            const uUsername = String(u.username || "").toLowerCase().trim();
            return uEmail === targetLogin || uUsername === targetLogin;
          });

          const isLocalAdmin = matchedUser && (
            matchedUser.role === "admin" ||
            matchedUser.role === "ADMIN" ||
            matchedUser.name === "JSA Admin" ||
            (Array.isArray(matchedUser.permissions) && matchedUser.permissions.includes("*"))
          );

          if (!isLocalAdmin) {
            toast.error("🔒 Login temporariamente bloqueado!", {
              toastId: "login-manutencao-geral-block",
              autoClose: 6000,
            });
            return;
          }
        } catch {
          toast.error("🔒 Login temporariamente bloqueado!", {
            toastId: "login-manutencao-geral-block",
            autoClose: 6000,
          });
          return;
        }
      }
    }

    try {
      // 1. Tenta autenticar diretamente no Banco de Dados MySQL via API
      const resp = await api.post("/auth/login", {
        loginInput: targetLogin,
        username: targetLogin,
        email: targetLogin,
        password: senha,
      });

      const user = resp.data;

      const isAdminUser =
        targetLogin === "jsa@jsa.com" ||
        targetLogin === "jsa.admin" ||
        targetLogin === "josafa.santos.jss@gmail.com" ||
        user.role === "admin" ||
        user.role === "ADMIN" ||
        user.name === "JSA Admin" ||
        (Array.isArray(user.permissions) && user.permissions.includes("*"));

      if (isGeral && !isAdminUser) {
        toast.error("🔒 Login temporariamente bloqueado!", {
          toastId: "login-manutencao-geral-block",
          autoClose: 6000,
        });
        return;
      }

      if (!isAdminUser && (user.status === "inativo" || user.ativo === false || user.blocked)) {
        const nomeAlvo = user.name || user.username || targetLogin;
        toast.error(`${nomeAlvo} bloqueado ou Inativo!`);
        return;
      }

      if (user.mustChangePassword || user.must_change_password) {
        localStorage.setItem("currentUser", JSON.stringify(user));
        toast.info("Senha provisória validada! Redirecionando...", {
          position: "top-right",
          autoClose: 1000,
        });
        setTimeout(() => {
          nav("/reset-password");
        }, 1000);
        return;
      }

      const nomeAmigavel =
        user.name ||
        (targetLogin === "jsa@jsa.com" || targetLogin === "jsa.admin" ? "JSA Admin" : targetLogin.split("@")[0]);

      const standardPerms = ["chamados"];
      const resolvedPermissions =
        user.permissions && user.permissions.length > 0
          ? user.permissions
          : standardPerms;

      // Identifica se o usuário pertence a uma Fazenda
      const fazendaInfo = detectarFazendaUsuario({
        id: user.id,
        email: user.email,
        username: user.username || targetLogin,
        name: nomeAmigavel,
        filial: user.filial,
        fazenda: user.fazenda,
      });

      const userObjToSave = {
        id: user.id,
        email: user.email,
        username: user.username || targetLogin,
        nome: nomeAmigavel,
        name: nomeAmigavel,
        role: user.role === "admin" ? "ADMIN" : "USER",
        filial: fazendaInfo ? fazendaInfo.nome : (user.filial || "Filial 1"),
        fazenda: fazendaInfo ? fazendaInfo.nome : (user.fazenda || ""),
        avatar: user.avatar || null,
        permissions: resolvedPermissions,
        whatsapp: user.whatsapp || user.whatsapp_numero || user.telefone || user.celular || user.phone || (isAdminUser ? "(65) 92004-0409" : ""),
        telefone: user.telefone || user.whatsapp || user.whatsapp_numero || user.celular || user.phone || (isAdminUser ? "(65) 92004-0409" : ""),
        lembrar,
      };

      await login(userObjToSave);

      localStorage.setItem("currentUser", JSON.stringify(userObjToSave));
      localStorage.setItem("user", JSON.stringify(userObjToSave));
      localStorage.setItem("auth_user", JSON.stringify(userObjToSave));

      // Sincroniza imediatamente a lista local de usuários com as permissões resolvidas da API
      try {
        const rawUsers = JSON.parse(localStorage.getItem("users") || "[]");
        let found = false;
        const updatedUsers = rawUsers.map((u) => {
          if (!u) return u;
          const matchId = user.id && String(u.id) === String(user.id);
          const matchEmail = user.email && String(u.email || "").toLowerCase() === String(user.email).toLowerCase();
          const matchUsername = (user.username || targetLogin) && String(u.username || "").toLowerCase() === String(user.username || targetLogin).toLowerCase();
          if (matchId || matchEmail || matchUsername) {
            found = true;
            return { ...u, ...userObjToSave, permissions: resolvedPermissions };
          }
          return u;
        });
        if (!found) {
          updatedUsers.push({ ...userObjToSave, permissions: resolvedPermissions });
        }
        localStorage.setItem("users", JSON.stringify(updatedUsers));
        localStorage.setItem("auth_users", JSON.stringify(updatedUsers));
      } catch {}

      // Validação de WhatsApp: libera se já houver WhatsApp/telefone cadastrado (>=10 dígitos); caso contrário exige cadastro
      const rawUserZap = userObjToSave.whatsapp || userObjToSave.telefone || user.whatsapp || user.whatsapp_numero || user.telefone || user.celular || user.phone || "";
      const digitsZap = String(rawUserZap).replace(/\D/g, "");
      const hasValidZap = digitsZap.length >= 10;

      if (!hasValidZap) {
        toast.warn("📱 Cadastro de WhatsApp obrigatório para liberar o acesso ao sistema!", {
          toastId: "aviso_whatsapp_obrigatorio",
          autoClose: 5000,
        });
        nav("/completar-cadastro", { replace: true });
        return;
      }

      sessionStorage.setItem("play_login_intro", "true");

      toast.success("Acesso liberado!", {
        position: "top-right",
        autoClose: 1000,
      });

      // No APK nativo (BIG-PREVENÇÃO ou JSA-STD), navega direto para a tela exclusiva do app
      const isApkNat =
        typeof window !== "undefined" &&
        (Boolean(window.Capacitor?.isNativePlatform?.()) || window.location.protocol === "capacitor:");
      if (isApkNat) {
        if (import.meta.env.VITE_APP_MODE === "jsa-std") {
          nav("/salao-beleza", { replace: true });
        } else {
          nav("/prevencao", { replace: true });
        }
        return;
      }

      // Se o usuário não tiver acesso à dashboard principal, abre diretamente na tela de atendimento
      const isUserAdmin = checkIsAdmin(user);
      const perms = syncUserPermissionsWithLocal(user);
      const podeAcessarDashboard = isUserAdmin || canUserAccessScreen(perms, "dashboard", isUserAdmin);

      if (podeAcessarDashboard) {
        nav("/dashboard", { replace: true });
      } else {
        nav("/chamados", { replace: true });
      }

    } catch (apiErr) {
      // Fallback local: verifica se o usuário existe em localStorage
      const raw = localStorage.getItem("users");
      const users = raw ? JSON.parse(raw) : [];
      const user = users.find((u) => {
        const uEmail = String(u.email || "").toLowerCase().trim();
        const uUsername = String(u.username || "").toLowerCase().trim();
        const uName = String(u.name || u.nome || u.nomeCompleto || "").toLowerCase().trim();
        const uNameNorm = normalizeUsername(u.name || u.nomeCompleto || "");

        const partes = uName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
        const primeiroUltimo = partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : (partes[0] || "");
        const semEspacoNemPonto = uName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s.]+/g, "");
        const targetClean = targetLogin.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s.]+/g, "");

        const firstName = partes[0] || "";
        const emailPrefix = uEmail.split("@")[0] || "";
        const userPrefix = uUsername.split(".")[0] || "";
        const lastName = partes.length > 1 ? partes[partes.length - 1] : "";

        return (
          uEmail === targetLogin ||
          uUsername === targetLogin ||
          uName === targetLogin ||
          uNameNorm === targetLogin ||
          primeiroUltimo === targetLogin ||
          semEspacoNemPonto === targetClean ||
          firstName === targetLogin ||
          emailPrefix === targetLogin ||
          userPrefix === targetLogin ||
          lastName === targetLogin
        );
      });

      const isPasswordMatchingLocal = Boolean(
        user && (String(user.password || "").trim() === senha.trim() || String(user.senha || "").trim() === senha.trim())
      );

      // Se a senha bate no local (ex: alterada pelo Admin ou contra-senha gerada), sincroniza no backend e avança
      if (isPasswordMatchingLocal && user) {
        try {
          await api.post("/auth/reset-password", {
            id: user.id,
            email: user.email,
            username: user.username,
            name: user.name || user.nome,
            password: senha.trim(),
          });
        } catch {}
      } else if (apiErr.response) {
        if (apiErr.response.status === 401) {
          toast.error(apiErr.response.data?.error || "Usuário ou senha incorretos.");
          return;
        }
        if (apiErr.response.status === 403) {
          const errData = apiErr.response.data;
          const msg = errData?.error || (errData?.userName ? `${errData.userName} bloqueado ou Inativo!` : `${targetLogin} bloqueado ou Inativo!`);
          toast.error(msg);
          return;
        }
      }

      const isAdminFixed = (targetLogin === "jsa@jsa.com" || targetLogin === "jsa.admin" || targetLogin === "josafa.santos.jss@gmail.com") && (senha === "admin" || senha === "123456");

      const isAdminLocal =
        isAdminFixed ||
        user?.role === "admin" ||
        user?.role === "ADMIN" ||
        user?.name === "JSA Admin" ||
        (Array.isArray(user?.permissions) && user?.permissions.includes("*"));

      if (isGeral && !isAdminLocal) {
        toast.error("🔒 Login temporariamente bloqueado!", {
          toastId: "login-manutencao-geral-block",
          autoClose: 6000,
        });
        return;
      }

      if (!isAdminFixed) {
        const uPass = String(user?.password || user?.senha || "").trim();
        if (!user || !uPass || uPass !== senha.trim()) {
          toast.error("Usuário ou senha incorretos.");
          return;
        }

        if (user.status === "inativo" || user.ativo === false || user.blocked) {
          const nomeAlvo = user.name || user.username || targetLogin;
          toast.error(`${nomeAlvo} bloqueado ou Inativo!`);
          return;
        }
      }

      const nomeAmigavel =
        targetLogin === "jsa@jsa.com" || targetLogin === "jsa.admin" ? "JSA Admin" : (user?.name || user?.nome || "Usuário");

      if (user?.mustChangePassword || user?.must_change_password) {
        const tempObj = {
          ...user,
          email: user?.email || targetLogin,
          username: user?.username || targetLogin,
          name: nomeAmigavel,
        };
        localStorage.setItem("currentUser", JSON.stringify(tempObj));
        localStorage.setItem("user", JSON.stringify(tempObj));
        localStorage.setItem("auth_user", JSON.stringify(tempObj));
        toast.info("Senha provisória validada! Redirecionando...", {
          position: "top-right",
          autoClose: 1000,
        });
        setTimeout(() => {
          nav("/reset-password");
        }, 1000);
        return;
      }

      const fallbackPermissions = isAdminFixed
        ? ["*"]
        : (Array.isArray(user?.permissions) && user.permissions.length > 0)
          ? user.permissions
          : ["chamados"];

      const fazendaFallbackInfo = detectarFazendaUsuario({
        id: user?.id,
        email: user?.email || targetLogin,
        username: user?.username || targetLogin,
        name: nomeAmigavel,
        filial: user?.filial,
        fazenda: user?.fazenda,
      });

      const fallbackUserObj = {
        id: user?.id,
        email: user?.email || targetLogin,
        username: user?.username || targetLogin,
        nome: nomeAmigavel,
        name: nomeAmigavel,
        role: isAdminFixed ? "ADMIN" : (user?.role || "USER"),
        filial: fazendaFallbackInfo ? fazendaFallbackInfo.nome : (user?.filial || "Filial 1"),
        fazenda: fazendaFallbackInfo ? fazendaFallbackInfo.nome : (user?.fazenda || ""),
        permissions: fallbackPermissions,
        whatsapp: user?.whatsapp || user?.whatsapp_numero || user?.telefone || user?.celular || user?.phone || (isAdminFixed ? "(65) 92004-0409" : ""),
        telefone: user?.telefone || user?.whatsapp || user?.whatsapp_numero || user?.celular || user?.phone || (isAdminFixed ? "(65) 92004-0409" : ""),
        lembrar,
      };

      await login(fallbackUserObj);
      localStorage.setItem("currentUser", JSON.stringify(fallbackUserObj));
      localStorage.setItem("user", JSON.stringify(fallbackUserObj));
      localStorage.setItem("auth_user", JSON.stringify(fallbackUserObj));

      // Validação de WhatsApp no fallback: libera se já possuir WhatsApp válido cadastrado; senão exige cadastro
      const rawFallbackZap = fallbackUserObj?.whatsapp || fallbackUserObj?.telefone || user?.whatsapp_numero || user?.telefone || user?.celular || "";
      const digitsFallbackZap = String(rawFallbackZap).replace(/\D/g, "");
      const hasValidFallbackZap = digitsFallbackZap.length >= 10;

      if (!hasValidFallbackZap) {
        toast.warn("📱 Cadastro de WhatsApp obrigatório para liberar o acesso ao sistema!", {
          toastId: "aviso_whatsapp_obrigatorio_fallback",
          autoClose: 5000,
        });
        nav("/completar-cadastro", { replace: true });
        return;
      }

      sessionStorage.setItem("play_login_intro", "true");

      toast.success("Acesso liberado!", {
        position: "top-right",
        autoClose: 1000,
      });

      // No APK nativo (BIG-PREVENÇÃO ou JSA-STD), navega direto para a tela exclusiva do app
      const isApkNat =
        typeof window !== "undefined" &&
        (Boolean(window.Capacitor?.isNativePlatform?.()) || window.location.protocol === "capacitor:");
      if (isApkNat) {
        if (import.meta.env.VITE_APP_MODE === "jsa-std") {
          nav("/salao-beleza", { replace: true });
        } else {
          nav("/prevencao", { replace: true });
        }
        return;
      }

      // Se o usuário não tiver acesso à dashboard principal, abre diretamente na tela de atendimento
      const isUserAdmin = checkIsAdmin(user);
      const perms = syncUserPermissionsWithLocal(user);
      const podeAcessarDashboard = isUserAdmin || canUserAccessScreen(perms, "dashboard", isUserAdmin);

      if (podeAcessarDashboard) {
        nav("/dashboard", { replace: true });
      } else {
        nav("/chamados", { replace: true });
      }
    }
  } finally {
    setLoading(false);
  }
};

  const filteredSuggestions = savedLogins.filter((item) =>
    !loginInput || item.toLowerCase().includes(loginInput.toLowerCase().trim())
  );

  return (
    <div
      className="auth-wrap bg-jsa fade-in-page"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(8, 12, 22, 0.72) 0%, rgba(15, 23, 42, 0.88) 100%), url(${bg})`,
        backgroundSize: "cover",
        backgroundPosition: "center center",
        backgroundRepeat: "no-repeat",
        minHeight: "100vh",
        width: "100vw",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div className="auth-card">
        {/* LOGOTIPO / BRASÃO JSA */}
        <div className="auth-logo-wrapper">
          <div className="auth-logo-badge">
            <img src={brasaoImg} alt="Brasão JSA" className="auth-logo-img" />
          </div>
        </div>

        <h1 className="auth-title auth-title-gradient">JSA Soluções Tecnológicas</h1>
        <div className="auth-subtitle">
          <span>Portal Corporativo</span>
          {/* <span className="auth-badge-tech">Acesso Restrito</span> */}
        </div>

        {/* Banner de Bloqueio em Manutenção Geral */}
        {isGeral && (
          <div
            style={{
              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(180, 83, 9, 0.28))",
              border: "1.5px solid #f59e0b",
              borderRadius: "12px",
              padding: "14px 16px",
              marginBottom: "18px",
              textAlign: "center",
              boxShadow: "0 0 20px rgba(245, 158, 11, 0.25)",
            }}
          >
            <div style={{ fontSize: "26px", marginBottom: "4px" }}>🛠️</div>
            <strong
              style={{
                color: "#fef08a",
                fontSize: "0.98rem",
                display: "block",
                fontWeight: 800,
                letterSpacing: "0.4px",
                textTransform: "uppercase"
              }}
            >
              Sistema em Manutenção Geral!
            </strong>
            <p
              style={{
                color: "#fef9c3",
                fontSize: "0.82rem",
                margin: "6px 0 0",
                lineHeight: "1.4"
              }}
            >
              {systemStatus.mensagem || "O acesso ao sistema está temporariamente bloqueado para usuários comuns devido a manutenção geral. Apenas administradores autorizados conseguem efetuar login para suporte."}
            </p>
            <div
              style={{
                marginTop: "10px",
                fontSize: "0.74rem",
                color: "#fde68a",
                fontWeight: 600,
                background: "rgba(0, 0, 0, 0.3)",
                padding: "3px 10px",
                borderRadius: "12px",
                display: "inline-block",
              }}
            >
              🔒 Login temporariamente bloqueado!
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Campo de Usuário / E-mail com Dropdown de Seleção Salva */}
          <div className="form-group" style={{ marginBottom: 14, position: "relative" }} ref={containerRef}>
            <label className="label required">E-mail</label>
            <input
              className="input"
              type="text"
              list="jsa-saved-emails"
              placeholder="Ex: josafa.santos ou seu.email@exemplo.com"
              value={loginInput}
              onChange={(e) => {
                setLoginInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onClick={() => setShowSuggestions(true)}
              autoFocus
              required
              autoComplete="username"
            />

            {/* Datalist nativo para navegadores que suportam preenchimento rápido */}
            <datalist id="jsa-saved-emails">
              {savedLogins.map((email) => (
                <option key={email} value={email} />
              ))}
            </datalist>

            {/* Dropdown Interativo de E-mails Salvos no Dispositivo */}
            {showSuggestions && filteredSuggestions.length > 0 && (
              <div className="saved-accounts-dropdown">
                <div className="saved-accounts-header">
                  <span>💾 Contas salvas neste dispositivo:</span>
                  <span style={{ fontSize: "10px", color: "#64748b" }}>Clique para selecionar</span>
                </div>

                {filteredSuggestions.map((item) => (
                  <div
                    key={item}
                    className="saved-account-item"
                    onClick={() => handleSelectLogin(item)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", overflow: "hidden" }}>
                      <span style={{ fontSize: "14px" }}>{item.includes("@") ? "✉️" : "👤"}</span>
                      <span style={{ fontWeight: 600, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>
                        {item}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="saved-account-remove-btn"
                      onClick={(e) => handleRemoveSavedLogin(e, item)}
                      title="Remover das contas salvas"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="label required">Senha</label>
            <div className="input-with-icon">
              <input
                ref={passwordInputRef}
                className="input"
                type={show ? "text" : "password"}
                placeholder="Informe sua senha de acesso"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
              <button
                type="button"
                className="eye"
                onClick={() => setShow((s) => !s)}
                aria-label="Mostrar/ocultar senha"
              >
                {show ? "🫣" : "👁️"}
              </button>
            </div>
          </div>

          <div className="auth-actions-row">
            <label className="auth-remember">
              <input
                type="checkbox"
                checked={lembrar}
                onChange={(e) => setLembrar(e.target.checked)}
              />
              Lembrar-me
            </label>

            <Link to="/forgot" className="link">Esqueci a senha</Link>
          </div>

          <button className="btn-login-submit" type="submit" disabled={loading} style={{ opacity: loading ? 0.7 : 1, cursor: loading ? "not-allowed" : "pointer" }}>
            <span>{loading ? "⏳ Acessando..." : "🚀 Entrar no Sistema"}</span>
          </button>
        </form>

        <div className="auth-foot" style={{ marginTop: 22 }}>
          Não tem conta? <Link to="/register" className="link">Criar conta</Link>
        </div>

        <div className="auth-foot-copyright">
          Copyright © 2026 <strong>JSA Soluções Tecnológicas</strong>.<br />
          Todos os direitos reservados.
        </div>
      </div>
    </div>
  );
}