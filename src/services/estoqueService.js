// src/services/estoqueService.js
import { toast } from "react-toastify";
import { logEvent } from "../utils/logger";
import { api } from "../api/client";

const STORAGE_KEY = "produtos";

// Sincroniza em segundo plano com o banco de dados
export async function sincronizarEstoqueDoServidor() {
  try {
    const resp = await api.get("/produtos");
    if (Array.isArray(resp.data)) {
      safeWrite(resp.data);
      return resp.data;
    }
  } catch (e) {
    // Modo offline resiliente
  }
  return safeRead();
}

/* =============== Helpers =============== */
function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    console.error("[estoqueService] JSON parse falhou:", e);
    return [];
  }
}
function safeWrite(lista) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
}
function generateId(lista) {
  const maxId = lista.reduce((acc, p) => {
    const n = typeof p.id === "number" ? p.id : Number(p.id);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return maxId + 1;
}
function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}
function normalizeProduto(p) {
  const valVenda = Number.isFinite(Number(p.valorVenda))
    ? round2(Number(p.valorVenda))
    : Number.isFinite(Number(p.valorUnitario))
    ? round2(Number(p.valorUnitario))
    : 0;

  const valCusto = Number.isFinite(Number(p.valorCusto))
    ? round2(Number(p.valorCusto))
    : Number.isFinite(Number(p.valorProduto))
    ? round2(Number(p.valorProduto))
    : 0;

  return {
    id: p.id ?? null,
    codigo: String(p.codigo || (p.id ? `PROD-${String(p.id).padStart(3, "0")}` : "")).trim(),
    nome: String(p.nome || p.descricao || "").trim(),
    descricao: String(p.descricao || p.nome || "").trim(),
    categoria: String(p.categoria || (p.tipoItem === 'servico' ? 'Serviços' : 'Geral')).trim(),
    quantidade: Number.isFinite(Number(p.quantidade))
      ? Number(p.quantidade)
      : 0,
    estoqueMinimo: Number.isFinite(Number(p.estoqueMinimo))
      ? Number(p.estoqueMinimo)
      : 0,
    valorUnitario: valVenda,
    valorVenda: valVenda,
    valorCusto: valCusto,
    porcentagemLucro: Number.isFinite(Number(p.porcentagemLucro))
      ? round2(Number(p.porcentagemLucro))
      : valCusto > 0
      ? round2(((valVenda - valCusto) / valCusto) * 100)
      : 0,
    dataVencimento: String(p.dataVencimento || "").trim(),
    tipoItem: String(p.tipoItem || (p.categoria === 'Serviços' ? 'servico' : 'produto')).trim(),
    bloqueado: Boolean(p.bloqueado),
    motivoBloqueio: String(p.motivoBloqueio || "").trim(),
    movimentacoes: Array.isArray(p.movimentacoes) ? p.movimentacoes : [],
    createdAt: p.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
function changedFields(before = {}, after = {}) {
  const keys = [
    "codigo",
    "nome",
    "descricao",
    "categoria",
    "quantidade",
    "estoqueMinimo",
    "valorUnitario",
    "bloqueado",
    "motivoBloqueio",
  ];
  const diff = {};
  for (const k of keys) {
    const a = before[k];
    const b = after[k];
    const same =
      typeof a === "object" || typeof b === "object"
        ? JSON.stringify(a) === JSON.stringify(b)
        : a === b;
    if (!same) diff[k] = { from: a, to: b };
  }
  return diff;
}

/* =============== API =============== */
export function listarProdutos() {
  try {
    return safeRead();
  } catch (error) {
    toast.error("Erro ao carregar produtos.");
    console.error("Erro ao listar produtos:", error);
    return [];
  }
}

export function salvarProduto(novoProduto) {
  try {
    const lista = safeRead();
    const norm = normalizeProduto({ ...novoProduto, id: null });
    norm.id = generateId(lista);

    lista.push(norm);
    safeWrite(lista);
    toast.success("Produto cadastrado com sucesso!");

    // Persiste no banco de dados via API
    api.post("/produtos", norm).catch((e) =>
      console.warn("Aviso ao persistir produto no banco via API:", e.message)
    );

    // LOG: criação
    logEvent({
      type: "estoque",
      title: "Produto cadastrado",
      details: {
        id: norm.id,
        nome: norm.nome,
        quantidade: norm.quantidade,
        estoqueMinimo: norm.estoqueMinimo,
        valorUnitario: norm.valorUnitario,
      },
    });

    return norm;
  } catch (error) {
    toast.error("Erro ao salvar produto.");
    console.error("Erro ao salvar produto:", error);
    logEvent({
      type: "estoque",
      title: "Erro ao cadastrar produto",
      details: { erro: String(error?.message || error) },
    });
    return null;
  }
}

export function atualizarProduto(produtoAtualizado) {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((p) => p.id === produtoAtualizado?.id);
    if (idx === -1) throw new Error("Produto não encontrado para atualização.");

    const before = { ...lista[idx] };
    const merged = normalizeProduto({
      ...lista[idx],
      ...produtoAtualizado,
      id: lista[idx].id,
      createdAt: lista[idx].createdAt || new Date().toISOString(),
    });

    lista[idx] = merged;
    safeWrite(lista);
    toast.success("Produto atualizado com sucesso!");

    // Persiste no banco de dados via API
    api.put(`/produtos/${merged.id}`, merged).catch((e) =>
      console.warn("Aviso ao atualizar produto no banco via API:", e.message)
    );

    // LOG: atualização (com diff)
    logEvent({
      type: "estoque",
      title: "Produto atualizado",
      details: {
        id: merged.id,
        changes: changedFields(before, merged),
      },
    });

    return merged;
  } catch (error) {
    toast.error("Erro ao atualizar produto.");
    console.error("Erro ao atualizar produto:", error);
    logEvent({
      type: "estoque",
      title: "Erro ao atualizar produto",
      details: {
        id: produtoAtualizado?.id,
        erro: String(error?.message || error),
      },
    });
    return null;
  }
}

export function excluirProduto(id) {
  try {
    const lista = safeRead();
    const antes = lista.find((p) => p.id === id);
    const filtrada = lista.filter((p) => p.id !== id);
    safeWrite(filtrada);
    toast.success("Produto excluído com sucesso!");

    // Persiste no banco de dados via API
    api.delete(`/produtos/${id}`).catch((e) =>
      console.warn("Aviso ao excluir produto no banco via API:", e.message)
    );

    // LOG: exclusão
    logEvent({
      type: "estoque",
      title: "Produto excluído",
      details: {
        id,
        nome: antes?.nome || "",
        quantidade: antes?.quantidade ?? null,
        estoqueMinimo: antes?.estoqueMinimo ?? null,
        valorUnitario: antes?.valorUnitario ?? null,
      },
    });

    return true;
  } catch (error) {
    toast.error("Erro ao excluir produto.");
    console.error("Erro ao excluir produto:", error);
    logEvent({
      type: "estoque",
      title: "Erro ao excluir produto",
      details: { id, erro: String(error?.message || error) },
    });
    return false;
  }
}

export function excluirTodosProdutos(motivo = "Exclusão em massa solicitada via Chatbot", user = null) {
  try {
    const lista = safeRead();
    const total = lista.length;
    safeWrite([]);
    toast.warn(`🗑️ Todos os ${total} produtos foram removidos do estoque!`);

    api.delete("/produtos/todos").catch(() => {});

    logEvent({
      type: "estoque",
      title: "Exclusão em massa de produtos",
      details: {
        total,
        motivo,
        usuario: user?.name || user?.email || "Admin",
      },
    });

    return total;
  } catch (error) {
    console.error("Erro ao excluir todos os produtos:", error);
    toast.error("Erro ao excluir produtos do estoque.");
    return false;
  }
}

export function bloquearProduto(id, motivo = "Bloqueado pelo operador") {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Produto não encontrado.");

    lista[idx] = {
      ...lista[idx],
      bloqueado: true,
      motivoBloqueio: motivo,
      updatedAt: new Date().toISOString(),
    };

    safeWrite(lista);
    toast.warn(`🚫 Produto "${lista[idx].nome}" BLOQUEADO com sucesso!`);

    api.put(`/produtos/${id}`, lista[idx]).catch(() => {});

    logEvent({
      type: "estoque",
      title: "Produto bloqueado",
      details: { id, nome: lista[idx].nome, motivo },
    });

    return lista[idx];
  } catch (error) {
    toast.error("Erro ao bloquear produto.");
    console.error("Erro ao bloquear produto:", error);
    return null;
  }
}

export function desbloquearProduto(id) {
  try {
    const lista = safeRead();
    const idx = lista.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Produto não encontrado.");

    lista[idx] = {
      ...lista[idx],
      bloqueado: false,
      motivoBloqueio: "",
      updatedAt: new Date().toISOString(),
    };

    safeWrite(lista);
    toast.success(`✅ Produto "${lista[idx].nome}" DESBLOQUEADO com sucesso!`);

    api.put(`/produtos/${id}`, lista[idx]).catch(() => {});

    logEvent({
      type: "estoque",
      title: "Produto desbloqueado",
      details: { id, nome: lista[idx].nome },
    });

    return lista[idx];
  } catch (error) {
    toast.error("Erro ao desbloquear produto.");
    console.error("Erro ao desbloquear produto:", error);
    return null;
  }
}

export function adicionarEntradaProduto(id, quantidadeEntrada, observacao = "") {
  try {
    const qtd = Number(quantidadeEntrada);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      toast.warn("Informe uma quantidade válida para entrada.");
      return null;
    }

    const lista = safeRead();
    const idx = lista.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Produto não encontrado.");

    const qtdAnterior = Number(lista[idx].quantidade || 0);
    const novaQtd = qtdAnterior + qtd;

    const mov = {
      id: Date.now(),
      tipo: "ENTRADA",
      quantidade: qtd,
      qtdAnterior,
      novaQtd,
      data: new Date().toISOString(),
      observacao: observacao || "Entrada de estoque avulsa",
    };

    lista[idx] = {
      ...lista[idx],
      quantidade: novaQtd,
      movimentacoes: [mov, ...(lista[idx].movimentacoes || [])].slice(0, 50),
      updatedAt: new Date().toISOString(),
    };

    safeWrite(lista);
    toast.success(`➕ Entrada de ${qtd} un. adicionada ao produto "${lista[idx].nome}"! (Total: ${novaQtd} un)`);

    api.put(`/produtos/${id}`, lista[idx]).catch(() => {});

    logEvent({
      type: "estoque",
      title: "Entrada de produto",
      details: { id, nome: lista[idx].nome, quantidade: qtd, novaQtd, observacao },
    });

    return lista[idx];
  } catch (error) {
    toast.error("Erro ao registrar entrada de produto.");
    console.error("Erro ao registrar entrada:", error);
    return null;
  }
}

export function registrarRetiradaProduto(id, quantidadeSaida, destinatario = "", observacao = "") {
  try {
    const qtd = Number(quantidadeSaida);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      toast.warn("Informe uma quantidade válida para retirada.");
      return null;
    }

    const lista = safeRead();
    const idx = lista.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Produto não encontrado.");

    if (lista[idx].bloqueado) {
      toast.error(`❌ O produto "${lista[idx].nome}" está BLOQUEADO para saídas/retiradas.`);
      return null;
    }

    const qtdAnterior = Number(lista[idx].quantidade || 0);
    if (qtd > qtdAnterior) {
      toast.error(`❌ Estoque insuficiente! Disponível: ${qtdAnterior} un. Solicitado: ${qtd} un.`);
      return null;
    }

    const novaQtd = Math.max(0, qtdAnterior - qtd);

    const mov = {
      id: Date.now(),
      tipo: "SAIDA",
      quantidade: qtd,
      qtdAnterior,
      novaQtd,
      destinatario: destinatario || "Não informado",
      data: new Date().toISOString(),
      observacao: observacao || "Retirada de estoque",
    };

    lista[idx] = {
      ...lista[idx],
      quantidade: novaQtd,
      movimentacoes: [mov, ...(lista[idx].movimentacoes || [])].slice(0, 50),
      updatedAt: new Date().toISOString(),
    };

    safeWrite(lista);
    toast.success(`📦 Retirada de ${qtd} un. de "${lista[idx].nome}" concluída! (Restam: ${novaQtd} un)`);

    api.put(`/produtos/${id}`, lista[idx]).catch(() => {});

    logEvent({
      type: "estoque",
      title: "Retirada de produto",
      details: { id, nome: lista[idx].nome, quantidade: qtd, novaQtd, destinatario, observacao },
    });

    return lista[idx];
  } catch (error) {
    toast.error("Erro ao registrar retirada de produto.");
    console.error("Erro ao registrar retirada:", error);
    return null;
  }
}

/**
 * Busca produto ou serviço pelo código exato (ou ID)
 */
export function buscarProdutoPorCodigo(codigo) {
  if (!codigo) return null;
  const termo = String(codigo).trim().toLowerCase();
  const lista = safeRead();
  return (
    lista.find(
      (p) =>
        String(p.codigo || "").trim().toLowerCase() === termo ||
        String(p.id || "") === termo
    ) || null
  );
}

/**
 * Busca produtos e serviços por nome, código ou descrição para autocomplete
 */
export function buscarProdutosTermo(termo = "") {
  const lista = safeRead();
  const q = String(termo || "").trim().toLowerCase();
  if (!q) return lista;
  return lista.filter(
    (p) =>
      String(p.nome || "").toLowerCase().includes(q) ||
      String(p.codigo || "").toLowerCase().includes(q) ||
      String(p.descricao || "").toLowerCase().includes(q)
  );
}

/**
 * Obtém produto pelo ID numérico ou string
 */
export function obterProdutoPorId(id) {
  if (id === undefined || id === null || id === "") return null;
  const lista = safeRead();
  return lista.find((p) => String(p.id) === String(id)) || null;
}

/**
 * Busca inteligente de produto por QR Code, código de barras, SKU ou URL
 */
export function buscarProdutoPorCodigoOuQRCode(termoOuPayload) {
  if (!termoOuPayload) return null;
  const lista = safeRead();

  // 1. Se for objeto direto com ID ou código
  if (typeof termoOuPayload === "object" && termoOuPayload !== null) {
    if (termoOuPayload.id) {
      const match = lista.find((p) => String(p.id) === String(termoOuPayload.id));
      if (match) return match;
    }
    if (termoOuPayload.codigo) {
      const codLower = String(termoOuPayload.codigo).trim().toLowerCase();
      const match = lista.find((p) => String(p.codigo || "").trim().toLowerCase() === codLower);
      if (match) return match;
    }
  }

  const termoLimpo = String(termoOuPayload).trim();
  const termoLower = termoLimpo.toLowerCase();

  // 2. Se for uma URL (ex: /estoque?produtoId=12 ou ?codigo=...)
  if (termoLimpo.startsWith("http://") || termoLimpo.startsWith("https://") || termoLimpo.includes("?")) {
    try {
      const url = new URL(termoLimpo.startsWith("http") ? termoLimpo : `http://dummy.com/${termoLimpo.startsWith("/") ? termoLimpo.substring(1) : termoLimpo}`);
      const pId = url.searchParams.get("produtoId") || url.searchParams.get("id");
      const pCod = url.searchParams.get("codigo") || url.searchParams.get("consultaDoc");
      if (pId) {
        const match = lista.find((p) => String(p.id) === String(pId));
        if (match) return match;
      }
      if (pCod) {
        const match = lista.find((p) => String(p.codigo || "").toLowerCase() === String(pCod).toLowerCase());
        if (match) return match;
      }
    } catch (_) {}
  }

  // 3. Se for um JSON string (ex: {"id": 12, "codigo": "PROD-012"})
  if (termoLimpo.startsWith("{") && termoLimpo.endsWith("}")) {
    try {
      const parsed = JSON.parse(termoLimpo);
      if (parsed.id) {
        const match = lista.find((p) => String(p.id) === String(parsed.id));
        if (match) return match;
      }
      if (parsed.codigo) {
        const match = lista.find((p) => String(p.codigo || "").toLowerCase() === String(parsed.codigo).toLowerCase());
        if (match) return match;
      }
    } catch (_) {}
  }

  // 4. Busca por ID numérico exato
  const matchId = lista.find((p) => String(p.id) === termoLimpo);
  if (matchId) return matchId;

  // 5. Se o termo tem formato PROD-001 ou PROD-1
  if (termoLower.startsWith("prod-")) {
    const semPrefixo = termoLower.replace("prod-", "").trim();
    const apenasNum = semPrefixo.replace(/^0+/, "") || "0";
    const matchProdNum = lista.find(
      (p) => String(p.id) === apenasNum || String(p.codigo || "").toLowerCase() === termoLower
    );
    if (matchProdNum) return matchProdNum;
  }

  // 6. Busca por código de barras / código exato
  const matchCodigo = lista.find(
    (p) => String(p.codigo || "").trim().toLowerCase() === termoLower
  );
  if (matchCodigo) return matchCodigo;

  // 7. Busca por nome exato ou código contido
  const matchAproximado = lista.find(
    (p) =>
      String(p.codigo || "").toLowerCase().includes(termoLower) ||
      String(p.nome || "").toLowerCase().trim() === termoLower
  );
  if (matchAproximado) return matchAproximado;

  return null;
}

