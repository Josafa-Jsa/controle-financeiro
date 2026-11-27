// src/pages/Vendas/ModalCadastrarClientePDV.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { FaUserPlus, FaTimes, FaSearch, FaCheck, FaExclamationCircle } from "react-icons/fa";
import {
  formatarCPFouCNPJ,
  formatarTelefone,
  limparDocumento,
  salvarClienteNaBase,
} from "../../services/clientesService";
import "../../components/Visual Geral do Sistema/modal.css";

const ESTADO_INICIAL = {
  nome: "",
  cpf: "",
  dataNascimento: "",
  telefone: "",
  email: "",
  rg: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "Tangará da Serra",
  uf: "MT",
  observacoes: "",
};

export default function ModalCadastrarClientePDV({
  isOpen = false,
  onClose = () => {},
  onClienteSalvo = () => {},
  cpfPredefinido = "",
}) {
  const [formData, setFormData] = useState(ESTADO_INICIAL);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erros, setErros] = useState({});

  useEffect(() => {
    if (isOpen) {
      setFormData({
        ...ESTADO_INICIAL,
        cpf: cpfPredefinido ? formatarCPFouCNPJ(cpfPredefinido) : "",
      });
      setErros({});
    }
  }, [isOpen, cpfPredefinido]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (campo, valor) => {
    setFormData((prev) => ({ ...prev, [campo]: valor }));
    if (erros[campo]) {
      setErros((prev) => ({ ...prev, [campo]: null }));
    }
  };

  const handleCpfChange = (e) => {
    const formatado = formatarCPFouCNPJ(e.target.value);
    handleChange("cpf", formatado);
  };

  const handleTelefoneChange = (e) => {
    const formatado = formatarTelefone(e.target.value);
    handleChange("telefone", formatado);
  };

  const handleCepBlur = async () => {
    const cepLimpo = String(formData.cep || "").replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    try {
      setBuscandoCep(true);
      const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setFormData((prev) => ({
          ...prev,
          endereco: data.logradouro || prev.endereco,
          bairro: data.bairro || prev.bairro,
          cidade: data.localidade || prev.cidade,
          uf: data.uf || prev.uf,
        }));
        toast.info("Endereço preenchido automaticamente pelo CEP.");
      }
    } catch (e) {
      console.warn("Erro ao buscar ViaCEP:", e);
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const novosErros = {};

    // 1. Exigência: Nome Completo
    const nomeTrim = String(formData.nome || "").trim();
    if (!nomeTrim) {
      novosErros.nome = "Nome completo é obrigatório.";
    } else if (nomeTrim.split(/\s+/).length < 2) {
      novosErros.nome = "Informe o nome e pelo menos um sobrenome.";
    }

    // 2. Exigência: CPF
    const cpfLimpo = limparDocumento(formData.cpf);
    if (!cpfLimpo) {
      novosErros.cpf = "CPF é obrigatório.";
    } else if (cpfLimpo.length !== 11) {
      novosErros.cpf = "CPF deve conter 11 dígitos numéricos.";
    }

    // 3. Exigência: Data de Nascimento
    if (!formData.dataNascimento) {
      novosErros.dataNascimento = "Data de nascimento é obrigatória.";
    }

    // 4. Exigência: Número Celular
    const telLimpo = limparDocumento(formData.telefone);
    if (!telLimpo) {
      novosErros.telefone = "Número de celular é obrigatório.";
    } else if (telLimpo.length < 10) {
      novosErros.telefone = "Número de celular inválido (DDD + número).";
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      toast.warn("Por favor, preencha todos os campos obrigatórios destacados.");
      return;
    }

    const payloadCliente = {
      ...formData,
      nome: nomeTrim,
      razaoSocial: nomeTrim,
      documento: formatarCPFouCNPJ(cpfLimpo),
      cpf: formatarCPFouCNPJ(cpfLimpo),
      tipoPessoa: "PF",
      origem: "PDV - Vendas",
    };

    const salvo = salvarClienteNaBase(payloadCliente);
    if (salvo) {
      toast.success(`Cliente "${salvo.nome}" cadastrado com sucesso!`);
      onClienteSalvo(salvo);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "760px",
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
              <FaUserPlus style={{ color: "#38bdf8" }} /> Cadastrar Cliente
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
              Campos com <span style={{ color: "#ef4444", fontWeight: 700 }}>*</span> são obrigatórios para emissão e atendimento.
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
              padding: "4px 8px",
            }}
          >
            <FaTimes />
          </button>
        </div>

        {/* Formulário com Scroll */}
        <form onSubmit={handleSubmit} style={{ overflowY: "auto", flex: 1, paddingRight: "6px" }}>
          {/* Seção 1: Dados Pessoais Obrigatórios */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.6)",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "14px",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#38bdf8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              1. Identificação Principal (Obrigatórios)
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1.2fr", gap: "12px", marginTop: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Nome Completo <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ex: João da Silva Santos"
                  value={formData.nome}
                  onChange={(e) => handleChange("nome", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: `1px solid ${erros.nome ? "#ef4444" : "#334155"}`,
                    color: "#f8fafc",
                    padding: "0 10px",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                {erros.nome && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.nome}</span>}
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  CPF <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="000.000.000-00"
                  value={formData.cpf}
                  onChange={handleCpfChange}
                  maxLength={14}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: `1px solid ${erros.cpf ? "#ef4444" : "#334155"}`,
                    color: "#f8fafc",
                    padding: "0 10px",
                    fontSize: "13px",
                    fontFamily: "monospace",
                    boxSizing: "border-box",
                  }}
                />
                {erros.cpf && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.cpf}</span>}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Data de Nascimento <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="date"
                  value={formData.dataNascimento}
                  onChange={(e) => handleChange("dataNascimento", e.target.value)}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: `1px solid ${erros.dataNascimento ? "#ef4444" : "#334155"}`,
                    color: "#f8fafc",
                    padding: "0 10px",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                {erros.dataNascimento && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.dataNascimento}</span>}
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                  Número Celular (WhatsApp) <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={handleTelefoneChange}
                  maxLength={15}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: `1px solid ${erros.telefone ? "#ef4444" : "#334155"}`,
                    color: "#f8fafc",
                    padding: "0 10px",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                {erros.telefone && <span style={{ fontSize: "11px", color: "#ef4444" }}>{erros.telefone}</span>}
              </div>
            </div>
          </div>

          {/* Seção 2: Contato e Documentos Adicionais (Não obrigatórios) */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.6)",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "14px",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              2. Contato Adicional (Opcional)
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px", marginTop: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                  E-mail
                </label>
                <input
                  type="email"
                  placeholder="cliente@email.com"
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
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
                <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                  RG / Identidade
                </label>
                <input
                  type="text"
                  placeholder="Número do RG"
                  value={formData.rg}
                  onChange={(e) => handleChange("rg", e.target.value)}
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
          </div>

          {/* Seção 3: Endereço Completo */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.6)",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "14px",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#38bdf8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              3. Endereço Completo
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 2fr 0.8fr", gap: "10px", marginTop: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  CEP {buscandoCep && <span style={{ color: "#38bdf8", fontSize: "11px" }}>(Buscando...)</span>}
                </label>
                <input
                  type="text"
                  placeholder="00000-000"
                  value={formData.cep}
                  onChange={(e) => handleChange("cep", e.target.value)}
                  onBlur={handleCepBlur}
                  maxLength={9}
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
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  Logradouro / Rua / Avenida
                </label>
                <input
                  type="text"
                  placeholder="Ex: Rua das Flores"
                  value={formData.endereco}
                  onChange={(e) => handleChange("endereco", e.target.value)}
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
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  Número
                </label>
                <input
                  type="text"
                  placeholder="123"
                  value={formData.numero}
                  onChange={(e) => handleChange("numero", e.target.value)}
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

            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 0.6fr", gap: "10px", marginTop: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  Complemento
                </label>
                <input
                  type="text"
                  placeholder="Apto, Sala, Bloco..."
                  value={formData.complemento}
                  onChange={(e) => handleChange("complemento", e.target.value)}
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
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  Bairro
                </label>
                <input
                  type="text"
                  placeholder="Centro"
                  value={formData.bairro}
                  onChange={(e) => handleChange("bairro", e.target.value)}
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
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  Cidade
                </label>
                <input
                  type="text"
                  placeholder="Tangará da Serra"
                  value={formData.cidade}
                  onChange={(e) => handleChange("cidade", e.target.value)}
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
                <label style={{ display: "block", fontSize: "12px", color: "#cbd5e1", marginBottom: "4px" }}>
                  UF
                </label>
                <input
                  type="text"
                  placeholder="MT"
                  value={formData.uf}
                  maxLength={2}
                  onChange={(e) => handleChange("uf", e.target.value.toUpperCase())}
                  style={{
                    width: "100%",
                    height: "36px",
                    borderRadius: "6px",
                    background: "#1e293b",
                    border: "1px solid #334155",
                    color: "#f8fafc",
                    padding: "0 10px",
                    fontSize: "13px",
                    textAlign: "center",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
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
              <FaCheck /> Salvar Cliente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
