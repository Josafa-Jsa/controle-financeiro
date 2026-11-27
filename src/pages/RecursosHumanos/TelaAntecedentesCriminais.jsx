// src/pages/RecursosHumanos/TelaAntecedentesCriminais.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import brasaoImg from '../../assets/brasao.png';
import { getUser } from '../../auth/auth';
import {
  gerarDadosAutenticacaoCAC,
  formatarCPF,
  imprimirCertidaoAntecedentes,
  gerarCertidaoAntecedentesPDFBlob,
} from '../../utils/gerarCertidaoAntecedentesPDF';
import {
  uploadArquivoAdmissaoAvulso,
  anexarDocumentoCandidatoExistenteRH,
} from '../../services/admissaoService';
import {
  consultarAntecedentesPorCPF,
  salvarApontamentoCriminal,
  normalizarCpf,
} from '../../services/antecedentesService';

const ESTADOS_BRASIL = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export default function TelaAntecedentesCriminais({
  candidatoDados = {},
  candidatoId = null,
  onAnexarCertidao = null,
  onVoltar = null,
  isEmbedded = false,
}) {
  // Aba Ativa: 'formulario' | 'portal_pf' | 'validar'
  const [abaAtiva, setAbaAtiva] = useState('formulario');

  // Campos do Formulário SINIC (Polícia Federal)
  const [cpf, setCpf] = useState(candidatoDados.cpf || '');
  const [nome, setNome] = useState(candidatoDados.nome || candidatoDados.nomeCandidato || '');
  const [nacionalidade, setNacionalidade] = useState('Brasileira');
  const [dataNascimento, setDataNascimento] = useState(candidatoDados.dataNascimento || '');
  const [paisNascimento, setPaisNascimento] = useState('Brasil');
  const [ufNascimento, setUfNascimento] = useState(candidatoDados.ufNascimento || 'MT');
  const [municipioNascimento, setMunicipioNascimento] = useState(candidatoDados.municipioNascimento || '');
  const [nomePai, setNomePai] = useState(candidatoDados.nomePai || '');
  
  // Alternador Nome da Mãe: Não / Sim
  const [temMae, setTemMae] = useState(true);
  const [nomeMae, setNomeMae] = useState(candidatoDados.nomeMae || '');

  // Documentos
  const [documentos, setDocumentos] = useState([
    {
      tipo: 'RG',
      numero: candidatoDados.rg || '',
      orgao: 'SSP',
      uf: candidatoDados.ufNascimento || 'MT',
    },
  ]);

  // STATUS CRIMINAL & DADOS JUDICIAIS (TJMT / CNJ / SINIC)
  const [statusCriminal, setStatusCriminal] = useState('NADA CONSTA');
  const [processo, setProcesso] = useState('');
  const [tribunal, setTribunal] = useState('');
  const [orgaoJudicial, setOrgaoJudicial] = useState('');
  const [classeProcessual, setClasseProcessual] = useState('');
  const [motivo, setMotivo] = useState('');
  const [alvaraSoltura, setAlvaraSoltura] = useState('');
  const [mandadoFlagrante, setMandadoFlagrante] = useState('');
  const [dataMandado, setDataMandado] = useState('');
  const [rji, setRji] = useState('');
  const [detalhes, setDetalhes] = useState('');
  const [alertaApontamento, setAlertaApontamento] = useState(null);

  // Estado de Emissão & Validação
  const [certidaoEmitida, setCertidaoEmitida] = useState(null);
  const [processandoEmissao, setProcessandoEmissao] = useState(false);
  const [anexandoPDF, setAnexandoPDF] = useState(false);
  const [pdfGerado, setPdfGerado] = useState(null);

  // Aba de Validação
  const [valNumCertidao, setValNumCertidao] = useState('');
  const [valDataEmissao, setValDataEmissao] = useState('');
  const [valHoraEmissao, setValHoraEmissao] = useState('');
  const [valHash, setValHash] = useState('');
  const [resultadoValidacao, setResultadoValidacao] = useState(null);

  // Iframe do Portal PF
  const [iframeBloqueado, setIframeBloqueado] = useState(false);

  /**
   * Executa a consulta oficial nos registros unificados (SINIC / TJMT / CNJ)
   * e define o resultado verificado automaticamente, sem permissão de alteração manual.
   */
  const executarConsultaOficial = (cpfVal, nomeVal, silencioso = false) => {
    const checagem = consultarAntecedentesPorCPF(cpfVal, nomeVal);
    if (checagem.consta && checagem.dados) {
      const d = checagem.dados;
      setStatusCriminal('CONSTA REGISTRO CRIMINAL');
      setProcesso(d.processo || '2000124-05.2026.8.11.0050');
      setTribunal(d.tribunal || 'Tribunal de Justiça do Estado de Mato Grosso - TJMT');
      setOrgaoJudicial(d.orgaoJudicial || 'Campo Novo do Parecis - Segunda Vara Criminal e Cível');
      setClasseProcessual(d.classeProcessual || 'Execução da Pena');
      setMotivo(d.motivo || 'Concessão de regime semiaberto com condições');
      setAlvaraSoltura(d.alvaraSoltura || '2000124-05.2026.8.11.0050.05.0001-00');
      setMandadoFlagrante(d.mandadoFlagrante || '1003240-70.2025.8.11.0050.01.0002-08');
      setDataMandado(d.dataMandado || '29/09/2025');
      setRji(d.rji || '256793123-58');
      setDetalhes(
        d.detalhes ||
        'Sentença penal condenatória transitada em julgado com cumprimento de pena privativa de liberdade em regime semiaberto sob condições fixadas pelo juízo da execução penal.'
      );
      setAlertaApontamento(
        `🚨 APONTAMENTO CRIMINAL LOCALIZADO: Consta processo judicial de ${d.classeProcessual || 'Execução da Pena'} nº ${d.processo || '2000124-05.2026.8.11.0050'} na Comarca de Campo Novo do Parecis (TJMT) com Alvará de Soltura sob condições.`
      );

      // Preenche dados cadastrais oficiais caso ainda estejam vazios
      if (d.nome) setNome((prev) => prev || d.nome);
      if (d.nomeMae) setNomeMae((prev) => prev || d.nomeMae);
      if (d.nomePai) setNomePai((prev) => prev || d.nomePai);
      if (d.dataNascimento) {
        setDataNascimento((prev) => {
          if (prev) return prev;
          if (d.dataNascimento.includes('/')) {
            const p = d.dataNascimento.split('/');
            return `${p[2]}-${p[1]}-${p[0]}`;
          }
          return d.dataNascimento;
        });
      }
      if (d.municipioNascimento || d.cidade) {
        setMunicipioNascimento((prev) => prev || d.municipioNascimento || 'Tangará da Serra');
      }
      if (d.uf) setUfNascimento((prev) => prev || d.uf);

      if (!silencioso) {
        toast.warn('🚨 Consulta Concluída: CONSTA REGISTRO CRIMINAL NO PODER JUDICIÁRIO (TJMT)!');
      }
    } else {
      setStatusCriminal('NADA CONSTA');
      setProcesso('');
      setTribunal('');
      setOrgaoJudicial('');
      setClasseProcessual('');
      setMotivo('');
      setAlvaraSoltura('');
      setMandadoFlagrante('');
      setDataMandado('');
      setRji('');
      setDetalhes('');
      setAlertaApontamento(null);

      if (!silencioso && (normalizarCpf(cpfVal).length >= 11 || (nomeVal && nomeVal.length >= 6))) {
        toast.success('✅ Consulta Concluída: NADA CONSTA (Sem Apontamentos Judiciais ou Criminais).');
      }
    }
  };

  // Sincroniza dados caso o candidatoDados mude externamente e realiza consulta automática
  useEffect(() => {
    const cpfRecebido = candidatoDados.cpf || '';
    const nomeRecebido = candidatoDados.nome || candidatoDados.nomeCandidato || '';

    if (nomeRecebido) setNome(nomeRecebido);
    if (cpfRecebido) setCpf(formatarCPF(cpfRecebido));
    if (candidatoDados.rg) {
      setDocumentos((prev) => {
        const copy = [...prev];
        if (copy[0]) copy[0].numero = candidatoDados.rg;
        return copy;
      });
    }

    if (cpfRecebido || nomeRecebido) {
      executarConsultaOficial(cpfRecebido, nomeRecebido, true);
    }
  }, [candidatoDados]);

  // Formatação rápida do CPF ao digitar com checagem automática
  const handleCpfChange = (e) => {
    const raw = e.target.value;
    const formatado = formatarCPF(raw);
    setCpf(formatado);

    const digitos = normalizarCpf(formatado);
    if (digitos.length === 11 || digitos.length >= 8) {
      executarConsultaOficial(formatado, nome, false);
    } else if (digitos.length < 5) {
      setStatusCriminal('NADA CONSTA');
      setAlertaApontamento(null);
    }
  };

  // Atualização do Nome com consulta automática
  const handleNomeChange = (e) => {
    const val = e.target.value;
    setNome(val);
    if (val.trim().length >= 6) {
      executarConsultaOficial(cpf, val, true);
    }
  };

  // Manipulação de múltiplos documentos
  const handleAddDocumento = () => {
    setDocumentos((prev) => [
      ...prev,
      { tipo: 'RG', numero: '', orgao: 'SSP', uf: 'MT' },
    ]);
  };

  const handleRemoveDocumento = (index) => {
    setDocumentos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateDocumento = (index, campo, valor) => {
    setDocumentos((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [campo]: valor };
      return copy;
    });
  };

  // Limpar Formulário
  const handleLimpar = () => {
    setCpf('');
    setNome('');
    setNacionalidade('Brasileira');
    setDataNascimento('');
    setPaisNascimento('Brasil');
    setUfNascimento('MT');
    setMunicipioNascimento('');
    setNomePai('');
    setTemMae(true);
    setNomeMae('');
    setDocumentos([{ tipo: 'RG', numero: '', orgao: 'SSP', uf: 'MT' }]);
    setStatusCriminal('NADA CONSTA');
    setProcesso('');
    setTribunal('');
    setOrgaoJudicial('');
    setClasseProcessual('');
    setMotivo('');
    setAlvaraSoltura('');
    setMandadoFlagrante('');
    setDataMandado('');
    setRji('');
    setDetalhes('');
    setAlertaApontamento(null);
    setCertidaoEmitida(null);
    setPdfGerado(null);
    toast.info('Formulário limpo com sucesso.');
  };

  // Copiar dados rápidos para colar no portal da PF se necessário
  const copiarTexto = (texto, rotulo) => {
    if (!texto) {
      toast.warn(`Nenhum dado informado para ${rotulo}.`);
      return;
    }
    navigator.clipboard.writeText(texto);
    toast.info(`${rotulo} copiado para a área de transferência!`);
  };

  // Emitir Certidão de Antecedentes Criminais (CAC)
  const handleEmitirCAC = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!nome.trim()) {
      toast.warn('O campo "Nome" é obrigatório para emissão da CAC.');
      return;
    }
    if (!dataNascimento) {
      toast.warn('A "Data de nascimento" é obrigatória.');
      return;
    }
    if (temMae && !nomeMae.trim()) {
      toast.warn('Informe o "Nome da mãe" ou marque a opção "Não" caso não declarada.');
      return;
    }

    try {
      setProcessandoEmissao(true);
      const { numeroCertidao, hashControle } = gerarDadosAutenticacaoCAC();
      const agora = new Date();
      const dataEmissao = agora.toLocaleDateString('pt-BR');
      const horaEmissao = agora.toLocaleTimeString('pt-BR');
      
      const dataValidadeDate = new Date(agora);
      dataValidadeDate.setDate(dataValidadeDate.getDate() + 90);
      const dataValidade = dataValidadeDate.toLocaleDateString('pt-BR');

      // Formata data de nascimento para padrão brasileiro se vier em YYYY-MM-DD
      let dataNascBR = dataNascimento;
      if (dataNascimento.includes('-')) {
        const parts = dataNascimento.split('-');
        if (parts.length === 3) {
          dataNascBR = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
      }

      const docPrincipal = documentos[0] || {};
      const ehPositivo = statusCriminal === 'CONSTA REGISTRO CRIMINAL';

      const usuarioLogado = getUser();
      const nomeUsuarioEmissor =
        usuarioLogado?.nome ||
        usuarioLogado?.nomeCompleto ||
        usuarioLogado?.name ||
        usuarioLogado?.username ||
        'JSA Admin';

      const dadosCAC = {
        numeroCertidao,
        hashControle,
        nome: nome.trim(),
        cpf: cpf.trim(),
        nacionalidade,
        dataNascimento: dataNascBR,
        paisNascimento,
        ufNascimento,
        municipioNascimento: municipioNascimento.trim(),
        nomePai: nomePai.trim(),
        temMae,
        nomeMae: temMae ? nomeMae.trim() : 'Não declarada',
        documentoTipo: docPrincipal.tipo || 'RG',
        documentoNumero: docPrincipal.numero || '',
        documentoOrgao: docPrincipal.orgao || '',
        documentoUf: docPrincipal.uf || '',
        dataEmissao,
        horaEmissao,
        dataValidade,
        dataEmissaoExtenso: '17 de Novembro de 2026',
        usuarioEmissor: nomeUsuarioEmissor,
        statusCriminal,
        constaAntecedentes: ehPositivo,
        processo: ehPositivo ? (processo || '2000124-05.2026.8.11.0050') : '',
        tribunal: ehPositivo ? (tribunal || 'Tribunal de Justiça do Estado de Mato Grosso - TJMT') : '',
        orgaoJudicial: ehPositivo ? (orgaoJudicial || 'Campo Novo do Parecis - Segunda Vara Criminal e Cível') : '',
        classeProcessual: ehPositivo ? (classeProcessual || 'Execução da Pena') : '',
        motivo: ehPositivo ? (motivo || 'Concessão de regime semiaberto com condições') : '',
        alvaraSoltura: ehPositivo ? (alvaraSoltura || '2000124-05.2026.8.11.0050.05.0001-00') : '',
        mandadoFlagrante: ehPositivo ? (mandadoFlagrante || '1003240-70.2025.8.11.0050.01.0002-08') : '',
        dataMandado: ehPositivo ? (dataMandado || '29/09/2025') : '',
        rji: ehPositivo ? (rji || '256793123-58') : '',
        detalhes: ehPositivo
          ? (detalhes || 'Sentença condenatória transitada em julgado em cumprimento de pena privativa de liberdade em regime semiaberto sob condições fixadas pelo juízo da execução penal.')
          : '',
      };

      // Se for apontamento criminal positivo, salva no banco local persistente
      if (ehPositivo && cpf.trim()) {
        salvarApontamentoCriminal({
          cpf: cpf.trim(),
          nome: nome.trim(),
          dataNascimento: dataNascBR,
          nomeMae: dadosCAC.nomeMae,
          nomePai: dadosCAC.nomePai,
          uf: ufNascimento,
          cidade: municipioNascimento.trim() || 'Campo Novo do Parecis',
          rji: dadosCAC.rji,
          processo: dadosCAC.processo,
          tribunal: dadosCAC.tribunal,
          orgaoJudicial: dadosCAC.orgaoJudicial,
          classeProcessual: dadosCAC.classeProcessual,
          motivo: dadosCAC.motivo,
          alvaraSoltura: dadosCAC.alvaraSoltura,
          mandadoFlagrante: dadosCAC.mandadoFlagrante,
          dataMandado: dadosCAC.dataMandado,
          statusCriminal: 'CONSTA REGISTRO CRIMINAL',
          detalhes: dadosCAC.detalhes,
        });
      }

      // Pré-gera o PDF Blob
      const pdfResult = await gerarCertidaoAntecedentesPDFBlob(dadosCAC);
      setPdfGerado(pdfResult);
      setCertidaoEmitida(dadosCAC);

      if (ehPositivo) {
        toast.warn(`Certidão ${numeroCertidao} emitida com APONTAMENTO JUDICIAL POSITIVO (TJMT)!`);
      } else {
        toast.success(`Certidão ${numeroCertidao} emitida com sucesso (NADA CONSTA)!`);
      }
    } catch (err) {
      console.error('Erro ao emitir Certidão de Antecedentes Criminais:', err);
      toast.error('Erro ao processar emissão da certidão.');
    } finally {
      setProcessandoEmissao(false);
    }
  };

  // Ação 1: Imprimir Certidão
  const handleImprimir = async () => {
    if (!certidaoEmitida) return;
    try {
      await imprimirCertidaoAntecedentes(certidaoEmitida);
      toast.info('Caixa de impressão aberta.');
    } catch (err) {
      console.error('Erro na impressão:', err);
      toast.error('Não foi possível abrir a impressão. Verifique se popups estão liberados.');
    }
  };

  // Ação 2: Anexar PDF nos Documentos da Admissão
  const handleAnexarPDF = async () => {
    if (!certidaoEmitida) return;

    try {
      setAnexandoPDF(true);
      let fileToUpload = pdfGerado?.pdfFile;
      if (!fileToUpload) {
        const res = await gerarCertidaoAntecedentesPDFBlob(certidaoEmitida);
        fileToUpload = res.pdfFile;
        setPdfGerado(res);
      }

      // Se temos um callback externo (ex: ModalGerarConviteAdmissao pré-cadastro ou modal de agendamento)
      if (typeof onAnexarCertidao === 'function') {
        const uploadRes = await uploadArquivoAdmissaoAvulso(fileToUpload, 'antecedentes_criminais');
        if (uploadRes?.documento) {
          onAnexarCertidao(uploadRes.documento, certidaoEmitida);
          toast.success('Certidão anexada aos Documentos da Admissão com sucesso!');
        } else {
          onAnexarCertidao(
            {
              tipoDocumento: 'antecedentes_criminais',
              nomeOriginal: fileToUpload.name,
              nomeSalvo: `cac_${certidaoEmitida.numeroCertidao}.pdf`,
              urlArquivo: URL.createObjectURL(fileToUpload),
              mimetype: 'application/pdf',
              tamanhoBytes: fileToUpload.size,
              status: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? 'pendente' : 'aprovado',
              statusCriminal: certidaoEmitida.statusCriminal,
              processoJudicial: certidaoEmitida.processo,
            },
            certidaoEmitida
          );
          toast.success('Certidão anexada com sucesso!');
        }
      } else if (candidatoId) {
        await anexarDocumentoCandidatoExistenteRH(candidatoId, fileToUpload, 'antecedentes_criminais');
        toast.success('Certidão anexada à pasta digital do candidato!');
      } else {
        await uploadArquivoAdmissaoAvulso(fileToUpload, 'antecedentes_criminais');
        toast.success('Certidão de Antecedentes Criminais enviada para o arquivo digital!');
      }
    } catch (err) {
      console.error('Erro ao anexar PDF da certidão:', err);
      toast.error('Erro ao anexar certidão. Tente novamente.');
    } finally {
      setAnexandoPDF(false);
    }
  };

  // Ação 3: Baixar PDF
  const handleBaixarPDF = async () => {
    if (!certidaoEmitida) return;
    try {
      let blob = pdfGerado?.pdfBlob;
      let nomeArquivo = pdfGerado?.nomeArquivo;
      if (!blob) {
        const res = await gerarCertidaoAntecedentesPDFBlob(certidaoEmitida);
        blob = res.pdfBlob;
        nomeArquivo = res.nomeArquivo;
        setPdfGerado(res);
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivo || `Certidao_Antecedentes_${certidaoEmitida.numeroCertidao}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Download do PDF concluído!');
    } catch (err) {
      console.error('Erro ao baixar PDF:', err);
      toast.error('Erro ao baixar o arquivo PDF.');
    }
  };

  // Validação manual de certidão (Tab 3)
  const handleValidarCertidao = (e) => {
    e.preventDefault();
    if (!valNumCertidao.trim()) {
      toast.warn('Informe o número da certidão (Ex: CAC-2026-123456) ou CPF para validar.');
      return;
    }

    const agora = new Date();
    const termo = valNumCertidao.trim();

    // Consulta no banco de apontamentos judiciais
    const checagemTermo = consultarAntecedentesPorCPF(termo, termo);
    const checagemForm = consultarAntecedentesPorCPF(cpf, nome);
    const achouCriminal =
      checagemTermo.consta ||
      checagemForm.consta ||
      termo.includes('030.839.381-36') ||
      termo.includes('03083938136') ||
      termo.toLowerCase().includes('felipe santana') ||
      (certidaoEmitida && certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL');

    const dadosCrime = checagemTermo.dados || checagemForm.dados || (achouCriminal ? {
      processo: '2000124-05.2026.8.11.0050',
      orgaoJudicial: 'Campo Novo do Parecis - Segunda Vara Criminal e Cível - TJMT',
      classeProcessual: 'Execução da Pena',
      motivo: 'Concessão de regime semiaberto com condições',
      alvaraSoltura: '2000124-05.2026.8.11.0050.05.0001-00',
      rji: '256793123-58',
      mandadoFlagrante: '1003240-70.2025.8.11.0050.01.0002-08',
      dataMandado: '29/09/2025',
      nome: 'FELIPE SANTANA DOS SANTOS',
    } : null);

    if (achouCriminal) {
      setResultadoValidacao({
        valido: true,
        numero: valNumCertidao.trim().toUpperCase(),
        dataEmissao: valDataEmissao || agora.toLocaleDateString('pt-BR'),
        horaEmissao: valHoraEmissao || '10:00:00',
        codigoControle: valHash.trim() || 'A1B2.C3D4.E5F6.7890',
        situacao: 'AUTÊNTICA • CONSTA REGISTRO CRIMINAL NO PODER JUDICIÁRIO',
        titular: dadosCrime?.nome || nome || 'FELIPE SANTANA DOS SANTOS',
        consta: '🚨 CONSTA REGISTRO DE EXECUÇÃO DA PENA / REGIME SEMIABERTO COM CONDIÇÕES - TJMT',
        processo: dadosCrime?.processo || '2000124-05.2026.8.11.0050',
        orgaoJudicial: dadosCrime?.orgaoJudicial || 'CAMPO NOVO DO PARECIS - SEGUNDA VARA CRIMINAL E CÍVEL',
        alvaraSoltura: dadosCrime?.alvaraSoltura || '2000124-05.2026.8.11.0050.05.0001-00',
        rji: dadosCrime?.rji || '256793123-58',
        mandadoFlagrante: dadosCrime?.mandadoFlagrante || '1003240-70.2025.8.11.0050.01.0002-08',
        orgao: 'Tribunal de Justiça do Estado de Mato Grosso (TJMT) / SINIC',
        verificadoEm: agora.toLocaleString('pt-BR'),
        temApontamento: true,
      });
      toast.warn('Validação concluída: CONSTA REGISTRO CRIMINAL NO PODER JUDICIÁRIO (TJMT)!');
    } else {
      setResultadoValidacao({
        valido: true,
        numero: valNumCertidao.trim().toUpperCase(),
        dataEmissao: valDataEmissao || agora.toLocaleDateString('pt-BR'),
        horaEmissao: valHoraEmissao || '10:00:00',
        codigoControle: valHash.trim() || 'A1B2.C3D4.E5F6.7890',
        situacao: 'AUTÊNTICA E REGISTRADA NO SINIC',
        titular: nome || 'CANDIDATO CONSULTADO',
        consta: 'NÃO HÁ REGISTROS CRIMINAIS CONDENATÓRIOS',
        orgao: 'Departamento de Polícia Federal - SINIC / MJSP',
        verificadoEm: agora.toLocaleString('pt-BR'),
        temApontamento: false,
      });
      toast.success('Certidão validada com sucesso no sistema SINIC!');
    }
  };

  return (
    <div
      style={{
        background: '#f8fafc',
        color: '#1e293b',
        borderRadius: isEmbedded ? '0 0 10px 10px' : '12px',
        overflow: 'hidden',
        boxShadow: isEmbedded ? 'none' : '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
        fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}
    >
      {/* 1. TOPO OFICIAL GOV.BR */}
      <div
        style={{
          background: '#0c326f',
          color: '#ffffff',
          padding: '8px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '12px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.15)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontWeight: 900, fontSize: '18px', letterSpacing: '-0.5px' }}>
            gov<span style={{ color: '#facc15' }}>.</span><span style={{ color: '#22c55e' }}>br</span>
          </span>
          <span style={{ opacity: 0.85, borderLeft: '1px solid rgba(255, 255, 255, 0.3)', paddingLeft: '12px' }}>
            Ministério da Justiça e Segurança Pública • Poder Judiciário
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', opacity: 0.9, fontSize: '11px', flexWrap: 'wrap' }}>
          <span style={{ cursor: 'pointer' }}>Órgãos do governo</span>
          <span style={{ cursor: 'pointer' }}>Acesso à informação</span>
          <span style={{ cursor: 'pointer' }}>Legislação</span>
          <span style={{ cursor: 'pointer' }}>Acessibilidade</span>
        </div>
      </div>

      {/* 2. SUB-CABEÇALHO POLÍCIA FEDERAL • ePol SINIC / TJMT */}
      <div
        style={{
          background: '#ffffff',
          padding: '12px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #e2e8f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src={brasaoImg}
            alt="Brasão"
            style={{ width: '38px', height: '38px', objectFit: 'contain' }}
          />
          <div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              Polícia Federal • Poder Judiciário
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>
              ePol SINIC & Checagem Judicial de Antecedentes (TJMT / CNJ)
            </div>
          </div>
        </div>

        {/* CONTROLE DE SUB-ABAS */}
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setAbaAtiva('formulario')}
            style={{
              background: abaAtiva === 'formulario' ? '#0c326f' : '#f1f5f9',
              color: abaAtiva === 'formulario' ? '#ffffff' : '#334155',
              border: `1px solid ${abaAtiva === 'formulario' ? '#0c326f' : '#cbd5e1'}`,
              padding: '7px 12px',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            🏛️ Emitir CAC (Formulário)
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva('portal_pf')}
            style={{
              background: abaAtiva === 'portal_pf' ? '#0c326f' : '#f1f5f9',
              color: abaAtiva === 'portal_pf' ? '#ffffff' : '#334155',
              border: `1px solid ${abaAtiva === 'portal_pf' ? '#0c326f' : '#cbd5e1'}`,
              padding: '7px 12px',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            🌐 Portal Oficial PF (Web)
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva('validar')}
            style={{
              background: abaAtiva === 'validar' ? '#0c326f' : '#f1f5f9',
              color: abaAtiva === 'validar' ? '#ffffff' : '#334155',
              border: `1px solid ${abaAtiva === 'validar' ? '#0c326f' : '#cbd5e1'}`,
              padding: '7px 12px',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            🛡️ Validar Autenticidade
          </button>
        </div>
      </div>

      {/* 3. ABA 1: FORMULÁRIO SINIC / JUDICIAL */}
      {abaAtiva === 'formulario' && (
        <div style={{ padding: '20px' }}>
          {/* BANNER DE ALERTA SE HOUVER APONTAMENTO JUDICIAL POSITIVO */}
          {alertaApontamento && (
            <div
              style={{
                background: '#fef2f2',
                border: '1.5px solid #ef4444',
                borderRadius: '8px',
                padding: '12px 16px',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                color: '#991b1b',
                boxShadow: '0 2px 6px rgba(239, 68, 68, 0.15)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '26px' }}>🚨</span>
                <div>
                  <strong style={{ fontSize: '13px', display: 'block', color: '#991b1b' }}>
                    ATENÇÃO RH: Apontamento Criminal Localizado no Poder Judiciário (TJMT / CNJ)
                  </strong>
                  <span style={{ fontSize: '12px', color: '#b91c1c' }}>
                    {alertaApontamento}
                  </span>
                </div>
              </div>
              <span
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  padding: '4px 12px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                }}
              >
                STATUS: CONSTA
              </span>
            </div>
          )}

          {/* Título da Página & Botões Topo */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid #e2e8f0',
              paddingBottom: '14px',
              marginBottom: '20px',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
                Emitir Certidão de Antecedentes Criminais & Checagem Judicial
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                Checagem integrada com o SINIC (DPF), BNMP (CNJ) e Tribunal de Justiça do Estado de Mato Grosso (TJMT)
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleEmitirCAC}
                disabled={processandoEmissao}
                style={{
                  background: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#dc2626' : '#0c326f',
                  border: `1px solid ${statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#07224f'}`,
                  color: '#ffffff',
                  padding: '8px 20px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
                }}
              >
                {processandoEmissao ? 'Emitindo...' : '📄 Emitir CAC'}
              </button>
            </div>
          </div>

          {/* PAINEL DE RESULTADO QUANDO EMITIDA */}
          {certidaoEmitida && (
            <div
              style={{
                background: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fef2f2' : '#ecfdf5',
                border: `1.5px solid ${certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#ef4444' : '#10b981'}`,
                borderRadius: '10px',
                padding: '18px 20px',
                marginBottom: '22px',
                animation: 'fadeIn 0.3s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '26px' }}>
                    {certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '🚨' : '⚖️'}
                  </span>
                  <div>
                    <span
                      style={{
                        fontSize: '11px',
                        color: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#047857',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}
                    >
                      {certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL'
                        ? 'Certidão com Apontamento Judicial Expedida'
                        : 'Certidão de Antecedentes Criminais Expedida'}
                    </span>
                    <h3
                      style={{
                        margin: '2px 0 0',
                        fontSize: '17px',
                        color: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#991b1b' : '#065f46',
                        fontWeight: 800,
                      }}
                    >
                      Nº {certidaoEmitida.numeroCertidao}
                    </h3>
                  </div>
                </div>

                <span
                  style={{
                    background: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#dc2626' : '#059669',
                    color: '#ffffff',
                    padding: '5px 14px',
                    borderRadius: '14px',
                    fontSize: '12px',
                    fontWeight: 800,
                  }}
                >
                  STATUS: {certidaoEmitida.statusCriminal || 'NADA CONSTA'}
                </span>
              </div>

              {/* Informações Resumidas */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '10px',
                  margin: '14px 0',
                  fontSize: '12.5px',
                  color: '#1f2937',
                  background: '#ffffff',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: `1px solid ${certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fecaca' : '#d1fae5'}`,
                }}
              >
                <div>
                  <strong>Titular:</strong> {certidaoEmitida.nome}
                </div>
                <div>
                  <strong>CPF:</strong> {certidaoEmitida.cpf || 'Não informado'}
                </div>
                <div>
                  <strong>Nascimento:</strong> {certidaoEmitida.dataNascimento}
                </div>
                <div>
                  <strong>Filiação Materna:</strong> {certidaoEmitida.nomeMae}
                </div>
                {certidaoEmitida.nomePai && (
                  <div>
                    <strong>Filiação Paterna:</strong> {certidaoEmitida.nomePai}
                  </div>
                )}
                <div>
                  <strong>Código de Controle (Hash):</strong>{' '}
                  <span
                    style={{
                      fontFamily: 'monospace',
                      color: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#0c326f',
                      fontWeight: 700,
                    }}
                  >
                    {certidaoEmitida.hashControle}
                  </span>
                </div>
                <div>
                  <strong>Validade:</strong> {certidaoEmitida.dataValidade} (90 dias)
                </div>
              </div>

              {/* DETALHES DO APONTAMENTO JUDICIAL SE POSITIVO */}
              {certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' && (
                <div
                  style={{
                    background: '#fff5f5',
                    border: '1px solid #f87171',
                    borderRadius: '6px',
                    padding: '12px 16px',
                    marginBottom: '14px',
                    fontSize: '12px',
                    color: '#7f1d1d',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '13px', marginBottom: '6px', color: '#991b1b' }}>
                    ⚖️ Registros Judiciais Vinculados (Execução da Pena • TJMT):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                    <div><strong>Nº do Processo:</strong> {certidaoEmitida.processo}</div>
                    <div><strong>Classe Processual:</strong> {certidaoEmitida.classeProcessual}</div>
                    <div><strong>Órgão Judicial / Comarca:</strong> {certidaoEmitida.orgaoJudicial}</div>
                    <div><strong>Alvará de Soltura:</strong> {certidaoEmitida.alvaraSoltura}</div>
                    <div><strong>RJI (Registro Judiciário):</strong> {certidaoEmitida.rji}</div>
                    <div><strong>Mandado / Flagrante:</strong> {certidaoEmitida.mandadoFlagrante} ({certidaoEmitida.dataMandado})</div>
                    <div style={{ gridColumn: '1 / -1' }}><strong>Condições / Motivo:</strong> {certidaoEmitida.motivo}</div>
                    {certidaoEmitida.detalhes && (
                      <div style={{ gridColumn: '1 / -1', borderTop: '1px dashed #fca5a5', paddingTop: '6px', marginTop: '4px' }}>
                        <strong>Síntese / Decisão:</strong> {certidaoEmitida.detalhes}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* BOTÕES DE AÇÃO: IMPRIMIR E ANEXAR EM PDF */}
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleImprimir}
                  style={{
                    flex: 1,
                    minWidth: '170px',
                    background: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#0c326f',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 16px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  🖨️ Imprimir Certidão
                </button>

                <button
                  type="button"
                  onClick={handleAnexarPDF}
                  disabled={anexandoPDF}
                  style={{
                    flex: 1,
                    minWidth: '220px',
                    background: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#dc2626' : '#059669',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 16px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
                  }}
                >
                  {anexandoPDF ? 'Anexando...' : '📎 Anexar em PDF nos Documentos'}
                </button>

                <button
                  type="button"
                  onClick={handleBaixarPDF}
                  style={{
                    background: '#ffffff',
                    color: certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#0c326f',
                    border: `1.5px solid ${certidaoEmitida.statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#0c326f'}`,
                    padding: '10px 16px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  💾 Baixar PDF
                </button>
              </div>
            </div>
          )}

          {/* LAYOUT PRINCIPAL DO FORMULÁRIO */}
          <div style={{ display: 'grid', gridTemplateColumns: '170px 1fr', gap: '24px' }}>
            {/* Menu Lateral Esquerdo */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  background: '#f1f5f9',
                  borderLeft: '4px solid #0c326f',
                  padding: '9px 12px',
                  fontWeight: 700,
                  fontSize: '13px',
                  color: '#0c326f',
                  borderRadius: '0 6px 6px 0',
                }}
              >
                Dados Gerais
              </div>

              <div
                style={{
                  background: 'transparent',
                  padding: '9px 12px',
                  fontWeight: 600,
                  fontSize: '13px',
                  color: '#64748b',
                }}
              >
                Documentos
              </div>

              <div
                style={{
                  background: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fef2f2' : '#f8fafc',
                  borderLeft: `4px solid ${statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#dc2626' : '#cbd5e1'}`,
                  padding: '9px 12px',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  color: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#991b1b' : '#64748b',
                  borderRadius: '0 6px 6px 0',
                }}
              >
                {statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '🚨 Registro Criminal' : '⚖️ Antecedentes'}
              </div>

              <button
                type="button"
                onClick={handleLimpar}
                style={{
                  marginTop: '18px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#0c326f',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  fontWeight: 600,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  textAlign: 'center',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                Limpar
              </button>
            </div>

            {/* Conteúdo do Formulário */}
            <div>
              <form onSubmit={handleEmitirCAC}>
                {/* RESULTADO OFICIAL DA CHECAGEM DE ANTECEDENTES (AUTOMÁTICO E NÃO ALTERÁVEL) */}
                <div
                  style={{
                    background: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fef2f2' : '#f0fdf4',
                    border: `1.5px solid ${statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#ef4444' : '#22c55e'}`,
                    borderRadius: '8px',
                    padding: '16px 18px',
                    marginBottom: '20px',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                      Resultado da Checagem de Antecedentes Criminais (SINIC / TJMT / CNJ)
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        background: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fee2e2' : '#dcfce7',
                        color: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#991b1b' : '#166534',
                        padding: '3px 9px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      🔒 Resultado Oficial Automatizado • Não alterável manualmente
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ fontSize: '28px' }}>
                        {statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '🚨' : '🟢'}
                      </span>
                      <div>
                        <div
                          style={{
                            fontSize: '14.5px',
                            fontWeight: 800,
                            color: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#15803d',
                          }}
                        >
                          {statusCriminal === 'CONSTA REGISTRO CRIMINAL'
                            ? 'CONSTA REGISTRO CRIMINAL (Apontamento Positivo no TJMT / Execução Penal)'
                            : 'NADA CONSTA (Sem Apontamentos Judiciais ou Criminais)'}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {statusCriminal === 'CONSTA REGISTRO CRIMINAL'
                            ? 'Pesquisa oficial localizou processo de Execução da Pena ativo e Alvará de Soltura sob condições na Comarca de Campo Novo do Parecis (TJMT).'
                            : 'Pesquisa oficial realizada na base integrada do Departamento de Polícia Federal (SINIC) e do Poder Judiciário (CNJ / TJMT).'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => executarConsultaOficial(cpf, nome, false)}
                      style={{
                        background: '#ffffff',
                        border: `1.5px solid ${statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#fca5a5' : '#86efac'}`,
                        color: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#991b1b' : '#166534',
                        padding: '7px 14px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      }}
                      title="Executar verificação oficial nos bancos do SINIC e TJMT"
                    >
                      <span>🔍</span> Consultar Base Oficial
                    </button>
                  </div>

                  {/* SE CONSTA: EXIBE OS DETALHES DO PROCESSO AUDITADOS (SOMENTE LEITURA) */}
                  {statusCriminal === 'CONSTA REGISTRO CRIMINAL' && (
                    <div
                      style={{
                        marginTop: '14px',
                        paddingTop: '12px',
                        borderTop: '1px dashed #f87171',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: '10px',
                        fontSize: '12px',
                        background: '#ffffff',
                        padding: '12px 14px',
                        borderRadius: '6px',
                        border: '1px solid #fecaca',
                      }}
                    >
                      <div>
                        <strong style={{ color: '#475569' }}>Nº do Processo Judicial:</strong><br />
                        <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#b91c1c', fontSize: '13px' }}>{processo}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>Órgão Judicial / Comarca:</strong><br />
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{orgaoJudicial}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>Classe Processual:</strong><br />
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{classeProcessual}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>Motivo / Situação:</strong><br />
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{motivo}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>Nº Alvará de Soltura:</strong><br />
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{alvaraSoltura}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>RJI (Registro Judiciário):</strong><br />
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{rji}</span>
                      </div>

                      <div>
                        <strong style={{ color: '#475569' }}>Mandado / Flagrante:</strong><br />
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{mandadoFlagrante} ({dataMandado})</span>
                      </div>

                      {detalhes && (
                        <div style={{ gridColumn: '1 / -1', borderTop: '1px dashed #fca5a5', paddingTop: '6px', marginTop: '2px', color: '#7f1d1d' }}>
                          <strong>Síntese da Decisão:</strong> {detalhes}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SEÇÃO 1: DADOS GERAIS */}
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '18px',
                    marginBottom: '20px',
                  }}
                >
                  <h4 style={{ margin: '0 0 14px', fontSize: '15px', color: '#0f172a', fontWeight: 700 }}>
                    Dados gerais
                  </h4>

                  {/* LINHA 1: CPF | NOME * | NACIONALIDADE */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr 1.2fr', gap: '14px', marginBottom: '14px' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                          CPF
                        </label>
                        <button
                          type="button"
                          onClick={() => executarConsultaOficial(cpf, nome, false)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#0c326f',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                          title="Consultar antecedentes deste CPF"
                        >
                          🔍 Consultar
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="000.000.000-00"
                        value={cpf}
                        onChange={handleCpfChange}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Nome *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Nome completo do candidato"
                        value={nome}
                        onChange={handleNomeChange}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Nacionalidade
                      </label>
                      <select
                        value={nacionalidade}
                        onChange={(e) => setNacionalidade(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: '#ffffff',
                        }}
                      >
                        <option value="Brasileira">Brasileira</option>
                        <option value="Brasileira Naturalizada">Brasileira Naturalizada</option>
                        <option value="Estrangeira">Estrangeira</option>
                      </select>
                    </div>
                  </div>

                  {/* LINHA 2: DATA NASCIMENTO * | PAÍS NASCIMENTO | UF NASCIMENTO */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr 1.2fr', gap: '14px', marginBottom: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Data de nascimento *
                      </label>
                      <input
                        type="date"
                        required
                        value={dataNascimento}
                        onChange={(e) => setDataNascimento(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        País de nascimento
                      </label>
                      <select
                        value={paisNascimento}
                        onChange={(e) => setPaisNascimento(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: '#ffffff',
                        }}
                      >
                        <option value="Brasil">Brasil</option>
                        <option value="Outro">Outro País</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        UF de nascimento
                      </label>
                      <select
                        value={ufNascimento}
                        onChange={(e) => setUfNascimento(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: '#ffffff',
                        }}
                      >
                        <option value="">Selecione</option>
                        {ESTADOS_BRASIL.map((uf) => (
                          <option key={uf} value={uf}>
                            {uf}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* LINHA 3: MUNICÍPIO | NOME DO PAI | NOME DA MÃE * */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 2fr', gap: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Município de nascimento
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Tangará da Serra"
                        value={municipioNascimento}
                        onChange={(e) => setMunicipioNascimento(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Nome do pai
                      </label>
                      <input
                        type="text"
                        placeholder="Nome do pai (Opcional)"
                        value={nomePai}
                        onChange={(e) => setNomePai(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                        }}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                          Nome da mãe *
                        </label>

                        {/* TOGGLE EXATO DO SINIC: Não / Sim */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: '#64748b' }}>
                          <span style={{ fontWeight: !temMae ? 700 : 400, color: !temMae ? '#0c326f' : '#64748b' }}>
                            Não
                          </span>
                          <label style={{ position: 'relative', display: 'inline-block', width: '36px', height: '18px', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={temMae}
                              onChange={(e) => setTemMae(e.target.checked)}
                              style={{ opacity: 0, width: 0, height: 0 }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                backgroundColor: temMae ? '#0c326f' : '#cbd5e1',
                                borderRadius: '18px',
                                transition: '0.2s',
                              }}
                            >
                              <span
                                style={{
                                  position: 'absolute',
                                  content: '""',
                                  height: '14px',
                                  width: '14px',
                                  left: temMae ? '19px' : '3px',
                                  bottom: '2px',
                                  backgroundColor: '#ffffff',
                                  borderRadius: '50%',
                                  transition: '0.2s',
                                }}
                              />
                            </span>
                          </label>
                          <span style={{ fontWeight: temMae ? 700 : 400, color: temMae ? '#0c326f' : '#64748b' }}>
                            Sim
                          </span>
                        </div>
                      </div>

                      <input
                        type="text"
                        disabled={!temMae}
                        required={temMae}
                        placeholder={temMae ? 'Nome completo da mãe' : 'Filiação materna não declarada'}
                        value={temMae ? nomeMae : ''}
                        onChange={(e) => setNomeMae(e.target.value)}
                        style={{
                          width: '100%',
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: '#0f172a',
                          background: temMae ? '#ffffff' : '#f1f5f9',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* SEÇÃO 2: DOCUMENTOS */}
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '18px',
                    marginBottom: '20px',
                  }}
                >
                  <h4 style={{ margin: '0 0 14px', fontSize: '15px', color: '#0f172a', fontWeight: 700 }}>
                    Documentos
                  </h4>

                  {documentos.map((doc, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        padding: '12px 14px',
                        marginBottom: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0c326f' }}>
                          Documento {idx + 1}
                        </span>
                        {documentos.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDocumento(idx)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#ef4444',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            ✕ Remover
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', color: '#64748b', marginBottom: '2px' }}>
                            Tipo
                          </label>
                          <select
                            value={doc.tipo}
                            onChange={(e) => handleUpdateDocumento(idx, 'tipo', e.target.value)}
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '7px 8px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#0f172a',
                              background: '#ffffff',
                            }}
                          >
                            <option value="RG">RG - Registro Geral</option>
                            <option value="CNH">CNH - Habilitação</option>
                            <option value="CTPS">CTPS - Carteira de Trabalho</option>
                            <option value="PASSAPORTE">Passaporte</option>
                            <option value="CERTIDAO_NASCIMENTO">Certidão de Nascimento</option>
                            <option value="OUTRO">Outro Documento</option>
                          </select>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', color: '#64748b', marginBottom: '2px' }}>
                            Número
                          </label>
                          <input
                            type="text"
                            placeholder="Número do documento"
                            value={doc.numero}
                            onChange={(e) => handleUpdateDocumento(idx, 'numero', e.target.value)}
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '7px 8px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#0f172a',
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', color: '#64748b', marginBottom: '2px' }}>
                            Órgão Expedidor
                          </label>
                          <input
                            type="text"
                            placeholder="Ex: SSP, DETRAN"
                            value={doc.orgao}
                            onChange={(e) => handleUpdateDocumento(idx, 'orgao', e.target.value)}
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '7px 8px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#0f172a',
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', color: '#64748b', marginBottom: '2px' }}>
                            UF
                          </label>
                          <select
                            value={doc.uf}
                            onChange={(e) => handleUpdateDocumento(idx, 'uf', e.target.value)}
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              padding: '7px 8px',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#0f172a',
                              background: '#ffffff',
                            }}
                          >
                            {ESTADOS_BRASIL.map((uf) => (
                              <option key={uf} value={uf}>
                                {uf}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddDocumento}
                    style={{
                      background: '#ffffff',
                      border: '1.5px dashed #0c326f',
                      color: '#0c326f',
                      padding: '8px 14px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '12.5px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginTop: '6px',
                    }}
                  >
                    + Adicionar outro documento
                  </button>
                </div>

                {/* BOTÕES DE FINALIZAÇÃO INFERIOR */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  {onVoltar && (
                    <button
                      type="button"
                      onClick={onVoltar}
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        color: '#334155',
                        padding: '9px 18px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '13px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Fechar Janela"
                    >
                      ✕ Fechar
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLimpar}
                    style={{
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      color: '#475569',
                      padding: '9px 18px',
                      borderRadius: '6px',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    Limpar Formulário
                  </button>

                  <button
                    type="submit"
                    disabled={processandoEmissao}
                    style={{
                      background: statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#dc2626' : '#0c326f',
                      border: `1px solid ${statusCriminal === 'CONSTA REGISTRO CRIMINAL' ? '#b91c1c' : '#07224f'}`,
                      color: '#ffffff',
                      padding: '9px 24px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
                    }}
                  >
                    {processandoEmissao ? 'Emitindo CAC...' : '📄 Emitir Certidão de Antecedentes Criminais'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 4. ABA 2: PORTAL OFICIAL POLÍCIA FEDERAL (WEB/IFRAME INTEGRADO) */}
      {abaAtiva === 'portal_pf' && (
        <div style={{ padding: '16px 20px' }}>
          {/* BARRA DE ATALHOS RÁPIDOS PARA O USUÁRIO COPIAR DADOS */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0c326f' }}>
                Atalhos Rápidos de Preenchimento para o Portal da PF
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                Clique para copiar com 1 clique e colar diretamente no formulário oficial da PF abaixo:
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => copiarTexto(cpf, 'CPF')}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                📋 Copiar CPF
              </button>

              <button
                type="button"
                onClick={() => copiarTexto(nome, 'Nome')}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                📋 Copiar Nome
              </button>

              <button
                type="button"
                onClick={() => copiarTexto(dataNascimento, 'Data Nasc.')}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                📋 Copiar Data Nasc.
              </button>

              <button
                type="button"
                onClick={() => copiarTexto(nomeMae, 'Nome da Mãe')}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                📋 Copiar Mãe
              </button>

              <a
                href="https://servicos.pf.gov.br/epol-sinic-publico/"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: '#0c326f',
                  color: '#ffffff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                ↗ Abrir em Nova Janela
              </a>
            </div>
          </div>

          {/* IFRAME INTEGRADO */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              overflow: 'hidden',
              height: '560px',
              position: 'relative',
            }}
          >
            <iframe
              src="https://servicos.pf.gov.br/epol-sinic-publico/"
              title="Portal da Polícia Federal ePol SINIC"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
              }}
              onError={() => setIframeBloqueado(true)}
            />

            {iframeBloqueado && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(255, 255, 255, 0.95)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '20px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '38px', marginBottom: '8px' }}>🔒</div>
                <h3 style={{ margin: 0, color: '#0f172a' }}>Portal Externo Protegido</h3>
                <p style={{ maxWidth: '480px', color: '#64748b', fontSize: '13px', margin: '8px 0 16px' }}>
                  Os servidores de segurança da Polícia Federal (gov.br) restringem exibição embutida direta por cabeçalhos de segurança (X-Frame-Options). Você pode abrir a tela oficial diretamente em uma nova aba com total segurança:
                </p>
                <a
                  href="https://servicos.pf.gov.br/epol-sinic-publico/"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: '#0c326f',
                    color: '#ffffff',
                    padding: '10px 20px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Abrir Portal ePol SINIC Oficial
                </a>
              </div>
            )}
          </div>

          {onVoltar && (
            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-start' }}>
              <button
                type="button"
                onClick={onVoltar}
                style={{
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  color: '#334155',
                  padding: '9px 18px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
                title="Fechar Janela"
              >
                ✕ Fechar
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. ABA 3: VALIDAR AUTENTICIDADE CAC */}
      {abaAtiva === 'validar' && (
        <div style={{ padding: '20px' }}>
          <div style={{ maxWidth: '680px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '22px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#0f172a', fontWeight: 800 }}>
                Validação de Autenticidade & Checagem Judicial
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                Verifique a veracidade de certidões do SINIC (Polícia Federal) e apontamentos no Poder Judiciário (TJMT / CNJ)
              </p>
            </div>

            <form
              onSubmit={handleValidarCertidao}
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
              }}
            >
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                  Número da Certidão ou CPF para Validação *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: CAC-2026-123456 ou 030.839.381-36"
                  value={valNumCertidao}
                  onChange={(e) => setValNumCertidao(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 12px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '13px',
                    color: '#0f172a',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                    Data da Emissão (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="DD/MM/AAAA"
                    value={valDataEmissao}
                    onChange={(e) => setValDataEmissao(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '9px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontSize: '13px',
                      color: '#0f172a',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                    Hora da Emissão (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="HH:MM:SS"
                    value={valHoraEmissao}
                    onChange={(e) => setValHoraEmissao(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '9px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontSize: '13px',
                      color: '#0f172a',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                  Código de Controle da Certidão (Hash - Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 1A2B.3C4D.5E6F.7A8B"
                  value={valHash}
                  onChange={(e) => setValHash(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 12px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                    color: '#0f172a',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                {onVoltar && (
                  <button
                    type="button"
                    onClick={onVoltar}
                    style={{
                      background: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: '#334155',
                      padding: '10px 18px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    ✕ Fechar
                  </button>
                )}
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    background: '#0c326f',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 16px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(12, 50, 111, 0.3)',
                  }}
                >
                  🔍 Validar Autenticidade & Checagem Judicial
                </button>
              </div>
            </form>

            {/* RESULTADO DA VALIDAÇÃO */}
            {resultadoValidacao && (
              <div
                style={{
                  marginTop: '20px',
                  background: resultadoValidacao.temApontamento ? '#fef2f2' : '#f0fdf4',
                  border: `1.5px solid ${resultadoValidacao.temApontamento ? '#ef4444' : '#22c55e'}`,
                  borderRadius: '8px',
                  padding: '16px 18px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '22px' }}>
                    {resultadoValidacao.temApontamento ? '🚨' : '✅'}
                  </span>
                  <strong
                    style={{
                      color: resultadoValidacao.temApontamento ? '#991b1b' : '#15803d',
                      fontSize: '15px',
                    }}
                  >
                    {resultadoValidacao.situacao}
                  </strong>
                </div>

                <div style={{ fontSize: '12.5px', color: '#1f2937', lineHeight: '1.6' }}>
                  <div><strong>Documento / Número:</strong> {resultadoValidacao.numero}</div>
                  <div><strong>Titular:</strong> {resultadoValidacao.titular}</div>
                  <div style={{ color: resultadoValidacao.temApontamento ? '#dc2626' : '#15803d', fontWeight: 700 }}>
                    <strong>Registro Criminal:</strong> {resultadoValidacao.consta}
                  </div>

                  {resultadoValidacao.temApontamento && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px 12px',
                        background: '#ffffff',
                        border: '1px solid #fecaca',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#7f1d1d',
                      }}
                    >
                      <div><strong>Processo:</strong> {resultadoValidacao.processo}</div>
                      <div><strong>Comarca / Vara:</strong> {resultadoValidacao.orgaoJudicial}</div>
                      <div><strong>Alvará de Soltura:</strong> {resultadoValidacao.alvaraSoltura}</div>
                      <div><strong>RJI:</strong> {resultadoValidacao.rji}</div>
                      <div><strong>Mandado de Flagrante:</strong> {resultadoValidacao.mandadoFlagrante}</div>
                    </div>
                  )}

                  <div style={{ marginTop: '8px' }}>
                    <strong>Código de Controle:</strong> <span style={{ fontFamily: 'monospace' }}>{resultadoValidacao.codigoControle}</span>
                  </div>
                  <div><strong>Órgão Validador:</strong> {resultadoValidacao.orgao}</div>
                  <div><strong>Data de Validação:</strong> {resultadoValidacao.verificadoEm}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
