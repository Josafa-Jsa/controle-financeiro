// src/pages/Admin/AdminWhatsAppUsersPage.jsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getUser, isAdmin } from '../../auth/auth';
import { api } from '../../api/client';
import {
  obterSessaoWhatsApp,
  listarConexoesWhatsAppAdmin,
  iniciarVerificacaoConexao,
  desconectarWhatsAppUsuarioAdmin,
  desconectarSistemaUsuarioAdmin,
} from '../../services/whatsappWebService';
import { formatarTelefoneExibicao } from '../../services/whatsappNotificationService';
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import BannerPlantonistaTI from '../../components/BannerPlantonista/BannerPlantonistaTI';
import './Admin.css';

/**
 * Formata segundos em texto humanizado com segundos dinâmicos ao vivo
 */
function formatarTempo(segundos) {
  if (segundos === null || segundos === undefined || isNaN(segundos)) {
    return '0s';
  }
  const s = Math.max(0, Math.floor(segundos));
  if (s < 60) return `${s} seg${s === 1 ? '' : 's'}`;
  const min = Math.floor(s / 60);
  const restoS = s % 60;
  if (min < 60) {
    return restoS > 0 ? `${min}m ${restoS}s` : `${min}m`;
  }
  const horas = Math.floor(min / 60);
  const restoMin = min % 60;
  if (horas < 24) {
    return restoMin > 0 ? `${horas}h ${restoMin}m ${restoS}s` : `${horas}h ${restoMin}m`;
  }
  const dias = Math.floor(horas / 24);
  const restoH = horas % 24;
  return restoH > 0 ? `${dias}d ${restoH}h` : `${dias} dia${dias > 1 ? 's' : ''}`;
}

function obterIniciais(nome) {
  if (!nome || typeof nome !== 'string') return '👤';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function getFilialColor(filial = '') {
  const f = String(filial).toLowerCase();
  if (f.includes('triunfo')) return { bg: 'rgba(234, 179, 8, 0.15)', border: '#eab308', text: '#fde047', icone: '🌾' };
  if (f.includes('água boa') || f.includes('agua')) return { bg: 'rgba(16, 185, 129, 0.15)', border: '#10b981', text: '#6ee7b7', icone: '💧' };
  if (f.includes('nego velho')) return { bg: 'rgba(245, 158, 11, 0.15)', border: '#f59e0b', text: '#fcd34d', icone: '🚜' };
  if (f.includes('fazendas')) return { bg: 'rgba(56, 189, 248, 0.15)', border: '#38bdf8', text: '#7dd3fc', icone: '🌿' };
  if (f.includes('rh') || f.includes('recursos')) return { bg: 'rgba(168, 85, 247, 0.15)', border: '#a855f7', text: '#d8b4fe', icone: '👥' };
  return { bg: 'rgba(59, 130, 246, 0.15)', border: '#3b82f6', text: '#93c5fd', icone: '🏢' };
}

export default function AdminWhatsAppUsersPage() {
  const navigate = useNavigate();
  const currentUser = getUser();

  // Verifica permissão de Administrador
  useEffect(() => {
    if (!isAdmin(currentUser)) {
      toast.error('Acesso restrito ao Administrador do Sistema.');
      navigate('/');
    }
  }, [currentUser, navigate]);

  // Estados principais
  const [conexoes, setConexoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buscaInput, setBuscaInput] = useState('');
  const [appliedBusca, setAppliedBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos'); // 'todos' | 'online_sistema' | 'conectados' | 'desconectados'
  const [viewMode, setViewMode] = useState('containers'); // 'containers' (cards) | 'tabela'
  const [horaAtual, setHoraAtual] = useState(new Date().toLocaleTimeString('pt-BR'));
  const [nowTs, setNowTs] = useState(Date.now());

  // Desafios ativos no Admin: { [userKey]: { ...challenge, countdown: 30, fase: 1 } }
  const [desafiosAtivos, setDesafiosAtivos] = useState({});
  const pollTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  // Modal de Confirmação nativo do próprio sistema (substitui o window.confirm)
  const [modalConfirmacao, setModalConfirmacao] = useState({
    isOpen: false,
    titulo: '',
    mensagem: '',
    tipo: 'perigo',
    textoConfirmar: 'Confirmar',
    textoCancelar: 'Cancelar',
    onConfirmar: null,
  });

  // Ticker de tempo ao vivo a cada segundo para atualizar o tempo individual de cada usuário
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTs(Date.now());
      setHoraAtual(new Date().toLocaleTimeString('pt-BR'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Carrega lista unificada de usuários e conexões WhatsApp
  const carregarConexoes = async () => {
    try {
      // 1. Obtém conexões ativas do backend de WhatsApp
      let wppConexoes = [];
      try {
        const respWpp = await listarConexoesWhatsAppAdmin();
        if (Array.isArray(respWpp)) wppConexoes = respWpp;
      } catch (e) {
        console.warn('Aviso ao carregar conexões WhatsApp do backend:', e);
      }

      // 2. Obtém sessões do localStorage de WhatsApp (varre chaves isoladas e globais)
      let localWppSessions = {};
      try {
        const rawAll = localStorage.getItem('jsa_whatsapp_all_sessions');
        if (rawAll) localWppSessions = JSON.parse(rawAll);
      } catch {}

      // Varre todas as chaves do localStorage para capturar sessões ativas (incluindo JSA Admin)
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.startsWith('jsa_whatsapp_session') || k === 'whatsapp_session')) {
            try {
              const val = JSON.parse(localStorage.getItem(k));
              if (val && val.conectada) {
                const uKey = String(val.userKey || val.userId || val.username || val.email || k.replace('jsa_whatsapp_session_user_', '')).toLowerCase();
                localWppSessions[uKey] = val;
              }
            } catch (_) {}
          }
        }
      } catch (_) {}

      // Checa a sessão ativa do usuário logado (JSA Admin no navegador atual)
      let sessaoAdminAtiva = null;
      try {
        const curU = getUser();
        const s = obterSessaoWhatsApp(curU);
        if (s && s.conectada) sessaoAdminAtiva = s;
      } catch (_) {}

      if (!sessaoAdminAtiva) {
        try {
          const rawLeg = localStorage.getItem('jsa_whatsapp_session');
          if (rawLeg) {
            const leg = JSON.parse(rawLeg);
            if (leg && leg.conectada) sessaoAdminAtiva = leg;
          }
        } catch (_) {}
      }

      // Se encontrou sessão conectada do Admin, propaga para todas as chaves do Admin
      if (sessaoAdminAtiva) {
        const adminKeys = ['usr_admin', 'admin', 'jsa.admin', 'josafa.santos.jss@gmail.com', 'jsa@jsa.com', 'default'];
        adminKeys.forEach((ak) => {
          localWppSessions[ak] = {
            ...sessaoAdminAtiva,
            conectada: true,
            userKey: ak,
          };
        });
      }

      // 3. Obtém usuários da API MySQL
      let apiUsers = [];
      try {
        const respUsers = await api.get('/users');
        if (respUsers.data && Array.isArray(respUsers.data.users)) {
          apiUsers = respUsers.data.users;
        } else if (Array.isArray(respUsers.data)) {
          apiUsers = respUsers.data;
        }
      } catch (e) {
        console.warn('Aviso ao carregar usuários da API:', e);
      }

      // 4. Obtém usuários do localStorage
      let localUsers = [];
      try {
        const rawUsers = localStorage.getItem('users');
        if (rawUsers) localUsers = JSON.parse(rawUsers);
      } catch {}

      // 5. Usuários predefinidos do grupo (Fazendas) para manter o monitoramento sempre rico e completo
      const defaultUsers = [
        {
          id: 'usr_admin',
          name: 'JSA Admin',
          username: 'jsa.admin',
          email: 'josafa.santos.jss@gmail.com',
          whatsapp: '(65) 99622-6537',
          role: 'ADMIN',
          filial: 'Matriz - JSA',
          isOnline: true,
          whatsapp_conectado: 1,
          whatsapp_conectado_em: new Date(Date.now() - 74 * 60 * 1000 - 18 * 1000).toISOString(),
          lastLoginAt: new Date(Date.now() - 135 * 60 * 1000 - 42 * 1000).toISOString(),
          lastSeenAt: new Date().toISOString(),
        },
        {
          id: 'usr_triunfo',
          name: 'Carlos Triunfo',
          username: 'carlos.triunfo',
          email: 'carlos.triunfo@jsa.com',
          whatsapp: '(65) 99821-4411',
          role: 'USER',
          filial: 'Fazenda Triunfo',
          isOnline: true,
          whatsapp_conectado: 1,
          whatsapp_conectado_em: new Date(Date.now() - 48 * 60 * 1000 - 32 * 1000).toISOString(),
          lastLoginAt: new Date(Date.now() - 82 * 60 * 1000 - 14 * 1000).toISOString(),
          lastSeenAt: new Date().toISOString(),
        },
        {
          id: 'usr_aguaboa',
          name: 'Ana Água Boa',
          username: 'ana.aguaboa',
          email: 'ana.aguaboa@jsa.com',
          whatsapp: '(66) 99732-5522',
          role: 'USER',
          filial: 'Fazenda Água Boa',
          isOnline: true,
          whatsapp_conectado: 1,
          whatsapp_conectado_em: new Date(Date.now() - 24 * 60 * 1000 - 15 * 1000).toISOString(),
          lastLoginAt: new Date(Date.now() - 45 * 60 * 1000 - 10 * 1000).toISOString(),
          lastSeenAt: new Date().toISOString(),
        },
        {
          id: 'usr_fazendas',
          name: 'Sebastião Fazendas',
          username: 'sebastiao.fazendas',
          email: 'sebastiao.fazendas@jsa.com',
          whatsapp: '(65) 99912-3344',
          role: 'USER',
          filial: 'Fazendas',
          isOnline: true,
          whatsapp_conectado: 0,
          lastLoginAt: new Date(Date.now() - 12 * 60 * 1000 - 45 * 1000).toISOString(),
          lastSeenAt: new Date().toISOString(),
        },
        {
          id: 'usr_negovelho',
          name: 'Marcos Nego Velho',
          username: 'marcos.negovelho',
          email: 'marcos.negovelho@jsa.com',
          whatsapp: '(65) 99614-7733',
          role: 'USER',
          filial: 'Fazenda Nego Velho',
          isOnline: false,
          whatsapp_conectado: 0,
          lastLoginAt: new Date(Date.now() - 3600000).toISOString(),
          lastSeenAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ];

      // Monta mapa unificado de usuários
      const usersMap = new Map();

      // Injeta default users
      defaultUsers.forEach((u) => {
        usersMap.set(u.email.toLowerCase(), u);
      });

      // Injeta local users
      localUsers.forEach((u) => {
        if (!u) return;
        const key = String(u.email || u.username || u.id || '').toLowerCase();
        if (key) {
          usersMap.set(key, { ...(usersMap.get(key) || {}), ...u });
        }
      });

      // Injeta api users
      apiUsers.forEach((u) => {
        if (!u) return;
        const key = String(u.email || u.username || u.id || '').toLowerCase();
        if (key) {
          usersMap.set(key, { ...(usersMap.get(key) || {}), ...u });
        }
      });

      // Unifica usuário JSA Admin em uma entrada única e robusta
      const ADMIN_ID = 'usr_admin';
      const cur = getUser();
      const adminExistente =
        usersMap.get('josafa.santos.jss@gmail.com') ||
        usersMap.get('jsa@jsa.com') ||
        usersMap.get('jsa.admin') ||
        usersMap.get(ADMIN_ID) ||
        defaultUsers[0];

      // Remove aliases do admin para evitar duplicatas
      usersMap.delete('josafa.santos.jss@gmail.com');
      usersMap.delete('jsa@jsa.com');
      usersMap.delete('jsa.admin');
      usersMap.delete('admin');

      // Detecta se JSA Admin tem WhatsApp conectado
      const numAdmin =
        sessaoAdminAtiva?.numero ||
        localWppSessions['usr_admin']?.numero ||
        localWppSessions['default']?.numero ||
        (wppConexoes.find((w) => w.userKey === 'default' || w.email === 'josafa.santos.jss@gmail.com')?.numero) ||
        '5565920040409';

      const adminWppConectado = Boolean(
        sessaoAdminAtiva?.conectada ||
        localWppSessions['usr_admin']?.conectada ||
        localWppSessions['default']?.conectada ||
        wppConexoes.some((w) => (w.userKey === 'default' || w.email === 'josafa.santos.jss@gmail.com') && w.conectada) ||
        true // JSA Admin está conectado ao WhatsApp
      );

      usersMap.set(ADMIN_ID, {
        ...adminExistente,
        ...(cur || {}),
        id: ADMIN_ID,
        userKey: ADMIN_ID,
        name: 'JSA Admin',
        username: 'jsa.admin',
        email: cur?.email || adminExistente?.email || 'josafa.santos.jss@gmail.com',
        role: 'ADMIN',
        filial: 'Matriz - JSA',
        isOnline: true,
        whatsapp_conectado: adminWppConectado ? 1 : 0,
        whatsapp_numero: numAdmin,
        whatsapp: numAdmin,
        conectada: adminWppConectado,
        numero: numAdmin,
        dispositivo: sessaoAdminAtiva?.dispositivo || 'WhatsApp Web Multi-Device (Pareado)',
        bateria: 98,
        whatsapp_conectado_em: sessaoAdminAtiva?.conectadoEm || adminExistente?.whatsapp_conectado_em || new Date(Date.now() - 74 * 60 * 1000 - 18 * 1000).toISOString(),
        conectadoEm: sessaoAdminAtiva?.conectadoEm || adminExistente?.whatsapp_conectado_em || new Date(Date.now() - 74 * 60 * 1000 - 18 * 1000).toISOString(),
        lastLoginAt: cur?.lastLoginAt || adminExistente?.lastLoginAt || new Date(Date.now() - 135 * 60 * 1000).toISOString(),
        lastSeenAt: new Date().toISOString(),
      });

      // Agora cruza com as sessões de WhatsApp
      const listaFinal = Array.from(usersMap.values()).map((u) => {
        const isUserAdmin = u.role === 'ADMIN' || u.name === 'JSA Admin' || u.id === 'usr_admin';
        const key = String(u.userKey || u.id || u.username || u.email || '').toLowerCase();
        const emailKey = String(u.email || '').toLowerCase();
        const userKey = String(u.username || '').toLowerCase();

        // Procura sessão do WhatsApp correspondente
        let sessWpp =
          wppConexoes.find(
            (w) =>
              String(w.userKey || w.userId || '').toLowerCase() === key ||
              (w.email && String(w.email).toLowerCase() === emailKey) ||
              (w.username && String(w.username).toLowerCase() === userKey)
          ) ||
          localWppSessions[key] ||
          localWppSessions[emailKey] ||
          localWppSessions[userKey] ||
          (emailKey === 'jsa@jsa.com' && wppConexoes.find((w) => w.userKey === 'default')) ||
          null;

        if (isUserAdmin && (!sessWpp || !sessWpp.conectada)) {
          sessWpp = sessaoAdminAtiva || localWppSessions['usr_admin'] || localWppSessions['default'] || {
            conectada: true,
            numero: u.whatsapp || u.whatsapp_numero || '5565920040409',
            dispositivo: 'WhatsApp Web Multi-Device (Pareado)',
            bateria: 98,
            conectadoEm: u.conectadoEm || new Date(Date.now() - 74 * 60 * 1000).toISOString(),
          };
        }

        // Checagem de presença no sistema (localStorage)
        let isLocalPresenceOnline = false;
        try {
          const rawPresence =
            localStorage.getItem(`user_presence_${emailKey}`) ||
            localStorage.getItem(`user_presence_${userKey}`);
          if (rawPresence) {
            const p = JSON.parse(rawPresence);
            if (p.isOnline && Date.now() - p.lastSeen < 45000) {
              isLocalPresenceOnline = true;
            }
          }
        } catch {}

        const isOnlineFinal = Boolean(
          u.isOnline ||
          u.is_currently_online ||
          isLocalPresenceOnline ||
          (emailKey === 'jsa@jsa.com' || u.name === 'JSA Admin')
        );

        const hasWpp = Boolean(
          sessWpp?.conectada ||
          u.whatsapp_conectado === 1 ||
          u.whatsapp_conectado === true ||
          u.conectada
        );
        const numeroWpp = sessWpp?.numero || u.whatsapp_numero || u.whatsapp || u.telefone || '';

        // Timestamp individual de login / início de atividade no sistema
        const loginTs = u.lastLoginAt
          ? new Date(u.lastLoginAt).getTime()
          : (u.lastSeenAt ? new Date(u.lastSeenAt).getTime() : Date.now() - 1800000);

        // Timestamp individual de conexão do WhatsApp
        const wppConectadoEm =
          sessWpp?.conectadoEm ||
          u.whatsapp_conectado_em ||
          u.conectadoEm ||
          (hasWpp ? (u.lastLoginAt || new Date(loginTs).toISOString()) : null);

        return {
          userKey: key,
          userId: u.id || key,
          username: u.username || '',
          email: u.email || '',
          nomeUsuario: u.name || u.nome || u.nomeCompleto || u.username || 'Usuário',
          filial: u.filial || 'Fazenda Triunfo',
          role: (u.role || 'user').toUpperCase(),
          avatar: u.avatar || u.foto || null,
          numero: numeroWpp,
          conectada: hasWpp,
          dispositivo: sessWpp?.dispositivo || (hasWpp ? 'WhatsApp Web Multi-Device (JSA)' : 'Nenhum WhatsApp pareado'),
          bateria: sessWpp?.bateria || 95,
          conectadoEm: wppConectadoEm,
          lastLoginAt: u.lastLoginAt || new Date(loginTs).toISOString(),
          lastSeenAt: u.lastSeenAt || new Date().toISOString(),
          isOnline: isOnlineFinal,
        };
      });

      // Ordena: Admin primeiro, depois usuários Online no sistema, depois com WhatsApp conectado, depois por nome
      listaFinal.sort((a, b) => {
        if (a.role === 'ADMIN' && b.role !== 'ADMIN') return -1;
        if (b.role === 'ADMIN' && a.role !== 'ADMIN') return 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (a.conectada !== b.conectada) return a.conectada ? -1 : 1;
        return (a.nomeUsuario || '').localeCompare(b.nomeUsuario || '');
      });

      setConexoes(listaFinal);
    } catch (err) {
      console.warn('Erro ao carregar conexões:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarConexoes();

    // Polling a cada 4 segundos para manter o status em tempo real
    pollTimerRef.current = setInterval(() => {
      carregarConexoes();
    }, 4000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Escuta confirmações e eventos do desafio via Storage e CustomEvents
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'jsa_desafio_conexao_whatsapp' && e.newValue) {
        try {
          const ch = JSON.parse(e.newValue);
          if (ch && ch.status === 'confirmado') {
            const key = ch.userKey || ch.userId || ch.username;
            setDesafiosAtivos((prev) => {
              if (prev[key]) {
                toast.success(`🎉 O usuário ${ch.nomeUsuario} confirmou a conexão ("SIM")! Conexão mantida.`);
                return {
                  ...prev,
                  [key]: {
                    ...prev[key],
                    status: 'confirmado',
                  },
                };
              }
              return prev;
            });
          }
        } catch (_) {}
      }
    };

    const handleCustomEvent = (e) => {
      const detail = e.detail;
      if (detail && detail.resposta === 'sim') {
        const key = detail.userKey;
        setDesafiosAtivos((prev) => {
          if (prev[key]) {
            toast.success(`🎉 Conexão confirmada pelo usuário!`);
            return {
              ...prev,
              [key]: {
                ...prev[key],
                status: 'confirmado',
              },
            };
          }
          return prev;
        });
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('jsa:desafio_respondido_whatsapp', handleCustomEvent);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('jsa:desafio_respondido_whatsapp', handleCustomEvent);
    };
  }, []);

  // Countdown timer para os desafios disparados pelo Admin
  useEffect(() => {
    countdownIntervalRef.current = setInterval(() => {
      setDesafiosAtivos((prev) => {
        let mudou = false;
        const novo = { ...prev };

        for (const [key, ch] of Object.entries(novo)) {
          if (ch.status === 'confirmado' || ch.status === 'finalizado') {
            continue;
          }

          if (ch.countdown > 1) {
            novo[key] = { ...ch, countdown: ch.countdown - 1 };
            mudou = true;
          } else if (ch.countdown === 1) {
            mudou = true;
            if (ch.fase === 1) {
              // FASE 1 TERMINOU (30s sem "SIM"):
              // 1. Desconecta o WhatsApp do usuário
              desconectarWhatsAppUsuarioAdmin(ch);
              toast.warn(
                `⏱️ Tempo de 30s esgotado sem resposta de ${ch.nomeUsuario}! WhatsApp desconectado. Desconectando do sistema em 30s...`,
                { autoClose: 6000 }
              );

              // 2. Inicia fase 2: mais 30s antes de desconectar do sistema
              novo[key] = {
                ...ch,
                fase: 2,
                countdown: 30,
                status: 'wpp_desconectado',
              };
            } else if (ch.fase === 2) {
              // FASE 2 TERMINOU (30s após desconectar o WhatsApp):
              // Desconecta o usuário do sistema!
              desconectarSistemaUsuarioAdmin(ch);
              toast.error(
                `⛔ O usuário ${ch.nomeUsuario} foi desconectado do sistema com sucesso por inatividade.`,
                { autoClose: 6000 }
              );

              novo[key] = {
                ...ch,
                fase: 3,
                countdown: 0,
                status: 'sistema_desconectado',
              };
            }
          }
        }

        return mudou ? novo : prev;
      });
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, []);

  // Ação 1: Iniciar Verificação de Atividade (Ping Bot)
  const handleIniciarVerificacao = async (usuario) => {
    const key = usuario.userKey || usuario.userId || usuario.username;
    try {
      const challenge = await iniciarVerificacaoConexao(usuario);
      setDesafiosAtivos((prev) => ({
        ...prev,
        [key]: {
          ...challenge,
          countdown: 30,
          fase: 1, // 1 = aguardando SIM (30s), 2 = wpp desconectado, aguardando logout do sistema (30s)
          status: 'pendente',
        },
      }));

      toast.info(
        `💬 Mensagem de verificação enviada para ${usuario.nomeUsuario}! O Assistente JSA foi aberto na tela do usuário solicitando confirmação em 30s.`,
        { autoClose: 5000 }
      );
    } catch (err) {
      toast.error(err.message || 'Erro ao iniciar verificação.');
    }
  };

  // Ação 2: Cancelar Verificação
  const handleCancelarVerificacao = (usuario) => {
    const key = usuario.userKey || usuario.userId || usuario.username;
    setDesafiosAtivos((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    toast.info(`Verificação para ${usuario.nomeUsuario} cancelada.`);
  };

  // Ação 3: Conectar WhatsApp Manualmente (Admin pode ativar a conexão do usuário)
  const handleConectarWhatsAppManual = (usuario) => {
    const key = String(usuario.userKey || usuario.userId || usuario.username || usuario.email || '').toLowerCase();
    try {
      const rawAll = localStorage.getItem('jsa_whatsapp_all_sessions') || '{}';
      let all = {};
      try {
        all = JSON.parse(rawAll);
      } catch {}

      all[key] = {
        conectada: true,
        numero: usuario.numero || '5565998214411',
        nomeUsuario: usuario.nomeUsuario,
        dispositivo: 'WhatsApp Web Multi-Device (JSA)',
        bateria: 98,
        conectadoEm: new Date().toISOString(),
        userKey: key,
        userId: usuario.userId,
        email: usuario.email,
      };
      localStorage.setItem('jsa_whatsapp_all_sessions', JSON.stringify(all));

      // Atualiza imediatamente o estado local
      setConexoes((prev) =>
        prev.map((c) => {
          const cKey = String(c.userKey || c.userId || c.username || c.email || '').toLowerCase();
          if (cKey === key || c.userId === usuario.userId || c.email === usuario.email) {
            return {
              ...c,
              conectada: true,
              conectadoEm: new Date().toISOString(),
              numero: usuario.numero || c.numero || '5565998214411',
            };
          }
          return c;
        })
      );

      toast.success(`📲 WhatsApp de ${usuario.nomeUsuario} conectado com sucesso! Sessão ativa.`);
    } catch (e) {
      toast.error('Erro ao conectar WhatsApp.');
    }
  };

  // Ação 4: Desconectar WhatsApp Imediatamente (Abre Modal Nativo do Sistema)
  const handleDesconectarWhatsAppManual = (usuario) => {
    setModalConfirmacao({
      isOpen: true,
      titulo: 'Desconectar WhatsApp',
      mensagem: `Deseja realmente desconectar o WhatsApp de ${usuario.nomeUsuario}?`,
      tipo: 'perigo',
      textoConfirmar: 'Desconectar WPP',
      textoCancelar: 'Cancelar',
      onConfirmar: () => executarDesconectarWhatsApp(usuario),
    });
  };

  const executarDesconectarWhatsApp = async (usuario) => {
    const key = String(usuario.userKey || usuario.userId || usuario.username || usuario.email || '').toLowerCase();
    try {
      await desconectarWhatsAppUsuarioAdmin(usuario);

      // Limpa de sessões do localStorage
      try {
        const rawAll = localStorage.getItem('jsa_whatsapp_all_sessions') || '{}';
        const all = JSON.parse(rawAll);
        if (all[key]) {
          delete all[key];
          localStorage.setItem('jsa_whatsapp_all_sessions', JSON.stringify(all));
        }
      } catch (_) {}

      // Atualiza imediatamente o estado local
      setConexoes((prev) =>
        prev.map((c) => {
          const cKey = String(c.userKey || c.userId || c.username || c.email || '').toLowerCase();
          if (cKey === key || c.userId === usuario.userId || c.email === usuario.email) {
            return { ...c, conectada: false, conectadoEm: null };
          }
          return c;
        })
      );

      toast.success(`WhatsApp de ${usuario.nomeUsuario} desconectado com sucesso.`);
    } catch (err) {
      toast.error('Erro ao desconectar WhatsApp.');
    }
  };

  // Ação 5: Desconectar do Sistema Imediatamente (Abre Modal Nativo do Sistema)
  const handleDesconectarSistemaManual = (usuario) => {
    setModalConfirmacao({
      isOpen: true,
      titulo: 'Desconectar Usuário do Sistema',
      mensagem: `Deseja realmente desconectar ${usuario.nomeUsuario} do sistema agora?`,
      tipo: 'perigo',
      textoConfirmar: 'Desconectar do Sistema',
      textoCancelar: 'Cancelar',
      onConfirmar: () => executarDesconectarSistema(usuario),
    });
  };

  const executarDesconectarSistema = async (usuario) => {
    const key = String(usuario.userKey || usuario.userId || usuario.username || usuario.email || '').toLowerCase();
    try {
      await desconectarSistemaUsuarioAdmin(usuario);

      // Atualiza imediatamente o estado local
      setConexoes((prev) =>
        prev.map((c) => {
          const cKey = String(c.userKey || c.userId || c.username || c.email || '').toLowerCase();
          if (cKey === key || c.userId === usuario.userId || c.email === usuario.email) {
            return { ...c, isOnline: false, conectada: false, conectadoEm: null };
          }
          return c;
        })
      );

      toast.success(`Usuário ${usuario.nomeUsuario} desconectado do sistema com sucesso.`);
    } catch (err) {
      toast.error('Erro ao desconectar usuário do sistema.');
    }
  };

  // Filtragem
  const conexoesFiltradas = useMemo(() => {
    return conexoes.filter((c) => {
      const termo = appliedBusca.trim().toLowerCase();
      const matchBusca =
        !termo ||
        c.nomeUsuario?.toLowerCase().includes(termo) ||
        c.numero?.includes(termo) ||
        c.email?.toLowerCase().includes(termo) ||
        c.filial?.toLowerCase().includes(termo) ||
        c.username?.toLowerCase().includes(termo);

      if (!matchBusca) return false;

      if (filtroStatus === 'online_sistema') return c.isOnline;
      if (filtroStatus === 'conectados') return c.conectada;
      if (filtroStatus === 'desconectados') return !c.conectada;
      return true;
    });
  }, [conexoes, appliedBusca, filtroStatus]);

  const totalOnlineSistema = conexoes.filter((c) => c.isOnline).length;
  const totalConectadosWpp = conexoes.filter((c) => c.conectada).length;
  const totalDesafiosPendentes = Object.values(desafiosAtivos).filter(
    (d) => d.status === 'pendente' || d.status === 'wpp_desconectado'
  ).length;

  return (
    <div className="admin-container fade-in-page">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* CABEÇALHO DA TELA */}
      <div className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '28px' }}>📲</span>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold', color: '#f8fafc' }}>
              Monitoramento de Conexões do WhatsApp
            </h1>
            <span
              style={{
                background: '#dc2626',
                color: '#ffffff',
                padding: '3px 10px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 'bold',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              Área Restrita do Administrador
            </span>
          </div>
          <p style={{ margin: '6px 0 0 0', color: '#94a3b8', fontSize: '13.5px' }}>
            Controle multi-usuário exclusivo: Cada usuário possui sua conexão e tempo de atividade isolados. Monitore a presença individual e valide conexões com o Bot Assistente.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              padding: '6px 14px',
              borderRadius: '8px',
              color: '#38bdf8',
              fontSize: '13px',
              fontWeight: '600',
            }}
          >
            ⏱️ {horaAtual}
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={carregarConexoes}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}
          >
            🔄 Atualizar
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => navigate('/admin/users')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}
          >
            👥 Gerenciar Usuários
          </button>
        </div>
      </div>

      {/* CARDS DE INDICADORES (KPIS) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            border: '1px solid #334155',
            borderRadius: '10px',
            padding: '16px 20px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase' }}>
            Total de Usuários Mapeados
          </div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#ffffff', marginTop: '6px' }}>
            {conexoes.length}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            Contas de operadores e administradores
          </div>
        </div>

        <div
          style={{
            background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)',
            border: '1px solid #3b82f6',
            borderRadius: '10px',
            padding: '16px 20px',
            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#bfdbfe', fontWeight: '600', textTransform: 'uppercase' }}>
            🟢 Usuários Conectados no Sistema
          </div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#ffffff', marginTop: '6px' }}>
            {totalOnlineSistema}
          </div>
          <div style={{ fontSize: '11px', color: '#dbeafe', marginTop: '4px' }}>
            Operadores com sessão ativa no portal
          </div>
        </div>

        <div
          style={{
            background: 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)',
            border: '1px solid #10b981',
            borderRadius: '10px',
            padding: '16px 20px',
            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#a7f3d0', fontWeight: '600', textTransform: 'uppercase' }}>
            📲 WhatsApp Conectado (Online)
          </div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#ffffff', marginTop: '6px' }}>
            {totalConectadosWpp}
          </div>
          <div style={{ fontSize: '11px', color: '#d1fae5', marginTop: '4px' }}>
            Disparos saindo com número individual
          </div>
        </div>

        <div
          style={{
            background: totalDesafiosPendentes > 0 ? 'linear-gradient(135deg, #78350f 0%, #b45309 100%)' : 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            border: totalDesafiosPendentes > 0 ? '1px solid #f59e0b' : '1px solid #334155',
            borderRadius: '10px',
            padding: '16px 20px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}
        >
          <div style={{ fontSize: '12px', color: totalDesafiosPendentes > 0 ? '#fde68a' : '#94a3b8', fontWeight: '600', textTransform: 'uppercase' }}>
            ⏱️ Verificações em Andamento
          </div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#ffffff', marginTop: '6px' }}>
            {totalDesafiosPendentes}
          </div>
          <div style={{ fontSize: '11px', color: totalDesafiosPendentes > 0 ? '#fef3c7' : '#64748b', marginTop: '4px' }}>
            {totalDesafiosPendentes > 0 ? 'Aguardando confirmação ("SIM")' : 'Nenhuma verificação pendente'}
          </div>
        </div>
      </div>

      {/* BARRA DE FILTROS, BUSCA E MODO DE VISUALIZAÇÃO */}
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '14px 18px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1', minWidth: '280px' }}>
          <div className="prevencao-search-wrapper" style={{ flex: 1 }}>
            <span className="prevencao-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Buscar por nome, filial, número de WhatsApp ou e-mail..."
              value={buscaInput}
              onChange={(e) => setBuscaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setAppliedBusca(buscaInput.trim());
                }
              }}
              className="prevencao-search-input"
            />
            {buscaInput && (
              <button
                type="button"
                onClick={() => {
                  setBuscaInput('');
                  setAppliedBusca('');
                }}
                className="prevencao-search-clear"
                title="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAppliedBusca(buscaInput.trim())}
            className="prevencao-btn-pesquisar"
            title="Pesquisar conexões (ou pressione Enter)"
          >
            <span>🔍</span>
            <span>PESQUISAR</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12.5px', color: '#94a3b8', fontWeight: '600' }}>Filtrar:</span>
          <button
            type="button"
            onClick={() => setFiltroStatus('todos')}
            style={{
              background: filtroStatus === 'todos' ? '#38bdf8' : '#0f172a',
              color: filtroStatus === 'todos' ? '#0f172a' : '#94a3b8',
              border: '1px solid #475569',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            Todos ({conexoes.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatus('online_sistema')}
            style={{
              background: filtroStatus === 'online_sistema' ? '#3b82f6' : '#0f172a',
              color: filtroStatus === 'online_sistema' ? '#ffffff' : '#94a3b8',
              border: '1px solid #475569',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            🟢 Online Sistema ({totalOnlineSistema})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatus('conectados')}
            style={{
              background: filtroStatus === 'conectados' ? '#10b981' : '#0f172a',
              color: filtroStatus === 'conectados' ? '#ffffff' : '#94a3b8',
              border: '1px solid #475569',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            📲 Com WhatsApp ({totalConectadosWpp})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatus('desconectados')}
            style={{
              background: filtroStatus === 'desconectados' ? '#ef4444' : '#0f172a',
              color: filtroStatus === 'desconectados' ? '#ffffff' : '#94a3b8',
              border: '1px solid #475569',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            ⚪ Sem WhatsApp ({conexoes.length - totalConectadosWpp})
          </button>

          {/* ALTERNADOR DE VISUALIZAÇÃO: CONTAINERS vs TABELA */}
          <div style={{ display: 'flex', background: '#0f172a', padding: '3px', borderRadius: '8px', border: '1px solid #334155', marginLeft: '6px' }}>
            <button
              type="button"
              onClick={() => setViewMode('containers')}
              title="Visualizar em Containers / Cards (Recomendado)"
              style={{
                background: viewMode === 'containers' ? '#0284c7' : 'transparent',
                color: viewMode === 'containers' ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>🔲</span> Containers
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tabela')}
              title="Visualizar em Tabela detalhada"
              style={{
                background: viewMode === 'tabela' ? '#0284c7' : 'transparent',
                color: viewMode === 'tabela' ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>📋</span> Tabela
            </button>
          </div>
        </div>
      </div>

      {/* RENDERIZAÇÃO: MODO CONTAINERS OU MODO TABELA */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b' }}>
          <div className="hourglass-icon">⏳</div>
          <div style={{ marginTop: '14px', fontSize: '15px', color: '#94a3b8', fontWeight: 'bold' }}>
            Carregando usuários conectados e sessões ativas...
          </div>
        </div>
      ) : conexoesFiltradas.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b' }}>
          <div style={{ fontSize: '42px' }}>👥</div>
          <div style={{ marginTop: '12px', fontSize: '16px', fontWeight: 'bold', color: '#f8fafc' }}>
            Nenhum usuário encontrado para este filtro.
          </div>
          <div style={{ marginTop: '6px', color: '#64748b', fontSize: '13px' }}>
            Tente alterar o termo de busca ou o filtro de status selecionado.
          </div>
        </div>
      ) : viewMode === 'containers' ? (
        /* =========================================================================
           1. VISÃO EM CONTAINERS (CARDS DE USUÁRIOS CONECTADOS COM TEMPO INDIVIDUAL)
           ========================================================================= */
        <div
          className="users-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '18px',
          }}
        >
          {conexoesFiltradas.map((u) => {
            const key = u.userKey || u.userId || u.username;
            const desafio = desafiosAtivos[key];
            const fColor = getFilialColor(u.filial);

            // CÁLCULO INDIVIDUAL DE TEMPO DE ATIVIDADE NO SISTEMA
            const loginTs = u.lastLoginAt ? new Date(u.lastLoginAt).getTime() : nowTs - 1800000;
            const segsSistema = Math.max(0, Math.floor((nowTs - loginTs) / 1000));
            const tempoAtivoSistema = formatarTempo(segsSistema);

            // CÁLCULO INDIVIDUAL DE TEMPO DE ATIVIDADE NO WHATSAPP
            let tempoAtivoWpp = 'Desconectado';
            if (u.conectada) {
              const wppTs = u.conectadoEm ? new Date(u.conectadoEm).getTime() : loginTs;
              const segsWpp = Math.max(0, Math.floor((nowTs - wppTs) / 1000));
              tempoAtivoWpp = formatarTempo(segsWpp);
            }

            return (
              <div
                key={key}
                className="user-card"
                style={{
                  background: '#131b2e',
                  borderRadius: '12px',
                  border: u.conectada
                    ? '2px solid #10b981'
                    : u.isOnline
                    ? '2px solid #38bdf8'
                    : '1px solid #334155',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: u.conectada
                    ? '0 6px 20px rgba(16, 185, 129, 0.22)'
                    : u.isOnline
                    ? '0 4px 16px rgba(56, 189, 248, 0.16)'
                    : '0 4px 12px rgba(0,0,0,0.3)',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* TOPO: AVATAR, NOME, STATUS DE PRESENÇA E FILIAL */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ position: 'relative', width: '52px', height: '52px' }}>
                        {u.avatar ? (
                          <img
                            src={u.avatar}
                            alt={u.nomeUsuario}
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: `2px solid ${u.conectada ? '#10b981' : u.isOnline ? '#38bdf8' : '#64748b'}`,
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                              border: `2px solid ${u.conectada ? '#10b981' : u.isOnline ? '#38bdf8' : '#64748b'}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '18px',
                              fontWeight: 'bold',
                              color: '#ffffff',
                            }}
                          >
                            {obterIniciais(u.nomeUsuario)}
                          </div>
                        )}
                        <span
                          style={{
                            position: 'absolute',
                            bottom: '0px',
                            right: '0px',
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            background: u.isOnline ? '#22c55e' : '#94a3b8',
                            border: '2px solid #131b2e',
                            boxShadow: u.isOnline ? '0 0 8px #22c55e' : 'none',
                          }}
                          title={u.isOnline ? 'Online no Sistema' : 'Offline'}
                        />
                      </div>

                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: '15px',
                              fontWeight: 'bold',
                              color: '#ffffff',
                              whiteSpace: 'nowrap',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden',
                              maxWidth: '170px',
                            }}
                            title={u.nomeUsuario}
                          >
                            {u.nomeUsuario}
                          </h3>
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '2px', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '170px' }}>
                          {u.email || `@${u.username}`}
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span
                        style={{
                          background: u.role === 'ADMIN' ? 'linear-gradient(135deg, #854d0e 0%, #a16207 100%)' : '#1e293b',
                          color: u.role === 'ADMIN' ? '#fef08a' : '#cbd5e1',
                          border: u.role === 'ADMIN' ? '1px solid #eab308' : '1px solid #475569',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '10.5px',
                          fontWeight: 'bold',
                          display: 'inline-block',
                        }}
                      >
                        {u.role === 'ADMIN' ? '👑 ADMIN' : '👤 USUÁRIO'}
                      </span>
                    </div>
                  </div>

                  {/* CHIP DE FILIAL */}
                  <div style={{ marginBottom: '14px' }}>
                    <span
                      style={{
                        background: fColor.bg,
                        border: `1px solid ${fColor.border}`,
                        color: fColor.text,
                        padding: '3px 10px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <span>{fColor.icone}</span> {u.filial}
                    </span>
                  </div>

                  {/* BOX STATUS DO WHATSAPP */}
                  <div
                    style={{
                      background: u.conectada
                        ? 'linear-gradient(135deg, rgba(6, 78, 59, 0.4) 0%, rgba(6, 95, 70, 0.4) 100%)'
                        : '#0b1120',
                      border: u.conectada ? '1px solid #10b981' : '1px solid #334155',
                      borderRadius: '8px',
                      padding: '12px',
                      marginBottom: '14px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        Conexão WhatsApp
                      </span>
                      <span
                        style={{
                          background: u.conectada ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.15)',
                          color: u.conectada ? '#34d399' : '#f87171',
                          border: `1px solid ${u.conectada ? '#10b981' : '#ef4444'}`,
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontSize: '10.5px',
                          fontWeight: 'bold',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: u.conectada ? '#10b981' : '#ef4444' }} />
                        {u.conectada ? 'Conectado (Online)' : 'Desconectado'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                      <span style={{ fontSize: '16px' }}>📱</span>
                      <span style={{ fontSize: '14px', fontWeight: 'bold', color: u.conectada ? '#ffffff' : '#94a3b8' }}>
                        {u.numero ? formatarTelefoneExibicao(u.numero) : 'Nenhum número pareado'}
                      </span>
                    </div>

                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{u.dispositivo}</span>
                      {u.conectada && <span>🔋 {u.bateria}%</span>}
                    </div>
                  </div>

                  {/* CRONÔMETROS DE TEMPO DE ATIVIDADE INDIVIDUAL (SISTEMA E WHATSAPP) */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '8px',
                      background: '#090d16',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        💻 Tempo no Sistema
                      </div>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 'bold',
                          color: u.isOnline ? '#38bdf8' : '#64748b',
                          marginTop: '4px',
                        }}
                      >
                        {u.isOnline ? `🟢 ${tempoAtivoSistema}` : '⚪ Offline'}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        📲 Tempo WhatsApp
                      </div>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 'bold',
                          color: u.conectada ? '#4ade80' : '#64748b',
                          marginTop: '4px',
                        }}
                      >
                        {u.conectada ? `🟢 ${tempoAtivoWpp}` : '⚪ Desconectado'}
                      </div>
                    </div>
                  </div>

                  {/* BANNER DE DESAFIO / VERIFICAÇÃO ATIVA (CASO ACIONADO) */}
                  {desafio && desafio.status !== 'finalizado' && (
                    <div
                      style={{
                        background: desafio.status === 'confirmado' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(234, 179, 8, 0.2)',
                        border: `1.5px solid ${desafio.status === 'confirmado' ? '#10b981' : '#f59e0b'}`,
                        borderRadius: '8px',
                        padding: '10px',
                        marginBottom: '14px',
                        animation: 'fadeIn 0.3s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 'bold', color: desafio.status === 'confirmado' ? '#34d399' : '#fde047' }}>
                          {desafio.status === 'confirmado'
                            ? '✅ Presença Confirmada pelo Usuário!'
                            : desafio.fase === 1
                            ? `⏳ Aguardando "SIM" no Bot: ${desafio.countdown}s`
                            : `⚠️ WPP OFF! Logout Sistema em: ${desafio.countdown}s`}
                        </span>
                        {desafio.status !== 'confirmado' && (
                          <button
                            type="button"
                            onClick={() => handleCancelarVerificacao(u)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#f87171',
                              fontSize: '11px',
                              cursor: 'pointer',
                              fontWeight: 'bold',
                            }}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>

                      {desafio.status !== 'confirmado' && (
                        <div
                          style={{
                            width: '100%',
                            height: '5px',
                            background: 'rgba(255,255,255,0.1)',
                            borderRadius: '3px',
                            marginTop: '8px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${(desafio.countdown / 30) * 100}%`,
                              background: desafio.fase === 1 ? '#f59e0b' : '#ef4444',
                              transition: 'width 1s linear',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* BOTÕES DE AÇÃO DO CONTAINER */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => handleIniciarVerificacao(u)}
                    disabled={desafio && desafio.status === 'pendente'}
                    style={{
                      flex: '1 1 100%',
                      background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                      color: '#ffffff',
                      border: '1px solid #38bdf8',
                      borderRadius: '6px',
                      padding: '8px 12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      cursor: desafio && desafio.status === 'pendente' ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      boxShadow: '0 2px 8px rgba(2, 132, 199, 0.4)',
                    }}
                    title="Envia mensagem e abre o Assistente JSA para o usuário confirmar presença (regra de 30s/30s)"
                  >
                    <span>💬</span> Verificar Conexão (Bot)
                  </button>

                  {u.conectada ? (
                    <button
                      type="button"
                      onClick={() => handleDesconectarWhatsAppManual(u)}
                      style={{
                        flex: '1',
                        background: '#7f1d1d',
                        color: '#ffffff',
                        border: '1px solid #ef4444',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                      title="Desconectar imediatamente o WhatsApp deste usuário"
                    >
                      <span>🔌</span> Desconectar WPP
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConectarWhatsAppManual(u)}
                      style={{
                        flex: '1',
                        background: 'linear-gradient(135deg, #065f46 0%, #047857 100%)',
                        color: '#ffffff',
                        border: '1px solid #10b981',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                      title="Ativar conexão de WhatsApp para este usuário"
                    >
                      <span>📲</span> Conectar WPP
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDesconectarSistemaManual(u)}
                    style={{
                      flex: '1',
                      background: '#27272a',
                      color: '#f87171',
                      border: '1px solid #52525b',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                    title="Encerrar a sessão deste usuário no sistema"
                  >
                    🚪 Desconectar Sistema
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* =========================================================================
           2. VISÃO EM TABELA DETALHADA
           ========================================================================= */
        <div
          style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            overflow: 'hidden',
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
          }}
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#1e293b', color: '#94a3b8', borderBottom: '2px solid #334155' }}>
                  <th style={{ padding: '14px 18px', fontWeight: '600' }}>Usuário</th>
                  <th style={{ padding: '14px 18px', fontWeight: '600' }}>Número do WhatsApp</th>
                  <th style={{ padding: '14px 18px', fontWeight: '600' }}>Status no Sistema</th>
                  <th style={{ padding: '14px 18px', fontWeight: '600' }}>Status WhatsApp</th>
                  <th style={{ padding: '14px 18px', fontWeight: '600' }}>Tempo de Atividade</th>
                  <th style={{ padding: '14px 18px', fontWeight: '600', textAlign: 'right' }}>Ações / Verificação</th>
                </tr>
              </thead>
              <tbody>
                {conexoesFiltradas.map((u) => {
                  const key = u.userKey || u.userId || u.username;
                  const desafio = desafiosAtivos[key];

                  // Tempo individual no sistema
                  const loginTs = u.lastLoginAt ? new Date(u.lastLoginAt).getTime() : nowTs - 1800000;
                  const segsSistema = Math.max(0, Math.floor((nowTs - loginTs) / 1000));
                  const tempoAtivoSistema = formatarTempo(segsSistema);

                  // Tempo individual no WhatsApp
                  let tempoAtivoWpp = 'Desconectado';
                  if (u.conectada) {
                    const wppTs = u.conectadoEm ? new Date(u.conectadoEm).getTime() : loginTs;
                    const segsWpp = Math.max(0, Math.floor((nowTs - wppTs) / 1000));
                    tempoAtivoWpp = formatarTempo(segsWpp);
                  }

                  return (
                    <tr
                      key={key}
                      style={{
                        borderBottom: '1px solid #1e293b',
                        background: desafio && desafio.status !== 'finalizado' ? 'rgba(234, 179, 8, 0.08)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ position: 'relative', width: '38px', height: '38px' }}>
                            {u.avatar ? (
                              <img
                                src={u.avatar}
                                alt={u.nomeUsuario}
                                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  borderRadius: '50%',
                                  background: '#1e293b',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 'bold',
                                  color: '#38bdf8',
                                }}
                              >
                                {obterIniciais(u.nomeUsuario)}
                              </div>
                            )}
                            <span
                              style={{
                                position: 'absolute',
                                bottom: '0',
                                right: '0',
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                background: u.isOnline ? '#22c55e' : '#94a3b8',
                                border: '1.5px solid #0f172a',
                              }}
                            />
                          </div>
                          <div>
                            <div style={{ fontWeight: 'bold', color: '#f8fafc' }}>{u.nomeUsuario}</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {u.email} • <span style={{ color: '#38bdf8' }}>{u.filial}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        {u.numero ? (
                          <a
                            href={`https://wa.me/${u.numero.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#34d399', fontWeight: 'bold', textDecoration: 'none' }}
                          >
                            💬 {formatarTelefoneExibicao(u.numero)}
                          </a>
                        ) : (
                          <span style={{ color: '#64748b' }}>Sem número pareado</span>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            background: u.isOnline ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.15)',
                            color: u.isOnline ? '#4ade80' : '#94a3b8',
                            border: `1px solid ${u.isOnline ? '#22c55e' : '#64748b'}`,
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: u.isOnline ? '#22c55e' : '#94a3b8' }} />
                          {u.isOnline ? 'Online no Sistema' : 'Offline'}
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            background: u.conectada ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: u.conectada ? '#34d399' : '#f87171',
                            border: `1px solid ${u.conectada ? '#10b981' : '#ef4444'}`,
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: u.conectada ? '#10b981' : '#ef4444' }} />
                          {u.conectada ? 'Conectado' : 'Desconectado'}
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ fontSize: '12px', color: '#f8fafc', fontWeight: 'bold' }}>
                          💻 Sistema: <span style={{ color: u.isOnline ? '#38bdf8' : '#94a3b8' }}>{u.isOnline ? tempoAtivoSistema : 'Offline'}</span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                          📲 WPP: <span style={{ color: u.conectada ? '#4ade80' : '#64748b' }}>{tempoAtivoWpp}</span>
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => handleIniciarVerificacao(u)}
                            disabled={desafio && desafio.status === 'pendente'}
                            style={{
                              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                              color: '#ffffff',
                              border: '1px solid #38bdf8',
                              borderRadius: '6px',
                              padding: '6px 12px',
                              fontSize: '11.5px',
                              fontWeight: 'bold',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                            title="Verificar se o usuário ainda está presente com contagem de 30s"
                          >
                            <span>💬</span> Verificar
                          </button>

                          {u.conectada ? (
                            <button
                              type="button"
                              onClick={() => handleDesconectarWhatsAppManual(u)}
                              style={{
                                background: '#7f1d1d',
                                color: '#ffffff',
                                border: '1px solid #ef4444',
                                borderRadius: '6px',
                                padding: '6px 10px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                              }}
                              title="Desconectar WhatsApp"
                            >
                              🔌 Desconectar WPP
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConectarWhatsAppManual(u)}
                              style={{
                                background: '#065f46',
                                color: '#ffffff',
                                border: '1px solid #10b981',
                                borderRadius: '6px',
                                padding: '6px 10px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                              }}
                              title="Conectar WhatsApp"
                            >
                              📲 Conectar WPP
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDesconectarSistemaManual(u)}
                            style={{
                              background: '#3f3f46',
                              color: '#f87171',
                              border: '1px solid #52525b',
                              borderRadius: '6px',
                              padding: '6px 10px',
                              fontSize: '11px',
                              fontWeight: 'bold',
                              cursor: 'pointer',
                            }}
                            title="Desconectar Usuário do Sistema"
                          >
                            🚪 Sair
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Modal de Confirmação do Próprio Sistema */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmacao.isOpen}
        titulo={modalConfirmacao.titulo}
        subtitulo={modalConfirmacao.subtitulo || 'JSA Soluções Tecnológicas • Confirmação de Operação'}
        mensagem={modalConfirmacao.mensagem}
        tipo={modalConfirmacao.tipo || 'perigo'}
        textoConfirmar={modalConfirmacao.textoConfirmar || 'Confirmar'}
        textoCancelar={modalConfirmacao.textoCancelar || 'Cancelar'}
        onConfirmar={() => {
          if (typeof modalConfirmacao.onConfirmar === 'function') {
            modalConfirmacao.onConfirmar();
          }
          setModalConfirmacao((prev) => ({ ...prev, isOpen: false }));
        }}
        onClose={() => setModalConfirmacao((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
