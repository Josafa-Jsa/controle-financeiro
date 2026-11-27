import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./auth.css";
import { login, updateUserPassword } from "../../auth/auth";
import { api } from "../../api/client";
import bg from "../../assets/JSA.png";
import brasaoImg from "../../assets/brasao.png";

export default function ResetPassword() {
  const nav = useNavigate();
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [show, setShow] = useState(false);

  const handleUpdatePassword = async (e) => {
    e.preventDefault();

    if (novaSenha.length < 3) {
      toast.warn("A senha deve ter no mínimo 3 caracteres.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      toast.error("As senhas não coincidem.");
      return;
    }

    const rawCurrentUser = localStorage.getItem("currentUser") || localStorage.getItem("auth_user") || localStorage.getItem("user");
    if (!rawCurrentUser) {
      toast.error("Sessão expirada. Faça login novamente.");
      nav("/login");
      return;
    }

    const currentUser = JSON.parse(rawCurrentUser);
    const userEmail = String(currentUser.email || "").toLowerCase();
    const cleanPassword = novaSenha.trim();

    // 1. Sincroniza a nova senha definitiva no MySQL via API
    try {
      await api.post("/auth/reset-password", {
        id: currentUser.id,
        email: userEmail,
        username: currentUser.username,
        name: currentUser.name || currentUser.nome,
        password: cleanPassword,
      });
    } catch (apiErr) {
      console.warn("Aviso ao salvar nova senha na API:", apiErr);
    }

    // 2. Atualiza no array de usuários cadastrados e auth_users
    try {
      updateUserPassword(
        currentUser.id || userEmail,
        cleanPassword,
        userEmail,
        currentUser.username,
        currentUser.name || currentUser.nome
      );
    } catch {}

    const rawUsers = localStorage.getItem("users");
    let users = rawUsers ? JSON.parse(rawUsers) : [];

    users = users.map((u) => {
      const matchEmail = userEmail && String(u.email || "").toLowerCase() === userEmail;
      const matchUser = currentUser.username && String(u.username || "").toLowerCase() === String(currentUser.username).toLowerCase();
      const matchId = currentUser.id && String(u.id) === String(currentUser.id);
      if (matchEmail || matchUser || matchId) {
        return {
          ...u,
          password: cleanPassword,
          senha: cleanPassword,
          mustChangePassword: false,
          must_change_password: false,
        };
      }
      return u;
    });

    localStorage.setItem("users", JSON.stringify(users));
    localStorage.setItem("auth_users", JSON.stringify(users));

    // 3. Atualiza sessão do usuário atual
    const updatedCurrent = {
      ...currentUser,
      password: cleanPassword,
      senha: cleanPassword,
      mustChangePassword: false,
      must_change_password: false,
    };
    localStorage.setItem("currentUser", JSON.stringify(updatedCurrent));
    localStorage.setItem("auth_user", JSON.stringify(updatedCurrent));
    localStorage.setItem("user", JSON.stringify(updatedCurrent));

    // 4. Registra o login ativo no auth.js
    const nomeAmigavel =
      userEmail === "jsa@jsa.com" || userEmail === "jsa.admin@gmail.com"
        ? "JSA Admin"
        : (currentUser.name || currentUser.nome || userEmail.split("@")[0] || "Usuário")
            .replace(/\./g, " ")
            .replace(/(^|\s)\S/g, (l) => l.toUpperCase());

    await login({ ...updatedCurrent, email: userEmail, nome: nomeAmigavel, lembrar: true });

    toast.success("Nova senha cadastrada com sucesso!", {
      position: "top-right",
      autoClose: 1500,
    });

    setTimeout(() => {
      nav("/"); // Redireciona para o painel principal
    }, 1500);
  };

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

        <h1 className="auth-title auth-title-gradient" style={{ textAlign: "center", marginBottom: "6px" }}>
          Cadastrar Nova Senha
        </h1>
        <div className="auth-subtitle" style={{ textAlign: "center", marginBottom: "20px" }}>
          <span>Sua senha é provisória. Digite uma nova senha definitiva para acessar.</span>
        </div>

        <form onSubmit={handleUpdatePassword}>
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="label required">Nova Senha</label>
            <div className="input-with-icon">
              <input
                className="input"
                type={show ? "text" : "password"}
                placeholder="Digite sua nova senha"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                autoFocus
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

          <div className="form-group" style={{ marginBottom: 18 }}>
            <label className="label required">Confirmar Nova Senha</label>
            <input
              className="input"
              type={show ? "text" : "password"}
              placeholder="Confirme a nova senha"
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              required
            />
          </div>

          <button className="btn-login-submit" type="submit" style={{ marginTop: "6px" }}>
            <span>🚀 Salvar e Entrar no Sistema</span>
          </button>
        </form>

        <div className="auth-foot-copyright" style={{ marginTop: 22, textAlign: "center", color: "#64748b", fontSize: "11.5px" }}>
          Copyright © 2026 <strong>JSA Soluções Tecnológicas</strong>.<br />
          Todos os direitos reservados.
        </div>
      </div>
    </div>
  );
}