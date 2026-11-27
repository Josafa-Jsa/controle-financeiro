// src/pages/Admin/Log.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import BannerPlantonistaTI from "../../components/BannerPlantonista/BannerPlantonistaTI";
import './log.css';
import {
  getLogs,
  clearLogs,
  sincronizarLogsDoServidor,
} from "../../utils/logger";
import { getUser, isAdmin } from "../../auth/auth";
import { api } from "../../api/client";
import { toast } from "react-toastify";
import ModalConfirmacaoSistema from './ModalConfirmacaoSistema';
import ModalDetalhesLog from './ModalDetalhesLog';

// Lista de Módulos Oficiais
const MODULOS_SISTEMA = [
  "Prevenção de Perdas",
  "Ordem de Serviço",
  "Gestão de Agendamento",
  "Controle de Uniformes",
  "Vendas / PDV",
  "Usuários & Permissões",
  "Autenticação",
  "Contratos",
  "Contas & Financeiro",
  "Fluxo de Caixa",
  "Notas Fiscais",
  "Estoque",
  "Sistema",
];

// Tipos de Ações Principais
const ACOES_SISTEMA = [
  "Download",
  "Emissão de O.S",
  "Criação",
  "Edição",
  "Exclusão",
  "Finalização",
  "Visualização",
  "Login / Logout",
  "Configuração / Permissão",
];

export default function Log() {
  const currentUser = getUser() || {};
  const isUserAdmin = isAdmin();
  const filialUsuario = currentUser.filial || "Filial 1";

  // Estados principais de dados
  const [logsList, setLogsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visualizacao, setVisualizacao] = useState("containers"); // 'containers' | 'tabela'
  const [mostrarFiltros, setMostrarFiltros] = useState(true);

  // Estados de Filtros DRAFT (editados no painel)
  const [searchTermInput, setSearchTermInput] = useState("");
  const [draftFiltros, setDraftFiltros] = useState({
    filial: isUserAdmin ? "" : filialUsuario,
    modulo: "",
    tela: "",
    colaborador: "",
    acao: "",
    dataInicio: "",
    dataFim: "",
  });

  // Estados de Filtros APLICADOS (após clicar em PESQUISAR)
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedFiltros, setAppliedFiltros] = useState({
    filial: isUserAdmin ? "" : filialUsuario,
    modulo: "",
    tela: "",
    colaborador: "",
    acao: "",
    dataInicio: "",
    dataFim: "",
  });

  // Estados de Animação da Ampulheta
  const [filtrando, setFiltrando] = useState(false);
  const [progressoFiltro, setProgressoFiltro] = useState(0);

  // Modais
  const [modalDetalhesAberto, setModalDetalhesAberto] = useState(false);
  const [logSelecionado, setLogSelecionado] = useState(null);
  const [modalConfirmacaoLimpar, setModalConfirmacaoLimpar] = useState(false);

  // Accordion de detalhes inline nos cards
  const [cardsExpandidos, setCardsExpandidos] = useState({});

  const searchInputRef = useRef(null);
  const timerFiltroRef = useRef(null);

  // Carrega logs do servidor e mescla com locais
  const fetchAllData = async () => {
    setLoading(true);
    try {
      const serverLogs = await sincronizarLogsDoServidor();
      const localLogs = getLogs();

      const mapLogs = new Map();
      [...(Array.isArray(serverLogs) ? serverLogs : []), ...(Array.isArray(localLogs) ? localLogs : [])].forEach((l) => {
        if (l && (l.id || l.ts)) {
          const key = String(l.id || l.ts);
          if (!mapLogs.has(key)) {
            mapLogs.set(key, l);
          }
        }
      });

      const unified = Array.from(mapLogs.values()).sort(
        (a, b) => new Date(b.ts || b.createdAt || 0) - new Date(a.ts || a.createdAt || 0)
      );

      setLogsList(unified);
    } catch (e) {
      console.error("Erro ao carregar logs:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Garante que não-admin fique travado na filial
  useEffect(() => {
    if (!isUserAdmin && filialUsuario) {
      setDraftFiltros((prev) => ({ ...prev, filial: filialUsuario }));
      setAppliedFiltros((prev) => ({ ...prev, filial: filialUsuario }));
    }
  }, [isUserAdmin, filialUsuario]);

  // Lista dinâmica de Telas presentes nos logs
  const listaTelas = useMemo(() => {
    const setTelas = new Set();
    logsList.forEach((l) => {
      const t = l.tela || l.screen;
      if (t && t !== "Geral" && t !== "Sistema") {
        setTelas.add(t);
      }
    });
    return Array.from(setTelas).sort();
  }, [logsList]);

  // Lista dinâmica de Filiais presentes nos logs
  const listaFiliais = useMemo(() => {
    const setF = new Set(["Filial 1", "Filial 2", "Filial 3", "Filial 4"]);
    logsList.forEach((l) => {
      if (l.filial) setF.add(l.filial);
    });
    return Array.from(setF).sort();
  }, [logsList]);

  // Lista dinâmica de Colaboradores presentes nos logs
  const listaColaboradores = useMemo(() => {
    const mapColabs = new Map();
    logsList.forEach((l) => {
      const nome = l.userName || l.user_name;
      const email = l.userEmail || l.user_email;
      if (nome && nome !== "Usuário do Sistema") {
        mapColabs.set(nome, nome);
      } else if (email && email !== "sem_email@sistema.com") {
        mapColabs.set(email, email);
      }
    });
    return Array.from(mapColabs.values()).sort();
  }, [logsList]);

  // Handlers de alteração de filtros Draft
  const handleAlterarDraft = (campo, valor) => {
    setDraftFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  // Disparo da Animação de Ampulheta (1.5 segundos sincronizados de 0% a 100%)
  const dispararAnimacaoAmpulheta = (cbAposAnimacao) => {
    setFiltrando(true);
    setProgressoFiltro(0);

    const duracaoMs = 1500;
    const intervaloMs = 25;
    const incrementos = duracaoMs / intervaloMs;
    let passoAtual = 0;

    if (timerFiltroRef.current) clearInterval(timerFiltroRef.current);

    timerFiltroRef.current = setInterval(() => {
      passoAtual += 1;
      const novoProgresso = Math.min(100, Math.round((passoAtual / incrementos) * 100));
      setProgressoFiltro(novoProgresso);

      if (passoAtual >= incrementos) {
        clearInterval(timerFiltroRef.current);
        setFiltrando(false);
        if (cbAposAnimacao) cbAposAnimacao();
      }
    }, intervaloMs);
  };

  // Executa pesquisa manual ao clicar em PESQUISAR ou pressionar Enter
  const handleExecutarPesquisa = () => {
    dispararAnimacaoAmpulheta(() => {
      setAppliedSearch(searchTermInput.trim());
      setAppliedFiltros({ ...draftFiltros });
    });
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleExecutarPesquisa();
    }
  };

  const handleSearchClear = () => {
    setSearchTermInput("");
    setAppliedSearch("");
    if (searchInputRef.current) searchInputRef.current.focus();
  };

  // Atalhos de Período
  const handleDefinirPeriodo = (tipo) => {
    const hoje = new Date();
    const hojeStr = hoje.toISOString().slice(0, 10);
    let inicio = "";
    let fim = "";

    if (tipo === "hoje") {
      inicio = hojeStr;
      fim = hojeStr;
    } else if (tipo === "7dias") {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      inicio = d7.toISOString().slice(0, 10);
      fim = hojeStr;
    } else if (tipo === "30dias") {
      const d30 = new Date();
      d30.setDate(d30.getDate() - 30);
      inicio = d30.toISOString().slice(0, 10);
      fim = hojeStr;
    } else if (tipo === "mes") {
      const y = hoje.getFullYear();
      const m = String(hoje.getMonth() + 1).padStart(2, "0");
      inicio = `${y}-${m}-01`;
      fim = hojeStr;
    } else if (tipo === "limpar") {
      inicio = "";
      fim = "";
    }

    const novosDrafts = { ...draftFiltros, dataInicio: inicio, dataFim: fim };
    setDraftFiltros(novosDrafts);

    dispararAnimacaoAmpulheta(() => {
      setAppliedFiltros(novosDrafts);
    });
  };

  const handleLimparTodosFiltros = () => {
    setSearchTermInput("");
    setAppliedSearch("");
    const limpos = {
      filial: isUserAdmin ? "" : filialUsuario,
      modulo: "",
      tela: "",
      colaborador: "",
      acao: "",
      dataInicio: "",
      dataFim: "",
    };
    setDraftFiltros(limpos);

    dispararAnimacaoAmpulheta(() => {
      setAppliedFiltros(limpos);
    });
  };

  const temFiltroAtivo = Boolean(
    appliedSearch ||
    (isUserAdmin && appliedFiltros.filial) ||
    appliedFiltros.modulo ||
    appliedFiltros.tela ||
    appliedFiltros.colaborador ||
    appliedFiltros.acao ||
    appliedFiltros.dataInicio ||
    appliedFiltros.dataFim
  );

  // Filtragem efetiva dos Logs
  const logsFiltrados = useMemo(() => {
    return logsList.filter((log) => {
      // 1. Filtro de Filial
      if (appliedFiltros.filial) {
        const logFilial = String(log.filial || "").toLowerCase();
        const fFiltro = appliedFiltros.filial.toLowerCase();
        if (logFilial && !logFilial.includes(fFiltro)) return false;
      }

      // 2. Filtro de Módulo
      if (appliedFiltros.modulo) {
        const mod = String(log.modulo || log.type || "").toLowerCase();
        if (!mod.includes(appliedFiltros.modulo.toLowerCase())) return false;
      }

      // 3. Filtro de Tela
      if (appliedFiltros.tela) {
        const t = String(log.tela || log.screen || "").toLowerCase();
        if (!t.includes(appliedFiltros.tela.toLowerCase())) return false;
      }

      // 4. Filtro de Colaborador
      if (appliedFiltros.colaborador) {
        const cFiltro = appliedFiltros.colaborador.toLowerCase();
        const nome = String(log.userName || log.user_name || "").toLowerCase();
        const email = String(log.userEmail || log.user_email || "").toLowerCase();
        const login = String(log.userLogin || log.user_login || "").toLowerCase();
        if (!nome.includes(cFiltro) && !email.includes(cFiltro) && !login.includes(cFiltro)) {
          return false;
        }
      }

      // 5. Filtro de Ação
      if (appliedFiltros.acao) {
        const aFiltro = appliedFiltros.acao.toLowerCase();
        const acao = String(log.acao || log.title || "").toLowerCase();
        if (!acao.includes(aFiltro)) return false;
      }

      // 6. Filtro de Data Início / Fim
      const dataLogStr = String(log.ts || log.createdAt || "").slice(0, 10);
      if (appliedFiltros.dataInicio && dataLogStr < appliedFiltros.dataInicio) {
        return false;
      }
      if (appliedFiltros.dataFim && dataLogStr > appliedFiltros.dataFim) {
        return false;
      }

      // 7. Busca Inteligente por Texto (PESQUISAR)
      if (appliedSearch) {
        const termo = appliedSearch.toLowerCase();
        const textoCompleto = [
          log.title,
          log.descricao,
          log.userName,
          log.userLogin,
          log.userEmail,
          log.modulo,
          log.tela,
          log.acao,
          log.filial,
          typeof log.details === "object" ? JSON.stringify(log.details) : log.details,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!textoCompleto.includes(termo)) return false;
      }

      return true;
    });
  }, [logsList, appliedFiltros, appliedSearch]);

  // Toggle de detalhes do card
  const toggleCardDetalhes = (id) => {
    setCardsExpandidos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Abrir Modal de Detalhes
  const handleAbrirDetalhes = (log) => {
    setLogSelecionado(log);
    setModalDetalhesAberto(true);
  };

  // Exportar logs filtrados para TXT
  const handleExportarTXT = () => {
    if (logsFiltrados.length === 0) {
      toast.warn("Não há registros com os filtros atuais para exportar.");
      return;
    }

    let content = `========================================================\n`;
    content += `JSA SOLUÇÕES TECNOLÓGICAS — RELATÓRIO DE AUDITORIA E LOGS\n`;
    content += `DATA DO GERAMENTO: ${new Date().toLocaleString("pt-BR")}\n`;
    content += `TOTAL DE EVENTOS: ${logsFiltrados.length}\n`;
    content += `FILIAL: ${appliedFiltros.filial || "Todas as Filiais"}\n`;
    content += `MÓDULO: ${appliedFiltros.modulo || "Todos"}\n`;
    content += `TELA: ${appliedFiltros.tela || "Todas"}\n`;
    content += `========================================================\n\n`;

    logsFiltrados.forEach((l, idx) => {
      const dataHora = l.formattedDate || (l.ts ? new Date(l.ts).toLocaleString("pt-BR") : "-");
      const strDetails = typeof l.details === "object" ? JSON.stringify(l.details) : String(l.details || "");

      content += `[#${idx + 1}] ${dataHora} | FILIAL: ${l.filial || "Filial 1"}\n`;
      content += `MÓDULO: ${l.modulo || l.type || "Sistema"} | TELA: ${l.tela || l.screen || "Geral"}\n`;
      content += `AÇÃO: ${l.acao || "Ação"} | TÍTULO: ${l.title}\n`;
      content += `COLABORADOR: ${l.userName || "Usuário"} (@${l.userLogin || "-"} / ${l.userEmail || "-"})\n`;
      content += `O QUE FOI FEITO: ${l.descricao || l.title}\n`;
      if (strDetails && strDetails !== "null") {
        content += `DETALHES/DADOS: ${strDetails}\n`;
      }
      content += `--------------------------------------------------------\n`;
    });

    const fileName = `Logs_JSA_Auditoria_${new Date().toISOString().slice(0, 10)}.txt`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    toast.success("Arquivo de logs exportado com sucesso!");
  };

  // Limpeza de logs
  const handleConfirmarLimpar = async () => {
    setModalConfirmacaoLimpar(false);
    try {
      await api.delete("/logs");
      clearLogs();
      setLogsList([]);
      toast.success("Todos os logs foram apagados com sucesso.");
    } catch (e) {
      toast.error("Erro ao apagar logs: " + e.message);
    }
  };

  // Obter classe CSS da Ação
  const getBadgeAcaoClass = (acaoStr = "") => {
    const a = String(acaoStr).toLowerCase();
    if (a.includes("download")) return "download";
    if (a.includes("os") || a.includes("ordem")) return "os";
    if (a.includes("cria") || a.includes("cadastr")) return "criacao";
    if (a.includes("edi") || a.includes("altera")) return "edicao";
    if (a.includes("exclu") || a.includes("delet")) return "exclusao";
    if (a.includes("finaliz")) return "finalizacao";
    if (a.includes("login") || a.includes("acesso")) return "acesso";
    return "";
  };

  return (
    <div className="logs-container fade-in-page">
      <BannerPlantonistaTI />

      {/* CABEÇALHO */}
      <div className="logs-header">
        <div>
          <h2 className="logs-title">
            <span>📋</span> Logs & Auditoria de Eventos
          </h2>
          <p className="logs-subtitle">
            Rastreamento de ações por módulo e tela: emissão de O.S, downloads de evidências, alterações e atividades em tempo real.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            className="prevencao-btn-buscar"
            onClick={() => setMostrarFiltros((prev) => !prev)}
            title="Abrir/Fechar filtros de pesquisa avançada"
            style={{
              background: mostrarFiltros ? "#0284c7" : "#1e293b",
              color: "#fff",
              border: "1px solid #38bdf8",
              height: "36px",
              padding: "0 14px",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔍</span>
            <span>{mostrarFiltros ? "Ocultar Filtros" : "Buscar"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportarTXT}
            style={{
              background: "#10b981",
              color: "#fff",
              border: "none",
              height: "36px",
              padding: "0 14px",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
            title="Exportar logs filtrados em arquivo TXT"
          >
            <span>📥</span>
            <span>Exportar TXT</span>
          </button>

          <button
            type="button"
            onClick={fetchAllData}
            style={{
              background: "#1e293b",
              color: "#38bdf8",
              border: "1px solid #283340",
              height: "36px",
              padding: "0 14px",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
            title="Recarregar logs do servidor"
          >
            🔄 Atualizar
          </button>

          {isUserAdmin && (
            <button
              type="button"
              onClick={() => setModalConfirmacaoLimpar(true)}
              className="btn-danger-outline"
              style={{ height: "36px", padding: "0 14px" }}
              title="Limpar todos os logs (Apenas ADMIN)"
            >
              🗑️ Limpar Logs
            </button>
          )}

          {/* Alternância de Visualização */}
          <div style={{ display: "inline-flex", background: "#11151c", padding: "3px", borderRadius: "8px", border: "1px solid #283340" }}>
            <button
              type="button"
              onClick={() => setVisualizacao("containers")}
              style={{
                background: visualizacao === "containers" ? "#0284c7" : "transparent",
                color: visualizacao === "containers" ? "#fff" : "#94a3b8",
                border: "none",
                height: "30px",
                padding: "0 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              🗂️ Containers / Cards
            </button>
            <button
              type="button"
              onClick={() => setVisualizacao("tabela")}
              style={{
                background: visualizacao === "tabela" ? "#0284c7" : "transparent",
                color: visualizacao === "tabela" ? "#fff" : "#94a3b8",
                border: "none",
                height: "30px",
                padding: "0 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              📊 Tabela
            </button>
          </div>
        </div>
      </div>

      {/* PAINEL EXPANSÍVEL DE FILTROS (ARQUITETURA DA PREVENÇÃO) */}
      {mostrarFiltros && (
        <div className="prevencao-filter-panel" style={{ marginBottom: "22px" }}>
          {/* Linha 1: Busca inteligente, PESQUISAR e Seletores */}
          <div className="prevencao-filter-row-top">
            <div className="prevencao-search-wrapper" style={{ flex: "1 1 240px", minWidth: "220px" }}>
              <span className="prevencao-search-icon">🔍</span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Busca por usuário, O.S, evidência, tela, ação..."
                value={searchTermInput}
                onChange={(e) => setSearchTermInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="prevencao-search-input"
                title="Digite termos de busca e clique em PESQUISAR (ou pressione Enter)"
              />
              {(searchTermInput || appliedSearch) && (
                <button
                  type="button"
                  className="prevencao-search-clear"
                  onClick={handleSearchClear}
                  title="Limpar busca"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Botão PESQUISAR à frente da caixa de busca */}
            <button
              type="button"
              className="prevencao-btn-pesquisar"
              onClick={handleExecutarPesquisa}
              title="Pesquisar e aplicar os filtros selecionados (ou pressione Enter)"
            >
              <span>🔍</span>
              <span>PESQUISAR</span>
            </button>

            {/* Filtro por Filial (Exclusivo ADMIN para 'Todas as Filiais', travado para não-admin) */}
            {isUserAdmin ? (
              <select
                value={draftFiltros.filial}
                onChange={(e) => handleAlterarDraft("filial", e.target.value)}
                className="prevencao-filter-select"
                title="Filtrar por Filial (Privilégio ADMIN)"
              >
                <option value="">🏢 Todas as Filiais</option>
                {listaFiliais.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={filialUsuario}
                disabled
                className="prevencao-filter-select prevencao-select-locked"
                title={`🔒 Filtro fixado na sua filial de cadastro (${filialUsuario}). Somente Administradores (ADMIN) têm privilégio para alternar ou ver todas as filiais.`}
              >
                <option value={filialUsuario}>
                  🔒 {filialUsuario} (Sua Filial)
                </option>
              </select>
            )}

            {/* Filtro por Módulo */}
            <select
              value={draftFiltros.modulo}
              onChange={(e) => handleAlterarDraft("modulo", e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Módulo do Sistema"
            >
              <option value="">🌐 Todos os Módulos</option>
              {MODULOS_SISTEMA.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {/* Filtro por Tela / Submódulo */}
            <select
              value={draftFiltros.tela}
              onChange={(e) => handleAlterarDraft("tela", e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Tela Específica"
            >
              <option value="">🖥️ Todas as Telas</option>
              {listaTelas.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Filtro por Colaborador */}
            <select
              value={draftFiltros.colaborador}
              onChange={(e) => handleAlterarDraft("colaborador", e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Colaborador"
            >
              <option value="">👤 Todos os Colaboradores</option>
              {listaColaboradores.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Filtro por Ação */}
            <select
              value={draftFiltros.acao}
              onChange={(e) => handleAlterarDraft("acao", e.target.value)}
              className="prevencao-filter-select"
              title="Filtrar por Tipo de Ação"
            >
              <option value="">⚡ Todas as Ações</option>
              {ACOES_SISTEMA.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Linha 2: Datas, Botões de Atalho e Ações de Pesquisa */}
          <div className="prevencao-filter-row-bottom">
            <div className="prevencao-date-group">
              <span style={{ color: "#94a3b8", fontSize: "12px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "5px" }}>
                📅 Período:
              </span>
              <input
                type="date"
                value={draftFiltros.dataInicio}
                onChange={(e) => handleAlterarDraft("dataInicio", e.target.value)}
                className="prevencao-date-input"
                title="Data Início"
              />
              <span style={{ color: "#64748b", fontSize: "12px" }}>até</span>
              <input
                type="date"
                value={draftFiltros.dataFim}
                onChange={(e) => handleAlterarDraft("dataFim", e.target.value)}
                className="prevencao-date-input"
                title="Data Fim"
              />

              <button
                type="button"
                className={`prevencao-quick-date-btn ${draftFiltros.dataInicio && draftFiltros.dataInicio === draftFiltros.dataFim && draftFiltros.dataInicio === new Date().toISOString().slice(0, 10) ? "active" : ""}`}
                onClick={() => handleDefinirPeriodo("hoje")}
                title="Filtrar eventos de hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo("7dias")}
                title="Últimos 7 dias"
              >
                7 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo("30dias")}
                title="Últimos 30 dias"
              >
                30 Dias
              </button>
              <button
                type="button"
                className="prevencao-quick-date-btn"
                onClick={() => handleDefinirPeriodo("mes")}
                title="Mês atual"
              >
                Este Mês
              </button>

              {(draftFiltros.dataInicio || draftFiltros.dataFim) && (
                <button
                  type="button"
                  className="prevencao-quick-date-btn"
                  style={{ color: "#f87171" }}
                  onClick={() => handleDefinirPeriodo("limpar")}
                  title="Limpar datas"
                >
                  ✕ Limpar Datas
                </button>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span style={{ color: "#94a3b8", fontSize: "12px", fontWeight: 600 }}>
                📊 {logsFiltrados.length} de {logsList.length} eventos
              </span>

              <button
                type="button"
                className="prevencao-btn-pesquisar"
                onClick={handleExecutarPesquisa}
                style={{ height: "34px", fontSize: "12px", padding: "0 14px" }}
                title="Aplicar filtros"
              >
                🔍 PESQUISAR
              </button>

              {temFiltroAtivo && (
                <button
                  type="button"
                  className="prevencao-filter-clear-btn"
                  onClick={handleLimparTodosFiltros}
                  title="Limpar todos os filtros aplicados"
                >
                  🧹 Limpar Filtros
                </button>
              )}

              <button
                type="button"
                className="prevencao-fechar-painel-btn"
                onClick={() => setMostrarFiltros(false)}
                title="Fechar painel"
              >
                ✕ Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXIBIÇÃO: ANIMAÇÃO DA AMPULHETA (0% A 100%) OU RESULTADOS */}
      {filtrando ? (
        <div className="prevencao-hourglass-loading-container">
          <div className="prevencao-hourglass-card">
            <div className="prevencao-hourglass-icon-wrapper">
              <div className="prevencao-hourglass-glow" />
              <div className="prevencao-hourglass-icon">⏳</div>
            </div>
            <h3 className="prevencao-hourglass-title">
              Filtrando Eventos e Logs...
            </h3>
            <p className="prevencao-hourglass-subtitle">
              Pesquisando e correlacionando atividades por módulos, telas e colaboradores...
            </p>
            <div className="prevencao-hourglass-progress-track">
              <div
                className="prevencao-hourglass-progress-bar"
                style={{
                  width: `${progressoFiltro}%`,
                  transition: "width 0.03s linear",
                }}
              />
            </div>
            <span className="prevencao-hourglass-timer">Carregando resultado ({progressoFiltro}%)</span>
          </div>
        </div>
      ) : loading ? (
        <div style={{ textAlign: "center", padding: 60, color: "#94a3b8" }}>
          ⏳ Carregando registros de auditoria do sistema...
        </div>
      ) : visualizacao === "containers" ? (
        /* MODO CONTAINERS / CARDS */
        <div className="logs-cards-grid">
          {logsFiltrados.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", background: "#161b22", borderRadius: "10px", border: "1px solid #283340", color: "#64748b" }}>
              Nenhum evento encontrado com os filtros selecionados. Altere os parâmetros ou clique em <strong>"Limpar Filtros"</strong>.
            </div>
          ) : (
            logsFiltrados.map((log) => {
              const dataHora = log.formattedDate || (log.ts ? new Date(log.ts).toLocaleString("pt-BR") : "-");
              const modulo = log.modulo || log.type || "Sistema";
              const tela = log.tela || log.screen || "Geral";
              const acao = log.acao || "Ação";
              const filial = log.filial || "Filial 1";
              const usuarioNome = log.userName || log.user_name || "Usuário";
              const usuarioLogin = log.userLogin || log.user_login || "";
              const usuarioEmail = log.userEmail || log.user_email || "";
              const titulo = log.title || "Evento do Sistema";
              const descricao = log.descricao || titulo;
              const acaoClass = getBadgeAcaoClass(acao);
              const cardId = log.id || log.ts;
              const expandido = Boolean(cardsExpandidos[cardId]);

              let detailsStr = null;
              if (log.details) {
                detailsStr = typeof log.details === "object" ? JSON.stringify(log.details, null, 2) : String(log.details);
              }

              return (
                <div key={cardId} className="log-event-card">
                  {/* Cabeçalho do Card */}
                  <div className="log-event-card-header">
                    <div className="log-badges-wrapper">
                      <span className="log-badge-filial">🏢 {filial}</span>
                      <span className="log-badge-modulo">🌐 {modulo}</span>
                      <span className="log-badge-tela">🖥️ {tela}</span>
                      <span className={`log-badge-acao ${acaoClass}`}>⚡ {acao}</span>
                    </div>

                    <div style={{ fontSize: "12px", color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span>📅</span>
                      <span>{dataHora}</span>
                    </div>
                  </div>

                  {/* Corpo do Card */}
                  <div className="log-event-card-body">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div className="log-user-chip">
                        <div className="log-user-avatar-mini">
                          {usuarioNome.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <strong>{usuarioNome}</strong>
                          {usuarioLogin && <span style={{ color: "#64748b", marginLeft: "6px" }}>@{usuarioLogin}</span>}
                          {usuarioEmail && usuarioEmail !== "sem_email@sistema.com" && (
                            <span style={{ color: "#475569", marginLeft: "6px", fontSize: "11px" }}>({usuarioEmail})</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAbrirDetalhes(log)}
                        style={{
                          background: "transparent",
                          border: "1px solid #384252",
                          color: "#38bdf8",
                          borderRadius: "4px",
                          padding: "3px 8px",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                        title="Ver detalhes completos do log em janela modal"
                      >
                        🔍 Abrir Ficha
                      </button>
                    </div>

                    <div className="log-event-title-text">{titulo}</div>
                    <div className="log-event-desc-text">{descricao}</div>

                    {/* Botão de Ver Detalhes / Alterações Inline */}
                    {detailsStr && detailsStr !== "null" && (
                      <div style={{ marginTop: "4px" }}>
                        <button
                          type="button"
                          className="log-details-toggle-btn"
                          onClick={() => toggleCardDetalhes(cardId)}
                        >
                          <span>{expandido ? "▲ Ocultar Alterações" : "▼ Ver Detalhes / Alterações"}</span>
                        </button>

                        {expandido && (
                          <pre className="log-details-box" style={{ marginTop: "8px" }}>
                            <code>{detailsStr}</code>
                          </pre>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Rodapé do Card */}
                  <div className="log-event-card-footer">
                    <span>🌐 <strong>IP:</strong> {log.ip || "Local / Interno"}</span>
                    <span>💻 <strong>Dispositivo:</strong> {log.dispositivo ? String(log.dispositivo).slice(0, 60) : "Web Desktop"}</span>
                    <span>🏷️ <strong>ID:</strong> #{log.id}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* MODO TABELA */
        <div className="logs-table-wrapper">
          <table className="logs-data-table">
            <thead>
              <tr>
                <th style={{ width: "140px" }}>Data & Hora</th>
                <th style={{ width: "160px" }}>Módulo</th>
                <th style={{ width: "150px" }}>Tela</th>
                <th style={{ width: "180px" }}>Usuário</th>
                <th style={{ width: "100px" }}>Filial</th>
                <th style={{ width: "110px" }}>Ação</th>
                <th>O que foi Feito / Alteração</th>
                <th style={{ width: "90px", textAlign: "center" }}>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {logsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Nenhum evento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                logsFiltrados.map((log) => {
                  const dataHora = log.formattedDate || (log.ts ? new Date(log.ts).toLocaleString("pt-BR") : "-");
                  const modulo = log.modulo || log.type || "Sistema";
                  const tela = log.tela || log.screen || "Geral";
                  const acao = log.acao || "Ação";
                  const filial = log.filial || "Filial 1";
                  const usuarioNome = log.userName || log.user_name || "Usuário";
                  const usuarioLogin = log.userLogin || log.user_login || "";
                  const descricao = log.descricao || log.title || "-";
                  const acaoClass = getBadgeAcaoClass(acao);

                  return (
                    <tr key={log.id || log.ts}>
                      <td style={{ fontSize: "12px", color: "#cbd5e1", whiteSpace: "nowrap" }}>
                        {dataHora}
                      </td>
                      <td>
                        <span className="log-badge-modulo">🌐 {modulo}</span>
                      </td>
                      <td>
                        <span className="log-badge-tela">🖥️ {tela}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: "#f8fafc" }}>{usuarioNome}</div>
                        {usuarioLogin && (
                          <div style={{ fontSize: "11px", color: "#64748b" }}>@{usuarioLogin}</div>
                        )}
                      </td>
                      <td>
                        <span className="log-badge-filial">{filial}</span>
                      </td>
                      <td>
                        <span className={`log-badge-acao ${acaoClass}`}>{acao}</span>
                      </td>
                      <td style={{ fontSize: "13px", color: "#e2e8f0", maxWidth: "340px", wordBreak: "break-word" }}>
                        <div style={{ fontWeight: 600, color: "#38bdf8", marginBottom: "2px" }}>{log.title}</div>
                        <div style={{ fontSize: "12px", color: "#94a3b8" }}>{descricao}</div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => handleAbrirDetalhes(log)}
                          style={{
                            background: "#1e293b",
                            border: "1px solid #384252",
                            color: "#38bdf8",
                            borderRadius: "4px",
                            padding: "4px 8px",
                            fontSize: "11px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                          title="Ver ficha completa"
                        >
                          🔍 Ficha
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL DE DETALHES COMPLETOS DO LOG */}
      <ModalDetalhesLog
        isOpen={modalDetalhesAberto}
        onClose={() => setModalDetalhesAberto(false)}
        log={logSelecionado}
      />

      {/* MODAL DE CONFIRMAÇÃO DE LIMPEZA DE LOGS */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmacaoLimpar}
        onClose={() => setModalConfirmacaoLimpar(false)}
        onConfirm={handleConfirmarLimpar}
        title="Limpar Todos os Logs de Auditoria?"
        message="Atenção: esta ação apagará permanentemente todos os registros de logs do banco de dados e do histórico local. Deseja prosseguir?"
      />
    </div>
  );
}
