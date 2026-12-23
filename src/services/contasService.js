// src/services/contasService.js
import { toast } from "react-toastify";
import { logEvent } from "../utils/logger";
import { parseToBackendFloat } from "../utils/numberUtils";
import { api } from "../api/client";
import { getCurrentUser, getUser, isAdmin } from "../auth/auth";

const STORAGE_KEY = "contas";
const DELETED_KEY = "contas_deleted_ids";
const ADMIN_EMAILS_ALIAS = ["jsa@jsa.com", "jsa.admin@gmail.com", "josafa.santos.jss@gmail.com"];
const REFERENCIAS_FATURA_ADMIN = ["FATURA_USUARIO_ESPELHO", "FATURA_ADMIN_RECEBER", "FATURA_ADMIN_MANUAL"];

export function isFaturaSysLegadaNaoAutorizada(c) {
  if (!c) return false;
  const desc = String(c.descricao || "").trim();
  if (!desc.startsWith("SYS_Liberação e Manutenção")) return false;
  const ref = String(c.referenciaTipo || c.referencia_tipo || "").trim();
  return !REFERENCIAS_FATURA_ADMIN.includes(ref);
}

function _obterEmailsUsuario(u) {
  const email = String(u?.email || "").trim().toLowerCase();
  if (u?.isUserAdmin || ADMIN_EMAILS_ALIAS.includes(email)) {
    return Array.from(new Set([...ADMIN_EMAILS_ALIAS, ...(email ? [email] : [])]));
  }
  return email ? [email] : [];
}

export function getDeletedContasIds() {
  try {
    const raw = localStorage.getItem(DELETED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

export function registerDeletedContaId(id) {
  try {
    const s = getDeletedContasIds();
    s.add(String(id));
    const arr = Array.from(s).slice(-500);
    localStorage.setItem(DELETED_KEY, JSON.stringify(arr));
  } catch (e) {
    console.warn("Erro ao registrar ID deletado:", e);
  }
}

export function unregisterDeletedContaId(id) {
  try {
    const s = getDeletedContasIds();
    if (s.has(String(id))) {
      s.delete(String(id));
      const arr = Array.from(s);
      localStorage.setItem(DELETED_KEY, JSON.stringify(arr));
    }
  } catch (e) {
    console.warn("Erro ao desregistrar ID deletado:", e);
  }
}

function _resolveUser(provided = null) {
  const curUser = provided || getCurrentUser() || (typeof getUser === "function" ? getUser() : null) || {};
  const emailLogado = String(
    curUser.email ||
    curUser.user_email ||
    localStorage.getItem("usuario_email") ||
    ""
  ).trim().toLowerCase();

  const idLogado = String(
    curUser.id ||
    curUser.userId ||
    localStorage.getItem("usuario_id") ||
    ""
  ).trim();

  const usernameLogado = String(
    curUser.username ||
    localStorage.getItem("usuario_login") ||
    ""
  ).trim().toLowerCase();

  const isAdminUser =
    isAdmin(curUser) ||
    curUser.role === "ADMIN" ||
    curUser.role === "admin";

  return { email: emailLogado, id: idLogado, username: usernameLogado, isUserAdmin: isAdminUser };
}

// Filtra uma lista de contas estritamente para o usuário atualmente logado (cada conta aparece somente na tela do seu dono)
function filtrarParaUsuarioAtual(contas = [], customUser = null) {
  const u = _resolveUser(customUser);
  const emailsPermitidos = _obterEmailsUsuario(u);
  if (emailsPermitidos.length === 0 && !u.id) return [];

  return (contas || []).filter((c) => {
    // Bloqueia/remove qualquer fatura SYS_Liberação e Manutenção antiga que não tenha sido gerada explicitamente pelo ADMIN
    if (isFaturaSysLegadaNaoAutorizada(c)) return false;

    const cEmail = String(c.userEmail || c.user_email || "").trim().toLowerCase();
    const cId = String(c.userId || c.user_id || "").trim();
    const cUsername = String(c.username || "").trim().toLowerCase();

    // 1. Se possui e-mail associado, compara estritamente com o e-mail (ou aliases oficiais do Admin) do usuário logado
    if (cEmail) {
      return emailsPermitidos.includes(cEmail);
    }

    // 2. Se não possui e-mail, compara com o ID do usuário logado
    if (cId && u.id && cId === u.id) return true;

    // 3. Se não possui e-mail nem ID, compara com o username do usuário logado
    if (cUsername && u.username && cUsername === u.username) return true;

    // Não pertence a este usuário: não exibe
    return false;
  });
}

// Sincroniza ativamente com o servidor (isolamento estrito por usuário: cada conta aparece somente no seu usuário)
export async function sincronizarContasDoServidor(customUser = null) {
  const u = _resolveUser(customUser);
  try {
    const params = {
      userEmail: u.email,
      user_email: u.email,
      userId: u.id,
      user_id: u.id,
    };

    const resp = await api.get("/contas", {
      params,
      headers: {
        "x-user-email": u.email,
        "x-user-id": u.id,
        "x-user-role": u.isUserAdmin ? "ADMIN" : "USER",
      },
    });

    let serverContas = Array.isArray(resp.data) ? [...resp.data] : null;

    // Garantia de compatibilidade para Admin: mescla também contas gravadas sob o alias canônico 'jsa@jsa.com'
    if (serverContas && (u.isUserAdmin || ADMIN_EMAILS_ALIAS.includes(u.email)) && u.email !== "jsa@jsa.com") {
      try {
        const respAlias = await api.get("/contas", {
          params: { userEmail: "jsa@jsa.com", user_email: "jsa@jsa.com" },
          headers: { "x-user-email": "jsa@jsa.com" },
        });
        if (Array.isArray(respAlias.data) && respAlias.data.length > 0) {
          const vistos = new Set(serverContas.map((c) => String(c.id)));
          respAlias.data.forEach((c) => {
            if (!vistos.has(String(c.id))) {
              vistos.add(String(c.id));
              serverContas.push(c);
            }
          });
        }
      } catch (_) {}
    }

    if (Array.isArray(serverContas)) {
      const localContas = safeRead();
      const deletedIds = getDeletedContasIds();

      const mapa = new Map();

      // Mescla contas preservando baixas locais e valores calculados mais recentes
      for (const sc of serverContas) {
        if (sc && sc.id != null && !deletedIds.has(String(sc.id)) && !isFaturaSysLegadaNaoAutorizada(sc)) {
          const lc = localContas.find((l) => String(l.id) === String(sc.id));
          const isSysOuEditadaServidor =
            sc.descricao === "SYS_Liberação e Manutenção" ||
            sc.referenciaTipo === "FATURA_USUARIO_ESPELHO" ||
            sc.referenciaTipo === "FATURA_ADMIN_RECEBER" ||
            sc.editada === true;

          if (lc && !isSysOuEditadaServidor) {
            const baixasLocais = Array.isArray(lc.baixas) ? lc.baixas : [];
            const baixasServer = Array.isArray(sc.baixas) ? sc.baixas : [];
            const baixasFinal = baixasLocais.length >= baixasServer.length ? baixasLocais : baixasServer;
            const somaB = baixasFinal.reduce((acc, b) => acc + (Number(b.valor) || 0), 0);
            const valOrig = Number(lc.valorOriginal || sc.valorOriginal || 0) || Math.max(Number(lc.valor || 0) + somaB, Number(sc.valor || 0));
            const saldoFinal = round2(Math.max(0, valOrig - somaB));

            mapa.set(String(sc.id), {
              ...sc,
              ...lc,
              baixas: baixasFinal,
              valorOriginal: valOrig,
              valor: saldoFinal,
              status: saldoFinal <= 0.005 ? "Pago" : (lc.status || sc.status || "Pendente"),
            });
          } else {
            const baixasServer = Array.isArray(sc.baixas) ? sc.baixas : [];
            const somaB = baixasServer.reduce((acc, b) => acc + (Number(b.valor) || 0), 0);
            const valOrig = Number(sc.valorOriginal || 0) || Number(sc.valor || 0) + somaB;
            const saldoFinal = round2(Math.max(0, valOrig - somaB));
            mapa.set(String(sc.id), {
              ...(lc || {}),
              ...sc,
              baixas: baixasServer,
              valorOriginal: valOrig,
              valor: saldoFinal,
              status: sc.status || (saldoFinal <= 0.005 ? "Pago" : "Pendente"),
            });
          }
        }
      }

      // Adiciona contas locais caso ainda não existam no servidor (e não tenham sido deletadas)
      for (const lc of localContas) {
        if (lc && lc.id != null && !deletedIds.has(String(lc.id)) && !mapa.has(String(lc.id))) {
          // Nunca ressuscita faturas SYS (antigas ou canceladas pelo Admin no servidor)
          if (
            isFaturaSysLegadaNaoAutorizada(lc) ||
            String(lc.descricao || "").startsWith("SYS_Liberação e Manutenção") ||
            lc.referenciaTipo === "FATURA_USUARIO_ESPELHO" ||
            lc.referenciaTipo === "FATURA_ADMIN_RECEBER"
          ) {
            continue;
          }
          // Se não for admin, não mescla nem envia contas de outro usuário para o servidor
          if (!u.isUserAdmin) {
            const lcEmail = String(lc.userEmail || lc.user_email || "").trim().toLowerCase();
            const lcId = String(lc.userId || lc.user_id || "").trim();
            const lcUsername = String(lc.username || "").trim().toLowerCase();
            const belongsToCurUser =
              (lcEmail && u.email && lcEmail === u.email) ||
              (lcId && u.id && lcId === u.id) ||
              (lcUsername && u.username && lcUsername === u.username);

            if (!belongsToCurUser) {
              continue;
            }
          }
          mapa.set(String(lc.id), lc);
          api.post("/contas", lc).catch(() => {});
        }
      }

      let listaMesclada = Array.from(mapa.values());

      // Assegura código de 6 dígitos em todas
      const codigosSet = new Set();
      listaMesclada = listaMesclada.map((c) => {
        let cod = c.codigo || c.codigoConta;
        if (!cod || String(cod).length !== 6 || codigosSet.has(String(cod))) {
          cod = gerarCodigoAleatorio6Digitos(listaMesclada);
        }
        codigosSet.add(String(cod));
        return {
          ...c,
          codigo: String(cod),
          codigoConta: String(cod),
        };
      });

      listaMesclada.sort((a, b) => {
        const da = new Date(a.vencimento).getTime();
        const db = new Date(b.vencimento).getTime();
        return da - db;
      });

      // Salva no storage local
      safeWrite(listaMesclada);

      // Retorna estritamente as contas pertencentes ao usuário logado
      return filtrarParaUsuarioAtual(listaMesclada, u);
    }
  } catch (e) {
    console.warn("[contasService] Modo offline / aviso ao sincronizar:", e.message);
  }
  return listarContas(u);
}

/* ================= Helpers internos ================= */
export function sanitizarDescricaoConta(desc) {
  if (!desc || typeof desc !== "string") return "";
  const str = desc.trim();

  // Caso: "NF 51260830584450000130550010001102881855 - AUTO POSTO RODOCAR"
  const matchChave = str.match(/^(NF|NFE)\s*(\d{20,})\s*(?:-\s*(.*))?$/i);
  if (matchChave) {
    const chave = matchChave[2];
    const resto = (matchChave[3] || "").trim();
    let numNota = "";
    if (chave.length === 44) {
      const nNF = chave.slice(25, 34);
      numNota = String(Number(nNF) || chave.slice(-6));
    } else {
      numNota = chave.slice(-6);
    }
    return resto ? `NF ${numNota} - ${resto}` : `NF ${numNota}`;
  }

  return str;
}

function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    const deletedIds = getDeletedContasIds();
    return arr
      .filter((c) => c && c.id != null && !deletedIds.has(String(c.id)))
      .map((c) => ({
        ...c,
        descricao: sanitizarDescricaoConta(c.descricao),
      }));
  } catch (e) {
    console.error("[contasService] JSON parse falhou:", e);
    return [];
  }
}

function safeWrite(lista) {
  const listaSanitizada = (lista || []).map((c) => ({
    ...c,
    descricao: sanitizarDescricaoConta(c.descricao),
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(listaSanitizada));
}

export function generateUniqueContaId(lista = []) {
  const existingIds = new Set((lista || []).map((c) => String(c?.id)).filter(Boolean));
  const deletedIds = getDeletedContasIds();
  let newId = Date.now();
  while (existingIds.has(String(newId)) || deletedIds.has(String(newId))) {
    newId += Math.floor(Math.random() * 100) + 1;
  }
  unregisterDeletedContaId(newId);
  return newId;
}

function generateId(lista) {
  return generateUniqueContaId(lista);
}

function round2(n) {
  return parseToBackendFloat(n);
}

export function gerarCodigoAleatorio6Digitos(lista = []) {
  const codigosExistentes = new Set(
    lista.map((c) => String(c?.codigo || c?.codigoConta || "")).filter(Boolean)
  );
  let codigo = "";
  let tentativas = 0;
  do {
    codigo = String(Math.floor(100000 + Math.random() * 900000));
    tentativas++;
  } while (codigosExistentes.has(codigo) && tentativas < 1000);
  return codigo;
}

function normalizeConta(c, lista = [], customUser = null) {
  const u = _resolveUser(customUser);
  const hojeISO = new Date().toISOString().slice(0, 10);
  const valorNumerico = parseToBackendFloat(c.valor);
  
  // Histórico de baixas com valores decimais puros
  const baixasNormalizadas = Array.isArray(c.baixas)
    ? c.baixas.map((b) => ({
        valor: parseToBackendFloat(b.valor),
        data: b.data
          ? new Date(b.data).toISOString()
          : new Date().toISOString(),
        obs: String(b.obs || ""),
      }))
    : [];

  const somaBaixas = round2(
    baixasNormalizadas.reduce(
      (acc, b) => acc + (Number(b.valor) || 0),
      0
    )
  );

  const valorOriginalNumerico =
    c.valorOriginal != null && Number(c.valorOriginal) >= valorNumerico
      ? parseToBackendFloat(c.valorOriginal)
      : round2(valorNumerico + somaBaixas);

  // O saldo restante atualizado da conta
  const saldoRestante = round2(Math.max(0, valorOriginalNumerico - somaBaixas));
  const valorFinal = somaBaixas > 0 ? saldoRestante : valorNumerico;
  const statusFinal =
    somaBaixas > 0 && saldoRestante <= 0.005
      ? "Pago"
      : c.status === "Pago"
      ? "Pago"
      : c.status === "Em Análise"
      ? "Em Análise"
      : c.status === "Aguardando Validação"
      ? "Aguardando Validação"
      : "Pendente";

  const codigoExistente =
    c.codigo ||
    c.codigoConta ||
    (c.id ? String(c.id).slice(-6).padStart(6, "0") : null) ||
    gerarCodigoAleatorio6Digitos(lista);

  const userEmail = (c.userEmail || c.user_email || u.email || "").trim().toLowerCase();
  const userId = String(c.userId || c.user_id || u.id || "").trim();

  return {
    id: c.id ?? null,
    codigo: String(codigoExistente),
    codigoConta: String(codigoExistente),
    userEmail: String(userEmail).toLowerCase(),
    userId: String(userId),
    tipo: c.tipo === "Receber" ? "Receber" : "Pagar",
    descricao: sanitizarDescricaoConta(c.descricao),
    observacao: String(c.observacao || "").trim(),
    valor: valorFinal,
    valorOriginal: valorOriginalNumerico,
    vencimento: c.vencimento
      ? new Date(c.vencimento).toISOString().slice(0, 10)
      : hojeISO,
    status: statusFinal,
    editada: Boolean(c.editada),
    referenciaTipo: c.referenciaTipo || (c.origem === "Nota Fiscal" ? "nota" : null),
    referenciaId: c.referenciaId || (c.notaFiscalId ? String(c.notaFiscalId) : null),
    origem: c.origem || (c.referenciaTipo === "nota" ? "Nota Fiscal" : null),
    notaFiscalId: c.notaFiscalId || (c.referenciaTipo === "nota" ? c.referenciaId : null),
    cliente: c.cliente || null,
    filial: c.filial || null,
    createdAt: c.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    baixas: baixasNormalizadas,
  };
}

// Diff simples para logs de atualização
function changedFields(before = {}, after = {}) {
  const keys = [
    "codigo",
    "tipo",
    "descricao",
    "observacao",
    "valor",
    "valorOriginal",
    "vencimento",
    "status",
    "referenciaTipo",
    "referenciaId",
    "baixas",
  ];
  const diff = {};
  for (const k of keys) {
    const a = before[k];
    const b = after[k];
    // comparação simples; para objetos/arrays usa JSON
    const same =
      typeof a === "object" || typeof b === "object"
        ? JSON.stringify(a) === JSON.stringify(b)
        : a === b;
    if (!same) diff[k] = { from: a, to: b };
  }
  return diff;
}

/* ================= API ================= */
export function listarContas() {
  try {
    let contas = safeRead();
    let alterouCodigos = false;

    // Assegura código aleatório de 6 dígitos em todas as contas (A Pagar e A Receber)
    const codigosExistentes = new Set();
    contas = contas.map((c) => {
      let cod = c.codigo || c.codigoConta;
      if (!cod || String(cod).length !== 6 || codigosExistentes.has(String(cod))) {
        cod = gerarCodigoAleatorio6Digitos(contas);
        alterouCodigos = true;
      }
      codigosExistentes.add(String(cod));
      return {
        ...c,
        codigo: String(cod),
        codigoConta: String(cod),
      };
    });

    if (alterouCodigos) {
      safeWrite(contas);
    }

    contas.sort((a, b) => {
      const da = new Date(a.vencimento).getTime();
      const db = new Date(b.vencimento).getTime();
      return da - db;
    });

    // Retorna estritamente as contas pertencentes ao usuário logado
    return filtrarParaUsuarioAtual(contas);
  } catch (error) {
    console.error("Erro ao listar contas:", error);
    toast.error("Erro ao carregar contas.");
    return [];
  }
}

export function obterContaPorId(id) {
  const contas = safeRead();
  return contas.find((c) => String(c.id) === String(id)) || null;
}

export function buscarPorReferencia(referenciaTipo, referenciaId) {
  const contas = safeRead();
  return contas.filter(
    (c) =>
      String(c.referenciaTipo || "") === String(referenciaTipo || "") &&
      String(c.referenciaId || "") === String(referenciaId || "")
  );
}

export function salvarConta(novaConta, options = { silencioso: false }) {
  try {
    const contas = safeRead();
    const contaNorm = normalizeConta({ ...novaConta, id: null }, contas);
    contaNorm.id = novaConta.id ? Number(novaConta.id) : generateUniqueContaId(contas);
    unregisterDeletedContaId(contaNorm.id);
    contas.push(contaNorm);
    safeWrite(contas);
    if (!options?.silencioso) {
      toast.success(`Conta "${contaNorm.descricao}" cadastrada com sucesso!`);
    }

    // Persiste no banco de dados via API
    api.post("/contas", contaNorm).catch((e) =>
      console.warn("Aviso ao persistir conta no banco via API:", e.message)
    );

    // LOG: criação
    logEvent({
      type: "contas",
      title: "Conta criada",
      details: {
        id: contaNorm.id,
        tipo: contaNorm.tipo,
        descricao: contaNorm.descricao,
        valor: contaNorm.valor,
        vencimento: contaNorm.vencimento,
        status: contaNorm.status,
        referenciaTipo: contaNorm.referenciaTipo || "",
        referenciaId: contaNorm.referenciaId || "",
      },
    });

    return contaNorm;
  } catch (error) {
    console.error("Erro ao salvar conta:", error);
    toast.error("Erro ao salvar conta.");
    logEvent({
      type: "contas",
      title: "Erro ao criar conta",
      details: { erro: String(error?.message || error) },
    });
    return null;
  }
}

// Salva um lote de contas de forma atômica e resiliente (ex: Enviar Notas para Contas)
export async function salvarContasEmLote(novasContas = []) {
  if (!Array.isArray(novasContas) || novasContas.length === 0) return [];
  try {
    const contas = safeRead();
    const contasCriadas = [];
    const codigosExistentes = new Set(
      contas.map((c) => String(c?.codigo || c?.codigoConta || "")).filter(Boolean)
    );

    for (let i = 0; i < novasContas.length; i++) {
      const item = novasContas[i];
      const contaNorm = normalizeConta({ ...item, id: null }, contas);
      const novoId = item.id ? Number(item.id) : generateUniqueContaId([...contas, ...contasCriadas]);
      contaNorm.id = novoId;
      unregisterDeletedContaId(novoId);

      let cod = contaNorm.codigo || contaNorm.codigoConta;
      if (!cod || String(cod).length !== 6 || codigosExistentes.has(String(cod))) {
        cod = gerarCodigoAleatorio6Digitos([...contas, ...contasCriadas]);
      }
      codigosExistentes.add(String(cod));
      contaNorm.codigo = String(cod);
      contaNorm.codigoConta = String(cod);

      contas.push(contaNorm);
      contasCriadas.push(contaNorm);
    }

    safeWrite(contas);

    // Persiste no banco de dados via API e aguarda para assegurar sincronia imediata
    try {
      await Promise.all(
        contasCriadas.map((c) =>
          api.post("/contas", c).catch((e) =>
            console.warn("Aviso ao persistir conta em lote no banco via API:", e.message)
          )
        )
      );
    } catch (e) {
      console.warn("Aviso na persistência em lote via API:", e);
    }

    return contasCriadas;
  } catch (error) {
    console.error("Erro ao salvar contas em lote:", error);
    return [];
  }
}

// Propaga alterações ou cancelamentos entre a conta A Receber do Admin e a conta A Pagar do Usuário
async function sincronizarContaEspelho(conta, acao = "atualizar") {
  try {
    if (!conta) return;
    const refTipo = String(conta.referenciaTipo || conta.referencia_tipo || "").trim();
    const refId = String(conta.referenciaId || conta.referencia_id || "").trim();
    if (!refId) return;

    const isEspelhoAdmin = refTipo === "FATURA_ADMIN_RECEBER";
    const isEspelhoUsuario = refTipo === "FATURA_USUARIO_ESPELHO";
    if (!isEspelhoAdmin && !isEspelhoUsuario) return;

    if (acao === "excluir") {
      if (isEspelhoAdmin) {
        await api.delete(`/contas/${refId}`, { headers: { "x-user-email": "" } }).catch(() => {});
      }
      return;
    }

    // Extrai o e-mail do usuário alvo da observação (se presente) para preservar o dono na API
    let targetEmail = "";
    if (isEspelhoAdmin) {
      const m = String(conta.observacao || "").match(/\(([^()@\s]+@[^()@\s]+)\)/);
      if (m && m[1]) targetEmail = m[1].trim().toLowerCase();
    } else if (isEspelhoUsuario) {
      targetEmail = "jsa@jsa.com";
    }

    const payloadEspelho = {
      valor: Number(conta.valor ?? 0),
      vencimento: conta.vencimento ? String(conta.vencimento).slice(0, 10) : undefined,
      status: conta.status || "Pendente",
      dataPagamento: conta.dataPagamento ? String(conta.dataPagamento).slice(0, 10) : null,
      editada: true,
      ...(Array.isArray(conta.baixas) ? { baixas: conta.baixas } : {}),
      ...(targetEmail ? { userEmail: targetEmail } : {}),
    };

    await api
      .put(`/contas/${refId}`, payloadEspelho, {
        headers: { "x-user-email": targetEmail || "" },
      })
      .catch((e) => console.warn("Aviso ao sincronizar conta espelho:", e.message));
  } catch (err) {
    console.warn("Aviso em sincronizarContaEspelho:", err);
  }
}

export function atualizarConta(contaAtualizada, maybeData) {
  try {
    let contaObj = contaAtualizada;
    if (typeof contaAtualizada !== "object" || contaAtualizada === null) {
      contaObj = { ...(maybeData || {}), id: contaAtualizada };
    }

    const contas = safeRead();
    if (!contaObj || contaObj.id == null) {
      throw new Error("Conta sem id para atualizar.");
    }

    const idx = contas.findIndex(
      (c) => String(c.id) === String(contaObj.id)
    );
    if (idx === -1) throw new Error("Conta não encontrada para atualização.");

    const before = { ...contas[idx] };
    const merged = normalizeConta({
      ...contas[idx],
      ...contaObj,
      id: contas[idx].id, // preserva id
      createdAt: contas[idx].createdAt || new Date().toISOString(),
    });

    contas[idx] = merged;
    safeWrite(contas);
    toast.info(`Conta "${merged.descricao}" atualizada com sucesso!`);

    // Persiste atualização no banco de dados via API
    api.put(`/contas/${merged.id}`, merged).catch((e) =>
      console.warn("Aviso ao atualizar conta no banco via API:", e.message)
    );

    // Se for fatura espelhada (Admin A Receber <-> Usuário A Pagar), propaga a alteração
    sincronizarContaEspelho(merged, "atualizar");

    // LOG: atualização (com diff)
    logEvent({
      type: "contas",
      title: "Conta atualizada",
      details: {
        id: merged.id,
        changes: changedFields(before, merged),
      },
    });

    return merged;
  } catch (error) {
    console.error("Erro ao atualizar conta:", error);
    toast.error("Erro ao atualizar conta.");
    logEvent({
      type: "contas",
      title: "Erro ao atualizar conta",
      details: {
        id: contaAtualizada?.id,
        erro: String(error?.message || error),
      },
    });
    return null;
  }
}

// Marcar como Pago
export function marcarComoPago(id, dataPagamento = new Date()) {
  try {
    const contas = safeRead();
    const idx = contas.findIndex((c) => String(c.id) === String(id));
    if (idx === -1) throw new Error("Conta não encontrada.");

    // salva SOMENTE a data (YYYY-MM-DD) para evitar timezone/NaN
    const d = new Date(dataPagamento);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const isoDateOnly = `${yyyy}-${mm}-${dd}`;

    contas[idx] = {
      ...contas[idx],
      status: "Pago",
      dataPagamento: isoDateOnly,
      updatedAt: new Date().toISOString(),
    };
    safeWrite(contas);

    // Persiste atualização no banco de dados via API
    api.put(`/contas/${id}`, contas[idx]).catch((e) =>
      console.warn("Aviso ao marcar conta como paga via API:", e.message)
    );

    sincronizarContaEspelho(contas[idx], "atualizar");

    toast.success(`Conta "${contas[idx].descricao}" marcada como paga!`);
    return contas[idx];
  } catch (error) {
    console.error("Erro ao marcar como pago:", error);
    toast.error("Erro ao marcar como pago.");
    return null;
  }
}

export async function excluirConta(id) {
  try {
    // 1. Registra no tombstone para que nenhuma sincronização restaure
    registerDeletedContaId(id);

    // 2. Remove imediatamente do localStorage
    const contas = safeRead();
    const contaAntes = contas.find((c) => String(c.id) === String(id));
    const filtradas = contas.filter((conta) => String(conta.id) !== String(id));
    safeWrite(filtradas);

    // 3. Aguarda confirmação de exclusão no servidor antes de prosseguir
    try {
      await api.delete(`/contas/${id}`);
    } catch (e) {
      console.warn("Aviso ao excluir conta no banco via API:", e.message);
    }

    // Se o Admin excluiu/cancelou a conta A Receber espelhada, cancela também a conta A Pagar do usuário
    if (contaAntes) {
      await sincronizarContaEspelho(contaAntes, "excluir");
    }

    // LOG: exclusão
    logEvent({
      type: "contas",
      title: "Conta excluída",
      details: {
        id,
        descricao: contaAntes?.descricao || "",
        valor: contaAntes?.valor ?? null,
        vencimento: contaAntes?.vencimento || "",
        status: contaAntes?.status || "",
      },
    });

    return true;
  } catch (error) {
    console.error("Erro ao excluir conta:", error);
    toast.error("Erro ao excluir conta.");
    logEvent({
      type: "contas",
      title: "Erro ao excluir conta",
      details: { id, erro: String(error?.message || error) },
    });
    return false;
  }
}

export function excluirTodasContas(motivo = "Exclusão em massa solicitada via Chatbot", user = null) {
  try {
    const contas = safeRead();
    const total = contas.length;
    for (const c of contas) {
      if (c.id) registerDeletedContaId(c.id);
    }
    safeWrite([]);
    toast.warn(`🗑️ Todas as ${total} contas foram excluídas!`);

    api.delete("/contas/todos").catch(() => {});

    logEvent({
      type: "contas",
      title: "Exclusão em massa de contas",
      details: {
        total,
        motivo,
        usuario: user?.name || user?.email || "Admin",
      },
    });

    return total;
  } catch (error) {
    console.error("Erro ao excluir todas as contas:", error);
    toast.error("Erro ao excluir contas.");
    return false;
  }
}

/**
 * Baixa parcial por ID.
 * - Abate do saldo pendente (calculado a partir de valorOriginal - sum(baixas)) e registra em `baixas`.
 * - Se zerar (saldoRestante <= 0.005), marca como Pago.
 * - Permite múltiplos pagamentos / recebimentos parciais sucessivos até zerar o valor total.
 */
export function registrarBaixaParcialPorId(arg1, arg2) {
  try {
    let id, valorPago, obs;
    if (typeof arg1 === "object" && arg1 !== null) {
      id = arg1.id;
      valorPago = arg1.valorPago ?? arg1.valor;
      obs = arg1.obs ?? arg1.observacao ?? "";
    } else {
      id = arg1;
      valorPago = arg2?.valorPago ?? arg2?.valor;
      obs = arg2?.obs ?? arg2?.observacao ?? "";
    }

    const pago = Number(valorPago);
    if (!Number.isFinite(pago) || pago <= 0) return { aplicado: false };

    const contas = safeRead();
    const idx = contas.findIndex((c) => String(c.id) === String(id));
    if (idx === -1) return { aplicado: false };

    const conta = normalizeConta(contas[idx]);
    if (String(conta.status) === "Pago") return { aplicado: false };

    const totalBaixadoAntes = (conta.baixas || []).reduce(
      (acc, b) => acc + (Number(b.valor) || 0),
      0
    );
    const valorOriginal = round2(
      Number(conta.valorOriginal) > Number(conta.valor)
        ? Number(conta.valorOriginal)
        : Number(conta.valor || 0) + totalBaixadoAntes
    );
    const saldoPendenteAntes = round2(Math.max(0, valorOriginal - totalBaixadoAntes));

    if (saldoPendenteAntes <= 0) {
      return { aplicado: false };
    }

    const abatimento = round2(Math.min(pago, saldoPendenteAntes));
    const totalBaixadoDepois = round2(totalBaixadoAntes + abatimento);
    const saldoRestante = round2(Math.max(0, valorOriginal - totalBaixadoDepois));
    const zerado = saldoRestante <= 0.005;

    // Registra nova baixa no histórico
    const novasBaixas = [
      ...(conta.baixas || []),
      { valor: abatimento, data: new Date().toISOString(), obs },
    ];

    const contaAtualizada = {
      ...conta,
      baixas: novasBaixas,
      valorOriginal: valorOriginal,
      valor: saldoRestante,
      status: zerado ? "Pago" : "Pendente",
      dataPagamento: zerado ? new Date().toISOString().slice(0, 10) : conta.dataPagamento,
      updatedAt: new Date().toISOString(),
    };

    contas[idx] = contaAtualizada;
    safeWrite(contas);

    // Persiste atualização no banco de dados via API
    api.put(`/contas/${contaAtualizada.id}`, contaAtualizada).catch((e) =>
      console.warn("Aviso ao registrar baixa parcial via API:", e.message)
    );

    sincronizarContaEspelho(contaAtualizada, "atualizar");

    if (zerado) {
      toast.success(
        `🎉 Baixa de R$ ${abatimento.toFixed(2)} aplicada! Conta "${conta.descricao}" quitada com sucesso (R$ 0,00 restante).`
      );
    } else {
      toast.info(
        `✓ Baixa parcial de R$ ${abatimento.toFixed(2)} registrada na conta "${conta.descricao}"! Saldo restante: R$ ${saldoRestante.toFixed(2)}.`
      );
    }

    // LOG: baixa parcial
    logEvent({
      type: "contas",
      title: zerado ? "Conta Totalmente Baixada / Quitada" : "Baixa Parcial Registrada",
      details: {
        id,
        valorPago: abatimento,
        saldoAnterior: saldoPendenteAntes,
        saldoAtual: Math.max(0, saldoRestante),
        zerado,
        obs,
      },
    });

    return {
      aplicado: true,
      contaId: conta.id,
      saldoAnterior: saldoPendenteAntes,
      saldoAtual: Math.max(0, saldoRestante),
      zerado,
    };
  } catch (e) {
    console.error("Erro na baixa por ID:", e);
    toast.error("Erro ao registrar baixa parcial.");
    logEvent({
      type: "contas",
      title: "Erro na baixa parcial",
      details: { id, valorPago, erro: String(e?.message || e) },
    });
    return { aplicado: false };
  }
}

/**
 * Busca uma conta específica pelo código de 6 dígitos ou ID
 */
export function buscarContaPorCodigo(codigoOuId) {
  if (!codigoOuId) return null;
  const contas = safeRead();
  const termo = String(codigoOuId).trim();
  return (
    contas.find(
      (c) =>
        String(c.codigo || c.codigoConta) === termo ||
        String(c.id) === termo
    ) || null
  );
}

/**
 * Aplica confirmação de pagamento Total ou Parcial direcionado à conta pelo Código de 6 dígitos ou ID
 */
export async function aplicarPagamentoConta({
  identificador,
  tipoPagamento = "total",
  valorPago,
  observacao = "",
  dataPagamento = new Date().toISOString().slice(0, 10),
}) {
  try {
    const contas = safeRead();
    const termo = String(identificador || "").trim();
    const idx = contas.findIndex(
      (c) =>
        String(c.codigo || c.codigoConta) === termo ||
        String(c.id) === termo
    );

    if (idx === -1) {
      toast.error(`Conta com código #${termo} não foi encontrada.`);
      return { sucesso: false, erro: "Conta não encontrada" };
    }

    const conta = normalizeConta(contas[idx]);
    const totalBaixadoAntes = (conta.baixas || []).reduce(
      (acc, b) => acc + (Number(b.valor) || 0),
      0
    );
    const valorOriginal = round2(
      Number(conta.valorOriginal) > Number(conta.valor)
        ? Number(conta.valorOriginal)
        : Number(conta.valor || 0) + totalBaixadoAntes
    );
    const saldoPendenteAntes = round2(Math.max(0, valorOriginal - totalBaixadoAntes));

    let valorAplicado = 0;
    if (tipoPagamento === "total" || Number(valorPago) >= saldoPendenteAntes) {
      valorAplicado = saldoPendenteAntes;
    } else {
      valorAplicado = round2(Math.min(Number(valorPago), saldoPendenteAntes));
    }

    if (valorAplicado <= 0) {
      toast.warn("Informe um valor válido maior que zero para o pagamento.");
      return { sucesso: false, erro: "Valor inválido" };
    }

    const novaBaixa = {
      valor: valorAplicado,
      data: dataPagamento
        ? new Date(dataPagamento).toISOString()
        : new Date().toISOString(),
      obs:
        observacao ||
        (tipoPagamento === "total"
          ? "Pagamento Total (Quitação)"
          : "Pagamento Parcial"),
    };

    const novasBaixas = [...(conta.baixas || []), novaBaixa];
    const totalBaixadoDepois = round2(totalBaixadoAntes + valorAplicado);
    const saldoRestante = round2(Math.max(0, valorOriginal - totalBaixadoDepois));
    const estaQuitada = saldoRestante <= 0.005;

    const contaAtualizada = {
      ...conta,
      baixas: novasBaixas,
      valorOriginal: valorOriginal,
      valor: saldoRestante,
      status: estaQuitada ? "Pago" : "Pendente",
      dataPagamento: estaQuitada ? dataPagamento : conta.dataPagamento,
      updatedAt: new Date().toISOString(),
    };

    contas[idx] = contaAtualizada;
    safeWrite(contas);

    // Persiste atualização no banco de dados via API
    api.put(`/contas/${contaAtualizada.id}`, contaAtualizada).catch((e) =>
      console.warn("Aviso ao atualizar conta no banco via API:", e.message)
    );

    sincronizarContaEspelho(contaAtualizada, "atualizar");

    if (estaQuitada) {
      toast.success(
        `🎉 Pagamento Total de R$ ${valorAplicado.toFixed(2)} aplicado! Conta #${
          conta.codigo || conta.id
        } quitada com sucesso.`
      );
    } else {
      toast.info(
        `✓ Pagamento Parcial de R$ ${valorAplicado.toFixed(2)} aplicado! Saldo restante: R$ ${saldoRestante.toFixed(
          2
        )}.`
      );
    }

    // LOG: aplicação de pagamento
    logEvent({
      type: "contas",
      title: estaQuitada ? "Pagamento Total Confirmado" : "Pagamento Parcial Confirmado",
      details: {
        id: conta.id,
        codigo: conta.codigo || conta.codigoConta,
        tipo: conta.tipo,
        descricao: conta.descricao,
        tipoPagamento,
        valorAplicado,
        saldoRestante,
        status: contaAtualizada.status,
      },
    });

    return {
      sucesso: true,
      conta: contaAtualizada,
      valorAplicado,
      saldoRestante,
      estaQuitada,
    };
  } catch (error) {
    console.error("Erro ao aplicar pagamento na conta:", error);
    toast.error("Erro ao aplicar confirmação de pagamento.");
    return { sucesso: false, erro: error.message };
  }
}
