// src/pages/Agro/ModalGestorUsuariosAgro.jsx
// Modais nativos do Modo GESTOR JSA-AGRO:
// 1) Modal "Usuários Ativos" (lista todos os usuários cadastrados + editar telefone, inativar/ativar e excluir)
// 2) Modal "Acessos aos Tópicos" (abre ao clicar no usuário para selecionar quais tópicos ele acessa)
// 3) Modal "Editar Telefone" (nativo)
// 4) Modal "Confirmar Inativação/Exclusão" (nativo, zero window.confirm)

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { AGRO_MODULES, ALL_AGRO_TOPICS } from './agroConfig';
import {
  normalizarEmailAgro,
  isAdminUsuarioAgro,
  isUsuarioElegivelListaAgro,
  salvarPermissoesUsuarioAgro,
  atualizarTelefoneUsuarioAgro,
  alternarStatusAtivoUsuarioAgro,
  excluirUsuarioAgro,
} from '../../services/agroService';

function isAdminUser(u) {
  return isAdminUsuarioAgro(u);
}

function formatarTelefoneBR(valor) {
  const digits = String(valor || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export default function ModalGestorUsuariosAgro({
  isOpen,
  onClose,
  usuarios = [],
  carregandoUsuarios = false,
  permissoesMap = {},
  onRecarregarUsuarios,
  onPermissoesSalvas,
}) {
  const [buscaUsuario, setBuscaUsuario] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos'); // todos | com_acesso | gestores | inativos

  // Modal 2: seleção de tópicos do usuário clicado
  const [usuarioSelecionado, setUsuarioSelecionado] = useState(null);
  const [topicosSelecionados, setTopicosSelecionados] = useState([]);
  const [isGestorSelecionado, setIsGestorSelecionado] = useState(false);
  const [buscaTopico, setBuscaTopico] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Modal 3: editar telefone do usuário
  const [usuarioEditandoTel, setUsuarioEditandoTel] = useState(null);
  const [novoTelefone, setNovoTelefone] = useState('');
  const [salvandoTel, setSalvandoTel] = useState(false);

  // Modal 4: confirmação nativa para inativar / ativar / excluir usuário
  const [confirmacaoUsuario, setConfirmacaoUsuario] = useState(null); // { tipo: 'inativar' | 'ativar' | 'excluir', user }
  const [executandoAcao, setExecutandoAcao] = useState(false);

  // Apenas usuários da Filial Particular que possuem acesso à tela JSA-AGRO
  const usuariosElegiveis = useMemo(
    () => (usuarios || []).filter((u) => isUsuarioElegivelListaAgro(u)),
    [usuarios]
  );

  const usuariosFiltrados = useMemo(() => {
    const termo = buscaUsuario.trim().toLowerCase();
    return usuariosElegiveis.filter((u) => {
      const em = normalizarEmailAgro(u.email);
      const nome = String(u.name || u.nome || u.username || '').toLowerCase();
      const filial = String(u.filial || u.user_filial || '').toLowerCase();
      const tel = String(u.whatsapp || u.telefone || '').toLowerCase();
      const perm = permissoesMap[em];
      const adm = isAdminUser(u);
      const qtdTopicos = adm ? ALL_AGRO_TOPICS.length : perm?.topicos?.length || 0;
      const ehGestor = adm || Boolean(perm?.isGestor);
      const inativo = u.active === false || u.ativo === false || u.status === 'inativo' || Boolean(u.blocked);

      if (filtroTipo === 'com_acesso' && qtdTopicos === 0) return false;
      if (filtroTipo === 'gestores' && !ehGestor) return false;
      if (filtroTipo === 'inativos' && !inativo) return false;

      if (!termo) return true;
      return (
        nome.includes(termo) ||
        em.includes(termo) ||
        filial.includes(termo) ||
        tel.includes(termo)
      );
    });
  }, [usuariosElegiveis, buscaUsuario, filtroTipo, permissoesMap]);

  const modulosFiltradosModal = useMemo(() => {
    const termo = buscaTopico.trim().toLowerCase();
    if (!termo) return AGRO_MODULES;
    return AGRO_MODULES.map((m) => {
      const matchMod = m.titulo.toLowerCase().includes(termo);
      const topicos = matchMod
        ? m.topicos
        : m.topicos.filter(
            (t) =>
              t.titulo.toLowerCase().includes(termo) ||
              t.descricao.toLowerCase().includes(termo)
          );
      return { ...m, topicos };
    }).filter((m) => m.topicos.length > 0);
  }, [buscaTopico]);

  // Atualiza presença Online/Offline e Dispositivo automaticamente a cada 10s enquanto o modal estiver aberto
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      onRecarregarUsuarios?.();
    }, 10000);
    return () => clearInterval(timer);
  }, [isOpen, onRecarregarUsuarios]);

  if (!isOpen) return null;

  const abrirModalTopicosUsuario = (u) => {
    const em = normalizarEmailAgro(u.email);
    const perm = permissoesMap[em];
    const adm = isAdminUser(u);
    setUsuarioSelecionado(u);
    setTopicosSelecionados(
      adm
        ? ALL_AGRO_TOPICS.map((t) => t.id)
        : Array.isArray(perm?.topicos)
        ? [...perm.topicos]
        : []
    );
    setIsGestorSelecionado(adm || Boolean(perm?.isGestor));
    setBuscaTopico('');
  };

  const abrirModalEditarTelefone = (e, u) => {
    e.stopPropagation();
    setUsuarioEditandoTel(u);
    setNovoTelefone(formatarTelefoneBR(u.whatsapp || u.telefone || ''));
  };

  const abrirConfirmacao = (e, tipo, u) => {
    e.stopPropagation();
    if (isAdminUser(u)) {
      toast.warning('Não é permitido inativar ou excluir uma conta ADMIN.');
      return;
    }
    setConfirmacaoUsuario({ tipo, user: u });
  };

  const toggleTopico = (topicoId) => {
    setTopicosSelecionados((prev) =>
      prev.includes(topicoId)
        ? prev.filter((id) => id !== topicoId)
        : [...prev, topicoId]
    );
  };

  const toggleModuloInteiro = (modulo) => {
    const ids = modulo.topicos.map((t) => t.id);
    const todosMarcados = ids.every((id) => topicosSelecionados.includes(id));
    if (todosMarcados) {
      setTopicosSelecionados((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setTopicosSelecionados((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const marcarTodosTopicos = () => {
    setTopicosSelecionados(ALL_AGRO_TOPICS.map((t) => t.id));
  };

  const limparTodosTopicos = () => {
    setTopicosSelecionados([]);
  };

  const handleSalvarAcessos = async () => {
    if (!usuarioSelecionado) return;
    setSalvando(true);
    try {
      const res = await salvarPermissoesUsuarioAgro({
        user: usuarioSelecionado,
        isGestor: isGestorSelecionado,
        topicos: topicosSelecionados,
      });
      onPermissoesSalvas?.(res.item, res.permEntry);
      toast.success(
        `Acessos de ${usuarioSelecionado.name || usuarioSelecionado.nome || usuarioSelecionado.email} salvos (${topicosSelecionados.length} tópico(s))!`
      );
      setUsuarioSelecionado(null);
    } catch (err) {
      toast.error(err?.message || 'Erro ao salvar acessos do usuário.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarTelefone = async (e) => {
    e.preventDefault();
    if (!usuarioEditandoTel) return;
    const digits = String(novoTelefone || '').replace(/\D/g, '');
    if (digits.length > 0 && digits.length < 10) {
      toast.warning('Informe um número de telefone/WhatsApp válido com DDD (10 ou 11 dígitos).');
      return;
    }
    setSalvandoTel(true);
    try {
      await atualizarTelefoneUsuarioAgro(usuarioEditandoTel, novoTelefone);
      toast.success(
        `Telefone de ${usuarioEditandoTel.name || usuarioEditandoTel.nome || usuarioEditandoTel.email} atualizado com sucesso!`
      );
      setUsuarioEditandoTel(null);
      await onRecarregarUsuarios?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Erro ao atualizar telefone.');
    } finally {
      setSalvandoTel(false);
    }
  };

  const handleExecutarConfirmacao = async () => {
    if (!confirmacaoUsuario) return;
    const { tipo, user } = confirmacaoUsuario;
    const nome = user.name || user.nome || user.email || 'Usuário';
    setExecutandoAcao(true);
    try {
      if (tipo === 'inativar') {
        await alternarStatusAtivoUsuarioAgro(user, true);
        toast.info(`Usuário "${nome}" foi inativado com sucesso.`);
      } else if (tipo === 'ativar') {
        await alternarStatusAtivoUsuarioAgro(user, false);
        toast.success(`Usuário "${nome}" foi reativado com sucesso.`);
      } else if (tipo === 'excluir') {
        await excluirUsuarioAgro(user);
        toast.info(`Usuário "${nome}" excluído permanentemente.`);
      }
      setConfirmacaoUsuario(null);
      await onRecarregarUsuarios?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Erro ao executar ação no usuário.');
    } finally {
      setExecutandoAcao(false);
    }
  };

  const algumSubmodalAberto = Boolean(
    usuarioSelecionado || usuarioEditandoTel || confirmacaoUsuario
  );

  return (
    <>
      {/* =====================================================================
          MODAL 1: USUÁRIOS ATIVOS (LISTA TODOS OS USUÁRIOS CADASTRADOS)
      ===================================================================== */}
      <div
        className="jsa-agro-modal-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget && !algumSubmodalAberto) onClose();
        }}
      >
        <div className="jsa-agro-modal-box" style={{ maxWidth: '940px' }}>
          <div className="jsa-agro-modal-header">
            <div>
              <h2 className="jsa-agro-modal-title">
                <span>👥</span>
                <span>Usuários Ativos — Gestão de Acessos JSA-AGRO</span>
              </h2>
              <p className="jsa-agro-modal-sub">
                Exibindo apenas usuários da <strong>Filial Particular</strong> com acesso liberado à tela JSA-AGRO
              </p>
            </div>
            <button
              type="button"
              className="jsa-agro-modal-close"
              onClick={onClose}
              title="Fechar"
            >
              ✕
            </button>
          </div>

          <div className="jsa-agro-modal-body">
            <div className="jsa-agro-modal-actions-bar">
              <input
                type="text"
                className="jsa-agro-search"
                style={{ flex: 1, minWidth: '220px', padding: '9px 14px' }}
                placeholder="🔎 Buscar usuário por nome, e-mail, filial ou telefone..."
                value={buscaUsuario}
                onChange={(e) => setBuscaUsuario(e.target.value)}
              />
              <button
                type="button"
                className="jsa-agro-btn-secondary"
                onClick={onRecarregarUsuarios}
                disabled={carregandoUsuarios}
              >
                🔄 {carregandoUsuarios ? 'Carregando...' : 'Atualizar Lista'}
              </button>
            </div>

            <div className="jsa-agro-pills" style={{ marginBottom: '14px' }}>
              <button
                type="button"
                className={`jsa-agro-pill ${filtroTipo === 'todos' ? 'active' : ''}`}
                onClick={() => setFiltroTipo('todos')}
              >
                Todos ({usuariosElegiveis.length})
              </button>
              <button
                type="button"
                className={`jsa-agro-pill ${filtroTipo === 'com_acesso' ? 'active' : ''}`}
                onClick={() => setFiltroTipo('com_acesso')}
              >
                Com Tópicos Liberados
              </button>
              <button
                type="button"
                className={`jsa-agro-pill ${filtroTipo === 'gestores' ? 'active' : ''}`}
                onClick={() => setFiltroTipo('gestores')}
              >
                👨‍💼 Gestores / Admin
              </button>
              <button
                type="button"
                className={`jsa-agro-pill ${filtroTipo === 'inativos' ? 'active' : ''}`}
                onClick={() => setFiltroTipo('inativos')}
              >
                🚫 Inativos
              </button>
            </div>

            {carregandoUsuarios && usuarios.length === 0 ? (
              <div className="jsa-agro-empty">Carregando usuários cadastrados...</div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="jsa-agro-empty">
                {usuariosElegiveis.length === 0
                  ? 'Nenhum usuário da Filial Particular possui acesso à tela JSA-AGRO ainda. Libere a tela "JSA-AGRO" no cadastro do usuário.'
                  : 'Nenhum usuário encontrado com os filtros aplicados.'}
              </div>
            ) : (
              <div className="jsa-agro-users-grid">
                {usuariosFiltrados.map((u) => {
                  const em = normalizarEmailAgro(u.email);
                  const nome = u.name || u.nome || u.username || em || 'Usuário';
                  const filial = u.filial || u.user_filial || 'Sem filial';
                  const telefoneExibicao = u.whatsapp || u.telefone || '';
                  const adm = isAdminUser(u);
                  const perm = permissoesMap[em];
                  const qtdTopicos = adm
                    ? ALL_AGRO_TOPICS.length
                    : perm?.topicos?.length || 0;
                  const ehGestor = adm || Boolean(perm?.isGestor);
                  const inativo =
                    u.active === false ||
                    u.ativo === false ||
                    u.status === 'inativo' ||
                    Boolean(u.blocked);
                  const estaOnline = Boolean(u.isOnline || u.is_online === 1);
                  const dispositivo =
                    String(u.lastDevice || u.last_device || 'Desktop').toLowerCase().includes('smart') ||
                    String(u.lastDevice || u.last_device || '').toLowerCase().includes('mobile')
                      ? 'Smartphone'
                      : 'Desktop';

                  return (
                    <div
                      key={u.id || em}
                      className={`jsa-agro-user-card ${inativo ? 'is-inativo' : ''}`}
                      onClick={() => abrirModalTopicosUsuario(u)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          abrirModalTopicosUsuario(u);
                        }
                      }}
                    >
                      <div className="jsa-agro-user-card-top">
                        <div>
                          <div className="jsa-agro-user-name">
                            {nome}
                            {adm && (
                              <span className="jsa-agro-user-tag admin">ADMIN</span>
                            )}
                            {!adm && ehGestor && (
                              <span className="jsa-agro-user-tag gestor">GESTOR</span>
                            )}
                            {inativo && (
                              <span className="jsa-agro-user-tag inativo">INATIVO</span>
                            )}
                          </div>
                          <div className="jsa-agro-user-presence-row">
                            <span
                              className={`jsa-agro-presence-pill ${
                                estaOnline ? 'online' : 'offline'
                              }`}
                            >
                              {estaOnline ? '🟢 Online' : '⚫ Offline'}
                            </span>
                            <span className="jsa-agro-device-pill">
                              {dispositivo === 'Smartphone' ? '📱 Smartphone' : '🖥️ Desktop'}
                            </span>
                          </div>
                          <div className="jsa-agro-user-meta">
                            📧 {u.email || '—'} • 🏢 {filial}
                          </div>
                          <div className="jsa-agro-user-meta" style={{ color: telefoneExibicao ? '#7dd3fc' : '#64748b' }}>
                            📱 {telefoneExibicao || 'Telefone não cadastrado'}
                          </div>
                        </div>
                        <span
                          className={`jsa-agro-user-count-badge ${
                            qtdTopicos > 0 ? 'has-access' : ''
                          }`}
                        >
                          {qtdTopicos}/{ALL_AGRO_TOPICS.length} tópicos
                        </span>
                      </div>

                      <div className="jsa-agro-user-card-actions">
                        <button
                          type="button"
                          className="jsa-agro-user-action-btn primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirModalTopicosUsuario(u);
                          }}
                          title="Selecionar tópicos de acesso"
                        >
                          🔐 Tópicos
                        </button>
                        <button
                          type="button"
                          className="jsa-agro-user-action-btn"
                          onClick={(e) => abrirModalEditarTelefone(e, u)}
                          title="Editar número de telefone / WhatsApp"
                        >
                          📱 Telefone
                        </button>
                        {!adm && (
                          <>
                            <button
                              type="button"
                              className={`jsa-agro-user-action-btn ${inativo ? 'success' : 'warn'}`}
                              onClick={(e) =>
                                abrirConfirmacao(e, inativo ? 'ativar' : 'inativar', u)
                              }
                              title={inativo ? 'Reativar usuário' : 'Inativar usuário'}
                            >
                              {inativo ? '✅ Ativar' : '🚫 Inativar'}
                            </button>
                            <button
                              type="button"
                              className="jsa-agro-user-action-btn danger"
                              onClick={(e) => abrirConfirmacao(e, 'excluir', u)}
                              title="Excluir usuário"
                            >
                              🗑️ Excluir
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          MODAL 2: SELEÇÃO DE TÓPICOS DO USUÁRIO SELECIONADO
      ===================================================================== */}
      {usuarioSelecionado && (
        <div
          className="jsa-agro-confirm-backdrop"
          style={{ zIndex: 99995 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !salvando) {
              setUsuarioSelecionado(null);
            }
          }}
        >
          <div className="jsa-agro-modal-box" style={{ maxWidth: '940px', maxHeight: '92vh' }}>
            <div className="jsa-agro-modal-header">
              <div>
                <h2 className="jsa-agro-modal-title">
                  <span>🔐</span>
                  <span>
                    Tópicos Liberados —{' '}
                    {usuarioSelecionado.name ||
                      usuarioSelecionado.nome ||
                      usuarioSelecionado.email}
                  </span>
                </h2>
                <p className="jsa-agro-modal-sub">
                  📧 {usuarioSelecionado.email} • 🏢{' '}
                  {usuarioSelecionado.filial || 'Sem filial'} •{' '}
                  <strong style={{ color: '#6ee7b7' }}>
                    {topicosSelecionados.length} de {ALL_AGRO_TOPICS.length} tópicos selecionados
                  </strong>
                </p>
              </div>
              <button
                type="button"
                className="jsa-agro-modal-close"
                onClick={() => setUsuarioSelecionado(null)}
                disabled={salvando}
              >
                ✕
              </button>
            </div>

            <div className="jsa-agro-modal-body">
              {isAdminUser(usuarioSelecionado) && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(234, 179, 8, 0.14)',
                    border: '1px solid rgba(234, 179, 8, 0.4)',
                    color: '#fde047',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    marginBottom: '14px',
                  }}
                >
                  👑 Este usuário é Administrador (ADMIN) e possui acesso integral automático a todos os tópicos e ao Modo Gestor.
                </div>
              )}

              {/* Controles rápidos */}
              <div className="jsa-agro-perm-toolbar">
                <input
                  type="text"
                  className="jsa-agro-search"
                  style={{ flex: 1, minWidth: '210px', padding: '9px 14px' }}
                  placeholder="🔍 Filtrar tópicos..."
                  value={buscaTopico}
                  onChange={(e) => setBuscaTopico(e.target.value)}
                />
                <button
                  type="button"
                  className="jsa-agro-btn-secondary"
                  onClick={marcarTodosTopicos}
                >
                  ✅ Marcar Todos ({ALL_AGRO_TOPICS.length})
                </button>
                <button
                  type="button"
                  className="jsa-agro-btn-secondary"
                  onClick={limparTodosTopicos}
                >
                  🧹 Limpar Todos
                </button>
              </div>

              {/* Opção de conceder perfil GESTOR JSA-AGRO ao usuário */}
              {!isAdminUser(usuarioSelecionado) && (
                <label className="jsa-agro-gestor-switch-box">
                  <input
                    type="checkbox"
                    checked={isGestorSelecionado}
                    onChange={(e) => setIsGestorSelecionado(e.target.checked)}
                  />
                  <div>
                    <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '0.88rem' }}>
                      👨‍💼 Permitir acesso ao Modo GESTOR JSA-AGRO
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Se marcado, este usuário também poderá abrir o container &quot;Usuários Ativos&quot; e gerenciar os tópicos de outros usuários.
                    </div>
                  </div>
                </label>
              )}

              {/* Lista dos 8 pilares separados com checkboxes dos tópicos */}
              <div className="jsa-agro-perm-groups">
                {modulosFiltradosModal.map((modulo) => {
                  const idsMod = modulo.topicos.map((t) => t.id);
                  const marcadosNoMod = idsMod.filter((id) =>
                    topicosSelecionados.includes(id)
                  ).length;
                  const todosMarcados = marcadosNoMod === idsMod.length;

                  return (
                    <div key={modulo.id} className="jsa-agro-perm-group">
                      <div className="jsa-agro-perm-group-head">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{modulo.icone}</span>
                          <strong style={{ color: '#f8fafc', fontSize: '0.92rem' }}>
                            {modulo.titulo}
                          </strong>
                          <span className="jsa-agro-module-count">
                            {marcadosNoMod}/{idsMod.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="jsa-agro-btn-mini"
                          onClick={() => toggleModuloInteiro(modulo)}
                        >
                          {todosMarcados ? 'Desmarcar Pilar' : 'Marcar Pilar'}
                        </button>
                      </div>

                      <div className="jsa-agro-perm-topics-grid">
                        {modulo.topicos.map((topico) => {
                          const checked = topicosSelecionados.includes(topico.id);
                          return (
                            <label
                              key={topico.id}
                              className={`jsa-agro-perm-topic-item ${checked ? 'checked' : ''}`}
                              style={{ '--agro-accent': modulo.cor }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTopico(topico.id)}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div className="jsa-agro-perm-topic-title">
                                  <span>{topico.icone}</span>
                                  <span>{topico.titulo}</span>
                                </div>
                                <div className="jsa-agro-perm-topic-desc">
                                  {topico.descricao}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                <button
                  type="button"
                  className="jsa-agro-btn-secondary"
                  onClick={() => setUsuarioSelecionado(null)}
                  disabled={salvando}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="jsa-agro-btn-primary"
                  onClick={handleSalvarAcessos}
                  disabled={salvando}
                >
                  {salvando ? 'Salvando...' : '💾 Salvar Acessos do Usuário'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: EDITAR TELEFONE / WHATSAPP DO USUÁRIO (NATIVO)
      ===================================================================== */}
      {usuarioEditandoTel && (
        <div
          className="jsa-agro-confirm-backdrop"
          style={{ zIndex: 99997 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !salvandoTel) {
              setUsuarioEditandoTel(null);
            }
          }}
        >
          <div
            className="jsa-agro-confirm-box"
            style={{ maxWidth: '460px', borderColor: 'rgba(56, 189, 248, 0.45)' }}
          >
            <h3 style={{ margin: '0 0 6px', color: '#7dd3fc', fontSize: '1.05rem' }}>
              📱 Editar Número de Telefone / WhatsApp
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: '#94a3b8' }}>
              Usuário:{' '}
              <strong style={{ color: '#f8fafc' }}>
                {usuarioEditandoTel.name || usuarioEditandoTel.nome || usuarioEditandoTel.email}
              </strong>
            </p>
            <form onSubmit={handleSalvarTelefone}>
              <div className="jsa-agro-field" style={{ marginBottom: '16px' }}>
                <label>Número de Telefone / WhatsApp</label>
                <input
                  type="text"
                  placeholder="(65) 99999-0000"
                  value={novoTelefone}
                  onChange={(e) => setNovoTelefone(formatarTelefoneBR(e.target.value))}
                  autoFocus
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="jsa-agro-btn-secondary"
                  onClick={() => setUsuarioEditandoTel(null)}
                  disabled={salvandoTel}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="jsa-agro-btn-primary"
                  disabled={salvandoTel}
                >
                  {salvandoTel ? 'Salvando...' : '💾 Salvar Telefone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: CONFIRMAÇÃO NATIVA (INATIVAR / ATIVAR / EXCLUIR)
      ===================================================================== */}
      {confirmacaoUsuario && (
        <div
          className="jsa-agro-confirm-backdrop"
          style={{ zIndex: 99998 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !executandoAcao) {
              setConfirmacaoUsuario(null);
            }
          }}
        >
          <div
            className="jsa-agro-confirm-box"
            style={{
              borderColor:
                confirmacaoUsuario.tipo === 'ativar'
                  ? 'rgba(16, 185, 129, 0.5)'
                  : confirmacaoUsuario.tipo === 'inativar'
                  ? 'rgba(245, 158, 11, 0.5)'
                  : 'rgba(239, 68, 68, 0.5)',
            }}
          >
            <h3
              style={{
                margin: '0 0 8px',
                fontSize: '1.05rem',
                color:
                  confirmacaoUsuario.tipo === 'ativar'
                    ? '#6ee7b7'
                    : confirmacaoUsuario.tipo === 'inativar'
                    ? '#fcd34d'
                    : '#fca5a5',
              }}
            >
              {confirmacaoUsuario.tipo === 'ativar'
                ? '✅ Reativar Usuário'
                : confirmacaoUsuario.tipo === 'inativar'
                ? '🚫 Inativar Usuário'
                : '🗑️ Excluir Usuário'}
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
              {confirmacaoUsuario.tipo === 'ativar' && (
                <>
                  Deseja reativar o acesso do usuário{' '}
                  <strong style={{ color: '#ffffff' }}>
                    {confirmacaoUsuario.user.name ||
                      confirmacaoUsuario.user.nome ||
                      confirmacaoUsuario.user.email}
                  </strong>
                  ?
                </>
              )}
              {confirmacaoUsuario.tipo === 'inativar' && (
                <>
                  Deseja inativar o usuário{' '}
                  <strong style={{ color: '#ffffff' }}>
                    {confirmacaoUsuario.user.name ||
                      confirmacaoUsuario.user.nome ||
                      confirmacaoUsuario.user.email}
                  </strong>
                  ? Ele ficará bloqueado até ser reativado.
                </>
              )}
              {confirmacaoUsuario.tipo === 'excluir' && (
                <>
                  Tem certeza que deseja excluir permanentemente o usuário{' '}
                  <strong style={{ color: '#ffffff' }}>
                    {confirmacaoUsuario.user.name ||
                      confirmacaoUsuario.user.nome ||
                      confirmacaoUsuario.user.email}
                  </strong>
                  ? Esta ação removerá o cadastro e os acessos dele do sistema.
                </>
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="jsa-agro-btn-secondary"
                onClick={() => setConfirmacaoUsuario(null)}
                disabled={executandoAcao}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={
                  confirmacaoUsuario.tipo === 'ativar'
                    ? 'jsa-agro-btn-primary'
                    : 'jsa-agro-btn-danger'
                }
                onClick={handleExecutarConfirmacao}
                disabled={executandoAcao}
              >
                {executandoAcao
                  ? 'Processando...'
                  : confirmacaoUsuario.tipo === 'ativar'
                  ? '✅ Confirmar Reativação'
                  : confirmacaoUsuario.tipo === 'inativar'
                  ? '🚫 Confirmar Inativação'
                  : '🗑️ Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
