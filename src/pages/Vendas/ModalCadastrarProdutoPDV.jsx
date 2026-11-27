// src/pages/Vendas/ModalCadastrarProdutoPDV.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { FaBoxOpen, FaTimes, FaCheck, FaPercentage, FaBarcode } from "react-icons/fa";
import { salvarProduto, listarProdutos } from "../../services/estoqueService";
import "../../components/Visual Geral do Sistema/modal.css";

const ESTADO_INICIAL = {
  descricao: "",
  codigo: "",
  quantidade: "1",
  dataVencimento: "",
  valorProduto: "", // Valor de Custo
  valorVenda: "", // Valor de Venda
  porcentagemLucro: "", // % de Lucro Calculada
  categoria: "Geral",
  estoqueMinimo: "1",
};

export default function ModalCadastrarProdutoPDV({
  isOpen = false,
  onClose = () => {},
  onProdutoSalvo = () => {},
}) {
  const [formData, setFormData] = useState(ESTADO_INICIAL);
  const [erros, setErros] = useState({});

  useEffect(() => {
    if (isOpen) {
      // Sugere código sequencial caso deseje
      const lista = listarProdutos();
      const nextId = lista.length + 1;
      const codSugerido = `PROD-${String(nextId).padStart(4, "0")}`;

      setFormData({
        ...ESTADO_INICIAL,
        codigo: codSugerido,
      });
      setErros({});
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

  // Cálculo de Lucro Automático
  const handleValorProdutoChange = (e) => {
    const custoStr = e.target.value;
    const custo = parseFloat(custoStr.replace(",", ".")) || 0;
    const venda = parseFloat(String(formData.valorVenda).replace(",", ".")) || 0;

    let lucroCalc = "";
    if (custo > 0 && venda > 0) {
      lucroCalc = (((venda - custo) / custo) * 100).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      valorProduto: custoStr,
      porcentagemLucro: lucroCalc !== "" ? lucroCalc : prev.porcentagemLucro,
    }));
  };

  const handleValorVendaChange = (e) => {
    const vendaStr = e.target.value;
    const venda = parseFloat(vendaStr.replace(",", ".")) || 0;
    const custo = parseFloat(String(formData.valorProduto).replace(",", ".")) || 0;

    let lucroCalc = "";
    if (custo > 0 && venda > 0) {
      lucroCalc = (((venda - custo) / custo) * 100).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      valorVenda: vendaStr,
      porcentagemLucro: lucroCalc,
    }));
  };

  const handlePorcentagemLucroChange = (e) => {
    const lucroStr = e.target.value;
    const lucro = parseFloat(lucroStr.replace(",", ".")) || 0;
    const custo = parseFloat(String(formData.valorProduto).replace(",", ".")) || 0;

    let vendaCalc = formData.valorVenda;
    if (custo > 0) {
      vendaCalc = (custo * (1 + lucro / 100)).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      porcentagemLucro: lucroStr,
      valorVenda: vendaCalc,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const novosErros = {};

    if (!formData.descricao.trim()) {
      novosErros.descricao = "A descrição do produto é obrigatória.";
    }
    if (!formData.codigo.trim()) {
      novosErros.codigo = "O código do produto é obrigatório.";
    }

    const qtd = Number(formData.quantidade);
    if (!Number.isFinite(qtd) || qtd < 0) {
      novosErros.quantidade = "Quantidade inválida.";
    }

    const custo = parseFloat(String(formData.valorProduto).replace(",", ".")) || 0;
    const venda = parseFloat(String(formData.valorVenda).replace(",", ".")) || 0;

    if (venda <= 0) {
      novosErros.valorVenda = "O valor da venda deve ser maior que zero.";
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      toast.warn("Verifique os campos obrigatórios.");
      return;
    }

    const payloadProduto = {
      codigo: formData.codigo.trim(),
      nome: formData.descricao.trim(),
      descricao: formData.descricao.trim(),
      quantidade: qtd,
      dataVencimento: formData.dataVencimento || "",
      valorCusto: custo,
      valorProduto: custo,
      valorVenda: venda,
      valorUnitario: venda, // O valor da venda é o que aparece no PDV e estoque
      porcentagemLucro: parseFloat(formData.porcentagemLucro) || 0,
      categoria: formData.categoria || "Geral",
      estoqueMinimo: Number(formData.estoqueMinimo) || 1,
      tipoItem: "produto",
    };

    const salvo = salvarProduto(payloadProduto);
    if (salvo) {
      toast.success(`Produto "${salvo.nome}" cadastrado com sucesso no Controle de Estoque!`);
      onProdutoSalvo(salvo);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "680px",
          width: "95%",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          background: "#0f172a",
          border: "1px solid #38bdf8",
          borderRadius: "12px",
          padding: "20px 24px",
          boxShadow: "0 20px 45px rgba(0,0,0,0.8)",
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
              <FaBoxOpen style={{ color: "#38bdf8" }} /> Cadastrar Produto
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
              O produto será registrado no <strong>Controle de Estoque</strong> e disponibilizado imediatamente para venda.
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

        {/* Formulário */}
        <form onSubmit={handleSubmit} style={{ overflowY: "auto", flex: 1, paddingRight: "4px" }}>
          {/* Linha 1: Descrição */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Descrição do Produto <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <input
              type="text"
              placeholder="Ex: Cabo de Rede Furukawa Cat6 1m"
              value={formData.descricao}
              onChange={(e) => setFormData((p) => ({ ...p, descricao: e.target.value }))}
              style={{
                width: "100%",
                height: "36px",
                borderRadius: "6px",
                background: "#1e293b",
                border: `1px solid ${erros.descricao ? "#ef4444" : "#334155"}`,
                color: "#f8fafc",
                padding: "0 10px",
                fontSize: "13px",
                boxSizing: "border-box",
              }}
            />
            {erros.descricao && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.descricao}</span>}
          </div>

          {/* Linha 2: Código do Produto & Quantidade */}
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                Código do Produto (Barras / SKU) <span style={{ color: "#ef4444" }}>*</span>
              </label>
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
                  type="text"
                  placeholder="Ex: 7891234567890"
                  value={formData.codigo}
                  onChange={(e) => setFormData((p) => ({ ...p, codigo: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: `1px solid ${erros.codigo ? "#ef4444" : "#334155"}`,
                    color: "#38bdf8",
                    paddingLeft: "32px",
                    paddingRight: "10px",
                    fontSize: "13px",
                    fontFamily: "monospace",
                    fontWeight: 700,
                    boxSizing: "border-box",
                  }}
                />
              </div>
              {erros.codigo && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.codigo}</span>}
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                Quantidade em Estoque <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="1"
                value={formData.quantidade}
                onChange={(e) => setFormData((p) => ({ ...p, quantidade: e.target.value }))}
                style={{
                  width: "100%",
                  height: "36px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: `1px solid ${erros.quantidade ? "#ef4444" : "#334155"}`,
                  color: "#f8fafc",
                  padding: "0 10px",
                  fontSize: "13px",
                  fontWeight: 600,
                  boxSizing: "border-box",
                }}
              />
              {erros.quantidade && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.quantidade}</span>}
            </div>
          </div>

          {/* Linha 3: Data de Vencimento (se houver) & Categoria */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px" }}>
                Data de Vencimento <span style={{ color: "#94a3b8", fontSize: "11px" }}>(Se houver)</span>
              </label>
              <input
                type="date"
                value={formData.dataVencimento}
                onChange={(e) => setFormData((p) => ({ ...p, dataVencimento: e.target.value }))}
                style={{
                  width: "100%",
                  height: "36px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  padding: "0 10px",
                  fontSize: "13px",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px" }}>
                Categoria
              </label>
              <input
                type="text"
                placeholder="Ex: Cabos, Roteadores, Periféricos"
                value={formData.categoria}
                onChange={(e) => setFormData((p) => ({ ...p, categoria: e.target.value }))}
                style={{
                  width: "100%",
                  height: "36px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  padding: "0 10px",
                  fontSize: "13px",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Box de Preços e Cálculo Automático de Lucro */}
          <div
            style={{
              background: "rgba(30, 41, 59, 0.7)",
              border: "1px solid #38bdf8",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "16px",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#38bdf8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              💰 Valores e Margem de Lucro Automática
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginTop: "10px" }}>
              {/* Valor do Produto (Custo) */}
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Valor do Produto (Custo)
                </label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", fontSize: "12px" }}>
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={formData.valorProduto}
                    onChange={handleValorProdutoChange}
                    style={{
                      width: "100%",
                      height: "36px",
                      borderRadius: "6px",
                      background: "#0f172a",
                      border: "1px solid #334155",
                      color: "#f87171",
                      paddingLeft: "32px",
                      paddingRight: "10px",
                      fontSize: "13px",
                      fontWeight: 700,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              {/* Valor da Venda (Preço final) */}
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Valor da Venda (PDV) <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#34d399", fontSize: "12px" }}>
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={formData.valorVenda}
                    onChange={handleValorVendaChange}
                    style={{
                      width: "100%",
                      height: "36px",
                      borderRadius: "6px",
                      background: "#0f172a",
                      border: `1px solid ${erros.valorVenda ? "#ef4444" : "#34d399"}`,
                      color: "#34d399",
                      paddingLeft: "32px",
                      paddingRight: "10px",
                      fontSize: "14px",
                      fontWeight: 700,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
                {erros.valorVenda && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.valorVenda}</span>}
              </div>

              {/* Porcentagem de Lucro (Cálculo Automático) */}
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Porcentagem de Lucro
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="0.0"
                    value={formData.porcentagemLucro}
                    onChange={handlePorcentagemLucroChange}
                    style={{
                      width: "100%",
                      height: "36px",
                      borderRadius: "6px",
                      background: "#0f172a",
                      border: "1px solid #38bdf8",
                      color: "#38bdf8",
                      paddingLeft: "10px",
                      paddingRight: "28px",
                      fontSize: "13px",
                      fontWeight: 700,
                      boxSizing: "border-box",
                    }}
                  />
                  <FaPercentage
                    style={{
                      position: "absolute",
                      right: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#38bdf8",
                      fontSize: "12px",
                    }}
                  />
                </div>
              </div>
            </div>
            <p style={{ margin: "8px 0 0", fontSize: "11.5px", color: "#94a3b8" }}>
              💡 <strong>Cálculo inteligente:</strong> Alterar o <em>Valor da Venda</em> recalcula o <em>% de Lucro</em> automaticamente, e alterar o <em>% de Lucro</em> recalcula o <em>Valor da Venda</em>.
            </p>
          </div>

          {/* Rodapé do Formulário */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "10px",
              paddingTop: "12px",
              borderTop: "1px solid #1e293b",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                background: "#1e293b",
                color: "#94a3b8",
                border: "1px solid #334155",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Cancelar
            </button>

            <button
              type="submit"
              style={{
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 20px",
                fontSize: "13px",
                cursor: "pointer",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
              }}
            >
              <FaCheck /> Salvar no Estoque
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
