// src/pages/Auth/ForgotPassword.jsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import emailjs from '@emailjs/browser';
import 'react-toastify/dist/ReactToastify.css';
import './auth.css';
import '../../components/Visual Geral do Sistema/styles.css';
import bg from '../../assets/JSA.png';
import brasaoImg from '../../assets/brasao.png';
import { sendTelegramEvent } from '../../utils/telegram';
import { api } from '../../api/client';

// CONFIGURAÇÕES DO EMAILJS
const EMAILJS_SERVICE_ID = "jsasolucoestecnologicas";
const EMAILJS_TEMPLATE_ID = "template_vrnfmrt";
const EMAILJS_PUBLIC_KEY = "YUEhSf74n7z0_XT30";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  // Gera uma senha temporária aleatória de 8 caracteres
  const generateTempPassword = () => {
    return Math.random().toString(36).slice(-8).toUpperCase();
  };

  const handleResetRequest = (mail) => {
    try {
      const raw = localStorage.getItem('users');
      const arr = raw ? JSON.parse(raw) : [];
      const cleanMail = String(mail || '').toLowerCase().trim();
      
      const idx = arr.findIndex((u) => {
        const uEmail = String(u.email || '').toLowerCase().trim();
        const uUser = String(u.username || '').toLowerCase().trim();
        const uName = String(u.name || u.nome || '').toLowerCase().trim();
        return uEmail === cleanMail || uUser === cleanMail || uName === cleanMail;
      });

      const tempPassword = generateTempPassword();

      if (idx !== -1) {
        // Atualiza usuário existente marcando a flag para trocar no login
        arr[idx] = { 
          ...arr[idx], 
          password: tempPassword,
          senha: tempPassword, 
          mustChangePassword: true 
        };
        localStorage.setItem('users', JSON.stringify(arr));
        localStorage.setItem('auth_users', JSON.stringify(arr));
      } else {
        // Caso o usuário não exista no array local, cria a entrada temporária
        arr.push({
          email: cleanMail,
          username: cleanMail.split('@')[0],
          name: cleanMail.split('@')[0],
          password: tempPassword,
          senha: tempPassword,
          mustChangePassword: true
        });
        localStorage.setItem('users', JSON.stringify(arr));
        localStorage.setItem('auth_users', JSON.stringify(arr));
      }

      return tempPassword;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetEmail = email.trim();

    if (!targetEmail) {
      toast.warn('Informe seu e-mail.');
      return;
    }

    setLoading(true);
    try {
      const tempPassword = handleResetRequest(targetEmail);

      if (!tempPassword) {
        toast.error('Erro ao gerar senha provisória.');
        setLoading(false);
        return;
      }

      // 1. Sincroniza imediatamente no Banco de Dados MySQL via API
      try {
        await api.post('/auth/forgot-password', {
          email: targetEmail,
          loginInput: targetEmail,
          tempPassword: tempPassword,
        });
      } catch (apiErr) {
        console.warn('Aviso ao sincronizar senha temporária no MySQL:', apiErr);
      }

      // 2. Envio do e-mail real via EmailJS (usando jsa.tech.jsa@gmail.com)
      const templateParams = {
        to_email: targetEmail,
        temp_password: tempPassword,
      };

      try {
        await emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          templateParams,
          EMAILJS_PUBLIC_KEY
        );
      } catch (emailErr) {
        console.warn('Aviso ao enviar e-mail via EmailJS:', emailErr);
      }

      // 3. Envia notificação de controle/log para o Telegram
      try {
        await sendTelegramEvent({
          title: 'Senha Provisória Enviada por E-mail',
          emoji: '📧',
          lines: [
            `E-mail: ${targetEmail}`,
            `Senha Provisória: ${tempPassword}`,
            `Remetente: jsa.tech.jsa@gmail.com`,
            `Data/Hora: ${new Date().toLocaleString('pt-BR')}`
          ],
        });
      } catch {
        /* Notificação silenciosa caso falhe */
      }

      toast.success('Senha provisória gerada e enviada com sucesso para o seu e-mail!');

      // Redireciona para o login
      setTimeout(() => {
        navigate('/login');
      }, 2500);

    } catch (err) {
      console.error('[ForgotPassword] Erro geral ao processar recuperação:', err);
      toast.error('Erro ao processar recuperação de senha. Tente novamente.');
    } finally {
      setLoading(false);
    }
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
          Recuperar Senha
        </h1>
        <div className="auth-subtitle" style={{ textAlign: "center", marginBottom: "20px" }}>
          <span>Informe seu e-mail ou usuário para receber uma senha provisória.</span>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: 18 }}>
            <label className="label required">E-mail ou Usuário</label>
            <input
              className="input"
              type="text"
              autoComplete="email"
              placeholder="Ex: seu.nome ou nome@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>

          <button
            className="btn-login-submit"
            type="submit"
            disabled={loading}
            style={{ marginTop: "8px" }}
          >
            {loading ? (
              <span>⏳ Enviando senha provisória...</span>
            ) : (
              <span>📩 Enviar Senha Provisória</span>
            )}
          </button>

          <div className="auth-foot" style={{ marginTop: 20 }}>
            <Link className="link" to="/login" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span>←</span> Voltar ao login
            </Link>
          </div>

          <div className="auth-foot-copyright" style={{ marginTop: 22, textAlign: "center", color: "#64748b", fontSize: "11.5px" }}>
            Copyright © 2026 <strong>JSA Soluções Tecnológicas</strong>.<br />
            Todos os direitos reservados.
          </div>
        </form>
      </div>
    </div>
  );
}