// src/services/permissionService.js
/**
 * Serviço centralizado de Telas e Permissões do Sistema JSA Gestão Financeira.
 * Garante validação estrita de acessos a rotas e elementos visuais de navegação.
 * Regra: Um usuário SÓ pode acessar ou visualizar telas explicitamente liberadas em suas permissões.
 * 
 * =========================================================================================
 * REGRA CRÍTICA PARA CRIAÇÃO DE NOVAS TELAS:
 * Sempre que criar uma nova tela no sistema:
 * 1) Adicione-a neste array SYSTEM_SCREENS;
 * 2) O sistema de manutenção (TELAS_SISTEMA_CONFIG em systemStatusService.js) realiza
 *    AUTO-REGISTRO dinâmico de qualquer nova tela adicionada aqui, incluindo-a imediatamente
 *    no modal de "Controle de Status & Manutenção do Sistema" para bloqueio/ajustes técnicos.
 * =========================================================================================
 */

export const SYSTEM_SCREENS = [
  { key: "dashboard", label: "Dashboard Principal", icon: "📊", path: "/dashboard", desc: "Indicadores, gráficos e resumo financeiro", isFixed: false },
  { key: "chamados", label: "Atendimento & Chamados", icon: "🎧", path: "/chamados", desc: "Suporte e abertura de chamados técnicos", isFixed: true },
  { key: "contas", label: "Gestão de Contas", icon: "💳", path: "/contas", desc: "Contas a pagar e receber, lançamentos", isFixed: false },
  { key: "fluxo", label: "Fluxo de Caixa", icon: "📈", path: "/fluxo", desc: "Entradas, saídas e projeções financeiras", isFixed: false },
  { key: "simulador", label: "Simulador de Créditos", icon: "🧮", path: "/simulador", desc: "Simulação de taxas, parcelas e juros", isFixed: false },
  { key: "notas", label: "Notas Fiscais (NF-e)", icon: "📑", path: "/notas", desc: "Emissão, consulta e upload de NF-e", isFixed: false },
  { key: "controle-notas", label: "Controle de Notas", icon: "📋", path: "/controle-notas", desc: "Registro, conferência e entrega de notas recebidas", isFixed: false },
  { key: "ordem-servico", label: "Ordem de Serviço (O.S)", icon: "🛠️", path: "/ordem-servico", desc: "Abertura, acompanhamento e fechamento de O.S", isFixed: false },
  { key: "contratos", label: "Gestão de Contratos", icon: "📝", path: "/contratos", desc: "Contratos gerais e clientes", isFixed: false },
  { key: "contrato-internet", label: "Contrato Internet / Provedor", icon: "🌐", path: "/contrato-internet", desc: "Planos e contratos de internet", isFixed: false },
  { key: "estoque", label: "Controle de Estoque", icon: "📦", path: "/estoque", desc: "Produtos, itens e movimentações", isFixed: false },
  { key: "vendas", label: "Venda (PDV)", icon: "🛒", path: "/vendas", desc: "Ponto de Venda, orçamentos e emissão", isFixed: false },
  { key: "prevencao", label: "Prevenção de Perdas", icon: "🛡️", path: "/prevencao", desc: "Registro e gestão de ocorrências e segurança", isFixed: false },
  { key: "uniformes", label: "Controle de Uniformes", icon: "👔", path: "/uniformes", desc: "Estoque de uniformes novos e usados por departamento", isFixed: false },
  { key: "agendamento", label: "Gestão de Agendamento", icon: "📅", path: "/agendamento", desc: "Agendamento de visitas técnicas, manutenções e atendimentos", isFixed: false },
  { key: "recursos-humanos", label: "Recursos Humanos", icon: "👥", path: "/recursos-humanos", desc: "Gestão de colaboradores, setores, cargos e funções", isFixed: false },
  { key: "whatsapp", label: "Central WhatsApp & Bot", icon: "💬", path: "/whatsapp", desc: "Central de atendimento, conversas e disparos oficiais de WhatsApp", isFixed: false },
  { key: "consulta-produtos", label: "Consulta de Produtos (QR Code)", icon: "📷", path: "/consulta-produtos", desc: "Leitura de QR Code com câmera para consulta rápida de produtos", isFixed: false },
  { key: "combustivel", label: "Combustível & Herbicidas", icon: "⛽", path: "/combustivel", desc: "Controle de tanques, frotas e defensivos/venenos", isFixed: false },
  { key: "pecuaria", label: "Pecuária (Campo / Curral)", icon: "🐄", path: "/pecuaria", desc: "Tela do Peão: contagem de gado, pastos, pesagem, vacinas, enfermaria e baixas", isFixed: false },
  { key: "jsa-agro", label: "JSA-AGRO (Gestão Agrícola)", icon: "🚜", path: "/jsa-agro", desc: "Gestão agrícola completa: georreferenciamento, solo, safra, campo, colheita, silos e controladoria", isFixed: false },
  { key: "bloco-notas", label: "Bloco de Notas", icon: "🗒️", path: "/bloco-notas", desc: "Anotações rápidas com cores de gravidade, edição, exclusão e compartilhamento", isFixed: false },
  { key: "salao-beleza", label: "Salão de Beleza", icon: "✂️", path: "/salao-beleza", desc: "Agendamentos autônomos por IA via WhatsApp, controle de serviços e dashboard personalizado", isFixed: false },
];

export const FIXED_SCREEN_KEYS = ["chamados"];
export const BLOQUEIO_PAGAMENTO_KEY = "__BLOQUEIO_PAGAMENTO__";

export const isUsuarioBloqueadoPorPagamento = (user) => {
  if (!user) return false;
  const role = String(user.role || "").trim().toUpperCase();
  if (role === "ADMIN") return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.includes(BLOQUEIO_PAGAMENTO_KEY);
};

/**
 * Normaliza apelidos, rótulos com espaços, acentos e chaves para a chave canônica correspondente.
 */
export const normalizePermissionKey = (key) => {
  if (!key || typeof key !== "string") return "";
  const k = key.trim().toLowerCase();

  // Mapeamento direto de nomes, rótulos e sinônimos para chaves oficiais
  if (k === "dashboard" || k === "dashboard principal" || k === "inicio" || k === "início" || k === "painel") return "dashboard";
  if (k === "chamados" || k === "atendimento" || k === "atendimentos" || k === "atendimento & chamados" || k === "atendimentos / chamados" || k === "central de chamados" || k === "suporte") return "chamados";
  if (k === "contas" || k === "gestao de contas" || k === "gestão de contas" || k === "financeiro") return "contas";
  if (k === "fluxo" || k === "fluxo de caixa") return "fluxo";
  if (k === "simulador" || k === "simulador de creditos" || k === "simulador de créditos") return "simulador";
  if (k === "notas" || k === "notas fiscais" || k === "notas fiscais (nf-e)" || k === "nota fiscal" || k === "nfe" || k === "nf-e") return "notas";
  if (k === "controle-notas" || k === "controle de notas" || k === "controle de nota" || k === "controle notas" || k === "painel notas" || k === "controle-de-notas") return "controle-notas";
  if (k === "ordem-servico" || k === "ordem de servico" || k === "ordem de serviço" || k === "ordem de serviços (o.s)" || k === "ordens de serviço" || k === "ordens de servico" || k === "ordens" || k === "os") return "ordem-servico";
  if (k === "contratos" || k === "gestao de contratos" || k === "gestão de contratos") return "contratos";
  if (k === "contrato-internet" || k === "contrato internet" || k === "contrato internet / provedor" || k === "internet" || k === "provedor") return "contrato-internet";
  if (k === "estoque" || k === "controle de estoque" || k === "gestão de estoque" || k === "gestao de estoque") return "estoque";
  if (k === "consulta-produtos" || k === "consulta de produtos" || k === "consulta de produtos (qr)" || k === "consulta de produtos (qr code)" || k === "consulta produtos" || k === "leitor-produtos" || k === "leitor qrcode" || k === "leitor de qr code" || k === "leitor de produtos") return "consulta-produtos";
  if (k === "combustivel" || k === "combustível" || k === "combustivel & herbicidas" || k === "combustível & herbicidas" || k === "combustivel-herbicidas" || k === "abastecimento" || k === "herbicidas" || k === "venenos") return "combustivel";
  if (k === "pecuaria-gestor") return "pecuaria-gestor";
  if (k === "pecuaria-peao") return "pecuaria-peao";
  if (k === "pecuaria" || k === "pecuária" || k === "gado" || k === "curral" || k === "peao" || k === "peão" || k === "pecuaria (campo / curral)" || k === "pecuária (campo / curral)") return "pecuaria";
  if (k === "jsa-agro" || k === "jsa agro" || k === "agro" || k === "agricultura" || k === "gestao agricola" || k === "gestão agrícola" || k === "jsa-agro (gestão agrícola)" || k === "jsa-agro (gestao agricola)") return "jsa-agro";
  if (k === "bloco-notas" || k === "bloco de notas" || k === "bloco-de-notas" || k === "anotacoes" || k === "anotações" || k === "notas rapidas" || k === "notas rápidas") return "bloco-notas";
  if (k === "vendas" || k === "venda" || k === "venda (pdv)" || k === "pdv" || k === "ponto de venda" || k === "balcao" || k === "balcão") return "vendas";
  if (k === "prevencao" || k === "prevenção" || k === "prevencao de perdas" || k === "prevenção de perdas") return "prevencao";
  if (k === "uniformes" || k === "uniforme" || k === "controle de uniformes" || k === "controle-uniformes" || k === "painel uniformes") return "uniformes";
  if (k === "agendamento" || k === "agendamentos" || k === "gestao de agendamento" || k === "gestão de agendamento" || k === "agenda") return "agendamento";
  if (k === "salao-beleza" || k === "salao de beleza" || k === "salão de beleza" || k === "salao" || k === "salão" || k === "beleza" || k === "estetica" || k === "estética" || k === "salao-de-beleza" || k === "beleza & estética" || k === "estetica e beleza") return "salao-beleza";
  if (k === "recursos-humanos" || k === "recursos humanos" || k === "rh" || k === "gestao de pessoas" || k === "gestão de pessoas" || k === "colaboradores" || k === "admissao" || k === "admissão") return "recursos-humanos";
  if (k === "whatsapp" || k === "central whatsapp" || k === "central whatsapp & bot" || k === "whatsapp bot" || k === "bot de atendimento" || k === "whatsapp central" || k === "whatsapp-central" || k === "zap") return "whatsapp";
  if (k === "admin" || k === "usuarios" || k === "painel administrativo" || k === "admin users" || k === "gerenciamento de usuarios" || k === "gerenciamento de usuários") return "admin";
  if (k === "whatsapp-conexoes" || k === "conexoes whatsapp" || k === "conexões whatsapp" || k === "admin whatsapp") return "whatsapp-conexoes";
  if (k === "logs" || k === "log" || k === "logs do sistema" || k === "auditoria") return "logs";

  return k.replace(/\s+/g, "-");
};

/**
 * Validação rigorosa de permissão de tela.
 * Retorna true se e somente se o usuário tiver acesso à tela solicitada.
 */
export function canUserAccessScreen(userOrPermissions, requiredPermission, isAdminAccount = false) {
  if (isAdminAccount) return true;

  const reqClean = String(requiredPermission || "").toLowerCase().trim();
  if (!reqClean) return true;

  const reqNorm = normalizePermissionKey(reqClean);

  // Atendimento & Chamados é fixa e padrão para todos os colaboradores
  if (reqNorm === "chamados") {
    return true;
  }

  // Telas administrativas restritas
  if (reqNorm === "usuarios" || reqNorm === "logs" || reqNorm === "admin" || reqNorm === "whatsapp-conexoes") {
    return Boolean(isAdminAccount);
  }

  let perms = [];
  if (Array.isArray(userOrPermissions)) {
    perms = userOrPermissions;
  } else if (userOrPermissions && typeof userOrPermissions === "object") {
    const email = String(userOrPermissions.email || "").toLowerCase().trim();
    if (
      userOrPermissions.role === "admin" ||
      userOrPermissions.role === "ADMIN" ||
      email === "jsa@jsa.com" ||
      email === "josafa.santos.jss@gmail.com" ||
      userOrPermissions.name === "JSA Admin"
    ) {
      return true;
    }
    perms = Array.isArray(userOrPermissions.permissions)
      ? userOrPermissions.permissions
      : (Array.isArray(userOrPermissions.permissoes) ? userOrPermissions.permissoes : []);
  }

  // Curinga total de administrador
  if (perms.some((p) => p === "*" || String(p).toLowerCase().trim() === "admin")) {
    return true;
  }

  // Normaliza todas as permissões do usuário
  const normalizedUserPerms = perms.map((p) => normalizePermissionKey(p));

  // Para usuários vinculados ao JSA-AGRO, a tela de Combustível só fica disponível
  // se o tópico "Almoxarifado e Combustível" (ou Modo Gestor JSA-AGRO) estiver selecionado.
  if (reqNorm === "combustivel" && normalizedUserPerms.includes("jsa-agro")) {
    const rawLower = perms.map((p) => String(p || "").trim().toLowerCase());
    const temTopicoComb =
      rawLower.includes("agro-topico:almoxarifado_combustivel") ||
      rawLower.includes("jsa-agro-gestor");
    if (!temTopicoComb) {
      return false;
    }
  }

  // Validação estrita: O acesso SÓ é liberado se a tela requerida estiver contida
  return normalizedUserPerms.includes(reqNorm);
}

/**
 * Sincroniza permissões do usuário ativo garantindo que a sessão autenticada (MySQL)
 * seja a autoridade primária, atualizando o cache de localStorage sem sobrescrever
 * permissões válidas do usuário com dados defasados.
 */
export function syncUserPermissionsWithLocal(user) {
  if (!user) return [];

  // Se o usuário for ADMIN master, sempre tem acesso total
  const email = String(user.email || "").toLowerCase().trim();
  if (
    user.role === "admin" ||
    user.role === "ADMIN" ||
    email === "jsa@jsa.com" ||
    email === "josafa.santos.jss@gmail.com" ||
    user.name === "JSA Admin"
  ) {
    return ["*"];
  }

  let perms = Array.isArray(user.permissions) && user.permissions.length > 0
    ? [...user.permissions]
    : (Array.isArray(user.permissoes) && user.permissoes.length > 0 ? [...user.permissoes] : []);

  // Normaliza o array de permissões ativo
  perms = Array.from(new Set(perms.map(normalizePermissionKey).filter(Boolean)));

  try {
    const rawUsers = JSON.parse(localStorage.getItem("users") || "[]");
    const userClean = String(user.username || "").toLowerCase().trim();
    const matchedIdx = rawUsers.findIndex((u) =>
      (user.id && String(u?.id) === String(user.id)) ||
      (email && String(u?.email || "").toLowerCase().trim() === email) ||
      (userClean && String(u?.username || "").toLowerCase().trim() === userClean)
    );

    // Se o usuário tem permissões ativas válidas da sua sessão/MySQL:
    // ATUALIZA o cache de localStorage para manter sincronizado com o banco de dados
    if (perms.length > 0) {
      if (matchedIdx >= 0) {
        const cachedPerms = rawUsers[matchedIdx].permissions || [];
        const hasDiff =
          cachedPerms.length !== perms.length ||
          cachedPerms.some((p) => !perms.includes(normalizePermissionKey(p)));
        if (hasDiff) {
          rawUsers[matchedIdx] = {
            ...rawUsers[matchedIdx],
            permissions: perms,
            filial: user.filial || rawUsers[matchedIdx].filial,
          };
          localStorage.setItem("users", JSON.stringify(rawUsers));
          localStorage.setItem("auth_users", JSON.stringify(rawUsers));
        }
      }
    } else if (matchedIdx >= 0 && Array.isArray(rawUsers[matchedIdx].permissions) && rawUsers[matchedIdx].permissions.length > 0) {
      // APENAS se o usuário não tinha nenhuma permissão na sessão, recorre ao cache local
      perms = Array.from(new Set(rawUsers[matchedIdx].permissions.map(normalizePermissionKey).filter(Boolean)));
      user.permissions = perms;
      try {
        localStorage.setItem("user", JSON.stringify(user));
        localStorage.setItem("auth_user", JSON.stringify(user));
        localStorage.setItem("currentUser", JSON.stringify(user));
      } catch {}
    }
  } catch {}

  // Garante que 'chamados' esteja sempre presente
  if (!perms.includes("chamados")) {
    perms.push("chamados");
  }

  return perms;
}
