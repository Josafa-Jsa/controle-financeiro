// src/services/systemStatusService.js
import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { SYSTEM_SCREENS } from './permissionService';

const STORAGE_KEY = 'jsa_system_status_cache';

const DEFAULT_STATUS = {
  emManutencao: false,
  tela: '',
  mensagem: '',
  tipo: 'ajuste',
  updatedAt: new Date().toISOString(),
  updatedBy: 'Sistema',
};

/**
 * ==============================================================================
 * CADASTRO OFICIAL DE TELAS DO SISTEMA PARA MANUTENÇÃO (JSA SOLUÇÕES TECNOLÓGICAS)
 * ==============================================================================
 * Contém todas as 23 telas e rotas ativas do sistema.
 * 
 * REGRA DO SISTEMA - NOVAS TELAS:
 * Sempre que criar uma nova tela no sistema, certifique-se de:
 * 1) Cadastrá-la em SYSTEM_SCREENS (permissionService.js) OU aqui em TELAS_SISTEMA_CONFIG_BASE;
 * 2) O sistema realiza AUTO-REGISTRO dinâmico entre SYSTEM_SCREENS e TELAS_SISTEMA_CONFIG,
 *    portanto qualquer nova tela cadastrada aparece automaticamente no modal de manutenção.
 */
export const TELAS_SISTEMA_CONFIG_BASE = [
  {
    nome: 'Dashboard Principal',
    aliases: ['dashboard', 'dashboard principal', 'inicio', 'painel'],
    paths: ['/dashboard'],
    key: 'dashboard',
    icon: '📊',
    descricao: 'Indicadores, gráficos e resumo financeiro',
  },
  {
    nome: 'Atendimento & Chamados',
    aliases: ['chamados', 'atendimento', 'central de chamados', 'atendimento & chamados', 'suporte'],
    paths: ['/chamados'],
    key: 'chamados',
    icon: '🎧',
    descricao: 'Suporte e abertura de chamados técnicos',
  },
  {
    nome: 'Gestão de Contas',
    aliases: ['contas', 'gestao de contas', 'gestão de contas', 'financeiro'],
    paths: ['/contas'],
    key: 'contas',
    icon: '💳',
    descricao: 'Contas a pagar e receber, lançamentos',
  },
  {
    nome: 'Fluxo de Caixa',
    aliases: ['fluxo', 'fluxo de caixa'],
    paths: ['/fluxo'],
    key: 'fluxo',
    icon: '📈',
    descricao: 'Entradas, saídas e projeções financeiras',
  },
  {
    nome: 'Simulador de Créditos',
    aliases: ['simulador', 'simulador de creditos', 'simulador de créditos'],
    paths: ['/simulador'],
    key: 'simulador',
    icon: '🧮',
    descricao: 'Simulação de taxas, parcelas e juros',
  },
  {
    nome: 'Notas Fiscais',
    aliases: ['notas', 'notas fiscais', 'nfe', 'nf-e', 'notas fiscais (nf-e)'],
    paths: ['/notas'],
    key: 'notas',
    icon: '📑',
    descricao: 'Emissão, consulta e upload de NF-e',
  },
  {
    nome: 'Controle de Notas',
    aliases: ['controle-notas', 'controle de notas', 'controle de nota', 'controle notas', 'painel notas'],
    paths: ['/controle-notas', '/controle-de-notas'],
    key: 'controle-notas',
    icon: '📋',
    descricao: 'Registro, conferência e entrega de notas recebidas',
  },
  {
    nome: 'Ordens de Serviço',
    aliases: ['ordem-servico', 'ordens', 'os', 'ordem de servico', 'ordem de serviço', 'ordens de serviço', 'ordens de servico'],
    paths: ['/ordem-servico', '/ordens'],
    key: 'ordem-servico',
    icon: '🛠️',
    descricao: 'Abertura, acompanhamento e fechamento de O.S',
  },
  {
    nome: 'Gestão de Contratos',
    aliases: ['contratos', 'gestao de contratos', 'gestão de contratos'],
    paths: ['/contratos'],
    key: 'contratos',
    icon: '📝',
    descricao: 'Contratos gerais e clientes',
  },
  {
    nome: 'Contrato Internet / Provedor',
    aliases: ['contrato-internet', 'internet', 'provedor', 'contrato internet'],
    paths: ['/contrato-internet'],
    key: 'contrato-internet',
    icon: '🌐',
    descricao: 'Planos e contratos de internet',
  },
  {
    nome: 'Controle de Estoque',
    aliases: ['estoque', 'controle de estoque'],
    paths: ['/estoque'],
    key: 'estoque',
    icon: '📦',
    descricao: 'Produtos, itens e movimentações',
  },
  {
    nome: 'Consulta de Produtos (QR Code)',
    aliases: [
      'consulta de produtos',
      'consulta de produto',
      'consulta-produtos',
      'consulta produtos',
      'leitor-produtos',
      'leitor de qr code',
      'leitor qr code',
      'leitor qrcode',
      'produtos qr',
      'consulta qr',
      'qr code',
    ],
    paths: ['/consulta-produtos'],
    key: 'consulta-produtos',
    icon: '📷',
    descricao: 'Leitura de QR Code com câmera para consulta rápida de produtos',
  },
  {
    nome: 'Combustível & Herbicidas (Venenos)',
    aliases: ['combustivel', 'combustível', 'herbicidas', 'venenos', 'abastecimento', 'combustivel-herbicidas', 'combustível & herbicidas'],
    paths: ['/combustivel', '/combustivel-herbicidas'],
    key: 'combustivel',
    icon: '⛽',
    descricao: 'Controle de tanques em pilha, frotas e defensivos/venenos agrícolas',
  },
  {
    nome: 'Pecuária (Campo / Curral)',
    aliases: ['pecuaria', 'pecuária', 'gado', 'curral', 'peao', 'peão', 'pecuaria campo curral', 'pecuária (campo / curral)'],
    paths: ['/pecuaria'],
    key: 'pecuaria',
    icon: '🐄',
    descricao: 'Tela do Peão: contagem de gado por pasto, transferências, pesagem, vacinas, enfermaria e mortes',
  },
  {
    nome: 'Venda (PDV)',
    aliases: ['vendas', 'pdv', 'venda', 'venda (pdv)', 'balcao', 'balcão', 'ponto de venda'],
    paths: ['/vendas', '/pdv'],
    key: 'vendas',
    icon: '🛒',
    descricao: 'Ponto de Venda, orçamentos, vendas diretas e emissão',
  },
  {
    nome: 'Prevenção de Perdas',
    aliases: ['prevencao', 'prevenção', 'prevencao de perdas', 'prevenção de perdas'],
    paths: ['/prevencao'],
    key: 'prevencao',
    icon: '🛡️',
    descricao: 'Registro e gestão de ocorrências e segurança',
  },
  {
    nome: 'Controle de Uniformes',
    aliases: ['uniformes', 'painel uniformes', 'controle de uniformes'],
    paths: ['/uniformes'],
    key: 'uniformes',
    icon: '👔',
    descricao: 'Estoque de uniformes novos e usados por departamento',
  },
  {
    nome: 'Gestão de Agendamento',
    aliases: ['agendamento', 'agendamentos', 'gestao de agendamento', 'gestão de agendamento', 'agenda'],
    paths: ['/agendamento'],
    key: 'agendamento',
    icon: '📅',
    descricao: 'Agendamento de visitas técnicas, manutenções e atendimentos',
  },
  {
    nome: 'Salão de Beleza & Estética',
    aliases: ['salao-beleza', 'salao de beleza', 'salão de beleza', 'salao', 'salão', 'beleza', 'estetica', 'estética', 'salao de beleza & estética', 'salao de beleza & estetica', 'beleza & estética', 'estetica e beleza'],
    paths: ['/salao-beleza', '/salao'],
    key: 'salao-beleza',
    icon: '✂️',
    descricao: 'Agendamentos autônomos por IA via WhatsApp, controle de serviços, colaboradores e pagamentos PIX',
  },
  {
    nome: 'JSA-AGRO (Gestão Agrícola)',
    aliases: ['jsa-agro', 'jsa agro', 'agro', 'agricultura', 'gestao agricola', 'gestão agrícola'],
    paths: ['/jsa-agro', '/agro'],
    key: 'jsa-agro',
    icon: '🚜',
    descricao: 'Gestão agrícola completa: georreferenciamento, solo, safra, campo, colheita, silos e controladoria',
  },
  {
    nome: 'Recursos Humanos',
    aliases: ['recursos-humanos', 'recursos humanos', 'rh', 'gestao de pessoas', 'gestão de pessoas', 'colaboradores', 'admissao'],
    paths: ['/recursos-humanos', '/rh', '/admissao'],
    key: 'recursos-humanos',
    icon: '👥',
    descricao: 'Gestão de colaboradores, setores, cargos, ponto e admissão digital',
  },
  {
    nome: 'Central WhatsApp & Bot',
    aliases: ['whatsapp', 'central whatsapp', 'whatsapp bot', 'bot de atendimento', 'whatsapp central', 'central de whatsapp'],
    paths: ['/whatsapp'],
    key: 'whatsapp',
    icon: '💬',
    descricao: 'Central de atendimento, conversas e disparos oficiais de WhatsApp',
  },
  {
    nome: 'Painel Administrativo',
    aliases: ['admin', 'painel administrativo', 'usuarios', 'admin users', 'gerenciamento de usuarios', 'usuarios do sistema'],
    paths: ['/admin/users'],
    key: 'admin',
    icon: '⚙️',
    descricao: 'Gestão de usuários, permissões e configurações',
  },
  {
    nome: 'Conexões WhatsApp (Admin)',
    aliases: ['whatsapp-conexoes', 'conexoes whatsapp', 'conexoes whatsapp (admin)', 'admin whatsapp', 'whatsapp admin'],
    paths: ['/admin/whatsapp-conexoes', '/admin/whatsapp-users'],
    key: 'whatsapp-conexoes',
    icon: '📲',
    descricao: 'Monitoramento de instâncias, QR Codes e status de conexões de WhatsApp dos usuários',
  },
  {
    nome: 'Logs do Sistema (Auditoria)',
    aliases: ['logs', 'log', 'logs do sistema', 'auditoria', 'logs de auditoria'],
    paths: ['/admin/log'],
    key: 'logs',
    icon: '📜',
    descricao: 'Histórico de auditoria, eventos e registros de ações dos usuários no sistema',
  },
];

/**
 * Lista consolidada e dinâmica de todas as telas do sistema para manutenção.
 * Auto-registra qualquer nova tela adicionada em SYSTEM_SCREENS, assegurando que
 * telas recém-criadas apareçam no painel de manutenção automaticamente!
 */
export const TELAS_SISTEMA_CONFIG = (() => {
  const list = [...TELAS_SISTEMA_CONFIG_BASE];
  if (Array.isArray(SYSTEM_SCREENS)) {
    SYSTEM_SCREENS.forEach((screen) => {
      const jaExiste = list.some(
        (item) =>
          item.key === screen.key ||
          item.nome.toLowerCase() === (screen.label || '').toLowerCase() ||
          (screen.path && (item.paths || []).includes(screen.path))
      );
      if (!jaExiste) {
        list.push({
          nome: screen.label || screen.key,
          aliases: [screen.key, (screen.label || '').toLowerCase()].filter(Boolean),
          paths: screen.path ? [screen.path] : [`/${screen.key}`],
          key: screen.key,
          icon: screen.icon || '📌',
          descricao: screen.desc || `Módulo ${screen.label || screen.key}`,
        });
      }
    });
  }
  return list;
})();

/**
 * Permite registrar programaticamente uma nova tela para manutenção em tempo de execução
 */
export function registrarNovaTelaManutencao(novaTela) {
  if (!novaTela || !novaTela.key) return;
  const jaExiste = TELAS_SISTEMA_CONFIG.some(
    (t) => t.key === novaTela.key || t.nome.toLowerCase() === (novaTela.nome || novaTela.label || '').toLowerCase()
  );
  if (!jaExiste) {
    TELAS_SISTEMA_CONFIG.push({
      nome: novaTela.nome || novaTela.label || novaTela.key,
      aliases: novaTela.aliases || [novaTela.key, (novaTela.nome || novaTela.label || '').toLowerCase()],
      paths: novaTela.paths || (novaTela.path ? [novaTela.path] : [`/${novaTela.key}`]),
      key: novaTela.key,
      icon: novaTela.icon || '📌',
      descricao: novaTela.descricao || novaTela.desc || '',
    });
  }
}

/**
 * Resolve qualquer termo ou nome de tela para sua configuração canônica em TELAS_SISTEMA_CONFIG
 */
export function resolveTelaConfig(termo) {
  if (!termo || typeof termo !== 'string') return null;
  const t = termo.trim().toLowerCase();
  if (!t) return null;

  // 1. Match exato com nome, key ou aliases
  for (const c of TELAS_SISTEMA_CONFIG) {
    if (c.nome.toLowerCase() === t) return c;
    if (c.key.toLowerCase() === t) return c;
    if ((c.aliases || []).some((a) => a.toLowerCase() === t)) return c;
  }

  // 2. Match por inclusão do nome completo (ex: "tela controle de estoque" inclui "controle de estoque")
  for (const c of TELAS_SISTEMA_CONFIG) {
    if (t.includes(c.nome.toLowerCase())) return c;
  }

  // 3. Match por aliases específicos (sem colisão cruzada)
  for (const c of TELAS_SISTEMA_CONFIG) {
    for (const a of (c.aliases || [])) {
      const aLower = a.toLowerCase();
      if (aLower.length >= 4 && t.includes(aLower)) {
        if (c.key === 'notas' && t.includes('controle')) continue;
        if (c.key === 'controle-notas' && (t.includes('estoque') || t.includes('uniforme'))) continue;
        if (c.key === 'contratos' && t.includes('internet')) continue;
        if (c.key === 'whatsapp' && (t.includes('conexoes') || t.includes('conexões') || t.includes('users'))) continue;
        if (c.key === 'admin' && (t.includes('conexoes') || t.includes('conexões') || t.includes('log') || t.includes('whatsapp'))) continue;
        return c;
      }
    }
  }

  return null;
}

/**
 * Checa se o status ativo corresponde à manutenção geral de todas as telas
 */
export function isManutencaoGeral(status) {
  if (!status || !status.emManutencao) return false;
  const tela = String(status.tela || '').toLowerCase().trim();
  return (
    tela.includes('geral') ||
    tela.includes('todas as telas') ||
    tela.includes('multiplas') ||
    tela.includes('múltiplas') ||
    tela.includes('sistema todo') ||
    tela.includes('todo o sistema') ||
    tela.includes('todas') ||
    tela === '*'
  );
}

/**
 * Verifica se uma rota/tela está em modo de manutenção ativa
 * Retorna os detalhes da manutenção ou null se liberada
 */
export function verificarManutencaoTela(pathname, status) {
  if (!status || !status.emManutencao) return null;
  const telaConfigurada = String(status.tela || '').trim();
  if (!telaConfigurada) return null;

  // 1. Manutenção Geral do Sistema (bloqueia todas as telas)
  if (isManutencaoGeral(status)) {
    return {
      nomeTela: 'Sistema em Manutenção em Múltiplas Telas!',
      emManutencao: true,
      mensagem: status.mensagem || 'O sistema está passando por uma manutenção geral programada em todas as telas.',
      icon: '🛠️',
      isGeral: true,
    };
  }

  // 2. Normaliza o pathname atual
  const pathClean = String(pathname || '').toLowerCase().split('?')[0].replace(/\/$/, '') || '/';

  // Não bloqueia páginas de autenticação para manutenções de telas individuais
  if (
    pathClean.startsWith('/login') ||
    pathClean.startsWith('/register') ||
    pathClean.startsWith('/forgot') ||
    pathClean.startsWith('/reset-password') ||
    pathClean.startsWith('/completar-cadastro')
  ) {
    return null;
  }

  // Se o pathname for a raiz '/', trata como Dashboard
  const pathParaChecar = pathClean === '' || pathClean === '/' ? '/dashboard' : pathClean;

  // Localiza a configuração da tela correspondente ao pathname exato
  const configDaTela = TELAS_SISTEMA_CONFIG.find((t) =>
    t.paths.some((p) => pathParaChecar === p || pathParaChecar.startsWith(p + '/'))
  );

  if (!configDaTela) return null;

  // Lista de nomes/chaves selecionadas pelo admin no modal de status
  const listaSelecionadas = telaConfigurada
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  // Mapeia cada item da lista para sua chave canônica
  const chavesEmManutencao = new Set();
  listaSelecionadas.forEach((sel) => {
    const resolved = resolveTelaConfig(sel);
    if (resolved) {
      chavesEmManutencao.add(resolved.key);
    } else {
      const selNorm = sel.toLowerCase();
      if (selNorm === configDaTela.key || selNorm === configDaTela.nome.toLowerCase()) {
        chavesEmManutencao.add(configDaTela.key);
      }
    }
  });

  if (chavesEmManutencao.has(configDaTela.key)) {
    return {
      nomeTela: configDaTela.nome,
      emManutencao: true,
      mensagem: status.mensagem || '',
      icon: configDaTela.icon,
    };
  }

  return null;
}

const STATUS_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutos

export function limparStatusLocalManutencao() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    const reset = { ...DEFAULT_STATUS, cachedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reset));
    localStorage.setItem('system_status_updated_event', JSON.stringify({ payload: reset, timestamp: Date.now() }));
    window.dispatchEvent(new CustomEvent('system_status_updated', { detail: reset }));
    return reset;
  } catch {
    return DEFAULT_STATUS;
  }
}

export function obterStatusLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATUS;
    const parsed = JSON.parse(raw);

    // Se o status em cache diz estar em manutenção, apenas expira se tiver timestamp e for superior a 6 horas
    if (parsed.emManutencao) {
      const cachedAt = Number(parsed.cachedAt) || 0;
      const MAX_LOCAL_CACHE_MS = 6 * 60 * 60 * 1000; // 6 horas
      if (cachedAt > 0 && Date.now() - cachedAt > MAX_LOCAL_CACHE_MS) {
        console.warn('[SystemStatus Service] Cache de manutenção local muito antigo (>6h).');
        return DEFAULT_STATUS;
      }
    }
    return parsed;
  } catch {
    return DEFAULT_STATUS;
  }
}

export async function obterStatusSistema() {
  try {
    const res = await api.get('/system-status');
    if (res && res.data) {
      const data = { ...res.data, cachedAt: Date.now() };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {}
      return data;
    }
  } catch (err) {
    console.warn('[SystemStatus Service] Falha ao consultar backend:', err.message);
    const local = obterStatusLocal();
    return local;
  }
  return obterStatusLocal();
}

export async function salvarStatusSistema(novoStatus, nomeUsuario = 'Administrador') {
  const agora = Date.now();
  const payload = {
    emManutencao: Boolean(novoStatus.emManutencao),
    tela: novoStatus.tela ? String(novoStatus.tela).trim() : '',
    mensagem: novoStatus.mensagem ? String(novoStatus.mensagem).trim() : '',
    tipo: novoStatus.tipo || 'ajuste',
    updatedAt: new Date().toISOString(),
    updatedBy: nomeUsuario,
    cachedAt: agora,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    localStorage.setItem('system_status_updated_event', JSON.stringify({ payload, timestamp: agora }));
    window.dispatchEvent(new CustomEvent('system_status_updated', { detail: payload }));
  } catch {}

  try {
    const res = await api.post('/system-status', payload);
    if (res && res.data && res.data.status) {
      const statusFinal = { ...res.data.status, cachedAt: Date.now() };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(statusFinal));
      } catch {}
      return statusFinal;
    }
  } catch (err) {
    console.warn('[SystemStatus Service] Erro ao salvar no backend:', err.message);
  }

  return payload;
}

/**
 * Hook React que escuta alterações de status do sistema em tempo real
 */
export function useSystemStatus() {
  const [status, setStatus] = useState(obterStatusLocal);

  useEffect(() => {
    // 1. Busca status atualizado do backend imediatamente
    obterStatusSistema().then((res) => {
      if (res) setStatus(res);
    });

    // 2. Escuta eventos locais e entre abas
    const handleStatusUpdate = (e) => {
      if (e.detail) {
        setStatus(e.detail);
      } else {
        setStatus(obterStatusLocal());
      }
    };

    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === 'system_status_updated_event') {
        setStatus(obterStatusLocal());
      }
    };

    window.addEventListener('system_status_updated', handleStatusUpdate);
    window.addEventListener('storage', handleStorage);

    // 3. Polling a cada 5 segundos para sincronizar computadores na rede / abas diferentes
    const interval = setInterval(() => {
      obterStatusSistema().then((res) => {
        if (res) setStatus(res);
      });
    }, 5000);

    return () => {
      window.removeEventListener('system_status_updated', handleStatusUpdate);
      window.removeEventListener('storage', handleStorage);
      clearInterval(interval);
    };
  }, []);

  return status;
}
