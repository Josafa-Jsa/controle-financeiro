// src/pages/Vendas/VendasPage.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "react-toastify";
import {
  FaShoppingCart,
  FaUserPlus,
  FaBoxOpen,
  FaTools,
  FaSearch,
  FaPlus,
  FaTrash,
  FaPrint,
  FaFileInvoiceDollar,
  FaBarcode,
  FaCheck,
  FaTimes,
  FaGlobe,
  FaWrench,
  FaBoxes,
  FaHistory,
  FaUserCheck,
  FaCreditCard,
  FaMoneyBillWave,
  FaQrcode,
} from "react-icons/fa";
import { formatFrontendCurrency } from "../../utils/numberUtils";
import { listarProdutos, buscarProdutoPorCodigo } from "../../services/estoqueService";
import {
  salvarRegistroVenda,
  gerarProximoNumeroVenda,
  gerarProximoNumeroOrcamento,
  obterResumoClienteCompleto,
} from "../../services/vendasService";

import ModalCadastrarClientePDV from "./ModalCadastrarClientePDV";
import ModalCadastrarProdutoPDV from "./ModalCadastrarProdutoPDV";
import ModalCadastrarServicoPDV from "./ModalCadastrarServicoPDV";
import ModalBuscarVendaPDV from "./ModalBuscarVendaPDV";
import ModalIdentificarClienteCPF from "./ModalIdentificarClienteCPF";
import ModalComprovanteVenda from "./ModalComprovanteVenda";
import ModalConfirmacaoSistema from "../../components/Visual Geral do Sistema/ModalConfirmacaoSistema";
import BannerPlantonistaTI from "../../components/BannerPlantonista/BannerPlantonistaTI";

import "./vendas.css";

export default function VendasPage() {
  // Itens da Venda Atual
  const [itensVenda, setItensVenda] = useState([]);
  const [clienteAtual, setClienteAtual] = useState(null); // { nome, cpf, telefone, etc. }
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [desconto, setDesconto] = useState("");
  const [observacoes, setObservacoes] = useState("");

  // Entrada de código/barras e seletor
  const [codigoInput, setCodigoInput] = useState("");
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState("");
  const [quantidadeInput, setQuantidadeInput] = useState("1");
  const codigoInputRef = useRef(null);

  // Modais
  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [cpfPredefinidoCliente, setCpfPredefinidoCliente] = useState("");
  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [modalServicoAberto, setModalServicoAberto] = useState(false);
  const [modalBuscarVendaAberto, setModalBuscarVendaAberto] = useState(false);
  const [modalIdentificarCpfAberto, setModalIdentificarCpfAberto] = useState(false);
  const [itemPendenteParaAdicionar, setItemPendenteParaAdicionar] = useState(null);

  // Modal de Comprovante de Impressão
  const [vendaParaComprovante, setVendaParaComprovante] = useState(null);
  const [modalComprovanteAberto, setModalComprovanteAberto] = useState(false);
  const [modalConfirmarLimparVenda, setModalConfirmarLimparVenda] = useState(false);

  // Estoque carregado em tempo real
  const [produtosEstoque, setProdutosEstoque] = useState([]);

  // Aba da Visão Integrada 360°
  const [abaAtiva, setAbaAtiva] = useState("internet"); // 'internet' | 'os' | 'estoque' | 'historico'
  const [resumoIntegradoCliente, setResumoIntegradoCliente] = useState({
    contratosInternet: [],
    ordensServico: [],
    contratosGerais: [],
    historicoVendas: [],
  });

  // Atualiza lista de produtos do estoque
  const atualizarEstoqueLocal = () => {
    const lista = listarProdutos();
    setProdutosEstoque(lista);
  };

  useEffect(() => {
    atualizarEstoqueLocal();
    const handleEstoqueUpdate = () => atualizarEstoqueLocal();
    window.addEventListener("storage", handleEstoqueUpdate);
    return () => window.removeEventListener("storage", handleEstoqueUpdate);
  }, []);

  // Quando o cliente atual muda, busca o resumo integrado das outras telas (Contratos Internet, OS, Estoque)
  useEffect(() => {
    if (clienteAtual && (clienteAtual.cpf || clienteAtual.documento || clienteAtual.nome)) {
      const doc = clienteAtual.cpf || clienteAtual.documento || clienteAtual.nome;
      const resumo = obterResumoClienteCompleto(doc);
      setResumoIntegradoCliente(resumo);
    } else {
      setResumoIntegradoCliente({
        contratosInternet: [],
        ordensServico: [],
        contratosGerais: [],
        historicoVendas: [],
      });
    }
  }, [clienteAtual]);

  // Cálculos de Totais
  const subtotal = useMemo(() => {
    return itensVenda.reduce((acc, item) => acc + (Number(item.subtotal) || 0), 0);
  }, [itensVenda]);

  const valorDesconto = useMemo(() => {
    const d = parseFloat(String(desconto).replace(",", ".")) || 0;
    return Math.max(0, d);
  }, [desconto]);

  const valorTotal = useMemo(() => {
    return Math.max(0, subtotal - valorDesconto);
  }, [subtotal, valorDesconto]);

  // Números sugeridos para exibição nos botões
  const proximoNumVenda = useMemo(() => gerarProximoNumeroVenda(), [itensVenda]);
  const proximoNumOrcamento = useMemo(() => gerarProximoNumeroOrcamento(), [itensVenda]);

  // Adição direta de item após validação
  const adicionarItemAoCarrinho = (itemObj, qtdParam = 1) => {
    const qtdNum = Number(qtdParam) || 1;
    const valorUnit = Number(itemObj.valorVenda || itemObj.valorUnitario || itemObj.valor) || 0;

    setItensVenda((prev) => {
      // Verifica se o item já existe no carrinho
      const indexExistente = prev.findIndex(
        (it) =>
          (itemObj.id && it.id === itemObj.id) ||
          (itemObj.codigo && String(it.codigo).toLowerCase() === String(itemObj.codigo).toLowerCase())
      );

      if (indexExistente >= 0) {
        const novaLista = [...prev];
        const itemAtual = novaLista[indexExistente];
        const novaQtd = itemAtual.quantidade + qtdNum;
        novaLista[indexExistente] = {
          ...itemAtual,
          quantidade: novaQtd,
          subtotal: novaQtd * itemAtual.valorUnitario,
        };
        toast.info(`Quantidade de "${itemObj.nome || itemObj.descricao}" atualizada para ${novaQtd}.`);
        return novaLista;
      }

      const novoItem = {
        id: itemObj.id || null,
        codigo: itemObj.codigo || `ITEM-${prev.length + 1}`,
        descricao: itemObj.descricao || itemObj.nome || "Item sem descrição",
        tipoItem: itemObj.tipoItem || (itemObj.categoria === "Serviços" ? "servico" : "produto"),
        quantidade: qtdNum,
        valorUnitario: valorUnit,
        subtotal: qtdNum * valorUnit,
        estoqueDisponivel: itemObj.quantidade ?? null,
      };

      toast.success(`"${novoItem.descricao}" adicionado à venda!`);
      return [...prev, novoItem];
    });

    setCodigoInput("");
    setProdutoSelecionadoId("");
    setQuantidadeInput("1");
    if (codigoInputRef.current) codigoInputRef.current.focus();
  };

  // Disparo ao tentar adicionar o primeiro item (Verifica CPF do cliente)
  const processarTentativaAdicionarItem = (itemObj, qtd = 1) => {
    if (!itemObj) return;

    // Se é o primeiro item e o cliente ainda não foi identificado, abre o modal de CPF!
    if (itensVenda.length === 0 && !clienteAtual) {
      setItemPendenteParaAdicionar({ item: itemObj, qtd });
      setModalIdentificarCpfAberto(true);
      return;
    }

    adicionarItemAoCarrinho(itemObj, qtd);
  };

  // Handler de confirmação do cliente após o modal de CPF
  const handleConfirmarClienteCPF = (clienteIdentificado) => {
    setClienteAtual(clienteIdentificado);
    if (itemPendenteParaAdicionar) {
      adicionarItemAoCarrinho(itemPendenteParaAdicionar.item, itemPendenteParaAdicionar.qtd);
      setItemPendenteParaAdicionar(null);
    }
  };

  // Leitura / Digitação de Código de Barras / Código
  const handleCodigoKeyPress = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const codigoLimpo = codigoInput.trim();
      if (!codigoLimpo) return;

      const itemEncontrado = buscarProdutoPorCodigo(codigoLimpo);
      if (!itemEncontrado) {
        toast.error(`Item com código "${codigoLimpo}" não foi encontrado no estoque.`);
        return;
      }

      processarTentativaAdicionarItem(itemEncontrado, Number(quantidadeInput) || 1);
    }
  };

  // Adição pelo Seletor Dropdown
  const handleAdicionarPorSelect = () => {
    if (!produtoSelecionadoId) {
      toast.warn("Selecione um produto ou digite o código.");
      return;
    }

    const item = produtosEstoque.find((p) => String(p.id) === String(produtoSelecionadoId));
    if (item) {
      processarTentativaAdicionarItem(item, Number(quantidadeInput) || 1);
    }
  };

  // Alteração de Quantidade na Tabela
  const handleAlterarQuantidade = (index, delta) => {
    setItensVenda((prev) => {
      const novaLista = [...prev];
      const item = novaLista[index];
      const novaQtd = Math.max(1, item.quantidade + delta);
      novaLista[index] = {
        ...item,
        quantidade: novaQtd,
        subtotal: novaQtd * item.valorUnitario,
      };
      return novaLista;
    });
  };

  // Remoção de Item
  const handleRemoverItem = (index) => {
    setItensVenda((prev) => prev.filter((_, i) => i !== index));
    toast.info("Item removido da venda.");
  };

    // Limpar Venda / Nova Venda
  const handleNovaVenda = () => {
    if (itensVenda.length > 0) {
      setModalConfirmarLimparVenda(true);
      return;
    }
    executarLimpezaVenda();
  };

  const executarLimpezaVenda = () => {
    setItensVenda([]);
    setClienteAtual(null);
    setDesconto("");
    setObservacoes("");
    setFormaPagamento("PIX");
    setCodigoInput("");
    setProdutoSelecionadoId("");
    setQuantidadeInput("1");
    toast.info("Tela de venda reiniciada.");
    setModalConfirmarLimparVenda(false);
  };

  // Finalizar e Imprimir Venda (VImp-0000001...)
  const handleFinalizarImprimirVenda = () => {
    if (itensVenda.length === 0) {
      toast.warn("Adicione itens à venda para finalizar.");
      return;
    }

    const novaVenda = salvarRegistroVenda({
      tipo: "VENDA",
      cliente: clienteAtual,
      cpf: clienteAtual?.cpf || "",
      itens: itensVenda,
      subtotal,
      desconto: valorDesconto,
      total: valorTotal,
      formaPagamento,
      observacoes,
      baixarEstoque: true,
    });

    if (novaVenda) {
      toast.success(`Venda ${novaVenda.numero} concluída com sucesso!`);
      atualizarEstoqueLocal();
      setVendaParaComprovante(novaVenda);
      setModalComprovanteAberto(true);

      // Limpa para a próxima venda
      setItensVenda([]);
      setClienteAtual(null);
      setDesconto("");
      setObservacoes("");
    }
  };

  // Salvar Venda como Orçamento (VOc-1...)
  const handleSalvarComoOrcamento = () => {
    if (itensVenda.length === 0) {
      toast.warn("Adicione itens à venda para gerar o orçamento.");
      return;
    }

    const novoOrcamento = salvarRegistroVenda({
      tipo: "ORCAMENTO",
      cliente: clienteAtual,
      cpf: clienteAtual?.cpf || "",
      itens: itensVenda,
      subtotal,
      desconto: valorDesconto,
      total: valorTotal,
      formaPagamento,
      observacoes,
      baixarEstoque: false, // Orçamento não baixa estoque
    });

    if (novoOrcamento) {
      toast.success(`Orçamento ${novoOrcamento.numero} salvo com sucesso!`);
      setVendaParaComprovante(novoOrcamento);
      setModalComprovanteAberto(true);

      // Limpa tela
      setItensVenda([]);
      setClienteAtual(null);
      setDesconto("");
      setObservacoes("");
    }
  };

  // Carregar Venda ou Orçamento salvo de volta para a tela de venda
  const handleCarregarVendaNoPDV = (vendaSalva) => {
    if (vendaSalva) {
      setClienteAtual(vendaSalva.cliente || { nome: vendaSalva.clienteNome, cpf: vendaSalva.cpf });
      setItensVenda(
        Array.isArray(vendaSalva.itens)
          ? vendaSalva.itens.map((it) => ({
            id: it.id,
            codigo: it.codigo,
            descricao: it.descricao,
            tipoItem: it.tipoItem,
            quantidade: it.quantidade,
            valorUnitario: it.valorUnitario,
            subtotal: it.subtotal || it.quantidade * it.valorUnitario,
          }))
          : []
      );
      setDesconto(vendaSalva.desconto ? String(vendaSalva.desconto) : "");
      setFormaPagamento(vendaSalva.formaPagamento || "PIX");
      setObservacoes(vendaSalva.observacoes || "");
      toast.success(`Itens do registro ${vendaSalva.numero} carregados para edição!`);
    }
  };

  return (
    <div className="pdv-page-container">
      {/* Banner de Plantonista T.I Ativo aos fins de semana e feriados */}
      <BannerPlantonistaTI />

      {/* Barra Superior com Título e Botões de Ação */}
      <div className="pdv-header-bar">
        <div className="pdv-title-wrap">
          <div className="pdv-title-icon">🛒</div>
          <div>
            <h1 className="pdv-title">Venda (PDV)</h1>
            <p className="pdv-subtitle">
              Ponto de Venda integrado com Controle de Estoque, Contratos de Internet e Ordem de Serviço
            </p>
          </div>
        </div>

        <div className="pdv-actions-wrap">
          <button
            type="button"
            className="btn-pdv-action btn-pdv-cliente"
            onClick={() => {
              setCpfPredefinidoCliente("");
              setModalClienteAberto(true);
            }}
          >
            <FaUserPlus /> Cadastrar Cliente
          </button>

          <button
            type="button"
            className="btn-pdv-action btn-pdv-produto"
            onClick={() => setModalProdutoAberto(true)}
          >
            <FaBoxOpen /> Cadastrar Produto
          </button>

          <button
            type="button"
            className="btn-pdv-action btn-pdv-servico"
            onClick={() => setModalServicoAberto(true)}
          >
            <FaTools /> Cadastrar Serviços
          </button>

          <button
            type="button"
            className="btn-pdv-action btn-pdv-buscar"
            onClick={() => setModalBuscarVendaAberto(true)}
          >
            <FaSearch /> Buscar Venda
          </button>

          <button
            type="button"
            className="btn-pdv-action btn-pdv-nova"
            onClick={handleNovaVenda}
            title="Limpar e Iniciar Nova Venda"
          >
            <FaShoppingCart /> Nova Venda
          </button>
        </div>
      </div>

      {/* Grid Principal: Painel Esquerdo (Carrinho) e Painel Direito (Totais) */}
      <div className="pdv-main-layout">
        {/* COLUNA ESQUERDA: ENTRADA DE ITENS E CARRINHO */}
        <div className="pdv-left-panel">
          {/* Card do Cliente Selecionado */}
          <div className="pdv-cliente-card">
            <div className="pdv-cliente-header">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <FaUserCheck style={{ color: "#38bdf8" }} />
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#f8fafc" }}>
                  {clienteAtual ? (
                    <>
                      Cliente: <strong style={{ color: "#38bdf8" }}>{clienteAtual.nome || "Cliente Identificado"}</strong>
                      {clienteAtual.cpf && (
                        <span style={{ marginLeft: "8px", color: "#94a3b8", fontFamily: "monospace", fontSize: "12px" }}>
                          (CPF: {clienteAtual.cpf})
                        </span>
                      )}
                    </>
                  ) : (
                    <span style={{ color: "#94a3b8" }}>
                      Cliente não identificado (Será solicitado CPF ao ler o 1º item ou como Consumidor Final)
                    </span>
                  )}
                </span>
              </div>

              <div>
                {clienteAtual ? (
                  <button
                    type="button"
                    onClick={() => setClienteAtual(null)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ef4444",
                      fontSize: "12px",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Trocar Cliente
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setModalIdentificarCpfAberto(true)}
                    style={{
                      background: "#1e293b",
                      border: "1px solid #38bdf8",
                      color: "#38bdf8",
                      padding: "4px 10px",
                      borderRadius: "6px",
                      fontSize: "11.5px",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    Identificar por CPF
                  </button>
                )}
              </div>
            </div>

            {/* Badges de Atendimento e Integração do Cliente */}
            {clienteAtual && (
              <div className="pdv-cliente-badges-row">
                {resumoIntegradoCliente.contratosInternet.length > 0 && (
                  <span className="pdv-badge pdv-badge-internet">
                    <FaGlobe /> {resumoIntegradoCliente.contratosInternet.length} Contrato(s) Internet Ativo(s)
                  </span>
                )}

                {resumoIntegradoCliente.ordensServico.length > 0 && (
                  <span className="pdv-badge pdv-badge-os">
                    <FaTools /> {resumoIntegradoCliente.ordensServico.length} Ordem(ns) de Serviço
                  </span>
                )}

                {clienteAtual.telefone && (
                  <span style={{ fontSize: "11px", color: "#cbd5e1", marginLeft: "auto" }}>
                    📞 {clienteAtual.telefone}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Barra de Entrada de Código / Leitor de Código de Barras */}
          <div className="pdv-card-box">
            <div className="pdv-search-bar-row">
              {/* Leitor de Código de Barras */}
              <div className="pdv-input-group">
                <label className="pdv-input-label">Código de Barras / Código:</label>
                <div style={{ position: "relative" }}>
                  <FaBarcode
                    style={{
                      position: "absolute",
                      left: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#64748b",
                    }}
                  />
                  <input
                    ref={codigoInputRef}
                    type="text"
                    placeholder="Bipe ou digite o código e tecle ENTER..."
                    value={codigoInput}
                    onChange={(e) => setCodigoInput(e.target.value)}
                    onKeyDown={handleCodigoKeyPress}
                    className="pdv-input-field"
                    style={{ paddingLeft: "32px", width: "100%" }}
                  />
                </div>
              </div>

              {/* Seletor Rápido de Produtos do Estoque */}
              <div className="pdv-input-group">
                <label className="pdv-input-label">Ou Selecione do Estoque:</label>
                <select
                  value={produtoSelecionadoId}
                  onChange={(e) => setProdutoSelecionadoId(e.target.value)}
                  className="pdv-input-field"
                  style={{ width: "100%" }}
                >
                  <option value="">Selecione um produto ou serviço...</option>
                  {produtosEstoque.map((p) => {
                    const preco = p.valorVenda || p.valorUnitario || 0;
                    const isServico = p.tipoItem === "servico" || p.categoria === "Serviços";
                    return (
                      <option key={p.id} value={p.id}>
                        {isServico ? "🛠️ " : "📦 "} {p.nome} - R$ {Number(preco).toFixed(2)}{" "}
                        {!isServico && `(Disp: ${p.quantidade} un)`}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Quantidade */}
              <div className="pdv-input-group">
                <label className="pdv-input-label">Qtd:</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantidadeInput}
                  onChange={(e) => setQuantidadeInput(e.target.value)}
                  className="pdv-input-field"
                  style={{ textAlign: "center", fontWeight: 700 }}
                />
              </div>

              {/* Botão Adicionar */}
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button type="button" onClick={handleAdicionarPorSelect} className="pdv-btn-add">
                  <FaPlus /> Adicionar
                </button>
              </div>
            </div>
          </div>

          {/* Tabela do Carrinho / Itens Registrados na Venda */}
          <div className="pdv-card-box" style={{ padding: "0" }}>
            <div
              style={{
                padding: "12px 16px",
                borderBottom: "1px solid #1e293b",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontWeight: 800, fontSize: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
                <FaShoppingCart style={{ color: "#38bdf8" }} /> Itens da Venda ({itensVenda.length})
              </span>
              <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                Subtotal: <strong style={{ color: "#34d399" }}>{formatFrontendCurrency(subtotal)}</strong>
              </span>
            </div>

            <div className="pdv-table-container">
              <table className="pdv-table">
                <thead>
                  <tr>
                    <th style={{ width: "35px", textAlign: "center" }}>#</th>
                    <th style={{ width: "110px" }}>Código</th>
                    <th>Descrição do Item</th>
                    <th style={{ width: "85px", textAlign: "center" }}>Tipo</th>
                    <th style={{ width: "110px", textAlign: "center" }}>Quantidade</th>
                    <th style={{ width: "105px", textAlign: "right" }}>Vl. Unitário</th>
                    <th style={{ width: "115px", textAlign: "right" }}>Subtotal</th>
                    <th style={{ width: "50px", textAlign: "center" }}>✕</th>
                  </tr>
                </thead>
                <tbody>
                  {itensVenda.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: "center", padding: "40px 10px", color: "#64748b", fontStyle: "italic" }}>
                        Nenhum item adicionado. Bipe ou selecione um produto para iniciar a venda.
                      </td>
                    </tr>
                  ) : (
                    itensVenda.map((it, idx) => (
                      <tr key={idx}>
                        <td style={{ textAlign: "center", color: "#64748b" }}>{idx + 1}</td>
                        <td style={{ fontFamily: "monospace", color: "#38bdf8", fontWeight: 700 }}>{it.codigo}</td>
                        <td style={{ fontWeight: 600 }}>{it.descricao}</td>
                        <td style={{ textAlign: "center" }}>
                          <span
                            style={{
                              fontSize: "10.5px",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              fontWeight: 700,
                              background: it.tipoItem === "servico" ? "rgba(167, 139, 250, 0.15)" : "rgba(56, 189, 248, 0.15)",
                              color: it.tipoItem === "servico" ? "#c084fc" : "#38bdf8",
                            }}
                          >
                            {it.tipoItem === "servico" ? "Serviço" : "Produto"}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => handleAlterarQuantidade(idx, -1)}
                              style={{
                                background: "#1e293b",
                                border: "1px solid #334155",
                                color: "#f8fafc",
                                width: "22px",
                                height: "22px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              -
                            </button>
                            <span style={{ fontWeight: 700, minWidth: "20px" }}>{it.quantidade}</span>
                            <button
                              type="button"
                              onClick={() => handleAlterarQuantidade(idx, 1)}
                              style={{
                                background: "#1e293b",
                                border: "1px solid #334155",
                                color: "#f8fafc",
                                width: "22px",
                                height: "22px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }}>{formatFrontendCurrency(it.valorUnitario)}</td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: "#34d399" }}>
                          {formatFrontendCurrency(it.subtotal)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            onClick={() => handleRemoverItem(idx)}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#ef4444",
                              cursor: "pointer",
                              padding: "4px",
                            }}
                            title="Remover Item"
                          >
                            <FaTrash size={12} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Painel Inferior: Visão Integrada 360° (Contratos Internet, Ordens de Serviço, Estoque) */}
          <div className="pdv-card-box">
            <div className="pdv-tabs-nav">
              <button
                type="button"
                className={`pdv-tab-btn ${abaAtiva === "internet" ? "active" : ""}`}
                onClick={() => setAbaAtiva("internet")}
              >
                <FaGlobe /> Contratos de Internet ({resumoIntegradoCliente.contratosInternet.length})
              </button>

              <button
                type="button"
                className={`pdv-tab-btn ${abaAtiva === "os" ? "active" : ""}`}
                onClick={() => setAbaAtiva("os")}
              >
                <FaWrench /> Ordens de Serviço ({resumoIntegradoCliente.ordensServico.length})
              </button>

              <button
                type="button"
                className={`pdv-tab-btn ${abaAtiva === "estoque" ? "active" : ""}`}
                onClick={() => setAbaAtiva("estoque")}
              >
                <FaBoxes /> Consulta Estoque ({produtosEstoque.length})
              </button>

              <button
                type="button"
                className={`pdv-tab-btn ${abaAtiva === "historico" ? "active" : ""}`}
                onClick={() => setAbaAtiva("historico")}
              >
                <FaHistory /> Vendas Anteriores ({resumoIntegradoCliente.historicoVendas.length})
              </button>
            </div>

            {/* Conteúdo da Aba Contratos Internet */}
            {abaAtiva === "internet" && (
              <div style={{ maxHeight: "200px", overflowY: "auto", fontSize: "12px" }}>
                {resumoIntegradoCliente.contratosInternet.length === 0 ? (
                  <p style={{ color: "#64748b", margin: "10px 0", fontStyle: "italic" }}>
                    Nenhum contrato de internet encontrado para o cliente selecionado.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "8px" }}>
                    {resumoIntegradoCliente.contratosInternet.map((ci, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: "#1e293b",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          border: "1px solid rgba(56, 189, 248, 0.2)",
                        }}
                      >
                        <div>
                          <strong style={{ color: "#38bdf8" }}>Plano {ci.velocidade || "Fibra"}</strong>
                          <span style={{ color: "#94a3b8", marginLeft: "8px" }}>
                            Instalação: {ci.endereco ? `${ci.endereco}, ${ci.numero || "S/N"}` : "Endereço padrão"}
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, color: "#34d399" }}>
                          {ci.valorMensal ? formatFrontendCurrency(ci.valorMensal) : "Ativo"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo da Aba Ordens de Serviço */}
            {abaAtiva === "os" && (
              <div style={{ maxHeight: "200px", overflowY: "auto", fontSize: "12px" }}>
                {resumoIntegradoCliente.ordensServico.length === 0 ? (
                  <p style={{ color: "#64748b", margin: "10px 0", fontStyle: "italic" }}>
                    Nenhuma Ordem de Serviço (O.S) registrada para este cliente.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "8px" }}>
                    {resumoIntegradoCliente.ordensServico.map((os, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: "#1e293b",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          border: "1px solid rgba(234, 179, 8, 0.2)",
                        }}
                      >
                        <div>
                          <strong style={{ color: "#facc15" }}>OS #{os.numeroOS || os.numero_os || os.id}</strong> -{" "}
                          <span style={{ color: "#f8fafc" }}>{os.equipamento?.marca || os.equipamento || "Serviço"}</span>
                          <span style={{ color: "#94a3b8", marginLeft: "8px" }}>Status: {os.status || "Aberta"}</span>
                        </div>
                        <div style={{ fontWeight: 700, color: "#34d399" }}>
                          {os.valorTotal ? formatFrontendCurrency(os.valorTotal) : "-"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo da Aba Consulta Estoque */}
            {abaAtiva === "estoque" && (
              <div style={{ maxHeight: "200px", overflowY: "auto", fontSize: "12px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ color: "#94a3b8", borderBottom: "1px solid #1e293b" }}>
                      <th style={{ textAlign: "left", padding: "6px" }}>Item</th>
                      <th style={{ textAlign: "center", padding: "6px" }}>Código</th>
                      <th style={{ textAlign: "center", padding: "6px" }}>Estoque</th>
                      <th style={{ textAlign: "right", padding: "6px" }}>Preço Venda</th>
                      <th style={{ textAlign: "center", padding: "6px" }}>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtosEstoque.slice(0, 15).map((p) => {
                      const isServico = p.tipoItem === "servico" || p.categoria === "Serviços";
                      return (
                        <tr key={p.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                          <td style={{ padding: "6px", fontWeight: 600 }}>{p.nome}</td>
                          <td style={{ padding: "6px", textAlign: "center", fontFamily: "monospace", color: "#38bdf8" }}>{p.codigo}</td>
                          <td style={{ padding: "6px", textAlign: "center" }}>
                            {isServico ? <span style={{ color: "#c084fc" }}>Ilimitado</span> : `${p.quantidade} un`}
                          </td>
                          <td style={{ padding: "6px", textAlign: "right", color: "#34d399", fontWeight: 700 }}>
                            {formatFrontendCurrency(p.valorVenda || p.valorUnitario || 0)}
                          </td>
                          <td style={{ padding: "6px", textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() => processarTentativaAdicionarItem(p, 1)}
                              style={{
                                background: "rgba(56, 189, 248, 0.2)",
                                color: "#38bdf8",
                                border: "1px solid #38bdf8",
                                borderRadius: "4px",
                                padding: "2px 8px",
                                fontSize: "11px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              + Inserir
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Conteúdo da Aba Histórico de Vendas Anteriores */}
            {abaAtiva === "historico" && (
              <div style={{ maxHeight: "200px", overflowY: "auto", fontSize: "12px" }}>
                {resumoIntegradoCliente.historicoVendas.length === 0 ? (
                  <p style={{ color: "#64748b", margin: "10px 0", fontStyle: "italic" }}>
                    Nenhum registro anterior de compra ou orçamento para este cliente.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "8px" }}>
                    {resumoIntegradoCliente.historicoVendas.map((v, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: "#1e293b",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div>
                          <strong style={{ color: v.tipo === "VENDA" ? "#38bdf8" : "#fbbf24" }}>{v.numero}</strong> -{" "}
                          <span>{v.data}</span> ({v.itens?.length || 0} itens)
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ fontWeight: 700, color: "#34d399" }}>{formatFrontendCurrency(v.total)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVendaParaComprovante(v);
                              setModalComprovanteAberto(true);
                            }}
                            style={{
                              background: "#0284c7",
                              color: "#fff",
                              border: "none",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "11px",
                            }}
                          >
                            Ver
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* COLUNA DIREITA: FECHAMENTO DE VENDA E FORMA DE PAGAMENTO */}
        <div className="pdv-right-panel">
          <div className="pdv-resumo-card">
            <h3 style={{ margin: "0 0 14px", fontSize: "16px", color: "#f8fafc", fontWeight: 800 }}>
              Finalização da Venda
            </h3>

            <div className="pdv-resumo-linha">
              <span>Total de Itens:</span>
              <strong style={{ color: "#f8fafc" }}>
                {itensVenda.reduce((acc, it) => acc + (it.quantidade || 0), 0)} un.
              </strong>
            </div>

            <div className="pdv-resumo-linha">
              <span>Subtotal dos Itens:</span>
              <strong style={{ color: "#f8fafc" }}>{formatFrontendCurrency(subtotal)}</strong>
            </div>

            {/* Desconto */}
            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px" }}>
                Desconto (R$):
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={desconto}
                onChange={(e) => setDesconto(e.target.value)}
                style={{
                  width: "100%",
                  height: "36px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: "6px",
                  color: "#f87171",
                  padding: "0 10px",
                  fontSize: "13px",
                  fontWeight: 700,
                  boxSizing: "border-box",
                }}
              />
            </div>

            {/* Forma de Pagamento */}
            <div style={{ marginBottom: "14px" }}>
              <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                Forma de Pagamento:
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  background: "#1e293b",
                  border: "1px solid #38bdf8",
                  borderRadius: "6px",
                  color: "#f8fafc",
                  padding: "0 10px",
                  fontSize: "13px",
                  fontWeight: 600,
                  boxSizing: "border-box",
                }}
              >
                <option value="PIX">⚡ PIX Instantâneo</option>
                <option value="Dinheiro">💵 Dinheiro em Espécie</option>
                <option value="Cartão de Débito">💳 Cartão de Débito</option>
                <option value="Cartão de Crédito">💳 Cartão de Crédito</option>
                <option value="Boleto / A Prazo">📄 Boleto</option>
              </select>
            </div>

            {/* Observações da Venda */}
            <div style={{ marginBottom: "14px" }}>
              <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px" }}>
                Observações:
              </label>
              <textarea
                placeholder="Observações ou garantia..."
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                rows={2}
                style={{
                  width: "100%",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: "6px",
                  color: "#f8fafc",
                  padding: "6px 10px",
                  fontSize: "12px",
                  boxSizing: "border-box",
                  resize: "vertical",
                }}
              />
            </div>

            {/* TOTAL GERAL */}
            <div className="pdv-total-box">
              <span className="pdv-total-label">Total a Pagar:</span>
              <span className="pdv-total-valor">{formatFrontendCurrency(valorTotal)}</span>
            </div>

            {/* BOTÕES DE AÇÃO: IMPRIMIR VENDA E SALVAR ORÇAMENTO */}
            <div className="pdv-finalizar-actions">
              <button
                type="button"
                className="btn-pdv-imprimir-venda"
                onClick={handleFinalizarImprimirVenda}
                disabled={itensVenda.length === 0}
                title="Finalizar Venda, Baixar Estoque e Imprimir"
              >
                <FaPrint /> Imprimir Venda ({proximoNumVenda})
              </button>

              <button
                type="button"
                className="btn-pdv-salvar-orcamento"
                onClick={handleSalvarComoOrcamento}
                disabled={itensVenda.length === 0}
                title="Salvar como Orçamento Comercial sem Baixar Estoque"
              >
                <FaFileInvoiceDollar /> Salvar Venda como Orçamento ({proximoNumOrcamento})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: CADASTRAR CLIENTE */}
      <ModalCadastrarClientePDV
        isOpen={modalClienteAberto}
        onClose={() => setModalClienteAberto(false)}
        cpfPredefinido={cpfPredefinidoCliente}
        onClienteSalvo={(cliente) => {
          setClienteAtual(cliente);
          setModalClienteAberto(false);
        }}
      />

      {/* MODAL 2: CADASTRAR PRODUTO */}
      <ModalCadastrarProdutoPDV
        isOpen={modalProdutoAberto}
        onClose={() => setModalProdutoAberto(false)}
        onProdutoSalvo={(produto) => {
          atualizarEstoqueLocal();
          // Já adiciona à venda automaticamente se desejar
          processarTentativaAdicionarItem(produto, 1);
        }}
      />

      {/* MODAL 3: CADASTRAR SERVIÇOS */}
      <ModalCadastrarServicoPDV
        isOpen={modalServicoAberto}
        onClose={() => setModalServicoAberto(false)}
        onServicoSalvo={(servico) => {
          atualizarEstoqueLocal();
          processarTentativaAdicionarItem(servico, 1);
        }}
      />

      {/* MODAL 4: BUSCAR VENDA OU ORÇAMENTO */}
      <ModalBuscarVendaPDV
        isOpen={modalBuscarVendaAberto}
        onClose={() => setModalBuscarVendaAberto(false)}
        onVisualizarComprovante={(v) => {
          setVendaParaComprovante(v);
          setModalComprovanteAberto(true);
        }}
        onCarregarVendaNoPDV={handleCarregarVendaNoPDV}
      />

      {/* MODAL 5: IDENTIFICAR CLIENTE POR CPF */}
      <ModalIdentificarClienteCPF
        isOpen={modalIdentificarCpfAberto}
        onClose={() => {
          setModalIdentificarCpfAberto(false);
          // Se cancelou o modal de CPF mas havia item pendente, adiciona como Consumidor Final
          if (itemPendenteParaAdicionar) {
            adicionarItemAoCarrinho(itemPendenteParaAdicionar.item, itemPendenteParaAdicionar.qtd);
            setItemPendenteParaAdicionar(null);
          }
        }}
        primeiroItemNome={itemPendenteParaAdicionar?.item?.descricao || itemPendenteParaAdicionar?.item?.nome || ""}
        onConfirmarCliente={handleConfirmarClienteCPF}
        onCadastrarNovo={(cpfInformado) => {
          setCpfPredefinidoCliente(cpfInformado);
          setModalClienteAberto(true);
        }}
      />

      {/* MODAL 6: COMPROVANTE DE IMPRESSÃO */}
      <ModalComprovanteVenda
        isOpen={modalComprovanteAberto}
        onClose={() => setModalComprovanteAberto(false)}
        venda={vendaParaComprovante}
      />
      {/* MODAL: CONFIRMAR LIMPAR VENDA */}
      <ModalConfirmacaoSistema
        isOpen={modalConfirmarLimparVenda}
        onClose={() => setModalConfirmarLimparVenda(false)}
        onConfirmar={executarLimpezaVenda}
        titulo="Limpar Venda Atual"
        mensagem="Deseja realmente limpar todos os itens e reiniciar a tela de venda?"
        textoConfirmar="Sim, Limpar Venda"
        textoCancelar="Cancelar"
        tipo="alerta"
      />
    </div>
  );
}
