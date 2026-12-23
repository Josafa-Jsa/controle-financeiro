// src/pages/Admin/ModalPecuariaPerfisAdmin.jsx
// Modal no AdminPage para gerenciar usuários da Pecuária (Filial Particular + ADMIN):
// Apontar PEÃO / GESTOR, Editar, Inativar/Ativar, Desconectar e Excluir.
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../../api/client';

const PERFIS_PECUARIA_LS_KEY = 'jsa_pecuaria_perfis_map_v1';

function lerPerfisPecuariaLocal() {
  try {
    const raw = localStorage.getItem(PERFIS_PECUARIA_LS_KEY);
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function salvarPerfisPecuariaLocal(mapa) {
  try {
    localStorage.setItem(PERFIS_PECUARIA_LS_KEY, JSON.stringify(mapa || {}));
  } catch {}
}

function isAdminUserObj(u) {
  if (!u) return false;
  const role = String(u.role || '').toUpperCase();
  const email = String(u.email || '').trim().toLowerCase();
  const username = String(u.username || '').trim().toLowerCase();
  return (
    role === 'ADMIN' ||
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com' ||
    username === 'jsa.admin'
  );
}

function isFilialParticularOuAdmin(u) {
  if (!u) return false;
  if (isAdminUserObj(u)) return true;
  const filial = String(u.filial || '').trim().toLowerCase();
  return filial.includes('particular');
}

function temPermissaoPecuaria(u) {
  if (!u) return false;
  if (isAdminUserObj(u)) return true;
  const perms = Array.isArray(u.permissions) ? u.permissions : [];
  return perms.some((p) => {
    const k = String(p || '').trim().toLowerCase();
    return k === 'pecuaria' || k === 'pecuária' || k === '*';
  });
}

export default function ModalPecuariaPerfisAdmin({
  isOpen,
  onClose,
  users = [],
  onEditarUser,
  onToggleInativarUser,
  onDesconectarUser,
  onExcluirUser,
  onAdicionarUser,
  onDefinirPerfilUser,
}) {
  const [perfisMap, setPerfisMap] = useState({}); // emailLower -> { id, perfil }
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('todos'); // todos | GESTOR | PEAO
  const [salvandoEmail, setSalvandoEmail] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [confirmacaoAcao, setConfirmacaoAcao] = useState(null); // { titulo, mensagem, detalhe, corBtn, textoBtn, onConfirmar }
  const [executandoAcao, setExecutandoAcao] = useState(false);
  const [modalAdicionarAberto, setModalAdicionarAberto] = useState(false);
  const [buscaAdicionar, setBuscaAdicionar] = useState('');

  const carregarPerfis = async () => {
    setCarregando(true);
    const localMapa = lerPerfisPecuariaLocal();
    const mapaInicial = { ...localMapa };
    // Também aproveita pecuariaPerfil ou permissão pecuaria-gestor salva diretamente no cadastro do usuário (MySQL)
    (users || []).forEach((u) => {
      const em = String(u?.email || '').trim().toLowerCase();
      if (!em) return;
      const perms = Array.isArray(u?.permissions) ? u.permissions.map((p) => String(p || '').toLowerCase()) : [];
      if (perms.includes('pecuaria-gestor')) {
        mapaInicial[em] = {
          id: `pec_perfil_${em.replace(/[^a-z0-9]/g, '_')}`,
          perfil: 'GESTOR',
        };
      } else if (perms.includes('pecuaria-peao')) {
        mapaInicial[em] = {
          id: `pec_perfil_${em.replace(/[^a-z0-9]/g, '_')}`,
          perfil: 'PEAO',
        };
      } else if (u?.pecuariaPerfil && !mapaInicial[em]) {
        mapaInicial[em] = {
          id: `pec_perfil_${em.replace(/[^a-z0-9]/g, '_')}`,
          perfil: String(u.pecuariaPerfil).toUpperCase(),
        };
      }
    });
    setPerfisMap(mapaInicial);

    try {
      const resp = await api.get('/pecuaria', { timeout: 6000 });
      const lista = Array.isArray(resp.data) ? resp.data : [];
      const mapa = { ...mapaInicial };
      lista
        .filter((r) => r && r.tipo === 'usuario_perfil' && r.email)
        .forEach((r) => {
          mapa[String(r.email).trim().toLowerCase()] = {
            id: r.id,
            perfil: String(r.perfil || 'PEAO').toUpperCase(),
          };
        });
      setPerfisMap(mapa);
      salvarPerfisPecuariaLocal(mapa);
    } catch {
      // Mantém o mapa local silenciosamente caso o servidor ainda não tenha sido reiniciado
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (isOpen) carregarPerfis();
  }, [isOpen]);

  // Lista ativa: somente usuários da Filial Particular com acesso à Pecuária (ADMIN fica oculto, mas mantém acesso total)
  const usuariosElegiveis = useMemo(
    () =>
      (users || []).filter((u) => {
        if (isAdminUserObj(u)) return false;
        if (!isFilialParticularOuAdmin(u)) return false;
        return temPermissaoPecuaria(u);
      }),
    [users]
  );

  // Usuários da Filial Particular que ainda NÃO estão na lista (disponíveis para adicionar novamente)
  const usuariosDisponiveisParaAdicionar = useMemo(() => {
    const q = buscaAdicionar.trim().toLowerCase();
    return (users || [])
      .filter((u) => isFilialParticularOuAdmin(u) && !isAdminUserObj(u) && !temPermissaoPecuaria(u))
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.name || u.nome || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.name || a.email || '').localeCompare(String(b.name || b.email || '')));
  }, [users, buscaAdicionar]);

  const definirPerfil = async (u, novoPerfil) => {
    const email = String(u.email || '').trim().toLowerCase();
    if (!email) return toast.warn('Usuário sem e-mail cadastrado.');
    const id = perfisMap[email]?.id || `pec_perfil_${email.replace(/[^a-z0-9]/g, '_')}`;
    setSalvandoEmail(email);
    try {
      // 1. Atualiza estado + localStorage imediatamente
      const nextMapa = { ...perfisMap, [email]: { id, perfil: novoPerfil } };
      setPerfisMap(nextMapa);
      salvarPerfisPecuariaLocal(nextMapa);

      // 2. Tenta persistir na API /pecuaria (quando servidor atualizado estiver ativo)
      try {
        await api.post('/pecuaria', {
          id,
          tipo: 'usuario_perfil',
          nome: u.name || u.nome || u.username || email,
          email,
          filial: u.filial || 'Filial Particular',
          perfil: novoPerfil,
        });
      } catch {}

      // 3. Atualiza também nas permissões do usuário no MySQL (pecuaria-gestor / pecuaria-peao) para sincronizar em qualquer navegador/APK imediatamente
      try {
        await onDefinirPerfilUser?.(u, novoPerfil);
      } catch {}

      toast.success(
        `🐄 ${u.name || u.username || email} definido como ${novoPerfil === 'GESTOR' ? 'GESTOR (Escritório)' : 'PEÃO (Campo / Curral)'}!`
      );
    } finally {
      setSalvandoEmail(null);
    }
  };

  const usuariosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return usuariosElegiveis
      .filter((u) => {
        const email = String(u.email || '').trim().toLowerCase();
        const perfilAtual = perfisMap[email]?.perfil || (isAdminUserObj(u) ? 'GESTOR' : 'PEAO');
        if (filtro !== 'todos' && perfilAtual !== filtro) return false;
        if (!q) return true;
        return (
          String(u.name || u.nome || '').toLowerCase().includes(q) ||
          email.includes(q) ||
          String(u.filial || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.name || a.email || '').localeCompare(String(b.name || b.email || '')));
  }, [usuariosElegiveis, perfisMap, busca, filtro]);

  const totalGestores = useMemo(
    () =>
      usuariosElegiveis.filter((u) => {
        const email = String(u.email || '').trim().toLowerCase();
        return (perfisMap[email]?.perfil || (isAdminUserObj(u) ? 'GESTOR' : 'PEAO')) === 'GESTOR';
      }).length,
    [usuariosElegiveis, perfisMap]
  );
  const totalPeoes = Math.max(0, usuariosElegiveis.length - totalGestores);

  const solicitarConfirmacao = ({ titulo, mensagem, detalhe, corBtn, textoBtn, onConfirmar }) => {
    setConfirmacaoAcao({ titulo, mensagem, detalhe, corBtn, textoBtn, onConfirmar });
  };

  const executarConfirmacao = async () => {
    if (!confirmacaoAcao?.onConfirmar || executandoAcao) return;
    setExecutandoAcao(true);
    try {
      await confirmacaoAcao.onConfirmar();
    } finally {
      setExecutandoAcao(false);
      setConfirmacaoAcao(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(2, 6, 23, 0.84)',
        backdropFilter: 'blur(4px)',
        zIndex: 99995,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '860px',
          maxHeight: '88vh',
          background: '#0f172a',
          border: '1.5px solid rgba(34, 197, 94, 0.45)',
          borderRadius: '16px',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          color: '#f8fafc',
          boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#4ade80', fontWeight: 900 }}>
              🐄 PECUÁRIA — Apontamento de Perfis (Filial Particular)
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
              Exibe somente usuários da <strong>Filial Particular</strong> com acesso à Pecuária (o <strong>ADMIN</strong> já possui acesso total e fica oculto desta lista).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#cbd5e1',
              borderRadius: '8px',
              width: '34px',
              height: '34px',
              cursor: 'pointer',
              fontSize: '1rem',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Filtros e Busca */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="🔎 Buscar usuário por nome ou e-mail..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{
              flex: 1,
              minWidth: '200px',
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid #334155',
              background: '#090d16',
              color: '#f8fafc',
              fontSize: '0.86rem',
            }}
          />
          <button
            type="button"
            onClick={() => setFiltro('todos')}
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid #334155',
              background: filtro === 'todos' ? '#16a34a' : '#1e293b',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer',
            }}
          >
            Todos ({usuariosElegiveis.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltro('GESTOR')}
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(250, 204, 21, 0.45)',
              background: filtro === 'GESTOR' ? '#ca8a04' : '#1e293b',
              color: '#fef08a',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer',
            }}
          >
            📊 Gestores ({totalGestores})
          </button>
          <button
            type="button"
            onClick={() => setFiltro('PEAO')}
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(34, 197, 94, 0.45)',
              background: filtro === 'PEAO' ? '#15803d' : '#1e293b',
              color: '#bbf7d0',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer',
            }}
          >
            🤠 Peões ({totalPeoes})
          </button>
          <button
            type="button"
            onClick={() => {
              setBuscaAdicionar('');
              setModalAdicionarAberto(true);
            }}
            style={{
              padding: '8px 13px',
              borderRadius: '9px',
              border: '1px solid #38bdf8',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#fff',
              fontWeight: 800,
              fontSize: '0.78rem',
              cursor: 'pointer',
            }}
          >
            ➕ Adicionar Usuário ({usuariosDisponiveisParaAdicionar.length})
          </button>
        </div>

        {/* Lista de Usuários */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingRight: '4px' }}>
          {carregando ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>⏳ Carregando perfis da Pecuária...</div>
          ) : usuariosFiltrados.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
              Nenhum usuário da Filial Particular ou ADMIN encontrado.
            </div>
          ) : (
            usuariosFiltrados.map((u) => {
              const email = String(u.email || '').trim().toLowerCase();
              const isAdm = isAdminUserObj(u);
              const isInativo = u.status === 'inativo' || u.ativo === false || u.blocked === true;
              const perfilAtual = perfisMap[email]?.perfil || (isAdm ? 'GESTOR' : 'PEAO');
              const salvando = salvandoEmail === email;
              return (
                <div
                  key={u.id || email}
                  style={{
                    background: '#090d16',
                    border: '1px solid #1e293b',
                    borderLeft: `4px solid ${isInativo ? '#ef4444' : perfilAtual === 'GESTOR' ? '#facc15' : '#22c55e'}`,
                    borderRadius: '10px',
                    padding: '11px 13px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    opacity: isInativo ? 0.78 : 1,
                  }}
                >
                  {/* Linha 1: Info + Botões PEÃO / GESTOR */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span>👤 {u.name || u.nome || u.username || email}</span>
                        {isAdm && (
                          <span style={{ fontSize: '0.67rem', padding: '2px 7px', borderRadius: '999px', background: 'rgba(56,189,248,0.18)', color: '#38bdf8' }}>
                            ADMIN
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: '0.67rem',
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: isInativo ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.18)',
                            color: isInativo ? '#f87171' : '#4ade80',
                          }}
                        >
                          {isInativo ? '🔴 Inativo' : '🟢 Ativo'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>
                        {email} • 🏢 {u.filial || 'Filial Particular'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() =>
                          solicitarConfirmacao({
                            titulo: '🤠 Alterar Perfil para PEÃO',
                            mensagem: `Deseja definir ${u.name || u.username || email} como PEÃO (Campo / Curral)?`,
                            detalhe: 'O usuário terá acesso à tela de Campo / Curral visualizando apenas os próprios registros.',
                            corBtn: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                            textoBtn: '🤠 Confirmar PEÃO',
                            onConfirmar: () => definirPerfil(u, 'PEAO'),
                          })
                        }
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: perfilAtual === 'PEAO' ? '1.5px solid #4ade80' : '1px solid #334155',
                          background: perfilAtual === 'PEAO' ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#1e293b',
                          color: perfilAtual === 'PEAO' ? '#fff' : '#94a3b8',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          cursor: salvando ? 'wait' : 'pointer',
                        }}
                      >
                        🤠 PEÃO
                      </button>
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() =>
                          solicitarConfirmacao({
                            titulo: '📊 Alterar Perfil para GESTOR',
                            mensagem: `Deseja definir ${u.name || u.username || email} como GESTOR (Escritório / Dashboard)?`,
                            detalhe: 'O usuário terá acesso ao Dashboard do Gestor visualizando apenas os próprios cadastros.',
                            corBtn: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)',
                            textoBtn: '📊 Confirmar GESTOR',
                            onConfirmar: () => definirPerfil(u, 'GESTOR'),
                          })
                        }
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: perfilAtual === 'GESTOR' ? '1.5px solid #facc15' : '1px solid #334155',
                          background: perfilAtual === 'GESTOR' ? 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)' : '#1e293b',
                          color: perfilAtual === 'GESTOR' ? '#fff' : '#94a3b8',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          cursor: salvando ? 'wait' : 'pointer',
                        }}
                      >
                        📊 GESTOR
                      </button>
                    </div>
                  </div>

                  {/* Linha 2: Botões de Ação (Editar, Inativar/Ativar, Desconectar, Excluir) */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '6px',
                      flexWrap: 'wrap',
                      paddingTop: '8px',
                      borderTop: '1px solid rgba(51, 65, 85, 0.5)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        solicitarConfirmacao({
                          titulo: '📝 Editar Usuário',
                          mensagem: `Deseja abrir a edição do cadastro de ${u.name || u.username || email}?`,
                          detalhe: 'Você será direcionado ao formulário completo de dados e permissões deste usuário.',
                          corBtn: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                          textoBtn: '📝 Sim, Editar',
                          onConfirmar: () => onEditarUser?.(u),
                        })
                      }
                      style={{
                        padding: '6px 11px',
                        borderRadius: '7px',
                        border: '1px solid rgba(56, 189, 248, 0.45)',
                        background: 'rgba(14, 165, 233, 0.16)',
                        color: '#7dd3fc',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                      }}
                    >
                      📝 Editar
                    </button>

                    <button
                      type="button"
                      disabled={isAdm}
                      onClick={() =>
                        solicitarConfirmacao({
                          titulo: isInativo ? '✅ Reativar Usuário' : '⏸️ Inativar Usuário',
                          mensagem: isInativo
                            ? `Deseja reativar o acesso de ${u.name || u.username || email}?`
                            : `Deseja inativar o usuário ${u.name || u.username || email}?`,
                          detalhe: isInativo
                            ? 'O usuário voltará a conseguir realizar login normalmente.'
                            : 'O usuário ficará bloqueado e será desconectado imediatamente.',
                          corBtn: isInativo
                            ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
                            : 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                          textoBtn: isInativo ? '✅ Confirmar Ativação' : '⏸️ Confirmar Inativação',
                          onConfirmar: () => onToggleInativarUser?.(u),
                        })
                      }
                      title={isAdm ? 'Administrador Principal não pode ser inativado' : isInativo ? 'Reativar usuário' : 'Inativar usuário'}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '7px',
                        border: isInativo ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid rgba(245, 158, 11, 0.45)',
                        background: isInativo ? 'rgba(34, 197, 94, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                        color: isInativo ? '#4ade80' : '#fbbf24',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        cursor: isAdm ? 'not-allowed' : 'pointer',
                        opacity: isAdm ? 0.45 : 1,
                      }}
                    >
                      {isInativo ? '✅ Ativar' : '⏸️ Inativar'}
                    </button>

                    <button
                      type="button"
                      disabled={isAdm}
                      onClick={() =>
                        solicitarConfirmacao({
                          titulo: '🚫 Desconectar Sessão',
                          mensagem: `Deseja desconectar ${u.name || u.username || email} do sistema agora?`,
                          detalhe: 'A sessão ativa do usuário será encerrada imediatamente.',
                          corBtn: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
                          textoBtn: '🚫 Confirmar Desconexão',
                          onConfirmar: () => onDesconectarUser?.(u),
                        })
                      }
                      title={isAdm ? 'Administrador Principal não pode ser desconectado' : 'Desconectar sessão do usuário'}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '7px',
                        border: '1px solid rgba(249, 115, 22, 0.45)',
                        background: 'rgba(249, 115, 22, 0.16)',
                        color: '#fdba74',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        cursor: isAdm ? 'not-allowed' : 'pointer',
                        opacity: isAdm ? 0.45 : 1,
                      }}
                    >
                      🚫 Desconectar
                    </button>

                    <button
                      type="button"
                      disabled={isAdm}
                      onClick={() =>
                        solicitarConfirmacao({
                          titulo: '🗑️ Remover Acesso à Tela Pecuária',
                          mensagem: `Deseja remover o acesso de ${u.name || u.username || email} à tela Pecuária?`,
                          detalhe: 'A conta do usuário será mantida normalmente no sistema — apenas a permissão de acesso à tela Pecuária será removida.',
                          corBtn: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
                          textoBtn: '🗑️ Remover Acesso',
                          onConfirmar: async () => {
                            await onExcluirUser?.(u, perfisMap[email]?.id);
                            setPerfisMap((prev) => {
                              const next = { ...prev };
                              delete next[email];
                              salvarPerfisPecuariaLocal(next);
                              return next;
                            });
                          },
                        })
                      }
                      title={isAdm ? 'Administrador Principal sempre tem acesso à tela' : 'Remover acesso deste usuário à tela Pecuária (não exclui a conta)'}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '7px',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        background: 'rgba(239, 68, 68, 0.16)',
                        color: '#fca5a5',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        cursor: isAdm ? 'not-allowed' : 'pointer',
                        opacity: isAdm ? 0.45 : 1,
                      }}
                    >
                      🗑️ Excluir
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal para Adicionar Usuário da Filial Particular à Tela Pecuária */}
      {modalAdicionarAberto && (
        <div
          onClick={() => setModalAdicionarAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(4px)',
            zIndex: 99998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '80vh',
              background: '#0f172a',
              border: '1.5px solid rgba(56, 189, 248, 0.45)',
              borderRadius: '16px',
              padding: '18px',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.02rem', color: '#38bdf8', fontWeight: 900 }}>
                ➕ Adicionar Usuário à Pecuária (Filial Particular)
              </h3>
              <button
                type="button"
                onClick={() => setModalAdicionarAberto(false)}
                style={{ background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', borderRadius: '8px', width: '32px', height: '32px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              placeholder="🔎 Buscar usuário da Filial Particular..."
              value={buscaAdicionar}
              onChange={(e) => setBuscaAdicionar(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #334155', background: '#090d16', color: '#fff', fontSize: '0.85rem' }}
            />
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {usuariosDisponiveisParaAdicionar.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '0.84rem' }}>
                  Todos os usuários da Filial Particular já estão na lista da Pecuária.
                </div>
              ) : (
                usuariosDisponiveisParaAdicionar.map((u) => {
                  const email = String(u.email || '').trim().toLowerCase();
                  return (
                    <div
                      key={u.id || email}
                      style={{
                        background: '#090d16',
                        border: '1px solid #1e293b',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '0.88rem' }}>👤 {u.name || u.nome || u.username || email}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{email}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={async () => {
                            await onAdicionarUser?.(u);
                            await definirPerfil(u, 'PEAO');
                          }}
                          style={{ padding: '6px 10px', borderRadius: '8px', border: 'none', background: '#16a34a', color: '#fff', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer' }}
                        >
                          + 🤠 PEÃO
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onAdicionarUser?.(u);
                            await definirPerfil(u, 'GESTOR');
                          }}
                          style={{ padding: '6px 10px', borderRadius: '8px', border: 'none', background: '#ca8a04', color: '#fff', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer' }}
                        >
                          + 📊 GESTOR
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Próprio do Sistema para Confirmação de Qualquer Ação */}
      {confirmacaoAcao && (
        <div
          onClick={() => !executandoAcao && setConfirmacaoAcao(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(4px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '430px',
              background: 'linear-gradient(160deg, #0f172a 0%, #111827 100%)',
              border: '1.5px solid rgba(56, 189, 248, 0.4)',
              borderRadius: '16px',
              padding: '20px',
              color: '#f8fafc',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#f8fafc' }}>
              {confirmacaoAcao.titulo}
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.45 }}>
              {confirmacaoAcao.mensagem}
            </p>
            {confirmacaoAcao.detalhe && (
              <div
                style={{
                  fontSize: '0.78rem',
                  color: '#94a3b8',
                  background: '#090d16',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  lineHeight: 1.4,
                }}
              >
                {confirmacaoAcao.detalhe}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                disabled={executandoAcao}
                onClick={() => setConfirmacaoAcao(null)}
                style={{
                  padding: '9px 14px',
                  borderRadius: '9px',
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#cbd5e1',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={executandoAcao}
                onClick={executarConfirmacao}
                style={{
                  padding: '9px 16px',
                  borderRadius: '9px',
                  border: 'none',
                  background: confirmacaoAcao.corBtn || 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: executandoAcao ? 'wait' : 'pointer',
                }}
              >
                {executandoAcao ? '⏳ Aguarde...' : (confirmacaoAcao.textoBtn || 'Confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
