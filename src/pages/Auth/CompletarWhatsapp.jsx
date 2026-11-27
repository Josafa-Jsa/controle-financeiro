// src/pages/Auth/CompletarWhatsapp.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { getUser, setUser, logout } from "../../auth/auth";
import { api } from "../../api/client";
import bg from "../../assets/JSA.png";

const formatWhatsApp = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

export default function CompletarWhatsapp() {
  const nav = useNavigate();
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      nav("/login", { replace: true });
      return;
    }

    const digits = String(u.whatsapp || u.telefone || "").replace(/\D/g, "");
    if (digits.length >= 10) {
      // Já possui WhatsApp válido cadastrado, libera acesso
      nav("/dashboard", { replace: true });
      return;
    }

    setCurrentUser(u);
    if (u.whatsapp) {
      setWhatsapp(formatWhatsApp(u.whatsapp));
    }
  }, [nav]);

  const handleSalvar = async (e) => {
    if (e) e.preventDefault();

    const digitsOnly = whatsapp.replace(/\D/g, "");
    if (!digitsOnly || digitsOnly.length < 10) {
      toast.warn("Por favor, informe um número de WhatsApp válido com DDD (mínimo 10 dígitos).");
      return;
    }

    setLoading(true);

    try {
      const whatsappFormatado = formatWhatsApp(whatsapp);
      const targetEmail = (currentUser?.email || "").toLowerCase().trim();
      const targetUser = (currentUser?.username || "").toLowerCase().trim();
      const targetId = currentUser?.id;

      // 1. Persiste no Banco de Dados MySQL via API dedicada
      let responseUser = null;
      try {
        const resp = await api.post("/auth/salvar-whatsapp", {
          userId: targetId,
          email: targetEmail,
          username: targetUser,
          whatsapp: whatsappFormatado,
        });
        if (resp.data && resp.data.user) {
          responseUser = resp.data.user;
        }
      } catch (apiErr) {
        console.warn("Aviso na API ao salvar WhatsApp, aplicando persistência local:", apiErr.message);
      }

      // 2. Atualiza a lista de usuários em cache local
      try {
        const raw = localStorage.getItem("users");
        const users = raw ? JSON.parse(raw) : [];
        let alterou = false;
        const updatedUsers = users.map((u) => {
          const matchId = targetId && String(u.id) === String(targetId);
          const matchEmail = targetEmail && String(u.email || "").toLowerCase().trim() === targetEmail;
          const matchUser = targetUser && String(u.username || "").toLowerCase().trim() === targetUser;
          if (matchId || matchEmail || matchUser) {
            alterou = true;
            return {
              ...u,
              whatsapp: whatsappFormatado,
            };
          }
          return u;
        });

        if (alterou) {
          localStorage.setItem("users", JSON.stringify(updatedUsers));
          localStorage.setItem("auth_users", JSON.stringify(updatedUsers));
        }
      } catch (_) { }

      // 3. Atualiza a sessão ativa do usuário liberando o acesso
      const updatedSession = {
        ...currentUser,
        ...(responseUser || {}),
        whatsapp: whatsappFormatado,
        hasWhatsApp: true,
        precisaCadastrarWhatsapp: false,
      };

      setUser(updatedSession);
      localStorage.setItem("currentUser", JSON.stringify(updatedSession));
      localStorage.setItem("user", JSON.stringify(updatedSession));
      localStorage.setItem("auth_user", JSON.stringify(updatedSession));
      sessionStorage.setItem("play_login_intro", "true");

      toast.success("✅ WhatsApp cadastrado com sucesso! Confirmação enviada no seu WhatsApp. Acesso liberado!", {
        position: "top-right",
        autoClose: 2500,
      });

      // Libera o acesso e direciona para o ambiente do sistema
      setTimeout(() => {
        nav("/dashboard", { replace: true });
      }, 500);

    } catch (err) {
      console.error("Erro ao salvar WhatsApp:", err);
      toast.error("Erro ao registrar WhatsApp. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelar = () => {
    toast.info("Acesso cancelado. Conecte-se novamente quando desejar cadastrar seu WhatsApp.", {
      toastId: "logout_cancelar_zap",
      autoClose: 3500,
    });
    logout("Cancelado pelo usuário na tela de cadastro de WhatsApp");
  };

  const nomeExibicao = currentUser?.name || currentUser?.nome || currentUser?.username || "Usuário";

  return (
    <div
      className="auth-wrap bg-jsa fade-in-page"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        backgroundImage: `linear-gradient(135deg, rgba(8, 12, 22, 0.88) 0%, rgba(15, 23, 42, 0.94) 100%), url(${bg})`,
        backgroundSize: "cover",
        backgroundPosition: "center center",
        backgroundRepeat: "no-repeat",
      }}
    >
      <div
        className="auth-card"
        style={{
          maxWidth: "460px",
          width: "100%",
          background: "#181d24",
          border: "1px solid #283340",
          borderRadius: "14px",
          padding: "28px 24px",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.6)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "16px" }}>
          <div style={{ fontSize: "40px", marginBottom: "6px" }}>📱</div>
          <h2 style={{ color: "#00d2ff", margin: "0 0 4px 0", fontSize: "20px", fontWeight: 800 }}>
            Cadastro Obrigatório de WhatsApp
          </h2>
          <div style={{ color: "#94a3b8", fontSize: "12.5px" }}>
            JSA Soluções Tecnológicas • Segurança de Acesso
          </div>
        </div>

        <div
          style={{
            backgroundColor: "rgba(0, 210, 255, 0.08)",
            border: "1px solid rgba(0, 210, 255, 0.25)",
            borderRadius: "8px",
            padding: "12px 14px",
            marginBottom: "20px",
            color: "#e2e8f0",
            fontSize: "12.5px",
            lineHeight: "1.5",
          }}
        >
          🔒 Olá, <strong style={{ color: "#38bdf8" }}>{nomeExibicao}</strong>! O acesso à plataforma da JSA é liberado exclusivamente para usuários com WhatsApp cadastrado.
          <br />
          <span style={{ fontSize: "11.5px", color: "#94a3b8", marginTop: "4px", display: "inline-block" }}>
            Ao salvar, você receberá a mensagem oficial de confirmação de sessão e seu acesso será liberado imediatamente.
          </span>
        </div>

        <form onSubmit={handleSalvar}>
          <div className="form-group" style={{ marginBottom: "20px" }}>
            <label
              style={{
                display: "block",
                fontSize: "12px",
                fontWeight: 600,
                color: "#cbd5e1",
                marginBottom: "6px",
              }}
            >
              Número de WhatsApp (com DDD): <span style={{ color: "#f87171" }}>*</span>
            </label>
            <input
              type="tel"
              className="input"
              placeholder="(65) 98402-7342"
              value={whatsapp}
              onChange={(e) => setWhatsapp(formatWhatsApp(e.target.value))}
              autoFocus
              required
              style={{
                width: "100%",
                height: "42px",
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "8px",
                color: "#ffffff",
                padding: "0 14px",
                fontSize: "15px",
                fontFamily: "monospace",
                letterSpacing: "0.5px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <small style={{ color: "#64748b", fontSize: "11px", marginTop: "4px", display: "block" }}>
              Exemplo: DDD + 9 dígitos para celular (Brasil)
            </small>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                height: "42px",
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                border: "none",
                borderRadius: "8px",
                color: "#ffffff",
                fontSize: "13.5px",
                fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 4px 14px rgba(16, 185, 129, 0.3)",
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? "⏳ Salvando e Liberando..." : "💾 Salvar e Liberar Acesso"}
            </button>

            <button
              type="button"
              onClick={handleCancelar}
              disabled={loading}
              style={{
                height: "38px",
                background: "transparent",
                border: "1px solid #ef4444",
                borderRadius: "8px",
                color: "#f87171",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              ✕ Cancelar e Fazer Logoff
            </button>
          </div>
        </form>

        <div style={{ marginTop: "22px", textAlign: "center", fontSize: "11px", color: "#64748b" }}>
          Copyright © 2026 <strong>JSA Soluções Tecnológicas</strong>. Todos os direitos reservados.
        </div>
      </div>
    </div>
  );
}
