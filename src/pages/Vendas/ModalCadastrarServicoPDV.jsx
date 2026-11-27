// src/pages/Vendas/ModalCadastrarServicoPDV.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { FaTools, FaTimes, FaCheck } from "react-icons/fa";
import { salvarProduto, listarProdutos } from "../../services/estoqueService";
import "../../components/Visual Geral do Sistema/modal.css";

const ESTADO_INICIAL = {
  descricao: "",
  codigo: "",
  quantidade: "1",
  valorServico: "",
};

export default function ModalCadastrarServicoPDV({
  isOpen = false,
  onClose = () => {},
  onServicoSalvo = () => {},
}) {
  const [formData, setFormData] = useState(ESTADO_INICIAL);
  const [erros, setErros] = useState({});

  useEffect(() => {
    if (isOpen) {
      const lista = listarProdutos();
      const servicos = lista.filter((p) => p.tipoItem === "servico" || p.categoria === "Serviços");
      const nextId = servicos.length + 1;
      const codSugerido = `SRV-${String(nextId).padStart(3, "0")}`;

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

  const handleSubmit = (e) => {
    e.preventDefault();
    const novosErros = {};

    if (!formData.descricao.trim()) {
      novosErros.descricao = "A descrição do serviço é obrigatória.";
    }
    if (!formData.codigo.trim()) {
      novosErros.codigo = "O código do serviço é obrigatório.";
    }

    const valor = parseFloat(String(formData.valorServico).replace(",", ".")) || 0;
    if (valor <= 0) {
      novosErros.valorServico = "Informe um valor válido para o serviço.";
    }

    const qtd = Number(formData.quantidade);
    if (!Number.isFinite(qtd) || qtd < 1) {
      novosErros.quantidade = "Quantidade padrão deve ser no mínimo 1.";
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      toast.warn("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    const payloadServico = {
      codigo: formData.codigo.trim(),
      nome: formData.descricao.trim(),
      descricao: formData.descricao.trim(),
      quantidade: qtd,
      valorUnitario: valor,
      valorVenda: valor,
      valorCusto: 0,
      porcentagemLucro: 100,
      categoria: "Serviços",
      tipoItem: "servico",
      estoqueMinimo: 0,
    };

    const salvo = salvarProduto(payloadServico);
    if (salvo) {
      toast.success(`Serviço "${salvo.nome}" cadastrado com sucesso no Controle de Estoque!`);
      onServicoSalvo(salvo);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "600px",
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
              <FaTools style={{ color: "#38bdf8" }} /> Cadastrar Serviço
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
              O serviço também será registrado na base de dados do <strong>Controle de Estoque</strong>.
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
        <form onSubmit={handleSubmit} style={{ overflowY: "auto", flex: 1 }}>
          {/* Descrição do Serviço */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Descrição do Serviço <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <input
              type="text"
              placeholder="Ex: Formatação e Instalação de Sistema Operacional"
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

          {/* Código do Serviço & Quantidade */}
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                Código do Serviço <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: SRV-001"
                value={formData.codigo}
                onChange={(e) => setFormData((p) => ({ ...p, codigo: e.target.value }))}
                style={{
                  width: "100%",
                  height: "36px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: `1px solid ${erros.codigo ? "#ef4444" : "#334155"}`,
                  color: "#38bdf8",
                  padding: "0 10px",
                  fontSize: "13px",
                  fontFamily: "monospace",
                  fontWeight: 700,
                  boxSizing: "border-box",
                }}
              />
              {erros.codigo && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.codigo}</span>}
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                Quantidade Padrão
              </label>
              <input
                type="number"
                min="1"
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

          {/* Valor do Serviço */}
          <div style={{ marginBottom: "18px" }}>
            <label style={{ display: "block", fontSize: "12.5px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
              Valor do Serviço (R$) <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <div style={{ position: "relative" }}>
              <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#34d399", fontSize: "12px", fontWeight: 700 }}>
                R$
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.valorServico}
                onChange={(e) => setFormData((p) => ({ ...p, valorServico: e.target.value }))}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "6px",
                  background: "#1e293b",
                  border: `1px solid ${erros.valorServico ? "#ef4444" : "#34d399"}`,
                  color: "#34d399",
                  paddingLeft: "34px",
                  paddingRight: "10px",
                  fontSize: "15px",
                  fontWeight: 700,
                  boxSizing: "border-box",
                }}
              />
            </div>
            {erros.valorServico && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.valorServico}</span>}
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
                background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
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
                boxShadow: "0 4px 12px rgba(2, 132, 199, 0.3)",
              }}
            >
              <FaCheck /> Salvar Serviço
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
