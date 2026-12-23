// import React from "react";
// import { Navigate, useLocation } from "react-router-dom";
// import { isLoggedIn } from "../auth/auth";
// export default function ProtectedRoute({ children }) {
//   const loc = useLocation();
//   return isLoggedIn() ? children : <Navigate to="/login" replace state={{ from: loc }} />;
// }


// src/components/ProtectedRoute.jsx
import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import { getUser, isAdmin, isLoggedIn, logout } from "../auth/auth";
import TelaEmManutencaoView, { AdminMaintenanceNoticeBanner } from "./Visual Geral do Sistema/TelaEmManutencaoView";
import TelaSemAcessoView from "./Visual Geral do Sistema/TelaSemAcessoView";
import { useSystemStatus, verificarManutencaoTela } from "../services/systemStatusService";
import { canUserAccessScreen, syncUserPermissionsWithLocal } from "../services/permissionService";

export default function ProtectedRoute({ children, requiredPermission }) {
  const location = useLocation();
  const systemStatus = useSystemStatus();
  const user = getUser();

  if (!user || !isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }

  // LIBERAR O SISTEMA APENAS PARA USUÁRIOS COM WHATSAPP CADASTRADO (verifica todos os campos de telefone/whatsapp)
  const rawZap =
    user?.whatsapp ||
    user?.whatsapp_numero ||
    user?.telefone ||
    user?.celular ||
    user?.phone ||
    "";
  const digitsZap = String(rawZap).replace(/\D/g, "");
  const hasValidWhatsApp = digitsZap.length >= 10;
  const isCompletarCadastro = location.pathname === "/completar-cadastro";

  if (!hasValidWhatsApp) {
    if (!isCompletarCadastro) {
      return <Navigate to="/completar-cadastro" replace />;
    }
    return children ? children : <Outlet />;
  }

  // Se o usuário estiver inativo ou bloqueado, bloqueia acesso e desconecta
  const isUserBlocked = user?.status === "inativo" || user?.ativo === false || user?.blocked;
  if (isUserBlocked && !isAdmin(user)) {
    const nomeAlvo = user.name || user.username || "Usuário";
    toast.error(`${nomeAlvo} bloqueado ou Inativo!`, {
      toastId: "blocked-user-protection",
    });
    logout("Usuário bloqueado ou Inativo");
    return <Navigate to="/login" replace />;
  }

  const isUserAdmin = isAdmin(user) || (Array.isArray(user.permissions) && user.permissions.includes("*"));
  const manutencaoAtiva = verificarManutencaoTela(location.pathname, systemStatus);

  // Se estiver em manutenção e não for admin: bloqueia exibindo [Nome da Tela] Em Manutenção...
  if (manutencaoAtiva && !isUserAdmin) {
    return (
      <TelaEmManutencaoView
        nomeTela={manutencaoAtiva.nomeTela}
        mensagem={manutencaoAtiva.mensagem}
        isGeral={manutencaoAtiva.isGeral}
      />
    );
  }

  // Se for admin e estiver em manutenção: exibe aviso superior
  if (manutencaoAtiva && isUserAdmin) {
    return (
      <>
        <AdminMaintenanceNoticeBanner
          nomeTela={manutencaoAtiva.nomeTela}
          mensagem={manutencaoAtiva.mensagem}
        />
        {children ? children : <Outlet />}
      </>
    );
  }

  // Admin possui acesso total a todas as telas liberadas pelo sistema
  if (isUserAdmin) {
    return children ? children : <Outlet />;
  }

  // Sincroniza permissões com o armazenamento local mais recente
  const perms = syncUserPermissionsWithLocal(user);

  // Validação estrita de acesso: SÓ libera se estiver marcado nas permissões
  const hasAccess = canUserAccessScreen(perms, requiredPermission, isUserAdmin);

  if (!hasAccess) {
    return (
      <TelaSemAcessoView
        rota={location.pathname}
        requiredPermission={requiredPermission}
      />
    );
  }

  return children ? children : <Outlet />;
}
