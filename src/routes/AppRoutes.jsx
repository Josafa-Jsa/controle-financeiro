import React, { useEffect } from "react";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";

/* ---------- Componentes globais ---------- */
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import MobileBottomNav from "../components/MobileBottomNav";
import BannerPlantonistaTI from "../components/BannerPlantonista/BannerPlantonistaTI";
import ChatbotIA from "../components/Chatbot/ChatbotIA";
import GerenciadorTutoriaisGlobal from "../components/Tutorial/GerenciadorTutoriaisGlobal";
import JsaLoginIntroAnimation from '../pages/Auth/JsaLoginIntroAnimation';
import TelaEmManutencaoView, { AdminMaintenanceNoticeBanner } from '../components/Visual Geral do Sistema/TelaEmManutencaoView';
import TelaSemAcessoView from '../components/Visual Geral do Sistema/TelaSemAcessoView';
import { useSystemStatus, verificarManutencaoTela } from "../services/systemStatusService";
import { useAdminPresenceAlerts } from "../hooks/useAdminPresenceAlerts";
import { isMobilePort, initDeviceMode } from "../utils/deviceMode";
import '../components/Visual Geral do Sistema/mobileExclusive2515.css';
import ProtectedRoute from "../components/ProtectedRoute";
import { canUserAccessScreen, syncUserPermissionsWithLocal } from "../services/permissionService";

/* ---------- Auth ---------- */
import { getUser, isAdmin, isLoggedIn, logout } from "../auth/auth";
import brasaoPrevencaoImg from "../assets/big.jpg";
import logoJsaImg from "../assets/JSA.png";
import apkVersionInfo from "../config/apkVersion.json";
import apkVersionStdInfo from "../config/apkVersionStd.json";
import { isTodasFiliais } from "../utils/filialUtils";

/**
 * Detecta se está rodando no APK nativo JSA-STD (Salão de Beleza exclusivo).
 */
export function isJsaStdApk() {
  if (typeof window === "undefined") return false;
  return import.meta.env.VITE_APP_MODE === "jsa-std";
}

/**
 * Detecta se está rodando no APK nativo BIG-PREVENÇÃO (Capacitor Android/iOS).
 * No navegador Web comum retorna false, mantendo todas as telas do sistema completas.
 */
export function isBigPrevencaoApk() {
  if (typeof window === "undefined") return false;
  if (isJsaStdApk()) return false;
  return (
    Boolean(window.Capacitor?.isNativePlatform?.()) ||
    window.location.protocol === "capacitor:" ||
    import.meta.env.VITE_APP_MODE === "big-prevencao"
  );
}

function JsaStdApkHeader() {
  const nav = useNavigate();
  const u = getUser() || {};
  const nome = u.name || u.nome || u.username || u.email || "Operador";
  const isAdmApk = isAdmin(u) || String(u.role || "").toUpperCase() === "ADMIN";
  const filial = isAdmApk
    ? "Todas as Filiais (ADMIN)"
    : isTodasFiliais(u)
    ? "Todas as Filiais"
    : (u.filial || u.user_filial || localStorage.getItem("usuario_filial") || "Filial 1");

  const handleSair = () => {
    try {
      logout();
    } catch {}
    nav("/login", { replace: true });
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 9990,
        background: "linear-gradient(135deg, #090d16 0%, #1e1030 100%)",
        borderBottom: "1.5px solid rgba(236, 72, 153, 0.45)",
        padding: "10px 14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        boxShadow: "0 4px 18px rgba(0, 0, 0, 0.55)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        <img
          src={logoJsaImg}
          alt="JSA-STD"
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "8px",
            objectFit: "cover",
            border: "1px solid rgba(236, 72, 153, 0.55)",
            flexShrink: 0,
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "0.95rem",
              fontWeight: 900,
              color: "#f472b6",
              letterSpacing: "0.4px",
              lineHeight: 1.1,
            }}
          >
            JSA-STD • Salão de Beleza
          </div>
          <div
            style={{
              fontSize: "0.72rem",
              color: "#cbd5e1",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              marginTop: "2px",
            }}
          >
            👤 {nome} • <strong style={{ color: "#38bdf8" }}>🏢 {filial}</strong>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSair}
        style={{
          padding: "7px 12px",
          borderRadius: "8px",
          background: "rgba(239, 68, 68, 0.16)",
          border: "1px solid rgba(239, 68, 68, 0.45)",
          color: "#fca5a5",
          fontWeight: 700,
          fontSize: "0.78rem",
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        🚪 Sair
      </button>
    </header>
  );
}

function BigPrevencaoApkHeader() {
  const nav = useNavigate();
  const u = getUser() || {};
  const nome = u.name || u.nome || u.username || u.email || "Operador";
  const isAdmApk = isAdmin(u) || String(u.role || "").toUpperCase() === "ADMIN";
  const filial = isAdmApk
    ? "Todas as Filiais (ADMIN)"
    : isTodasFiliais(u)
    ? "Todas as Filiais"
    : (u.filial || u.user_filial || localStorage.getItem("usuario_filial") || "Filial 1");

  const handleSair = () => {
    try {
      logout();
    } catch {}
    nav("/login", { replace: true });
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 9990,
        background: "linear-gradient(135deg, #090d16 0%, #111827 100%)",
        borderBottom: "1.5px solid rgba(234, 179, 8, 0.35)",
        padding: "10px 14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        boxShadow: "0 4px 18px rgba(0, 0, 0, 0.55)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        <img
          src={brasaoPrevencaoImg}
          alt="BIG-PREVENÇÃO"
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "8px",
            objectFit: "cover",
            border: "1px solid rgba(234, 179, 8, 0.5)",
            flexShrink: 0,
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "0.95rem",
              fontWeight: 900,
              color: "#facc15",
              letterSpacing: "0.4px",
              lineHeight: 1.1,
            }}
          >
            BIG-PREVENÇÃO
          </div>
          <div
            style={{
              fontSize: "0.72rem",
              color: "#cbd5e1",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              marginTop: "2px",
            }}
          >
            👤 {nome} • <strong style={{ color: "#38bdf8" }}>🏢 {filial}</strong>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSair}
        style={{
          padding: "7px 12px",
          borderRadius: "8px",
          background: "rgba(239, 68, 68, 0.16)",
          border: "1px solid rgba(239, 68, 68, 0.45)",
          color: "#fca5a5",
          fontWeight: 700,
          fontSize: "0.78rem",
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        🚪 Sair
      </button>
    </header>
  );
}

/* ---------- Páginas de Auth (públicas) ---------- */
import Login from "../pages/Auth/Login";
import Register from "../pages/Auth/Register";
import ForgotPassword from "../pages/Auth/ForgotPassword";
import ResetPassword from "../pages/Auth/ResetPassword";
import CompletarWhatsapp from "../pages/Auth/CompletarWhatsapp";

/* ---------- Páginas (privadas) ---------- */
import Dashboard from "../pages/Dashboard/Dashboard";
import ContasPage from "../pages/Contas/ContasPage";
import FluxoPage from "../pages/FluxoCaixa/FluxoPage";
import SimuladorPage from "../pages/Simulador/SimuladorPage";
import ContratosPage from "../pages/Contratos/ContratosPage";
import ContratoInternetPage from "../pages/Contratos/ContratoInternetPage";
import EstoquePage from "../pages/Estoque/EstoquePage";
import NotasPage from "../pages/NotasFiscais/NotasPage";
import ControleNotasPage from "../pages/ControleNotas/ControleNotasPage";
import PrevencaoPage from "../pages/Prevencao/PrevencaoPage";
import ControleUniformesPage from "../pages/Uniformes/ControleUniformesPage";
import GestaoAgendamentoPage from "../pages/Agendamento/GestaoAgendamentoPage";
import RecursosHumanosPage from "../pages/RecursosHumanos/RecursosHumanosPage";
import AdmissaoDigitalCandidatoPage from "../pages/RecursosHumanos/AdmissaoDigitalCandidatoPage";
import WhatsAppCentralPage from "../pages/WhatsApp/WhatsAppCentralPage";
import VendasPage from "../pages/Vendas/VendasPage";
import ConsultaProdutoQRCodePage from "../pages/Estoque/ConsultaProdutoQRCodePage";
import CombustivelHerbicidasPage from "../pages/Combustivel/CombustivelHerbicidasPage";
import SalaoBelezaPage from "../pages/SalaoBeleza/SalaoBelezaPage";
import PecuariaPage from "../pages/Pecuaria/PecuariaPage";
import JsaAgroPage from "../pages/Agro/JsaAgroPage";

/* ---------- Chamados ---------- */
import ChamadosAdmin from "../pages/Chamados/ChamadosAdmin";
import ChamadosClient from "../pages/Chamados/ChamadosClient";

/* ---------- Ordem de Serviço ---------- */
import OrdemServicoForm from "../pages/Os/OrdemServicoForm";
import OrdemServicoList from "../pages/Os/OrdemServicoList";

/* ---------- Admin ---------- */
import LogPage from "../pages/Admin/Log";
import AdminUsersPage from "../pages/Admin/AdminUsersPage";
import AdminWhatsAppUsersPage from "../pages/Admin/AdminWhatsAppUsersPage";

/* =========================================================
   Funções auxiliares de checagem
========================================================= */
function checkIsLoggedIn() {
  return isLoggedIn();
}

function checkIsAdmin() {
  return isAdmin();
}

/* =========================================================
   Componente Roteador de Atendimento / Chamados
========================================================= */
function ChamadosRouter() {
  try {
    const isUserAdmin = checkIsAdmin();
    return isUserAdmin ? <ChamadosAdmin /> : <ChamadosClient />;
  } catch (error) {
    console.error("Erro ao redirecionar chamados:", error);
    return <ChamadosClient />;
  }
}

/* =========================================================
   Componente Roteador de Dashboard (Respeita Permissões)
========================================================= */
function DashboardRouter() {
  try {
    const u = getUser();
    if (!u) return <Navigate to="/login" replace />;

    // Validação obrigatória de WhatsApp: libera o sistema apenas se cadastrado (verifica todos os campos)
    const digitsZap = String(
      u.whatsapp || u.whatsapp_numero || u.telefone || u.celular || u.phone || ""
    ).replace(/\D/g, "");
    if (digitsZap.length < 10) {
      return <Navigate to="/completar-cadastro" replace />;
    }

    // 0. Redirecionamento inteligente ao escanear QR Code de documentos via smartphone ou leitor
    try {
      const sp = new URLSearchParams(window.location.search);
      let hp = new URLSearchParams();
      if (window.location.hash.includes('?')) {
        hp = new URLSearchParams(window.location.hash.substring(window.location.hash.indexOf('?')));
      }
      const consultaDoc = String(hp.get('consultaDoc') || sp.get('consultaDoc') || hp.get('abrirOc') || sp.get('abrirOc') || '').trim();
      const moduloQuery = String(hp.get('modulo') || sp.get('modulo') || '').trim().toLowerCase();
      const docUpper = consultaDoc.toUpperCase();

      if (moduloQuery === 'prevencao' || docUpper.startsWith('OC-') || docUpper.startsWith('OC_')) {
        return <Navigate to={`/prevencao${window.location.search || ''}${window.location.hash || ''}`} replace />;
      }
      if (moduloQuery === 'uniformes' || docUpper.startsWith('ROM-') || docUpper.startsWith('UNI-') || docUpper.startsWith('ENT-') || docUpper.startsWith('DES-')) {
        return <Navigate to={`/uniformes${window.location.search || ''}${window.location.hash || ''}`} replace />;
      }
      if (moduloQuery === 'rh' || docUpper.startsWith('PONTO-') || docUpper.startsWith('FOLHA-') || docUpper.startsWith('ATEST-')) {
        return <Navigate to={`/rh${window.location.search || ''}${window.location.hash || ''}`} replace />;
      }
    } catch (_) { }

    const isUserAdmin = checkIsAdmin();
    if (isUserAdmin) {
      return <Dashboard />;
    }

    const perms = syncUserPermissionsWithLocal(u);

    // Se o usuário tem permissão para o Dashboard, renderiza o Dashboard
    if (canUserAccessScreen(perms, "dashboard", isUserAdmin)) {
      return <Dashboard />;
    }

    // Se o usuário não tiver permissão para a dashboard principal, redireciona diretamente para a tela de atendimento
    return <Navigate to="/chamados" replace />;
  } catch (error) {
    console.error("Erro no roteamento do dashboard:", error);
    return <Dashboard />;
  }
}

function AdminRoute({ children }) {
  if (!checkIsAdmin()) return <Navigate to="/" replace />;
  return children;
}

/* =========================================================
   Layout Principal
========================================================= */
function Layout({ children }) {
  const location = useLocation();
  const path = location.pathname;

  // Alertas em tempo real de conexão e desconexão de usuários exclusivos para o Administrador
  useAdminPresenceAlerts();

  const [showIntroAnimation, setShowIntroAnimation] = React.useState(() => {
    return sessionStorage.getItem("play_login_intro") === "true";
  });

  useEffect(() => {
    initDeviceMode();
    if (sessionStorage.getItem("play_login_intro") === "true") {
      setShowIntroAnimation(true);
    }
  }, [location]);

  const isAuthPage =
    path.startsWith("/login") ||
    path.startsWith("/register") ||
    path.startsWith("/forgot") ||
    path.startsWith("/reset-password") ||
    path.startsWith("/completar-cadastro") ||
    path.startsWith("/admissao");

  const isApkPrevencao = isBigPrevencaoApk();
  const isApkStd = isJsaStdApk();
  const isApkStandalone = isApkPrevencao || isApkStd;
  const showMobileNav = !isApkStandalone && isMobilePort() && !isAuthPage;
  const apkVersaoAtual = isApkStd
    ? (apkVersionStdInfo?.version || "JSA-001#1")
    : (apkVersionInfo?.version || "JSA-001#1");

  return (
    <div className={`app-main-layout${isApkStd ? " apk-jsa-std-root" : ""}`}>
      {/* ANIMAÇÃO DE 3 SEGUNDOS LOGO APÓS SAIR DO LOGIN */}
      {!isApkStandalone && showIntroAnimation && (
        <JsaLoginIntroAnimation
          onComplete={() => {
            sessionStorage.removeItem("play_login_intro");
            setShowIntroAnimation(false);
          }}
        />
      )}

      {!isAuthPage && (
        isApkStd ? <JsaStdApkHeader /> : isApkPrevencao ? <BigPrevencaoApkHeader /> : <Navbar />
      )}

      <main className={`app-main-content${isApkStd ? " apk-jsa-std-main" : ""}`}>
        {children}
      </main>

      {!isAuthPage && !isApkStandalone && <Footer />}
      {!isAuthPage && !isApkStandalone && <ChatbotIA />}
      {!isAuthPage && !isApkStandalone && <GerenciadorTutoriaisGlobal />}
      {showMobileNav && <MobileBottomNav />}
      {isApkStandalone && (
        <footer
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            textAlign: "right",
            padding: "12px 16px 18px 140px",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#cbd5e1",
            letterSpacing: "0.4px",
            borderTop: "1px solid rgba(51, 65, 85, 0.45)",
            background: "rgba(9, 13, 22, 0.92)",
            boxSizing: "border-box",
          }}
        >
          <span>
            Versão <strong style={{ color: isApkStd ? "#f472b6" : "#38bdf8" }}>{apkVersaoAtual}</strong>
          </span>
        </footer>
      )}
    </div>
  );
}

/* =========================================================
   Componente Principal de Rotas
========================================================= */
export default function AppRoutes({ ordens, adicionarOrdem, excluirOrdem }) {
  // Modo exclusivo do APK JSA-STD: somente Login + Salão de Beleza
  if (isJsaStdApk()) {
    return (
      <Layout>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/completar-cadastro"
            element={
              <ProtectedRoute>
                <CompletarWhatsapp />
              </ProtectedRoute>
            }
          />
          <Route
            path="/salao-beleza"
            element={
              <ProtectedRoute>
                <SalaoBelezaPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/salao"
            element={
              <ProtectedRoute>
                <SalaoBelezaPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              checkIsLoggedIn() ? (
                <Navigate to="/salao-beleza" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </Layout>
    );
  }

  // Modo exclusivo do APK BIG-PREVENÇÃO: somente Login + Prevenção de Perdas e Roubos
  if (isBigPrevencaoApk()) {
    return (
      <Layout>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/completar-cadastro"
            element={
              <ProtectedRoute>
                <CompletarWhatsapp />
              </ProtectedRoute>
            }
          />
          <Route
            path="/prevencao"
            element={
              <ProtectedRoute>
                <PrevencaoPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              checkIsLoggedIn() ? (
                <Navigate to="/prevencao" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </Layout>
    );
  }

  return (
    <Layout>
      <Routes>
        {/* PÚBLICAS */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/admissao/:token" element={<AdmissaoDigitalCandidatoPage />} />

        {/* ATUALIZAÇÃO CADASTRAL DE WHATSAPP */}
        <Route
          path="/completar-cadastro"
          element={
            <ProtectedRoute>
              <CompletarWhatsapp />
            </ProtectedRoute>
          }
        />

        {/* PRIVADAS */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardRouter />
            </ProtectedRoute>
          }
        />

        <Route
          path="/contas"
          element={
            <ProtectedRoute requiredPermission="contas">
              <ContasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardRouter />
            </ProtectedRoute>
          }
        />

        <Route
          path="/fluxo"
          element={
            <ProtectedRoute requiredPermission="fluxo">
              <FluxoPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/simulador"
          element={
            <ProtectedRoute requiredPermission="simulador">
              <SimuladorPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/contratos"
          element={
            <ProtectedRoute requiredPermission="contratos">
              <ContratosPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/contrato-internet"
          element={
            <ProtectedRoute requiredPermission="contrato-internet">
              <ContratoInternetPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/estoque"
          element={
            <ProtectedRoute requiredPermission="estoque">
              <EstoquePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/consulta-produtos"
          element={
            <ProtectedRoute requiredPermission="consulta-produtos">
              <ConsultaProdutoQRCodePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/combustivel"
          element={
            <ProtectedRoute requiredPermission="combustivel">
              <CombustivelHerbicidasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/combustivel-herbicidas"
          element={
            <ProtectedRoute requiredPermission="combustivel">
              <CombustivelHerbicidasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/vendas"
          element={
            <ProtectedRoute requiredPermission="vendas">
              <VendasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/pdv"
          element={
            <ProtectedRoute requiredPermission="vendas">
              <VendasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/notas"
          element={
            <ProtectedRoute requiredPermission="notas">
              <NotasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/controle-notas"
          element={
            <ProtectedRoute requiredPermission="controle-notas">
              <ControleNotasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/controle-de-notas"
          element={
            <ProtectedRoute requiredPermission="controle-notas">
              <ControleNotasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/prevencao"
          element={
            <ProtectedRoute requiredPermission="prevencao">
              <PrevencaoPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/uniformes"
          element={
            <ProtectedRoute requiredPermission="uniformes">
              <ControleUniformesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/agendamento"
          element={
            <ProtectedRoute requiredPermission="agendamento">
              <GestaoAgendamentoPage />
            </ProtectedRoute>
          }
        />

        {/* SALÃO DE BELEZA & ESTÉTICA (AUTÔNOMO COM WHATSAPP) */}
        <Route
          path="/salao-beleza"
          element={
            <ProtectedRoute requiredPermission="salao-beleza">
              <SalaoBelezaPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/salao"
          element={
            <ProtectedRoute requiredPermission="salao-beleza">
              <SalaoBelezaPage />
            </ProtectedRoute>
          }
        />

        {/* PECUÁRIA (TELA DO PEÃO — CAMPO / CURRAL) */}
        <Route
          path="/pecuaria"
          element={
            <ProtectedRoute requiredPermission="pecuaria">
              <PecuariaPage />
            </ProtectedRoute>
          }
        />

        {/* JSA-AGRO (GESTÃO AGRÍCOLA COMPLETA) */}
        <Route
          path="/jsa-agro"
          element={
            <ProtectedRoute requiredPermission="jsa-agro">
              <JsaAgroPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agro"
          element={
            <ProtectedRoute requiredPermission="jsa-agro">
              <JsaAgroPage />
            </ProtectedRoute>
          }
        />

        {/* RECURSOS HUMANOS */}
        <Route
          path="/recursos-humanos"
          element={
            <ProtectedRoute requiredPermission="recursos-humanos">
              <RecursosHumanosPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rh"
          element={
            <ProtectedRoute requiredPermission="recursos-humanos">
              <RecursosHumanosPage />
            </ProtectedRoute>
          }
        />

        {/* WHATSAPP CENTRAL & BOT DE ATENDIMENTO */}
        <Route
          path="/whatsapp"
          element={
            <ProtectedRoute requiredPermission="whatsapp">
              <WhatsAppCentralPage />
            </ProtectedRoute>
          }
        />

        {/* ATENDIMENTO / CHAMADOS */}
        <Route
          path="/chamados"
          element={
            <ProtectedRoute requiredPermission="chamados">
              <ChamadosRouter />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ordem-servico"
          element={
            <ProtectedRoute requiredPermission="ordem-servico">
              <div className="page-container fade-in-page">
                {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
                <BannerPlantonistaTI />

                <div className="notas-header-bar" style={{ marginBottom: "20px" }}>
                  <div>
                    <h1 className="page-title" style={{ color: "#ff4d4d", margin: 0, fontSize: "1.8rem", fontWeight: 800 }}>
                      Ordem de Serviço (O.S)
                    </h1>
                    <p className="page-subtitle" style={{ color: "#8a94a6", fontSize: "0.95rem", marginTop: "4px" }}>
                      Emissão, controle e gerenciamento de Ordens de Serviço
                    </p>
                  </div>
                </div>

                <OrdemServicoForm onSalvar={adicionarOrdem} ordens={ordens} />

                <OrdemServicoList
                  ordens={ordens}
                  onExcluir={excluirOrdem}
                />
              </div>
            </ProtectedRoute>
          }
        />

        <Route
          path="/ordens"
          element={
            <ProtectedRoute requiredPermission="ordem-servico">
              <div className="page-container fade-in-page">
                <BannerPlantonistaTI />
                <OrdemServicoList
                  ordens={ordens}
                  onExcluir={excluirOrdem}
                />
              </div>
            </ProtectedRoute>
          }
        />

        {/* ADMIN */}
        <Route
          path="/admin/log"
          element={
            <ProtectedRoute>
              <AdminRoute>
                <LogPage />
              </AdminRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/users"
          element={
            <ProtectedRoute>
              <AdminRoute>
                <AdminUsersPage />
              </AdminRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/whatsapp-conexoes"
          element={
            <ProtectedRoute>
              <AdminRoute>
                <AdminWhatsAppUsersPage />
              </AdminRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/whatsapp-users"
          element={
            <ProtectedRoute>
              <AdminRoute>
                <AdminWhatsAppUsersPage />
              </AdminRoute>
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}