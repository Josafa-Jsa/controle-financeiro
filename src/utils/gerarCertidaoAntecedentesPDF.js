// src/utils/gerarCertidaoAntecedentesPDF.js
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import brasaoImg from '../assets/brasao.png';
import { getUser } from '../auth/auth.js';

/**
 * Formata CPF para o padrão 000.000.000-00
 */
export function formatarCPF(v) {
  const digits = String(v || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

/**
 * Formata data para escrita formal por extenso em português (ex: "17 de Novembro de 2026")
 */
export function formatarDataPorExtenso(dataStr) {
  if (dataStr && typeof dataStr === 'string' && dataStr.toLowerCase().includes(' de ')) {
    return dataStr;
  }
  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  if (dataStr && typeof dataStr === 'string' && dataStr.includes('/')) {
    const parts = dataStr.split('/');
    if (parts.length === 3) {
      const dia = parseInt(parts[0], 10);
      const mesIdx = parseInt(parts[1], 10) - 1;
      const ano = parts[2];
      if (meses[mesIdx]) {
        return `${dia} de ${meses[mesIdx]} de ${ano}`;
      }
    }
  }
  if (dataStr && typeof dataStr === 'string' && dataStr.includes('-')) {
    const parts = dataStr.split('-');
    if (parts.length === 3) {
      const ano = parts[0];
      const mesIdx = parseInt(parts[1], 10) - 1;
      const dia = parseInt(parts[2], 10);
      if (meses[mesIdx]) {
        return `${dia} de ${meses[mesIdx]} de ${ano}`;
      }
    }
  }
  if (dataStr instanceof Date && !isNaN(dataStr)) {
    return `${dataStr.getDate()} de ${meses[dataStr.getMonth()]} de ${dataStr.getFullYear()}`;
  }
  return '17 de Novembro de 2026';
}

/**
 * Obtém o nome do usuário logado na sessão ou emissor informado
 */
export function obterNomeUsuarioConsulta(dados) {
  if (dados?.usuarioEmissor && String(dados.usuarioEmissor).trim()) {
    return String(dados.usuarioEmissor).trim();
  }
  if (dados?.usuario && String(dados.usuario).trim()) {
    return String(dados.usuario).trim();
  }
  if (dados?.operador && String(dados.operador).trim()) {
    return String(dados.operador).trim();
  }
  if (dados?.solicitante && String(dados.solicitante).trim()) {
    return String(dados.solicitante).trim();
  }
  try {
    const u = getUser();
    const nome = u?.nome || u?.nomeCompleto || u?.name || u?.username || u?.login;
    if (nome && String(nome).trim()) {
      return String(nome).trim();
    }
  } catch (_) {}
  return 'JSA Admin';
}

/**
 * Gera número de certidão e hash de validação únicos
 */
export function gerarDadosAutenticacaoCAC() {
  const ano = new Date().getFullYear();
  const numSeq = Math.floor(100000 + Math.random() * 900000);
  const numeroCertidao = `CAC-${ano}-${numSeq}`;
  
  const chars = '0123456789ABCDEF';
  let hash1 = '', hash2 = '', hash3 = '', hash4 = '';
  for (let i = 0; i < 4; i++) hash1 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) hash2 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) hash3 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) hash4 += chars[Math.floor(Math.random() * chars.length)];
  
  const hashControle = `${hash1}.${hash2}.${hash3}.${hash4}`.toUpperCase();
  return { numeroCertidao, hashControle };
}

/**
 * Gera o QR Code escaneável para o link oficial da Polícia Federal / Validação
 */
export async function gerarQRCodeAutenticacao(url) {
  try {
    return await QRCode.toDataURL(url, {
      margin: 2,
      width: 640,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.error('Erro ao gerar QR Code da certidão:', err);
    return null;
  }
}

/**
 * Constrói o HTML oficial da Certidão de Antecedentes Criminais
 * Suporta tanto situação "NADA CONSTA" quanto "CONSTA REGISTRO CRIMINAL / EXECUÇÃO DA PENA (TJMT)"
 */
export async function construirHTMLCertidao(dados) {
  const agora = new Date();
  const dataEmissao = dados.dataEmissao || agora.toLocaleDateString('pt-BR');
  const horaEmissao = dados.horaEmissao || agora.toLocaleTimeString('pt-BR');
  
  // Validade de 90 dias
  const dataValidadeDate = new Date(agora);
  dataValidadeDate.setDate(dataValidadeDate.getDate() + 90);
  const dataValidade = dados.dataValidade || dataValidadeDate.toLocaleDateString('pt-BR');

  const consta =
    dados.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ||
    dados.statusCriminal === 'CONSTA' ||
    Boolean(dados.constaAntecedentes);

  const urlValidacao = `https://servicos.pf.gov.br/epol-sinic-publico/validar?numero=${encodeURIComponent(dados.numeroCertidao)}&data=${encodeURIComponent(dataEmissao)}`;
  const qrCodeDataUrl = await gerarQRCodeAutenticacao(urlValidacao);

  const dataExtenso = dados.dataEmissaoExtenso || (dados.dataEmissao ? formatarDataPorExtenso(dados.dataEmissao) : '17 de Novembro de 2026');
  const nomeUsuario = obterNomeUsuarioConsulta(dados);
  const textoDireito = `Documento emitido em ${dataExtenso}, por ${nomeUsuario}`;

  return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Certidão de Antecedentes Criminais - ${dados.numeroCertidao}</title>
      <style>
        @page {
          size: A4;
          margin: 12mm 18mm;
        }
        body {
          font-family: 'Times New Roman', Times, serif, Arial;
          color: #111827;
          line-height: 1.45;
          margin: 0;
          padding: 0;
          background: #ffffff;
        }
        .cert-container {
          max-width: 760px;
          margin: 0 auto;
          border: 1px solid #d1d5db;
          padding: 24px 34px;
          box-sizing: border-box;
          position: relative;
        }
        .header {
          text-align: center;
          margin-bottom: 18px;
          border-bottom: 2px solid ${consta ? '#dc2626' : '#1e3a8a'};
          padding-bottom: 14px;
        }
        .brasao {
          width: 70px;
          height: auto;
          margin-bottom: 8px;
        }
        .header h1 {
          font-size: 14.5px;
          font-weight: 700;
          text-transform: uppercase;
          margin: 2px 0;
          letter-spacing: 0.5px;
          color: #0f172a;
        }
        .header h2 {
          font-size: 12.5px;
          font-weight: 600;
          text-transform: uppercase;
          margin: 2px 0;
          color: ${consta ? '#b91c1c' : '#1e3a8a'};
        }
        .header h3 {
          font-size: 11px;
          font-weight: 500;
          margin: 2px 0;
          color: #475569;
        }
        .titulo-certidao {
          text-align: center;
          margin: 16px 0 12px;
        }
        .titulo-certidao h4 {
          font-size: ${consta ? '16px' : '17px'};
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: ${consta ? '#b91c1c' : '#0f172a'};
          margin: 0 0 4px 0;
        }
        .titulo-certidao .num-doc {
          font-size: 12.5px;
          font-weight: 700;
          color: ${consta ? '#dc2626' : '#1e3a8a'};
          font-family: Arial, sans-serif;
        }
        .corpo-texto {
          font-size: 13.5px;
          text-align: justify;
          margin: 16px 0;
          line-height: 1.6;
          text-indent: 30px;
        }
        .alerta-consta {
          background: #fef2f2;
          border-left: 4px solid #ef4444;
          padding: 10px 14px;
          border-radius: 4px;
          text-indent: 0;
        }
        .destaque-negativo {
          font-weight: 800;
          text-decoration: underline;
        }
        .destaque-positivo {
          color: #b91c1c;
          font-weight: 800;
          text-decoration: underline;
        }
        .dados-titular {
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-left: 4px solid ${consta ? '#dc2626' : '#1e3a8a'};
          border-radius: 4px;
          padding: 12px 16px;
          margin: 14px 0;
          font-family: Arial, sans-serif;
          font-size: 12px;
          line-height: 1.55;
        }
        .dados-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 5px 16px;
        }
        .dados-item strong {
          color: #0f172a;
        }

        /* QUADRO DE APONTAMENTOS JUDICIAIS */
        .quadro-apontamento {
          margin: 14px 0;
          border: 1.5px solid #dc2626;
          background: #fef2f2;
          border-radius: 6px;
          padding: 12px 16px;
          font-family: Arial, sans-serif;
        }
        .quadro-apontamento-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1.5px solid #f87171;
          padding-bottom: 6px;
          margin-bottom: 8px;
        }
        .quadro-apontamento-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px 14px;
          font-size: 11.5px;
          line-height: 1.45;
          color: #1f2937;
        }

        .base-legal {
          font-size: 10.5px;
          color: #475569;
          text-align: justify;
          margin: 16px 0 12px;
          line-height: 1.45;
          border-top: 1px dashed #cbd5e1;
          padding-top: 10px;
        }
        .rodape-autenticidade {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 10px 16px;
          margin-top: 18px;
          font-family: Arial, sans-serif;
        }
        .autenticidade-info {
          font-size: 11px;
          color: #334155;
          line-height: 1.45;
        }
        .autenticidade-info strong {
          color: #0f172a;
        }
        .hash-code {
          font-family: monospace;
          font-size: 12px;
          font-weight: 700;
          color: ${consta ? '#b91c1c' : '#1e3a8a'};
          letter-spacing: 1px;
        }
        .qrcode-container {
          text-align: center;
          padding-left: 12px;
        }
        .qrcode-container img {
          width: 82px;
          height: 82px;
          display: block;
        }
        .qrcode-label {
          font-size: 8.5px;
          color: #64748b;
          margin-top: 3px;
        }
        .rodape-institucional-fixo {
          margin-top: 22px;
          padding-top: 10px;
          border-top: 1px solid #cbd5e1;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: Arial, sans-serif;
          font-size: 9.5px;
          color: #64748b;
        }
        .rodape-institucional-esq {
          font-weight: 500;
          color: #64748b;
        }
        .rodape-institucional-dir {
          font-weight: 500;
          text-align: right;
          color: #64748b;
        }
        @media print {
          body { background: transparent; }
          .cert-container { border: none; padding: 0; }
          .rodape-institucional-fixo {
            position: fixed;
            bottom: 5mm;
            left: 18mm;
            right: 18mm;
            margin-top: 0;
          }
        }
      </style>
    </head>
    <body>
      <div class="cert-container">
        <!-- CABEÇALHO OFICIAL GOV.BR / POLÍCIA FEDERAL / PODER JUDICIÁRIO -->
        <div class="header">
          <img src="${brasaoImg}" class="brasao" alt="Brasão da República">
          <h1>República Federativa do Brasil</h1>
          <h2>Ministério da Justiça e Segurança Pública</h2>
          <h3>Departamento de Polícia Federal • Diretoria de Tecnologia da Informação • SINIC</h3>
          <h3>Integração com o Banco Nacional do Poder Judiciário (CNJ / TJMT)</h3>
        </div>

        <!-- TÍTULO DA CERTIDÃO -->
        <div class="titulo-certidao">
          <h4>${consta ? 'Certidão de Antecedentes Criminais com Apontamento Judicial' : 'Certidão de Antecedentes Criminais'}</h4>
          <div class="num-doc">
            Nº ${dados.numeroCertidao} ${consta ? '• [ SITUAÇÃO: APONTAMENTO CRIMINAL POSITIVO ]' : ''}
          </div>
        </div>

        <!-- TEXTO CERTIFICADOR -->
        ${
          consta
            ? `
          <div class="corpo-texto alerta-consta">
            Certifica-se que, após pesquisa realizada no <strong>Sistema Nacional de Informações Criminais - SINIC</strong> do Departamento de Polícia Federal e no <strong>Banco Nacional do Poder Judiciário (CNJ / TJMT)</strong>, até a presente data e hora, <span class="destaque-positivo">CONSTA REGISTRO CRIMINAL / EXECUÇÃO DA PENA ATIVA</span> contra a pessoa abaixo qualificada:
          </div>
        `
            : `
          <div class="corpo-texto">
            Certifica-se que, após pesquisa realizada no <strong>Sistema Nacional de Informações Criminais - SINIC</strong> do Departamento de Polícia Federal e no <strong>Banco Nacional do Poder Judiciário (CNJ)</strong>, até a presente data e hora, <span class="destaque-negativo">NÃO CONSTA</span> registro de condenação criminal transitada em julgado nem mandado de prisão pendente de cumprimento contra a pessoa abaixo qualificada:
          </div>
        `
        }

        <!-- DADOS COMPLETOS DO TITULAR -->
        <div class="dados-titular">
          <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 6px; text-transform: uppercase;">
            ${dados.nome || 'NÃO INFORMADO'}
          </div>
          <div class="dados-grid">
            <div class="dados-item"><strong>CPF:</strong> ${formatarCPF(dados.cpf) || 'Não informado'}</div>
            <div class="dados-item"><strong>Data de Nascimento:</strong> ${dados.dataNascimento || 'Não informada'}</div>
            <div class="dados-item"><strong>Nacionalidade:</strong> ${dados.nacionalidade || 'Brasileira'}</div>
            <div class="dados-item"><strong>Naturalidade:</strong> ${dados.municipioNascimento ? `${dados.municipioNascimento} - ${dados.ufNascimento || ''}` : (dados.ufNascimento || 'Brasil')}</div>
            <div class="dados-item" style="grid-column: span 2;"><strong>Filiação Materna:</strong> ${dados.nomeMae || (dados.temMae === false ? 'Não declarada' : 'Não informada')}</div>
            ${dados.nomePai ? `<div class="dados-item" style="grid-column: span 2;"><strong>Filiação Paterna:</strong> ${dados.nomePai}</div>` : ''}
            ${dados.documentoNumero ? `<div class="dados-item" style="grid-column: span 2;"><strong>Documento:</strong> ${dados.documentoTipo || 'RG'} nº ${dados.documentoNumero} ${dados.documentoOrgao ? `(${dados.documentoOrgao})` : ''}</div>` : ''}
          </div>
        </div>

        <!-- QUADRO DE APONTAMENTOS JUDICIAIS / EXECUÇÃO DA PENA (SE CONSTA) -->
        ${
          consta
            ? `
          <div class="quadro-apontamento">
            <div class="quadro-apontamento-header">
              <span style="font-size: 12px; font-weight: 800; color: #991b1b; text-transform: uppercase; letter-spacing: 0.5px;">
                🚨 Apontamento Judicial • Execução Penal / TJMT
              </span>
              <span style="background: #dc2626; color: #ffffff; padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 800;">
                STATUS: CONSTA
              </span>
            </div>
            <div class="quadro-apontamento-grid">
              <div><strong>Nº do Processo:</strong> <span style="font-family: monospace; font-weight: 700; color: #991b1b;">${dados.processo || '2000124-05.2026.8.11.0050'}</span></div>
              <div><strong>Classe Processual:</strong> ${dados.classeProcessual || 'Execução da Pena'}</div>
              <div style="grid-column: span 2;"><strong>Órgão Judicial / Comarca:</strong> ${dados.orgaoJudicial || dados.tribunal || 'CAMPO NOVO DO PARECIS - SEGUNDA VARA CRIMINAL E CÍVEL - TJMT'}</div>
              <div><strong>Motivo / Situação:</strong> ${dados.motivo || 'Concessão de regime semiaberto com condições'}</div>
              <div><strong>Alvará de Soltura:</strong> <span style="font-family: monospace;">${dados.alvaraSoltura || '2000124-05.2026.8.11.0050.05.0001-00'}</span></div>
              <div><strong>Mandado / Flagrante:</strong> <span style="font-family: monospace;">${dados.mandadoFlagrante || '1003240-70.2025.8.11.0050.01.0002-08'}</span></div>
              <div><strong>RJI (Registro Judiciário):</strong> <span style="font-family: monospace;">${dados.rji || '256793123-58'}</span></div>
              ${
                dados.detalhes
                  ? `
                <div style="grid-column: span 2; margin-top: 4px; padding-top: 6px; border-top: 1px dashed #fca5a5; font-size: 11px; color: #7f1d1d;">
                  <strong>Síntese / Decisão:</strong> ${dados.detalhes}
                </div>
              `
                  : ''
              }
            </div>
          </div>
        `
            : ''
        }

        <!-- BASE LEGAL E VALIDADE -->
        <div class="base-legal">
          ${
            consta
              ? `Certidão emitida para fins de conformidade e integridade em conformidade com o art. 5º da CF/88, com integração unificada entre o SINIC (DPF/MJSP), Banco Nacional de Medidas Penais e Prisões (BNMP/CNJ) e Tribunal de Justiça do Estado de Mato Grosso (TJMT). Documento válido por 90 (noventa) dias a contar da expedição.`
              : `Certidão expedida gratuitamente com base no art. 5º, inciso XXXIV, alínea "b" da Constituição Federal de 1988 e na Lei nº 12.037/2009. A presente certidão é <strong>válida por 90 (noventa) dias</strong> a contar da data de sua expedição e restringe-se exclusivamente aos registros do SINIC da Polícia Federal no âmbito federal.`
          }
        </div>

        <!-- QUADRO DE AUTENTICIDADE E QR CODE -->
        <div class="rodape-autenticidade">
          <div class="autenticidade-info">
            <div><strong>Data e Hora da Expedição:</strong> ${dataEmissao} às ${horaEmissao}</div>
            <div><strong>Validade Legal da Certidão:</strong> ${dataValidade}</div>
            <div style="margin-top: 4px;">
              <strong>Código de Controle da Certidão (Hash):</strong><br>
              <span class="hash-code">${dados.hashControle}</span>
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 5px;">
              Verificação oficial da autenticidade disponível em:<br>
              <span style="color: ${consta ? '#b91c1c' : '#1e3a8a'}; font-weight: 600;">https://servicos.pf.gov.br/epol-sinic-publico/</span>
            </div>
          </div>

          <div class="qrcode-container">
            ${qrCodeDataUrl ? `<img src="${qrCodeDataUrl}" alt="QR Code de Validação">` : ''}
            <div class="qrcode-label">${consta ? 'Validação Judicial/PF' : 'Validação SINIC'}</div>
          </div>
        </div>

        <!-- RODAPÉ INSTITUCIONAL JSA (EM TODAS AS PÁGINAS) -->
        <div class="rodape-institucional-fixo">
          <div class="rodape-institucional-esq">
            Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.
          </div>
          <div class="rodape-institucional-dir">
            ${textoDireito}
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Imprime a certidão abrindo a caixa de diálogo de impressão oficial
 */
export async function imprimirCertidaoAntecedentes(dados) {
  const html = await construirHTMLCertidao(dados);
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Bloqueador de popups impediu a abertura da impressão.');
  }

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 500);
}

/**
 * Gera um arquivo PDF (Blob) da Certidão de Antecedentes Criminais pronto para upload/anexo
 */
export async function gerarCertidaoAntecedentesPDFBlob(dados) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const agora = new Date();
  const dataEmissao = dados.dataEmissao || agora.toLocaleDateString('pt-BR');
  const horaEmissao = dados.horaEmissao || agora.toLocaleTimeString('pt-BR');
  
  const dataValidadeDate = new Date(agora);
  dataValidadeDate.setDate(dataValidadeDate.getDate() + 90);
  const dataValidade = dados.dataValidade || dataValidadeDate.toLocaleDateString('pt-BR');

  const consta =
    dados.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ||
    dados.statusCriminal === 'CONSTA' ||
    Boolean(dados.constaAntecedentes);

  const urlValidacao = `https://servicos.pf.gov.br/epol-sinic-publico/validar?numero=${encodeURIComponent(dados.numeroCertidao)}&data=${encodeURIComponent(dataEmissao)}`;
  const qrCodeDataUrl = await gerarQRCodeAutenticacao(urlValidacao);

  // Margens
  const marginX = 20;
  let cursorY = 16;

  // Imagem Brasão
  try {
    doc.addImage(brasaoImg, 'PNG', 96, cursorY, 18, 18);
    cursorY += 21;
  } catch (_) {
    cursorY += 4;
  }

  // Cabeçalho
  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('REPÚBLICA FEDERATIVA DO BRASIL', 105, cursorY, { align: 'center' });
  cursorY += 4.5;

  doc.setFontSize(9.5);
  doc.setTextColor(consta ? 185 : 30, consta ? 28 : 58, consta ? 28 : 138);
  doc.text('MINISTÉRIO DA JUSTIÇA E SEGURANÇA PÚBLICA', 105, cursorY, { align: 'center' });
  cursorY += 4;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('DEPARTAMENTO DE POLÍCIA FEDERAL • SISTEMA SINIC', 105, cursorY, { align: 'center' });
  cursorY += 3.8;
  doc.text('INTEGRAÇÃO COM O PODER JUDICIÁRIO • BNMP / CNJ / TJMT', 105, cursorY, { align: 'center' });
  cursorY += 6;

  // Linha separadora
  doc.setDrawColor(consta ? 220 : 30, consta ? 38 : 58, consta ? 38 : 138);
  doc.setLineWidth(0.6);
  doc.line(marginX, cursorY, 190, cursorY);
  cursorY += 6;

  // Título da Certidão
  doc.setFont('times', 'bold');
  doc.setFontSize(consta ? 12 : 13);
  doc.setTextColor(consta ? 185 : 15, consta ? 28 : 23, consta ? 28 : 42);
  doc.text(
    consta ? 'CERTIDÃO DE ANTECEDENTES CRIMINAIS COM APONTAMENTO JUDICIAL' : 'CERTIDÃO DE ANTECEDENTES CRIMINAIS',
    105,
    cursorY,
    { align: 'center' }
  );
  cursorY += 5;

  doc.setFontSize(9.5);
  doc.setTextColor(consta ? 220 : 30, consta ? 38 : 58, consta ? 38 : 138);
  doc.text(
    `Nº ${dados.numeroCertidao} ${consta ? '• [ SITUAÇÃO: CONSTA REGISTRO CRIMINAL ]' : ''}`,
    105,
    cursorY,
    { align: 'center' }
  );
  cursorY += 7;

  // Texto declaratório
  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  const textoCorpo = consta
    ? `Certifica-se que, após pesquisa realizada no Sistema Nacional de Informações Criminais - SINIC do Departamento de Polícia Federal e no Banco Nacional do Poder Judiciário (CNJ / TJMT), até a presente data e hora, CONSTA registro criminal / execução de pena condenatória contra a pessoa abaixo qualificada:`
    : `Certifica-se que, após pesquisa realizada no Sistema Nacional de Informações Criminais - SINIC do Departamento de Polícia Federal e no Banco Nacional do Poder Judiciário (CNJ), até a presente data e hora, NÃO CONSTA registro de condenação criminal transitada em julgado nem mandado de prisão pendente de cumprimento contra a pessoa abaixo qualificada:`;
  
  const splitCorpo = doc.splitTextToSize(textoCorpo, 170);
  doc.text(splitCorpo, marginX, cursorY);
  cursorY += splitCorpo.length * 4.5 + 4;

  // Caixa de Dados do Titular
  const titularHeight = 36;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, cursorY, 170, titularHeight, 2, 2, 'FD');

  // Borda lateral
  doc.setFillColor(consta ? 185 : 30, consta ? 28 : 58, consta ? 28 : 138);
  doc.rect(marginX, cursorY, 2.5, titularHeight, 'F');

  let boxY = cursorY + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text((dados.nome || 'NÃO INFORMADO').toUpperCase(), marginX + 6, boxY);
  boxY += 5.5;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('CPF:', marginX + 6, boxY);
  doc.setFont('helvetica', 'normal');
  doc.text(formatarCPF(dados.cpf) || 'Não informado', marginX + 20, boxY);

  doc.setFont('helvetica', 'bold');
  doc.text('Data Nasc.:', marginX + 85, boxY);
  doc.setFont('helvetica', 'normal');
  doc.text(dados.dataNascimento || 'Não informada', marginX + 107, boxY);
  boxY += 5;

  doc.setFont('helvetica', 'bold');
  doc.text('Nacionalidade:', marginX + 6, boxY);
  doc.setFont('helvetica', 'normal');
  doc.text(dados.nacionalidade || 'Brasileira', marginX + 31, boxY);

  doc.setFont('helvetica', 'bold');
  doc.text('Naturalidade:', marginX + 85, boxY);
  doc.setFont('helvetica', 'normal');
  doc.text(dados.municipioNascimento ? `${dados.municipioNascimento} - ${dados.ufNascimento || ''}` : (dados.ufNascimento || 'Brasil'), marginX + 108, boxY);
  boxY += 5;

  doc.setFont('helvetica', 'bold');
  doc.text('Mãe:', marginX + 6, boxY);
  doc.setFont('helvetica', 'normal');
  doc.text(dados.nomeMae || (dados.temMae === false ? 'Não declarada' : 'Não informada'), marginX + 20, boxY);

  if (dados.nomePai) {
    doc.setFont('helvetica', 'bold');
    doc.text('Pai:', marginX + 95, boxY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.nomePai, marginX + 105, boxY);
  }
  boxY += 5;

  if (dados.documentoNumero) {
    doc.setFont('helvetica', 'bold');
    doc.text('Documento:', marginX + 6, boxY);
    doc.setFont('helvetica', 'normal');
    doc.text(`${dados.documentoTipo || 'RG'} nº ${dados.documentoNumero} ${dados.documentoOrgao ? `(${dados.documentoOrgao})` : ''}`, marginX + 27, boxY);
  }

  cursorY += titularHeight + 4;

  // SE CONSTA: Caixa de Apontamento Judicial / Alvará de Soltura / Execução Penal
  if (consta) {
    const apontHeight = 36;
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(marginX, cursorY, 170, apontHeight, 2, 2, 'FD');

    // Faixa vermelha lateral
    doc.setFillColor(220, 38, 38);
    doc.rect(marginX, cursorY, 2.5, apontHeight, 'F');

    let aY = cursorY + 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(185, 28, 28);
    doc.text('APONTAMENTO JUDICIAL • TRIBUNAL DE JUSTIÇA DO ESTADO DE MATO GROSSO (TJMT)', marginX + 6, aY);
    aY += 5;

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Processo:', marginX + 6, aY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(185, 28, 28);
    doc.text(dados.processo || '2000124-05.2026.8.11.0050', marginX + 23, aY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Classe:', marginX + 85, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.classeProcessual || 'Execução da Pena', marginX + 100, aY);
    aY += 4.5;

    doc.setFont('helvetica', 'bold');
    doc.text('Órgão Judicial:', marginX + 6, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.orgaoJudicial || 'CAMPO NOVO DO PARECIS - SEGUNDA VARA CRIMINAL E CÍVEL', marginX + 31, aY);
    aY += 4.5;

    doc.setFont('helvetica', 'bold');
    doc.text('Motivo:', marginX + 6, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.motivo || 'Concessão de regime semiaberto com condições', marginX + 20, aY);
    aY += 4.5;

    doc.setFont('helvetica', 'bold');
    doc.text('Alvará Soltura:', marginX + 6, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.alvaraSoltura || '2000124-05.2026.8.11.0050.05.0001-00', marginX + 31, aY);

    doc.setFont('helvetica', 'bold');
    doc.text('RJI:', marginX + 105, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(dados.rji || '256793123-58', marginX + 115, aY);
    aY += 4.5;

    doc.setFont('helvetica', 'bold');
    doc.text('Mandado/Flagr.:', marginX + 6, aY);
    doc.setFont('helvetica', 'normal');
    doc.text(`${dados.mandadoFlagrante || '1003240-70.2025.8.11.0050.01.0002-08'} (${dados.dataMandado || '29/09/2025'})`, marginX + 33, aY);

    cursorY += apontHeight + 4;
  }

  // Base Legal
  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const textoLegal = consta
    ? `Certidão expedida com base na verificação integrada do Sistema Nacional de Informações Criminais - SINIC (DPF/MJSP), Banco Nacional de Medidas Penais e Prisões (BNMP/CNJ) e Tribunal de Justiça do Estado de Mato Grosso (TJMT). Válida por 90 dias a contar de sua expedição.`
    : `Certidão expedida gratuitamente com base no art. 5º, inciso XXXIV, alínea "b" da Constituição Federal de 1988 e na Lei nº 12.037/2009. A presente certidão é válida por 90 (noventa) dias a contar da data de sua expedição e restringe-se exclusivamente aos registros do SINIC da Polícia Federal no âmbito federal.`;
  const splitLegal = doc.splitTextToSize(textoLegal, 170);
  doc.text(splitLegal, marginX, cursorY);
  cursorY += splitLegal.length * 3.8 + 6;

  // Quadro de Autenticidade
  const authHeight = 32;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, cursorY, 170, authHeight, 2, 2, 'FD');

  let authY = cursorY + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('Data e Hora da Expedição:', marginX + 5, authY);
  doc.setFont('helvetica', 'normal');
  doc.text(`${dataEmissao} às ${horaEmissao}`, marginX + 46, authY);

  if (consta) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text('• SITUAÇÃO: CONSTA REGISTRO CRIMINAL', marginX + 85, authY);
  }
  authY += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Validade Legal da Certidão:', marginX + 5, authY);
  doc.setFont('helvetica', 'normal');
  doc.text(dataValidade, marginX + 46, authY);
  authY += 5;

  doc.setFont('helvetica', 'bold');
  doc.text('Código de Controle da Certidão (Hash):', marginX + 5, authY);
  authY += 4;
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(consta ? 185 : 30, consta ? 28 : 58, consta ? 28 : 138);
  doc.text(dados.hashControle, marginX + 5, authY);
  authY += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Verificação oficial em: https://servicos.pf.gov.br/epol-sinic-publico/', marginX + 5, authY);

  // QR Code no canto direito
  if (qrCodeDataUrl) {
    try {
      doc.addImage(qrCodeDataUrl, 'PNG', 163, cursorY + 3, 22, 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(consta ? 'Validação TJ/PF' : 'Validação SINIC', 174, cursorY + 28, { align: 'center' });
    } catch (_) {}
  }

  // Rodapé Institucional em Todas as Páginas
  const totalPages = doc.internal.getNumberOfPages();
  const dataExtenso = dados.dataEmissaoExtenso || (dados.dataEmissao ? formatarDataPorExtenso(dados.dataEmissao) : '17 de Novembro de 2026');
  const nomeUsuario = obterNomeUsuarioConsulta(dados);
  const textoDireito = `Documento emitido em ${dataExtenso}, por ${nomeUsuario}`;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Linha sutil separadora antes do rodapé institucional
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, 297 - 9.5, 210 - marginX, 297 - 9.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);

    // Lado esquerdo: Copyright
    doc.text(
      'Copyright © 2026 JSA Soluções Tecnológicas. All rights reserved.',
      marginX,
      297 - 5.5
    );

    // Lado direito: Documento emitido em...
    doc.text(
      textoDireito,
      210 - marginX,
      297 - 5.5,
      { align: 'right' }
    );
  }

  // Gera Blob e File
  const pdfBlob = doc.output('blob');
  const nomeLimpo = (dados.nome || 'candidato').replace(/[^a-zA-Z0-9]/g, '_');
  const sufixoStatus = consta ? '_CONSTA_REGISTRO' : '';
  const nomeArquivo = `Certidao_Antecedentes_Criminais_${nomeLimpo}${sufixoStatus}.pdf`;
  const pdfFile = new File([pdfBlob], nomeArquivo, { type: 'application/pdf' });

  return { pdfBlob, pdfFile, nomeArquivo, doc };
}
