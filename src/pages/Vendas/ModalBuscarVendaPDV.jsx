// src/pages/Vendas/ModalBuscarVendaPDV.jsx
import React, { useState, useEffect, useMemo } from "react";
import { toast } from "react-toastify";
import {
  FaSearch,
  FaTimes,
  FaPrint,
  FaShoppingBag,
  FaFileInvoiceDollar,
  FaTrash,
  FaExchangeAlt,
  FaCalendarAlt,
  FaUser,
} from "react-icons/fa";
import { buscarVendas, listarVendas, excluirVenda } from "../../services/vendasService";
import { formatFrontendCurrency } from "../../utils/numberUtils";
import ModalPortal from "../../components/Visual Geral do Sistema/ModalPortal";
import ModalConfirmacaoSistema from "../../components/Visual Geral do Sistema/ModalConfirmacaoSistema";
import "../../components/Visual Geral do Sistema/modal.css";

export default function ModalBuscarVendaPDV({
  isOpen = false,
  onClose = () => {},
  onVisualizarComprovante = () => {},
  onCarregarVendaNoPDV = () => {},
}) {
  const [termoNumero, setTermoNumero] = useState("");
  const [termoData, setTermoData] = useState("");
  const [termoCliente, setTermoCliente] = useState("");
  const [vendas, setVendas] = useState([]);
  const [modalConfirmacaoExcluir, setModalConfirmacaoExcluir] = useState({ isOpen: false, venda: null });

  const carregarDados = () => {
    const lista = buscarVendas({
      numero: termoNumero,
      data: termoData,
      nomeCliente: termoCliente,
    });
    setVendas(lista);
  };

  useEffect(() => {
    if (isOpen) {
      setTermoNumero("");
      setTermoData("");
      setTermoCliente("");
      setVendas(listarVendas());
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

    const handleExcluir = (e, venda) => {
    e.stopPropagation();
    setModalConfirmacaoExcluir({ isOpen: true, venda });
  };

  const handleConfirmarExclusaoVenda = () => {
    if (modalConfirmacaoExcluir.venda) {
      excluirVenda(modalConfirmacaoExcluir.venda.id);
      carregarDados();
    }
    setModalConfirmacaoExcluir({ isOpen: false, venda: null });
  };

  const limparFiltros = () => {
    setTermoNumero("");
    setTermoData("");
    setTermoCliente("");
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "880px",
          width: "95%",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          background: "#0f172a",
          border: "1px solid #38bdf8",
          borderRadius: "12px",
          padding: "20px 24px",
          boxShadow: "0 20px 45px rgba(0,0,0,0.85)",
          color: "#f8fafc",
        }}
      >
        {/* Cabeçalho */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid #1e293b",
            paddingBottom: "12px",
            marginBottom: "16px",
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: "18px",
                color: "#f8fafc",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <FaSearch style={{ color: "#38bdf8" }} /> Buscar Venda ou Orçamento
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
              Localize vendas finalizadas (VImp-) ou orçamentos salvos (VOc-) por número, data ou cliente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#94a3b8",
              fontSize: "18px",
              cursor: "pointer",
            }}
          >
            <FaTimes />
          </button>
        </div>

        {/* Barra de Filtros: Número, Data e Nome do Cliente */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.4fr 1fr 1.6fr auto",
            gap: "10px",
            marginBottom: "14px",
            background: "rgba(15, 23, 42, 0.7)",
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid #1e293b",
          }}
        >
          {/* Filtro por Número */}
          <div>
            <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Número da Venda ou Orçamento:
            </label>
            <div style={{ position: "relative" }}>
              <FaFileInvoiceDollar
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748b",
                  fontSize: "12px",
                }}
              />
              <input
                type="text"
                placeholder="Ex: VImp-0000001 ou VOc-1"
                value={termoNumero}
                onChange={(e) => setTermoNumero(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    carregarDados();
                  }
                }}
                style={{
                  width: "100%",
                  height: "34px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  paddingLeft: "30px",
                  paddingRight: "8px",
                  fontSize: "12.5px",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Filtro por Data */}
          <div>
            <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Data de Emissão:
            </label>
            <div style={{ position: "relative" }}>
              <input
                type="date"
                value={termoData}
                onChange={(e) => setTermoData(e.target.value)}
                style={{
                  width: "100%",
                  height: "34px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  padding: "0 8px",
                  fontSize: "12.5px",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Filtro por Nome do Cliente */}
          <div>
            <label style={{ display: "block", fontSize: "11.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Nome do Cliente:
            </label>
            <div style={{ position: "relative" }}>
              <FaUser
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748b",
                  fontSize: "12px",
                }}
              />
              <input
                type="text"
                placeholder="Ex: João da Silva..."
                value={termoCliente}
                onChange={(e) => setTermoCliente(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    carregarDados();
                  }
                }}
                style={{
                  width: "100%",
                  height: "34px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  paddingLeft: "30px",
                  paddingRight: "8px",
                  fontSize: "12.5px",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Botões Pesquisar e Limpar Filtros */}
          <div style={{ display: "flex", alignItems: "flex-end", gap: "6px" }}>
            <button
              type="button"
              onClick={carregarDados}
              className="prevencao-btn-pesquisar"
              style={{ height: "34px", padding: "0 14px", fontSize: "12px" }}
              title="Executar pesquisa (ou pressione Enter)"
            >
              🔍 PESQUISAR
            </button>
            <button
              type="button"
              onClick={limparFiltros}
              className="prevencao-filter-clear-btn"
              style={{ height: "34px", padding: "0 10px", fontSize: "12px" }}
              title="Limpar filtros"
            >
              🧹 Limpar
            </button>
          </div>
        </div>

        {/* Tabela de Resultados */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            border: "1px solid #1e293b",
            borderRadius: "8px",
            background: "#0b0f19",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
            <thead>
              <tr style={{ background: "#111827", color: "#94a3b8", borderBottom: "1px solid #1e293b" }}>
                <th style={{ padding: "8px 12px", textAlign: "left", width: "130px" }}>Número</th>
                <th style={{ padding: "8px 12px", textAlign: "center", width: "95px" }}>Tipo</th>
                <th style={{ padding: "8px 12px", textAlign: "center", width: "130px" }}>Data / Hora</th>
                <th style={{ padding: "8px 12px", textAlign: "left" }}>Cliente</th>
                <th style={{ padding: "8px 12px", textAlign: "center", width: "70px" }}>Itens</th>
                <th style={{ padding: "8px 12px", textAlign: "right", width: "110px" }}>Total</th>
                <th style={{ padding: "8px 12px", textAlign: "center", width: "135px" }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {vendas.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: "35px 10px", textAlign: "center", color: "#64748b", fontStyle: "italic" }}>
                    Nenhuma venda ou orçamento encontrado com os filtros informados.
                  </td>
                </tr>
              ) : (
                vendas.map((v) => {
                  const isVenda = v.tipo === "VENDA" || String(v.numero).startsWith("VImp-");
                  let dataFormatada = v.data || "";
                  if (dataFormatada.includes("-")) {
                    const p = dataFormatada.split("-");
                    if (p.length === 3) dataFormatada = `${p[2]}/${p[1]}/${p[0]}`;
                  }

                  return (
                    <tr
                      key={v.id}
                      style={{
                        borderBottom: "1px solid #1e293b",
                        transition: "background 0.15s ease",
                      }}
                    >
                      {/* Número */}
                      <td style={{ padding: "8px 12px", fontFamily: "monospace", fontWeight: 700, color: isVenda ? "#38bdf8" : "#fbbf24" }}>
                        {v.numero}
                      </td>

                      {/* Tipo */}
                      <td style={{ padding: "8px 12px", textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: "11px",
                            padding: "2px 8px",
                            borderRadius: "4px",
                            fontWeight: 700,
                            background: isVenda ? "rgba(16, 185, 129, 0.15)" : "rgba(245, 158, 11, 0.15)",
                            color: isVenda ? "#34d399" : "#fbbf24",
                            border: `1px solid ${isVenda ? "rgba(16, 185, 129, 0.3)" : "rgba(245, 158, 11, 0.3)"}`,
                          }}
                        >
                          {isVenda ? "VENDA" : "ORÇAMENTO"}
                        </span>
                      </td>

                      {/* Data / Hora */}
                      <td style={{ padding: "8px 12px", textAlign: "center", color: "#cbd5e1", whiteSpace: "nowrap" }}>
                        {dataFormatada} {v.hora ? <span style={{ color: "#64748b", fontSize: "11px" }}>{v.hora}</span> : ""}
                      </td>

                      {/* Cliente */}
                      <td style={{ padding: "8px 12px", color: "#f8fafc" }}>
                        <div style={{ fontWeight: 600 }}>{v.clienteNome || v.cliente?.nome || "Consumidor Final"}</div>
                        {v.cpf && <span style={{ fontSize: "11px", color: "#94a3b8", fontFamily: "monospace" }}>CPF: {v.cpf}</span>}
                      </td>

                      {/* Qtd Itens */}
                      <td style={{ padding: "8px 12px", textAlign: "center", color: "#cbd5e1" }}>
                        {Array.isArray(v.itens) ? v.itens.length : 0}
                      </td>

                      {/* Total */}
                      <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 700, color: "#34d399", whiteSpace: "nowrap" }}>
                        {formatFrontendCurrency(v.total || 0)}
                      </td>

                      {/* Ações */}
                      <td style={{ padding: "8px 12px", textAlign: "center" }}>
                        <div style={{ display: "flex", gap: "6px", justifyContent: "center" }}>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onVisualizarComprovante(v);
                            }}
                            title="Imprimir / Visualizar Comprovante"
                            style={{
                              background: "#0284c7",
                              color: "#ffffff",
                              border: "none",
                              borderRadius: "4px",
                              padding: "5px 8px",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <FaPrint size={11} /> Imprimir
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onCarregarVendaNoPDV(v);
                            }}
                            title="Carregar itens no PDV"
                            style={{
                              background: "#1e293b",
                              color: "#38bdf8",
                              border: "1px solid #334155",
                              borderRadius: "4px",
                              padding: "5px 8px",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <FaExchangeAlt size={10} /> Carregar
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleExcluir(e, v)}
                            title="Excluir Registro"
                            style={{
                              background: "rgba(239, 68, 68, 0.15)",
                              color: "#f87171",
                              border: "1px solid rgba(239, 68, 68, 0.3)",
                              borderRadius: "4px",
                              padding: "5px 6px",
                              fontSize: "11px",
                              cursor: "pointer",
                            }}
                          >
                            <FaTrash size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "12px",
            borderTop: "1px solid #1e293b",
            marginTop: "12px",
          }}
        >
          <span style={{ fontSize: "12px", color: "#94a3b8" }}>
            Total encontrado: <strong style={{ color: "#38bdf8" }}>{vendas.length}</strong> registro(s)
          </span>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: "#1e293b",
              color: "#f8fafc",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "7px 18px",
              fontSize: "12.5px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>

    {/* Modal de Confirmação do Sistema */}
    <ModalConfirmacaoSistema
      isOpen={modalConfirmacaoExcluir.isOpen}
      onClose={() => setModalConfirmacaoExcluir({ isOpen: false, venda: null })}
      onConfirmar={handleConfirmarExclusaoVenda}
      titulo="Excluir Venda / Orçamento"
      mensagem={`Deseja realmente excluir o registro "${modalConfirmacaoExcluir.venda?.numero || ''}"? Esta ação não poderá ser desfeita.`}
      textoConfirmar="Sim, Excluir"
      textoCancelar="Cancelar"
      tipo="perigo"
    />
  </ModalPortal>
);
}
