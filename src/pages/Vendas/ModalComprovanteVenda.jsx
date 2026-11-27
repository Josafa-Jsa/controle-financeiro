// src/pages/Vendas/ModalComprovanteVenda.jsx
import React, { useState, useEffect } from "react";
import { FaPrint, FaTimes, FaFileInvoiceDollar, FaReceipt, FaQrcode } from "react-icons/fa";
import { formatFrontendCurrency } from "../../utils/numberUtils";
import { gerarQRCodeParaDocumento } from "../../utils/qrCodeService";
import "../../components/Visual Geral do Sistema/modal.css";

function gerarHtmlComprovante(venda, qrCodeDataUrl = null) {
  if (!venda) return "";

  const isVenda = venda.tipo === "VENDA" || String(venda.numero || "").startsWith("VImp-") || String(venda.numero || "").startsWith("VD-");
  const tituloDocumento = isVenda ? "COMPROVANTE DE VENDA (PDV)" : "ORÇAMENTO COMERCIAL";

  let dataBR = venda.data || "";
  if (dataBR.includes("-")) {
    const p = dataBR.split("-");
    if (p.length === 3) dataBR = `${p[2]}/${p[1]}/${p[0]}`;
  }

  const itensHtml = (venda.itens || [])
    .map(
      (it, idx) => `
      <tr style="border-bottom: 1px dotted #888;">
        <td style="padding: 4px 2px; font-family: monospace;">${it.codigo || `ITEM-${idx + 1}`}</td>
        <td style="padding: 4px 2px;">
          ${it.descricao}
          ${it.tipoItem === "servico" ? '<span style="font-size: 10px; font-style: italic;"> (Serviço)</span>' : ""}
        </td>
        <td style="text-align: center; padding: 4px 2px;">${it.quantidade}</td>
        <td style="text-align: right; padding: 4px 2px;">${formatFrontendCurrency(it.valorUnitario)}</td>
        <td style="text-align: right; padding: 4px 2px; font-weight: bold;">
          ${formatFrontendCurrency(it.subtotal || it.quantidade * it.valorUnitario)}
        </td>
      </tr>
    `
    )
    .join("");

  return `
    <div style="font-family: 'Courier New', Courier, monospace; font-size: 12px; color: #000; line-height: 1.35; width: 100%; max-width: 480px; margin: 0 auto;">
      <!-- Cabeçalho -->
      <div style="text-align: center; border-bottom: 1px dashed #000; padding-bottom: 8px; margin-bottom: 8px;">
        <div style="font-size: 15px; font-weight: bold; letter-spacing: 0.5px;">JSA SOLUÇÕES TECNOLÓGICAS</div>
        <div style="font-size: 11px;">CNPJ: 00.000.000/0001-00</div>
        <div style="font-size: 11px;">Tangará da Serra - MT | Tel/WhatsApp: (65) 99999-9999</div>
        <div style="margin-top: 6px; font-size: 13px; font-weight: bold; text-transform: uppercase;">${tituloDocumento}</div>
        <div style="font-size: 12px; font-weight: bold; color: #000;">Código de Registro: ${venda.numero}</div>
        <div style="font-size: 11px;">Data: ${dataBR} ${venda.hora ? `às ${venda.hora}` : ""}</div>
      </div>

      <!-- Dados do Cliente -->
      <div style="border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 8px; font-size: 11.5px;">
        <div><strong>CLIENTE:</strong> ${venda.clienteNome || venda.cliente?.nome || "Consumidor Final"}</div>
        ${venda.cpf ? `<div><strong>CPF/DOC:</strong> ${venda.cpf}</div>` : ""}
        ${venda.cliente?.telefone ? `<div><strong>TEL:</strong> ${venda.cliente.telefone}</div>` : ""}
        ${venda.cliente?.endereco ? `<div><strong>END.:</strong> ${venda.cliente.endereco}, ${venda.cliente.numero || "S/N"} - ${venda.cliente.cidade || "Tangará da Serra"}/${venda.cliente.uf || "MT"}</div>` : ""}
      </div>

      <!-- Tabela de Itens -->
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px;">
        <thead>
          <tr style="border-bottom: 1px solid #000; text-transform: uppercase;">
            <th style="text-align: left; padding: 4px 2px; width: 15%;">CÓD</th>
            <th style="text-align: left; padding: 4px 2px;">DESCRIÇÃO</th>
            <th style="text-align: center; padding: 4px 2px; width: 10%;">QTD</th>
            <th style="text-align: right; padding: 4px 2px; width: 22%;">VL. UNIT</th>
            <th style="text-align: right; padding: 4px 2px; width: 22%;">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${itensHtml}
        </tbody>
      </table>

      <!-- Totais -->
      <div style="border-top: 1px dashed #000; padding-top: 6px; margin-bottom: 8px; font-size: 12px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
          <span>SUBTOTAL:</span>
          <span>${formatFrontendCurrency(venda.subtotal || venda.total)}</span>
        </div>
        ${
          Number(venda.desconto || 0) > 0
            ? `<div style="display: flex; justify-content: space-between; margin-bottom: 2px; color: #b91c1c;">
                <span>DESCONTO:</span>
                <span>- ${formatFrontendCurrency(venda.desconto)}</span>
              </div>`
            : ""
        }
        <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 6px 0; margin-top: 4px;">
          <span>TOTAL A PAGAR:</span>
          <span>${formatFrontendCurrency(venda.total)}</span>
        </div>
      </div>

      <!-- Pagamento e Informações -->
      <div style="font-size: 11px; margin-bottom: 10px;">
        <div><strong>FORMA DE PAGAMENTO:</strong> ${venda.formaPagamento || "PIX"}</div>
        <div><strong>ATENDENTE:</strong> ${venda.usuario || "Operador PDV"}</div>
        ${venda.observacoes ? `<div style="margin-top: 3px;"><strong>OBS:</strong> ${venda.observacoes}</div>` : ""}
        ${!isVenda ? '<div style="margin-top: 5px; font-style: italic; text-align: center;">* Este orçamento é válido por 15 dias a contar da data de emissão.</div>' : ""}
      </div>

      <!-- QR Code de Autenticação Digital -->
      ${
        qrCodeDataUrl
          ? `
        <div style="text-align: center; margin: 10px 0 6px;">
          <img src="${qrCodeDataUrl}" style="width: 80px; height: 80px; display: inline-block;" alt="QR Code Autenticação" />
          <div style="font-size: 8.5px; font-weight: bold; margin-top: 2px;">CÓDIGO DE REGISTRO: ${venda.numero}</div>
        </div>
      `
          : ""
      }

      <!-- Assinatura e Rodapé -->
      <div style="text-align: center; margin-top: 14px; border-top: 1px dashed #000; padding-top: 8px;">
        <div style="width: 70%; margin: 0 auto; border-bottom: 1px solid #000; height: 26px;"></div>
        <div style="font-size: 10.5px; margin-top: 3px;">Assinatura do Cliente</div>
        <div style="font-size: 10px; color: #555; margin-top: 6px;">Obrigado pela preferência! JSA Soluções Tecnológicas.</div>
      </div>
    </div>
  `;
}

export default function ModalComprovanteVenda({
  isOpen = false,
  onClose = () => {},
  venda = null,
}) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(null);

  useEffect(() => {
    let active = true;
    if (venda && venda.numero) {
      gerarQRCodeParaDocumento(
        {
          modulo: "vendas",
          tipo: "venda",
          id: venda.numero,
          numero: venda.numero,
          extra: {
            cliente: venda.clienteNome || venda.cliente?.nome || "Consumidor Final",
            cpf: venda.cpf || "",
            total: venda.total || 0,
            formaPagamento: venda.formaPagamento || "PIX",
            data: venda.data || "",
            hora: venda.hora || "",
          },
        },
        { width: 180, margin: 1 }
      )
        .then((res) => {
          if (active && res?.dataUrl) {
            setQrCodeDataUrl(res.dataUrl);
          }
        })
        .catch((err) => console.warn("Erro ao gerar QR Code de venda:", err));
    }
    return () => {
      active = false;
    };
  }, [venda?.numero]);

  if (!isOpen || !venda) return null;

  const isVenda = venda.tipo === "VENDA" || String(venda.numero || "").startsWith("VImp-") || String(venda.numero || "").startsWith("VD-");
  const tituloDocumento = isVenda ? "COMPROVANTE DE VENDA (PDV)" : "ORÇAMENTO COMERCIAL";
  const corDestaque = isVenda ? "#0284c7" : "#d97706";

  let dataBR = venda.data || "";
  if (dataBR.includes("-")) {
    const p = dataBR.split("-");
    if (p.length === 3) dataBR = `${p[2]}/${p[1]}/${p[0]}`;
  }

  // Impressão isolada e precisa que previne folhas em branco
  const handleImprimir = (formato = "cupom") => {
    try {
      const conteudoHtml = gerarHtmlComprovante(venda, qrCodeDataUrl);
      const isCupom = formato === "cupom";

      // Cria iframe oculto isolado
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "none";
      iframe.setAttribute("aria-hidden", "true");
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>${venda.numero || "Comprovante"} - JSA</title>
            <style>
              @page {
                size: ${isCupom ? "80mm auto" : "A4 portrait"};
                margin: ${isCupom ? "2mm 4mm" : "8mm 12mm"};
              }
              * {
                box-sizing: border-box;
                margin: 0;
                padding: 0;
              }
              html, body {
                width: 100% !important;
                height: auto !important;
                min-height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                color: #000000 !important;
                overflow: visible !important;
              }
              .ticket-container {
                width: 100% !important;
                max-width: ${isCupom ? "72mm" : "180mm"} !important;
                margin: 0 auto !important;
                padding: 2mm 0 !important;
                page-break-after: avoid !important;
                page-break-inside: avoid !important;
              }
              table {
                page-break-inside: avoid !important;
              }
              tr {
                page-break-inside: avoid !important;
              }
            </style>
          </head>
          <body>
            <div class="ticket-container">
              ${conteudoHtml}
            </div>
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 3000);
      }, 300);
    } catch (err) {
      console.error("Erro na impressão do comprovante:", err);
      window.print();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" style={{ zIndex: 100000 }}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "580px",
          width: "95%",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          background: "#0f172a",
          border: "1px solid #38bdf8",
          borderRadius: "12px",
          padding: "16px 20px",
          boxShadow: "0 20px 45px rgba(0,0,0,0.85)",
          color: "#f8fafc",
        }}
      >
        {/* Barra superior de ações */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingBottom: "12px",
            borderBottom: "1px solid #1e293b",
            marginBottom: "12px",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", color: corDestaque, fontWeight: 700, fontSize: "15px" }}>
            <FaFileInvoiceDollar /> {tituloDocumento} - {venda.numero}
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => handleImprimir("cupom")}
              title="Imprimir Cupom Térmico (80mm / 1 Página sem sobras)"
              style={{
                background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "7px 14px",
                fontSize: "12.5px",
                cursor: "pointer",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 8px rgba(2, 132, 199, 0.4)",
              }}
            >
              <FaReceipt /> Imprimir Cupom
            </button>

            <button
              type="button"
              onClick={() => handleImprimir("a4")}
              title="Imprimir em Folha A4 Completa"
              style={{
                background: "#1e293b",
                color: "#38bdf8",
                border: "1px solid #38bdf8",
                borderRadius: "6px",
                padding: "7px 12px",
                fontSize: "12.5px",
                cursor: "pointer",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <FaPrint /> Imprimir A4
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: "#1e293b",
                color: "#94a3b8",
                border: "1px solid #334155",
                borderRadius: "6px",
                padding: "7px 12px",
                fontSize: "12.5px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Fechar
            </button>
          </div>
        </div>

        {/* Visualizador do Cupom (Papel Físico em Alta Resolução) */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            background: "#ffffff",
            color: "#000000",
            borderRadius: "6px",
            padding: "18px 20px",
            boxShadow: "inset 0 2px 6px rgba(0,0,0,0.15)",
            fontFamily: "'Courier New', Courier, monospace",
          }}
        >
          {/* Cabeçalho da Empresa */}
          <div style={{ textAlign: "center", borderBottom: "1px dashed #000", paddingBottom: "10px", marginBottom: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800, letterSpacing: "0.5px" }}>
              JSA SOLUÇÕES TECNOLÓGICAS
            </h2>
            <div style={{ fontSize: "11px", color: "#333" }}>CNPJ: 00.000.000/0001-00</div>
            <div style={{ fontSize: "11px", color: "#333" }}>Tangará da Serra - MT | Tel/WhatsApp: (65) 99999-9999</div>
            <div style={{ marginTop: "6px", fontWeight: 800, fontSize: "13px", textTransform: "uppercase" }}>
              {tituloDocumento}
            </div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#000" }}>
              Código de Registro: {venda.numero}
            </div>
            <div style={{ fontSize: "11px", color: "#444" }}>
              Data: {dataBR} {venda.hora ? `às ${venda.hora}` : ""}
            </div>
          </div>

          {/* Dados do Cliente */}
          <div style={{ borderBottom: "1px dashed #000", paddingBottom: "8px", marginBottom: "8px", fontSize: "11.5px" }}>
            <div>
              <strong>CLIENTE:</strong> {venda.clienteNome || venda.cliente?.nome || "Consumidor Final"}
            </div>
            {venda.cpf && (
              <div>
                <strong>CPF/DOC:</strong> {venda.cpf}
              </div>
            )}
            {venda.cliente?.telefone && (
              <div>
                <strong>TEL:</strong> {venda.cliente.telefone}
              </div>
            )}
            {venda.cliente?.endereco && (
              <div>
                <strong>END.:</strong> {venda.cliente.endereco}, {venda.cliente.numero || "S/N"} - {venda.cliente.cidade || "Tangará da Serra"}/{venda.cliente.uf || "MT"}
              </div>
            )}
          </div>

          {/* Tabela de Itens */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", marginBottom: "10px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #000", textTransform: "uppercase" }}>
                <th style={{ textAlign: "left", padding: "4px 2px", width: "14%" }}>CÓD</th>
                <th style={{ textAlign: "left", padding: "4px 2px" }}>DESCRIÇÃO</th>
                <th style={{ textAlign: "center", padding: "4px 2px", width: "10%" }}>QTD</th>
                <th style={{ textAlign: "right", padding: "4px 2px", width: "20%" }}>VL. UNIT</th>
                <th style={{ textAlign: "right", padding: "4px 2px", width: "20%" }}>TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {Array.isArray(venda.itens) &&
                venda.itens.map((it, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px dotted #ccc" }}>
                    <td style={{ padding: "4px 2px", fontFamily: "monospace" }}>{it.codigo || `ITEM-${idx + 1}`}</td>
                    <td style={{ padding: "4px 2px" }}>
                      {it.descricao}
                      {it.tipoItem === "servico" && <span style={{ fontSize: "9px", fontStyle: "italic", marginLeft: "4px" }}>(Serviço)</span>}
                    </td>
                    <td style={{ textAlign: "center", padding: "4px 2px" }}>{it.quantidade}</td>
                    <td style={{ textAlign: "right", padding: "4px 2px" }}>{formatFrontendCurrency(it.valorUnitario)}</td>
                    <td style={{ textAlign: "right", padding: "4px 2px", fontWeight: 700 }}>
                      {formatFrontendCurrency(it.subtotal || it.quantidade * it.valorUnitario)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {/* Totais e Fechamento */}
          <div style={{ borderTop: "1px dashed #000", paddingTop: "8px", marginBottom: "10px", fontSize: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px" }}>
              <span>SUBTOTAL:</span>
              <span>{formatFrontendCurrency(venda.subtotal || venda.total)}</span>
            </div>
            {Number(venda.desconto || 0) > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px", color: "#b91c1c" }}>
                <span>DESCONTO:</span>
                <span>- {formatFrontendCurrency(venda.desconto)}</span>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "14px",
                fontWeight: 800,
                borderTop: "1px solid #000",
                borderBottom: "1px solid #000",
                padding: "6px 0",
                marginTop: "4px",
              }}
            >
              <span>TOTAL A PAGAR:</span>
              <span>{formatFrontendCurrency(venda.total)}</span>
            </div>
          </div>

          {/* Informações de Pagamento e Observações */}
          <div style={{ fontSize: "11px", marginBottom: "12px" }}>
            <div>
              <strong>FORMA DE PAGAMENTO:</strong> {venda.formaPagamento || "PIX"}
            </div>
            <div>
              <strong>ATENDENTE:</strong> {venda.usuario || "Operador PDV"}
            </div>
            {venda.observacoes && (
              <div style={{ marginTop: "4px" }}>
                <strong>OBS:</strong> {venda.observacoes}
              </div>
            )}
            {!isVenda && (
              <div style={{ marginTop: "6px", fontStyle: "italic", textAlign: "center" }}>
                * Este orçamento é válido por 15 dias a contar da data de emissão.
              </div>
            )}
          </div>

          {/* QR Code Oficial de Autenticação */}
          {qrCodeDataUrl && (
            <div style={{ textAlign: "center", margin: "14px 0 8px" }}>
              <img
                src={qrCodeDataUrl}
                alt="QR Code Autenticação"
                style={{ width: "84px", height: "84px", display: "inline-block" }}
              />
              <div style={{ fontSize: "9px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                CÓDIGO DE REGISTRO: {venda.numero}
              </div>
            </div>
          )}

          {/* Assinatura / Rodapé */}
          <div style={{ textAlign: "center", marginTop: "18px", borderTop: "1px dashed #000", paddingTop: "10px" }}>
            <div style={{ width: "65%", margin: "0 auto", borderBottom: "1px solid #000", height: "26px" }}></div>
            <div style={{ fontSize: "10.5px", marginTop: "4px" }}>Assinatura do Cliente</div>
            <div style={{ fontSize: "10px", color: "#666", marginTop: "6px" }}>
              Obrigado pela preferência! JSA Soluções Tecnológicas.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
