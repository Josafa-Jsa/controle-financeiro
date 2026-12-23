import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { getUser, setUser, isAdmin } from "../../auth/auth";
import { api } from "../../api/client";
import { salvarConta, excluirConta, excluirTodasContas, marcarComoPago, listarContas } from "../../services/contasService";
import { salvarNota, excluirNota, excluirTodasNotas, listarNotas } from "../../services/notasService";
import { salvarControleNota, excluirControleNota, excluirTodosControleNotas, listarControleNotas, decodificarChaveControle } from "../../services/controleNotasService";
import { adicionarOrdem, excluirOrdem, excluirTodasOrdens, listarOrdens } from "../../services/ordemServicoService";
import { salvarProduto, excluirProduto, excluirTodosProdutos, listarProdutos } from "../../services/estoqueService";
import { salvarContrato, excluirContrato, excluirTodosContratos, listarContratos } from "../../services/contratosService";
import { salvarOcorrencia, excluirOcorrencia, listarOcorrencias } from "../../services/prevencaoService";
import { cadastrarSaidaUniforme, excluirMovimentacaoUniforme, listarMovimentacoesUniformes } from "../../services/uniformesService";
import { salvarSimulacao, listarSimulacoes } from "../../services/simulacoesService";
import { aplicarTema } from "../../services/themeService";
import { salvarStatusSistema, obterStatusLocal, TELAS_SISTEMA_CONFIG } from "../../services/systemStatusService";
import ModalResultadoLocalizacao from "../Modais/ModalResultadoLocalizacao";
import ModalEditarTema from '../Visual Geral do Sistema/ModalEditarTema';
import ModalConectarWhatsAppQR from "../Modais/ModalConectarWhatsAppQR";
import ModalGestaoAtendentes from "../Modais/ModalGestaoAtendentes";
import ModalChatWhatsAppCandidato from "../Modais/ModalChatWhatsAppCandidato";
import {
  obterSessaoWhatsApp,
  desconectarSessaoWhatsApp,
  responderDesafioConexao,
  desconectarSistemaUsuarioAdmin,
} from "../../services/whatsappWebService";
import {
  sanitizarEntradaScannerLeitor,
  decodificarQRCode,
  buscarInformacoesCompletasDocumento,
  formatarDocumentoParaModalLocalizacao,
} from "../../utils/qrCodeService";
import {
  formatarTelefoneWhatsApp,
  formatarTelefoneExibicao,
  gerarLinkWhatsApp,
  dispararEnvioWhatsApp,
  templateConfirmacaoEntrevista,
  templateCandidatoApto,
  templateLembreteEntrevista,
  templateSolicitacaoDocumentos,
  templateComprovanteTecnico,
  buscarDestinatariosWhatsApp,
} from "../../services/whatsappNotificationService";
import { canUserAccessScreen, normalizePermissionKey } from "../../services/permissionService";
import {
  obterConfiguracaoSalao,
  listarServicos,
  listarProfissionais,
  listarAgendamentos,
  calcularMetricasSalao,
} from "../../services/salaoBelezaService";
import botAvatarImg from "../../assets/assistente-jsa.png";
import './chatbot.css';

const LINK_WHATSAPP_DEV =
  "https://wa.me/5565920040409?text=Ol%C3%A1%2C%20referente%20ao%20Sistema%20JSA...%0Aestou%20com%20uma%20duvida%20no...";

export const salvarUltimaPesquisa = (dadosPesquisa) => {
  try {
    if (dadosPesquisa) {
      sessionStorage.setItem("jsa_ultima_pesquisa", JSON.stringify({
        ...dadosPesquisa,
        timestamp: new Date().toISOString(),
      }));
    }
  } catch {}
};

export const obterUltimaPesquisa = () => {
  try {
    const raw = sessionStorage.getItem("jsa_ultima_pesquisa");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const gerarLinkWhatsDesenvolvedor = (termoPesquisa, moduloOuTitulo, linkPesquisa) => {
  const base = "https://wa.me/5565920040409";
  let texto = "Olá desenvolvedor, referente ao Sistema JSA Soluções Tecnológicas...";
  if (termoPesquisa || moduloOuTitulo || linkPesquisa) {
    if (termoPesquisa) {
      texto += `\n\n🔎 *Pesquisa realizada:* "${String(termoPesquisa).trim()}"`;
    }
    if (moduloOuTitulo) {
      texto += `\n📁 *Módulo / Contexto:* ${moduloOuTitulo}`;
    }
    if (linkPesquisa) {
      texto += `\n🌐 *Link Direto da Pesquisa:* ${linkPesquisa}`;
    }
    texto += "\n\n💬 Gostaria de obter apoio técnico ou solicitar algo mais sobre esta pesquisa.";
  } else {
    texto += "\n\nGostaria de tirar dúvidas ou falar com o desenvolvedor responsável.";
  }
  return `${base}?text=${encodeURIComponent(texto)}`;
};

// Mapa Completo de Telas, Rotas e Permissões do Sistema JSA
export const MAPA_ROTAS_PERMISSOES = [
  {
    key: "prevencao",
    rota: "/prevencao",
    titulo: "Prevenção de Perdas",
    nomes: ["prevencao", "perdas", "ocorrencia", "ocorrencias", "relato de fatos", "relato", "roubo", "furto", "cftv", "prevencao de perdas"],
  },
  {
    key: "uniformes",
    rota: "/uniformes",
    titulo: "Controle de Uniformes",
    nomes: ["uniforme", "uniformes", "epi", "epis", "entrega de uniforme", "entrega de uniformes", "guia de uniforme", "termo de responsabilidade", "controle de uniformes"],
  },
  {
    key: "controle-notas",
    rota: "/controle-notas",
    titulo: "Controle de Notas",
    nomes: ["controle de notas", "controle de nota", "conferencia de notas", "notas recebidas", "chave de 44", "leitor de notas", "controle-notas", "controle-de-notas"],
  },
  {
    key: "notas",
    rota: "/notas",
    titulo: "Notas Fiscais (NF-e)",
    nomes: ["nota fiscal", "notas fiscais", "nfe", "emissao de nota", "danfe", "notas"],
  },
  {
    key: "contas",
    rota: "/contas",
    titulo: "Gestão de Contas",
    nomes: ["contas", "contas a pagar", "contas a receber", "despesa", "despesas", "receita", "receitas", "gestao de contas", "pagamentos"],
  },
  {
    key: "fluxo",
    rota: "/fluxo",
    titulo: "Fluxo de Caixa",
    nomes: ["fluxo", "fluxo de caixa", "dre", "balanco", "projecao", "saldo", "fluxo-caixa"],
  },
  {
    key: "simulador",
    rota: "/simulador",
    titulo: "Simulador de Créditos",
    nomes: ["simulador", "maquininha", "simulacao", "taxas", "cartao de credito", "parcelamento", "simulador de vendas", "simulador de maquininha"],
  },
  {
    key: "ordem-servico",
    rota: "/ordens",
    titulo: "Ordem de Serviço (O.S)",
    nomes: ["ordem de servico", "ordens de servico", "ordem de servicos", "os", "laudo tecnico", "manutencao equipamento", "ordens"],
  },
  {
    key: "contratos",
    rota: "/contratos",
    titulo: "Gestão de Contratos",
    nomes: ["contrato", "contratos", "gestao de contratos"],
  },
  {
    key: "contrato-internet",
    rota: "/contrato-internet",
    titulo: "Contrato Internet / Provedor",
    nomes: ["contrato internet", "internet provedor", "link dedicado", "provedor de internet", "contrato-internet"],
  },
  {
    key: "estoque",
    rota: "/estoque",
    titulo: "Controle de Estoque",
    nomes: ["estoque", "almoxarifado", "inventario", "material", "materiais", "produtos"],
  },
  {
    key: "consulta-produtos",
    rota: "/consulta-produtos",
    titulo: "Consulta de Produtos (QR Code)",
    nomes: ["consulta de produtos", "consulta produtos", "leitor de qr code", "leitor qr code", "camera qr code", "escanear produto", "consulta-produtos"],
  },
  {
    key: "combustivel",
    rota: "/combustivel",
    titulo: "Combustível & Herbicidas",
    nomes: ["combustivel", "combustível", "abastecimento", "herbicida", "herbicidas", "veneno", "tanque", "diesel", "gasolina"],
  },
  {
    key: "vendas",
    rota: "/vendas",
    titulo: "Vendas (PDV)",
    nomes: ["venda", "vendas", "pdv", "ponto de venda", "balcao", "orcamento", "orcamentos"],
  },
  {
    key: "salao-beleza",
    rota: "/salao-beleza",
    titulo: "Salão de Beleza & Estética",
    nomes: ["salao", "salão", "salao de beleza", "salão de beleza", "beleza", "estetica", "estética", "lash", "studio", "cilios", "cílios", "sobrancelha", "sobrancelhas", "procedimento", "procedimentos", "salao-beleza"],
  },
  {
    key: "chamados",
    rota: "/chamados",
    titulo: "Atendimento & Chamados",
    nomes: ["chamado", "chamados", "suporte", "atendimento", "abrir chamado", "falar com tecnico", "central de suporte", "ajuda", "ticket", "tickets"],
  },
  {
    key: "agendamento",
    rota: "/agendamento",
    titulo: "Gestão de Agendamentos",
    nomes: ["agendamento", "agendamentos", "entrevista", "entrevistas", "processo seletivo", "selecao", "agenda", "entrevista de emprego"],
  },
  {
    key: "recursos-humanos",
    rota: "/recursos-humanos",
    titulo: "Recursos Humanos & Admissão Digital",
    nomes: ["rh", "recursos humanos", "admissao", "admissoes", "admissao digital", "candidato", "candidatos", "contratacao", "antecedentes", "antecedentes criminais"],
  },
  {
    key: "whatsapp",
    rota: "/whatsapp",
    titulo: "Central WhatsApp & Bot",
    nomes: ["whatsapp central", "central whatsapp", "bot whatsapp", "atendimento whatsapp", "disparos whatsapp"],
  },
  {
    key: "dashboard",
    rota: "/dashboard",
    titulo: "Dashboard Principal",
    nomes: ["dashboard", "painel principal", "tela inicial", "inicio", "home"],
  },
];

// Helper para checar se o usuário tem permissão para acessar determinada tela
export const verificarAcessoUsuario = (rotaOuKey, userObj) => {
  if (!userObj) return false;

  // Administrador possui acesso total a tudo
  if (
    isAdmin(userObj) ||
    userObj.role === "admin" ||
    (Array.isArray(userObj.permissions) && userObj.permissions.includes("*")) ||
    (Array.isArray(userObj.permissoes) && userObj.permissoes.includes("*"))
  ) {
    return true;
  }

  const key = typeof rotaOuKey === "object" ? (rotaOuKey.key || rotaOuKey.rota) : rotaOuKey;
  return canUserAccessScreen(userObj, key, isAdmin(userObj));
};

// Gerador de protocolo exclusivo para Chamados
export const gerarProtocoloChamado = () => {
  const caracteres = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let codigo = "";
  for (let i = 0; i < 6; i++) {
    codigo += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
  }
  return `JSA-${codigo}`;
};

// Utilitários de Extração Inteligente de Parâmetros
const parseValor = (texto) => {
  if (!texto) return null;
  const m1 = texto.match(/r\$\s*([0-9]+(?:[.,][0-9]{1,2})?)/i);
  if (m1) {
    return parseFloat(m1[1].replace(".", "").replace(",", "."));
  }
  const m2 = texto.match(/(?:valor|quantia|preco|total)?\s*(?:de\s*)?([0-9]+[.,][0-9]{2})/i);
  if (m2) {
    return parseFloat(m2[1].replace(".", "").replace(",", "."));
  }
  const m3 = texto.match(/([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:reais|real)/i);
  if (m3) {
    return parseFloat(m3[1].replace(".", "").replace(",", "."));
  }
  const m4 = texto.match(/(?:valor|de|por)\s*([0-9]+(?:[.,][0-9]{1,2})?)(?:\s|$|,|\.)/i);
  if (m4) {
    return parseFloat(m4[1].replace(".", "").replace(",", "."));
  }
  return null;
};

const parseDataVencimento = (texto) => {
  if (!texto) return new Date().toISOString().split("T")[0];
  const hoje = new Date();

  const mCompleto = texto.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (mCompleto) {
    const dia = String(mCompleto[1]).padStart(2, "0");
    const mes = String(mCompleto[2]).padStart(2, "0");
    const ano = mCompleto[3];
    return `${ano}-${mes}-${dia}`;
  }

  const mCurto = texto.match(/(\d{1,2})[/.-](\d{1,2})/);
  if (mCurto) {
    const dia = String(mCurto[1]).padStart(2, "0");
    const mes = String(mCurto[2]).padStart(2, "0");
    const ano = hoje.getFullYear();
    return `${ano}-${mes}-${dia}`;
  }

  const mDia = texto.match(/dia\s*(\d{1,2})/i);
  if (mDia) {
    const dia = String(mDia[1]).padStart(2, "0");
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const ano = hoje.getFullYear();
    return `${ano}-${mes}-${dia}`;
  }

  if (texto.includes("amanha") || texto.includes("amanhã")) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }

  return hoje.toISOString().split("T")[0];
};

const formatarMoedaBR = (v) => {
  if (v === null || v === undefined || isNaN(v)) return "R$ 0,00";
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

const formatarDataBR = (dStr) => {
  if (!dStr) return "";
  const partes = String(dStr).split("T")[0].split("-");
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return dStr;
};

// =========================================================================
// MOTOR DE BUSCA & LOCALIZAÇÃO GLOBAL DO SISTEMA JSA
// Localiza Notas, Contas, O.S, Chamados, Prevenção, Uniformes e Contratos
// =========================================================================
export const buscarRegistrosSistema = (termoBuscaOriginal, userObj) => {
  if (!termoBuscaOriginal || typeof termoBuscaOriginal !== "string") return [];

  // 1. Sanitiza texto contra desvios de teclado ABNT2 comuns em leitores óticos
  const termoSanitizado = sanitizarEntradaScannerLeitor(termoBuscaOriginal);

  const limpa = termoSanitizado
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  // Remove stop words comuns de comando
  const termosLimpos = limpa
    .replace(/^(localize|localizar|procure|procurar|buscar|busca|encontre|encontrar|pesquise|pesquisar|pesquisa|pesquisas|achar|consultar|consulta|onde esta|onde estao|ver registro|ver|qual e|qual|quais|mostrar|exibir|me mostre)\s+/i, "")
    .replace(/\b(essa|esse|esta|este|a|o|as|os|de|do|da|em|no|na|pra|para|mim|por|favor|sistema|sobre|dos|das|um|uma|uns|umas|que|tem|temos|com|do|da)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Extração de padrões específicos sem confundir IPs ou portas com números de documentos
  const m44Chave = termoSanitizado.match(/\b(\d{44})\b/);
  const chave44 = m44Chave ? m44Chave[1] : null;

  // Remove URLs, IPs e parâmetros de rota antes de extrair número solto de 1 a 8 dígitos
  const termoSemUrl = termoSanitizado
    .replace(/https?:\/\/[^\s/]+/gi, '')
    .replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?\b/g, '')
    .replace(/[;:]consultaDoc=[^&;#\s]+/gi, '')
    .replace(/[;:]mod=[^&;#\s]+/gi, '')
    .replace(/[;:]tipo=[^&;#\s]+/gi, '');

  const mNumero = termoSemUrl.match(/\b(\d{1,8})\b/);
  const numeroBusca = mNumero ? mNumero[1] : null;

  // Extração de códigos explícitos de documentos (OS-..., OC-..., UNIFI-..., etc.)
  const mConsultaDoc = termoSanitizado.match(/consultaDoc=([a-zA-Z0-9_\-]+)/i);
  const docIdScanned = mConsultaDoc ? mConsultaDoc[1] : null;

  const mOS = termoSanitizado.match(/\b(OS-[0-9a-zA-Z_\-]+)\b/i) || (docIdScanned && /^OS-/i.test(docIdScanned) ? [null, docIdScanned] : null);
  const osCodeEncontrado = mOS ? mOS[1] : null;

  const mOC = termoSanitizado.match(/\b(OC-[0-9a-zA-Z_\-]+)\b/i) || (docIdScanned && /^OC-/i.test(docIdScanned) ? [null, docIdScanned] : null);
  const ocCodeEncontrado = mOC ? mOC[1] : null;

  const mUNI = termoSanitizado.match(/\b((?:UNIFI|ENV|ROM|ENT|DES)-[0-9a-zA-Z_\-]+)\b/i) || (docIdScanned && /^(?:UNIFI|ENV|ROM|ENT|DES)-/i.test(docIdScanned) ? [null, docIdScanned] : null);
  const uniCodeEncontrado = mUNI ? mUNI[1] : null;

  const mProtocolo = termoSanitizado.match(/jsa-([a-z0-9]+)/i);
  const protocoloBusca = mProtocolo ? mProtocolo[0].toUpperCase() : null;

  const valorBusca = parseValor(termoSanitizado);

  const isBuscaOrdens = Boolean(osCodeEncontrado) || limpa.includes("ordem-servico") || limpa.includes("ordem") || limpa.includes("servico") || limpa.includes("laudo") || limpa.includes("manutencao") || (limpa.includes("os") && !limpa.includes("outros"));
  const isBuscaPrevencao = Boolean(ocCodeEncontrado) || limpa.includes("prevencao") || limpa.includes("ocorrencia") || limpa.includes("perda") || limpa.includes("roubo") || limpa.includes("avaria");
  const isBuscaUniformes = !osCodeEncontrado && !ocCodeEncontrado && (Boolean(uniCodeEncontrado) || limpa.includes("uniforme") || limpa.includes("epi") || limpa.includes("guia") || limpa.includes("entrega"));

  const isBuscaContas = !osCodeEncontrado && (limpa.includes("conta") || limpa.includes("despesa") || limpa.includes("receita") || limpa.includes("pagar") || limpa.includes("receber") || limpa.includes("financeiro"));
  const isBuscaNotas = !osCodeEncontrado && (limpa.includes("nota") || limpa.includes("nfe") || limpa.includes("danfe") || limpa.includes("chave"));
  const isBuscaChamados = !osCodeEncontrado && (limpa.includes("chamado") || limpa.includes("suporte") || limpa.includes("atendimento") || limpa.includes("protocolo"));
  const isBuscaInternet = !osCodeEncontrado && (limpa.includes("internet") || limpa.includes("provedor") || limpa.includes("fibra") || limpa.includes("assinante") || limpa.includes("plano") || limpa.includes("mbps") || limpa.includes("mega"));
  const isBuscaContratos = !osCodeEncontrado && (limpa.includes("contrato") || limpa.includes("parceiro"));
  const isBuscaEstoque = !osCodeEncontrado && (limpa.includes("estoque") || limpa.includes("produto") || limpa.includes("item") || limpa.includes("mercadoria") || limpa.includes("sku"));
  const isBuscaUsuarios = !osCodeEncontrado && (limpa.includes("usuario") || limpa.includes("acesso") || limpa.includes("permissao") || limpa.includes("colaborador"));
  const isBuscaGeral = !osCodeEncontrado && !ocCodeEncontrado && !uniCodeEncontrado && (termosLimpos.length === 0 || limpa === "pesquisa" || limpa === "pesquisar" || limpa === "buscar" || limpa === "busca" || limpa.includes("todas") || limpa.includes("todos") || limpa.includes("sistema"));

  let tokens = termosLimpos.split(" ").filter((t) => t.length >= 2);
  if (tokens.length === 0 && limpa.length >= 2) {
    tokens = limpa.split(" ").filter((t) => t.length >= 2);
  }
  const resultados = [];

  const pontuarTexto = (alvo) => {
    if (!alvo) return 0;
    const alvoLimpo = String(alvo).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (alvoLimpo === limpa || alvoLimpo === termosLimpos) return 100;
    if (termosLimpos.length >= 2 && alvoLimpo.includes(termosLimpos)) return 80;
    if (termosLimpos.length >= 3 && termosLimpos.includes(alvoLimpo)) return 50;
    let pts = 0;
    for (const tk of tokens) {
      if (alvoLimpo === tk) pts += 40;
      else if (alvoLimpo.includes(tk)) pts += 25;
      else if (tk.length >= 4 && alvoLimpo.startsWith(tk)) pts += 15;
    }
    return pts;
  };

  // 1. BUSCA EM CONTAS A PAGAR / RECEBER
  try {
    const contas = listarContas() || JSON.parse(localStorage.getItem("contas_db") || localStorage.getItem("contas") || "[]");
    for (const c of contas) {
      if (!c) continue;
      let score = 0;
      if (isBuscaContas) score += 40;
      if (isBuscaGeral) score += 25;
      if (c.codigo && protocoloBusca && String(c.codigo).toUpperCase().includes(protocoloBusca)) score += 100;
      if (c.id && numeroBusca && String(c.id) === numeroBusca) score += 80;
      if (valorBusca && Math.abs(Number(c.valor || 0) - valorBusca) < 0.05) score += 50;
      score += pontuarTexto(c.descricao);
      score += pontuarTexto(c.fornecedor || c.cliente);
      score += pontuarTexto(c.categoria);

      if (score >= 15) {
        resultados.push({
          score,
          tipoEntidade: "Gestão de Contas",
          tipoFormatado: `Conta a ${c.tipo || (c.tipoConta === "Receber" ? "Receber" : "Pagar")}`,
          icone: "💰",
          id: c.codigo || c.id || "Conta",
          tituloDestaque: c.descricao || `Conta #${c.codigo || c.id}`,
          subtituloDestaque: c.fornecedor || c.cliente || c.categoria || "Lançamento Financeiro",
          valorPrincipal: c.valor,
          labelValor: `Valor a ${c.tipo || "Pagar"}`,
          status: c.status || "Pendente",
          dataRef: formatarDataBR(c.vencimento),
          nomeModulo: "Gestão de Contas",
          rota: "/contas",
          descricao: `Descrição: ${c.descricao || "Sem descrição"}\nCategoria: ${c.categoria || "Geral"}\nForma de Pagamento: ${c.formaPagamento || "PIX"}`,
          detalhes: [
            { label: "Código / ID", value: c.codigo || String(c.id) || "N/A" },
            { label: "Tipo de Conta", value: `Conta a ${c.tipo || c.tipoConta || "Pagar"}` },
            { label: "Vencimento", value: formatarDataBR(c.vencimento) },
            { label: "Categoria", value: c.categoria || "Geral" },
            { label: "Fornecedor / Cliente", value: c.fornecedor || c.cliente || "Não informado" },
            { label: "Forma de Pagamento", value: c.formaPagamento || "PIX" },
            { label: "Status Atual", value: c.status || "Pendente" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em contas:", e);
  }

  // 2. BUSCA EM NOTAS FISCAIS & CONTROLE DE NOTAS
  try {
    const notasCtrl = listarControleNotas() || [];
    const notasGerais = listarNotas() || [];
    const todasNotas = [...notasCtrl, ...notasGerais];

    for (const n of todasNotas) {
      if (!n) continue;
      let score = 0;
      if (isBuscaNotas) score += 40;
      if (isBuscaGeral) score += 25;
      const chaveItem = (n.chavedeacesso || n.chave || "").replace(/\D/g, "");
      if (chave44 && chaveItem.includes(chave44)) score += 120;
      if (numeroBusca && (String(n.numero) === numeroBusca || String(n.numero).includes(numeroBusca))) score += 85;
      if (valorBusca && Math.abs(Number(n.valor || 0) - valorBusca) < 0.05) score += 40;
      score += pontuarTexto(n.fornecedor || n.razaoSocial || n.clienteOuServico);
      score += pontuarTexto(n.cnpj);

      if (score >= 15) {
        resultados.push({
          score,
          tipoEntidade: "Controle de Notas Fiscais",
          tipoFormatado: `Nota Fiscal nº ${n.numero || "S/N"}`,
          icone: "🧾",
          id: n.numero || n.id || "NF",
          tituloDestaque: `NF-e nº ${n.numero || "S/N"} (Série ${n.serie || "1"})`,
          subtituloDestaque: n.fornecedor || n.razaoSocial || n.clienteOuServico || `CNPJ: ${n.cnpj || "N/A"}`,
          valorPrincipal: n.valor,
          labelValor: "Valor da Nota",
          status: n.status || "Emitida",
          dataRef: formatarDataBR(n.dataEmissao || n.data || n.created_at),
          nomeModulo: "Controle de Notas",
          rota: "/controle-notas",
          descricao: `Fornecedor: ${n.fornecedor || n.razaoSocial || "N/A"}\nCNPJ: ${n.cnpj || "N/A"}\nChave: ${n.chavedeacesso || n.chave || "N/A"}`,
          detalhes: [
            { label: "Número da NF", value: n.numero ? `NF ${n.numero}` : "S/N" },
            { label: "Série / Modelo", value: `${n.serie || "1"} / ${n.modelo || "55"}` },
            { label: "Fornecedor / Emitente", value: n.fornecedor || n.razaoSocial || "Não informado" },
            { label: "CNPJ", value: n.cnpj || "Não informado" },
            { label: "Data de Emissão", value: formatarDataBR(n.dataEmissao || n.data) },
            { label: "Chave de Acesso (44 Dígitos)", value: n.chavedeacesso || n.chave || "Não informada", isChave: true },
            { label: "Filial", value: n.filial || "Filial 1" },
            { label: "Status", value: n.status || "Emitida" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em notas:", e);
  }

  // 3. BUSCA EM ORDENS DE SERVIÇO (O.S)
  try {
    const ordens = JSON.parse(localStorage.getItem("ordens") || "[]");
    const rawDocs = localStorage.getItem("jsa_documentos_gerados");
    const docsRegistrados = rawDocs ? JSON.parse(rawDocs) : [];
    const ordensCatalogo = docsRegistrados
      .filter((d) => d.modulo === "ordem-servico" || d.tipo === "os")
      .map((d) => ({
        id: d.id,
        numeroOS: d.numero || d.id,
        cliente: d.extra?.cliente || "Cliente da O.S",
        equipamento: d.extra?.equipamento || "Equipamento em Manutenção",
        valorTotal: d.extra?.valor,
        status: d.extra?.status || "Emitida",
        data: d.criadoEm,
        ...d.extra,
      }));

    const todasOrdens = [...ordens, ...ordensCatalogo];

    for (const os of todasOrdens) {
      if (!os) continue;
      let score = 0;
      if (isBuscaOrdens) score += 50;
      if (isBuscaGeral && !osCodeEncontrado) score += 25;

      const numOSStr = String(os.numeroOS || os.numero_os || os.numero || os.id || "").toLowerCase();
      const numOSLimpo = numOSStr.replace(/^os[-_]/i, "");

      if (osCodeEncontrado) {
        const codeLimpo = osCodeEncontrado.toLowerCase().replace(/^os[-_]/i, "");
        if (numOSStr === osCodeEncontrado.toLowerCase() || numOSLimpo === codeLimpo) {
          score += 2000; // Prioridade absoluta para o código exato lido
        }
      }

      if (numeroBusca && (numOSStr === numeroBusca || numOSLimpo === numeroBusca)) score += 95;
      score += pontuarTexto(os.cliente?.nome || os.cliente);
      score += pontuarTexto(os.equipamento);
      score += pontuarTexto(os.defeito || os.servicos || os.problema);
      score += pontuarTexto(os.tecnico);

      if (score >= 15) {
        const idFinal = os.numeroOS || os.numero_os || os.numero || os.id;
        const clienteNome = os.cliente?.nome || os.cliente || "Não informado";
        const equipNome = `${os.equipamento?.marca || os.equipamento || ""} ${os.equipamento?.modelo || ""}`.trim() || "-";

        resultados.push({
          score,
          tipoEntidade: "Ordem de Serviço (O.S)",
          tipoFormatado: `Ordem de Serviço nº ${idFinal}`,
          icone: "🛠️",
          id: idFinal,
          tituloDestaque: `O.S. nº ${idFinal}`,
          subtituloDestaque: `Cliente: ${clienteNome} • Equipamento: ${equipNome}`,
          valorPrincipal: os.valorTotal || os.valor || os.custos,
          labelValor: "Valor Total da O.S",
          status: os.status || "Pendente",
          dataRef: formatarDataBR(os.data || os.dataEntrada || os.criadoEm),
          nomeModulo: "Ordens de Serviço",
          rota: "/ordem-servico",
          descricao: `Cliente: ${clienteNome}\nEquipamento: ${equipNome}\nServiços/Defeito: ${os.servicos || os.defeito || os.problema || "Manutenção / Reparo"}\nTécnico: ${os.tecnico || "Josafá Santos"}`,
          detalhes: [
            { label: "Código de Registro (OS)", value: String(idFinal) },
            { label: "Cliente", value: clienteNome },
            { label: "Telefone do Cliente", value: os.cliente?.telefone || os.telefone || "-" },
            { label: "CPF / CNPJ", value: os.cliente?.documento || os.documento || "-" },
            { label: "Equipamento / Aparelho", value: equipNome },
            { label: "Serviços Executados", value: os.servicos || os.defeito || os.problema || "Manutenção / Reparo" },
            { label: "Técnico Responsável", value: os.tecnico || "Josafá Santos" },
            { label: "Status da O.S", value: os.status || "Pendente" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em ordens de serviço:", e);
  }

  // 4. BUSCA EM ATENDIMENTO & CHAMADOS
  try {
    const chamados = JSON.parse(localStorage.getItem("chamados_db") || "[]");
    for (const ch of chamados) {
      if (!ch) continue;
      let score = 0;
      if (isBuscaChamados) score += 40;
      if (isBuscaGeral) score += 25;
      const prot = String(ch.protocolo || ch.id || "").toUpperCase();
      if (protocoloBusca && prot.includes(protocoloBusca)) score += 110;
      if (numeroBusca && prot.includes(numeroBusca)) score += 80;
      score += pontuarTexto(ch.assunto);
      score += pontuarTexto(ch.clienteNome);
      score += pontuarTexto(ch.categoria);
      score += pontuarTexto(ch.descricao);

      if (score >= 15) {
        resultados.push({
          score,
          tipoEntidade: "Atendimento & Chamados",
          tipoFormatado: `Chamado #${ch.id || ch.protocolo}`,
          icone: "🎧",
          id: ch.id || ch.protocolo,
          tituloDestaque: `Chamado #${ch.id || ch.protocolo}`,
          subtituloDestaque: `Assunto: ${ch.assunto || "Atendimento Técnico"}`,
          status: ch.status || "Aberto",
          dataRef: ch.dataCriacao || "Recente",
          nomeModulo: "Atendimentos",
          rota: "/chamados",
          descricao: `Solicitante: ${ch.clienteNome || "N/A"}\nCategoria: ${ch.categoria || "Suporte Técnico"}\n\nDescrição:\n${ch.descricao || "Sem detalhes"}`,
          detalhes: [
            { label: "Protocolo", value: `#${ch.id || ch.protocolo}` },
            { label: "Solicitante", value: ch.clienteNome || "Não informado" },
            { label: "E-mail", value: ch.clienteEmail || "Não informado" },
            { label: "Categoria", value: ch.categoria || "Suporte Técnico" },
            { label: "Data de Abertura", value: ch.dataCriacao || "Não informada" },
            { label: "Status Atual", value: ch.status || "Aberto" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em chamados:", e);
  }

  // 5. BUSCA EM PREVENÇÃO DE PERDAS
  try {
    const ocorrencias = JSON.parse(localStorage.getItem("jsa_ocorrencias_prevencao") || "[]");
    for (const oc of ocorrencias) {
      if (!oc) continue;
      let score = 0;
      if (isBuscaPrevencao) score += 40;
      if (isBuscaGeral) score += 25;
      const numOc = String(oc.numero || oc.id || "").toUpperCase();
      if (numeroBusca && numOc.includes(numeroBusca)) score += 95;
      score += pontuarTexto(oc.tipoOcorrencia);
      score += pontuarTexto(oc.setor);
      score += pontuarTexto(oc.resumoFatos);

      if (score >= 15) {
        resultados.push({
          score,
          tipoEntidade: "Prevenção de Perdas",
          tipoFormatado: `Ocorrência #${oc.numero || oc.id}`,
          icone: "🛡️",
          id: oc.numero || oc.id,
          tituloDestaque: `Ocorrência #${oc.numero || oc.id}`,
          subtituloDestaque: `${oc.tipoOcorrencia || "Ocorrência"} - Setor ${oc.setor || "Geral"}`,
          valorPrincipal: oc.prejuizoEstimado,
          labelValor: "Prejuízo Estimado",
          status: oc.status || "Em Andamento",
          dataRef: oc.dataHora || oc.data,
          nomeModulo: "Prevenção de Perdas",
          rota: "/prevencao",
          descricao: `Resumo dos Fatos:\n${oc.resumoFatos || "Sem relato detalhado"}`,
          detalhes: [
            { label: "Número / Protocolo", value: `#${oc.numero || oc.id}` },
            { label: "Tipo de Ocorrência", value: oc.tipoOcorrencia || "Ocorrência" },
            { label: "Setor / Filial", value: oc.setor || oc.filial || "Geral" },
            { label: "Data e Hora", value: oc.dataHora || oc.data || "Não informada" },
            { label: "Mercadoria Recuperada", value: formatarMoedaBR(oc.valorRecuperado) },
            { label: "Status", value: oc.status || "Em Andamento" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em prevencao:", e);
  }

  // 6. BUSCA EM CONTROLE DE UNIFORMES (APENAS SE NÃO FOR BUSCA DE OS)
  if (!osCodeEncontrado && !isBuscaOrdens) {
    try {
      const movs = JSON.parse(localStorage.getItem("jsa_uniformes_movimentacoes") || "[]");
      for (const un of movs) {
        if (!un) continue;
        let score = 0;
        if (isBuscaUniformes) score += 40;
        if (isBuscaGeral) score += 20;

        if (uniCodeEncontrado) {
          const numUn = String(un.numeroGuia || un.numero || un.id || "").toLowerCase();
          if (numUn === uniCodeEncontrado.toLowerCase()) score += 2000;
        }

        // Não pontua por ID casual (ex: 192 de IP) a menos que seja busca explícita de uniformes
        if (numeroBusca && isBuscaUniformes && (String(un.numeroGuia) === numeroBusca || String(un.id) === numeroBusca)) {
          score += 90;
        }

        score += pontuarTexto(un.funcionario || un.colaborador);
        score += pontuarTexto(un.cpf);
        score += pontuarTexto(un.departamento);
        score += pontuarTexto(un.peca || un.tipoUniforme);

        if (score >= 15) {
          resultados.push({
            score,
            tipoEntidade: "Controle de Uniformes",
            tipoFormatado: `Guia de Uniforme #${un.numeroGuia || un.id || "GUIA"}`,
            icone: "👔",
            id: un.numeroGuia || un.id,
            tituloDestaque: `${un.tipoMovimento || "Entrega"} - ${un.funcionario || un.colaborador || "Colaborador"}`,
            subtituloDestaque: `${un.peca || un.tipoUniforme || "Uniforme"} (Qtd: ${un.quantidade || 1})`,
            status: "Registrado",
            dataRef: formatarDataBR(un.data),
            nomeModulo: "Controle de Uniformes",
            rota: "/uniformes",
            descricao: `Colaborador: ${un.funcionario || un.colaborador || "N/A"}\nCPF: ${un.cpf || "N/A"}\nDepartamento: ${un.departamento || "N/A"}\nItem: ${un.peca || un.tipoUniforme || "N/A"}`,
            detalhes: [
              { label: "Funcionário / Colaborador", value: un.funcionario || un.colaborador || "Não informado" },
              { label: "CPF", value: un.cpf || "Não informado" },
              { label: "Departamento / Setor", value: un.departamento || "Não informado" },
              { label: "Peça / Tipo de Uniforme", value: un.peca || un.tipoUniforme || "Não informado" },
              { label: "Quantidade", value: String(un.quantidade || 1) },
              { label: "Data de Registro", value: formatarDataBR(un.data) },
            ],
          });
        }
      }
    } catch (e) {
      console.warn("Aviso ao buscar em uniformes:", e);
    }
  }

  // 7. BUSCA EM CONTRATOS DE INTERNET / PROVEDOR
  try {
    const contratosInt = JSON.parse(localStorage.getItem("contratosInternet") || "[]");
    for (const c of contratosInt) {
      if (!c) continue;
      let score = 0;
      if (isBuscaInternet) score += 40;
      if (isBuscaGeral) score += 25;
      const idStr = String(c.id || "");
      if (numeroBusca && idStr.includes(numeroBusca)) score += 90;
      if (valorBusca && Math.abs(Number(c.valorPlano || c.valor || 0) - valorBusca) < 0.05) score += 40;
      score += pontuarTexto(c.nome || c.cliente);
      score += pontuarTexto(c.cpf);
      score += pontuarTexto(c.telefone);
      score += pontuarTexto(c.endereco);
      score += pontuarTexto(c.plano);
      if (c.velocidade && (limpa.includes(`${c.velocidade} mega`) || limpa.includes(`${c.velocidade}mb`) || limpa.includes(`${c.velocidade} mbps`))) {
        score += 45;
      }
      if (limpa.includes("bloqueado") && (c.bloqueado || c.statusNavegacao === "Bloqueada")) score += 35;
      if (limpa.includes("ativo") && !c.bloqueado && c.statusNavegacao !== "Bloqueada") score += 20;

      if (score >= 15) {
        const isBloq = Boolean(c.bloqueado || c.statusNavegacao === "Bloqueada");
        resultados.push({
          score,
          tipoEntidade: "Contrato Internet / Provedor",
          tipoFormatado: `Assinante Internet (${c.velocidade || 0} Mbps)`,
          icone: "🌐",
          id: c.id || "NET",
          tituloDestaque: c.nome || c.cliente || `Assinante #${c.id}`,
          subtituloDestaque: `${c.plano || "Plano Fibra Óptica"} • ${c.velocidade || 0} Mbps • ${c.endereco || "Endereço não informado"}`,
          valorPrincipal: c.valorPlano || c.valor,
          labelValor: "Mensalidade do Plano",
          status: isBloq ? "Bloqueado" : "Ativo",
          dataRef: formatarDataBR(c.createdAt || c.dataCadastro),
          nomeModulo: "Contrato Internet",
          rota: "/contrato-internet",
          termoBusca: c.nome || c.cpf || String(c.id),
          descricao: `Assinante: ${c.nome || c.cliente || "N/A"}\nVelocidade: ${c.velocidade || 0} Mbps\nEndereço: ${c.endereco || "N/A"}\nStatus da Conexão: ${isBloq ? "🔴 Bloqueada" : "🟢 Ativa / Liberada"}`,
          detalhes: [
            { label: "Assinante / Cliente", value: c.nome || c.cliente || "Não informado" },
            { label: "Plano & Velocidade", value: `${c.velocidade || 0} Mbps (${c.plano || "Fibra Óptica"})` },
            { label: "Mensalidade", value: formatarMoedaBR(c.valorPlano || c.valor) },
            { label: "CPF / Documento", value: c.cpf || "Não informado" },
            { label: "Telefone / WhatsApp", value: c.telefone || "Não informado" },
            { label: "Endereço de Instalação", value: c.endereco || "Não informado" },
            { label: "Fidelidade 12 Meses", value: c.fidelidade || "Sim" },
            { label: "Status da Navegação", value: isBloq ? "🔴 Bloqueada" : "🟢 Ativa / Liberada" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em contratos de internet:", e);
  }

  // 8. BUSCA EM GESTÃO DE CONTRATOS (EMPRESARIAIS)
  try {
    const contratosGerais = listarContratos() || JSON.parse(localStorage.getItem("contratos") || "[]");
    for (const c of contratosGerais) {
      if (!c) continue;
      let score = 0;
      if (isBuscaContratos) score += 40;
      if (isBuscaGeral) score += 25;
      if (numeroBusca && String(c.id) === numeroBusca) score += 90;
      if (valorBusca && Math.abs(Number(c.valor || 0) - valorBusca) < 0.05) score += 40;
      score += pontuarTexto(c.parceiro);
      score += pontuarTexto(c.descricao);

      if (score >= 15) {
        resultados.push({
          score,
          tipoEntidade: "Gestão de Contratos",
          tipoFormatado: `Contrato: ${c.parceiro || "Empresa"}`,
          icone: "📝",
          id: c.id || "CTR",
          tituloDestaque: c.parceiro || `Contrato #${c.id}`,
          subtituloDestaque: c.descricao || "Contrato de Prestação de Serviços",
          valorPrincipal: c.valor,
          labelValor: "Valor do Contrato",
          status: "Vigente",
          dataRef: formatarDataBR(c.vencimento),
          nomeModulo: "Gestão de Contratos",
          rota: "/contratos",
          termoBusca: c.parceiro || c.descricao,
          descricao: `Contratante: ${c.parceiro || "N/A"}\nObjeto: ${c.descricao || "N/A"}\nValor: ${formatarMoedaBR(c.valor)}`,
          detalhes: [
            { label: "Contratante / Parceiro", value: c.parceiro || "Não informado" },
            { label: "Objeto do Contrato", value: c.descricao || "Prestação de Serviços" },
            { label: "Valor Total", value: formatarMoedaBR(c.valor) },
            { label: "Vencimento", value: formatarDataBR(c.vencimento) },
            { label: "Status", value: "Vigente / Ativo" },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em contratos gerais:", e);
  }

  // 9. BUSCA EM CONTROLE DE ESTOQUE / PRODUTOS
  try {
    const produtos = listarProdutos() || JSON.parse(localStorage.getItem("produtos") || "[]");
    for (const p of produtos) {
      if (!p) continue;
      let score = 0;
      if (isBuscaEstoque) score += 40;
      if (isBuscaGeral) score += 25;
      if (numeroBusca && (String(p.codigo) === numeroBusca || String(p.id) === numeroBusca)) score += 95;
      score += pontuarTexto(p.nome);
      score += pontuarTexto(p.codigo);
      score += pontuarTexto(p.categoria);
      score += pontuarTexto(p.descricao);
      const qtd = Number(p.quantidade ?? p.estoque ?? 0);
      if (limpa.includes("falta") || limpa.includes("esgotado") || limpa.includes("baixo")) {
        if (qtd <= 5) score += 35;
      }

      if (score >= 15) {
        const isEsgotado = qtd <= 0;
        const isBaixo = qtd > 0 && qtd <= 5;
        const statusProd = isEsgotado ? "Esgotado" : (isBaixo ? "Estoque Baixo" : "Disponível");

        resultados.push({
          score,
          tipoEntidade: "Controle de Estoque",
          tipoFormatado: `Produto: ${p.nome}`,
          icone: "📦",
          id: p.codigo || p.id || "PROD",
          tituloDestaque: p.nome || `Item #${p.id}`,
          subtituloDestaque: `Qtd em Estoque: ${qtd} un • Categoria: ${p.categoria || "Geral"}`,
          valorPrincipal: p.precoVenda || p.preco || p.valor,
          labelValor: "Preço Unitário",
          status: statusProd,
          dataRef: p.codigo ? `Cód: ${p.codigo}` : "",
          nomeModulo: "Controle de Estoque",
          rota: "/estoque",
          termoBusca: p.nome || p.codigo,
          descricao: `Item: ${p.nome || "N/A"}\nCódigo: ${p.codigo || "N/A"}\nEstoque Atual: ${qtd} un\nPreço: ${formatarMoedaBR(p.precoVenda || p.preco)}`,
          detalhes: [
            { label: "Produto / Item", value: p.nome || "Não informado" },
            { label: "Código de Barras / SKU", value: p.codigo || "S/C" },
            { label: "Quantidade Disponível", value: `${qtd} unidade(s)` },
            { label: "Categoria", value: p.categoria || "Geral" },
            { label: "Preço de Venda", value: formatarMoedaBR(p.precoVenda || p.preco) },
            { label: "Status do Estoque", value: isEsgotado ? "🔴 Esgotado" : (isBaixo ? "🟡 Estoque Baixo" : "🟢 Disponível") },
          ],
        });
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em estoque:", e);
  }

  // 10. BUSCA EM USUÁRIOS DO SISTEMA (SE ADMIN OU BUSCA DE CONTAS)
  try {
    const rawUsers = localStorage.getItem("users") || localStorage.getItem("auth_users") || "[]";
    const usersList = JSON.parse(rawUsers);
    if (Array.isArray(usersList)) {
      for (const u of usersList) {
        if (!u) continue;
        let score = 0;
        if (isBuscaUsuarios) score += 40;
        score += pontuarTexto(u.name || u.nome || u.username);
        score += pontuarTexto(u.email);
        score += pontuarTexto(u.filial);

        if (score >= 20) {
          resultados.push({
            score,
            tipoEntidade: "Usuários & Acessos",
            tipoFormatado: `Usuário (${u.role || "USER"})`,
            icone: "👤",
            id: u.id || u.email,
            tituloDestaque: u.name || u.nome || u.username || u.email,
            subtituloDestaque: `${u.email} • Filial: ${u.filial || "Filial 1"}`,
            status: u.blocked ? "Bloqueado" : (u.status || "Ativo"),
            nomeModulo: "Painel de Usuários",
            rota: "/admin/users",
            termoBusca: u.name || u.email,
            descricao: `Nome: ${u.name || u.nome || "N/A"}\nE-mail: ${u.email}\nNível: ${u.role || "USER"}\nFilial: ${u.filial || "Filial 1"}`,
            detalhes: [
              { label: "Nome", value: u.name || u.nome || u.username || "Não informado" },
              { label: "E-mail", value: u.email || "Não informado" },
              { label: "Nível / Papel", value: u.role || "USER" },
              { label: "Filial Cadastrada", value: u.filial || "Filial 1" },
              { label: "Situação", value: u.blocked ? "🔴 Bloqueado" : "🟢 Ativo / Liberado" },
            ],
          });
        }
      }
    }
  } catch (e) {
    console.warn("Aviso ao buscar em usuários:", e);
  }

  // 11. BUSCA EM SALÃO DE BELEZA (AGENDAMENTOS E PROCEDIMENTOS)
  if (verificarAcessoUsuario("salao-beleza", userObj)) {
    try {
      const agendamentos = listarAgendamentos() || [];
      const servicos = listarServicos() || [];

      for (const ag of agendamentos) {
        if (!ag) continue;
        let score = 0;
        if (limpa.includes("salao") || limpa.includes("studio") || limpa.includes("lash") || limpa.includes("agendamento")) score += 40;
        score += pontuarTexto(ag.clienteNome);
        score += pontuarTexto(ag.servicoNome);
        score += pontuarTexto(ag.profissionalNome);
        score += pontuarTexto(ag.clienteTelefone);

        if (score >= 15) {
          resultados.push({
            score,
            tipoEntidade: "Salão de Beleza",
            tipoFormatado: `Agendamento: ${ag.clienteNome || "Cliente"}`,
            icone: "💇‍♀️",
            id: ag.id || "AG",
            tituloDestaque: `${ag.clienteNome || "Cliente"} (${ag.horario || "Horário"})`,
            subtituloDestaque: `${ag.servicoNome || "Procedimento"} • ${ag.profissionalNome || "Profissional"} • ${formatarDataBR(ag.data)}`,
            valorPrincipal: ag.valor || 0,
            labelValor: "Valor do Procedimento",
            status: ag.status || "Confirmado",
            dataRef: formatarDataBR(ag.data),
            nomeModulo: "Salão de Beleza",
            rota: "/salao-beleza",
            termoBusca: ag.clienteNome || ag.servicoNome || "salao",
            descricao: `Cliente: ${ag.clienteNome}\nProcedimento: ${ag.servicoNome}\nData: ${ag.data} às ${ag.horario}\nProfissional: ${ag.profissionalNome}`,
            detalhes: [
              { label: "Cliente", value: ag.clienteNome || "N/A" },
              { label: "Telefone / WhatsApp", value: ag.clienteTelefone || "Não informado" },
              { label: "Procedimento", value: ag.servicoNome || "N/A" },
              { label: "Data e Horário", value: `${formatarDataBR(ag.data)} às ${ag.horario || "--:--"}` },
              { label: "Profissional", value: ag.profissionalNome || "N/A" },
              { label: "Valor", value: formatarMoedaBR(ag.valor || 0) },
              { label: "Status", value: ag.status || "Confirmado" },
            ],
          });
        }
      }

      for (const s of servicos) {
        if (!s) continue;
        let score = 0;
        if (limpa.includes("salao") || limpa.includes("procedimento") || limpa.includes("lash") || limpa.includes("cilios")) score += 35;
        score += pontuarTexto(s.nome);
        score += pontuarTexto(s.especialidade);
        score += pontuarTexto(s.descricao);

        if (score >= 15) {
          resultados.push({
            score,
            tipoEntidade: "Salão de Beleza",
            tipoFormatado: `Procedimento: ${s.nome}`,
            icone: "💅",
            id: s.id || "SERV",
            tituloDestaque: s.nome || "Procedimento",
            subtituloDestaque: `${s.especialidade || "Especialidade"} • Duração: ${s.duracaoMin || 60} min • ${formatarMoedaBR(s.preco || 0)}`,
            valorPrincipal: s.preco || 0,
            labelValor: "Valor",
            status: s.ativo !== false ? "Ativo" : "Inativo",
            dataRef: "Catálogo",
            nomeModulo: "Salão de Beleza",
            rota: "/salao-beleza",
            termoBusca: s.nome || "salao",
            descricao: `Procedimento: ${s.nome}\nEspecialidade: ${s.especialidade}\nDuração: ${s.duracaoMin || 60} min\nValor: ${formatarMoedaBR(s.preco || 0)}`,
            detalhes: [
              { label: "Procedimento", value: s.nome },
              { label: "Especialidade", value: s.especialidade || "Geral" },
              { label: "Duração Estimada", value: `${s.duracaoMin || 60} minutos` },
              { label: "Valor", value: formatarMoedaBR(s.preco || 0) },
              { label: "Descrição", value: s.descricao || "Sem observações" },
            ],
          });
        }
      }
    } catch (e) {
      console.warn("Aviso ao buscar em salão:", e);
    }
  }

  // Ordena por pontuação de relevância decrescente
  resultados.sort((a, b) => b.score - a.score);
  return resultados;
};

// =========================================================================
// HELPER PARA NAVEGAÇÃO CONTEXTUAL PROFUNDA (DEEP LINKING COM AUTO-FILTRO)
// =========================================================================
export const handleNavegarComContexto = (rota, termoContexto, navigate) => {
  if (termoContexto) {
    try {
      sessionStorage.setItem("jsa_busca_contexto", String(termoContexto));
    } catch {}
  }
  if (rota) {
    if (typeof navigate === "function") {
      navigate(rota);
    }
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("jsa_navegacao_contexto", {
          detail: { rota, termo: termoContexto },
        })
      );
    }, 120);
  }
};

// =========================================================================
// CONSULTAS ANALÍTICAS & INTELIGÊNCIA EM TEMPO REAL
// Responde a dúvidas financeiras, operacionais, clientes de internet e estoque
// =========================================================================
export const analisarConsultasAnaliticas = (perguntaOriginal, userObj) => {
  if (!perguntaOriginal || typeof perguntaOriginal !== "string") return null;

  const limpa = perguntaOriginal
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  const hojeISO = new Date().toISOString().slice(0, 10);

  // 1. CONTAS A PAGAR / DESPESAS / VENCIDAS
  const isConsultaPagar =
    (limpa.includes("a pagar") ||
      limpa.includes("contas a pagar") ||
      limpa.includes("despesas") ||
      limpa.includes("quanto temos a pagar") ||
      limpa.includes("quanto temos que pagar") ||
      limpa.includes("total a pagar") ||
      limpa.includes("vencidas") ||
      limpa.includes("contas vencidas") ||
      limpa.includes("o que tem pra pagar") ||
      limpa.includes("pagamentos pendentes")) &&
    !limpa.includes("receber");

  if (isConsultaPagar) {
    try {
      const contas = listarContas() || JSON.parse(localStorage.getItem("contas_db") || localStorage.getItem("contas") || "[]");
      const contasPagar = contas.filter((c) => c && c.tipo === "Pagar");
      const pendentes = contasPagar.filter((c) => c.status !== "Pago");
      const pagas = contasPagar.filter((c) => c.status === "Pago");

      const totalPendentes = pendentes.reduce((acc, c) => acc + Number(c.valor || 0), 0);
      const totalPagas = pagas.reduce((acc, c) => acc + Number(c.valor || 0), 0);

      const vencidas = pendentes.filter((c) => c.vencimento && c.vencimento.slice(0, 10) < hojeISO);
      const totalVencidas = vencidas.reduce((acc, c) => acc + Number(c.valor || 0), 0);

      // Top contas pendentes para os cards
      const topCards = pendentes.slice(0, 4).map((c) => ({
        icone: "💸",
        tipoEntidade: "Gestão de Contas",
        tipoFormatado: "Conta a Pagar",
        status: c.vencimento && c.vencimento.slice(0, 10) < hojeISO ? "Vencida" : (c.status || "Pendente"),
        tituloDestaque: c.descricao || `Conta #${c.codigo || c.id}`,
        subtituloDestaque: `Vencimento: ${formatarDataBR(c.vencimento)} • ${c.fornecedor || c.categoria || "Geral"}`,
        valorPrincipal: c.valor,
        labelValor: "Valor a Pagar",
        rota: "/contas",
        termoBusca: c.descricao || c.codigo || "Pagar",
        itemOriginal: {
          tipoEntidade: "Gestão de Contas",
          tipoFormatado: "Conta a Pagar",
          tituloDestaque: c.descricao || `Conta #${c.codigo || c.id}`,
          valorPrincipal: c.valor,
          status: c.status || "Pendente",
          dataRef: formatarDataBR(c.vencimento),
          nomeModulo: "Gestão de Contas",
          rota: "/contas",
          detalhes: [
            { label: "Descrição", value: c.descricao || "Sem descrição" },
            { label: "Valor", value: formatarMoedaBR(c.valor) },
            { label: "Vencimento", value: formatarDataBR(c.vencimento) },
            { label: "Fornecedor", value: c.fornecedor || "Não informado" },
            { label: "Status", value: c.status || "Pendente" },
          ],
        },
      }));

      const metricas = [
        { rotulo: "Pendente a Pagar", valor: formatarMoedaBR(totalPendentes), cor: "danger", icone: "💸" },
        { rotulo: "Contas Vencidas", valor: `${vencidas.length} (${formatarMoedaBR(totalVencidas)})`, cor: vencidas.length > 0 ? "danger" : "success", icone: "⚠️" },
        { rotulo: "Quitadas / Pagas", valor: `${pagas.length} (${formatarMoedaBR(totalPagas)})`, cor: "success", icone: "✅" },
      ];

      return {
        sucesso: true,
        texto: `💳 **Análise Financeira em Tempo Real: Contas a Pagar**\n\n• **Total Pendente a Pagar**: **${formatarMoedaBR(totalPendentes)}** distribuídos em **${pendentes.length} conta(s)**.\n• **Contas em Atraso / Vencidas**: **${vencidas.length} conta(s)** somando **${formatarMoedaBR(totalVencidas)}**.\n• **Total Quitado**: **${formatarMoedaBR(totalPagas)}** (${pagas.length} contas).\n\n👇 *Abaixo gerei os atalhos analíticos dos lançamentos mais prioritários para você inspecionar ou pagar:*`,
        metricasSintese: metricas,
        cardsResultados: topCards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Gestão de Contas (A Pagar)",
        acaoRota: "/contas",
        termoContexto: "Pagar",
        temBotaoWhats: false,
      };
    } catch (err) {
      console.warn("Erro ao analisar contas a pagar:", err);
    }
  }

  // 2. CONTAS A RECEBER / FATURAMENTO / ENTRADAS
  const isConsultaReceber =
    (limpa.includes("a receber") ||
      limpa.includes("contas a receber") ||
      limpa.includes("receitas") ||
      limpa.includes("quanto temos a receber") ||
      limpa.includes("total a receber") ||
      limpa.includes("previsao de entrada") ||
      limpa.includes("previsao de receita") ||
      limpa.includes("o que tem pra receber") ||
      limpa.includes("entradas previstas")) &&
    !limpa.includes("pagar");

  if (isConsultaReceber) {
    try {
      const contas = listarContas() || JSON.parse(localStorage.getItem("contas_db") || localStorage.getItem("contas") || "[]");
      const contasReceber = contas.filter((c) => c && (c.tipo === "Receber" || c.tipoConta === "Receber"));
      const pendentes = contasReceber.filter((c) => c.status !== "Pago");
      const recebidas = contasReceber.filter((c) => c.status === "Pago");

      const totalPendentes = pendentes.reduce((acc, c) => acc + Number(c.valor || 0), 0);
      const totalRecebidas = recebidas.reduce((acc, c) => acc + Number(c.valor || 0), 0);

      const topCards = pendentes.slice(0, 4).map((c) => ({
        icone: "💰",
        tipoEntidade: "Gestão de Contas",
        tipoFormatado: "Conta a Receber",
        status: c.status || "Pendente",
        tituloDestaque: c.descricao || `Recebimento #${c.codigo || c.id}`,
        subtituloDestaque: `Vencimento: ${formatarDataBR(c.vencimento)} • ${c.cliente || c.categoria || "Geral"}`,
        valorPrincipal: c.valor,
        labelValor: "Valor a Receber",
        rota: "/contas",
        termoBusca: c.descricao || c.codigo || "Receber",
        itemOriginal: {
          tipoEntidade: "Gestão de Contas",
          tipoFormatado: "Conta a Receber",
          tituloDestaque: c.descricao || `Conta #${c.codigo || c.id}`,
          valorPrincipal: c.valor,
          status: c.status || "Pendente",
          dataRef: formatarDataBR(c.vencimento),
          nomeModulo: "Gestão de Contas",
          rota: "/contas",
          detalhes: [
            { label: "Descrição", value: c.descricao || "Sem descrição" },
            { label: "Valor", value: formatarMoedaBR(c.valor) },
            { label: "Vencimento", value: formatarDataBR(c.vencimento) },
            { label: "Cliente", value: c.cliente || "Não informado" },
            { label: "Status", value: c.status || "Pendente" },
          ],
        },
      }));

      const metricas = [
        { rotulo: "Pendente a Receber", valor: formatarMoedaBR(totalPendentes), cor: "success", icone: "💰" },
        { rotulo: "Recebimentos Concluídos", valor: `${recebidas.length} (${formatarMoedaBR(totalRecebidas)})`, cor: "info", icone: "📥" },
        { rotulo: "Total de Previsões", valor: `${contasReceber.length} lançamentos`, cor: "warning", icone: "📊" },
      ];

      return {
        sucesso: true,
        texto: `💰 **Análise Financeira em Tempo Real: Contas a Receber**\n\n• **Total Pendente a Receber**: **${formatarMoedaBR(totalPendentes)}** distribuídos em **${pendentes.length} previsão(ões)**.\n• **Já Recebido e Liquidado**: **${formatarMoedaBR(totalRecebidas)}** (${recebidas.length} títulos).\n\n👇 *Abaixo você confere os recebimentos pendentes mais próximos:*`,
        metricasSintese: metricas,
        cardsResultados: topCards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Gestão de Contas (A Receber)",
        acaoRota: "/contas",
        termoContexto: "Receber",
        temBotaoWhats: false,
      };
    } catch (err) {
      console.warn("Erro ao analisar contas a receber:", err);
    }
  }

  // 3. FLUXO DE CAIXA / SALDO PROJETADO / BALANÇO GERAL
  const isConsultaFluxo =
    limpa.includes("fluxo de caixa") ||
    limpa.includes("saldo do caixa") ||
    limpa.includes("saldo financeiro") ||
    limpa.includes("balanco") ||
    limpa.includes("situacao financeira") ||
    limpa.includes("como esta o financeiro") ||
    limpa.includes("como estao as contas");

  if (isConsultaFluxo) {
    try {
      const contas = listarContas() || JSON.parse(localStorage.getItem("contas_db") || localStorage.getItem("contas") || "[]");
      let totalPagar = 0;
      let totalReceber = 0;

      contas.forEach((c) => {
        if (!c) return;
        const val = Number(c.valor || 0);
        if (c.tipo === "Pagar") totalPagar += val;
        else if (c.tipo === "Receber" || c.tipoConta === "Receber") totalReceber += val;
      });

      const saldoProjetado = totalReceber - totalPagar;

      const metricas = [
        { rotulo: "Receitas Previstas", valor: formatarMoedaBR(totalReceber), cor: "success", icone: "📈" },
        { rotulo: "Despesas Previstas", valor: formatarMoedaBR(totalPagar), cor: "danger", icone: "📉" },
        { rotulo: "Saldo Projetado", valor: formatarMoedaBR(saldoProjetado), cor: saldoProjetado >= 0 ? "success" : "danger", icone: "📊" },
      ];

      return {
        sucesso: true,
        texto: `📈 **Balanço & Projeção do Fluxo de Caixa JSA**\n\n• **Entradas / Receitas Previstas**: **${formatarMoedaBR(totalReceber)}**\n• **Saídas / Despesas Previstas**: **${formatarMoedaBR(totalPagar)}**\n• **Saldo Líquido Projetado**: **${formatarMoedaBR(saldoProjetado)}** (${saldoProjetado >= 0 ? "🟢 Superávit Positivo" : "🔴 Atenção: Déficit Previsto"})\n\nVocê pode analisar as movimentações diárias na tela de **Fluxo de Caixa** ou inspecionar cada conta:`,
        metricasSintese: metricas,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Tela de Fluxo de Caixa",
        acaoRota: "/fluxo",
        temBotaoWhats: false,
      };
    } catch (err) {}
  }

  // 4. CONTRATOS DE INTERNET / PROVEDOR / ASSINANTES
  const isConsultaInternet =
    limpa.includes("assinantes") ||
    limpa.includes("clientes de internet") ||
    limpa.includes("provedor") ||
    limpa.includes("bloqueados internet") ||
    limpa.includes("conexao bloqueada") ||
    limpa.includes("quantos clientes de internet") ||
    limpa.includes("planos de internet") ||
    limpa.includes("velocidade de internet");

  if (isConsultaInternet) {
    try {
      const contratosInt = JSON.parse(localStorage.getItem("contratosInternet") || "[]");
      const totalAssinantes = contratosInt.length;
      const bloqueados = contratosInt.filter((c) => c && (c.bloqueado || c.statusNavegacao === "Bloqueada"));
      const ativos = contratosInt.filter((c) => c && !c.bloqueado && c.statusNavegacao !== "Bloqueada");
      const totalMbps = contratosInt.reduce((acc, c) => acc + Number(c.velocidade || 0), 0);
      const mrrEstimado = ativos.reduce((acc, c) => acc + Number(c.valorPlano || c.valor || 0), 0);

      const metricas = [
        { rotulo: "Total de Assinantes", valor: `${totalAssinantes} clientes`, cor: "info", icone: "🌐" },
        { rotulo: "Conexões Ativas", valor: `${ativos.length} online`, cor: "success", icone: "🟢" },
        { rotulo: "Conexões Bloqueadas", valor: `${bloqueados.length} clientes`, cor: bloqueados.length > 0 ? "danger" : "success", icone: "🔒" },
        { rotulo: "MRR Ativo Estimado", valor: formatarMoedaBR(mrrEstimado), cor: "success", icone: "💵" },
      ];

      const topCards = (bloqueados.length > 0 ? bloqueados : contratosInt).slice(0, 4).map((c) => ({
        icone: "🌐",
        tipoEntidade: "Contrato Internet / Provedor",
        tipoFormatado: `Assinante (${c.velocidade || 0} Mbps)`,
        status: (c.bloqueado || c.statusNavegacao === "Bloqueada") ? "Bloqueado" : "Ativo",
        tituloDestaque: c.nome || c.cliente || `Assinante #${c.id}`,
        subtituloDestaque: `${c.plano || "Plano Fibra"} • ${c.velocidade || 0} Mbps • ${c.endereco || "Endereço não informado"}`,
        valorPrincipal: c.valorPlano || c.valor,
        labelValor: "Mensalidade",
        rota: "/contrato-internet",
        termoBusca: c.nome || c.cpf || String(c.id),
        itemOriginal: {
          tipoEntidade: "Contrato Internet / Provedor",
          tipoFormatado: `Assinante Internet (${c.velocidade || 0} Mbps)`,
          tituloDestaque: c.nome || c.cliente || `Assinante #${c.id}`,
          valorPrincipal: c.valorPlano || c.valor,
          status: (c.bloqueado || c.statusNavegacao === "Bloqueada") ? "Bloqueado" : "Ativo",
          dataRef: formatarDataBR(c.createdAt),
          nomeModulo: "Contrato Internet",
          rota: "/contrato-internet",
          detalhes: [
            { label: "Assinante", value: c.nome || c.cliente || "Não informado" },
            { label: "Velocidade", value: `${c.velocidade || 0} Mbps` },
            { label: "Mensalidade", value: formatarMoedaBR(c.valorPlano || c.valor) },
            { label: "CPF", value: c.cpf || "Não informado" },
            { label: "Status da Navegação", value: (c.bloqueado || c.statusNavegacao === "Bloqueada") ? "🔴 Bloqueada" : "🟢 Ativa" },
          ],
        },
      }));

      return {
        sucesso: true,
        texto: `🌐 **Panorama dos Contratos de Internet / Provedor JSA**\n\n• **Base Total de Assinantes**: **${totalAssinantes} clientes cadastrados**.\n• **Conexões Ativas e Liberadas**: **${ativos.length} assinantes** gerando **${formatarMoedaBR(mrrEstimado)}/mês** de receita recorrente.\n• **Conexões Bloqueadas**: **${bloqueados.length} assinante(s)**.\n• **Banda Contratada Total**: **${totalMbps} Mbps** de capacidade em rede.\n\n👇 *Abaixo você confere os clientes para gestão rápida:*`,
        metricasSintese: metricas,
        cardsResultados: topCards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Contrato Internet / Provedor",
        acaoRota: "/contrato-internet",
        termoContexto: bloqueados.length > 0 ? "bloqueado" : "",
        temBotaoWhats: false,
      };
    } catch (err) {}
  }

  // 5. ATENDIMENTO & CHAMADOS / TICKETS
  const isConsultaChamados =
    limpa.includes("quantos chamados") ||
    limpa.includes("chamados abertos") ||
    limpa.includes("chamados pendentes") ||
    limpa.includes("tickets abertos") ||
    limpa.includes("tickets pendentes") ||
    limpa.includes("central de suporte") ||
    limpa.includes("chamados tecnicos");

  if (isConsultaChamados) {
    try {
      const rawChamados = localStorage.getItem("chamados_db") || localStorage.getItem("jsa_chamados_suporte") || "[]";
      const lista = JSON.parse(rawChamados);
      const abertos = lista.filter((c) => c && (c.status === "Aberto" || !c.status));
      const emAndamento = lista.filter((c) => c && c.status === "Em Andamento");
      const finalizados = lista.filter((c) => c && (c.status === "Finalizado" || c.status === "Concluído"));

      const metricas = [
        { rotulo: "Chamados Abertos", valor: `${abertos.length} pendentes`, cor: abertos.length > 0 ? "warning" : "success", icone: "🎧" },
        { rotulo: "Em Andamento", valor: `${emAndamento.length} tickets`, cor: "info", icone: "⏳" },
        { rotulo: "Concluídos", valor: `${finalizados.length} tickets`, cor: "success", icone: "✅" },
      ];

      const topCards = abertos.slice(0, 4).map((c) => ({
        icone: "🎧",
        tipoEntidade: "Atendimento & Chamados",
        tipoFormatado: `Chamado #${c.id || c.protocolo}`,
        status: c.status || "Aberto",
        tituloDestaque: `Chamado #${c.id || c.protocolo}`,
        subtituloDestaque: `${c.assunto || "Suporte Técnico"} • ${c.clienteNome || "Solicitante"}`,
        rota: "/chamados",
        termoBusca: c.protocolo || c.clienteNome || "Chamado",
        itemOriginal: {
          tipoEntidade: "Atendimento & Chamados",
          tipoFormatado: `Chamado #${c.id || c.protocolo}`,
          tituloDestaque: `Chamado #${c.id || c.protocolo}`,
          status: c.status || "Aberto",
          dataRef: c.dataCriacao || "Recente",
          nomeModulo: "Atendimentos",
          rota: "/chamados",
          detalhes: [
            { label: "Protocolo", value: `#${c.id || c.protocolo}` },
            { label: "Solicitante", value: c.clienteNome || "Não informado" },
            { label: "Assunto", value: c.assunto || "Suporte" },
            { label: "Status", value: c.status || "Aberto" },
          ],
        },
      }));

      return {
        sucesso: true,
        texto: `🎧 **Status da Central de Atendimento & Chamados**\n\n• **Chamados em Aberto (Aguardando Atendimento)**: **${abertos.length} ticket(s)**.\n• **Em Andamento com Técnicos**: **${emAndamento.length} ticket(s)**.\n• **Finalizados / Resolvidos**: **${finalizados.length} chamado(s)**.\n\n👇 *Confira os chamados prioritários em aberto:*`,
        metricasSintese: metricas,
        cardsResultados: topCards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Central de Atendimentos",
        acaoRota: "/chamados",
        temBotaoWhats: false,
      };
    } catch (err) {}
  }

  // 6. ESTOQUE / PRODUTOS EM FALTA OU CRÍTICOS
  const isConsultaEstoque =
    limpa.includes("produtos em falta") ||
    limpa.includes("estoque baixo") ||
    limpa.includes("produtos esgotados") ||
    limpa.includes("situacao do estoque") ||
    limpa.includes("itens em falta") ||
    limpa.includes("itens esgotados") ||
    limpa.includes("inventario de produtos") ||
    limpa.includes("almoxarifado");

  if (isConsultaEstoque) {
    try {
      const produtos = listarProdutos() || JSON.parse(localStorage.getItem("produtos") || "[]");
      const esgotados = produtos.filter((p) => Number(p.quantidade ?? p.estoque ?? 0) <= 0);
      const criticos = produtos.filter((p) => {
        const q = Number(p.quantidade ?? p.estoque ?? 0);
        return q > 0 && q <= 5;
      });
      const disponiveis = produtos.filter((p) => Number(p.quantidade ?? p.estoque ?? 0) > 5);

      const metricas = [
        { rotulo: "Total de Produtos", valor: `${produtos.length} itens`, cor: "info", icone: "📦" },
        { rotulo: "Itens Esgotados", valor: `${esgotados.length} itens`, cor: esgotados.length > 0 ? "danger" : "success", icone: "🚫" },
        { rotulo: "Estoque Baixo (<=5)", valor: `${criticos.length} itens`, cor: criticos.length > 0 ? "warning" : "success", icone: "⚠️" },
      ];

      const listaAlvo = [...esgotados, ...criticos].slice(0, 4);
      const topCards = listaAlvo.map((p) => {
        const q = Number(p.quantidade ?? p.estoque ?? 0);
        return {
          icone: "📦",
          tipoEntidade: "Controle de Estoque",
          tipoFormatado: `Produto: ${p.nome}`,
          status: q <= 0 ? "Esgotado" : "Estoque Baixo",
          tituloDestaque: p.nome || `Item #${p.id}`,
          subtituloDestaque: `Qtd: ${q} un • Preço: ${formatarMoedaBR(p.precoVenda || p.preco)}`,
          valorPrincipal: p.precoVenda || p.preco,
          labelValor: "Preço Unitário",
          rota: "/estoque",
          termoBusca: p.nome || p.codigo,
          itemOriginal: {
            tipoEntidade: "Controle de Estoque",
            tipoFormatado: `Produto: ${p.nome}`,
            tituloDestaque: p.nome,
            valorPrincipal: p.precoVenda || p.preco,
            status: q <= 0 ? "Esgotado" : "Estoque Baixo",
            nomeModulo: "Controle de Estoque",
            rota: "/estoque",
            detalhes: [
              { label: "Produto", value: p.nome },
              { label: "Estoque Atual", value: `${q} unidade(s)` },
              { label: "Preço", value: formatarMoedaBR(p.precoVenda || p.preco) },
              { label: "Categoria", value: p.categoria || "Geral" },
            ],
          },
        };
      });

      return {
        sucesso: true,
        texto: `📦 **Diagnóstico em Tempo Real do Controle de Estoque**\n\n• **Catálogo Total**: **${produtos.length} produto(s) cadastrado(s)**.\n• **Produtos Esgotados (Qtd 0)**: **${esgotados.length} item(ns)**.\n• **Produtos em Nível Crítico (<= 5 un)**: **${criticos.length} item(ns)**.\n• **Itens com Estoque Saudável**: **${disponiveis.length} produto(s)**.\n\n👇 *Veja os itens mais críticos que demandam reposição imediata:*`,
        metricasSintese: metricas,
        cardsResultados: topCards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Controle de Estoque",
        acaoRota: "/estoque",
        temBotaoWhats: false,
      };
    } catch (err) {}
  }

  // 7. SALÃO DE BELEZA & ESTÉTICA (Agendamentos, Grade, Procedimentos, Faturamento, Equipe)
  const isConsultaSalao =
    limpa.includes("salao") ||
    limpa.includes("salão") ||
    limpa.includes("studio") ||
    limpa.includes("lash") ||
    limpa.includes("agendamento do salao") ||
    limpa.includes("agendamentos do salao") ||
    limpa.includes("agendamentos hoje") ||
    limpa.includes("grade do salao") ||
    limpa.includes("grade de agendamento") ||
    limpa.includes("procedimentos cadastrados") ||
    limpa.includes("faturamento do salao") ||
    limpa.includes("robo do salao") ||
    limpa.includes("atendente ia do salao") ||
    limpa.includes("whatsapp do salao");

  if (isConsultaSalao) {
    if (!verificarAcessoUsuario("salao-beleza", userObj)) {
      return {
        sucesso: false,
        texto: `⚠️ **Acesso Restrito ao Salão de Beleza**\n\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.\n\n💡 *Dica:* Peça para abrir um chamado solicitando liberação de acesso ao Salão de Beleza.`,
        temAcaoNavegacao: true,
        acaoTexto: "Ir para tela de ATENDIMENTOS",
        acaoRota: "/chamados",
        temBotaoWhats: false,
      };
    }

    try {
      const configSalao = obterConfiguracaoSalao();
      const agendamentos = listarAgendamentos();
      const servicos = listarServicos();
      const profissionais = listarProfissionais();
      const metricas = calcularMetricasSalao();

      const agHoje = agendamentos.filter((a) => a.data === hojeISO);

      const cards = (agHoje.length > 0 ? agHoje : agendamentos.slice(0, 4)).map((ag) => ({
        icone: "💇‍♀️",
        tipoEntidade: "Salão de Beleza",
        tipoFormatado: `Agendamento: ${ag.horario || "Horário a definir"}`,
        status: ag.status || "Confirmado",
        tituloDestaque: ag.clienteNome || "Cliente do Salão",
        subtituloDestaque: `${ag.servicoNome || "Procedimento"} • ${ag.profissionalNome || configSalao.responsavelTecnico || "Profissional"}`,
        valorPrincipal: ag.valor || 0,
        labelValor: "Valor do Procedimento",
        rota: "/salao-beleza",
        termoBusca: ag.clienteNome || ag.servicoNome || "salao",
        itemOriginal: {
          tipoEntidade: "Salão de Beleza",
          tipoFormatado: `Agendamento: ${ag.clienteNome}`,
          tituloDestaque: `${ag.clienteNome} (${ag.horario || "Horário"})`,
          valorPrincipal: ag.valor || 0,
          status: ag.status || "Confirmado",
          nomeModulo: "Salão de Beleza",
          rota: "/salao-beleza",
          detalhes: [
            { label: "Cliente", value: ag.clienteNome || "N/A" },
            { label: "Telefone / WhatsApp", value: ag.clienteTelefone || "Não informado" },
            { label: "Procedimento", value: ag.servicoNome || "N/A" },
            { label: "Horário", value: `${formatarDataBR(ag.data || hojeISO)} às ${ag.horario || "--:--"}` },
            { label: "Profissional", value: ag.profissionalNome || configSalao.responsavelTecnico || "Responsável" },
            { label: "Valor", value: formatarMoedaBR(ag.valor || 0) },
          ],
        },
      }));

      const metricasCards = [
        { rotulo: "Atendimentos Hoje", valor: `${agHoje.length} agendado(s)`, cor: "info", icone: "📅" },
        { rotulo: "Faturamento Hoje", valor: formatarMoedaBR(metricas.faturamentoHoje || 0), cor: "success", icone: "💰" },
        { rotulo: "Faturamento Mensal", valor: formatarMoedaBR(metricas.faturamentoMes || 0), cor: "warning", icone: "📈" },
        { rotulo: "Procedimentos Ativos", valor: `${servicos.length} cadastrados`, cor: "primary", icone: "💅" },
      ];

      return {
        sucesso: true,
        texto: `💇‍♀️ **Diagnóstico em Tempo Real do ${configSalao.nome || "Salão de Beleza & Estética"}**\n\n• **Estabelecimento**: **${configSalao.nome}** (${configSalao.segmento || "Estética & Beleza"})\n• **Responsável**: ${configSalao.responsavelTecnico || "Titular Cadastrado"}\n• **Atendimentos Hoje (${formatarDataBR(hojeISO)})**: **${agHoje.length} atendimento(s)**.\n• **Faturamento Estimado Hoje**: **${formatarMoedaBR(metricas.faturamentoHoje || 0)}**.\n• **Faturamento Mensal**: **${formatarMoedaBR(metricas.faturamentoMes || 0)}**.\n• **Catálogo de Procedimentos**: **${servicos.length} procedimento(s)** ativo(s).\n• **Equipe de Profissionais**: **${profissionais.length} profissional(is)** disponível(is).\n• 🤖 **Atendente Autônoma WhatsApp**: ${configSalao.whatsappConectado ? "🟢 Online e atendendo clientes" : "🟡 Desconectado (leia o QR Code no painel do salão)"}.\n\n👇 *Abaixo você confere os registros e pode abrir o painel completo do salão:*`,
        metricasSintese: metricasCards,
        cardsResultados: cards,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Painel do Salão de Beleza",
        acaoRota: "/salao-beleza",
        temBotaoWhats: false,
      };
    } catch (err) {
      console.warn("Erro ao analisar dados do salão:", err);
    }
  }

  return null;
};

// Helper para formatar resposta respeitando permissão de acesso
const formatarRespostaComPermissao = (user, rota, titulo, textoConteudo) => {
  const temPerm = verificarAcessoUsuario(rota, user);
  if (temPerm) {
    return {
      texto: textoConteudo,
      temAcaoNavegacao: true,
      acaoTexto: `👉 Abrir ${titulo}`,
      acaoRota: rota,
      temBotaoWhats: false,
    };
  } else {
    return {
      texto: `${textoConteudo}\n\n⚠️ **Aviso de Acesso:**\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.`,
      temAcaoNavegacao: true,
      acaoTexto: "Ir para tela de ATENDIMENTOS",
      acaoRota: "/chamados",
      temBotaoWhats: false,
    };
  }
};

// Base de Conhecimento Inteligente do Sistema JSA (100% de cobertura de módulos e rotinas)
const BASE_CONHECIMENTO = [
  {
    topico: "servicos_master",
    keywords: [
      "servicos master",
      "servico master",
      "servicos masters",
      "servico masters",
      "funcoes master",
      "funcao master",
      "comandos master",
      "comando master",
      "painel master",
      "exclusao em massa",
      "exclusao de todas as ordens",
      "excluir todas as ordens",
      "apagar todas as os",
      "zerar todas as os",
      "limpar todas as os",
    ],
    resposta: (user) => {
      if (!isAdmin(user)) {
        return {
          texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nOs **Serviços Master** são rotinas administrativas de alto privilégio (como purga de dados em massa, controle global de sessões e bloqueio de manutenção), exclusivas para administradores credenciados do sistema.`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }
      return {
        texto: `👑 **Central de Serviços Master JSA (Acesso Administrativo Autorizado)**\n\nIdentifiquei suas credenciais de Administrador. Aqui estão as operações e rotinas Master que posso executar imediatamente para você:\n\n🛠️ **1. Purga e Gestão em Massa de Dados:**\n• *"Excluir todas as ordens de serviço"* (Executa a exclusão em massa e zera todas as O.S)\n• *"Limpar todas as simulações"* (Zera o histórico de simulações de crédito)\n\n🚪 **2. Controle Master de Sessões:**\n• *"Desconectar todos os usuários"* (Derruba todas as sessões ativas imediatamente)\n• *"Desconectar usuário [Nome/Email]"* (Encerra a sessão de um usuário específico)\n• *"Bloquear usuário [Nome/Email]"* (Suspende o acesso do usuário)\n• *"Desbloquear usuário [Nome/Email]"* (Reativa o acesso do usuário)\n\n🚧 **3. Controle Master de Manutenções:**\n• *"Colocar tela [Nome] em manutenção"*\n• *"Tirar manutenção de todas as telas"*\n• *"Status das manutenções do sistema"*\n\n💡 *Para executar, basta enviar o comando desejado no chat ou clicar nos atalhos rápidos!*`,
        temBotaoWhats: false,
      };
    },
  },
  {
    topico: "salao_beleza",
    keywords: [
      "salao",
      "salão",
      "salao de beleza",
      "salão de beleza",
      "studio",
      "lash",
      "cilios",
      "cílios",
      "sobrancelha",
      "sobrancelhas",
      "procedimento",
      "procedimentos",
      "estetica",
      "estética",
      "grade do salao",
      "robo do salao",
      "whatsapp do salao",
      "faturamento do salao",
      "agendamentos do salao",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/salao-beleza",
        "Salão de Beleza & Estética",
        `💇‍♀️ **Módulo Salão de Beleza & Estética**:

1. **Dashboard & Indicadores em Tempo Real**:
   • Acompanhe atendimentos de hoje, faturamento diário/mensal e ocupação da grade.
2. **Grade de Agendamentos & Calendário**:
   • Visualize agendamentos por profissional, horários livres e controle de status (Confirmado, Concluído, etc.).
3. **Catálogo de Procedimentos & Combos**:
   • Cadastre e edite procedimentos com duração, valor, fotos e promoções personalizadas.
4. **Equipe & Profissionais**:
   • Cadastre atendentes, especialistas e acompanhe a disponibilidade da equipe.
5. **WhatsApp & Atendente Autônoma de IA**:
   • Conecte o WhatsApp do salão para que o robô responda clientes, apresente o cardápio de serviços e realize agendamentos automáticos na grade.`
      ),
  },
  {
    topico: "modificacao_dev",
    keywords: [
      "modificacao",
      "modificar",
      "desenvolvedor",
      "programador",
      "customizar",
      "customizacao",
      "alterar sistema",
      "nova funcao",
      "novo recurso",
      "personalizar",
      "personalizacao",
      "contato desenvolvedor",
      "orcamento",
      "ajuste no codigo",
      "integracao",
      "nova tela",
      "criar modulo",
      "falar com dev",
      "ajuste tecnico",
    ],
    resposta: (user, pergunta) => ({
      texto: `Precisa de **modificações, personalizações ou novas funcionalidades** no Sistema JSA?
      
Nossa equipe de desenvolvimento está pronta para te atender! Você pode falar diretamente com o desenvolvedor responsável através do WhatsApp para alinhar detalhes técnicos ou solicitar novos recursos sob medida.`,
      temBotaoWhats: true,
      whatsUrl: gerarLinkWhatsDesenvolvedor(pergunta, "Modificação ou Customização do Sistema"),
      whatsTexto: "Falar com o Desenvolvedor no WhatsApp",
    }),
  },
  {
    topico: "prevencao_perdas",
    keywords: [
      "prevencao",
      "prevencao de perdas",
      "ocorrencia",
      "ocorrencias",
      "relato de fatos",
      "relato",
      "roubo",
      "furto",
      "envolvido",
      "envolvidos",
      "pessoa envolvida",
      "mercadoria recuperada",
      "prejuizo",
      "cftv",
      "boletim",
      "boletim de ocorrencia",
      "brasao",
      "relatorio ocorrencia",
      "perdas",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/prevencao",
        "Prevenção de Perdas",
        `🛡️ **Módulo de Prevenção de Perdas e Roubos**:

1. **Abertura de Ocorrência / Relato de Fatos**:
   • Clique em **"+ Nova Ocorrência"** para iniciar o relato detalhado com data, hora, setor e resumo dos fatos.
2. **Cadastro de Pessoas Envolvidas**:
   • Adicione suspeitos, funcionários ou testemunhas com foto, nome, CPF, RG, endereço e tipo de envolvimento.
3. **Controle Financeiro da Ocorrência**:
   • Registre os itens subtraídos, o valor estimado de **Prejuízo** e o valor de **Mercadorias Recuperadas** para consolidação estatística.
4. **Anexo de Provas e CFTV**:
   • Anexe imagens das câmeras de segurança, fotos das mercadorias e arquivos do Boletim de Ocorrência policial.
5. **Relatório Oficial em PDF**:
   • Gere o relatório oficial assinado, com numeração de protocolo, dados do responsável e brasão institucional pronto para impressão.`
      ),
  },
  {
    topico: "controle_uniformes",
    keywords: [
      "uniforme",
      "uniformes",
      "epi",
      "epis",
      "entrega uniforme",
      "comprovante uniforme",
      "guia de entrega",
      "termo de responsabilidade",
      "transferencia uniforme",
      "descarte uniforme",
      "baixa uniforme",
      "tamanho",
      "camisa",
      "calca",
      "bota",
      "avental",
      "estoque uniforme",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/uniformes",
        "Controle de Uniformes",
        `👔 **Controle de Uniformes e EPIs**:

1. **Entrada no Almoxarifado**:
   • Registre a chegada de novos uniformes informando tipo, tamanho (P, M, G, GG, etc.), quantidade, fornecedor e custo unitário.
2. **Entrega para Colaborador (Guia Oficial)**:
   • Ao entregar o uniforme, informe o nome do funcionário, setor e CPF. O sistema gera automaticamente o **Comprovante de Recebimento com Termo de Responsabilidade** para assinatura.
3. **Transferência entre Filiais**:
   • Transfira peças entre unidades com emissão da **Guia de Remessa e Rastreamento**.
4. **Baixa por Descarte ou Avaria**:
   • Caso um uniforme sofra desgaste ou dano irreparável, faça a baixa por descarte com justificativa obrigatória.
5. **Relatórios em PDF**:
   • Emita a posição consolidada de estoque e o extrato de entregas por funcionário com 1 clique.`
      ),
  },
  {
    topico: "controle_notas",
    keywords: [
      "nota fiscal",
      "notas fiscais",
      "nfe",
      "chave de acesso",
      "44 digitos",
      "leitor de codigo",
      "codigo de barras",
      "fornecedor",
      "cadastrar nota",
      "inserir nota",
      "anexar nota",
      "duplicidade",
      "recibo",
      "xml",
      "pdf nota",
      "conferencia nota",
      "filial nota",
      "controle de notas",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/controle-notas",
        "Controle de Notas",
        `🧾 **Controle de Notas Fiscais e Código de Barras**:

1. **Leitura Automática (44 Dígitos)**:
   • Posicione o cursor no campo **"Chave de Acesso"** e passe o leitor de código de barras na DANFE (ou cole a chave de 44 dígitos).
   • O sistema decodifica na hora:
     - **UF de Origem** e **Ano/Mês de Emissão**;
     - **CNPJ do Emitente/Fornecedor**;
     - **Modelo, Série e Número da Nota Fiscal**.
2. **Preenchimento Automático e Vínculo Financeiro**:
   • Se o fornecedor já existir no sistema, os dados são preenchidos automaticamente e você pode vinculá-la aos **Recebidos** e ao **Contas a Pagar**.
   • Se for um novo CNPJ, abre o cadastro rápido do fornecedor.
3. **Anexo de Comprovantes**:
   • Anexe a foto ou PDF da nota fiscal física (máx. 5MB) para auditoria e histórico permanente.
4. **Relatórios e Auditoria**:
   • Exporte relatórios em PDF com assinatura de conferência ou planilha em Excel.`
      ),
  },
  {
    topico: "contas_pagar_receber",
    keywords: [
      "contas",
      "contas a pagar",
      "contas a receber",
      "despesa",
      "despesas",
      "receita",
      "receitas",
      "pagar",
      "receber",
      "liquidar",
      "baixa",
      "marcar como pago",
      "vencimento",
      "boleto",
      "pix",
      "comprovante",
      "status conta",
      "vencida",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/contas",
        "Gestão de Contas",
        `💰 **Módulo de Contas a Pagar e Receber**:

• **Lançamentos**: Cadastre despesas e receitas informando valor, vencimento, categoria, fornecedor/cliente e forma de pagamento (*PIX, Boleto, Cartão, Transferência*).
• **Liquidação / Baixa Rápida**: Clique no botão de status da conta para marcar como **Paga** ou **Recebida**, registrando a data exata da efetivação.
• **Anexo de Comprovantes**: Salve fotos de recibos, comprovantes bancários ou arquivos fiscais vinculados ao lançamento.
• **Filtros Inteligentes**: Filtre por período (*Hoje, Esta Semana, Este Mês, Vencidas, Pendentes ou Pagas*).
• **Demonstrativo Financeiro**: Exporte relatórios detalhados com totalizadores por categoria.`
      ),
  },
  {
    topico: "fluxo_caixa",
    keywords: [
      "fluxo de caixa",
      "fluxo",
      "saldo",
      "entradas",
      "saidas",
      "projecao",
      "balanco",
      "grafico",
      "lucro",
      "faturamento",
      "dre",
      "demonstrativo",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/fluxo",
        "Fluxo de Caixa",
        `📊 **Fluxo de Caixa e Planejamento Financeiro**:

• **Visão Geral Consolidada**: Acompanhe o total de **Entradas (Receitas)**, **Saídas (Despesas)** e o **Saldo Líquido Operacional** em tempo real.
• **Projeção de Saldo Futuro**: Visualize o comportamento do caixa da empresa nos próximos dias com base nas contas agendadas a pagar e receber.
• **Gráficos Interativos**: Gráficos comparativos de desempenho financeiro mês a mês para suporte à tomada de decisões estratégicas.
• **Exportação**: Gere relatórios do fluxo de caixa consolidados para a diretoria.`
      ),
  },
  {
    topico: "simulador_maquininha",
    keywords: [
      "maquininha",
      "simulador",
      "cartao",
      "taxa",
      "taxas",
      "debito",
      "credito",
      "parcelado",
      "repassar taxa",
      "margem",
      "lucro venda",
      "maquininhas",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/simulador",
        "Simulador de Maquininha",
        `💳 **Simulador de Vendas e Maquininha de Cartão**:

• **Cálculo de Taxas**: Simule vendas em **Débito**, **Crédito à Vista** ou **Parcelado (em até 18x)**.
• **Modo Repasse de Taxa**:
  - Descubra o valor exato que você deve cobrar do cliente para que, após o desconto das taxas da maquininha, você receba **100% do valor integral** do produto.
• **Detalhamento**: Visualize instantaneamente o valor bruto, a taxa percentual cobrada pela operadora e o valor líquido exato a ser creditado em sua conta.`
      ),
  },
  {
    topico: "estoque_almoxarifado",
    keywords: [
      "estoque",
      "almoxarifado",
      "produto",
      "produtos",
      "material",
      "materiais",
      "entrada estoque",
      "saida estoque",
      "baixa estoque",
      "inventario",
      "reposicao",
      "quantidade",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/estoque",
        "Controle de Estoque",
        `📦 **Controle de Estoque e Almoxarifado**:

• **Entrada de Itens**: Cadastre novos materiais informando quantidade, valor unitário, fornecedor, nota fiscal e lote.
• **Saídas e Consumo**: Registre saídas para consumo interno, setores específicos ou descarte justificado.
• **Alerta de Estoque Mínimo**: Sinalizadores visuais para itens que atingiram o ponto de reposição.
• **Auditoria e Rastreabilidade**: Histórico completo de movimentações com data, hora e usuário responsável.`
      ),
  },
  {
    topico: "contratos_internet",
    keywords: [
      "contrato",
      "contratos",
      "internet",
      "provedor",
      "parceiro",
      "mensalidade",
      "plano",
      "fibra",
      "renovacao",
      "vencimento contrato",
      "link dedicado",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/contratos",
        "Gestão de Contratos",
        `🌐 **Gestão de Contratos e Links de Internet**:

• **Contratos Ativos**: Cadastre contratos de prestação de serviços, parcerias comerciais e planos de internet/fibra.
• **Controle de Vigência e Reajustes**: Acompanhe prazos de vigência, datas de reajuste anual e vencimentos.
• **Geração de Documentos**: Emissão e exportação de termos contratuais em PDF prontos para assinatura.`
      ),
  },
  {
    topico: "ordem_servico",
    keywords: [
      "ordem de servico",
      "ordens de servico",
      "os",
      "laudo",
      "tecnico",
      "manutencao",
      "defeito",
      "cliente os",
      "imprimir os",
      "garantia",
      "pecas",
    ],
    resposta: (user) =>
      formatarRespostaComPermissao(
        user,
        "/ordens",
        "Ordens de Serviço (O.S.)",
        `🛠️ **Módulo de Ordem de Serviço (O.S.)**:

• **Abertura de O.S.**: Cadastro ágil com número de protocolo único, cliente, equipamento e defeito reclamado.
• **Diagnóstico e Laudo Técnico**: Registro do diagnóstico, peças substituídas e valor da mão de obra.
• **Fluxo de Status**: Acompanhe o andamento (*Pendente, Em Andamento, Aguardando Peça, Concluído ou Cancelado*).
• **Impressão com Garantia**: Emita a via do cliente pronta para impressão com termos de garantia e assinatura.`
      ),
  },
  {
    topico: "chamados_suporte",
    keywords: [
      "chamado",
      "chamados",
      "suporte",
      "atendimento",
      "chat",
      "falar com tecnico",
      "ajuda",
      "duvida",
      "abrir chamado",
      "protocolo",
      "tempo real",
      "cancelar chamado",
    ],
    resposta: () => ({
      texto: `🎧 **Central de Atendimento e Chamados JSA**:

• **Abertura de Chamados**: Abra solicitações em *Suporte Técnico*, *Financeiro*, *Comercial* ou *Outros Assuntos*.
• **Abertura Direta via Assistente JSA**: Você pode me pedir para abrir o chamado diretamente aqui pelo chat!
• **Localizar Registros**: Peça para eu localizar notas, contas, ordens de serviço ou chamados e eu abrirei o modal com todos os detalhes!
• **Chat ao Vivo em Tempo Real**: Converse diretamente com a equipe de suporte através do chat interno com mensagens instantâneas.`,
      temAcaoNavegacao: true,
      acaoTexto: "👉 Ir para tela de ATENDIMENTOS",
      acaoRota: "/chamados",
      temBotaoWhats: false,
    }),
  },
  {
    topico: "login_senha_esqueci",
    keywords: [
      "senha",
      "esqueci a senha",
      "recuperar senha",
      "redefinir senha",
      "trocar senha",
      "senha provisoria",
      "esqueci",
      "login",
      "entrar",
      "acesso",
      "bloqueado",
    ],
    resposta: () => ({
      texto: `🔐 **Recuperação e Troca de Senha**:

1. **Esqueceu sua senha?**
   • Na tela de Login, clique no link **"Esqueci minha senha"**.
   • Digite o seu **e-mail cadastrado** e clique em *"Enviar senha provisória"*.
   • O sistema gerará uma senha provisória segura e a enviará imediatamente para sua caixa de entrada.
2. **Primeiro Acesso ou Alteração**:
   • Ao acessar o sistema com a senha provisória, vá até as configurações do seu perfil para cadastrar sua nova senha definitiva.`,
      temBotaoWhats: false,
    }),
  },
  {
    topico: "usuarios_filiais_permissoes",
    keywords: [
      "usuario",
      "usuarios",
      "permissao",
      "permissoes",
      "filial",
      "filiais",
      "cadastro de usuario",
      "dar acesso",
      "liberar tela",
      "admin",
      "painel admin",
    ],
    resposta: () => ({
      texto: `👥 **Gestão de Usuários, Filiais e Permissões (Admin)**:

• **Controle de Acesso Granular**: No painel de administração, defina quais telas cada colaborador pode acessar (*Prevenção, Controle de Notas, Uniformes, Contas, Fluxo, etc.*).
• **Vínculo por Filial**: Associe o usuário à sua respectiva filial ou conceda acesso global a todas as lojas.
• **Auditoria e Logs**: Acompanhe o histórico de quem efetuou cada alteração ou exclusão no sistema.`,
      temBotaoWhats: false,
    }),
  },
  {
    topico: "dicas_tecnicas_cache",
    keywords: [
      "lento",
      "lentidao",
      "nao carrega",
      "travou",
      "trava",
      "tela branca",
      "erro",
      "limpar cache",
      "atualizar",
      "bug",
      "pagina nao abre",
    ],
    resposta: () => ({
      texto: `⚡ **Dicas Rápidas para Solução de Travamentos ou Telas Desatualizadas**:

1. **Atualização Forçada (Limpar Cache do Navegador)**:
   • Pressione as teclas **\`Ctrl + Shift + R\`** (ou **\`Ctrl + F5\`**) no teclado para recarregar a versão mais recente do sistema.
2. **Teste em Aba Anônima**:
   • Pressione **\`Ctrl + Shift + N\`** no Google Chrome para testar sem interferência de extensões ou cookies antigos.
3. **Persistiu o problema?**
   • Caso o erro persista, você pode falar diretamente com o desenvolvedor pelo botão de WhatsApp abaixo!`,
      temBotaoWhats: true,
      whatsTexto: "Falar com o Desenvolvedor no WhatsApp",
    }),
  },
  {
    topico: "foto_perfil_avatar",
    keywords: [
      "foto",
      "foto de perfil",
      "foto perfil",
      "avatar",
      "minha foto",
      "mudar foto",
      "alterar foto",
      "trocar foto",
      "atualizar foto",
      "colocar foto",
      "foto de usuario",
      "upload foto",
      "trocar avatar",
      "mudar avatar",
    ],
    resposta: () => ({
      texto: `📸 **Alteração e Atualização da Foto de Perfil**:

Você pode alterar sua foto de perfil facilmente de duas formas:
1. **Pelo Computador**: Peça *"Mudar minha foto de perfil"* que eu abro a seleção de arquivos do seu computador imediatamente!
2. **Copiar e Colar (Ctrl + V)**: Copie uma foto e cole diretamente aqui neste chat que eu atualizo seu avatar em tempo real!`,
      temAcaoUploadFoto: true,
      acaoUploadTexto: "📸 Selecionar Foto no Computador",
      temBotaoWhats: false,
    }),
  },
  {
    topico: "agradecimento",
    keywords: [
      "obrigado",
      "obrigada",
      "valeu",
      "muito obrigado",
      "show",
      "top",
      "perfeito",
      "ajudou",
      "excelente",
      "otimo",
      "beleza",
    ],
    resposta: (user) => ({
      texto: `Fico muito feliz em ter ajudado${user?.name ? `, **${user.name}**` : ""}! 😊
      
Sempre que tiver qualquer dúvida, precisar localizar notas/contas/OS, trocar foto de perfil ou abrir chamados no Sistema JSA, é só me chamar aqui! 🚀`,
      temBotaoWhats: false,
    }),
  },
  {
    topico: "saudacao",
    keywords: [
      "ola",
      "olá",
      "oi",
      "bom dia",
      "boa tarde",
      "boa noite",
      "como vai",
      "opa",
      "tudo bem",
      "e ai",
      "eae",
    ],
    resposta: (user) => ({
      texto: `Olá${user?.name ? `, **${user.name}**` : ""}! 👋 Eu sou a **Assistente JSA**.

Estou aqui para tirar dúvidas sobre o sistema, te direcionar para as telas, **localizar notas/contas/OS em tempo real**, **alterar sua foto de perfil** e **executar operações ou abrir chamados para você**!

💡 **Exemplos de comandos práticos que você pode me pedir**:
• *"Mudar minha foto de perfil"* (ou apenas cole a imagem com Ctrl + V)
• *"Localize essa nota fiscal nº 1234"*
• *"Localizar conta de luz ou aluguel"*
• *"Buscar a ordem de serviço do cliente Carlos"*
• *"Localizar chamado de suporte"*
• *"Abrir chamado solicitando acesso à tela de Fluxo de Caixa"*
• *"Me direcione para a tela de Prevenção de Perdas"*
• *"Adicionar uma conta a receber no valor de R$ 30,00 para o dia 15/12/2026"*
• *"Simular venda de R$ 500 em 10x na maquininha"*`,
      temBotaoWhats: false,
    }),
  },
];

// Banco Global de Sugestões Rápidas (Chips Clicáveis com filtragem inteligente por permissão de tela)
export const BANCO_SUGESTOES_GERAL = [
  // SALÃO DE BELEZA & ESTÉTICA
  { label: "💇‍♀️ Agendamentos de Hoje", query: "quantos agendamentos temos no salao hoje?", permissao: "salao-beleza" },
  { label: "📅 Grade do Salão", query: "como esta a grade de agendamentos do salao?", permissao: "salao-beleza" },
  { label: "💅 Procedimentos & Combos", query: "quais procedimentos temos cadastrados no salao?", permissao: "salao-beleza" },
  { label: "📱 WhatsApp & Atendente IA", query: "status do whatsapp e robo do salao", permissao: "salao-beleza" },
  { label: "💰 Faturamento do Salão", query: "como esta o faturamento do salao de beleza?", permissao: "salao-beleza" },
  { label: "👩‍💼 Equipe de Profissionais", query: "quais profissionais temos na equipe do salao?", permissao: "salao-beleza" },
  { label: "🌐 Ir para Salão de Beleza", query: "ir para o salao de beleza", permissao: "salao-beleza" },

  // CONTROLE DE UNIFORMES
  { label: "👔 Fichas de Uniformes", query: "ver fichas de uniformes dos colaboradores", permissao: "uniformes" },
  { label: "👕 Estoque de Uniformes", query: "quais pecas de uniforme temos em estoque?", permissao: "uniformes" },
  { label: "📦 Entregar Uniforme", query: "entregar 2 uniformes para Marcos tamanho G do setor Hortifruti", permissao: "uniformes" },
  { label: "👔 Ir para Uniformes", query: "me direcione para a tela de uniformes", permissao: "uniformes" },

  // GESTÃO FINANCEIRA (CONTAS & FLUXO)
  { label: "📊 Quanto temos a Pagar?", query: "quanto temos a pagar?", permissao: "contas" },
  { label: "💰 Previsão a Receber", query: "quanto temos a receber?", permissao: "contas" },
  { label: "💰 Criar Conta a Pagar (R$ 150)", query: "adicionar uma conta a pagar de energia eletrica no valor de R$ 150,00 para 25/12/2026", permissao: "contas" },
  { label: "✅ Pagar / Liquidar Conta", query: "pagar conta de luz", permissao: "contas" },
  { label: "🗑️ Excluir Conta a Pagar/Receber", query: "excluir conta de luz", permissao: "contas" },
  { label: "📈 Saldo do Fluxo de Caixa", query: "como esta o fluxo de caixa?", permissao: "fluxo" },

  // RECURSOS HUMANOS & AGENDAMENTOS
  { label: "💬 WhatsApp: Notificar Candidato", query: "enviar whatsapp para candidato", permissao: "recursos-humanos" },
  { label: "🌟 WhatsApp: Candidatos Aptos", query: "notificar candidatos aptos whatsapp", permissao: "recursos-humanos" },
  { label: "📅 WhatsApp: Lembrete Entrevista", query: "lembrete de entrevista whatsapp", permissao: "recursos-humanos" },
  { label: "👥 Consultar Colaboradores", query: "listar colaboradores cadastrados no rh", permissao: "recursos-humanos" },
  { label: "📅 Consultar Entrevistas", query: "consultar proximas entrevistas agendadas", permissao: "agendamento" },

  // NOTAS FISCAIS & CONTROLE DE NOTAS
  { label: "🧾 Cadastrar Nota Fiscal (44 Dígitos)", query: "como cadastrar nota fiscal e ir para a tela de notas", permissao: "notas" },
  { label: "🧾 Cadastrar Nota Fiscal (R$ 450)", query: "cadastrar nota fiscal 1234 no valor de R$ 450,00", permissao: "notas" },
  { label: "🔍 Localizar Nota Fiscal", query: "localize a nota fiscal nº 1234", permissao: "notas" },
  { label: "📋 Conferir Chave 44 Dígitos", query: "como conferir nota fiscal no controle de notas", permissao: "controle-notas" },

  // ORDENS DE SERVIÇO (O.S)
  { label: "🛠️ Criar Ordem de Serviço (O.S)", query: "criar ordem de servico para Carlos equipamento notebook com defeito no teclado no valor de R$ 180", permissao: "ordem-servico" },
  { label: "🔍 Localizar O.S de Cliente", query: "buscar a ordem de servico do cliente Carlos", permissao: "ordem-servico" },

  // ESTOQUE & CONSULTA DE PRODUTOS
  { label: "📦 Produtos em Falta", query: "quais produtos estao em falta no estoque?", permissao: "estoque" },
  { label: "📦 Cadastrar Produto no Estoque", query: "cadastrar produto Teclado USB com 15 unidades no valor de R$ 45,00 no estoque", permissao: "estoque" },
  { label: "📷 Consultar Produto via QR Code", query: "como escanear produto com camera qr code", permissao: "consulta-produtos" },

  // PROVEDOR & CONTRATOS
  { label: "🌐 Clientes de Internet", query: "quantos clientes de internet temos?", permissao: "contrato-internet" },
  { label: "🔍 Localizar Assinante Internet", query: "buscar contrato de internet", permissao: "contrato-internet" },
  { label: "📄 Cadastrar Contrato", query: "cadastrar contrato com a Empresa Alpha no valor de R$ 2500,00", permissao: "contratos" },

  // PREVENÇÃO DE PERDAS
  { label: "🛡️ Registrar Ocorrência (Prevenção)", query: "registrar ocorrencia de avaria de mercadoria no valor de R$ 80,00", permissao: "prevencao" },

  // SIMULADOR
  { label: "💳 Simular Venda de R$ 500 em 10x", query: "fazer simulacao de credito de 500 reais em 10x", permissao: "simulador" },

  // COMBUSTÍVEL
  { label: "⛽ Nível dos Tanques de Combustível", query: "como esta o estoque de combustivel e diesel?", permissao: "combustivel" },

  // VENDAS (PDV)
  { label: "🛒 Acessar PDV / Vendas", query: "como emitir venda no pdv?", permissao: "vendas" },

  // RECURSOS UNIVERSAIS
  { label: "🎧 Chamados em Aberto", query: "quantos chamados abertos temos?", permissao: "chamados" },
  { label: "🎧 Abrir Chamado de Suporte", query: "abrir chamado solicitando suporte tecnico", permissao: "chamados" },
  { label: "🛑 Cancelar Chamado", query: "cancelar chamado de suporte", permissao: "chamados" },
  { label: "📸 Alterar Foto de Perfil", query: "alterar minha foto de perfil" },
  { label: "🎨 Alterar Tema do Sistema", query: "alterar tema do sistema" },
  { label: "💬 Falar com o Desenvolvedor", query: "preciso de uma modificacao no sistema desenvolvedor", isDev: true },
];

export const getSugestoesRapidasPorUsuario = (user) => {
  const admin = isAdmin(user);
  let baseSugestoes = [];

  if (admin) {
    baseSugestoes.push(
      { label: "📸 Alterar Foto de Perfil", query: "alterar minha foto de perfil" },
      { label: "👑 Central de Serviços Master", query: "servicos master" },
      { label: "👑 Excluir Todas as O.S (Serviço Master)", query: "excluir todas as ordens de servico" },
      { label: "🛠️ Colocar Contas em Manutenção", query: "adicionar tela contas em manutencao" },
      { label: "✅ Liberar Telas de Manutenção", query: "tirar manutencao de todas as telas" },
      { label: "🚫 Bloquear Usuário (Ex: user teste)", query: "bloquear acesso do usuario user teste" },
      { label: "🟢 Desbloquear Usuário", query: "desbloquear usuario user teste" },
      { label: "🚪 Desconectar Usuário", query: "desconectar usuario user teste" },
      { label: "📋 Status do Sistema & Manutenções", query: "status das manutencoes do sistema" }
    );
  }

  const filtradas = BANCO_SUGESTOES_GERAL.filter((s) => {
    if (!s.permissao) return true; // Universal
    return verificarAcessoUsuario(s.permissao, user);
  });

  return [...baseSugestoes, ...filtradas];
};

export const getMensagemInicial = (user) => {
  const nome = user?.name || user?.nome || (user?.email ? user.email.split("@")[0] : "");
  const saudacao = nome ? `Olá **${nome}**, sou a **Assistente Inteligente JSA**! 🤖⚡\n\n` : `Olá, sou a **Assistente Inteligente JSA**! 🤖⚡\n\n`;

  const admin = isAdmin(user);
  const itens = [];

  if (admin) {
    itens.push(
      "• 👑 **Serviços Master (ADMIN)**: controle manutenções globais, bloqueios de usuários e exclusões autorizadas em massa.",
      "• 💬 **WhatsApp Integrado & Central**: notificações de RH, entrevistas, candidatos aptos e disparos automáticos.",
      "• 🔍 **Pesquisar e Navegar**: localizo Notas, Contas, Assinantes, O.S, Produtos, Uniformes, Salão e Chamados.",
      "• 📊 **Diagnósticos Analíticos**: consulte saldo do fluxo de caixa, total a pagar/receber, estoque crítico e previsões.",
      "• 💇‍♀️ **Salão de Beleza & Estética**: consulte agendamentos de hoje, grade, procedimentos e atendente autônoma IA.",
      "• 👔 **Controle de Uniformes**: consulte estoque de uniformes, entregas para colaboradores, trocas e fichas de protocolo.",
      "• ➕ **Cadastrar e Baixar**: crie lançamentos, dê baixas em contas, abra chamados ou emita O.S diretamente pelo chat.",
      "• 📸 **Foto de Perfil & Tema**: altere seu avatar colando imagens com Ctrl+V ou personalize o tema visual."
    );
  } else {
    // Usuário não-admin: filtra rigorosamente de acordo com os acessos liberados
    if (verificarAcessoUsuario("salao-beleza", user)) {
      itens.push("• 💇‍♀️ **Salão de Beleza & Estética**: consulte seus agendamentos de hoje, grade de horários, catálogo de procedimentos & combos, faturamento e atendente autônoma de WhatsApp.");
    }
    if (verificarAcessoUsuario("uniformes", user)) {
      itens.push("• 👔 **Controle de Uniformes**: consulte estoque de uniformes, entregas para colaboradores, trocas e fichas de protocolo.");
    }
    if (verificarAcessoUsuario("contas", user) || verificarAcessoUsuario("fluxo", user)) {
      itens.push("• 💰 **Gestão Financeira**: consulte contas a pagar/receber, vencimentos do dia e saldo do fluxo de caixa.");
    }
    if (verificarAcessoUsuario("recursos-humanos", user) || verificarAcessoUsuario("agendamento", user) || verificarAcessoUsuario("whatsapp", user)) {
      itens.push("• 💬 **Recursos Humanos & WhatsApp**: envie convites de entrevista, avisos de candidato apto e acompanhe contratações.");
    }
    if (verificarAcessoUsuario("notas", user) || verificarAcessoUsuario("controle-notas", user)) {
      itens.push("• 📑 **Notas Fiscais & Conferência**: localize notas fiscais, consulte chaves de 44 dígitos e controle recebimentos.");
    }
    if (verificarAcessoUsuario("ordem-servico", user)) {
      itens.push("• 🛠️ **Ordens de Serviço (O.S)**: localize ordens de clientes, emita laudos técnicos e acompanhe manutenções.");
    }
    if (verificarAcessoUsuario("contrato-internet", user) || verificarAcessoUsuario("contratos", user)) {
      itens.push("• 🌐 **Internet & Contratos**: consulte assinantes de internet, planos contratados e contratos ativos.");
    }
    if (verificarAcessoUsuario("estoque", user) || verificarAcessoUsuario("consulta-produtos", user)) {
      itens.push("• 📦 **Estoque & Consulta de Produtos**: consulte itens em falta, estoque crítico e leitura de QR Code.");
    }
    if (verificarAcessoUsuario("prevencao", user)) {
      itens.push("• 🛡️ **Prevenção de Perdas**: registre ocorrências, relatos de fatos e controle de segurança.");
    }
    if (verificarAcessoUsuario("vendas", user)) {
      itens.push("• 🛒 **Vendas & PDV**: consulte orçamentos, vendas no balcão e ponto de venda.");
    }
    if (verificarAcessoUsuario("combustivel", user)) {
      itens.push("• ⛽ **Combustível & Defensivos**: acompanhe saldo de tanques de combustível e frotas.");
    }

    // Acessos universais para qualquer colaborador autenticado
    itens.push("• 🎧 **Atendimento & Chamados**: abra chamados de suporte técnico, solicite novas permissões e acompanhe protocolos.");
    itens.push("• 📸 **Foto de Perfil & Tema**: personalize seu avatar colando fotos (Ctrl+V) ou altere as cores do sistema.");
  }

  return `${saudacao}Identifiquei seu perfil com **acessos personalizados** aos seus módulos de trabalho. Você pode me pedir para:\n\n${itens.join("\n")}\n\nComo posso auxiliar você hoje?`;
};

export default function ChatbotIA() {
  const navigate = useNavigate();
  const [user, setUserLocal] = useState(() => getUser() || {});
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Estados para o Modal de Localização / Detalhes de Registro
  const [modalResultadoAberto, setModalResultadoAberto] = useState(false);
  const [registroLocalizado, setRegistroLocalizado] = useState(null);

  // Estado para o Modal de Edição de Tema
  const [modalTemaAberto, setModalTemaAberto] = useState(false);

  // Estados para Conexão WhatsApp Web, Atendentes e Chat Ao Vivo
  const [modalConectarQROpen, setModalConectarQROpen] = useState(false);
  const [modalAtendentesOpen, setModalAtendentesOpen] = useState(false);
  const [modalChatOpen, setModalChatOpen] = useState(false);
  const [candidatoChat, setCandidatoChat] = useState(null);
  const [sessaoWpp, setSessaoWpp] = useState(obterSessaoWhatsApp());

  // Desafio de Verificação Ativa do WhatsApp pelo Admin
  const [desafioAtivo, setDesafioAtivo] = useState(null);
  const [desafioSegundos, setDesafioSegundos] = useState(30);
  const [desafioFase, setDesafioFase] = useState(1); // 1 = aguardando SIM (30s) | 2 = WhatsApp desconectado, aguardando logout do sistema (30s)

  const [messages, setMessages] = useState(() => [
    {
      id: 1,
      sender: "bot",
      text: getMensagemInicial(getUser() || {}),
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      temBotaoWhats: false,
    },
  ]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const syncUser = () => {
      const u = getUser() || {};
      setUserLocal(u);
    };
    window.addEventListener("storage", syncUser);
    window.addEventListener("focus", syncUser);
    return () => {
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("focus", syncUser);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      const freshUser = getUser() || {};
      setUserLocal(freshUser);
      setMessages((prev) => {
        if (prev.length === 1 && prev[0].id === 1 && prev[0].sender === "bot") {
          return [
            {
              ...prev[0],
              text: getMensagemInicial(freshUser),
            },
          ];
        }
        return prev;
      });
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages, isTyping]);

  // Listener de eventos globais de notificação WhatsApp disparados pelas telas (Agendamento, RH, OS, etc.)
  useEffect(() => {
    const handleEventoWhatsApp = (e) => {
      const detalhe = e.detail;
      if (!detalhe) return;

      const nomeDest = detalhe.nome || detalhe.clienteNome || "Candidato";
      const tel = detalhe.telefone || detalhe.clienteTelefone || "";
      const msg = detalhe.mensagem || "";
      const tipo = detalhe.tipo || "Notificação";

      // Adiciona uma mensagem proativa do bot
      const novaMsg = {
        id: Date.now(),
        sender: "bot",
        text: `⚡ **Novo processo realizado no sistema!**\n\nIdentifiquei a necessidade de notificação para **${nomeDest}** referente a: \`${tipo}\`.\n\nDeseja enviar a mensagem pelo WhatsApp agora?`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        cardWhatsApp: {
          titulo: detalhe.titulo || `Notificação: ${tipo}`,
          tipo: tipo,
          destinatarioNome: nomeDest,
          telefone: tel,
          contexto: detalhe.contexto || "Processo Seletivo / Agendamento",
          mensagem: msg,
          linkWhatsApp: gerarLinkWhatsApp(tel, msg),
        },
      };

      setMessages((prev) => [...prev, novaMsg]);
    };

    const handleMensagemRecebida = (e) => {
      const { telefone, mensagemCandidato, conversa } = e.detail || {};
      if (!mensagemCandidato) return;

      const candObj = conversa || {
        clienteNome: conversa?.nome || "Candidato",
        clienteTelefone: telefone,
        telefone: telefone,
        cargo: conversa?.cargo || "Processo Seletivo",
        filial: conversa?.filial || "Matriz",
      };

      const novaMsg = {
        id: Date.now(),
        sender: "bot",
        text: `🔔 **Nova resposta recebida de candidato no WhatsApp!**\n\n👤 *Candidato:* **${conversa?.nome || "Candidato"}** (${formatarTelefoneExibicao(telefone)})\n💬 *Mensagem do candidato:* "${mensagemCandidato.texto}"\n\n🤖 *Auto-resposta do Bot enviada imediatamente:*\n_"Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!"_\n\nO candidato está aguardando atendimento agora. Você pode abrir o chat em tempo real sem precisar do celular em mãos:`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        cardChatAoVivo: {
          candidato: candObj,
        },
      };

      setMessages((prev) => [...prev, novaMsg]);
      setIsOpen(true);
    };

    const handleStatusWpp = (e) => {
      setSessaoWpp(e.detail || obterSessaoWhatsApp());
    };

    const handleSessaoConectada = (e) => {
      const msgTexto =
        e.detail?.mensagem ||
        `✅ Tudo pronto!\n Seu WhatsApp está conectado com sucesso! 🚀\n\nA partir de agora, seus disparos e mensagens saem direto pelo sistema com o seu número, identificados com o nome de cada atendente cadastrado. A JSA Soluções Tecnológicas agradece a preferência!`;

      const novaMsg = {
        id: Date.now(),
        sender: "bot",
        text: msgTexto,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, novaMsg]);
      setIsOpen(true);
      toast.success("✅ WhatsApp conectado com sucesso pelo Assistente JSA!");
    };

    const handleDesafioRecebido = (e) => {
      const challenge = e.detail;
      if (!challenge || !challenge.id) return;

      const curUser = getUser();
      const myId = String(curUser?.id || '').toLowerCase();
      const myUser = String(curUser?.username || '').toLowerCase();
      const myEmail = String(curUser?.email || '').toLowerCase();
      const target = String(challenge.userKey || challenge.userId || challenge.username || challenge.email || '').toLowerCase();

      if (target && target !== 'default' && target !== myId && target !== myUser && target !== myEmail) {
        return; // Desafio direcionado para outro usuário
      }

      setIsOpen(true);
      setDesafioAtivo(challenge);
      setDesafioFase(1);
      setDesafioSegundos(30);

      const nome = curUser?.name || curUser?.nome || curUser?.username || 'Usuário';
      const novaMsg = {
        id: Date.now(),
        sender: "bot",
        isDesafioConexao: true,
        challengeId: challenge.id,
        text: `⚠️ **Verificação de Conexão Ativa do WhatsApp**\n\nOlá **${nome}**! A administração solicitou a verificação da sua atividade no sistema.\n\n❓ **Você ainda está conectado?**\n\nPor favor, confirme respondendo **"SIM"** ou clicando no botão abaixo para manter seu WhatsApp e sua sessão ativos.\n\n⏳ **Você tem 30 segundos** antes que seu WhatsApp seja desconectado.`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, novaMsg]);
      toast.warn('⚠️ O Administrador solicitou confirmação de atividade da sua conexão!', { autoClose: 7000 });
    };

    window.addEventListener("jsa:solicitar_envio_whatsapp", handleEventoWhatsApp);
    window.addEventListener("jsa:whatsapp_mensagem_recebida", handleMensagemRecebida);
    window.addEventListener("jsa:whatsapp_status_alterado", handleStatusWpp);
    window.addEventListener("jsa:whatsapp_sessao_conectada", handleSessaoConectada);
    window.addEventListener("jsa:desafio_conexao_whatsapp", handleDesafioRecebido);
    return () => {
      window.removeEventListener("jsa:solicitar_envio_whatsapp", handleEventoWhatsApp);
      window.removeEventListener("jsa:whatsapp_mensagem_recebida", handleMensagemRecebida);
      window.removeEventListener("jsa:whatsapp_status_alterado", handleStatusWpp);
      window.removeEventListener("jsa:whatsapp_sessao_conectada", handleSessaoConectada);
      window.removeEventListener("jsa:desafio_conexao_whatsapp", handleDesafioRecebido);
    };
  }, []);

  // Função para confirmar com SIM a conexão ativa
  const handleConfirmarConexaoSim = async () => {
    if (!desafioAtivo) return;
    const chId = desafioAtivo.id;
    setDesafioAtivo(null);
    setDesafioSegundos(30);
    setDesafioFase(1);

    await responderDesafioConexao(chId, 'sim');

    const msgOk = {
      id: Date.now(),
      sender: "bot",
      text: `✅ **Conexão Confirmada com Sucesso!**\n\nObrigado por responder! Sua sessão do WhatsApp e seu acesso ao sistema continuam ativos normalmente. 🚀`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, msgOk]);
    toast.success('🎉 Atividade confirmada com sucesso! Conexão mantida.');
  };

  // Efeito do Timer Regressivo do Desafio (30s WhatsApp -> 30s Sistema)
  useEffect(() => {
    if (!desafioAtivo) return;

    const timer = setInterval(() => {
      setDesafioSegundos((prev) => {
        if (prev <= 1) {
          if (desafioFase === 1) {
            // FASE 1 ESGOTADA (30 segundos sem SIM):
            // 1. Desconecta o WhatsApp do usuário
            desconectarSessaoWhatsApp();

            // 2. Inicia FASE 2: 30 segundos antes do logout do sistema
            setDesafioFase(2);

            const msgWppOff = {
              id: Date.now(),
              sender: "bot",
              text: `⚠️ **Tempo Esgotado (30 segundos sem resposta)!**\n\nSeu **WhatsApp foi desconectado** do sistema por inatividade.\n\n🚨 **ATENÇÃO:** Em mais **30 segundos**, sua sessão no sistema também será encerrada automaticamente.`,
              time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            };
            setMessages((m) => [...m, msgWppOff]);
            toast.error('⚠️ WhatsApp desconectado por inatividade! Em 30 segundos sua sessão no sistema será encerrada.', { autoClose: 6000 });
            return 30;
          } else {
            // FASE 2 ESGOTADA (30 segundos após desconectar o WhatsApp):
            // Desconecta o usuário do sistema!
            clearInterval(timer);
            setDesafioAtivo(null);

            const currentUser = getUser();
            desconectarSistemaUsuarioAdmin(currentUser);
            toast.error('Sua sessão foi encerrada pela administração após inatividade.', { autoClose: 2000 });
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('force_user_logout', { detail: { all: false, email: currentUser?.email } }));
              window.location.href = '/login';
            }, 1000);
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [desafioAtivo, desafioFase]);

  // Processador e Otimizador de Foto de Perfil (Via Seleção ou Ctrl+V)
  const processarEAtualizarFotoPerfil = (file) => {
    if (!file) return;

    if (!file.type || !file.type.startsWith("image/")) {
      toast.error("Por favor, selecione um arquivo de imagem válido (PNG, JPG, JPEG, WEBP).");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast.warn("A imagem é muito pesada (>15MB). Por favor, escolha uma imagem menor.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onload = () => {
        // Redimensiona mantendo proporção com limite máximo de 500x500
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 500;
        const MAX_HEIGHT = 500;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = Math.round(width);
        canvas.height = Math.round(height);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedBase64 = canvas.toDataURL("image/jpeg", 0.75);

        // Atualiza usuário atual
        const currentUser = getUser() || {};
        const updatedUser = {
          ...currentUser,
          avatar: compressedBase64,
          foto: compressedBase64,
        };

        // Salva nos storages locais
        try {
          setUser(updatedUser);
          localStorage.setItem("user", JSON.stringify(updatedUser));
          localStorage.setItem("currentUser", JSON.stringify(updatedUser));
          localStorage.setItem("auth_user", JSON.stringify(updatedUser));

          const rawUsers = localStorage.getItem("users");
          if (rawUsers) {
            const usersList = JSON.parse(rawUsers);
            if (Array.isArray(usersList)) {
              const updatedList = usersList.map((u) => {
                if (
                  (u.email && u.email.toLowerCase() === (updatedUser.email || "").toLowerCase()) ||
                  (u.id && String(u.id) === String(updatedUser.id || ""))
                ) {
                  return { ...u, avatar: compressedBase64, foto: compressedBase64 };
                }
                return u;
              });
              localStorage.setItem("users", JSON.stringify(updatedList));
              localStorage.setItem("auth_users", JSON.stringify(updatedList));
            }
          }
        } catch (err) {
          console.error("Erro ao salvar foto no storage:", err);
        }

        // Sincroniza via API
        api.put(`/users/${updatedUser.id || updatedUser.email}`, {
          avatar: compressedBase64,
          foto: compressedBase64,
        }).catch((err) => console.warn("Aviso ao persistir avatar na API:", err.message));

        // Emite eventos de sincronização imediata para Navbar, Admin e componentes
        try {
          window.dispatchEvent(new CustomEvent("profile_avatar_updated", { detail: updatedUser }));
          window.dispatchEvent(new Event("storage"));
        } catch (e) {}

        toast.success("📸 Foto de perfil atualizada com sucesso!");

        // Adiciona resposta do Bot no chat com o preview da nova foto
        const botMsg = {
          id: Date.now() + 1,
          sender: "bot",
          text: `📸 **Foto de Perfil Atualizada com Sucesso!**\n\nSua nova foto de perfil foi processada, otimizada e salva com sucesso no sistema.\n\n✨ Seu avatar já foi atualizado em tempo real na barra de navegação e em todas as telas do sistema!`,
          fotoPerfilPreview: compressedBase64,
          time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        };

        setMessages((prev) => [...prev, botMsg]);
      };

      img.src = readerEvent.target.result;
    };

    reader.readAsDataURL(file);
  };

  // Manipulador de colar imagens (Ctrl + V) diretamente no chat
  const handlePasteImagem = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf("image") !== -1) {
        e.preventDefault();
        const file = items[i].getAsFile();
        if (file) {
          processarEAtualizarFotoPerfil(file);
        }
        return;
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type && file.type.startsWith("image/")) {
      processarEAtualizarFotoPerfil(file);
    }
  };

  // Motor de Execução de Ações Autônomas do Assistente JSA
  const executarAcaoAutonoma = (pergunta) => {
    // =========================================================================
    // 0.00 RECONHECIMENTO INSTANTÂNEO DE LEITURA DE QR CODE / SCANNER ÓTICO (ABNT2 / URL)
    // =========================================================================
    const rawTrim = (pergunta || "").trim();
    const isScanOuUrl =
      rawTrim.includes("consultaDoc=") ||
      rawTrim.includes(":consultaDoc") ||
      rawTrim.includes(";consultaDoc") ||
      rawTrim.includes("httpÇ;;") ||
      rawTrim.includes("httpsÇ;;") ||
      rawTrim.includes("Ç5173;") ||
      rawTrim.startsWith("http://") ||
      rawTrim.startsWith("https://") ||
      /^(?:OS|OC|UNIFI|ENV|ROM|ENT|DES|VD|VIMP|CAC)-[a-zA-Z0-9_\-]+/i.test(rawTrim);

    if (isScanOuUrl) {
      const decod = decodificarQRCode(rawTrim);
      if (decod && decod.valido) {
        const infoDoc = buscarInformacoesCompletasDocumento(decod);
        const itemModal = formatarDocumentoParaModalLocalizacao(infoDoc);
        if (itemModal) {
          setRegistroLocalizado(itemModal);
          setModalResultadoAberto(true);

          const rotaFinal = itemModal.rota || "/dashboard";
          const docIdFinal = decod.numero || decod.id || itemModal.id;
          const linkPesquisa = `${window.location.origin}/#${rotaFinal}?consultaDoc=${encodeURIComponent(docIdFinal)}`;

          salvarUltimaPesquisa({
            termo: docIdFinal,
            modulo: itemModal.nomeModulo || itemModal.tipoEntidade,
            titulo: itemModal.tituloDestaque,
            rota: rotaFinal,
            linkPesquisa: linkPesquisa,
            totalEncontrados: 1,
          });

          return {
            sucesso: true,
            texto: `🔍 **QR Code Lido com Sucesso pelo Assistente JSA!**\n\n• **Documento Localizado**: **${itemModal.tituloDestaque}**\n• **Módulo Oficial**: ${itemModal.nomeModulo} • **Tipo**: \`${itemModal.tipoFormatado || itemModal.tipoEntidade}\`\n${itemModal.valorPrincipal ? `• **Valor Total**: ${formatarMoedaBR(itemModal.valorPrincipal)}\n` : ""}• **Status**: \`${itemModal.status || "Ativo"}\`\n• 🌐 **Acesso Direto ao Módulo**: [${linkPesquisa}](${linkPesquisa})\n\n✨ *O modal oficial com todas as informações deste documento foi aberto na tela com os dados completos e precisos.*`,
            temModalLocalizacao: true,
            registroItem: itemModal,
            temAcaoNavegacao: true,
            acaoTexto: `Abrir no Módulo (${itemModal.nomeModulo})`,
            acaoRota: rotaFinal,
            cardsResultados: [
              {
                icone: itemModal.icone || "🔍",
                tipoEntidade: itemModal.tipoEntidade,
                tipoFormatado: itemModal.tipoFormatado,
                status: itemModal.status,
                tituloDestaque: itemModal.tituloDestaque,
                subtituloDestaque: itemModal.subtituloDestaque,
                valorPrincipal: itemModal.valorPrincipal,
                labelValor: itemModal.labelValor,
                dataRef: itemModal.dataRef,
                rota: rotaFinal,
                termoBusca: docIdFinal,
                nomeModulo: itemModal.nomeModulo,
                itemOriginal: itemModal,
              },
            ],
          };
        }
      }
    }

    const limpa = pergunta
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const userIsAdmin = isAdmin(user);

    // =========================================================================
    // 0.000 INTERAÇÃO COM WHATSAPP (AGENDAMENTOS, CANDIDATOS, ENTREVISTAS, CLIENTES)
    // =========================================================================
    const isConsultaWhatsApp =
      limpa.includes("whatsapp") ||
      limpa.includes("whats") ||
      limpa.includes("zap") ||
      limpa.includes("notificar candidato") ||
      limpa.includes("notificar o candidato") ||
      limpa.includes("mensagem para candidato") ||
      limpa.includes("mensagem ao candidato") ||
      limpa.includes("confirmacao de entrevista") ||
      limpa.includes("lembrete de entrevista") ||
      limpa.includes("candidato apto") ||
      limpa.includes("candidatos aptos") ||
      limpa.includes("notificar apto") ||
      limpa.includes("notificar aptos") ||
      limpa.includes("solicitar documentos whatsapp") ||
      limpa.includes("mandar mensagem") ||
      limpa.includes("enviar mensagem");

    if (isConsultaWhatsApp) {
      // 1. Mensagem para número explícito digitado pelo usuário (Ex: "enviar whatsapp para 65984027342 dizendo...")
      const regexTel = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\s?)?\d{4}[-\s]?\d{4}/;
      const matchTel = pergunta.match(regexTel);

      if (matchTel && (limpa.includes("dizendo") || limpa.includes("texto:") || limpa.includes("mensagem:"))) {
        const telEncontrado = matchTel[0];
        let textoCustom = "";
        if (pergunta.includes("dizendo")) {
          textoCustom = pergunta.split(/dizendo:?/i)[1]?.trim() || "";
        } else if (pergunta.includes("texto:")) {
          textoCustom = pergunta.split(/texto:/i)[1]?.trim() || "";
        } else if (pergunta.includes("mensagem:")) {
          textoCustom = pergunta.split(/mensagem:/i)[1]?.trim() || "";
        }

        if (textoCustom) {
          const link = gerarLinkWhatsApp(telEncontrado, textoCustom);
          return {
            sucesso: true,
            texto: `💬 **Mensagem Personalizada Pronta para Envio no WhatsApp!**\n\n• **Número**: \`${formatarTelefoneExibicao(telEncontrado)}\`\n• **Mensagem**: "${textoCustom}"\n\nClique no botão abaixo para abrir diretamente a conversa com o texto pronto!`,
            cardWhatsApp: {
              titulo: "Mensagem Personalizada WhatsApp",
              tipo: "Envio Direto",
              destinatarioNome: "Contato / Cliente",
              telefone: telEncontrado,
              mensagem: textoCustom,
              linkWhatsApp: link,
            },
          };
        }
      }

      // 2. Extrai possível nome ou termo de busca
      let termoCandidato = limpa
        .replace(/enviar/g, "")
        .replace(/mandar/g, "")
        .replace(/notificar/g, "")
        .replace(/mensagem/g, "")
        .replace(/whatsapp/g, "")
        .replace(/whats/g, "")
        .replace(/zap/g, "")
        .replace(/para/g, "")
        .replace(/pelo/g, "")
        .replace(/o candidato/g, "")
        .replace(/a candidata/g, "")
        .replace(/candidato/g, "")
        .replace(/candidata/g, "")
        .replace(/cliente/g, "")
        .replace(/sobre/g, "")
        .replace(/entrevista/g, "")
        .replace(/agendamento/g, "")
        .replace(/de/g, "")
        .replace(/do/g, "")
        .replace(/da/g, "")
        .replace(/apto/g, "")
        .replace(/aptos/g, "")
        .replace(/lembrete/g, "")
        .trim();

      // Busca na base de candidatos e agendamentos
      const listaDestinatarios = buscarDestinatariosWhatsApp(termoCandidato);

      // Se encontrou correspondente específico pelo termo buscado
      if (termoCandidato.length >= 3 && listaDestinatarios.length > 0) {
        const item = listaDestinatarios[0];
        let textoMsg = "";
        let tituloCard = "Confirmação de Entrevista";

        if (limpa.includes("apto") || item.candidatoApto) {
          textoMsg = templateCandidatoApto(item.objetoOriginal);
          tituloCard = "Candidato Apto • Contratação";
        } else if (limpa.includes("lembrete")) {
          textoMsg = templateLembreteEntrevista(item.objetoOriginal);
          tituloCard = "Lembrete de Entrevista";
        } else if (limpa.includes("documento")) {
          textoMsg = templateSolicitacaoDocumentos(item.objetoOriginal);
          tituloCard = "Solicitação de Documentos";
        } else {
          textoMsg = templateConfirmacaoEntrevista(item.objetoOriginal);
          tituloCard = "Confirmação de Agendamento";
        }

        const link = gerarLinkWhatsApp(item.telefone, textoMsg);

        return {
          sucesso: true,
          texto: `💬 **Mensagem de WhatsApp Preparada para o Candidato!**\n\nIdentifiquei o cadastro de **${item.nome}** no sistema.\n\n• **Vaga / Cargo**: ${item.cargo || "Entrevista"}\n• **Filial**: ${item.filial || "Matriz"}\n• **Telefone / WhatsApp**: \`${formatarTelefoneExibicao(item.telefone)}\`\n${item.candidatoApto ? "• **Status**: `✅ APTO PARA CONTRATAÇÃO`\n" : ""}\n✨ *Revise o texto no card abaixo e clique no botão verde para disparar no WhatsApp:*`,
          cardWhatsApp: {
            titulo: tituloCard,
            tipo: item.candidatoApto ? "Candidato Apto" : "Entrevista",
            destinatarioNome: item.nome,
            telefone: item.telefone,
            contexto: `${item.cargo || "Entrevista"} • ${item.filial || "Matriz"}`,
            mensagem: textoMsg,
            linkWhatsApp: link,
          },
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Tela de Agendamento",
          acaoRota: "/agendamento",
        };
      }

      // Se o usuário pediu "candidatos aptos" ou "notificar aptos"
      if (limpa.includes("apto") || limpa.includes("aptos") || limpa.includes("contratacao")) {
        const aptos = listaDestinatarios.filter((d) => d.candidatoApto);
        if (aptos.length > 0) {
          const principal = aptos[0];
          const textoMsg = templateCandidatoApto(principal.objetoOriginal);
          const link = gerarLinkWhatsApp(principal.telefone, textoMsg);

          const listaFormatada = aptos
            .slice(0, 5)
            .map((a) => `• **${a.nome}** (${a.cargo || "Quadro Geral"} - ${a.filial}) - Tel: \`${formatarTelefoneExibicao(a.telefone)}\``)
            .join("\n");

          return {
            sucesso: true,
            texto: `🌟 **Candidatos Aptos para Contratação Localizados!** (${aptos.length} encontrado(s))\n\n${listaFormatada}\n\n💡 *Preparei abaixo a mensagem oficial de aprovação e contratação para **${principal.nome}**. Basta clicar para enviar pelo WhatsApp:*`,
            cardWhatsApp: {
              titulo: "Notificação de Candidato Apto",
              tipo: "Contratação RH",
              destinatarioNome: principal.nome,
              telefone: principal.telefone,
              contexto: `${principal.cargo || "Quadro Geral"} • ${principal.filial}`,
              mensagem: textoMsg,
              linkWhatsApp: link,
            },
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Painel de Admissão Digital (RH)",
            acaoRota: "/recursos-humanos",
          };
        } else {
          return {
            sucesso: true,
            texto: `ℹ️ Não encontrei candidatos marcados como **Aptos** no momento. Você pode gerenciar os agendamentos e admissões diretamente na tela de agendamento ou RH.`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Ir para Gestão de Agendamento",
            acaoRota: "/agendamento",
          };
        }
      }

      // Se pediu lista geral de agendamentos/candidatos para WhatsApp
      if (listaDestinatarios.length > 0) {
        const top5 = listaDestinatarios.slice(0, 5);
        const primeiro = top5[0];
        const textoMsg = templateConfirmacaoEntrevista(primeiro.objetoOriginal);
        const link = gerarLinkWhatsApp(primeiro.telefone, textoMsg);

        const listaNomes = top5
          .map((d) => `• **${d.nome}** (${d.cargo || "Geral"}) • Tel: \`${formatarTelefoneExibicao(d.telefone)}\``)
          .join("\n");

        return {
          sucesso: true,
          texto: `📲 **Assistente JSA • Central de Notificações WhatsApp**\n\nEncontrei os seguintes candidatos e agendamentos recentes no sistema:\n\n${listaNomes}\n\n💡 *Preparei a notificação pronta para **${primeiro.nome}** no card abaixo. Para enviar para outro candidato específico, basta me dizer: "enviar whatsapp para [Nome do Candidato]".*`,
          cardWhatsApp: {
            titulo: "Confirmação de Agendamento / Entrevista",
            tipo: "Entrevista",
            destinatarioNome: primeiro.nome,
            telefone: primeiro.telefone,
            contexto: `${primeiro.cargo || "Entrevista"} • ${primeiro.filial || "Matriz"}`,
            mensagem: textoMsg,
            linkWhatsApp: link,
          },
          temAcaoNavegacao: true,
          acaoTexto: "👉 Gestão Completa de Agendamentos",
          acaoRota: "/agendamento",
        };
      } else {
        return {
          sucesso: true,
          texto: `💬 **Assistente JSA • Envio de Mensagens no WhatsApp**\n\nPosso enviar mensagens e comprovantes automáticos para candidatos e clientes!\n\n📌 **Como usar:**\n• *"Enviar whatsapp para o candidato João"*\n• *"Notificar candidato apto"*\n• *"Lembrete de entrevista para Maria"*\n• *"Enviar whatsapp para (66) 99999-9999 dizendo: Olá, seu agendamento foi confirmado"*\n\nVocê também pode acessar a tela de Agendamento para disparar notificações diretamente em cada ficha!`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Acessar Agendamento",
          acaoRota: "/agendamento",
        };
      }
    }

    // =========================================================================
    // 0.0 INTELIGÊNCIA ANALÍTICA EM TEMPO REAL (FINANÇAS, INTERNET, ESTOQUE, CHAMADOS)
    // =========================================================================
    const respAnalitica = analisarConsultasAnaliticas(pergunta, user);
    if (respAnalitica) {
      return respAnalitica;
    }

    // =========================================================================
    // 0. AÇÕES MASTER & ADMINISTRATIVAS (PRIORIDADE MÁXIMA PARA ADMIN E SISTEMA)
    // =========================================================================
    const isPalavraExcluir =
      limpa.includes("excluir") ||
      limpa.includes("exclusao") ||
      limpa.includes("apagar") ||
      limpa.includes("limpar") ||
      limpa.includes("deletar") ||
      limpa.includes("remover") ||
      limpa.includes("zerar") ||
      limpa.includes("resetar") ||
      limpa.includes("purga") ||
      limpa.includes("purgar");

    const isPalavraTudo =
      limpa.includes("todas") ||
      limpa.includes("todos") ||
      limpa.includes("massa") ||
      limpa.includes("tudo") ||
      limpa.includes("total") ||
      limpa.includes("geral") ||
      limpa.includes("toda a base") ||
      limpa.includes("todo o banco") ||
      limpa.includes("os contratos") ||
      limpa.includes("as ordens") ||
      limpa.includes("as contas") ||
      limpa.includes("as notas") ||
      limpa.includes("os produtos");

    // 0.1 MASTER: EXCLUSÃO EM MASSA DE CONTRATOS DA GESTÃO DE CONTRATOS (/contratos)
    const isComandoExcluirTodosContratos =
      (limpa.includes("contrato") || limpa.includes("contratos")) &&
      !limpa.includes("internet") &&
      !limpa.includes("provedor") &&
      (isPalavraExcluir || limpa.includes("cancelar todos") || limpa.includes("encerrar todos")) &&
      (isPalavraTudo ||
        limpa.includes("gestao de contratos") ||
        limpa.includes("gestao de contrato") ||
        limpa.includes("tela de contratos") ||
        limpa.includes("tela contratos") ||
        limpa.includes("tela gestao de contratos") ||
        limpa.includes("modulo de contratos"));

    // 0.2 MASTER: EXCLUSÃO EM MASSA DE CONTRATOS DE INTERNET (/contrato-internet)
    const isComandoExcluirTodosContratosInternet =
      (limpa.includes("contrato") || limpa.includes("contratos") || limpa.includes("assinante") || limpa.includes("assinantes") || limpa.includes("clientes internet")) &&
      (limpa.includes("internet") || limpa.includes("provedor") || limpa.includes("contrato-internet") || limpa.includes("fidelidade")) &&
      isPalavraExcluir &&
      (isPalavraTudo || limpa.includes("tela contrato internet") || limpa.includes("tela contratos internet"));

    // 0.3 MASTER: EXCLUSÃO EM MASSA DE ORDENS DE SERVIÇO (O.S) (/ordens)
    // NOTA: Protegido contra falso-positivo com o artigo "os" em português
    const isComandoExcluirTodasOS =
      !limpa.includes("contrato") &&
      !limpa.includes("produto") &&
      !limpa.includes("cliente") &&
      !limpa.includes("conta") &&
      !limpa.includes("nota") &&
      !limpa.includes("usuario") &&
      !limpa.includes("chamado") &&
      !limpa.includes("uniforme") &&
      (
        limpa.includes("ordem de servico") ||
        limpa.includes("ordens de servico") ||
        limpa.includes("ordem de servicos") ||
        limpa.includes("ordens de servicos") ||
        limpa.includes("todas as os") ||
        limpa.includes("todas as o.s") ||
        limpa.includes("todas os") ||
        limpa.includes("das os") ||
        limpa.includes("as ordens") ||
        limpa.includes("todas as ordens") ||
        limpa.includes("todas ordens") ||
        limpa.includes("zerar ordens") ||
        limpa.includes("resetar ordens") ||
        limpa.includes("limpar ordens") ||
        limpa.includes("apagar ordens") ||
        limpa.includes("excluir ordens") ||
        limpa.includes("exclusao em massa de os") ||
        limpa.includes("exclusao em massa das os") ||
        limpa.includes("zerar todas as os") ||
        (isPalavraExcluir && isPalavraTudo && (limpa.includes("ordem") || limpa.includes("ordens") || /\b(o\.s|o\.s\.)\b/.test(limpa)))
      );

    // 0.4 MASTER: EXCLUSÃO EM MASSA DE CONTAS A PAGAR / RECEBER (/contas)
    const isComandoExcluirTodasContas =
      !limpa.includes("contrato") &&
      !limpa.includes("ordem") &&
      !limpa.includes("produto") &&
      (limpa.includes("conta") || limpa.includes("contas") || limpa.includes("despesas") || limpa.includes("receitas") || limpa.includes("lancamentos") || limpa.includes("boletos") || limpa.includes("gestao de contas")) &&
      isPalavraExcluir &&
      isPalavraTudo;

    // 0.5 MASTER: EXCLUSÃO EM MASSA DE PRODUTOS / ESTOQUE (/estoque)
    const isComandoExcluirTodosProdutos =
      !limpa.includes("contrato") &&
      !limpa.includes("ordem") &&
      !limpa.includes("conta") &&
      (limpa.includes("produto") || limpa.includes("produtos") || limpa.includes("estoque") || limpa.includes("almoxarifado") || limpa.includes("inventario")) &&
      isPalavraExcluir &&
      isPalavraTudo;

    // 0.6 MASTER: EXCLUSÃO EM MASSA DE NOTAS FISCAIS (/notas & /controle-notas)
    const isComandoExcluirTodasNotas =
      !limpa.includes("contrato") &&
      !limpa.includes("ordem") &&
      !limpa.includes("conta") &&
      (limpa.includes("nota fiscal") || limpa.includes("notas fiscais") || limpa.includes("nfe") || limpa.includes("danfe") || limpa.includes("controle de notas") || limpa.includes("todas as notas") || limpa.includes("todas notas")) &&
      isPalavraExcluir &&
      isPalavraTudo;

    // 0.7 MASTER: LIMPEZA DE SIMULAÇÕES (/simulador)
    const isComandoLimparSimulacoes =
      (limpa.includes("simulacao") || limpa.includes("simulacoes") || limpa.includes("simulador")) &&
      isPalavraExcluir &&
      (isPalavraTudo || limpa.includes("historico"));

    const isComandoAdminGeral =
      isComandoExcluirTodosContratos ||
      isComandoExcluirTodosContratosInternet ||
      isComandoExcluirTodasOS ||
      isComandoExcluirTodasContas ||
      isComandoExcluirTodosProdutos ||
      isComandoExcluirTodasNotas ||
      isComandoLimparSimulacoes ||
      limpa.includes("manutencao") ||
      limpa.includes("desconectar") ||
      limpa.includes("deslogar") ||
      limpa.includes("encerrar sessao") ||
      limpa.includes("derrubar usuario") ||
      limpa.includes("bloquear usuario") ||
      limpa.includes("bloquear acesso") ||
      limpa.includes("bloquear o usuario") ||
      limpa.includes("desbloquear usuario") ||
      limpa.includes("desbloquear acesso") ||
      limpa.includes("desbloquear o usuario") ||
      limpa.includes("liberar acesso do usuario") ||
      limpa.includes("usuarios bloqueados") ||
      limpa.includes("status das manutencoes") ||
      limpa.includes("status do sistema") ||
      limpa.includes("servico master") ||
      limpa.includes("servicos master") ||
      limpa.includes("comandos master") ||
      limpa.includes("comando master") ||
      limpa.includes("painel master") ||
      limpa.includes("menu master") ||
      limpa.includes("exclusao em massa") ||
      limpa.includes("excluir em massa") ||
      limpa.includes("apagar em massa") ||
      limpa.includes("deletar em massa") ||
      ((limpa.includes("colocar") || limpa.includes("adicionar") || limpa.includes("ativar") || limpa.includes("tirar") || limpa.includes("remover") || limpa.includes("liberar") || limpa.includes("desativar")) && (limpa.includes("manutencao") || limpa.includes("tela")));

    if (isComandoAdminGeral) {
      // --- 0.1 COMANDO MASTER: EXCLUSÃO EM MASSA DE CONTRATOS EMPRESARIAIS ---
      if (isComandoExcluirTodosContratos) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa de Contratos** é uma rotina de nível **MASTER**, exclusiva para administradores credenciados do **Sistema JSA**.\n\n⚠️ Se você precisa encerrar um contrato específico, solicite à administração ou abra um chamado técnico.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          const totalRemovidos = excluirTodosContratos(
            "Exclusão em massa de Contratos solicitada via Assistente JSA (Serviço Master)",
            user
          );

          try {
            window.dispatchEvent(new Event("contratos-atualizados"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn(`🗑️ Serviço Master: Todos os ${totalRemovidos} Contratos foram removidos!`);
          setTimeout(() => navigate("/contratos"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa de Contratos Concluída**\n\n• **Operação**: Limpeza Total da Base de Gestão de Contratos\n• **Total de Registros Removidos**: **${totalRemovidos} Contrato(s)**\n• **Módulo**: 📄 **Gestão de Contratos** (\`/contratos\`)\n• **Status do Banco de Dados**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n• **Auditoria**: Registrado nos Logs de Segurança e Notificado aos Gestores.\n\nTodos os contratos empresariais foram excluídos com sucesso e a tela foi atualizada em tempo real!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Gestão de Contratos",
            acaoRota: "/contratos",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de contratos:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**\n\nOcorreu um erro ao processar a exclusão em massa dos contratos. Por favor, tente novamente ou verifique os logs do sistema.`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.2 COMANDO MASTER: EXCLUSÃO EM MASSA DE CONTRATOS DE INTERNET ---
      if (isComandoExcluirTodosContratosInternet) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa de Contratos de Internet** é exclusiva para administradores credenciados do **Sistema JSA**.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          let totalRemovidos = 0;
          try {
            const raw = localStorage.getItem("contratosInternet");
            if (raw) totalRemovidos = JSON.parse(raw).length;
          } catch {}

          localStorage.setItem("contratosInternet", JSON.stringify([]));
          try {
            window.dispatchEvent(new Event("contratos-internet-atualizados"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn(`🗑️ Serviço Master: Todos os ${totalRemovidos} Contratos de Internet foram removidos!`);
          setTimeout(() => navigate("/contrato-internet"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa de Contratos de Internet Concluída**\n\n• **Operação**: Limpeza Total da Base de Assinantes de Internet\n• **Total de Registros Removidos**: **${totalRemovidos} Assinante(s)**\n• **Módulo**: 🌐 **Contrato Internet / Provedor** (\`/contrato-internet\`)\n• **Status**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n\nTodos os cadastros e contratos de internet foram removidos e a tela foi atualizada em tempo real!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Contrato Internet",
            acaoRota: "/contrato-internet",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de contratos de internet:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.3 COMANDO MASTER: EXCLUSÃO EM MASSA DE ORDENS DE SERVIÇO (O.S) ---
      if (isComandoExcluirTodasOS) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa de Ordens de Serviço** é uma rotina de nível **MASTER**, exclusiva para administradores credenciados do **Sistema JSA**.\n\n⚠️ Usuários comuns não possuem autorização para executar a purga da base de dados. Se você precisa de cancelamento de uma O.S específica, solicite à administração ou abra um chamado técnico.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          let totalRemovidas = 0;
          try {
            const raw = localStorage.getItem("ordens");
            if (raw) totalRemovidas = JSON.parse(raw).length;
          } catch {}

          excluirTodasOrdens(
            "Exclusão em massa de Ordens de Serviço solicitada via Assistente JSA (Serviço Master)",
            user
          );

          toast.warn(`🗑️ Serviço Master: Todas as ${totalRemovidas} Ordens de Serviço foram removidas!`);
          setTimeout(() => navigate("/ordens"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa de Ordens de Serviço Concluída**\n\n• **Operação**: Limpeza Total da Base de Ordens de Serviço (O.S)\n• **Total de Registros Removidos**: **${totalRemovidas} O.S.**\n• **Status do Banco de Dados**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n• **Auditoria & Alertas**: Registrado nos Logs de Segurança do Sistema e notificado via Telegram.\n\nTodas as Ordens de Serviço foram purgadas da base e o sistema foi atualizado em tempo real!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Ordens de Serviço (O.S)",
            acaoRota: "/ordens",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de OS:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**\n\nOcorreu um erro ao processar a exclusão em massa das Ordens de Serviço. Por favor, tente novamente ou verifique os logs do sistema.`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.4 COMANDO MASTER: EXCLUSÃO EM MASSA DE CONTAS A PAGAR / RECEBER ---
      if (isComandoExcluirTodasContas) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa de Contas** é exclusiva para administradores credenciados do **Sistema JSA**.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          const totalRemovidas = excluirTodasContas(
            "Exclusão em massa de Contas solicitada via Assistente JSA (Serviço Master)",
            user
          );

          try {
            window.dispatchEvent(new Event("contas-atualizadas"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn(`🗑️ Serviço Master: Todas as ${totalRemovidas} Contas foram excluídas!`);
          setTimeout(() => navigate("/contas"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa de Contas Concluída**\n\n• **Operação**: Limpeza Total de Lançamentos Financeiros (A Pagar e A Receber)\n• **Total de Registros Removidos**: **${totalRemovidas} Conta(s)**\n• **Módulo**: 💳 **Gestão de Contas** (\`/contas\`)\n• **Status**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n\nTodas as contas foram excluídas do sistema com sucesso!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Gestão de Contas",
            acaoRota: "/contas",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de contas:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.5 COMANDO MASTER: EXCLUSÃO EM MASSA DE PRODUTOS / ESTOQUE ---
      if (isComandoExcluirTodosProdutos) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa do Estoque** é exclusiva para administradores credenciados do **Sistema JSA**.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          const totalRemovidos = excluirTodosProdutos(
            "Exclusão em massa de Produtos solicitada via Assistente JSA (Serviço Master)",
            user
          );

          try {
            window.dispatchEvent(new Event("estoque-atualizado"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn(`🗑️ Serviço Master: Todos os ${totalRemovidos} Produtos do estoque foram removidos!`);
          setTimeout(() => navigate("/estoque"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa do Estoque Concluída**\n\n• **Operação**: Limpeza Total de Produtos e Materiais\n• **Total de Registros Removidos**: **${totalRemovidos} Produto(s)**\n• **Módulo**: 📦 **Controle de Estoque** (\`/estoque\`)\n• **Status**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n\nTodo o estoque foi zerado com sucesso!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Controle de Estoque",
            acaoRota: "/estoque",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de produtos:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.6 COMANDO MASTER: EXCLUSÃO EM MASSA DE NOTAS FISCAIS ---
      if (isComandoExcluirTodasNotas) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nA **Exclusão em Massa de Notas Fiscais** é exclusiva para administradores credenciados do **Sistema JSA**.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          const tot1 = excluirTodasNotas("Exclusão via Assistente JSA", user);
          const tot2 = excluirTodosControleNotas("Exclusão via Assistente JSA", user);
          const totalRemovidas = Number(tot1 || 0) + Number(tot2 || 0);

          try {
            window.dispatchEvent(new Event("notas-atualizadas"));
            window.dispatchEvent(new Event("controle-notas-atualizado"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn(`🗑️ Serviço Master: Todas as ${totalRemovidas} Notas Fiscais foram removidas!`);
          setTimeout(() => navigate("/controle-notas"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Exclusão em Massa de Notas Fiscais Concluída**\n\n• **Operação**: Limpeza Total de NF-e e Controle de Notas Recebidas\n• **Total de Registros Removidos**: **${totalRemovidas} Nota(s)**\n• **Módulos**: 🧾 **Notas Fiscais** e **Controle de Notas**\n• **Status**: 🟢 **Zerado e Sincronizado**\n• **Autorizador Master**: \`${user?.name || user?.nome || user?.email || "Administrador Master"}\`\n• **Data e Hora**: \`${new Date().toLocaleString("pt-BR")}\`\n\nTodas as notas fiscais foram purgadas com sucesso!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Controle de Notas",
            acaoRota: "/controle-notas",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao processar exclusão em massa de notas:", err);
          return {
            sucesso: false,
            texto: `❌ **Falha ao Executar Serviço Master**`,
            temBotaoWhats: true,
            whatsTexto: "Falar com o Suporte Técnico no WhatsApp",
          };
        }
      }

      // --- 0.7 COMANDO MASTER: LIMPEZA DE SIMULAÇÕES ---
      if (isComandoLimparSimulacoes) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        try {
          localStorage.setItem("simulacoes_historico", JSON.stringify([]));
          try {
            window.dispatchEvent(new Event("simulacoes-atualizadas"));
            window.dispatchEvent(new Event("storage"));
          } catch {}

          toast.warn("🗑️ Histórico de simulações de crédito zerado!");
          setTimeout(() => navigate("/simulador"), 1200);

          return {
            sucesso: true,
            texto: `👑 **SERVIÇO MASTER EXECUTADO COM SUCESSO!** ⚡\n\n🗑️ **Histórico de Simulações Limpo com Sucesso!**\n\n• **Módulo**: 💳 **Simulador de Créditos & Maquininha**\n• **Status**: 🟢 **Histórico Zerado**`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Acessar Simulador de Créditos",
            acaoRota: "/simulador",
            temBotaoWhats: false,
          };
        } catch (err) {}
      }

      // --- 0.8 COMANDO MASTER: CENTRAL E GUIA DE SERVIÇOS MASTER ---
      const isComandoServicosMaster =
        limpa.includes("servicos master") ||
        limpa.includes("servico master") ||
        limpa.includes("servicos masters") ||
        limpa.includes("comandos master") ||
        limpa.includes("comando master") ||
        limpa.includes("painel master") ||
        limpa.includes("menu master") ||
        limpa.includes("acoes master") ||
        limpa.includes("funcoes master");

      if (isComandoServicosMaster) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito aos Serviços Master JSA**\n\nOs **Serviços Master** são rotinas administrativas de alto nível para purga de dados, controle de sessões e manutenções críticas, restritos a administradores credenciados.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        const statusAtual = obterStatusLocal();
        const rawUsers = localStorage.getItem("users") || "[]";
        let usersList = [];
        try { usersList = JSON.parse(rawUsers); } catch {}
        const rawOrdens = localStorage.getItem("ordens") || "[]";
        let ordensList = [];
        try { ordensList = JSON.parse(rawOrdens); } catch {}
        const rawContratos = localStorage.getItem("contratos") || "[]";
        let contratosList = [];
        try { contratosList = JSON.parse(rawContratos); } catch {}
        const rawContratosInt = localStorage.getItem("contratosInternet") || "[]";
        let contratosIntList = [];
        try { contratosIntList = JSON.parse(rawContratosInt); } catch {}

        return {
          sucesso: true,
          texto: `👑 **Central de Serviços Master JSA (Acesso Administrativo Master Autorizado)**\n\nIdentifiquei suas credenciais de Administrador. Aqui estão as operações e rotinas que posso executar imediatamente para você sob demanda:\n\n🛠️ **1. Purga e Gestão em Massa de Dados:**\n• *"Excluir todos os contratos da gestão de contratos"* (Exclui os ${contratosList.length} contratos empresariais)\n• *"Excluir todos os contratos de internet"* (Exclui os ${contratosIntList.length} cadastros de assinantes)\n• *"Excluir todas as ordens de serviço"* (Exclui as ${ordensList.length} O.S cadastradas)\n• *"Excluir todas as contas"* (Zera lançamentos de despesas e receitas)\n• *"Excluir todos os produtos do estoque"* (Zera o inventário)\n• *"Excluir todas as notas fiscais"* (Zera notas fiscais e controle de notas)\n• *"Limpar todas as simulações"* (Zera o histórico de simulações de crédito)\n\n🚪 **2. Controle Master de Sessões & Conexões:**\n• *"Desconectar todos os usuários"* (Derruba todas as sessões ativas imediatamente)\n• *"Desconectar usuário [Nome/Email]"* (Encerra a sessão de um usuário específico)\n• *"Bloquear usuário [Nome/Email]"* (Suspende o login do usuário)\n• *"Desbloquear usuário [Nome/Email]"* (Reativa o acesso do usuário)\n\n🚧 **3. Controle Master de Manutenções:**\n• *"Colocar tela [Nome] em manutenção"* (Status atual: ${statusAtual.emManutencao ? `🟡 Ativa em ${statusAtual.tela}` : "🟢 Todas liberadas"})\n• *"Tirar manutenção de todas as telas"*\n• *"Status das manutenções do sistema"*\n\n💡 *Para executar qualquer operação, basta digitar o que deseja diretamente no chat!*`,
          temBotaoWhats: false,
        };
      }

      // --- 0.3 COMANDO: COLOCAR / REMOVER TELA EM MANUTENÇÃO ---
      const isAcaoManutencao =
        limpa.includes("manutencao") ||
        ((limpa.includes("colocar") || limpa.includes("adicionar") || limpa.includes("ativar") || limpa.includes("tirar") || limpa.includes("remover") || limpa.includes("liberar") || limpa.includes("desativar")) && (limpa.includes("tela") || limpa.includes("sistema")));

      if (isAcaoManutencao) {
        if (!userIsAdmin) {
          return {
            sucesso: false,
            texto: `⛔ **Acesso Restrito ao Administrador**\n\nO controle de manutenções de telas e módulos é restrito exclusivamente a administradores credenciados do **Sistema JSA**.\n\nSe você identificou alguma instabilidade, por favor abra um chamado técnico para que a equipe de TI avalie sua solicitação.`,
            temAcaoNavegacao: true,
            acaoTexto: "🎧 Abrir Chamado de Suporte",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        const isRemover =
          limpa.includes("tirar") ||
          limpa.includes("remover") ||
          limpa.includes("liberar") ||
          limpa.includes("desativar") ||
          limpa.includes("concluir") ||
          limpa.includes("desfazer") ||
          limpa.includes("finalizar");

        // Identifica qual tela o administrador citou usando correspondência por palavra inteira + maior especificidade
        const normalizarTextoMatch = (str) =>
          String(str || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        const textoNormalizado = normalizarTextoMatch(limpa);
        const contemTermoInteiro = (texto, termo) => {
          if (!termo) return false;
          const escaped = termo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(texto);
        };

        let telaAlvoConfig = null;

        // Primeiro tenta localizar uma tela específica (maior match vence, ex: "consulta de produtos", "controle de notas", "contrato de internet")
        let melhorScore = 0;
        for (const t of TELAS_SISTEMA_CONFIG) {
          const candidatos = [
            t.nome,
            t.key,
            String(t.key || "").replace(/-/g, " "),
            ...(t.aliases || []),
          ]
            .map(normalizarTextoMatch)
            .filter((c) => c.length >= 2);

          for (const cand of candidatos) {
            if (contemTermoInteiro(textoNormalizado, cand)) {
              // Evita colisão entre "notas" e "controle de notas"
              if (t.key === "notas" && contemTermoInteiro(textoNormalizado, "controle")) {
                continue;
              }
              const score = cand.length + (cand.includes(" ") ? 10 : 0);
              if (score > melhorScore) {
                melhorScore = score;
                telaAlvoConfig = t;
              }
            }
          }
        }

        // Só aplica manutenção global ("Todas as Telas") se o usuário pediu explicitamente todo o sistema e nenhuma tela específica foi citada
        if (
          !telaAlvoConfig &&
          (contemTermoInteiro(textoNormalizado, "todas as telas") ||
            contemTermoInteiro(textoNormalizado, "sistema todo") ||
            contemTermoInteiro(textoNormalizado, "todo o sistema") ||
            contemTermoInteiro(textoNormalizado, "todo sistema") ||
            contemTermoInteiro(textoNormalizado, "geral") ||
            contemTermoInteiro(textoNormalizado, "todas") ||
            contemTermoInteiro(textoNormalizado, "sistema"))
        ) {
          telaAlvoConfig = { nome: "Sistema (Todas as Telas)", key: "*", icon: "🛠️" };
        }

        const nomeAdmin = user?.name || user?.nome || user?.email || "Administrador Master";

        if (isRemover) {
          salvarStatusSistema(
            { emManutencao: false, tela: "", mensagem: "" },
            nomeAdmin
          );
          toast.success(telaAlvoConfig ? `✅ Manutenção da tela ${telaAlvoConfig.nome} FINALIZADA!` : "✅ Manutenção do sistema desativada!");
          return {
            sucesso: true,
            texto: `✅ **Manutenção Finalizada com Sucesso!**\n\n• **Módulo / Tela**: ${telaAlvoConfig ? `${telaAlvoConfig.icon || "💻"} **${telaAlvoConfig.nome}**` : "Todas as Telas (Sistema Completo)"}\n• **Status**: 🟢 **LIBERADA PARA ACESSO NORMAL**\n• **Autorizado por**: \`${nomeAdmin}\` às ${new Date().toLocaleTimeString("pt-BR")}\n\nTodos os usuários com permissão já podem navegar e utilizar as funcionalidades normalmente!`,
            temBotaoWhats: false,
          };
        } else {
          // Ativação da Manutenção — exige identificação válida da tela para nunca aplicar na tela errada
          if (!telaAlvoConfig) {
            const listaTelas = TELAS_SISTEMA_CONFIG.map((t) => `• ${t.icon || "💻"} **${t.nome}**`).join("\n");
            return {
              sucesso: false,
              texto: `⚠️ **Não consegui identificar exatamente qual tela você deseja colocar em manutenção.**\n\nPor segurança, não apliquei manutenção em nenhuma tela. Informe o nome exato de uma das telas abaixo:\n\n${listaTelas}\n\n💡 *Exemplo: "Colocar tela Consulta de Produtos em manutenção"*`,
              temBotaoWhats: false,
            };
          }

          const nomeTela = telaAlvoConfig.nome;
          const iconTela = telaAlvoConfig.icon || "🛠️";

          let tipoManutencao = "ajuste";
          if (limpa.includes("urgente") || limpa.includes("critico") || limpa.includes("emergencia")) {
            tipoManutencao = "urgente";
          } else if (limpa.includes("programada") || limpa.includes("preventiva")) {
            tipoManutencao = "programada";
          } else if (limpa.includes("melhoria") || limpa.includes("atualizacao") || limpa.includes("update")) {
            tipoManutencao = "melhoria";
          } else if (limpa.includes("ajuste") || limpa.includes("correcao")) {
            tipoManutencao = "ajuste";
          }

          const mensagemManutencao = `A tela ${nomeTela} está passando por manutenção programada preventiva (${tipoManutencao.toUpperCase()}) da equipe técnica.`;

          salvarStatusSistema(
            {
              emManutencao: true,
              tela: nomeTela,
              mensagem: mensagemManutencao,
              tipo: tipoManutencao,
            },
            nomeAdmin
          );

          toast.warn(`⚠️ Tela ${nomeTela} colocada em MANUTENÇÃO (${tipoManutencao.toUpperCase()})!`);

          return {
            sucesso: true,
            texto: `🛠️ **Tela Colocada em Manutenção com Sucesso!**\n\n• **Tela / Módulo**: ${iconTela} **${nomeTela}**\n• **Tipo de Manutenção**: 🟡 **${tipoManutencao.toUpperCase()}**\n• **Status**: 🔴 **EM MANUTENÇÃO ATIVA**\n• **Comportamento**: Usuários comuns verão aviso de ajuste e manutenção ativa\n• **Acesso Administrativo**: Liberado para testes da equipe técnica\n• **Registrado por**: \`${nomeAdmin}\` às ${new Date().toLocaleTimeString("pt-BR")}\n\n💡 *Para liberar a tela novamente a qualquer momento, basta dizer: "Tirar tela ${nomeTela} de manutenção" ou "Liberar todo o sistema da manutenção".*`,
            temBotaoWhats: false,
          };
        }
      }

      // Se NÃO for administrador para os outros comandos administrativos
      if (!userIsAdmin) {
        return {
          sucesso: false,
          texto: `⛔ **Acesso Restrito ao Administrador**\n\nEsta operação é restrita exclusivamente a administradores credenciados do **Sistema JSA**.\n\nSe você precisa de manutenção em alguma tela ou alteração de permissão, por favor abra um chamado técnico para que a equipe de TI avalie sua solicitação.`,
          temAcaoNavegacao: true,
          acaoTexto: "🎧 Abrir Chamado de Suporte",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      // --- 0.4 COMANDO: DESCONECTAR USUÁRIO ---
      const isComandoDesconectar =
        limpa.includes("desconectar") ||
        limpa.includes("deslogar") ||
        limpa.includes("encerrar sessao") ||
        limpa.includes("derrubar usuario");

      if (isComandoDesconectar) {
        if (limpa.includes("todos") || limpa.includes("todas")) {
          try {
            localStorage.setItem("desconectar_todos_usuarios_evento", Date.now().toString());
            window.dispatchEvent(new CustomEvent("force_user_logout", { detail: { all: true } }));
          } catch {}
          toast.warn("🚪 Todas as sessões de usuários comuns foram desconectadas!");
          return {
            sucesso: true,
            texto: `🚪 **Todas as Sessões de Usuários Desconectadas!**\n\nTodos os usuários com sessão ativa no sistema foram desconectados imediatamente. Suas permissões e contas permanecem intactas, mas precisarão fazer login novamente.`,
            temBotaoWhats: false,
          };
        }

        const rawUsers = localStorage.getItem("users") || localStorage.getItem("auth_users") || "[]";
        let usersList = [];
        try {
          usersList = JSON.parse(rawUsers);
        } catch {}

        let matchedUser = null;
        for (const u of usersList) {
          const uNome = String(u.name || u.nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const uEmail = String(u.email || "").toLowerCase().trim();
          const uUsername = String(u.username || "").toLowerCase().trim();

          if (
            (uNome && limpa.includes(uNome)) ||
            (uEmail && limpa.includes(uEmail)) ||
            (uUsername && limpa.includes(uUsername)) ||
            (limpa.includes("user teste") && (uNome.includes("teste") || uUsername.includes("teste") || uEmail.includes("teste")))
          ) {
            matchedUser = u;
            break;
          }
        }

        if (matchedUser) {
          try {
            localStorage.setItem(
              "usuario_desconectado_admin",
              JSON.stringify({
                email: matchedUser.email,
                username: matchedUser.username,
                userId: matchedUser.id,
                timestamp: Date.now(),
              })
            );
            window.dispatchEvent(
              new CustomEvent("force_user_logout", {
                detail: {
                  email: matchedUser.email,
                  username: matchedUser.username,
                  userId: matchedUser.id,
                },
              })
            );
            api.post("/auth/logout", { email: matchedUser.email, userId: matchedUser.id }).catch(() => {});
          } catch {}

          toast.warn(`🚪 Usuário ${matchedUser.name || matchedUser.email} desconectado com sucesso!`);

          return {
            sucesso: true,
            texto: `🚪 **Usuário Desconectado com Sucesso!**\n\n• **Nome**: **${matchedUser.name || matchedUser.nome || matchedUser.username}**\n• **E-mail**: \`${matchedUser.email}\`\n• **Status**: Sessão encerrada forçadamente pelo Administrador.\n\nO usuário foi redirecionado imediatamente para a tela de login.`,
            temBotaoWhats: false,
          };
        } else {
          const nomesDisponiveis = usersList.slice(0, 6).map((u) => `• \`${u.name || u.email}\``).join("\n");
          return {
            sucesso: false,
            texto: `⚠️ Não consegui localizar o usuário solicitado para desconectar.\n\nPor favor, informe o nome ou e-mail exato do usuário (ex: *"Desconectar usuário user teste"* ou *"Desconectar usuario@email.com"*).\n\n👥 **Usuários cadastrados no sistema**:\n${nomesDisponiveis}`,
            temBotaoWhats: false,
          };
        }
      }

      // --- 0.5 COMANDO: BLOQUEAR OU DESBLOQUEAR USUÁRIO ---
      const isComandoBloqueio =
        limpa.includes("bloquear") ||
        limpa.includes("bloqueio") ||
        limpa.includes("desbloquear") ||
        limpa.includes("desbloqueio") ||
        limpa.includes("liberar acesso");

      if (isComandoBloqueio) {
        const isDesbloquear =
          limpa.includes("desbloquear") ||
          limpa.includes("desbloqueio") ||
          limpa.includes("liberar") ||
          limpa.includes("reativar");

        const rawUsers = localStorage.getItem("users") || localStorage.getItem("auth_users") || "[]";
        let usersList = [];
        try {
          usersList = JSON.parse(rawUsers);
        } catch {}

        let matchedIndex = -1;
        for (let i = 0; i < usersList.length; i++) {
          const u = usersList[i];
          const uNome = String(u.name || u.nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const uEmail = String(u.email || "").toLowerCase().trim();
          const uUsername = String(u.username || "").toLowerCase().trim();

          if (
            (uNome && limpa.includes(uNome)) ||
            (uEmail && limpa.includes(uEmail)) ||
            (uUsername && limpa.includes(uUsername)) ||
            (limpa.includes("user teste") && (uNome.includes("teste") || uUsername.includes("teste") || uEmail.includes("teste")))
          ) {
            matchedIndex = i;
            break;
          }
        }

        if (matchedIndex !== -1) {
          const targetUser = usersList[matchedIndex];

          if (isDesbloquear) {
            targetUser.blocked = false;
            targetUser.status = "Ativo";
            usersList[matchedIndex] = targetUser;

            try {
              localStorage.setItem("users", JSON.stringify(usersList));
              localStorage.setItem("auth_users", JSON.stringify(usersList));
              api.put(`/users/${targetUser.id || targetUser.email}`, { ...targetUser, blocked: false }).catch(() => {});
            } catch {}

            toast.success(`✅ Acesso do usuário ${targetUser.name || targetUser.email} DESBLOQUEADO!`);

            return {
              sucesso: true,
              texto: `✅ **Acesso Desbloqueado com Sucesso!**\n\n• **Usuário**: **${targetUser.name || targetUser.nome || targetUser.username}**\n• **E-mail**: \`${targetUser.email}\`\n• **Situação**: 🟢 **ATIVO / LIBERADO**\n• **Autorizado por**: \`${user.name || "JSA Admin"}\` às ${new Date().toLocaleTimeString("pt-BR")}\n\nO usuário já pode fazer login e acessar normalmente as telas com permissão concedida!`,
              temBotaoWhats: false,
            };
          } else {
            targetUser.blocked = true;
            targetUser.status = "Bloqueado";
            usersList[matchedIndex] = targetUser;

            try {
              localStorage.setItem("users", JSON.stringify(usersList));
              localStorage.setItem("auth_users", JSON.stringify(usersList));
              localStorage.setItem(
                "usuario_desconectado_admin",
                JSON.stringify({
                  email: targetUser.email,
                  username: targetUser.username,
                  userId: targetUser.id,
                  timestamp: Date.now(),
                })
              );
              window.dispatchEvent(
                new CustomEvent("force_user_logout", {
                  detail: {
                    email: targetUser.email,
                    username: targetUser.username,
                    userId: targetUser.id,
                  },
                })
              );
              api.put(`/users/${targetUser.id || targetUser.email}`, { ...targetUser, blocked: true }).catch(() => {});
            } catch {}

            toast.error(`🚫 Usuário ${targetUser.name || targetUser.email} BLOQUEADO com sucesso!`);

            return {
              sucesso: true,
              texto: `🚫 **Acesso Bloqueado com Sucesso!**\n\n• **Usuário**: **${targetUser.name || targetUser.nome || targetUser.username}**\n• **E-mail**: \`${targetUser.email}\`\n• **Situação**: 🔴 **BLOQUEADO**\n• **Ação**: Sessão encerrada imediatamente e login bloqueado.\n\nO acesso desse usuário permanecerá suspenso **até que você solicite o desbloqueio** (ex: *"Desbloquear usuário ${targetUser.name || targetUser.username}"*).`,
              temBotaoWhats: false,
            };
          }
        } else {
          const nomesDisponiveis = usersList.slice(0, 6).map((u) => `• \`${u.name || u.email}\``).join("\n");
          return {
            sucesso: false,
            texto: `⚠️ Não consegui encontrar o usuário solicitado para ${isDesbloquear ? "desbloquear" : "bloquear"}.\n\nPor favor, informe o nome ou e-mail exato do usuário.\n\n👥 **Usuários cadastrados no sistema**:\n${nomesDisponiveis}`,
            temBotaoWhats: false,
          };
        }
      }

      // --- 0.6 STATUS GERAL DE MANUTENÇÕES E USUÁRIOS ---
      const statusAtual = obterStatusLocal();
      const rawUsers = localStorage.getItem("users") || "[]";
      let usersList = [];
      try { usersList = JSON.parse(rawUsers); } catch {}
      const usuariosBloqueados = usersList.filter((u) => u.blocked);

      return {
        sucesso: true,
        texto: `📋 **Painel de Controle Administrativo JSA**\n\n• **Status de Manutenção**: ${statusAtual.emManutencao ? `🟡 **ATIVA** na tela: \`${statusAtual.tela || "Geral"}\`` : "🟢 **Todas as telas liberadas**"}\n• **Total de Usuários Cadastrados**: ${usersList.length}\n• **Usuários Bloqueados**: ${usuariosBloqueados.length > 0 ? usuariosBloqueados.map((u) => `\`${u.name || u.email}\``).join(", ") : "Nenhum usuário bloqueado"}\n\n💡 **Comandos que você pode me pedir como ADMIN**:\n• *"Colocar tela Gestão de Contas em manutenção"*\n• *"Tirar tela Contas de manutenção"*\n• *"Desconectar usuário user teste"*\n• *"Bloquear acesso do usuário user teste"*\n• *"Desbloquear usuário user teste"*`,
        temBotaoWhats: false,
      };
    }

    // =========================================================================
    // 0.9 AÇÃO: PERGUNTA "ALGO MAIS SOBRE" A PESQUISA -> LINK DA PESQUISA + DEV
    // Atende à solicitação: "mas caso pergunte algo mais sobre, ai mande um link da pesquisa e direcione para o desenvolvedor"
    // =========================================================================
    const isPerguntaAlgoMais =
      limpa.includes("algo mais sobre") ||
      limpa.includes("algo mais") ||
      limpa.includes("mais sobre") ||
      limpa.includes("mais a fundo") ||
      limpa.includes("quero saber mais") ||
      limpa.includes("saber mais sobre") ||
      limpa.includes("detalhes sobre essa pesquisa") ||
      limpa.includes("detalhes sobre a pesquisa") ||
      limpa.includes("falar mais sobre") ||
      limpa.includes("perguntar sobre a pesquisa") ||
      limpa.includes("duvida sobre a pesquisa") ||
      limpa.includes("link da pesquisa") ||
      limpa.includes("mandar link da pesquisa") ||
      limpa.includes("enviar link da pesquisa") ||
      limpa.includes("direcionar para o desenvolvedor") ||
      limpa.includes("falar com desenvolvedor") ||
      limpa.includes("falar com o desenvolvedor") ||
      (limpa.includes("desenvolvedor") && (limpa.includes("pesquisa") || limpa.includes("link") || limpa.includes("duvida") || limpa.includes("mais") || limpa.includes("resultado")));

    if (isPerguntaAlgoMais) {
      const ultima = obterUltimaPesquisa();
      let termoFinal = "";
      let moduloFinal = "Sistema JSA";
      let rotaFinal = "/dashboard";
      let tituloFinal = "";

      if (ultima && ultima.termo) {
        termoFinal = ultima.termo;
        moduloFinal = ultima.modulo || "Sistema JSA";
        rotaFinal = ultima.rota || "/dashboard";
        tituloFinal = ultima.titulo || termoFinal;
      } else {
        const termoExtraido = limpa
          .replace(/^(algo mais sobre|algo mais|quero saber mais sobre|mais sobre|detalhes sobre|falar com desenvolvedor sobre|falar com o desenvolvedor sobre|pesquisa sobre|duvida sobre)\s+/i, "")
          .trim();
        termoFinal = termoExtraido || "Pesquisa no Sistema";
        tituloFinal = termoFinal;
      }

      const linkPesquisa = `${window.location.origin}/#${rotaFinal}?busca=${encodeURIComponent(termoFinal)}`;
      const linkWhatsDev = gerarLinkWhatsDesenvolvedor(termoFinal, `${moduloFinal} (${tituloFinal})`, linkPesquisa);

      return {
        sucesso: true,
        texto: `🔗 **Link Direto da Pesquisa & Contato com o Desenvolvedor**\n\nIdentifiquei que você deseja consultar mais a fundo sobre a pesquisa:\n\n• 🔍 **Pesquisa / Termo**: *"${termoFinal}"*\n• 📁 **Módulo / Contexto**: **${moduloFinal}** (${tituloFinal})\n• 🌐 **Link da Pesquisa no Sistema**:\n  👉 **[${linkPesquisa}](${linkPesquisa})**\n\n💬 *Para tirar dúvidas técnicas, alinhar regras ou solicitar modificações técnicas com base nesta pesquisa, fale diretamente com o Desenvolvedor pelo botão abaixo:*`,
        temBotaoWhats: true,
        whatsUrl: linkWhatsDev,
        whatsTexto: "💬 Falar com o Desenvolvedor sobre a Pesquisa",
        temAcaoNavegacao: true,
        acaoTexto: `👉 Abrir ${moduloFinal} no Sistema`,
        acaoRota: rotaFinal,
        termoContexto: termoFinal,
      };
    }

    // =========================================================================
    // 1. AÇÃO: BUSCA & NAVEGAÇÃO DE REGISTROS (NOTAS, CONTAS, O.S, INTERNET, ESTOQUE, ETC.)
    // Conclui a pesquisa completamente dentro do chatbot
    // =========================================================================
    const isComandoBusca =
      limpa.includes("localize") ||
      limpa.includes("localizar") ||
      limpa.includes("procure") ||
      limpa.includes("procurar") ||
      limpa.includes("buscar") ||
      limpa.includes("busca") ||
      limpa.includes("encontre") ||
      limpa.includes("encontrar") ||
      limpa.includes("pesquise") ||
      limpa.includes("pesquisar") ||
      limpa.includes("pesquisa") ||
      limpa.includes("pesquisas") ||
      limpa.includes("achar") ||
      limpa.includes("consultar") ||
      limpa.includes("consulta") ||
      limpa.includes("consultas") ||
      limpa.includes("ver registro") ||
      limpa.includes("onde esta") ||
      limpa.includes("onde estao") ||
      limpa.startsWith("busca ") ||
      limpa.startsWith("procura ") ||
      limpa.startsWith("pesquisa ");

    if (isComandoBusca || (limpa.length >= 3 && !limpa.includes("ola") && !limpa.includes("menu") && !limpa.includes("ajuda"))) {
      const encontrados = buscarRegistrosSistema(pergunta, user);

      if (encontrados && encontrados.length > 0) {
        const principal = encontrados[0];

        // Abre o Modal com os dados completos imediatamente
        setRegistroLocalizado(principal);
        setModalResultadoAberto(true);

        const cards = encontrados.slice(0, 6).map((item) => ({
          icone: item.icone || "🔍",
          tipoEntidade: item.tipoEntidade || "Registro",
          tipoFormatado: item.tipoFormatado || item.tipoEntidade,
          status: item.status,
          tituloDestaque: item.tituloDestaque,
          subtituloDestaque: item.subtituloDestaque,
          valorPrincipal: item.valorPrincipal,
          labelValor: item.labelValor,
          dataRef: item.dataRef,
          rota: item.rota,
          termoBusca: item.termoBusca || item.tituloDestaque,
          nomeModulo: item.nomeModulo,
          itemOriginal: item,
        }));

        const plural = encontrados.length > 1 ? `**${encontrados.length}** registros encontrados` : "**1** registro encontrado";
        const rotaFinal = principal.rota || "/dashboard";
        const linkPesquisa = `${window.location.origin}/#${rotaFinal}?busca=${encodeURIComponent(principal.termoBusca || pergunta)}`;

        // Registra a pesquisa realizada para possíveis follow-ups
        salvarUltimaPesquisa({
          termo: pergunta,
          modulo: principal.nomeModulo || principal.tipoEntidade,
          titulo: principal.tituloDestaque,
          rota: principal.rota,
          linkPesquisa: linkPesquisa,
          totalEncontrados: encontrados.length,
        });

        return {
          sucesso: true,
          texto: `🔍 **Pesquisa Concluída no Sistema JSA!** (${plural})\n\n• **Principal Correspondência**: **${principal.tituloDestaque}**\n• **Módulo**: ${principal.nomeModulo} • **Tipo**: \`${principal.tipoFormatado || principal.tipoEntidade}\`\n${principal.valorPrincipal ? `• **Valor**: ${formatarMoedaBR(principal.valorPrincipal)}\n` : ""}• **Status**: \`${principal.status || "Ativo"}\`\n• 🌐 **Link da Pesquisa**: [${linkPesquisa}](${linkPesquisa})\n\n✨ *O modal de detalhes com os dados completos foi aberto na tela. Você também pode navegar diretamente usando os cartões contextuais abaixo.*\n\n💡 *Caso queira saber algo mais sobre esta pesquisa, basta me perguntar que gero o link da pesquisa e te direciono ao desenvolvedor!*`,
          temModalLocalizacao: true,
          registroItem: principal,
          cardsResultados: cards,
          temAcaoNavegacao: Boolean(principal.rota),
          acaoTexto: `👉 Abrir ${principal.nomeModulo} com Contexto`,
          acaoRota: principal.rota,
          termoContexto: principal.termoBusca || principal.tituloDestaque,
          temBotaoWhats: false,
        };
      } else if (isComandoBusca) {
        const linkPesquisaVazia = `${window.location.origin}/#/dashboard?busca=${encodeURIComponent(pergunta)}`;
        salvarUltimaPesquisa({
          termo: pergunta,
          modulo: "Geral",
          titulo: `Pesquisa por "${pergunta}"`,
          rota: "/dashboard",
          linkPesquisa: linkPesquisaVazia,
          totalEncontrados: 0,
        });

        return {
          sucesso: false,
          texto: `🔍 **Pesquisa Concluída no Sistema JSA**\n\nNão foram encontrados registros para o termo *"${pergunta}"* nas bases de dados ativas (Notas, Contas, Ordens de Serviço, Internet, Estoque, Chamados, Prevenção e Uniformes).\n\n💡 **Dicas para uma busca precisa**:\n• Para **Notas Fiscais**: informe o número exato da NF (ex: \`NF 1234\`) ou a Chave de Acesso (44 dígitos).\n• Para **Contas**: informe a descrição da despesa (ex: \`luz\`, \`aluguel\`, \`geladeira\`) ou o valor.\n• Para **Contratos de Internet**: informe o nome do assinante, CPF, plano ou velocidade (ex: \`300 mbps\`).\n• Para **Ordens de Serviço**: informe o número da O.S (ex: \`OS 101\`) ou o nome do cliente.\n• Para **Estoque**: informe o nome do produto ou código SKU.\n• Para **Chamados**: informe o protocolo oficial (ex: \`JSA-XXXXXX\`).\n\n💬 *Caso queira saber algo mais sobre ou solicitar apoio ao desenvolvedor para localizar ou cadastrar, basta me perguntar que envio o link da pesquisa e te direciono!*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ver Dashboard Principal",
          acaoRota: "/dashboard",
          termoContexto: pergunta,
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 2. AÇÃO: ABERTURA DE CHAMADO / SOLICITAÇÃO DE ACESSO OU ATENDIMENTO
    // =========================================================================
    const isComandoChamado =
      (limpa.includes("chamado") || limpa.includes("ticket") || limpa.includes("atendimento") || limpa.includes("suporte")) &&
      (limpa.includes("abrir") || limpa.includes("criar") || limpa.includes("solicitar") || limpa.includes("novo") || limpa.includes("fazer") || limpa.includes("gerar") || limpa.includes("pedir") || limpa.includes("abertura"));

    const isComandoSolicitarAcesso =
      (limpa.includes("solicitar") || limpa.includes("pedir") || limpa.includes("preciso de") || limpa.includes("liberar") || limpa.includes("quero") || limpa.includes("conceder")) &&
      (limpa.includes("acesso") || limpa.includes("permissao") || limpa.includes("liberacao"));

    if (isComandoChamado || isComandoSolicitarAcesso) {
      const protocolo = gerarProtocoloChamado();
      const clienteNome = user?.name || user?.nome || (user?.email ? user.email.split("@")[0] : "Usuário");
      const clienteEmail = (user?.email || user?.username || "").toLowerCase();
      const clienteWhatsapp = user?.whatsapp || user?.telefone || "";
      const dataHora = new Date().toLocaleString("pt-BR");

      let categoria = "Suporte Técnico";
      if (limpa.includes("financeiro") || limpa.includes("pagamento") || limpa.includes("fatura") || limpa.includes("conta")) {
        categoria = "Financeiro / Fatura";
      } else if (limpa.includes("comercial") || limpa.includes("venda") || limpa.includes("contrato") || limpa.includes("plano")) {
        categoria = "Comercial";
      } else if (isComandoSolicitarAcesso || limpa.includes("acesso") || limpa.includes("permissao")) {
        categoria = "Suporte Técnico";
      }

      let assunto = "Solicitação via Assistente JSA";
      if (isComandoSolicitarAcesso || limpa.includes("acesso")) {
        let telaDetectada = "";
        for (const item of MAPA_ROTAS_PERMISSOES) {
          if (item.nomes.some((n) => limpa.includes(n))) {
            telaDetectada = item.titulo;
            break;
          }
        }
        assunto = telaDetectada ? `Solicitação de Acesso - ${telaDetectada}` : "Solicitação de Acesso a Módulo do Sistema";
      } else {
        const mAssunto = pergunta.match(/(?:sobre|de|assunto|motivo|para)\s+([a-zA-Z0-9\s]+?)(?:$|\.|\,)/i);
        if (mAssunto && mAssunto[1] && mAssunto[1].trim().length > 3) {
          assunto = mAssunto[1].trim();
        } else {
          assunto = `Atendimento Técnico - ${clienteNome}`;
        }
      }

      const novoChamado = {
        id: protocolo,
        clienteNome,
        clienteEmail,
        whatsapp: clienteWhatsapp,
        categoria,
        assunto,
        descricao: `Abertura realizada diretamente pelo chat da Assistente JSA:\n"${pergunta.trim()}"`,
        anexo: null,
        status: "Aberto",
        dataCriacao: dataHora,
        respostas: [],
      };

      try {
        const dataCompleta = JSON.parse(localStorage.getItem("chamados_db") || "[]");
        const atualizados = [novoChamado, ...dataCompleta];
        localStorage.setItem("chamados_db", JSON.stringify(atualizados));

        api.post("/chamados", novoChamado).catch((e) =>
          console.warn("Aviso ao persistir chamado via API:", e.message)
        );

        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("chamados-atualizados"));
      } catch (e) {
        console.error("Erro ao salvar chamado no storage:", e);
      }

      toast.success(`Chamado #${protocolo} aberto com sucesso!`);
      setTimeout(() => navigate("/chamados"), 1600);

      return {
        sucesso: true,
        texto: `✅ **Chamado Aberto com Sucesso!**

• **Protocolo**: \`#${protocolo}\`
• **Solicitante**: ${clienteNome}
• **Assunto**: ${assunto}
• **Categoria**: ${categoria}
• **Status**: Aberto
• **Data de Abertura**: ${dataHora}

Sua solicitação foi registrada no sistema e já está disponível para a nossa equipe técnica!

🚀 *Redirecionando você para a tela de **Atendimentos & Chamados** para acompanhar o chamado em tempo real...*`,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Ir para tela de ATENDIMENTOS",
        acaoRota: "/chamados",
        temBotaoWhats: false,
      };
    }

    // =========================================================================
    // 2.1 AÇÃO: EXCLUIR / CANCELAR CHAMADO DE SUPORTE
    // =========================================================================
    const isComandoExcluirChamado =
      (limpa.includes("chamado") || limpa.includes("ticket") || limpa.includes("protocolo")) &&
      (limpa.includes("cancelar") || limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("deletar") || limpa.includes("remover") || limpa.includes("fechar") || limpa.includes("encerrar"));

    if (isComandoExcluirChamado) {
      const rawChamados = localStorage.getItem("jsa_chamados_suporte") || "[]";
      let listaChamados = [];
      try {
        listaChamados = JSON.parse(rawChamados);
      } catch {}

      const mProt = pergunta.match(/JSA-\d{6}/i);
      const protBuscado = mProt ? mProt[0].toUpperCase() : null;

      let chamadoAlvo = null;
      let idxAlvo = -1;

      if (protBuscado) {
        idxAlvo = listaChamados.findIndex((c) => String(c.protocolo).toUpperCase() === protBuscado);
      } else {
        // Encontra o chamado mais recente aberto pelo usuário
        const emailUser = String(user?.email || "").toLowerCase();
        idxAlvo = listaChamados.findIndex((c) => {
          const cEmail = String(c.email || c.user_email || "").toLowerCase();
          return cEmail === emailUser && c.status !== "Cancelado" && c.status !== "Finalizado";
        });
      }

      if (idxAlvo !== -1) {
        chamadoAlvo = listaChamados[idxAlvo];
        chamadoAlvo.status = "Cancelado";
        chamadoAlvo.updatedAt = new Date().toISOString();
        listaChamados[idxAlvo] = chamadoAlvo;

        try {
          localStorage.setItem("jsa_chamados_suporte", JSON.stringify(listaChamados));
          window.dispatchEvent(new Event("chamados-atualizados"));
          window.dispatchEvent(new Event("storage"));
        } catch {}

        toast.info(`Chamado ${chamadoAlvo.protocolo} cancelado com sucesso!`);

        return {
          sucesso: true,
          texto: `🛑 **Chamado de Suporte Cancelado com Sucesso!**

• **Protocolo**: \`${chamadoAlvo.protocolo}\`
• **Assunto / Módulo**: **${chamadoAlvo.assunto || "Suporte Geral"}**
• **Status Atual**: 🔴 **Cancelado**
• **Data da Atualização**: \`${new Date().toLocaleString("pt-BR")}\`

A solicitação foi encerrada no sistema. Caso precise de suporte no futuro, basta me pedir para abrir um novo chamado!`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ver Central de Chamados",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      } else {
        return {
          sucesso: false,
          texto: `⚠️ Não localizei nenhum chamado em aberto para cancelamento${protBuscado ? ` com o protocolo \`${protBuscado}\`` : ""}.
          
Você pode me informar o número do protocolo exato (ex: *"Cancelar chamado JSA-123456"*) ou abrir a tela de Atendimentos.`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Atendimentos",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 3.1 AÇÃO: EXCLUIR CONTA A PAGAR OU A RECEBER
    // =========================================================================
    const isComandoExcluirConta =
      !limpa.includes("manutencao") &&
      !limpa.includes("contrato") &&
      !limpa.includes("todas") &&
      !limpa.includes("todos") &&
      !limpa.includes("massa") &&
      (limpa.includes("conta") || limpa.includes("despesa") || limpa.includes("receita") || limpa.includes("boleto") || limpa.includes("lancamento")) &&
      (limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("deletar") || limpa.includes("remover") || limpa.includes("cancelar"));

    if (isComandoExcluirConta) {
      if (!verificarAcessoUsuario("contas", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Contas**

NO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const lista = listarContas();
      const mCod = pergunta.match(/\b(\d{6})\b/);
      const codigoBuscado = mCod ? mCod[1] : null;
      const valorBuscado = parseValor(pergunta);

      let contaAlvo = null;

      // 1. Busca por código de 6 dígitos
      if (codigoBuscado) {
        contaAlvo = lista.find(
          (c) => String(c.codigo || c.codigoConta || "") === codigoBuscado || String(c.id || "").slice(-6) === codigoBuscado
        );
      }

      // 2. Busca por termo da descrição (ex: "conta de luz", "aluguel", "internet")
      if (!contaAlvo) {
        const termosConta = ["luz", "energia", "agua", "aluguel", "internet", "telefone", "fornecedor", "salario", "mercadoria", "imposto", "taxa", "pix", "combustivel", "gas", "manutencao"];
        for (const t of termosConta) {
          if (limpa.includes(t)) {
            contaAlvo = lista.find((c) => {
              const d = String(c.descricao || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              return d.includes(t);
            });
            if (contaAlvo) break;
          }
        }
      }

      // 3. Busca por valor exato se informado
      if (!contaAlvo && valorBuscado && valorBuscado > 0) {
        contaAlvo = lista.find((c) => Math.abs(Number(c.valor) - valorBuscado) < 0.05);
      }

      // 4. Se o usuário disser "excluir a última conta"
      if (!contaAlvo && (limpa.includes("ultima") || limpa.includes("recente"))) {
        contaAlvo = lista[lista.length - 1] || null;
      }

      if (contaAlvo) {
        try {
          excluirConta(contaAlvo.id);
          try {
            window.dispatchEvent(new Event("contas-atualizadas"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`🗑️ Conta "${contaAlvo.descricao}" excluída com sucesso!`);
          setTimeout(() => navigate("/contas"), 1200);

          return {
            sucesso: true,
            texto: `🗑️ **Conta Removida do Sistema com Sucesso!**

• **Descrição**: **${contaAlvo.descricao}**
• **Tipo**: Conta a ${contaAlvo.tipo || "Pagar"}
• **Valor**: ${formatarMoedaBR(contaAlvo.valor)}
• **Vencimento**: ${formatarDataBR(contaAlvo.vencimento)}
• **Código**: \`${contaAlvo.codigo || contaAlvo.codigoConta || contaAlvo.id}\`
• **Status**: Excluída

🚀 *Redirecionando você automaticamente para a **Gestão de Contas**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Ir para Gestão de Contas",
            acaoRota: "/contas",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao excluir conta via Chatbot:", err);
          return {
            sucesso: false,
            texto: `❌ Ocorreu um erro ao excluir a conta selecionada. Redirecionando para a tela de contas para conferência.`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Ir para Gestão de Contas",
            acaoRota: "/contas",
            temBotaoWhats: false,
          };
        }
      } else {
        const contasCadastradas = lista.slice(0, 5).map((c) => `• \`${c.codigo || c.id}\`: ${c.descricao} (${formatarMoedaBR(c.valor)})`).join("\n");
        return {
          sucesso: false,
          texto: `⚠️ Não consegui identificar com certeza qual conta você deseja excluir.

💡 *Dica:* Informe o código de 6 dígitos, nome ou valor da conta. Exemplo:
• *"Excluir conta de luz"*
• *"Excluir conta código 123456"*
• *"Excluir conta de R$ 150,00"*

📋 **Suas contas mais recentes:**
${contasCadastradas || "Nenhuma conta cadastrada no momento."}`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Gestão de Contas",
          acaoRota: "/contas",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 3.2 AÇÃO: MARCAR CONTA COMO PAGA / LIQUIDAR
    // =========================================================================
    const isComandoPagarConta =
      !limpa.includes("manutencao") &&
      (limpa.includes("conta") || limpa.includes("despesa") || limpa.includes("boleto") || limpa.includes("lancamento")) &&
      (limpa.includes("pagar") || limpa.includes("paguei") || limpa.includes("quitar") || limpa.includes("baixar") || limpa.includes("liquidar") || limpa.includes("marcar como pago") || limpa.includes("marcar como paga"));

    if (isComandoPagarConta) {
      if (!verificarAcessoUsuario("contas", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Contas**`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const lista = listarContas();
      const mCod = pergunta.match(/\b(\d{6})\b/);
      const codigoBuscado = mCod ? mCod[1] : null;

      let contaAlvo = null;
      if (codigoBuscado) {
        contaAlvo = lista.find(
          (c) => String(c.codigo || c.codigoConta || "") === codigoBuscado || String(c.id || "").slice(-6) === codigoBuscado
        );
      }

      if (!contaAlvo) {
        const termosConta = ["luz", "energia", "agua", "aluguel", "internet", "telefone", "fornecedor", "salario"];
        for (const t of termosConta) {
          if (limpa.includes(t)) {
            contaAlvo = lista.find((c) => {
              const d = String(c.descricao || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              return d.includes(t) && c.status !== "Pago";
            });
            if (contaAlvo) break;
          }
        }
      }

      if (contaAlvo) {
        marcarComoPago(contaAlvo.id);
        try {
          window.dispatchEvent(new Event("contas-atualizadas"));
          window.dispatchEvent(new Event("storage"));
        } catch (e) {}

        toast.success(`✅ Conta "${contaAlvo.descricao}" liquidada!`);
        setTimeout(() => navigate("/contas"), 1200);

        return {
          sucesso: true,
          texto: `✅ **Conta Liquidada e Baixada com Sucesso!**

• **Descrição**: **${contaAlvo.descricao}**
• **Valor Quitado**: ${formatarMoedaBR(contaAlvo.valor)}
• **Status**: 🟢 **Pago**
• **Data da Baixa**: \`${new Date().toLocaleDateString("pt-BR")}\`

🚀 *Redirecionando você para a **Gestão de Contas**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Gestão de Contas",
          acaoRota: "/contas",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 3.3 AÇÃO: INSERÇÃO / CADASTRO DE CONTA A RECEBER OU A PAGAR
    // =========================================================================
    const isComandoConta =
      !limpa.includes("manutencao") &&
      (limpa.includes("conta") || limpa.includes("despesa") || limpa.includes("receita") || limpa.includes("lancamento") || limpa.includes("boleto")) &&
      (limpa.includes("adicionar") || limpa.includes("inserir") || limpa.includes("cadastrar") || limpa.includes("criar") || limpa.includes("lancar") || limpa.includes("salvar") || (limpa.includes("colocar") && !limpa.includes("tela")) || limpa.includes("valor"));

    if (isComandoConta) {
      if (!verificarAcessoUsuario("contas", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Contas**

NO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.

💡 *Dica:* Você pode me pedir: *"Abrir chamado solicitando acesso a tela de Gestão de Contas"* que eu crio a solicitação para você agora mesmo!`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const isReceber =
        limpa.includes("receber") ||
        limpa.includes("receita") ||
        limpa.includes("cliente") ||
        limpa.includes("venda") ||
        limpa.includes("entrada");

      const tipo = isReceber ? "Receber" : "Pagar";
      const valor = parseValor(pergunta);
      const vencimento = parseDataVencimento(pergunta);

      let descricao = `Conta a ${tipo} inserida via Assistente JSA`;
      const descMatches = [
        /(?:conta|despesa|receita)\s+de\s+([a-zA-Z0-9\s]+?)(?:\s+(?:no\s+valor|na\s+data|para|em|vencimento|valor|$))/i,
        /referente\s+a\s+([a-zA-Z0-9\s]+?)(?:\s+(?:no\s+valor|na\s+data|para|em|vencimento|valor|$))/i,
      ];
      for (const rx of descMatches) {
        const m = pergunta.match(rx);
        if (m && m[1] && m[1].trim().length > 2) {
          descricao = m[1].trim();
          break;
        }
      }

      if (valor && valor > 0) {
        try {
          const novaConta = salvarConta({
            descricao,
            tipo,
            valor,
            vencimento,
            categoria: tipo === "Receber" ? "Receitas Operacionais" : "Despesas Administrativas",
            formaPagamento: "PIX",
            status: "Pendente",
          });

          try {
            window.dispatchEvent(new Event("contas-atualizadas"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`Conta a ${tipo} de ${formatarMoedaBR(valor)} cadastrada com sucesso!`);
          setTimeout(() => navigate("/contas"), 1200);

          return {
            sucesso: true,
            texto: `✅ **Conta a ${tipo} Inserida com Sucesso!**
            
• **Descrição**: ${novaConta?.descricao || descricao}
• **Tipo**: Conta a ${tipo}
• **Valor**: ${formatarMoedaBR(valor)}
• **Vencimento**: ${formatarDataBR(vencimento)}
• **Código Identificador**: \`${novaConta?.codigo || novaConta?.id || "JSA-AUT"}\`
• **Status**: Pendente

🚀 *Redirecionando você automaticamente para a tela de **Gestão de Contas**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Ir para Gestão de Contas",
            acaoRota: "/contas",
            temBotaoWhats: false,
          };
        } catch (err) {
          console.error("Erro ao inserir conta automaticamente:", err);
          setTimeout(() => navigate("/contas"), 1200);
          return {
            sucesso: false,
            texto: `Houve uma instabilidade ao salvar a conta automaticamente, mas já preparei tudo e estou te direcionando para a tela **Gestão de Contas** para finalizar o lançamento!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Gestão de Contas",
            acaoRota: "/contas",
            temBotaoWhats: true,
          };
        }
      } else {
        setTimeout(() => navigate("/contas"), 1200);
        return {
          sucesso: true,
          texto: `Entendi que você deseja cadastrar uma **Conta a ${tipo}**!
          
💡 *Dica:* Para cadastrar tudo em 1 comando, você pode me dizer: *"Adicionar uma conta a ${tipo.toLowerCase()} no valor de R$ 50,00 para o dia 20/12/2026"*.

🚀 *Redirecionando você agora para a tela de **Gestão de Contas**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Gestão de Contas",
          acaoRota: "/contas",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 4. AÇÃO: SIMULAÇÃO DE CRÉDITO / MAQUININHA DE CARTÃO
    // =========================================================================
    const isComandoSimulacao =
      limpa.includes("simul") ||
      (limpa.includes("maquininha") && (limpa.includes("taxa") || limpa.includes("calcul") || limpa.includes("venda")));

    if (isComandoSimulacao) {
      if (!verificarAcessoUsuario("simulador", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Simulador**

NO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.

💡 *Dica:* Você pode me pedir: *"Abrir chamado solicitando acesso a tela do Simulador"* que eu crio a solicitação para você agora mesmo!`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const valor = parseValor(pergunta);
      const mParcelas = limpa.match(/(\d{1,2})\s*(?:x|vezes|parcelas)/i);
      const parcelas = mParcelas ? parseInt(mParcelas[1], 10) : 1;
      const isDebito = limpa.includes("debito") || limpa.includes("débito");

      if (valor && valor > 0) {
        let taxaPercentual = 0;
        let modalidadeNome = "";

        if (isDebito) {
          taxaPercentual = 1.39;
          modalidadeNome = "Débito";
        } else if (parcelas === 1) {
          taxaPercentual = 3.19;
          modalidadeNome = "Crédito à Vista";
        } else {
          taxaPercentual = Number((3.79 + (parcelas - 1) * 1.15).toFixed(2));
          modalidadeNome = `Crédito Parcelado em ${parcelas}x`;
        }

        const valorTaxa = Number(((valor * taxaPercentual) / 100).toFixed(2));
        const valorLiquidoReceber = Number((valor - valorTaxa).toFixed(2));
        const valorParcelaCliente = Number((valor / parcelas).toFixed(2));

        const fatorRepasse = 1 - taxaPercentual / 100;
        const valorTotalRepasse = Number((valor / fatorRepasse).toFixed(2));
        const valorParcelaRepasse = Number((valorTotalRepasse / parcelas).toFixed(2));

        try {
          salvarSimulacao({
            valor,
            total: valor,
            jurosTotal: valorTaxa,
            parcelas,
            parcela: valorParcelaCliente,
            juros: taxaPercentual,
            status: "SIMULADO",
          });
          window.dispatchEvent(new Event("simulacoes-atualizadas"));
        } catch (e) {}

        setTimeout(() => navigate("/simulador"), 1500);

        return {
          sucesso: true,
          texto: `💳 **Simulação de Maquininha Realizada com Sucesso!**

• **Valor da Venda**: ${formatarMoedaBR(valor)}
• **Modalidade**: ${modalidadeNome}
• **Taxa da Operadora**: **${taxaPercentual}%** (${formatarMoedaBR(valorTaxa)})
• **Valor Líquido a Receber**: **${formatarMoedaBR(valorLiquidoReceber)}**
• **Parcela do Cliente**: ${parcelas}x de ${formatarMoedaBR(valorParcelaCliente)}

🎯 **Modo Repasse de Taxa (Para Receber o Valor Integral):**
• **Cobrar do Cliente**: **${formatarMoedaBR(valorTotalRepasse)}** (${parcelas}x de ${formatarMoedaBR(valorParcelaRepasse)})
• **Seu Ganho Líquido**: **${formatarMoedaBR(valor)}** (sem perdas de taxa!)

🚀 *Redirecionando você para o **Simulador de Maquininha**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Simulador de Vendas",
          acaoRota: "/simulador",
          temBotaoWhats: false,
        };
      } else {
        setTimeout(() => navigate("/simulador"), 1200);
        return {
          sucesso: true,
          texto: `Você pode simular vendas em débito, crédito à vista ou parcelado em até 18x!
          
💡 *Exemplo de comando direto:* *"Simular venda de R$ 500 em 10x"*

🚀 *Redirecionando você para a tela do **Simulador de Maquininha**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para o Simulador",
          acaoRota: "/simulador",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.1 AÇÃO: EXCLUIR NOTA FISCAL (NF-E / CONTROLE DE NOTAS)
    // =========================================================================
    const isComandoExcluirNota =
      !limpa.includes("manutencao") &&
      !limpa.includes("contrato") &&
      !limpa.includes("todas") &&
      !limpa.includes("todos") &&
      !limpa.includes("massa") &&
      (limpa.includes("nota") || limpa.includes("danfe") || limpa.includes("nfe") || limpa.includes("nf")) &&
      (limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("deletar") || limpa.includes("remover") || limpa.includes("cancelar"));

    if (isComandoExcluirNota) {
      if (!verificarAcessoUsuario("controle-notas", user) && !verificarAcessoUsuario("notas", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Notas**\n\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS.`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const listaControle = listarControleNotas(user);
      const listaNotas = listarNotas(user);

      const mChave = pergunta.match(/\b(\d{44})\b/);
      const chaveBuscada = mChave ? mChave[1] : null;
      const mNum = pergunta.match(/(?:nota|nf|danfe|numero|nº|n)\s*(\d{1,9})/i) || pergunta.match(/\b(\d{1,8})\b/);
      const numBuscado = mNum ? mNum[1] : null;

      let notaAlvoControle = null;
      let notaAlvoNfe = null;

      if (chaveBuscada) {
        notaAlvoControle = listaControle.find((n) => String(n.chavedeacesso || "").replace(/\D+/g, "") === chaveBuscada);
        notaAlvoNfe = listaNotas.find((n) => String(n.chavedeacesso || "").replace(/\D+/g, "") === chaveBuscada);
      } else if (numBuscado) {
        notaAlvoControle = listaControle.find((n) => String(n.numero || "").trim() === numBuscado || String(n.id || "") === numBuscado);
        notaAlvoNfe = listaNotas.find((n) => String(n.numero || "").trim() === numBuscado || String(n.id || "") === numBuscado);
      } else {
        // Busca por fornecedor
        const fornecedoresTermos = ["fornecedor", "distribuidora", "comercio", "mercado", "atacado", "ltda", "sa"];
        for (const t of fornecedoresTermos) {
          if (limpa.includes(t)) {
            notaAlvoControle = listaControle.find((n) => String(n.fornecedor || "").toLowerCase().includes(t));
            if (notaAlvoControle) break;
          }
        }
      }

      if (notaAlvoControle || notaAlvoNfe) {
        const numFinal = notaAlvoControle?.numero || notaAlvoNfe?.numero || "NF";
        const chaveFinal = notaAlvoControle?.chavedeacesso || notaAlvoNfe?.chavedeacesso || "";
        const fornecedorFinal = notaAlvoControle?.fornecedor || notaAlvoNfe?.origem || "Fornecedor";

        if (notaAlvoControle) excluirControleNota(notaAlvoControle.id);
        if (notaAlvoNfe) excluirNota(notaAlvoNfe.id);

        try {
          window.dispatchEvent(new Event("notas-atualizadas"));
          window.dispatchEvent(new Event("controle-notas-atualizado"));
          window.dispatchEvent(new Event("storage"));
        } catch (e) {}

        toast.success(`🗑️ Nota Fiscal nº ${numFinal} excluída com sucesso!`);
        setTimeout(() => navigate("/controle-notas"), 1200);

        return {
          sucesso: true,
          texto: `🗑️ **Nota Fiscal Excluída com Sucesso!**

• **Número da Nota**: NF nº **${numFinal}**
• **Fornecedor / Emitente**: ${fornecedorFinal}
${chaveFinal ? `• **Chave de Acesso**: \`${chaveFinal}\`` : ""}
• **Status**: Excluída da base de dados

🚀 *Redirecionando você para o **Controle de Notas**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Controle de Notas",
          acaoRota: "/controle-notas",
          temBotaoWhats: false,
        };
      } else {
        return {
          sucesso: false,
          texto: `⚠️ Não consegui localizar a Nota Fiscal solicitada para exclusão.
          
💡 *Dica:* Informe o número da NF ou a chave de 44 dígitos (ex: *"Excluir nota fiscal 1234"* ou *"Excluir nota 35260100000000000000000000000000000000000000"*).`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Controle de Notas",
          acaoRota: "/controle-notas",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.2 AÇÃO: INSERIR / CADASTRAR NOTA FISCAL
    // =========================================================================
    const isComandoNota =
      !limpa.includes("manutencao") &&
      (limpa.includes("nota") || limpa.includes("danfe") || limpa.includes("nfe")) &&
      (limpa.includes("inserir") || limpa.includes("cadastrar") || limpa.includes("adicionar") || limpa.includes("lancar") || limpa.includes("chave") || limpa.includes("leitor") || limpa.includes("criar"));

    if (isComandoNota) {
      if (!verificarAcessoUsuario("controle-notas", user) && !verificarAcessoUsuario("notas", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Notas**

NO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.

💡 *Dica:* Você pode me pedir: *"Abrir chamado solicitando acesso a tela de Controle de Notas"* que eu crio a solicitação para você agora mesmo!`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const mChave = pergunta.match(/\b(\d{44})\b/);
      if (mChave) {
        const chave = mChave[1];
        const uf = chave.slice(0, 2);
        const aamm = chave.slice(2, 6);
        const cnpj = chave.slice(6, 20);
        const modelo = chave.slice(20, 22);
        const serie = chave.slice(22, 25);
        const nNF = String(Number(chave.slice(25, 34)));
        const valor = parseValor(pergunta) || 0;

        try {
          const decod = decodificarChaveControle(chave);
          const novaNota = salvarNota({
            chavedeacesso: chave,
            numero: nNF,
            cnpj,
            modelo,
            serie,
            valor,
            tipoConta: "Receber",
            status: "Emitida",
          }, user);

          salvarControleNota({
            chavedeacesso: chave,
            cnpj,
            numero: nNF,
            fornecedor: decod?.fornecedor || `Emitente CNPJ ${cnpj}`,
            valor,
            status: "Recebida",
          }, user);

          try {
            window.dispatchEvent(new Event("notas-atualizadas"));
            window.dispatchEvent(new Event("controle-notas-atualizado"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`Nota Fiscal nº ${nNF} cadastrada com sucesso!`);
          setTimeout(() => navigate("/controle-notas"), 1200);

          return {
            sucesso: true,
            texto: `🧾 **Nota Fiscal Decodificada e Cadastrada com Sucesso!**

• **Número da Nota**: NF ${nNF} (Série ${serie})
• **CNPJ Emitente**: \`${cnpj}\`
• **Fornecedor**: **${decod?.fornecedor || "Cadastrado via Assistente JSA"}**
• **UF / Emissão**: UF ${uf} • Ano/Mês: 20${aamm.slice(0, 2)}/${aamm.slice(2, 4)}
• **Chave de Acesso**: \`${chave}\`
${valor > 0 ? `• **Valor**: ${formatarMoedaBR(valor)}` : ""}

🚀 *Redirecionando você para o **Controle de Notas Fiscais**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Controle de Notas",
            acaoRota: "/controle-notas",
            temBotaoWhats: false,
          };
        } catch (e) {
          setTimeout(() => navigate("/controle-notas"), 1200);
          return {
            sucesso: false,
            texto: `Identifiquei a chave da Nota Fiscal (\`${chave}\`). Estou te direcionando para o Controle de Notas para conferência e confirmação!`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Controle de Notas",
            acaoRota: "/controle-notas",
            temBotaoWhats: false,
          };
        }
      } else {
        const mNumAvulso = pergunta.match(/(?:nota|nf|danfe)\s*(?:numero|nº|n|de)?\s*(\d{1,9})/i);
        const valorAvulso = parseValor(pergunta);
        if (mNumAvulso && valorAvulso > 0) {
          const numNf = mNumAvulso[1];
          try {
            salvarNota({
              numero: numNf,
              valor: valorAvulso,
              status: "Emitida",
              tipoConta: "Receber",
              origem: "Assistente JSA",
            }, user);

            salvarControleNota({
              numero: numNf,
              valor: valorAvulso,
              fornecedor: "Fornecedor Informado via Chatbot",
              status: "Recebida",
            }, user);

            try {
              window.dispatchEvent(new Event("notas-atualizadas"));
              window.dispatchEvent(new Event("controle-notas-atualizado"));
              window.dispatchEvent(new Event("storage"));
            } catch (e) {}

            toast.success(`Nota Fiscal nº ${numNf} cadastrada com sucesso!`);
            setTimeout(() => navigate("/controle-notas"), 1200);

            return {
              sucesso: true,
              texto: `🧾 **Nota Fiscal nº ${numNf} Cadastrada com Sucesso!**

• **Número da Nota**: NF nº **${numNf}**
• **Valor**: ${formatarMoedaBR(valorAvulso)}
• **Status**: Registrada no Controle de Notas

🚀 *Redirecionando você para o **Controle de Notas**...*`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Ir para Controle de Notas",
              acaoRota: "/controle-notas",
              temBotaoWhats: false,
            };
          } catch (e) {}
        }

        setTimeout(() => navigate("/controle-notas"), 1200);
        return {
          sucesso: true,
          texto: `Para cadastrar uma Nota Fiscal, basta colar a chave de 44 dígitos da DANFE ou me dizer: *"Cadastrar nota 1234 no valor de R$ 350,00"*.
          
🚀 *Redirecionando você para a tela de **Controle de Notas Fiscais**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Controle de Notas",
          acaoRota: "/controle-notas",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.3 AÇÃO: CRIAR / ADICIONAR ORDEM DE SERVIÇO (O.S)
    // =========================================================================
    const isComandoCriarOS =
      !limpa.includes("manutencao") &&
      !limpa.includes("contrato") &&
      !limpa.includes("produto") &&
      !limpa.includes("conta") &&
      !limpa.includes("nota") &&
      !limpa.includes("chamado") &&
      !limpa.includes("uniforme") &&
      (limpa.includes("ordem de servico") || limpa.includes("ordens de servico") || limpa.includes("ordem") || limpa.includes("nova os") || limpa.includes("abrir os") || limpa.includes("criar os") || limpa.includes("novo servico") || /\b(o\.s|o\.s\.)\b/.test(limpa)) &&
      (limpa.includes("criar") || limpa.includes("adicionar") || limpa.includes("abrir") || limpa.includes("cadastrar") || limpa.includes("lancar") || limpa.includes("nova os") || limpa.includes("novo servico"));

    if (isComandoCriarOS) {
      if (!verificarAcessoUsuario("ordem-servico", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito às Ordens de Serviço**\n\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS.`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      // Extrai dados da O.S (cliente, equipamento, defeito, valor)
      let clienteNome = "Cliente Balcão";
      const mCliente = pergunta.match(/(?:cliente|para|ao|do|da)\s+([a-zA-ZÀ-ÿ\s]+?)(?:\s+(?:equipamento|com|defeito|problema|aparelho|no\s+valor|valor|$))/i);
      if (mCliente && mCliente[1] && mCliente[1].trim().length > 2) {
        clienteNome = mCliente[1].trim();
      }

      let equipamento = "Equipamento / Dispositivo";
      const mEq = pergunta.match(/(?:equipamento|aparelho|computador|notebook|celular|item|maquina)\s+([a-zA-ZÀ-ÿ0-9\s]+?)(?:\s+(?:com|defeito|problema|valor|$))/i);
      if (mEq && mEq[1] && mEq[1].trim().length > 2) {
        equipamento = mEq[1].trim();
      } else if (limpa.includes("computador") || limpa.includes("pc")) {
        equipamento = "Computador Desktop";
      } else if (limpa.includes("notebook") || limpa.includes("laptop")) {
        equipamento = "Notebook";
      } else if (limpa.includes("celular") || limpa.includes("smartphone")) {
        equipamento = "Smartphone";
      } else if (limpa.includes("impressora")) {
        equipamento = "Impressora";
      }

      let defeito = "Manutenção preventiva / corretiva solicitada";
      const mDef = pergunta.match(/(?:defeito|problema|com|servico|reparo)\s+([a-zA-ZÀ-ÿ0-9\s]+?)(?:\s+(?:no\s+valor|valor|$))/i);
      if (mDef && mDef[1] && mDef[1].trim().length > 2) {
        defeito = mDef[1].trim();
      }

      const valorOS = parseValor(pergunta) || 0;
      const numOS = `OS-${Math.floor(1000 + Math.random() * 9000)}`;

      try {
        const novaOS = {
          id: Date.now(),
          numeroOS: numOS,
          cliente: { nome: clienteNome, telefone: "(65) 99999-9999" },
          equipamento,
          defeito,
          diagnostico: "Registrado via Assistente JSA",
          solucao: "",
          valor: valorOS,
          status: "Pendente",
          tecnicoResponsavel: user?.name || user?.email || "Técnico JSA",
          dataAbertura: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };

        adicionarOrdem(novaOS);
        toast.success(`Ordem de Serviço ${numOS} criada com sucesso!`);
        setTimeout(() => navigate("/ordens"), 1200);

        return {
          sucesso: true,
          texto: `🛠️ **Ordem de Serviço (O.S) Aberta com Sucesso!**

• **Número da O.S**: \`${numOS}\`
• **Cliente**: **${clienteNome}**
• **Equipamento**: ${equipamento}
• **Defeito / Serviço**: ${defeito}
${valorOS > 0 ? `• **Valor Estimado**: ${formatarMoedaBR(valorOS)}` : ""}
• **Técnico Responsável**: \`${user?.name || "Técnico JSA"}\`
• **Status**: 🟡 **Pendente**

🚀 *Redirecionando você para o painel de **Ordens de Serviço**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Ordens de Serviço",
          acaoRota: "/ordens",
          temBotaoWhats: false,
        };
      } catch (err) {
        console.error("Erro ao criar OS via Chatbot:", err);
        return {
          sucesso: false,
          texto: `Ocorreu uma instabilidade ao cadastrar a OS. Redirecionando para a tela de Ordens de Serviço...`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Ordens de Serviço",
          acaoRota: "/ordens",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.4 AÇÃO: EXCLUIR ORDEM DE SERVIÇO INDIVIDUAL (O.S)
    // =========================================================================
    const isComandoExcluirOSIndividual =
      !limpa.includes("manutencao") &&
      !limpa.includes("contrato") &&
      !limpa.includes("produto") &&
      !limpa.includes("conta") &&
      !limpa.includes("nota") &&
      !limpa.includes("usuario") &&
      !limpa.includes("chamado") &&
      !limpa.includes("uniforme") &&
      (limpa.includes("ordem de servico") || limpa.includes("ordens de servico") || limpa.includes("ordem") || limpa.includes("ordens") || /\b(os|o\.s)\b/.test(limpa)) &&
      (limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("deletar") || limpa.includes("remover") || limpa.includes("cancelar")) &&
      !limpa.includes("todas") &&
      !limpa.includes("massa") &&
      !limpa.includes("tudo") &&
      !limpa.includes("total");

    if (isComandoExcluirOSIndividual) {
      if (!verificarAcessoUsuario("ordem-servico", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito às Ordens de Serviço**`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const ordens = listarOrdens();
      const mNum = pergunta.match(/(?:os|ordem)\s*(?:numero|nº|n|-)?\s*(\d{1,8})/i) || pergunta.match(/\b(\d{3,6})\b/);
      const numBuscado = mNum ? mNum[1] : null;

      let osAlvo = null;
      if (numBuscado) {
        osAlvo = ordens.find(
          (o) =>
            String(o.numeroOS || "").includes(numBuscado) ||
            String(o.id || "") === numBuscado ||
            String(o.id || "").slice(-4) === numBuscado
        );
      }

      if (!osAlvo) {
        // Busca por nome de cliente na OS
        const termosCliente = ["carlos", "joao", "maria", "empresa", "cliente", "marcos", "ana"];
        for (const t of termosCliente) {
          if (limpa.includes(t)) {
            osAlvo = ordens.find((o) => {
              const cli = String(o.cliente?.nome || o.cliente || "").toLowerCase();
              return cli.includes(t);
            });
            if (osAlvo) break;
          }
        }
      }

      if (osAlvo) {
        excluirOrdem(osAlvo.numeroOS || osAlvo.id, "Exclusão solicitada via Assistente JSA", user);
        toast.success(`🗑️ Ordem de Serviço ${osAlvo.numeroOS || osAlvo.id} excluída!`);
        setTimeout(() => navigate("/ordens"), 1200);

        return {
          sucesso: true,
          texto: `🗑️ **Ordem de Serviço Excluída com Sucesso!**\n\n• **Número da O.S**: \`${osAlvo.numeroOS || osAlvo.id}\`\n• **Cliente**: **${osAlvo.cliente?.nome || osAlvo.cliente || "Cliente"}**\n• **Equipamento**: ${osAlvo.equipamento || "Equipamento"}\n• **Status**: Excluída do sistema\n\n🚀 *Redirecionando você para o painel de **Ordens de Serviço**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Ordens de Serviço",
          acaoRota: "/ordens",
          temBotaoWhats: false,
        };
      } else {
        const ordensAbertas = ordens.slice(0, 5).map((o) => `• \`${o.numeroOS || o.id}\`: ${o.cliente?.nome || o.cliente || "Cliente"} - ${o.equipamento || "Item"}`).join("\n");
        return {
          sucesso: false,
          texto: `⚠️ Não consegui localizar a Ordem de Serviço solicitada para exclusão.\n\n💡 *Dica:* Informe o número da O.S ou o nome do cliente (ex: *"Excluir ordem de serviço 101"* ou *"Excluir OS do Carlos"*).\n\n📋 **Ordens de Serviço cadastradas:**\n${ordensAbertas || "Nenhuma O.S cadastrada no momento."}`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Ordens de Serviço",
          acaoRota: "/ordens",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.5 AÇÃO: GESTÃO DE ESTOQUE (CADASTRAR OU EXCLUIR PRODUTO)
    // =========================================================================
    const isComandoEstoque =
      !limpa.includes("manutencao") &&
      !limpa.includes("contrato") &&
      !limpa.includes("ordem") &&
      (limpa.includes("produto") || limpa.includes("estoque") || limpa.includes("item do estoque")) &&
      (limpa.includes("cadastrar") || limpa.includes("adicionar") || limpa.includes("criar") || limpa.includes("inserir") || limpa.includes("excluir") || limpa.includes("remover") || limpa.includes("apagar") || limpa.includes("deletar"));

    if (isComandoEstoque) {
      if (!verificarAcessoUsuario("estoque", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Módulo de Estoque**`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const isExcluir = limpa.includes("excluir") || limpa.includes("remover") || limpa.includes("apagar") || limpa.includes("deletar");
      const listaProds = listarProdutos();

      if (isExcluir) {
        let prodAlvo = null;
        for (const p of listaProds) {
          const nomeNorm = String(p.nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (nomeNorm && limpa.includes(nomeNorm)) {
            prodAlvo = p;
            break;
          }
        }

        if (prodAlvo) {
          excluirProduto(prodAlvo.id);
          try {
            window.dispatchEvent(new Event("estoque-atualizado"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`🗑️ Produto "${prodAlvo.nome}" removido do estoque!`);
          setTimeout(() => navigate("/estoque"), 1200);

          return {
            sucesso: true,
            texto: `🗑️ **Produto Excluído do Estoque com Sucesso!**\n\n• **Produto**: **${prodAlvo.nome}**\n• **Quantidade que havia**: ${prodAlvo.quantidade} un.\n• **Valor Unitário**: ${formatarMoedaBR(prodAlvo.valorUnitario)}\n\n🚀 *Redirecionando você para a tela de **Estoque**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Controle de Estoque",
            acaoRota: "/estoque",
            temBotaoWhats: false,
          };
        } else {
          return {
            sucesso: false,
            texto: `⚠️ Não consegui encontrar o produto que você deseja excluir no estoque. Informe o nome exato do produto (ex: *"Excluir produto Teclado USB do estoque"*).`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Controle de Estoque",
            acaoRota: "/estoque",
            temBotaoWhats: false,
          };
        }
      } else {
        // Cadastrar produto no estoque
        let nomeProd = "Produto Cadastrado via Chatbot";
        const mNome = pergunta.match(/(?:produto|item)\s+([a-zA-ZÀ-ÿ0-9\s]+?)(?:\s+(?:com|quantidade|qtd|valor|preco|no\s+valor|$))/i);
        if (mNome && mNome[1] && mNome[1].trim().length > 2) {
          nomeProd = mNome[1].trim();
        }

        const mQtd = pergunta.match(/(?:quantidade|qtd|com)\s*(\d+)/i) || pergunta.match(/(\d+)\s*(?:unidades|pecas|itens|un)/i);
        const quantidade = mQtd ? parseInt(mQtd[1], 10) : 10;
        const valorUnitario = parseValor(pergunta) || 0;

        const novoP = salvarProduto({
          nome: nomeProd,
          quantidade,
          valorUnitario,
          estoqueMinimo: 5,
        });

        try {
          window.dispatchEvent(new Event("estoque-atualizado"));
          window.dispatchEvent(new Event("storage"));
        } catch (e) {}

        toast.success(`Produto "${nomeProd}" cadastrado no estoque!`);
        setTimeout(() => navigate("/estoque"), 1200);

        return {
          sucesso: true,
          texto: `📦 **Produto Cadastrado no Estoque com Sucesso!**\n\n• **Produto**: **${novoP?.nome || nomeProd}**\n• **Quantidade Inicial**: **${quantidade} unidades**\n${valorUnitario > 0 ? `• **Valor Unitário**: ${formatarMoedaBR(valorUnitario)}` : ""}\n• **Estoque Mínimo Alerta**: 5 unidades\n\n🚀 *Redirecionando você para o **Controle de Estoque**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Controle de Estoque",
          acaoRota: "/estoque",
          temBotaoWhats: false,
        };
      }
    }

    // =========================================================================
    // 5.6 AÇÃO: GESTÃO DE CONTRATOS (EMPRESARIAIS & CONTRATOS DE INTERNET)
    // =========================================================================
    const isComandoContrato =
      !limpa.includes("manutencao") &&
      (limpa.includes("contrato") || limpa.includes("contratos") || limpa.includes("assinante") || limpa.includes("assinantes") || limpa.includes("provedor")) &&
      (limpa.includes("cadastrar") || limpa.includes("adicionar") || limpa.includes("criar") || limpa.includes("inserir") || limpa.includes("excluir") || limpa.includes("remover") || limpa.includes("apagar") || limpa.includes("cancelar") || limpa.includes("bloquear") || limpa.includes("desbloquear") || limpa.includes("velocidade") || limpa.includes("mudar velocidade") || limpa.includes("alterar velocidade"));

    if (isComandoContrato) {
      const isInternet =
        limpa.includes("internet") ||
        limpa.includes("provedor") ||
        limpa.includes("mbps") ||
        limpa.includes("mega") ||
        limpa.includes("fidelidade") ||
        limpa.includes("navegacao") ||
        limpa.includes("assinante") ||
        limpa.includes("contrato-internet");

      if (isInternet) {
        if (!verificarAcessoUsuario("contrato-internet", user)) {
          return {
            sucesso: false,
            texto: `⚠️ **Acesso Restrito ao Módulo de Contrato Internet**`,
            temAcaoNavegacao: true,
            acaoTexto: "Ir para tela de ATENDIMENTOS",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        const rawInt = localStorage.getItem("contratosInternet") || "[]";
        let listaInt = [];
        try { listaInt = JSON.parse(rawInt); } catch {}

        const isExcluir = limpa.includes("excluir") || limpa.includes("remover") || limpa.includes("apagar") || limpa.includes("cancelar");
        const isBloquear = limpa.includes("bloquear") && !limpa.includes("desbloquear");
        const isDesbloquear = limpa.includes("desbloquear") || limpa.includes("liberar");
        const isVelocidade = limpa.includes("velocidade") || limpa.includes("mbps") || limpa.includes("mega");

        // 1. Bloqueio ou Desbloqueio de Navegação
        if (isBloquear || isDesbloquear) {
          let alvoIdx = -1;
          for (let i = 0; i < listaInt.length; i++) {
            const cNome = String(listaInt[i].nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const cCpf = String(listaInt[i].cpf || "").replace(/\D+/g, "");
            if ((cNome && limpa.includes(cNome)) || (cCpf && limpa.includes(cCpf))) {
              alvoIdx = i;
              break;
            }
          }

          if (alvoIdx !== -1) {
            const clienteAlvo = listaInt[alvoIdx];
            clienteAlvo.bloqueado = isBloquear;
            clienteAlvo.statusNavegacao = isBloquear ? "Bloqueada" : "Ativa";
            clienteAlvo.motivoBloqueio = isBloquear ? "Bloqueio solicitado via Assistente IA JSA" : "";
            clienteAlvo.updatedAt = new Date().toISOString();
            listaInt[alvoIdx] = clienteAlvo;
            localStorage.setItem("contratosInternet", JSON.stringify(listaInt));

            try {
              window.dispatchEvent(new Event("contratos-internet-atualizados"));
              window.dispatchEvent(new Event("storage"));
            } catch {}

            toast.info(`Navegação de "${clienteAlvo.nome}" ${isBloquear ? "BLOQUEADA" : "LIBERADA"}!`);
            setTimeout(() => navigate("/contrato-internet"), 1200);

            return {
              sucesso: true,
              texto: `🌐 **Status de Navegação de Internet Atualizado!**\n\n• **Assinante**: **${clienteAlvo.nome}**\n• **Status da Conexão**: ${isBloquear ? "🔴 **BLOQUEADA**" : "🟢 **ATIVA / LIBERADA**"}\n• **Velocidade Contratada**: **${clienteAlvo.velocidade || 300} Mbps**\n• **Atualizado por**: \`${user?.name || "Admin JSA"}\`\n\n🚀 *Redirecionando você para a tela de **Contrato Internet**...*`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Abrir Contrato Internet",
              acaoRota: "/contrato-internet",
              temBotaoWhats: false,
            };
          }
        }

        // 2. Exclusão de Assinante / Contrato Internet
        if (isExcluir) {
          let alvoIdx = -1;
          for (let i = 0; i < listaInt.length; i++) {
            const cNome = String(listaInt[i].nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const cCpf = String(listaInt[i].cpf || "").replace(/\D+/g, "");
            if ((cNome && limpa.includes(cNome)) || (cCpf && limpa.includes(cCpf))) {
              alvoIdx = i;
              break;
            }
          }

          if (alvoIdx !== -1) {
            const removido = listaInt.splice(alvoIdx, 1)[0];
            localStorage.setItem("contratosInternet", JSON.stringify(listaInt));

            try {
              window.dispatchEvent(new Event("contratos-internet-atualizados"));
              window.dispatchEvent(new Event("storage"));
            } catch {}

            toast.success(`🗑️ Contrato de internet de "${removido.nome}" excluído!`);
            setTimeout(() => navigate("/contrato-internet"), 1200);

            return {
              sucesso: true,
              texto: `🗑️ **Contrato de Internet Removido com Sucesso!**\n\n• **Assinante**: **${removido.nome}**\n• **CPF**: \`${removido.cpf || "Não informado"}\`\n• **Plano**: ${removido.velocidade || 300} Mbps (${formatarMoedaBR(removido.valorPlano || removido.valor || 99.9)})\n• **Status**: Removido da base de assinantes\n\n🚀 *Redirecionando você para a tela de **Contrato Internet**...*`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Abrir Contrato Internet",
              acaoRota: "/contrato-internet",
              temBotaoWhats: false,
            };
          } else {
            return {
              sucesso: false,
              texto: `⚠️ Não consegui localizar o assinante de internet para exclusão. Informe o nome ou CPF do cliente (ex: *"Excluir contrato de internet do João"*).`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Abrir Contrato Internet",
              acaoRota: "/contrato-internet",
              temBotaoWhats: false,
            };
          }
        }

        // 3. Cadastro de Novo Assinante / Contrato Internet
        let nomeCli = "Novo Assinante Provedor";
        const mCli = pergunta.match(/(?:cliente|para|nome|assinante)\s+([a-zA-ZÀ-ÿ\s]+?)(?:\s+(?:com|velocidade|plano|cpf|valor|$))/i);
        if (mCli && mCli[1] && mCli[1].trim().length > 2) {
          nomeCli = mCli[1].trim();
        }

        const mVel = pergunta.match(/(\d+)\s*(?:mbps|mega|mb)/i);
        const velocidade = mVel ? parseInt(mVel[1], 10) : 300;
        const valorPlano = parseValor(pergunta) || (velocidade >= 1000 ? 199.9 : velocidade >= 500 ? 129.9 : 99.9);
        const temFidelidade = limpa.includes("com fidelidade") || limpa.includes("fidelidade sim") || limpa.includes("12x") || !limpa.includes("sem fidelidade");

        const novoContratoInternet = {
          id: Date.now(),
          nome: nomeCli,
          cpf: "000.000.000-00",
          telefone: "(65) 99999-9999",
          endereco: "Endereço cadastrado via Assistente JSA",
          velocidade,
          valorPlano,
          valor: valorPlano,
          fidelidade: temFidelidade ? "Sim" : "Não",
          opcaoEquipamento: "comodato",
          statusNavegacao: "Ativa",
          bloqueado: false,
          createdAt: new Date().toISOString(),
        };

        listaInt.unshift(novoContratoInternet);
        localStorage.setItem("contratosInternet", JSON.stringify(listaInt));

        try {
          window.dispatchEvent(new Event("contratos-internet-atualizados"));
          window.dispatchEvent(new Event("storage"));
        } catch {}

        toast.success(`Assinante "${nomeCli}" (${velocidade} Mbps) cadastrado com sucesso!`);
        setTimeout(() => navigate("/contrato-internet"), 1200);

        return {
          sucesso: true,
          texto: `🌐 **Contrato de Internet Cadastrado com Sucesso!**\n\n• **Assinante**: **${nomeCli}**\n• **Velocidade**: **${velocidade} Mbps**\n• **Mensalidade**: ${formatarMoedaBR(valorPlano)}\n• **Fidelidade 12x**: ${temFidelidade ? "🟢 Sim (Equipamentos em Comodato)" : "⚪ Não"}\n• **Status da Conexão**: 🟢 **Ativa / Liberada**\n\n🚀 *Redirecionando você para a tela de **Contrato Internet**...*`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Abrir Contrato Internet",
          acaoRota: "/contrato-internet",
          temBotaoWhats: false,
        };
      } else {
        // --- CONTRATOS EMPRESARIAIS (/contratos) ---
        if (!verificarAcessoUsuario("contratos", user)) {
          return {
            sucesso: false,
            texto: `⚠️ **Acesso Restrito ao Módulo de Contratos**`,
            temAcaoNavegacao: true,
            acaoTexto: "Ir para tela de ATENDIMENTOS",
            acaoRota: "/chamados",
            temBotaoWhats: false,
          };
        }

        const isExcluir = limpa.includes("excluir") || limpa.includes("remover") || limpa.includes("apagar") || limpa.includes("cancelar");
        const listaContratos = listarContratos();

        if (isExcluir) {
          let contratoAlvo = null;
          for (const c of listaContratos) {
            const parceiroNorm = String(c.parceiro || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const descNorm = String(c.descricao || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if ((parceiroNorm && limpa.includes(parceiroNorm)) || (descNorm && limpa.includes(descNorm))) {
              contratoAlvo = c;
              break;
            }
          }

          if (contratoAlvo) {
            excluirContrato(contratoAlvo.id);
            try {
              window.dispatchEvent(new Event("contratos-atualizados"));
              window.dispatchEvent(new Event("storage"));
            } catch (e) {}

            toast.success(`🗑️ Contrato com "${contratoAlvo.parceiro}" excluído!`);
            setTimeout(() => navigate("/contratos"), 1200);

            return {
              sucesso: true,
              texto: `🗑️ **Contrato Excluído com Sucesso!**\n\n• **Parceiro / Contratante**: **${contratoAlvo.parceiro}**\n• **Objeto / Descrição**: ${contratoAlvo.descricao}\n• **Valor**: ${formatarMoedaBR(contratoAlvo.valor)}\n\n🚀 *Redirecionando você para a tela de **Gestão de Contratos**...*`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Abrir Gestão de Contratos",
              acaoRota: "/contratos",
              temBotaoWhats: false,
            };
          } else {
            return {
              sucesso: false,
              texto: `⚠️ Não consegui localizar o contrato para exclusão. Informe o nome da empresa ou parceiro contratado (ex: *"Excluir contrato com a Empresa XYZ"*).`,
              temAcaoNavegacao: true,
              acaoTexto: "👉 Abrir Gestão de Contratos",
              acaoRota: "/contratos",
              temBotaoWhats: false,
            };
          }
        } else {
          let parceiro = "Parceiro / Empresa Contratada";
          const mParc = pergunta.match(/(?:contrato|com|para|empresa)\s+([a-zA-ZÀ-ÿ0-9\s]+?)(?:\s+(?:no\s+valor|valor|vencimento|para|$))/i);
          if (mParc && mParc[1] && mParc[1].trim().length > 2) {
            parceiro = mParc[1].trim();
          }

          const valor = parseValor(pergunta) || 0;
          const vencimento = parseDataVencimento(pergunta);

          const novoC = salvarContrato({
            parceiro,
            descricao: `Contrato de Prestação de Serviços cadastrado via Assistente JSA`,
            valor,
            vencimento,
          });

          try {
            window.dispatchEvent(new Event("contratos-atualizados"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`Contrato com "${parceiro}" cadastrado!`);
          setTimeout(() => navigate("/contratos"), 1200);

          return {
            sucesso: true,
            texto: `📄 **Contrato Cadastrado com Sucesso!**\n\n• **Parceiro / Empresa**: **${novoC?.parceiro || parceiro}**\n• **Valor do Contrato**: ${formatarMoedaBR(valor)}\n• **Vencimento**: ${formatarDataBR(vencimento)}\n• **Status**: Ativo / Vigente\n\n🚀 *Redirecionando você para a **Gestão de Contratos**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Gestão de Contratos",
            acaoRota: "/contratos",
            temBotaoWhats: false,
          };
        }
      }
    }

    // =========================================================================
    // 5.7 AÇÃO: PREVENÇÃO DE PERDAS (REGISTRAR OU EXCLUIR OCORRÊNCIA)
    // =========================================================================
    const isComandoPrevencao =
      !limpa.includes("manutencao") &&
      (limpa.includes("ocorrencia") || limpa.includes("prevencao de perdas") || limpa.includes("relato de fatos") || limpa.includes("furto") || limpa.includes("avaria") || limpa.includes("quebra")) &&
      (limpa.includes("registrar") || limpa.includes("cadastrar") || limpa.includes("lancar") || limpa.includes("abrir") || limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("remover"));

    if (isComandoPrevencao) {
      if (!verificarAcessoUsuario("prevencao", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito à Prevenção de Perdas**`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const isExcluir = limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("remover");

      if (isExcluir) {
        const mOc = pergunta.match(/OC-\d{4}-\d{4}/i);
        const numOc = mOc ? mOc[0].toUpperCase() : null;
        const listaOcs = listarOcorrencias(user);
        const ocAlvo = numOc ? listaOcs.find((o) => o.numero === numOc || String(o.id) === numOc) : (listaOcs[0] || null);

        if (ocAlvo) {
          excluirOcorrencia(ocAlvo.id);
          try {
            window.dispatchEvent(new Event("prevencao-atualizada"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`🗑️ Ocorrência ${ocAlvo.numero} excluída com sucesso!`);
          setTimeout(() => navigate("/prevencao"), 1200);

          return {
            sucesso: true,
            texto: `🗑️ **Ocorrência de Prevenção Excluída com Sucesso!**

• **Número da Ocorrência**: \`${ocAlvo.numero || ocAlvo.id}\`
• **Tipo**: ${ocAlvo.tipo || "Geral"}
• **Local / Setor**: ${ocAlvo.setor || ocAlvo.local || "Loja"}

🚀 *Redirecionando você para o painel de **Prevenção de Perdas**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Prevenção de Perdas",
            acaoRota: "/prevencao",
            temBotaoWhats: false,
          };
        }
      } else {
        let tipo = "Avaria / Quebra";
        if (limpa.includes("furto") || limpa.includes("roubo")) tipo = "Furto Interno / Externo";
        else if (limpa.includes("vencimento") || limpa.includes("validade")) tipo = "Produto Vencido";
        else if (limpa.includes("consumo")) tipo = "Consumo Indevido";

        const valorEnvolvido = parseValor(pergunta) || 0;

        try {
          salvarOcorrencia({
            tipo,
            descricao: `Ocorrência registrada diretamente via Assistente IA JSA (${pergunta})`,
            valorTotalEnvolvido: valorEnvolvido,
            status: "Em Aberto",
          }, user);

          try {
            window.dispatchEvent(new Event("prevencao-atualizada"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success("Ocorrência registrada no sistema de Prevenção!");
          setTimeout(() => navigate("/prevencao"), 1200);

          return {
            sucesso: true,
            texto: `🛡️ **Ocorrência de Prevenção Registrada com Sucesso!**

• **Tipo da Ocorrência**: **${tipo}**
• **Status**: 🟡 **Em Aberto**
${valorEnvolvido > 0 ? `• **Valor Envolvido**: ${formatarMoedaBR(valorEnvolvido)}` : ""}
• **Registrado por**: \`${user?.name || "Operador JSA"}\`

🚀 *Redirecionando você para o painel de **Prevenção de Perdas**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Ir para Prevenção de Perdas",
            acaoRota: "/prevencao",
            temBotaoWhats: false,
          };
        } catch (e) {}
      }
    }

    // =========================================================================
    // 5.8 AÇÃO: GESTÃO DE UNIFORMES (SAÍDA / ENTREGA OU EXCLUIR MOVIMENTAÇÃO)
    // =========================================================================
    const isComandoUniforme =
      !limpa.includes("manutencao") &&
      (limpa.includes("uniforme") || limpa.includes("uniformes") || limpa.includes("epi")) &&
      (limpa.includes("entregar") || limpa.includes("entrega") || limpa.includes("saida") || limpa.includes("cadastrar") || limpa.includes("lancar") || limpa.includes("registrar") || limpa.includes("excluir"));

    if (isComandoUniforme) {
      if (!verificarAcessoUsuario("uniformes", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Controle de Uniformes**`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      const isExcluir = limpa.includes("excluir") || limpa.includes("apagar") || limpa.includes("remover");

      if (isExcluir) {
        toast.info("Para excluir movimentações de uniformes, abra o histórico no painel.");
        setTimeout(() => navigate("/uniformes"), 1200);
        return {
          sucesso: true,
          texto: `Redirecionando você para a tela de **Controle de Uniformes** para gerenciar as movimentações...`,
          temAcaoNavegacao: true,
          acaoTexto: "👉 Ir para Controle de Uniformes",
          acaoRota: "/uniformes",
          temBotaoWhats: false,
        };
      } else {
        let funcionario = "Colaborador";
        const mFunc = pergunta.match(/(?:para|colaborador|funcionario|funcionario\(a\))\s+([a-zA-ZÀ-ÿ\s]+?)(?:\s+(?:tamanho|tam|do\s+setor|setor|$))/i);
        if (mFunc && mFunc[1] && mFunc[1].trim().length > 2) {
          funcionario = mFunc[1].trim();
        }

        let tamanho = "M";
        const mTam = pergunta.match(/(?:tamanho|tam)\s*([a-zA-Z0-9]+)/i);
        if (mTam) {
          tamanho = mTam[1].toUpperCase();
        } else if (limpa.includes("tam g") || limpa.includes("tamanho g")) {
          tamanho = "G";
        } else if (limpa.includes("tam p") || limpa.includes("tamanho p")) {
          tamanho = "P";
        } else if (limpa.includes("tam gg") || limpa.includes("tamanho gg")) {
          tamanho = "GG";
        }

        let departamento = "Mercearia";
        const deps = ["Hortifruti", "Operador(a) de Caixa", "Pacote", "Padaria", "Lanchonete", "Mercearia", "Frios", "Açougue", "Cozinha", "Confeitaria", "Deposito", "Recebimento", "Fiscal de Caixa", "TI", "Prevenção de Perdas"];
        for (const d of deps) {
          const dNorm = d.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (limpa.includes(dNorm)) {
            departamento = d;
            break;
          }
        }

        const mQtd = pergunta.match(/(\d+)\s*(?:pecas|unidades|uniformes|camisas|calcas|peca|un)/i);
        const quantidade = mQtd ? parseInt(mQtd[1], 10) : 1;

        try {
          cadastrarSaidaUniforme({
            departamento,
            tamanho,
            quantidade,
            estado: "Novo",
            colaborador: funcionario,
            observacoes: "Entrega registrada via Assistente IA JSA",
          });

          try {
            window.dispatchEvent(new Event("uniformes-atualizados"));
            window.dispatchEvent(new Event("storage"));
          } catch (e) {}

          toast.success(`Entrega de ${quantidade} uniforme(s) para ${funcionario} registrada!`);
          setTimeout(() => navigate("/uniformes"), 1200);

          return {
            sucesso: true,
            texto: `👔 **Saída / Entrega de Uniforme Registrada com Sucesso!**

• **Colaborador**: **${funcionario}**
• **Departamento / Setor**: **${departamento}**
• **Tamanho**: **${tamanho}**
• **Quantidade**: ${quantidade} peça(s)
• **Responsável**: \`${user?.name || "Operador JSA"}\`

🚀 *Redirecionando você para o **Controle de Uniformes**...*`,
            temAcaoNavegacao: true,
            acaoTexto: "👉 Abrir Controle de Uniformes",
            acaoRota: "/uniformes",
            temBotaoWhats: false,
          };
        } catch (e) {}
      }
    }

    // =========================================================================
    // 5.9 AÇÃO: GESTÃO DO SALÃO DE BELEZA & ESTÉTICA (NOVO AGENDAMENTO OU PAINEL)
    // =========================================================================
    const isComandoSalao =
      (limpa.includes("agendar") || limpa.includes("novo agendamento") || limpa.includes("agendamento no salao") || limpa.includes("abrir salao") || limpa.includes("abrir salão")) &&
      (limpa.includes("salao") || limpa.includes("salão") || limpa.includes("corte") || limpa.includes("cilios") || limpa.includes("lash") || limpa.includes("sobrancelha") || limpa.includes("manicure") || limpa.includes("unha") || limpa.includes("estetica"));

    if (isComandoSalao) {
      if (!verificarAcessoUsuario("salao-beleza", user)) {
        return {
          sucesso: false,
          texto: `⚠️ **Acesso Restrito ao Salão de Beleza**\n\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.`,
          temAcaoNavegacao: true,
          acaoTexto: "Ir para tela de ATENDIMENTOS",
          acaoRota: "/chamados",
          temBotaoWhats: false,
        };
      }

      setTimeout(() => navigate("/salao-beleza"), 1200);
      return {
        sucesso: true,
        texto: `💇‍♀️ **Agendamento no Salão de Beleza & Estética**\n\nEstou te direcionando agora para o painel do **Salão de Beleza**, onde você pode registrar agendamentos manuais, visualizar a grade por profissional ou liberar o robô autônomo de WhatsApp para agendamentos automáticos! 🚀`,
        temAcaoNavegacao: true,
        acaoTexto: "👉 Abrir Salão de Beleza",
        acaoRota: "/salao-beleza",
        temBotaoWhats: false,
      };
    }

    // =========================================================================
    // 6. AÇÃO: NAVEGAÇÃO DIRETA PARA TELAS SOLICITADAS
    // =========================================================================
    const isPedidoNavegacao =
      limpa.includes("ir para") ||
      limpa.includes("abrir tela") ||
      limpa.includes("acessar") ||
      limpa.includes("mostrar tela") ||
      limpa.includes("navegar") ||
      limpa.includes("direcione") ||
      limpa.includes("direcionar") ||
      limpa.includes("levar para") ||
      limpa.includes("me leva") ||
      limpa.includes("tela de") ||
      limpa.includes("tela do") ||
      limpa.startsWith("ir ");

    if (isPedidoNavegacao) {
      for (const item of MAPA_ROTAS_PERMISSOES) {
        if (item.nomes.some((n) => limpa.includes(n))) {
          const temAcesso = verificarAcessoUsuario(item, user);

          if (temAcesso) {
            setTimeout(() => navigate(item.rota), 1000);
            return {
              sucesso: true,
              texto: `Com certeza! Estou te direcionando agora para a tela de **${item.titulo}** 🚀.`,
              temAcaoNavegacao: true,
              acaoTexto: `👉 Ir para ${item.titulo}`,
              acaoRota: item.rota,
              temBotaoWhats: false,
            };
          } else {
            return {
              sucesso: false,
              texto: `⚠️ **Acesso Restrito**\n\nNO MOMENTO VOCÊ NÃO POSSUI ACESSO A ESSA TELA, SOLICITE O ACESSO NA TELA ATENDIMENTOS, E AGUARDE A EQUIPE TÉCNICA TE CONCEDER ACESSO A TELA E SUAS FUNCIONALIDADES.\n\n💡 *Dica:* Se desejar, me diga: *"Abrir chamado solicitando acesso a tela ${item.titulo}"* que eu crio a solicitação para você agora mesmo!`,
              temAcaoNavegacao: true,
              acaoTexto: "Ir para tela de ATENDIMENTOS",
              acaoRota: "/chamados",
              temBotaoWhats: false,
            };
          }
        }
      }
    }

    // =========================================================================
    // 6.1 AÇÃO: ALTERAR / ATUALIZAR FOTO DE PERFIL OU AVATAR
    // =========================================================================
    const isComandoFotoPerfil =
      (limpa.includes("foto") || limpa.includes("avatar") || limpa.includes("imagem de perfil") || limpa.includes("foto de perfil") || limpa.includes("foto perfil") || limpa.includes("minha foto") || limpa.includes("trocar foto") || limpa.includes("mudar foto") || limpa.includes("alterar foto") || limpa.includes("atualizar foto") || limpa.includes("colocar foto") || limpa.includes("trocar avatar") || limpa.includes("mudar avatar")) &&
      (limpa.includes("perfil") || limpa.includes("avatar") || limpa.includes("mudar") || limpa.includes("alterar") || limpa.includes("trocar") || limpa.includes("atualizar") || limpa.includes("colocar") || limpa.includes("subir") || limpa.includes("upload") || limpa.includes("computador") || limpa.includes("colar") || limpa.includes("selecionar") || limpa.includes("buscar"));

    if (isComandoFotoPerfil) {
      // Dispara abertura automática da busca de arquivos no computador de origem
      setTimeout(() => {
        if (fileInputRef.current) {
          fileInputRef.current.click();
        }
      }, 350);

      return {
        sucesso: true,
        texto: `📸 **Atualização da Foto de Perfil**

Abri a busca de arquivos no seu computador para você selecionar sua nova foto de perfil!

💡 **Como você pode atualizar sua foto:**
1. **Pelo Computador:** Clique no botão abaixo para escolher uma imagem.
2. **Copiar e Colar (Ctrl + V):** Copie qualquer imagem da internet ou do seu computador e **cole diretamente aqui no chat**.
3. **Arrastar e Soltar:** Arraste uma foto do seu computador para dentro desta janela do chat.

Eu realizo a compressão e o upgrade do seu avatar em tempo real!`,
        temAcaoUploadFoto: true,
        acaoUploadTexto: "📸 Selecionar Foto no Computador",
        temBotaoWhats: false,
      };
    }

    // =========================================================================
    // 7. AÇÃO: ALTERAR / EDITAR TEMA DO SISTEMA
    // =========================================================================
    const isComandoTema =
      !limpa.includes("manutencao") &&
      (/\b(tema|temas)\b/.test(limpa) ||
        limpa.includes("cor do sistema") ||
        limpa.includes("mudar cor") ||
        limpa.includes("trocar cor") ||
        limpa.includes("modo escuro") ||
        limpa.includes("modo claro") ||
        limpa.includes("personalizar aparencia") ||
        limpa.includes("mudar aparencia"));

    if (isComandoTema) {
      if (limpa.includes("escuro") || limpa.includes("dark") || limpa.includes("preto")) {
        aplicarTema("escuro");
        toast.success("🎨 Tema Escuro aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Escuro Aplicado!**\n\nO sistema foi atualizado para o modo escuro padrão com alto contraste.",
          temBotaoWhats: false,
        };
      }
      if (limpa.includes("claro") || limpa.includes("branco") || limpa.includes("light")) {
        aplicarTema("claro");
        toast.success("🎨 Tema Claro aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Claro Aplicado!**\n\nO sistema foi adaptado com fundo claro e textos escuros de máxima legibilidade.",
          temBotaoWhats: false,
        };
      }
      if (limpa.includes("azul") || limpa.includes("blue")) {
        aplicarTema("azul");
        toast.success("🎨 Tema Azul aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Azul Aplicado!**\n\nO sistema foi adaptado para a paleta Deep Navy & Sky Blue.",
          temBotaoWhats: false,
        };
      }
      if (limpa.includes("verde") || limpa.includes("green")) {
        aplicarTema("verde");
        toast.success("🎨 Tema Verde aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Verde Aplicado!**\n\nO sistema foi adaptado para a paleta Emerald / Teal.",
          temBotaoWhats: false,
        };
      }
      if (limpa.includes("rosa") || limpa.includes("pink") || limpa.includes("magenta")) {
        aplicarTema("rosa");
        toast.success("🎨 Tema Rosa aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Rosa Aplicado!**\n\nO sistema foi adaptado para a paleta Magenta / Rose.",
          temBotaoWhats: false,
        };
      }
      if (limpa.includes("laranja") || limpa.includes("orange")) {
        aplicarTema("laranja");
        toast.success("🎨 Tema Laranja aplicado com sucesso!");
        return {
          sucesso: true,
          texto: "✅ **Tema Laranja Aplicado!**\n\nO sistema foi adaptado para a paleta Sunset Orange.",
          temBotaoWhats: false,
        };
      }

      // Se for apenas comando genérico de abrir tema
      setModalTemaAberto(true);
      return {
        sucesso: true,
        texto: "🎨 **Editar Tema do Sistema**\n\nAbri o painel de seleção de cores para você escolher o seu tema favorito (Escuro, Claro, Azul, Verde, Rosa ou Laranja)!",
        temBotaoWhats: false,
      };
    }

    return null;
  };

  // Processador de IA / Linguagem Natural Inteligente
  const processarPerguntaIA = (pergunta) => {
    const limpaP = (pergunta || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    // Comandos diretos de Conexão WhatsApp Web e Gestão de Atendentes
    if (
      limpaP.includes("conectar whatsapp") ||
      limpaP.includes("conectar whats") ||
      limpaP.includes("conectar zap") ||
      limpaP.includes("qr code whatsapp") ||
      limpaP.includes("parear whatsapp") ||
      limpaP.includes("whatsapp web")
    ) {
      setModalConectarQROpen(true);
      return {
        sucesso: true,
        texto: `📲 **Conexão de WhatsApp Web Pessoal via QR Code**\n\nAbri o modal para você conectar o seu WhatsApp pessoal ao Assistente JSA!\n\n1. Abra o WhatsApp no seu smartphone.\n2. Toque nos 3 pontinhos > **Aparelhos conectados** > **Conectar um aparelho**.\n3. Aponte a câmera para o QR Code gerado na tela.\n\n✨ Pronto! O assistente passará a enviar notificações pelo seu número, e quando o candidato responder, o bot responde automaticamente transferindo para atendente!`,
      };
    }

    if (
      limpaP.includes("cadastrar atendente") ||
      limpaP.includes("gerenciar atendentes") ||
      limpaP.includes("lista de atendentes") ||
      limpaP.includes("ver atendentes") ||
      limpaP.includes("atendentes whatsapp")
    ) {
      setModalAtendentesOpen(true);
      return {
        sucesso: true,
        texto: `👥 **Gestão de Atendentes do WhatsApp**\n\nAbri o modal de gerenciamento de atendentes!\n\nAqui você cadastra e autoriza os atendentes que podem realizar o atendimento em tempo real via Chat Web quando os candidatos responderem ao bot.`,
      };
    }

    // 1. Tenta executar ação autônoma primeiro (busca de registros, chamado, inserção, navegação, simulação, etc.)
    const resultadoAcao = executarAcaoAutonoma(pergunta);
    if (resultadoAcao) {
      return resultadoAcao;
    }

    // 2. Tenta busca global nos registros do sistema para garantir conclusão de qualquer pesquisa
    const encontrados = buscarRegistrosSistema(pergunta, user);
    if (encontrados && encontrados.length > 0) {
      const principal = encontrados[0];
      setRegistroLocalizado(principal);
      setModalResultadoAberto(true);

      const cards = encontrados.slice(0, 6).map((item) => ({
        icone: item.icone || "🔍",
        tipoEntidade: item.tipoEntidade || "Registro",
        tipoFormatado: item.tipoFormatado || item.tipoEntidade,
        status: item.status,
        tituloDestaque: item.tituloDestaque,
        subtituloDestaque: item.subtituloDestaque,
        valorPrincipal: item.valorPrincipal,
        labelValor: item.labelValor,
        dataRef: item.dataRef,
        rota: item.rota,
        termoBusca: item.termoBusca || item.tituloDestaque,
        nomeModulo: item.nomeModulo,
        itemOriginal: item,
      }));

      const plural = encontrados.length > 1 ? `**${encontrados.length}** registros encontrados` : "**1** registro encontrado";
      const rotaFinal = principal.rota || "/dashboard";
      const linkPesquisa = `${window.location.origin}/#${rotaFinal}?busca=${encodeURIComponent(principal.termoBusca || pergunta)}`;

      salvarUltimaPesquisa({
        termo: pergunta,
        modulo: principal.nomeModulo || principal.tipoEntidade,
        titulo: principal.tituloDestaque,
        rota: principal.rota,
        linkPesquisa: linkPesquisa,
        totalEncontrados: encontrados.length,
      });

      return {
        sucesso: true,
        texto: `🔍 **Pesquisa Concluída no Sistema JSA!** (${plural})\n\n• **Principal Correspondência**: **${principal.tituloDestaque}**\n• **Módulo**: ${principal.nomeModulo} • **Tipo**: \`${principal.tipoFormatado || principal.tipoEntidade}\`\n${principal.valorPrincipal ? `• **Valor**: ${formatarMoedaBR(principal.valorPrincipal)}\n` : ""}• **Status**: \`${principal.status || "Ativo"}\`\n• 🌐 **Link da Pesquisa**: [${linkPesquisa}](${linkPesquisa})\n\n✨ *O modal de detalhes foi aberto na tela com os dados completos. Você também pode navegar diretamente usando os cartões contextuais abaixo.*\n\n💡 *Caso queira saber algo mais sobre esta pesquisa, basta me perguntar que gero o link da pesquisa e te direciono ao desenvolvedor!*`,
        temModalLocalizacao: true,
        registroItem: principal,
        cardsResultados: cards,
        temAcaoNavegacao: Boolean(principal.rota),
        acaoTexto: `👉 Abrir ${principal.nomeModulo} com Contexto`,
        acaoRota: principal.rota,
        termoContexto: principal.termoBusca || principal.tituloDestaque,
        temBotaoWhats: false,
      };
    }

    // 3. Busca na base de conhecimento rica do sistema
    const limpa = pergunta
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/gi, " ");

    const palavras = limpa.split(/\s+/).filter((p) => p.length > 2);

    let melhorTopico = null;
    let maxPontos = 0;

    for (const item of BASE_CONHECIMENTO) {
      let pontos = 0;
      for (const kw of item.keywords) {
        const kwLimpa = kw
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");

        if (limpa.includes(kwLimpa)) {
          pontos += kwLimpa.length >= 8 ? 6 : 4;
        } else {
          const kwPalavras = kwLimpa.split(/\s+/);
          for (const kp of kwPalavras) {
            if (kp.length > 3 && palavras.includes(kp)) {
              pontos += 2;
            }
          }
        }
      }

      if (pontos > maxPontos) {
        maxPontos = pontos;
        melhorTopico = item;
      }
    }

    if (melhorTopico && maxPontos >= 2) {
      return melhorTopico.resposta(user, pergunta);
    }

    // Fallback inteligente
    const linkPesquisaFallback = `${window.location.origin}/#/dashboard?busca=${encodeURIComponent(pergunta)}`;
    salvarUltimaPesquisa({
      termo: pergunta,
      modulo: "Geral",
      titulo: pergunta,
      rota: "/dashboard",
      linkPesquisa: linkPesquisaFallback,
      totalEncontrados: 0,
    });
    const linkWhatsFallback = gerarLinkWhatsDesenvolvedor(pergunta, "Consulta Geral", linkPesquisaFallback);

    return {
      texto: `Entendi sua dúvida sobre: *" ${pergunta} "*.
      
💡 **Como posso te ajudar**:
• Peça para eu **localizar qualquer nota, conta, O.S ou chamado** (ex: *"Localize a nota 1234"* ou *"Buscar conta de luz"*).
• Navegue pelas telas do sistema ou peça para eu te direcionar.
• Você também pode me pedir para **abrir chamados**, cadastrar contas ou simular taxas diretamente aqui!

💬 *Caso queira saber algo mais sobre esta dúvida ou solicitar customizações no sistema, fale com o Desenvolvedor no WhatsApp abaixo:*`,
      temBotaoWhats: true,
      whatsUrl: linkWhatsFallback,
      whatsTexto: "💬 Falar com o Desenvolvedor no WhatsApp",
    };
  };

  const handleEnviar = (textoCustom) => {
    const texto = (textoCustom || inputValue).trim();
    if (!texto || isTyping) return;

    const dataHora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    // 1. Adiciona a mensagem do usuário
    const userMsg = {
      id: Date.now(),
      sender: "user",
      text: texto,
      time: dataHora,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");

    // Intercepta resposta "SIM" para o Desafio de Conexão do Admin
    if (desafioAtivo && desafioFase === 1) {
      const textoLower = texto.toLowerCase().trim();
      if (textoLower === 'sim' || textoLower.startsWith('sim') || textoLower === 'sim, estou conectado') {
        handleConfirmarConexaoSim();
        return;
      }
    }

    setIsTyping(true);

    // 2. Simula tempo de processamento da IA para naturalidade
    setTimeout(() => {
      const respIA = processarPerguntaIA(texto);
      const botMsg = {
        id: Date.now() + 1,
        sender: "bot",
        text: respIA.texto,
        temBotaoWhats: respIA.temBotaoWhats,
        whatsUrl: respIA.whatsUrl,
        whatsTexto: respIA.whatsTexto || "Abrir WhatsApp do Desenvolvedor",
        temAcaoNavegacao: respIA.temAcaoNavegacao,
        acaoTexto: respIA.acaoTexto,
        acaoRota: respIA.acaoRota,
        termoContexto: respIA.termoContexto,
        metricasSintese: respIA.metricasSintese,
        cardsResultados: respIA.cardsResultados,
        temAcaoUploadFoto: respIA.temAcaoUploadFoto,
        acaoUploadTexto: respIA.acaoUploadTexto,
        fotoPerfilPreview: respIA.fotoPerfilPreview,
        temModalLocalizacao: respIA.temModalLocalizacao,
        registroItem: respIA.registroItem,
        time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 450);
  };

  const formatTextMarkdown = (str) => {
    if (!str) return "";
    let formatted = str.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    formatted = formatted.replace(/`(.*?)`/g, "<code>$1</code>");
    formatted = formatted.replace(
      /\[(.*?)\]\((https?:\/\/[^\s\)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="jsa-chatbot-md-link">$1 ↗</a>'
    );
    return formatted;
  };

  return (
    <>
      {/* Modal de Resultado da Localização / Detalhes do Registro */}
      <ModalResultadoLocalizacao
        item={registroLocalizado}
        isOpen={modalResultadoAberto}
        onClose={() => setModalResultadoAberto(false)}
        onNavegar={(rota) => {
          setModalResultadoAberto(false);
          navigate(rota);
        }}
      />

      {/* Modal de Edição de Tema do Sistema */}
      <ModalEditarTema
        isOpen={modalTemaAberto}
        onClose={() => setModalTemaAberto(false)}
      />

      {/* Modal Conectar WhatsApp Pessoal via QR Code */}
      <ModalConectarWhatsAppQR
        isOpen={modalConectarQROpen}
        onClose={() => {
          setModalConectarQROpen(false);
          setSessaoWpp(obterSessaoWhatsApp());
        }}
      />

      {/* Modal Gestão de Atendentes */}
      <ModalGestaoAtendentes
        isOpen={modalAtendentesOpen}
        onClose={() => setModalAtendentesOpen(false)}
      />

      {/* Modal Chat WhatsApp Web Ao Vivo do Candidato */}
      <ModalChatWhatsAppCandidato
        isOpen={modalChatOpen}
        onClose={() => {
          setModalChatOpen(false);
          setCandidatoChat(null);
        }}
        candidato={candidatoChat}
      />

      {/* Input Oculto para Seleção de Foto de Perfil no Computador de Origem */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            processarEAtualizarFotoPerfil(file);
          }
          e.target.value = "";
        }}
      />

      <div className="jsa-chatbot-container">
        {/* Botão Minimizado / Gatilho Flutuante no Canto Inferior Direito */}
        {!isOpen && (
          <button
            type="button"
            className="jsa-chatbot-trigger-btn"
            onClick={() => setIsOpen(true)}
            title="Abrir Assistente JSA"
          >
            <img src={botAvatarImg} alt="Assistente JSA" className="jsa-chatbot-trigger-img" />
            <span>Assistente JSA</span>
            <span className="jsa-chatbot-trigger-badge" />
          </button>
        )}

        {/* Janela do Chatbot Aberta */}
        {isOpen && (
          <div
            className={`jsa-chatbot-card ${isDraggingOver ? "jsa-chatbot-dropzone-active" : ""}`}
            role="dialog"
            aria-modal="false"
            onPaste={handlePasteImagem}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Cabeçalho */}
            <div className="jsa-chatbot-header">
              <div className="jsa-chatbot-header-left">
                <div className="jsa-chatbot-avatar">
                  <img src={botAvatarImg} alt="Assistente JSA" className="jsa-chatbot-avatar-img" />
                </div>
                <div className="jsa-chatbot-title-group">
                  <div className="jsa-chatbot-title">
                    <span>Assistente JSA</span>
                  </div>
                  <div className="jsa-chatbot-status">
                    <span className="jsa-chatbot-status-dot" />
                    <span>Online • Tire dúvidas e execute ações</span>
                  </div>
                </div>
              </div>

              <div className="jsa-chatbot-header-actions">
                <button
                  type="button"
                  className="jsa-chatbot-btn-header"
                  onClick={() => setModalConectarQROpen(true)}
                  title={sessaoWpp?.conectada ? `WhatsApp conectado (${sessaoWpp.numero})` : "Conectar seu WhatsApp via QR Code (WhatsApp Web)"}
                  style={{
                    color: sessaoWpp?.conectada ? '#25d366' : undefined,
                    fontWeight: sessaoWpp?.conectada ? 700 : undefined,
                  }}
                >
                  {sessaoWpp?.conectada ? '🟢' : '📲'}
                </button>
                <button
                  type="button"
                  className="jsa-chatbot-btn-header"
                  onClick={() => setModalAtendentesOpen(true)}
                  title="Gerenciar Atendentes do WhatsApp"
                >
                  👥
                </button>
                <button
                  type="button"
                  className="jsa-chatbot-btn-header"
                  onClick={() =>
                    setMessages([
                      {
                        id: Date.now(),
                        sender: "bot",
                        text: getMensagemInicial(user),
                        time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
                        temBotaoWhats: false,
                      },
                    ])
                  }
                  title="Limpar histórico da conversa"
                >
                  🔄
                </button>
                <button
                  type="button"
                  className="jsa-chatbot-btn-header"
                  onClick={() => setIsOpen(false)}
                  title="Minimizar Assistente"
                >
                  _
                </button>
                <button
                  type="button"
                  className="jsa-chatbot-btn-header btn-close"
                  onClick={() => setIsOpen(false)}
                  title="Fechar Chatbot"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Banner Flutuante de Desafio de Conexão Ativa do Admin */}
            {desafioAtivo && (
              <div
                style={{
                  background: desafioFase === 1 ? 'linear-gradient(135deg, #854d0e 0%, #a16207 100%)' : 'linear-gradient(135deg, #991b1b 0%, #dc2626 100%)',
                  color: '#ffffff',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  borderBottom: '2px solid rgba(255,255,255,0.2)',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>⏱️</span>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 'bold' }}>
                      {desafioFase === 1 ? 'Verificação de Conexão do Admin' : '⚠️ Desconexão do Sistema'}
                    </div>
                    <div style={{ fontSize: '11px', opacity: 0.9 }}>
                      {desafioFase === 1
                        ? `Ainda conectado? Responda em ${desafioSegundos}s para manter a sessão`
                        : `WhatsApp desconectado! Logout em ${desafioSegundos}s...`}
                    </div>
                  </div>
                </div>
                {desafioFase === 1 && (
                  <button
                    type="button"
                    onClick={handleConfirmarConexaoSim}
                    style={{
                      background: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                    }}
                  >
                    ✅ SIM ({desafioSegundos}s)
                  </button>
                )}
              </div>
            )}

            {/* Área de Mensagens */}
            <div className="jsa-chatbot-messages">
              {messages.map((m) => (
                <div key={m.id} className={`jsa-chatbot-msg-row ${m.sender}`}>
                  <div className={`jsa-chatbot-bubble ${m.sender}`}>
                    <div
                      className="jsa-chatbot-text-content"
                      style={{ whiteSpace: "pre-line" }}
                      dangerouslySetInnerHTML={{ __html: formatTextMarkdown(m.text) }}
                    />

                    {/* Botões Interativos de Confirmação do Desafio de Atividade */}
                    {m.isDesafioConexao && desafioAtivo && desafioFase === 1 && (
                      <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={handleConfirmarConexaoSim}
                          style={{
                            background: '#10b981',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 14px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
                          }}
                        >
                          ✅ Sim, estou conectado ({desafioSegundos}s)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            desconectarSessaoWhatsApp();
                            setDesafioAtivo(null);
                            toast.info('WhatsApp desconectado.');
                          }}
                          style={{
                            background: '#ef4444',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            fontSize: '12px',
                          }}
                        >
                          ❌ Desconectar agora
                        </button>
                      </div>
                    )}

                    {/* Métricas Sintéticas / Indicadores Analíticos */}
                    {m.metricasSintese && Array.isArray(m.metricasSintese) && m.metricasSintese.length > 0 && (
                      <div className="jsa-chatbot-metrics-grid">
                        {m.metricasSintese.map((met, idx) => (
                          <div key={idx} className={`jsa-chatbot-metric-pill metric-${met.cor || "info"}`}>
                            <span className="jsa-chatbot-metric-icon">{met.icone}</span>
                            <div className="jsa-chatbot-metric-content">
                              <span className="jsa-chatbot-metric-label">{met.rotulo}</span>
                              <span className="jsa-chatbot-metric-value">{met.valor}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Grade de Resultados Interativos & Links Contextuais */}
                    {m.cardsResultados && Array.isArray(m.cardsResultados) && m.cardsResultados.length > 0 && (
                      <div className="jsa-chatbot-results-grid">
                        {m.cardsResultados.map((card, idx) => (
                          <div key={idx} className="jsa-chatbot-result-card">
                            <div className="jsa-chatbot-card-top">
                              <span className="jsa-chatbot-card-tag">
                                {card.icone} {card.nomeModulo || card.tipoEntidade}
                              </span>
                              {card.status && (
                                <span className={`jsa-chatbot-status-chip status-${String(card.status).toLowerCase().replace(/[^a-z0-9]/g, "-")}`}>
                                  {card.status}
                                </span>
                              )}
                            </div>
                            <div className="jsa-chatbot-card-title">{card.tituloDestaque}</div>
                            {card.subtituloDestaque && (
                              <div className="jsa-chatbot-card-sub">{card.subtituloDestaque}</div>
                            )}
                            {card.valorPrincipal !== undefined && card.valorPrincipal !== null && (
                              <div className="jsa-chatbot-card-val">
                                <span className="jsa-chatbot-card-val-lbl">{card.labelValor || "Valor"}:</span>{" "}
                                <strong>{formatarMoedaBR(card.valorPrincipal)}</strong>
                              </div>
                            )}
                            <div className="jsa-chatbot-card-actions">
                              <button
                                type="button"
                                className="jsa-chatbot-card-btn btn-modal"
                                onClick={() => {
                                  setRegistroLocalizado(card.itemOriginal || card);
                                  setModalResultadoAberto(true);
                                }}
                              >
                                🔍 Ver Detalhes
                              </button>
                              {card.rota && (
                                <button
                                  type="button"
                                  className="jsa-chatbot-card-btn btn-contexto"
                                  onClick={() => {
                                    handleNavegarComContexto(card.rota, card.termoBusca || card.tituloDestaque, navigate);
                                  }}
                                >
                                  👉 Abrir Tela com Contexto
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Botão de Selecionar Foto de Perfil no Computador */}
                    {m.temAcaoUploadFoto && (
                      <div className="jsa-chatbot-action-box" style={{ marginTop: "10px" }}>
                        <div className="jsa-chatbot-action-badge">
                          <span>📸</span>
                          <span>Upload • Foto de Perfil</span>
                        </div>
                        <button
                          type="button"
                          className="jsa-chatbot-action-btn"
                          style={{
                            background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
                            borderColor: "#818cf8",
                          }}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          {m.acaoUploadTexto || "📸 Selecionar Foto no Computador"}
                        </button>
                      </div>
                    )}

                    {/* Card de Pré-visualização da Foto de Perfil Atualizada */}
                    {m.fotoPerfilPreview && (
                      <div className="jsa-chatbot-avatar-preview-box">
                        <img
                          src={m.fotoPerfilPreview}
                          alt="Nova Foto de Perfil"
                          className="jsa-chatbot-avatar-preview-img"
                        />
                        <span className="jsa-chatbot-avatar-preview-badge">✨ Nova Foto de Perfil Ativa</span>
                      </div>
                    )}

                    {/* Botão de Reabrir Modal de Localização se a mensagem for de busca */}
                    {m.temModalLocalizacao && m.registroItem && (
                      <div style={{ marginTop: "8px", marginBottom: "4px" }}>
                        <button
                          type="button"
                          className="jsa-chatbot-action-btn"
                          style={{ background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)", border: "1px solid #38bdf8" }}
                          onClick={() => {
                            setRegistroLocalizado(m.registroItem);
                            setModalResultadoAberto(true);
                          }}
                        >
                          🔍 Ver Detalhes no Modal
                        </button>
                      </div>
                    )}

                    {/* Card de Ação do Sistema & Redirecionamento Contextual */}
                    {m.temAcaoNavegacao && (
                      <div className="jsa-chatbot-action-box">
                        <div className="jsa-chatbot-action-badge">
                          <span>⚡</span>
                          <span>Ação • Direcionar</span>
                        </div>
                        <button
                          type="button"
                          className="jsa-chatbot-action-btn"
                          onClick={() => {
                            if (m.acaoRota) {
                              if (m.termoContexto) {
                                handleNavegarComContexto(m.acaoRota, m.termoContexto, navigate);
                              } else {
                                navigate(m.acaoRota);
                              }
                            }
                          }}
                        >
                          {m.acaoTexto || "👉 Acessar Tela"}
                        </button>
                      </div>
                    )}

                    {/* Card Interativo de Envio de WhatsApp para Candidatos / Clientes */}
                    {m.cardWhatsApp && (
                      <div className="jsa-chatbot-whatsapp-card">
                        <div className="jsa-chatbot-whatsapp-card-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '18px' }}>💬</span>
                            <span>{m.cardWhatsApp.titulo || "Notificação WhatsApp"}</span>
                          </div>
                          <span className="jsa-chatbot-whatsapp-badge">
                            {m.cardWhatsApp.tipo || "WhatsApp JSA"}
                          </span>
                        </div>

                        <div className="jsa-chatbot-whatsapp-destinatario">
                          <span>Destinatário:</span> <strong>{m.cardWhatsApp.destinatarioNome}</strong>
                          {m.cardWhatsApp.telefone && (
                            <span className="jsa-chatbot-whatsapp-tel">({formatarTelefoneExibicao(m.cardWhatsApp.telefone)})</span>
                          )}
                        </div>

                        {m.cardWhatsApp.contexto && (
                          <div className="jsa-chatbot-whatsapp-contexto">
                            📌 {m.cardWhatsApp.contexto}
                          </div>
                        )}

                        <div className="jsa-chatbot-whatsapp-balloon">
                          {m.cardWhatsApp.mensagem}
                        </div>

                        <div className="jsa-chatbot-whatsapp-actions">
                          <a
                            href={m.cardWhatsApp.linkWhatsApp}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="jsa-chatbot-whatsapp-send-btn"
                            onClick={() => {
                              toast.success(`Abrindo WhatsApp para enviar mensagem para ${m.cardWhatsApp.destinatarioNome}!`);
                            }}
                          >
                            <span>📲</span> Enviar no WhatsApp
                          </a>
                          <button
                            type="button"
                            className="jsa-chatbot-whatsapp-copy-btn"
                            onClick={() => {
                              navigator.clipboard.writeText(m.cardWhatsApp.mensagem);
                              toast.info("Texto da mensagem copiado!");
                            }}
                          >
                            📋 Copiar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Card de Atendimento ao Vivo no Chat Web */}
                    {m.cardChatAoVivo && (
                      <div
                        className="jsa-chatbot-whatsapp-card"
                        style={{
                          border: '1.5px solid rgba(37, 211, 102, 0.6)',
                          background: 'rgba(37, 211, 102, 0.08)',
                          boxShadow: '0 4px 18px rgba(37, 211, 102, 0.15)',
                        }}
                      >
                        <div className="jsa-chatbot-whatsapp-card-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '18px' }}>🟢</span>
                            <span style={{ color: '#25d366', fontWeight: 800 }}>Candidato Aguardando Atendente</span>
                          </div>
                          <span
                            className="jsa-chatbot-whatsapp-badge"
                            style={{ background: '#25d366', color: '#111827', fontWeight: 800 }}
                          >
                            Chat Ao Vivo
                          </span>
                        </div>

                        <div className="jsa-chatbot-whatsapp-destinatario">
                          <span>Candidato:</span>{' '}
                          <strong>{m.cardChatAoVivo.candidato?.clienteNome || m.cardChatAoVivo.candidato?.nome}</strong>
                          {(m.cardChatAoVivo.candidato?.clienteTelefone || m.cardChatAoVivo.candidato?.telefone) && (
                            <span className="jsa-chatbot-whatsapp-tel">
                              ({formatarTelefoneExibicao(m.cardChatAoVivo.candidato?.clienteTelefone || m.cardChatAoVivo.candidato?.telefone)})
                            </span>
                          )}
                        </div>

                        <div
                          className="jsa-chatbot-whatsapp-balloon"
                          style={{
                            background: 'rgba(15, 23, 42, 0.7)',
                            borderLeft: '3px solid #25d366',
                            color: '#e2e8f0',
                            fontStyle: 'italic',
                          }}
                        >
                          🤖 Auto-resposta enviada: "Por favor aguarde, estou te transferindo para um (a) atendente que possa estar te auxiliando!"
                        </div>

                        <div className="jsa-chatbot-whatsapp-actions">
                          <button
                            type="button"
                            className="jsa-chatbot-whatsapp-send-btn"
                            style={{
                              background: '#25d366',
                              color: '#111827',
                              fontWeight: 800,
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                            }}
                            onClick={() => {
                              setCandidatoChat(m.cardChatAoVivo.candidato);
                              setModalChatOpen(true);
                            }}
                          >
                            <span>💬</span> Atender Candidato no Chat Web
                          </button>
                          <button
                            type="button"
                            className="jsa-chatbot-whatsapp-copy-btn"
                            onClick={() => setModalAtendentesOpen(true)}
                          >
                            👥 Atendentes
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Card Direcionamento ao WhatsApp do Desenvolvedor */}
                    {m.temBotaoWhats && (
                      <div className="jsa-chatbot-dev-box">
                        <span className="jsa-chatbot-dev-text">
                          📲 Clique abaixo para enviar uma mensagem direta ao desenvolvedor:
                        </span>
                        <a
                          href={m.whatsUrl || LINK_WHATSAPP_DEV}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="jsa-chatbot-whatsapp-btn"
                        >
                          <span>💬</span> {m.whatsTexto || "Falar com o Desenvolvedor no WhatsApp"}
                        </a>
                      </div>
                    )}

                    <div className="jsa-chatbot-bubble-time">{m.time}</div>
                  </div>
                </div>
              ))}

              {/* Efeito de IA Digitando */}
              {isTyping && (
                <div className="jsa-chatbot-msg-row bot">
                  <div className="jsa-chatbot-typing-row">
                    <span className="jsa-chatbot-typing-dot" />
                    <span className="jsa-chatbot-typing-dot" />
                    <span className="jsa-chatbot-typing-dot" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Sugestões Rápidas Personalizadas por Usuário (Chips Clicáveis) */}
            <div className="jsa-chatbot-chips-section">
              <div className="jsa-chatbot-chips-title">
                <span>💡</span> {isAdmin(user) ? "Comandos Administrativos & Pesquisas:" : "Ações e pesquisas frequentes:"}
              </div>
              <div className="jsa-chatbot-chips-scroll">
                {getSugestoesRapidasPorUsuario(user).map((sugestao, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`jsa-chatbot-chip ${sugestao.isDev ? "dev-chip" : ""}`}
                    onClick={() => handleEnviar(sugestao.query)}
                  >
                    {sugestao.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Barra de Input / Envio */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleEnviar();
              }}
              className="jsa-chatbot-input-bar"
            >
              <button
                type="button"
                className="jsa-chatbot-btn-photo"
                onClick={() => fileInputRef.current?.click()}
                title="Selecionar foto de perfil no computador (ou cole uma imagem com Ctrl+V)"
              >
                📷
              </button>
              <input
                ref={inputRef}
                type="text"
                className="jsa-chatbot-input"
                placeholder="Pergunte, execute comandos ou cole uma foto (Ctrl+V)..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPaste={handlePasteImagem}
                disabled={isTyping}
              />
              <button
                type="submit"
                className="jsa-chatbot-btn-send"
                disabled={isTyping || !inputValue.trim()}
                title="Enviar solicitação"
              >
                ➤
              </button>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
