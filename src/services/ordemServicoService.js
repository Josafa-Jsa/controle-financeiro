// src/services/ordemServicoService.js
import { api } from '../api/client';
import { logEvent } from '../utils/logger';
import { sendTelegramEvent } from '../utils/telegram';

const STORAGE_KEY = 'ordens';

/**
 * Retorna a lista atual de Ordens de Serviço salvas no localStorage.
 */
export function listarOrdens() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Erro ao ler ordens do localStorage:', e);
    return [];
  }
}

/**
 * Salva a lista de Ordens de Serviço no localStorage e dispara eventos de atualização.
 */
export function salvarOrdensLocal(lista = []) {
  try {
    const seguro = Array.isArray(lista) ? lista : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seguro));
    
    // Notifica componentes React em tempo real
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ordens-atualizadas', { detail: { ordens: seguro } }));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (e) {
    console.error('Erro ao salvar ordens no localStorage:', e);
  }
}

/**
 * Adiciona uma nova Ordem de Serviço na base local e no backend.
 */
export async function adicionarOrdem(novaOrdem) {
  const atuais = listarOrdens();
  const atualizadas = [...atuais, novaOrdem];
  salvarOrdensLocal(atualizadas);

  try {
    await api.post('/os', novaOrdem);
  } catch (e) {
    console.warn('Aviso ao persistir OS via API:', e.message);
  }

  return novaOrdem;
}

/**
 * Exclui uma única Ordem de Serviço por número/ID.
 */
export async function excluirOrdem(numeroOS, motivo = '', adminUser = null) {
  const atuais = listarOrdens();
  const alvo = atuais.find((o) => o.numeroOS === numeroOS || String(o.id) === String(numeroOS));
  const atualizadas = atuais.filter((o) => o.numeroOS !== numeroOS && String(o.id) !== String(numeroOS));
  salvarOrdensLocal(atualizadas);

  const idParaDeletar = alvo?.id !== undefined && alvo?.id !== null && String(alvo.id).trim() !== ''
    ? alvo.id
    : numeroOS;

  try {
    await api.delete(`/os/${encodeURIComponent(idParaDeletar)}`);
  } catch (e) {
    console.warn('Aviso ao excluir OS via API:', e.message);
    if (String(idParaDeletar) !== String(numeroOS)) {
      try {
        await api.delete(`/os/${encodeURIComponent(numeroOS)}`);
      } catch {}
    }
  }

  try {
    logEvent({
      type: 'os',
      title: 'Exclusão de OS',
      details: {
        numeroOS,
        motivo: motivo || 'Exclusão manual de OS',
        autor: adminUser?.name || adminUser?.email || 'Usuário',
      },
    });
  } catch {}

  if (alvo) {
    try {
      await sendTelegramEvent({
        title: 'OS Excluída',
        emoji: '🗑️',
        lines: [
          `Número: ${alvo.numeroOS || alvo.id || '-'}`,
          `Cliente: ${alvo.cliente?.nome || alvo.cliente || '-'}`,
          `Motivo: ${motivo || 'Exclusão manual'}`,
          `Data: ${new Date().toLocaleString('pt-BR')}`,
        ],
      });
    } catch {}
  }

  return true;
}

/**
 * 👑 SERVIÇO MASTER: Executa a exclusão em massa de todas as Ordens de Serviço.
 * Zera a base local, o banco de dados MySQL via API, emite logs de segurança e notifica.
 */
export async function excluirTodasOrdens(motivo = 'Exclusão em massa solicitada via Assistente JSA (Serviço Master)', adminUser = null) {
  const atuais = listarOrdens();
  const totalExcluidas = atuais.length;
  const dataHora = new Date().toLocaleString('pt-BR');
  const nomeAdmin = adminUser?.name || adminUser?.nome || adminUser?.email || 'Administrador Master';

  // 1. Zera imediatamente o armazenamento local e dispara broadcast em tempo real
  salvarOrdensLocal([]);

  // 2. Dispara limpeza no banco de dados backend via API
  try {
    await Promise.allSettled([
      api.delete('/os/todas'),
      api.delete('/os'),
    ]);
  } catch (err) {
    console.warn('Aviso ao executar limpeza de OS no servidor via API:', err.message);
  }

  // 3. Registra log de auditoria no sistema
  try {
    logEvent({
      type: 'os',
      title: '👑 SERVIÇO MASTER • Exclusão em Massa de Ordens de Serviço',
      details: {
        totalExcluidas,
        motivo,
        autor: nomeAdmin,
        dataHora,
      },
    });
  } catch (e) {
    console.warn('Aviso ao registrar log de exclusão em massa:', e);
  }

  // 4. Envia notificação executiva no Telegram
  try {
    await sendTelegramEvent({
      title: '👑 SERVIÇO MASTER • Exclusão em Massa de O.S.',
      emoji: '🗑️',
      lines: [
        `Operação: Limpeza Total da Base de Ordens de Serviço`,
        `Total de Registros Removidos: ${totalExcluidas} O.S.`,
        `Autorizador Master: ${nomeAdmin}`,
        `Motivo: ${motivo}`,
        `Data e Hora: ${dataHora}`,
      ],
    });
  } catch (e) {
    console.warn('Aviso ao enviar notificação de exclusão no Telegram:', e);
  }

  return {
    sucesso: true,
    totalExcluidas,
    dataHora,
    autor: nomeAdmin,
  };
}

/**
 * Gera o próximo número sequencial oficial de Ordem de Serviço no padrão "OS-2026-000001" (6 dígitos)
 */
export function gerarProximoNumeroOS(ordensExistentes = null) {
  const ano = new Date().getFullYear();
  const ordens = Array.isArray(ordensExistentes) && ordensExistentes.length > 0 ? ordensExistentes : listarOrdens();

  let maxSeq = 0;
  (ordens || []).forEach((o) => {
    const num = String(o?.numeroOS || o?.numero_os || o?.numero || o?.id || '');
    const regex = new RegExp(`OS-${ano}-(\\d+)`, 'i');
    const match = num.match(regex);
    if (match && match[1]) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  });

  const proximo = maxSeq + 1;
  return `OS-${ano}-${String(proximo).padStart(6, '0')}`;
}

export default {
  listarOrdens,
  salvarOrdensLocal,
  adicionarOrdem,
  excluirOrdem,
  excluirTodasOrdens,
  gerarProximoNumeroOS,
};
