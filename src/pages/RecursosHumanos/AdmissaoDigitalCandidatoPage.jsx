// src/pages/RecursosHumanos/AdmissaoDigitalCandidatoPage.jsx
import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  obterDadosAdmissaoPorToken,
  salvarDadosPessoaisCandidato,
  uploadDocumentoCandidato,
  finalizarEnvioCandidato,
  resolverUrlArquivo,
} from '../../services/admissaoService';
import './admissaoDigitalCandidato.css';

// Lista de documentos solicitados no fluxo de admissão digital
const DOCS_CONFIG = [
  {
    tipo: 'rg_cnh_frente',
    titulo: 'RG ou CNH (Frente)',
    descricao: 'Tire uma foto bem nítida da frente do seu documento com foto.',
    obrigatorio: true,
    step: 2,
    cameraMode: 'environment',
  },
  {
    tipo: 'rg_cnh_verso',
    titulo: 'RG ou CNH (Verso)',
    descricao: 'Tire uma foto do verso do documento onde constam filiação e dados.',
    obrigatorio: true,
    step: 2,
    cameraMode: 'environment',
  },
  {
    tipo: 'cpf',
    titulo: 'Cartão do CPF',
    descricao: 'Apenas se o CPF não estiver presente no RG ou CNH.',
    obrigatorio: false,
    step: 2,
    cameraMode: 'environment',
  },
  {
    tipo: 'comprovante_residencia',
    titulo: 'Comprovante de Residência',
    descricao: 'Conta de água, luz, internet ou telefone emitida nos últimos 90 dias.',
    obrigatorio: true,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'carteira_trabalho',
    titulo: 'Carteira de Trabalho (CTPS) ou PIS',
    descricao: 'Página da foto e qualificação civil, ou extrato do app CTPS Digital / Cartão Cidadão.',
    obrigatorio: true,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'historico_escolar',
    titulo: 'Histórico Escolar / Comprovante de Escolaridade',
    descricao: 'Histórico escolar, certificado de conclusão de ensino médio/superior ou declaração escolar.',
    obrigatorio: true,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'titulo_eleitor',
    titulo: 'Título de Eleitor (Opcional)',
    descricao: 'Título de eleitor ou certidão de quitação eleitoral.',
    obrigatorio: false,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'certidao_nascimento_casamento',
    titulo: 'Certidão de Nascimento ou Casamento (Opcional)',
    descricao: 'Certidão de registro civil de nascimento ou casamento.',
    obrigatorio: false,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'exame_admissional',
    titulo: 'Exame Médico Admissional (ASO) (Opcional)',
    descricao: 'Atestado de Saúde Ocupacional emitido pela clínica médica de trabalho.',
    obrigatorio: false,
    step: 3,
    cameraMode: 'environment',
  },
  {
    tipo: 'selfie',
    titulo: 'Foto de Rosto (Selfie de Identificação)',
    descricao: 'Foto recente do seu rosto, sem boné ou óculos escuros, em local bem iluminado.',
    obrigatorio: true,
    step: 4,
    cameraMode: 'user', // Câmera frontal
  },
];

export default function AdmissaoDigitalCandidatoPage() {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [admissao, setAdmissao] = useState(null);
  const [erroCarregamento, setErroCarregamento] = useState(null);

  // Passo atual do Wizard (1 a 5)
  const [passoAtual, setPassoAtual] = useState(1);

  // Dados Pessoais
  const [dadosForm, setDadosForm] = useState({
    nome: '',
    cpf: '',
    rg: '',
    orgaoRG: 'SSP',
    dataNascimento: '',
    telefone: '',
    email: '',
    estadoCivil: 'Solteiro(a)',
    nomeMae: '',
    nomePai: '',
    cep: '',
    endereco: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    estado: 'MT',
  });

  // Upload status por tipo de documento: { [tipo]: { uploading: boolean, progress: number } }
  const [uploadStatus, setUploadStatus] = useState({});

  // Input file refs
  const fileInputRefs = useRef({});

  // Carregar dados da admissão
  const carregarAdmissao = async () => {
    try {
      setLoading(true);
      const data = await obterDadosAdmissaoPorToken(token);
      setAdmissao(data);

      // Preenche os dados pessoais se já existirem
      const dp = data.dadosPessoais || {};
      setDadosForm((prev) => ({
        ...prev,
        nome: data.nomeCandidato || prev.nome,
        cpf: data.cpf || dp.cpf || prev.cpf,
        rg: data.rg || dp.rg || prev.rg,
        orgaoRG: dp.orgaoRG || prev.orgaoRG,
        dataNascimento: data.dataNascimento || dp.dataNascimento || prev.dataNascimento,
        telefone: data.telefoneCandidato || dp.telefone || prev.telefone,
        email: data.emailCandidato || dp.email || prev.email,
        estadoCivil: dp.estadoCivil || prev.estadoCivil,
        nomeMae: dp.nomeMae || prev.nomeMae,
        nomePai: dp.nomePai || prev.nomePai,
        cep: dp.cep || prev.cep,
        endereco: dp.endereco || prev.endereco,
        numero: dp.numero || prev.numero,
        complemento: dp.complemento || prev.complemento,
        bairro: dp.bairro || prev.bairro,
        cidade: dp.cidade || prev.cidade,
        estado: dp.estado || prev.estado,
      }));
    } catch (err) {
      console.error('Erro ao buscar admissão:', err);
      setErroCarregamento(
        err.response?.data?.error ||
        'Não foi possível carregar os dados deste convite de admissão. O link pode ser inválido ou ter expirado.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      carregarAdmissao();
    }
  }, [token]);

  // Manipulador de campos de dados pessoais
  const handleChangeCampo = (e) => {
    const { name, value } = e.target;
    setDadosForm((prev) => ({ ...prev, [name]: value }));
  };

  // Salvar dados pessoais (Passo 1) e avançar
  const handleAvancarPasso1 = async (e) => {
    e.preventDefault();
    if (!dadosForm.nome.trim()) {
      toast.warn('Por favor, informe seu nome completo.');
      return;
    }
    if (!dadosForm.cpf.trim()) {
      toast.warn('Por favor, informe seu CPF.');
      return;
    }

    try {
      await salvarDadosPessoaisCandidato(token, dadosForm);
      toast.success('Dados pessoais salvos com sucesso!');
      setPassoAtual(2);
    } catch (err) {
      toast.error('Erro ao salvar dados pessoais. Verifique sua conexão.');
    }
  };

  // Aciona input file (câmera ou arquivo)
  const acionarInputFile = (tipo, camera = false) => {
    const refKey = `${tipo}_${camera ? 'cam' : 'file'}`;
    const el = fileInputRefs.current[refKey];
    if (el) {
      el.click();
    }
  };

  // Realiza o upload do documento selecionado
  const handleArquivoSelecionado = async (e, tipo) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validação de tamanho no cliente (máx 20MB)
    if (file.size > 20 * 1024 * 1024) {
      toast.error('O arquivo selecionado excede o limite máximo permitido de 20MB.');
      return;
    }

    try {
      setUploadStatus((prev) => ({
        ...prev,
        [tipo]: { uploading: true, progress: 10 },
      }));

      await uploadDocumentoCandidato(token, tipo, file, (progress) => {
        setUploadStatus((prev) => ({
          ...prev,
          [tipo]: { uploading: true, progress },
        }));
      });

      toast.success('Documento enviado com sucesso!');
      await carregarAdmissao();
    } catch (err) {
      console.error('Erro ao enviar documento:', err);
      toast.error(err.response?.data?.error || 'Falha ao enviar arquivo. Tente novamente.');
    } finally {
      setUploadStatus((prev) => ({
        ...prev,
        [tipo]: { uploading: false, progress: 0 },
      }));
      e.target.value = '';
    }
  };

  // Finalizar e enviar para o RH (Passo 5)
  const handleFinalizarEnvio = async () => {
    try {
      setLoading(true);
      await finalizarEnvioCandidato(token);
      toast.success('Parabéns! Seus documentos foram enviados ao RH.');
      await carregarAdmissao();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao finalizar envio. Verifique se todos os documentos obrigatórios foram enviados.');
    } finally {
      setLoading(false);
    }
  };

  // -------------------------------------------------------------
  // Telas Especiais: Carregamento, Erro/Expirado, Sucesso
  // -------------------------------------------------------------
  if (loading && !admissao) {
    return (
      <div className="admissao-mobile-wrapper">
        <div className="admissao-container-card" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: '42px', marginBottom: '16px' }}>⏳</div>
          <h2 style={{ color: '#f8fafc', margin: '0 0 8px 0' }}>Carregando Admissão Digital...</h2>
          <p style={{ color: '#94a3b8', fontSize: '13px' }}>Validando convite seguro e preparando ambiente...</p>
        </div>
      </div>
    );
  }

  if (erroCarregamento) {
    return (
      <div className="admissao-mobile-wrapper">
        <div className="admissao-container-card admissao-state-screen">
          <div className="admissao-state-icon">⚠️</div>
          <h2>Convite Indisponível ou Expirado</h2>
          <p>{erroCarregamento}</p>
          <div style={{ background: '#111827', borderRadius: '8px', padding: '14px', fontSize: '13px', color: '#cbd5e1' }}>
            Por favor, entre em contato diretamente com o setor de <strong>Recursos Humanos</strong> da empresa para solicitar a geração de um novo link de admissão.
          </div>
        </div>
      </div>
    );
  }

  const isExpirado = admissao?.isExpirado;
  const isEmAnalise = admissao?.status === 'em_analise';
  const isAprovado = admissao?.status === 'aprovado';

  // Se já finalizado e em análise pelo RH
  if (isEmAnalise) {
    return (
      <div className="admissao-mobile-wrapper">
        <div className="admissao-container-card admissao-state-screen">
          <div className="admissao-state-icon">📋</div>
          <h2>Documentos em Análise</h2>
          <p>
            Olá, <strong>{admissao.nomeCandidato}</strong>! Seus documentos e dados cadastrais foram recebidos com sucesso e já estão sob análise da nossa equipe de Recursos Humanos.
          </p>
          <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', padding: '16px', textAlign: 'left', marginBottom: '20px' }}>
            <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>Resumo do Envio</span>
            <div style={{ marginTop: '10px', fontSize: '13.5px', color: '#f1f5f9' }}>
              <div>• <strong>Vaga:</strong> {admissao.cargoPretendido || 'Quadro Geral'} ({admissao.setorPretendido || 'Setor Operacional'})</div>
              <div>• <strong>Filial:</strong> {admissao.filial || 'Matriz'}</div>
              <div>• <strong>Documentos enviados:</strong> {admissao.documentos?.length || 0} arquivos</div>
              <div>• <strong>Status:</strong> <span style={{ color: '#fbbf24', fontWeight: 700 }}>Em Análise pelo RH</span></div>
            </div>
          </div>
          <p style={{ fontSize: '12.5px', color: '#64748b' }}>
            Caso algum documento necessite de correção ou reenvio, você será avisado pelo RH ou por este mesmo link.
          </p>
        </div>
      </div>
    );
  }

  // Se aprovado com sucesso
  if (isAprovado) {
    return (
      <div className="admissao-mobile-wrapper">
        <div className="admissao-container-card admissao-state-screen">
          <div className="admissao-state-icon">🎉</div>
          <h2 style={{ color: '#34d399' }}>Admissão Aprovada!</h2>
          <p>
            Parabéns, <strong>{admissao.nomeCandidato}</strong>! Todos os seus documentos foram conferidos e validados com sucesso pela equipe de Recursos Humanos.
          </p>
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '16px', textAlign: 'left' }}>
            <div style={{ fontSize: '13.5px', color: '#e2e8f0', lineHeight: 1.5 }}>
              Aguarde as orientações da nossa equipe sobre a sua data de início, orientações de integração e entrega do uniforme de trabalho. Seja bem-vindo(a) à equipe!
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // Helpers de Documentos
  // -------------------------------------------------------------
  const docsEnviados = admissao?.documentos || [];
  const getDocEnviado = (tipo) => docsEnviados.find((d) => d.tipoDocumento === tipo);

  // Calcula se os documentos obrigatórios do passo atual foram enviados
  const docsDoPasso = DOCS_CONFIG.filter((d) => d.step === passoAtual);
  const passo2Completo = DOCS_CONFIG.filter((d) => d.step === 2 && d.obrigatorio).every((d) => !!getDocEnviado(d.tipo));
  const passo3Completo = DOCS_CONFIG.filter((d) => d.step === 3 && d.obrigatorio).every((d) => !!getDocEnviado(d.tipo));
  const passo4Completo = DOCS_CONFIG.filter((d) => d.step === 4 && d.obrigatorio).every((d) => !!getDocEnviado(d.tipo));

  const totalObrigatorios = DOCS_CONFIG.filter((d) => d.obrigatorio).length;
  const enviadosObrigatorios = DOCS_CONFIG.filter((d) => d.obrigatorio && !!getDocEnviado(d.tipo)).length;

  return (
    <div className="admissao-mobile-wrapper">
      <div className="admissao-container-card">
        {/* CABEÇALHO */}
        <div className="admissao-header">
          <div className="admissao-brand-badge">
            🏢 {admissao?.filial || 'Big Master Supermercados'}
          </div>
          <h1>Admissão Digital</h1>
          <p>Envio seguro de documentos de contratação • {admissao?.cargoPretendido || 'Colaborador'}</p>
        </div>

        {/* BARRA DE PROGRESSO DO WIZARD */}
        <div className="admissao-progress-bar-wrap">
          <div className="admissao-steps-row">
            <span className={`admissao-step-chip ${passoAtual === 1 ? 'active' : passoAtual > 1 ? 'completed' : ''}`}>
              1. Dados
            </span>
            <span className={`admissao-step-chip ${passoAtual === 2 ? 'active' : passoAtual > 2 ? 'completed' : ''}`}>
              2. RG/CNH
            </span>
            <span className={`admissao-step-chip ${passoAtual === 3 ? 'active' : passoAtual > 3 ? 'completed' : ''}`}>
              3. Residência
            </span>
            <span className={`admissao-step-chip ${passoAtual === 4 ? 'active' : passoAtual > 4 ? 'completed' : ''}`}>
              4. Selfie
            </span>
            <span className={`admissao-step-chip ${passoAtual === 5 ? 'active' : ''}`}>
              5. Revisão
            </span>
          </div>

          <div className="admissao-progress-track">
            <div
              className="admissao-progress-fill"
              style={{ width: `${(passoAtual / 5) * 100}%` }}
            />
          </div>
        </div>

        {/* CORPO DO WIZARD */}
        <div className="admissao-body">
          {/* PASSO 1: DADOS PESSOAIS */}
          {passoAtual === 1 && (
            <form onSubmit={handleAvancarPasso1}>
              <div className="admissao-step-title">
                <div className="admissao-step-icon">👤</div>
                <div>
                  <h2>Seus Dados Pessoais</h2>
                  <p>Preencha com atenção conforme seus documentos oficiais.</p>
                </div>
              </div>

              <div className="admissao-form-group">
                <label>Nome Completo *</label>
                <input
                  type="text"
                  name="nome"
                  className="admissao-input"
                  required
                  placeholder="Nome completo do candidato"
                  value={dadosForm.nome}
                  onChange={handleChangeCampo}
                />
              </div>

              <div className="admissao-grid-2">
                <div className="admissao-form-group">
                  <label>CPF *</label>
                  <input
                    type="text"
                    name="cpf"
                    className="admissao-input"
                    required
                    placeholder="000.000.000-00"
                    value={dadosForm.cpf}
                    onChange={handleChangeCampo}
                  />
                </div>
                <div className="admissao-form-group">
                  <label>Data de Nascimento</label>
                  <input
                    type="date"
                    name="dataNascimento"
                    className="admissao-input"
                    value={dadosForm.dataNascimento}
                    onChange={handleChangeCampo}
                  />
                </div>
              </div>

              <div className="admissao-grid-2">
                <div className="admissao-form-group">
                  <label>RG</label>
                  <input
                    type="text"
                    name="rg"
                    className="admissao-input"
                    placeholder="Número do RG"
                    value={dadosForm.rg}
                    onChange={handleChangeCampo}
                  />
                </div>
                <div className="admissao-form-group">
                  <label>Órgão Emissor</label>
                  <input
                    type="text"
                    name="orgaoRG"
                    className="admissao-input"
                    placeholder="Ex: SSP/MT"
                    value={dadosForm.orgaoRG}
                    onChange={handleChangeCampo}
                  />
                </div>
              </div>

              <div className="admissao-grid-2">
                <div className="admissao-form-group">
                  <label>WhatsApp / Telefone</label>
                  <input
                    type="tel"
                    name="telefone"
                    className="admissao-input"
                    placeholder="(00) 00000-0000"
                    value={dadosForm.telefone}
                    onChange={handleChangeCampo}
                  />
                </div>
                <div className="admissao-form-group">
                  <label>Estado Civil</label>
                  <select
                    name="estadoCivil"
                    className="admissao-select"
                    value={dadosForm.estadoCivil}
                    onChange={handleChangeCampo}
                  >
                    <option value="Solteiro(a)">Solteiro(a)</option>
                    <option value="Casado(a)">Casado(a)</option>
                    <option value="União Estável">União Estável</option>
                    <option value="Divorciado(a)">Divorciado(a)</option>
                    <option value="Viúvo(a)">Viúvo(a)</option>
                  </select>
                </div>
              </div>

              <div className="admissao-form-group">
                <label>Nome Completo da Mãe</label>
                <input
                  type="text"
                  name="nomeMae"
                  className="admissao-input"
                  placeholder="Nome da mãe conforme certidão/RG"
                  value={dadosForm.nomeMae}
                  onChange={handleChangeCampo}
                />
              </div>

              <div className="admissao-grid-2">
                <div className="admissao-form-group">
                  <label>CEP</label>
                  <input
                    type="text"
                    name="cep"
                    className="admissao-input"
                    placeholder="00000-000"
                    value={dadosForm.cep}
                    onChange={handleChangeCampo}
                  />
                </div>
                <div className="admissao-form-group">
                  <label>Cidade / UF</label>
                  <input
                    type="text"
                    name="cidade"
                    className="admissao-input"
                    placeholder="Cidade"
                    value={dadosForm.cidade}
                    onChange={handleChangeCampo}
                  />
                </div>
              </div>

              <div className="admissao-form-group">
                <label>Endereço Residencial (Rua / Av e Número)</label>
                <input
                  type="text"
                  name="endereco"
                  className="admissao-input"
                  placeholder="Rua, número, complemento, bairro"
                  value={dadosForm.endereco}
                  onChange={handleChangeCampo}
                />
              </div>

              <button
                type="submit"
                className="btn-admissao-avancar"
                style={{ width: '100%', marginTop: '12px' }}
              >
                Salvar e Ir para Documentos ➜
              </button>
            </form>
          )}

          {/* PASSOS 2, 3 E 4: DOCUMENTOS */}
          {(passoAtual === 2 || passoAtual === 3 || passoAtual === 4) && (
            <div>
              <div className="admissao-step-title">
                <div className="admissao-step-icon">
                  {passoAtual === 2 ? '🪪' : passoAtual === 3 ? '🏠' : '🤳'}
                </div>
                <div>
                  <h2>
                    {passoAtual === 2
                      ? 'Documentos de Identidade'
                      : passoAtual === 3
                      ? 'Residência & Trabalho'
                      : 'Foto de Rosto (Selfie)'}
                  </h2>
                  <p>Tire fotos nítidas dos documentos ou selecione arquivos/PDFs.</p>
                </div>
              </div>

              {docsDoPasso.map((item) => {
                const docEnviado = getDocEnviado(item.tipo);
                const isUploading = uploadStatus[item.tipo]?.uploading;
                const progress = uploadStatus[item.tipo]?.progress || 0;
                const isReprovado = docEnviado?.status === 'reprovado';

                return (
                  <div
                    key={item.tipo}
                    className={`admissao-doc-card ${docEnviado ? 'enviado' : ''} ${isReprovado ? 'reprovado' : ''}`}
                  >
                    {/* Inputs escondidos: 1 para câmera e 1 para arquivo */}
                    <input
                      type="file"
                      accept="image/*"
                      capture={item.cameraMode}
                      ref={(el) => (fileInputRefs.current[`${item.tipo}_cam`] = el)}
                      style={{ display: 'none' }}
                      onChange={(e) => handleArquivoSelecionado(e, item.tipo)}
                    />
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      ref={(el) => (fileInputRefs.current[`${item.tipo}_file`] = el)}
                      style={{ display: 'none' }}
                      onChange={(e) => handleArquivoSelecionado(e, item.tipo)}
                    />

                    <div className="admissao-doc-header">
                      <div className="admissao-doc-header-info">
                        <h3>
                          {item.titulo} {item.obrigatorio && <span style={{ color: '#ef4444' }}>*</span>}
                        </h3>
                        <p>{item.descricao}</p>
                      </div>

                      {docEnviado && (
                        <span className={`admissao-doc-status-badge ${docEnviado.status}`}>
                          {docEnviado.status === 'aprovado'
                            ? '✔ Aprovado'
                            : docEnviado.status === 'reprovado'
                            ? '✖ Recusado'
                            : '⏳ Enviado'}
                        </span>
                      )}
                    </div>

                    {/* ALERTA SE O RH RECUSOU ESTE DOCUMENTO */}
                    {isReprovado && (
                      <div className="admissao-reprovado-box">
                        <strong>⚠️ Atenção: Documento Recusado pelo RH</strong>
                        <span>Motivo: "{docEnviado.motivoRecusa}"</span>
                        <span style={{ fontSize: '11.5px', marginTop: '2px', color: '#f87171' }}>
                          Tire uma nova foto ou anexe outro arquivo corrigindo a pendência apontada.
                        </span>
                      </div>
                    )}

                    {/* PREVIEW DO DOCUMENTO ENVIADO */}
                    {docEnviado && !isUploading && (
                      <div className="admissao-preview-box">
                        {docEnviado.mimetype === 'application/pdf' ? (
                          <div className="admissao-preview-file-icon">📄</div>
                        ) : (
                          <img
                            src={resolverUrlArquivo(docEnviado.urlArquivo)}
                            alt={item.titulo}
                            className="admissao-preview-thumb"
                          />
                        )}

                        <div className="admissao-preview-meta">
                          <span>{docEnviado.nomeOriginal || 'Arquivo Anexado'}</span>
                          <small>
                            {(Number(docEnviado.tamanhoBytes) / (1024 * 1024)).toFixed(2)} MB • Pronto para análise
                          </small>
                        </div>
                      </div>
                    )}

                    {/* BARRA DE PROGRESSO DE UPLOAD */}
                    {isUploading && (
                      <div style={{ marginTop: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#38bdf8', marginBottom: '4px' }}>
                          <span>Enviando arquivo com segurança...</span>
                          <span>{progress}%</span>
                        </div>
                        <div style={{ width: '100%', height: '6px', background: '#1e293b', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{ width: `${progress}%`, height: '100%', background: '#38bdf8', transition: 'width 0.2s' }} />
                        </div>
                      </div>
                    )}

                    {/* BOTÕES DE CAPTURA / ESCOLHA */}
                    {!isUploading && (
                      <div className="admissao-upload-actions">
                        <button
                          type="button"
                          className="btn-admissao-camera"
                          onClick={() => acionarInputFile(item.tipo, true)}
                        >
                          📸 {docEnviado ? 'Tirar Nova Foto' : 'Tirar Foto'}
                        </button>
                        <button
                          type="button"
                          className="btn-admissao-arquivo"
                          onClick={() => acionarInputFile(item.tipo, false)}
                        >
                          📁 {docEnviado ? 'Trocar Arquivo' : 'Escolher Arquivo / PDF'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* PASSO 5: REVISÃO E ENVIO FINAL */}
          {passoAtual === 5 && (
            <div>
              <div className="admissao-step-title">
                <div className="admissao-step-icon">📋</div>
                <div>
                  <h2>Revisão Final dos Documentos</h2>
                  <p>Confira a lista dos documentos antes de enviar para o RH.</p>
                </div>
              </div>

              <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px 16px', marginBottom: '16px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Progresso dos Documentos Obrigatórios</span>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#f8fafc', margin: '4px 0 8px' }}>
                  {enviadosObrigatorios} de {totalObrigatorios} obrigatórios anexados
                </div>
                <div className="admissao-progress-track">
                  <div
                    className="admissao-progress-fill"
                    style={{ width: `${(enviadosObrigatorios / totalObrigatorios) * 100}%` }}
                  />
                </div>
              </div>

              {DOCS_CONFIG.map((item) => {
                const doc = getDocEnviado(item.tipo);
                const isReprovado = doc?.status === 'reprovado';

                return (
                  <div
                    key={item.tipo}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: '#111827',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      marginBottom: '8px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
                        {item.titulo} {item.obrigatorio && <span style={{ color: '#ef4444' }}>*</span>}
                      </div>
                      <div style={{ fontSize: '11.5px', color: doc ? '#10b981' : '#94a3b8' }}>
                        {doc ? `✔ Arquivo anexado (${doc.nomeOriginal})` : item.obrigatorio ? 'Pendente de envio' : 'Opcional'}
                      </div>
                    </div>

                    {doc ? (
                      <span className={`admissao-doc-status-badge ${doc.status}`}>
                        {doc.status === 'aprovado' ? 'Aprovado' : doc.status === 'reprovado' ? 'Recusado' : 'Pronto'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPassoAtual(item.step)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#38bdf8',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Anexar ➜
                      </button>
                    )}
                  </div>
                );
              })}

              <div style={{ marginTop: '20px', padding: '12px', background: 'rgba(56, 189, 248, 0.08)', borderRadius: '8px', border: '1px solid rgba(56, 189, 248, 0.2)', fontSize: '12.5px', color: '#94a3b8', lineHeight: 1.45 }}>
                ℹ️ Ao clicar em "Concluir e Enviar para o RH", seus documentos serão formalmente submetidos para conferência. A equipe de RH fará a análise cadastral e informará sobre as próximas etapas.
              </div>
            </div>
          )}
        </div>

        {/* NAVEGAÇÃO INFERIOR */}
        <div className="admissao-footer-nav">
          {passoAtual > 1 && (
            <button
              type="button"
              className="btn-admissao-voltar"
              onClick={() => setPassoAtual((p) => Math.max(1, p - 1))}
            >
              ⬅ Voltar
            </button>
          )}

          {passoAtual < 5 && passoAtual > 1 && (
            <button
              type="button"
              className="btn-admissao-avancar"
              onClick={() => setPassoAtual((p) => p + 1)}
            >
              Próximo Passo ➜
            </button>
          )}

          {passoAtual === 5 && (
            <button
              type="button"
              className="btn-admissao-finalizar"
              disabled={enviadosObrigatorios < totalObrigatorios || loading}
              onClick={handleFinalizarEnvio}
            >
              ✔ Concluir e Enviar para o RH
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

