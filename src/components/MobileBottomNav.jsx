// src/components/MobileBottomNav.jsx
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getUser, logout } from '../auth/auth';
import { determinarPerfilMarcaUsuario } from '../utils/filialUtils';
import { canUserAccessScreen } from '../services/permissionService';
import { toast } from 'react-toastify';
import './Visual/mobileMode.css';

export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const path = location.pathname;
  const user = getUser();
  const email = String(user?.email || '').toLowerCase().trim();
  const name = String(user?.name || user?.nome || '').trim();
  const role = String(user?.role || '').toUpperCase();

  const isAdmin =
    email === 'jsa@jsa.com' ||
    email === 'josafa.santos.jss@gmail.com' ||
    name === 'JSA Admin' ||
    role === 'ADMIN' ||
    user?.isAdmin === true;

  const [perms, setPerms] = useState(() => {
    let p = [];
    if (Array.isArray(user?.permissions) && user.permissions.length > 0) {
      p = user.permissions;
    } else if (Array.isArray(user?.permissoes) && user.permissoes.length > 0) {
      p = user.permissoes;
    } else {
      try {
        const rawUsers = JSON.parse(localStorage.getItem('users') || '[]');
        const matched = rawUsers.find((u) => 
          (email && String(u?.email || '').toLowerCase().trim() === email) ||
          (user?.username && String(u?.username || '').toLowerCase().trim() === String(user.username).toLowerCase().trim()) ||
          (user?.id && String(u?.id) === String(user.id))
        );
        if (matched && Array.isArray(matched.permissions) && matched.permissions.length > 0) {
          p = matched.permissions;
        }
      } catch {}
    }
    return isAdmin ? p : p.filter((k) => k !== '*');
  });

  React.useEffect(() => {
    const handlePerms = (e) => {
      const detail = e.detail || {};
      const targetEmail = detail.email ? String(detail.email).toLowerCase() : '';
      const targetId = detail.id ? String(detail.id) : '';
      const targetUsername = detail.username ? String(detail.username).toLowerCase() : '';
      const newPerms = detail.permissions;

      const isMe =
        !targetEmail && !targetId && !targetUsername
          ? true
          : (targetEmail && targetEmail === email) ||
            (targetId && user?.id && String(user.id) === targetId) ||
            (targetUsername && user?.username && String(user.username).toLowerCase() === targetUsername);

      if (isMe && Array.isArray(newPerms)) {
        setPerms(isAdmin ? newPerms : newPerms.filter((k) => k !== '*'));
      }
    };
    window.addEventListener('permissoes_alteradas_evento', handlePerms);
    return () => window.removeEventListener('permissoes_alteradas_evento', handlePerms);
  }, [email, isAdmin, user?.id, user?.username]);

  const perfilMarca = determinarPerfilMarcaUsuario(user);
  const isBigMaster = perfilMarca.isBigMaster;

  const canAccess = (key) => {
    return canUserAccessScreen(perms, key, isAdmin);
  };

  const handleNav = (targetPath, label) => {
    setDrawerOpen(false);
    if (path === targetPath) return;
    toast.info(`📱 Acessando: ${label}`);
    navigate(targetPath);
  };

  const handleLogout = () => {
    setDrawerOpen(false);
    toast.warn('Encerrando sessão...');
    logout("Saída manual do sistema");
    navigate('/login', { replace: true });
  };

  return (
    <>
      {/* DRAWER MENU SUSPENSO */}
      {drawerOpen && (
        <div className="mobile-drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <div className="mobile-drawer-content" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-user">
                <span className="mobile-user-icon">{isBigMaster ? '🛒' : '👤'}</span>
                <div>
                  <h4>{user?.name || user?.nome || 'Usuário'}</h4>
                  <small style={{ color: isBigMaster ? '#38bdf8' : '#94a3b8' }}>
                    {isBigMaster ? 'Big Master Supermercados' : perfilMarca.brandName || 'JSA Soluções Tecnológicas'}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="mobile-drawer-close"
                onClick={() => setDrawerOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="mobile-drawer-links">
              {canAccess('dashboard') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/dashboard' ? 'active' : ''}`}
                  onClick={() => handleNav('/dashboard', 'Dashboard Geral')}
                >
                  <span>📊</span> Dashboard Geral
                </button>
              )}

              {canAccess('contas') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/contas' ? 'active' : ''}`}
                  onClick={() => handleNav('/contas', 'Gestão de Contas')}
                >
                  <span>💳</span> Gestão de Contas
                </button>
              )}

              {canAccess('fluxo') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/fluxo' ? 'active' : ''}`}
                  onClick={() => handleNav('/fluxo', 'Fluxo de Caixa')}
                >
                  <span>📈</span> Fluxo de Caixa
                </button>
              )}

              {canAccess('simulador') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/simulador' ? 'active' : ''}`}
                  onClick={() => handleNav('/simulador', 'Simulador de Créditos')}
                >
                  <span>🧮</span> Simulador de Créditos
                </button>
              )}

              {canAccess('notas') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/notas' ? 'active' : ''}`}
                  onClick={() => handleNav('/notas', 'Notas Fiscais')}
                >
                  <span>📑</span> Notas Fiscais
                </button>
              )}

              {canAccess('controle-notas') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/controle-notas' ? 'active' : ''}`}
                  onClick={() => handleNav('/controle-notas', 'Controle de Notas')}
                >
                  <span>📋</span> Controle de Notas
                </button>
              )}

              {canAccess('ordem-servico') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/ordem-servico' ? 'active' : ''}`}
                  onClick={() => handleNav('/ordem-servico', 'Ordem de Serviço (O.S)')}
                >
                  <span>🛠️</span> Ordem de Serviço
                </button>
              )}

              {canAccess('estoque') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/estoque' ? 'active' : ''}`}
                  onClick={() => handleNav('/estoque', 'Gestão de Estoque')}
                >
                  <span>📦</span> Estoque
                </button>
              )}

              {canAccess('combustivel') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/combustivel' ? 'active' : ''}`}
                  onClick={() => handleNav('/combustivel', 'Combustível & Herbicidas')}
                >
                  <span>⛽</span> Combustível & Herbicidas
                </button>
              )}

              {canAccess('contratos') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/contratos' ? 'active' : ''}`}
                  onClick={() => handleNav('/contratos', 'Contratos')}
                >
                  <span>📝</span> Contratos
                </button>
              )}

              {canAccess('contrato-internet') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/contrato-internet' ? 'active' : ''}`}
                  onClick={() => handleNav('/contrato-internet', 'Contrato de Internet')}
                >
                  <span>🌐</span> Contrato Internet
                </button>
              )}

              {canAccess('prevencao') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/prevencao' ? 'active' : ''}`}
                  onClick={() => handleNav('/prevencao', 'Prevenção de Perdas')}
                >
                  <span>🛡️</span> Prevenção
                </button>
              )}

              {canAccess('uniformes') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/uniformes' ? 'active' : ''}`}
                  onClick={() => handleNav('/uniformes', 'Controle de Uniformes')}
                >
                  <span>👔</span> Uniformes
                </button>
              )}

              {canAccess('vendas') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/vendas' ? 'active' : ''}`}
                  onClick={() => handleNav('/vendas', 'Venda (PDV)')}
                >
                  <span>🛒</span> Venda (PDV)
                </button>
              )}

              {canAccess('agendamento') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/agendamento' ? 'active' : ''}`}
                  onClick={() => handleNav('/agendamento', 'Gestão de Agendamento')}
                >
                  <span>📅</span> Gestão de Agendamento
                </button>
              )}

              {canAccess('salao-beleza') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/salao-beleza' ? 'active' : ''}`}
                  onClick={() => handleNav('/salao-beleza', 'Salão de Beleza')}
                >
                  <span>✂️</span> Salão de Beleza
                </button>
              )}

              {canAccess('recursos-humanos') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/recursos-humanos' ? 'active' : ''}`}
                  onClick={() => handleNav('/recursos-humanos', 'Recursos Humanos')}
                >
                  <span>👥</span> Recursos Humanos
                </button>
              )}

              {canAccess('whatsapp') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/whatsapp' ? 'active' : ''}`}
                  onClick={() => handleNav('/whatsapp', 'Central WhatsApp & Bot')}
                >
                  <span>💬</span> Central WhatsApp & Bot
                </button>
              )}

              {canAccess('consulta-produtos') && (
                <button
                  type="button"
                  className={`mobile-drawer-item ${path === '/consulta-produtos' ? 'active' : ''}`}
                  onClick={() => handleNav('/consulta-produtos', 'Consulta de Produtos (QR)')}
                >
                  <span>📷</span> Consulta de Produtos (QR)
                </button>
              )}

              <button
                type="button"
                className={`mobile-drawer-item ${path === '/chamados' ? 'active' : ''}`}
                onClick={() => handleNav('/chamados', 'Atendimentos & Chamados')}
              >
                <span>🎧</span> Atendimento & Chamados
              </button>

              {isAdmin && (
                <>
                  <div className="mobile-drawer-divider" />
                  <span className="mobile-drawer-subtitle">Administração</span>
                  
                  <button
                    type="button"
                    className={`mobile-drawer-item ${path === '/admin/users' ? 'active' : ''}`}
                    onClick={() => handleNav('/admin/users', 'Gerenciamento de Usuários')}
                  >
                    <span>👥</span> Usuários
                  </button>

                  <button
                    type="button"
                    className={`mobile-drawer-item ${path === '/admin/log' ? 'active' : ''}`}
                    onClick={() => handleNav('/admin/log', 'Logs do Sistema')}
                  >
                    <span>📜</span> Logs do Sistema
                  </button>
                </>
              )}

              <div className="mobile-drawer-divider" />

              <button
                type="button"
                className="mobile-drawer-item"
                style={{ color: "#c084fc", fontWeight: 700 }}
                onClick={() => {
                  setDrawerOpen(false);
                  window.dispatchEvent(new CustomEvent("abrir_tutorial_tela"));
                }}
              >
                <span>🎓</span> Tutorial da Tela Atual
              </button>

              <button
                type="button"
                className="mobile-drawer-item logout"
                onClick={handleLogout}
              >
                <span>🚪</span> Sair da Conta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BARRA INFERIOR DE NAVEGAÇÃO MOBILE */}
      <nav className="mobile-bottom-nav">
        {canAccess('dashboard') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/dashboard' ? 'active' : ''}`}
            onClick={() => handleNav('/dashboard', 'Dashboard')}
          >
            <span className="mobile-nav-icon">📈</span>
            <span className="mobile-nav-label">Dash</span>
          </button>
        )}

        {canAccess('prevencao') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/prevencao' ? 'active' : ''}`}
            onClick={() => handleNav('/prevencao', 'Prevenção')}
          >
            <span className="mobile-nav-icon">🛡️</span>
            <span className="mobile-nav-label">Prevenção</span>
          </button>
        )}

        {canAccess('contas') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/contas' || path === '/' ? 'active' : ''}`}
            onClick={() => handleNav('/contas', 'Gestão de Contas')}
          >
            <span className="mobile-nav-icon">📊</span>
            <span className="mobile-nav-label">Contas</span>
          </button>
        )}

        {canAccess('notas') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/notas' ? 'active' : ''}`}
            onClick={() => handleNav('/notas', 'Notas Fiscais')}
          >
            <span className="mobile-nav-icon">🧾</span>
            <span className="mobile-nav-label">Notas</span>
          </button>
        )}

        {canAccess('ordem-servico') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/ordem-servico' ? 'active' : ''}`}
            onClick={() => handleNav('/ordem-servico', 'Ordem de Serviço')}
          >
            <span className="mobile-nav-icon">🛠️</span>
            <span className="mobile-nav-label">O.S</span>
          </button>
        )}

        {canAccess('uniformes') && (
          <button
            type="button"
            className={`mobile-nav-btn ${path === '/uniformes' ? 'active' : ''}`}
            onClick={() => handleNav('/uniformes', 'Uniformes')}
          >
            <span className="mobile-nav-icon">👔</span>
            <span className="mobile-nav-label">Uniformes</span>
          </button>
        )}

        <button
          type="button"
          className={`mobile-nav-btn ${path === '/chamados' ? 'active' : ''}`}
          onClick={() => handleNav('/chamados', 'Atendimentos')}
        >
          <span className="mobile-nav-icon">💬</span>
          <span className="mobile-nav-label">Chamados</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${drawerOpen ? 'active' : ''}`}
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          <span className="mobile-nav-icon">☰</span>
          <span className="mobile-nav-label">Menu</span>
        </button>
      </nav>
    </>
  );
}
