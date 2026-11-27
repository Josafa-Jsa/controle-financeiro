// src/services/vendasService.js
import { toast } from "react-toastify";
import { logEvent } from "../utils/logger";
import { getUser } from "../auth/auth";
import { registrarRetiradaProduto, listarProdutos } from "./estoqueService";
import { buscarClientePorDocumento, obterBaseClientes, limparDocumento } from "./clientesService";

const STORAGE_KEY_VENDAS = "jsa_vendas_pdv";

/* =============== Helpers de Leitura e Escrita =============== */
function safeRead() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VENDAS);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    console.error("[vendasService] Falha ao ler vendas:", e);
    return [];
  }
}

function safeWrite(lista) {
  try {
    localStorage.setItem(STORAGE_KEY_VENDAS, JSON.stringify(lista));
    window.dispatchEvent(new CustomEvent("vendas_atualizadas", { detail: lista }));
  } catch (e) {
    console.error("[vendasService] Falha ao salvar vendas:", e);
  }
}

/* =============== Numeração Sequencial =============== */
/**
 * Gera o próximo número de venda no padrão oficial "VD-2026-0000000001" (10 dígitos)
 */
export function gerarProximoNumeroVenda() {
  const lista = safeRead();
  const ano = new Date().getFullYear();
  let maxNum = 0;

  lista.forEach((v) => {
    const numStr = String(v.numero || "");
    const regexVD = new RegExp(`VD-${ano}-(\\d+)`, "i");
    const matchVD = numStr.match(regexVD);
    if (matchVD && matchVD[1]) {
      const n = parseInt(matchVD[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    } else {
      const matchOld = numStr.match(/(?:VImp|VD)-(\d+)/i);
      if (matchOld && matchOld[1]) {
        const n = parseInt(matchOld[1], 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
  });

  const proximo = maxNum + 1;
  return `VD-${ano}-${String(proximo).padStart(10, "0")}`;
}

/**
 * Gera o próximo número de orçamento no padrão "VOc-1", "VOc-2", etc.
 */
export function gerarProximoNumeroOrcamento() {
  const lista = safeRead();
  const orcamentos = lista.filter(
    (v) => v.tipo === "ORCAMENTO" || String(v.numero || "").startsWith("VOc-")
  );

  let maxNum = 0;
  orcamentos.forEach((v) => {
    const match = String(v.numero || "").match(/VOc-(\d+)/i);
    if (match && match[1]) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  });

  const proximo = maxNum + 1;
  return `VOc-${proximo}`;
}

/* =============== Listagem e Busca de Vendas/Orçamentos =============== */
export function listarVendas() {
  const lista = safeRead();
  return lista.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

export function buscarVendas({ numero = "", data = "", nomeCliente = "" } = {}) {
  const lista = listarVendas();
  const termoNum = String(numero || "").trim().toLowerCase();
  const termoData = String(data || "").trim();
  const termoNome = String(nomeCliente || "").trim().toLowerCase();

  return lista.filter((v) => {
    // 1. Filtro por número da venda/orçamento
    if (termoNum) {
      const numVenda = String(v.numero || "").toLowerCase();
      // Permite buscar por "0000001", "1", "VImp-0000001", etc.
      const apenasDigitosFiltro = termoNum.replace(/\D/g, "");
      const apenasDigitosVenda = numVenda.replace(/\D/g, "");

      const bateNumero =
        numVenda.includes(termoNum) ||
        (apenasDigitosFiltro && apenasDigitosVenda.includes(apenasDigitosFiltro));

      if (!bateNumero) return false;
    }

    // 2. Filtro por data de emissão
    if (termoData) {
      const dataVenda = String(v.data || v.dataEmissao || v.createdAt || "").slice(0, 10);
      if (!dataVenda.includes(termoData)) return false;
    }

    // 3. Filtro por nome do cliente
    if (termoNome) {
      const cliNome = String(v.cliente?.nome || v.clienteNome || "").toLowerCase();
      const cliDoc = String(v.cliente?.documento || v.cliente?.cpf || v.cpf || "").toLowerCase();
      if (!cliNome.includes(termoNome) && !cliDoc.includes(termoNome)) {
        return false;
      }
    }

    return true;
  });
}

/* =============== Salvar Venda ou Orçamento =============== */
export function salvarRegistroVenda({
  tipo = "VENDA", // 'VENDA' ou 'ORCAMENTO'
  cliente = null,
  cpf = "",
  itens = [],
  subtotal = 0,
  desconto = 0,
  total = 0,
  formaPagamento = "PIX",
  observacoes = "",
  baixarEstoque = true,
}) {
  try {
    if (!Array.isArray(itens) || itens.length === 0) {
      toast.warn("Adicione pelo menos um item à venda.");
      return null;
    }

    const lista = safeRead();
    const isVenda = tipo === "VENDA";
    const numeroFinal = isVenda ? gerarProximoNumeroVenda() : gerarProximoNumeroOrcamento();
    const agora = new Date();
    const userLogado = getUser();

    // Se for VENDA e solicitado baixar estoque, dá baixa nos itens físicos
    if (isVenda && baixarEstoque) {
      const produtosEstoque = listarProdutos();
      for (const item of itens) {
        // Se não for serviço, dá saída no controle de estoque
        if (item.tipoItem !== "servico" && item.tipoItem !== "Serviço") {
          const prodEstoque = produtosEstoque.find(
            (p) =>
              (item.id && p.id === item.id) ||
              (item.codigo && String(p.codigo).toLowerCase() === String(item.codigo).toLowerCase())
          );

          if (prodEstoque) {
            registrarRetiradaProduto(
              prodEstoque.id,
              item.quantidade || 1,
              cliente?.nome || `Cliente CPF ${cpf || "Não informado"}`,
              `Venda PDV ${numeroFinal}`
            );
          }
        }
      }
    }

    const novaVenda = {
      id: `venda_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tipo,
      numero: numeroFinal,
      data: agora.toISOString().slice(0, 10),
      hora: agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      dataEmissao: agora.toISOString(),
      cliente: cliente || (cpf ? { cpf, nome: `Consumidor (${cpf})` } : { nome: "Consumidor Final" }),
      cpf: cpf || cliente?.cpf || cliente?.documento || "",
      clienteNome: cliente?.nome || cliente?.razaoSocial || (cpf ? `Consumidor (${cpf})` : "Consumidor Final"),
      itens: itens.map((it, idx) => ({
        itemNumero: idx + 1,
        id: it.id || null,
        codigo: it.codigo || `ITEM-${idx + 1}`,
        descricao: it.descricao || it.nome || "Item sem descrição",
        tipoItem: it.tipoItem || (it.categoria === "Serviços" ? "servico" : "produto"),
        quantidade: Number(it.quantidade) || 1,
        valorUnitario: Number(it.valorUnitario || it.valorVenda || it.valor) || 0,
        subtotal: (Number(it.quantidade) || 1) * (Number(it.valorUnitario || it.valorVenda || it.valor) || 0),
      })),
      subtotal: Number(subtotal) || 0,
      desconto: Number(desconto) || 0,
      total: Number(total) || 0,
      formaPagamento: formaPagamento || "PIX",
      observacoes: String(observacoes || "").trim(),
      status: isVenda ? "Concluída" : "Orçamento",
      usuario: userLogado?.name || userLogado?.nome || userLogado?.email || "Operador PDV",
      createdAt: agora.toISOString(),
      updatedAt: agora.toISOString(),
    };

    lista.unshift(novaVenda);
    safeWrite(lista);

    // Se for venda finalizada (não orçamento), integra automaticamente ao financeiro/contas a receber (Pago)
    if (isVenda) {
      try {
        const rawContas = localStorage.getItem("contas");
        const listaContas = rawContas ? JSON.parse(rawContas) : [];
        if (Array.isArray(listaContas)) {
          const jaExiste = listaContas.some(
            (c) => c.codigo === numeroFinal || c.referenciaId === novaVenda.id
          );
          if (!jaExiste) {
            listaContas.unshift({
              id: Date.now() + Math.floor(Math.random() * 1000),
              codigo: numeroFinal,
              tipo: "Receber",
              status: "Pago",
              descricao: `Venda PDV ${numeroFinal} - ${novaVenda.itens?.length || 1} item(ns)`,
              cliente: novaVenda.clienteNome,
              vencimento: novaVenda.data,
              data: novaVenda.data,
              dataPagamento: novaVenda.data,
              valor: Number(novaVenda.total) || 0,
              categoria: "Vendas (PDV)",
              origem: "PDV",
              formaPagamento: novaVenda.formaPagamento,
              usuario: novaVenda.usuario,
              observacao: `Venda finalizada no PDV. Pagamento via ${novaVenda.formaPagamento}.`,
              referenciaTipo: "venda_pdv",
              referenciaId: novaVenda.id,
            });
            localStorage.setItem("contas", JSON.stringify(listaContas));
          }
        }
      } catch (errContas) {
        console.warn("Aviso ao sincronizar venda com financeiro:", errContas);
      }
    }

    try {
      localStorage.setItem("jsa_vendas_atualizadas_evento", Date.now().toString());
    } catch {}

    logEvent({
      type: "vendas",
      title: isVenda ? `Venda registrada: ${numeroFinal}` : `Orçamento gerado: ${numeroFinal}`,
      details: {
        numero: numeroFinal,
        tipo,
        total: novaVenda.total,
        cliente: novaVenda.clienteNome,
        itensQtd: novaVenda.itens.length,
      },
    });

    return novaVenda;
  } catch (error) {
    console.error("[vendasService] Erro ao salvar venda:", error);
    toast.error("Ocorreu um erro ao salvar o registro da venda.");
    return null;
  }
}

/* =============== Exclusão / Cancelamento =============== */
export function excluirVenda(id) {
  try {
    const lista = safeRead();
    const vendaRemovida = lista.find((v) => v.id === id);
    const filtrada = lista.filter((v) => v.id !== id);
    safeWrite(filtrada);

    // Se for venda, remove também do financeiro
    if (vendaRemovida) {
      try {
        const rawContas = localStorage.getItem("contas");
        const listaContas = rawContas ? JSON.parse(rawContas) : [];
        if (Array.isArray(listaContas)) {
          const filtradas = listaContas.filter(
            (c) => c.codigo !== vendaRemovida.numero && c.referenciaId !== vendaRemovida.id
          );
          localStorage.setItem("contas", JSON.stringify(filtradas));
        }
      } catch {}
    }

    try {
      localStorage.setItem("jsa_vendas_atualizadas_evento", Date.now().toString());
    } catch {}

    toast.success("Registro de venda removido com sucesso!");
    return true;
  } catch (e) {
    toast.error("Erro ao remover venda.");
    return false;
  }
}

/* =============== Visão 360° do Cliente e Atendimento Integrado =============== */
/**
 * Puxa todas as informações relacionadas ao cliente nas telas:
 * - Controle de Estoque (produtos favoritos/serviços)
 * - Contrato de Internet
 * - Ordem de Serviço (O.S)
 * - Gestão de Contratos
 * - Vendas / Orçamentos anteriores
 */
export function obterResumoClienteCompleto(docOuNome = "") {
  const docLimpo = limparDocumento(docOuNome);
  const termoNome = String(docOuNome || "").trim().toLowerCase();

  const resultado = {
    cliente: null,
    contratosInternet: [],
    ordensServico: [],
    contratosGerais: [],
    historicoVendas: [],
  };

  if (!docLimpo && !termoNome) return resultado;

  // 1. Dados Cadastrais do Cliente
  if (docLimpo) {
    resultado.cliente = buscarClientePorDocumento(docLimpo);
  }
  if (!resultado.cliente && termoNome) {
    const base = obterBaseClientes();
    resultado.cliente = base.find((c) =>
      String(c.nome || c.razaoSocial || "").toLowerCase().includes(termoNome)
    ) || null;
  }

  const cliDoc = limparDocumento(resultado.cliente?.documento || resultado.cliente?.cpf || docLimpo);
  const cliNome = String(resultado.cliente?.nome || resultado.cliente?.razaoSocial || termoNome).toLowerCase();

  // 2. Contratos de Internet
  try {
    const rawInternet = localStorage.getItem("contratosInternet");
    if (rawInternet) {
      const lista = JSON.parse(rawInternet);
      if (Array.isArray(lista)) {
        resultado.contratosInternet = lista.filter((ci) => {
          const docCi = limparDocumento(ci.cpf || ci.documento || "");
          const nomeCi = String(ci.nome || "").toLowerCase();
          if (cliDoc && docCi && cliDoc === docCi) return true;
          if (cliNome && nomeCi && (cliNome.includes(nomeCi) || nomeCi.includes(cliNome))) return true;
          return false;
        });
      }
    }
  } catch {}

  // 3. Ordens de Serviço (O.S)
  try {
    const rawOS = localStorage.getItem("ordens");
    if (rawOS) {
      const lista = JSON.parse(rawOS);
      if (Array.isArray(lista)) {
        resultado.ordensServico = lista.filter((os) => {
          const cli = typeof os.cliente === "string" ? JSON.parse(os.cliente || "{}") : (os.cliente || {});
          const docOS = limparDocumento(cli.documento || cli.cpf || "");
          const nomeOS = String(cli.nome || "").toLowerCase();
          if (cliDoc && docOS && cliDoc === docOS) return true;
          if (cliNome && nomeOS && (cliNome.includes(nomeOS) || nomeOS.includes(cliNome))) return true;
          return false;
        });
      }
    }
  } catch {}

  // 4. Gestão de Contratos Gerais
  try {
    const rawContratos = localStorage.getItem("contratos");
    if (rawContratos) {
      const lista = JSON.parse(rawContratos);
      if (Array.isArray(lista)) {
        resultado.contratosGerais = lista.filter((ct) => {
          const dados = ct.dadosContratante || {};
          const docCt = limparDocumento(dados.documento || dados.cpf || dados.cnpj || "");
          const nomeCt = String(dados.razaoSocial || dados.nome || ct.parceiro || "").toLowerCase();
          if (cliDoc && docCt && cliDoc === docCt) return true;
          if (cliNome && nomeCt && (cliNome.includes(nomeCt) || nomeCt.includes(cliNome))) return true;
          return false;
        });
      }
    }
  } catch {}

  // 5. Histórico de Vendas Anteriores
  const todasVendas = listarVendas();
  resultado.historicoVendas = todasVendas.filter((v) => {
    const docV = limparDocumento(v.cpf || v.cliente?.cpf || v.cliente?.documento || "");
    const nomeV = String(v.clienteNome || v.cliente?.nome || "").toLowerCase();
    if (cliDoc && docV && cliDoc === docV) return true;
    if (cliNome && nomeV && (cliNome.includes(nomeV) || nomeV.includes(cliNome))) return true;
    return false;
  });

  return resultado;
}
