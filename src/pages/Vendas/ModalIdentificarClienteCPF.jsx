// src/pages/Vendas/ModalIdentificarClienteCPF.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import {
  FaIdCard,
  FaTimes,
  FaSearch,
  FaCheck,
  FaUserPlus,
  FaGlobe,
  FaTools,
  FaUserCheck,
  FaInfoCircle,
} from "react-icons/fa";
import { formatarCPFouCNPJ, limparDocumento } from "../../services/clientesService";
import { obterResumoClienteCompleto } from "../../services/vendasService";
import "../../components/Visual Geral do Sistema/modal.css";

export default function ModalIdentificarClienteCPF({
  isOpen = false,
  onClose = () => {},
  onConfirmarCliente = () => {},
  onCadastrarNovo = () => {},
  primeiroItemNome = "",
}) {
  const [cpf, setCpf] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [resultadoBusca, setResultadoBusca] = useState(null); // { cliente, contratosInternet, ordensServico }
  const [buscaRealizada, setBuscaRealizada] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCpf("");
      setResultadoBusca(null);
      setBuscaRealizada(false);
      setBuscando(false);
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

  const handleCpfChange = (e) => {
    const formatado = formatarCPFouCNPJ(e.target.value);
    setCpf(formatado);

    const digitos = limparDocumento(formatado);
    if (digitos.length === 11) {
      executarBusca(digitos);
    } else {
      setResultadoBusca(null);
      setBuscaRealizada(false);
    }
  };

  const executarBusca = (docLimpo) => {
    setBuscando(true);
    try {
      const resumo = obterResumoClienteCompleto(docLimpo);
      setResultadoBusca(resumo);
      setBuscaRealizada(true);

      if (resumo.cliente) {
        toast.info(`Cliente localizado: ${resumo.cliente.nome}`);
      }
    } catch (e) {
      console.warn("Erro ao buscar resumo cliente:", e);
    } finally {
      setBuscando(false);
    }
  };

  const handleConfirmarComClienteEncontrado = () => {
    if (resultadoBusca?.cliente) {
      onConfirmarCliente({
        ...resultadoBusca.cliente,
        cpf: formatarCPFouCNPJ(cpf),
      });
      onClose();
    }
  };

  const handleContinuarApenasComCPF = () => {
    const digitos = limparDocumento(cpf);
    if (digitos.length < 11) {
      toast.warn("Informe os 11 dígitos do CPF para continuar.");
      return;
    }

    onConfirmarCliente({
      nome: `Cliente (CPF: ${formatarCPFouCNPJ(digitos)})`,
      cpf: formatarCPFouCNPJ(digitos),
      documento: formatarCPFouCNPJ(digitos),
      apenasCpf: true,
    });
    onClose();
  };

  const handleVendaSemCpf = () => {
    onConfirmarCliente({
      nome: "Consumidor Final",
      cpf: "",
      documento: "",
      apenasCpf: false,
    });
    onClose();
  };

  const clienteEncontrado = resultadoBusca?.cliente;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "620px",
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
              <FaIdCard style={{ color: "#38bdf8" }} /> Identificação do Cliente
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
              {primeiroItemNome ? (
                <>
                  Iniciando venda com o item: <strong style={{ color: "#38bdf8" }}>{primeiroItemNome}</strong>
                </>
              ) : (
                "Informe o CPF para consulta rápida cadastral no sistema."
              )}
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

        {/* Input de CPF */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px", fontWeight: 600 }}>
            Digite o CPF do Cliente:
          </label>
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ position: "relative", flex: 1 }}>
              <FaIdCard
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748b",
                }}
              />
              <input
                type="text"
                autoFocus
                placeholder="000.000.000-00"
                value={cpf}
                onChange={handleCpfChange}
                maxLength={14}
                style={{
                  width: "100%",
                  height: "44px",
                  borderRadius: "8px",
                  background: "#1e293b",
                  border: "1.5px solid #38bdf8",
                  color: "#38bdf8",
                  paddingLeft: "38px",
                  paddingRight: "12px",
                  fontSize: "17px",
                  fontFamily: "monospace",
                  fontWeight: 700,
                  letterSpacing: "1px",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => executarBusca(limparDocumento(cpf))}
              style={{
                background: "#0284c7",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "0 18px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <FaSearch /> Buscar
            </button>
          </div>
        </div>

        {/* Feedback da Busca */}
        <div style={{ flex: 1, overflowY: "auto", marginBottom: "16px" }}>
          {buscaRealizada && clienteEncontrado && (
            <div
              style={{
                background: "rgba(16, 185, 129, 0.1)",
                border: "1.5px solid #10b981",
                borderRadius: "10px",
                padding: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#34d399", fontWeight: 700, fontSize: "14px", marginBottom: "10px" }}>
                <FaUserCheck /> Cliente Localizado no Sistema!
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px" }}>
                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px" }}>Nome Completo</span>
                  <strong style={{ color: "#f8fafc" }}>{clienteEncontrado.nome}</strong>
                </div>

                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px" }}>Telefone / WhatsApp</span>
                  <span style={{ color: "#f8fafc" }}>{clienteEncontrado.telefone || "Não informado"}</span>
                </div>

                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px" }}>CPF / Documento</span>
                  <span style={{ color: "#f8fafc", fontFamily: "monospace" }}>{clienteEncontrado.documento}</span>
                </div>

                <div>
                  <span style={{ color: "#94a3b8", display: "block", fontSize: "11px" }}>Cidade / Endereço</span>
                  <span style={{ color: "#f8fafc" }}>
                    {clienteEncontrado.endereco ? `${clienteEncontrado.endereco}, ${clienteEncontrado.numero || "S/N"}` : clienteEncontrado.cidade || "Tangará da Serra"}
                  </span>
                </div>
              </div>

              {/* Informações vinculadas (Contratos Internet e OS) */}
              {(resultadoBusca?.contratosInternet?.length > 0 || resultadoBusca?.ordensServico?.length > 0) && (
                <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px dashed rgba(255,255,255,0.15)", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {resultadoBusca.contratosInternet.length > 0 && (
                    <span
                      style={{
                        background: "rgba(56, 189, 248, 0.2)",
                        color: "#38bdf8",
                        border: "1px solid rgba(56, 189, 248, 0.4)",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "11.5px",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <FaGlobe /> {resultadoBusca.contratosInternet.length} Contrato(s) de Internet
                    </span>
                  )}

                  {resultadoBusca.ordensServico.length > 0 && (
                    <span
                      style={{
                        background: "rgba(234, 179, 8, 0.2)",
                        color: "#facc15",
                        border: "1px solid rgba(234, 179, 8, 0.4)",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "11.5px",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <FaTools /> {resultadoBusca.ordensServico.length} Ordem(ns) de Serviço
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {buscaRealizada && !clienteEncontrado && (
            <div
              style={{
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid #ef4444",
                borderRadius: "10px",
                padding: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#f87171", fontWeight: 700, fontSize: "14px", marginBottom: "6px" }}>
                <FaInfoCircle /> Cliente Não Cadastrado na Base
              </div>
              <p style={{ margin: 0, fontSize: "12.5px", color: "#cbd5e1", lineHeight: 1.5 }}>
                Nenhum cadastro completo encontrado para o CPF <strong style={{ color: "#38bdf8" }}>{cpf}</strong>.
              </p>
              <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                Você pode <strong>prosseguir deixando somente o CPF aparente</strong> na venda ou <strong>cadastrar todos os dados do cliente</strong> agora.
              </p>
            </div>
          )}

          {!buscaRealizada && (
            <div
              style={{
                background: "rgba(30, 41, 59, 0.4)",
                border: "1px dashed #334155",
                borderRadius: "8px",
                padding: "20px",
                textAlign: "center",
                color: "#94a3b8",
                fontSize: "12.5px",
              }}
            >
              💡 Digite os 11 dígitos do CPF para busca instantânea ou clique em <em>Venda sem CPF</em> se o cliente não quiser informar documento.
            </div>
          )}
        </div>

        {/* Rodapé e Botões de Ação */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "14px",
            borderTop: "1px solid #1e293b",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <button
            type="button"
            onClick={handleVendaSemCpf}
            style={{
              background: "#1e293b",
              color: "#94a3b8",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "9px 14px",
              fontSize: "12.5px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Venda sem CPF (Consumidor Final)
          </button>

          <div style={{ display: "flex", gap: "10px" }}>
            {buscaRealizada && !clienteEncontrado && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCadastrarNovo(limparDocumento(cpf));
                  }}
                  style={{
                    background: "rgba(56, 189, 248, 0.15)",
                    color: "#38bdf8",
                    border: "1px solid #38bdf8",
                    borderRadius: "6px",
                    padding: "9px 14px",
                    fontSize: "12.5px",
                    cursor: "pointer",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <FaUserPlus /> Cadastrar Cliente Completo
                </button>

                <button
                  type="button"
                  onClick={handleContinuarApenasComCPF}
                  style={{
                    background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "6px",
                    padding: "9px 16px",
                    fontSize: "12.5px",
                    cursor: "pointer",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <FaCheck /> Continuar com CPF Aparente
                </button>
              </>
            )}

            {buscaRealizada && clienteEncontrado && (
              <button
                type="button"
                onClick={handleConfirmarComClienteEncontrado}
                style={{
                  background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "9px 20px",
                  fontSize: "13px",
                  cursor: "pointer",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
                }}
              >
                <FaCheck /> Confirmar Cliente Selecionado
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
