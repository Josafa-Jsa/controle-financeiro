// src/services/bloqueioPagamentoService.js
import { api } from "../api/client";
import { listUsers, updateUserPermissions } from "../auth/auth";
import { BLOQUEIO_PAGAMENTO_KEY } from "./permissionService";

function getBackupKey(email, id) {
  const k = String(email || id || "").trim().toLowerCase();
  return k ? `jsa_perms_backup_pag_${k}` : "";
}

async function localizarUsuarioAlvo({ userId, userEmail, username }) {
  const emailNorm = String(userEmail || "").trim().toLowerCase();
  const idNorm = String(userId || "").trim();
  const userNorm = String(username || "").trim().toLowerCase();

  let lista = await Promise.resolve(listUsers()).catch(() => []);
  if (!Array.isArray(lista) || lista.length === 0) {
    try {
      const resp = await api.get("/users");
      lista = Array.isArray(resp.data) ? resp.data : [];
    } catch {
      lista = [];
    }
  }

  return (
    (emailNorm &&
      lista.find((u) => String(u.email || "").trim().toLowerCase() === emailNorm)) ||
    (idNorm && lista.find((u) => String(u.id || "").trim() === idNorm)) ||
    (userNorm &&
      lista.find((u) => String(u.username || "").trim().toLowerCase() === userNorm)) ||
    null
  );
}

/**
 * Aplica bloqueio de pagamento ao usuário (deixa apenas Contas com a fatura e Chamados leitura)
 * e guarda backup das permissões anteriores para restauração posterior.
 */
export async function aplicarBloqueioPagamentoUsuario({ userId, userEmail, username }) {
  const userObj = await localizarUsuarioAlvo({ userId, userEmail, username });
  const targetId = String(userObj?.id || userId || "").trim();
  const targetEmail = String(userObj?.email || userEmail || "").trim().toLowerCase();

  if (!targetId && !targetEmail) return false;

  // Salva backup das permissões originais (sem o marcador de bloqueio)
  const permsAtuais = Array.isArray(userObj?.permissions) ? userObj.permissions : [];
  const permsLimpas = permsAtuais.filter((p) => p !== BLOQUEIO_PAGAMENTO_KEY);
  const backupKey = getBackupKey(targetEmail, targetId);
  if (backupKey && permsLimpas.length > 0 && !permsAtuais.includes(BLOQUEIO_PAGAMENTO_KEY)) {
    try {
      localStorage.setItem(backupKey, JSON.stringify(permsLimpas));
    } catch {}
  }

  const permsBloqueio = ["contas", "chamados", BLOQUEIO_PAGAMENTO_KEY];
  updateUserPermissions(targetId || targetEmail, permsBloqueio, targetEmail);
  await api
    .put(`/users/${targetId || targetEmail}`, {
      permissions: permsBloqueio,
      email: targetEmail,
    })
    .catch(() => {});

  return true;
}

/**
 * Remove a restrição de pagamento do usuário (restaurando permissões anteriores quando houver backup)
 * e desconecta imediatamente a sessão do usuário para aplicar a atualização.
 */
export async function removerRestricaoPagamentoEDesconectar({
  userId,
  userEmail,
  username,
  motivo = "Fatura cancelada pelo Administrador. Restrição de pagamento removida. Faça login novamente.",
}) {
  const userObj = await localizarUsuarioAlvo({ userId, userEmail, username });
  const targetId = String(userObj?.id || userId || "").trim();
  const targetEmail = String(userObj?.email || userEmail || "").trim().toLowerCase();
  const targetUsername = String(userObj?.username || username || "").trim();

  if (!targetId && !targetEmail) return false;

  // 1. Remove restrição de pagamento e restaura permissões anteriores (se houver backup)
  const backupKey = getBackupKey(targetEmail, targetId);
  let permsRestauradas = null;
  if (backupKey) {
    try {
      const raw = localStorage.getItem(backupKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          permsRestauradas = parsed.filter((p) => p !== BLOQUEIO_PAGAMENTO_KEY);
        }
        localStorage.removeItem(backupKey);
      }
    } catch {}
  }

  if (!permsRestauradas) {
    const atuais = Array.isArray(userObj?.permissions) ? userObj.permissions : ["chamados", "contas"];
    permsRestauradas = atuais.filter((p) => p !== BLOQUEIO_PAGAMENTO_KEY);
    if (permsRestauradas.length === 0) {
      permsRestauradas = ["chamados", "contas"];
    }
  }

  updateUserPermissions(targetId || targetEmail, permsRestauradas, targetEmail);
  await api
    .put(`/users/${targetId || targetEmail}`, {
      permissions: permsRestauradas,
      email: targetEmail,
    })
    .catch(() => {});

  // 2. Desconecta imediatamente a sessão do usuário no backend e nas abas locais
  await api
    .post("/auth/logout", {
      email: targetEmail,
      username: targetUsername,
      userId: targetId,
      force: true,
      motivo,
    })
    .catch(() => {});

  try {
    localStorage.setItem(
      "usuario_desconectado_admin",
      JSON.stringify({
        email: targetEmail,
        username: targetUsername,
        userId: targetId,
        motivo,
        timestamp: Date.now(),
      })
    );
  } catch {}

  window.dispatchEvent(
    new CustomEvent("force_user_logout", {
      detail: {
        email: targetEmail,
        username: targetUsername,
        userId: targetId,
        motivo,
      },
    })
  );

  return true;
}
