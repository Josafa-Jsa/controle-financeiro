// src/services/admissaoService.js
import { api, getApiBaseUrl } from '../api/client';

const STORAGE_ADMISSOES_KEY = 'jsa_rh_admissoes_local';
const STORAGE_DOCS_KEY = 'jsa_rh_admissoes_docs_local';

/**
 * Resolve a URL completa para visualização/download de arquivo
 */
export function resolverUrlArquivo(urlOuPath) {
  if (!urlOuPath) return '';
  if (urlOuPath.startsWith('data:') || urlOuPath.startsWith('blob:')) return urlOuPath;
  if (urlOuPath.startsWith('http://') || urlOuPath.startsWith('https://')) return urlOuPath;

  const baseUrl = getApiBaseUrl();
  // Se baseUrl for /api e urlOuPath já começar com /api, evita duplicar
  if (urlOuPath.startsWith('/api/') && baseUrl.endsWith('/api')) {
    const host = baseUrl.slice(0, -4);
    return `${host}${urlOuPath}`;
  }
  return `${baseUrl.replace(/\/api$/, '')}${urlOuPath.startsWith('/') ? '' : '/'}${urlOuPath}`;
}

// ==============================================================
// 1. MÉTODOS PARA O CANDIDATO (Acesso via Token Seguro sem Senha)
// ==============================================================

/**
 * Obtém os dados da admissão pelo token temporário (para exibição no celular do candidato)
 */
export async function obterDadosAdmissaoPorToken(token) {
  try {
    const res = await api.get(`/admissao/public/candidato/${token}`);
    return res.data;
  } catch (error) {
    // Fallback local se o servidor estiver temporariamente inacessível
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const encontrado = listaLocal.find((c) => c.token === token);
    if (encontrado) {
      const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
      const docs = docsLocal[encontrado.id] || [];
      return {
        ...encontrado,
        documentos: docs,
      };
    }
    throw error;
  }
}

/**
 * Salva os dados pessoais básicos informados pelo candidato
 */
export async function salvarDadosPessoaisCandidato(token, dados) {
  try {
    const res = await api.post(`/admissao/public/candidato/${token}/dados`, dados);
    return res.data;
  } catch (error) {
    // Fallback local
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const idx = listaLocal.findIndex((c) => c.token === token);
    if (idx !== -1) {
      listaLocal[idx] = {
        ...listaLocal[idx],
        ...dados,
        dadosPessoais: dados,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaLocal));
      return { success: true, message: 'Dados salvos localmente.' };
    }
    throw error;
  }
}

/**
 * Realiza o upload de um arquivo/foto para um tipo específico de documento
 */
export async function uploadDocumentoCandidato(token, tipoDocumento, file, onUploadProgress) {
  try {
    const formData = new FormData();
    formData.append('tipoDocumento', tipoDocumento);
    formData.append('arquivo', file);

    const res = await api.post(`/admissao/public/candidato/${token}/documentos`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percentCompleted);
        }
      },
    });

    return res.data;
  } catch (error) {
    // Fallback para converter em base64 e salvar localmente
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
          const c = listaLocal.find((item) => item.token === token);
          if (c) {
            const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
            if (!docsLocal[c.id]) docsLocal[c.id] = [];
            // Remove documento anterior do mesmo tipo
            docsLocal[c.id] = docsLocal[c.id].filter((d) => d.tipoDocumento !== tipoDocumento);
            const novoDoc = {
              id: Date.now(),
              tipoDocumento,
              nomeOriginal: file.name,
              nomeSalvo: `local_${Date.now()}_${file.name}`,
              urlArquivo: reader.result,
              mimetype: file.type,
              tamanhoBytes: file.size,
              status: 'pendente',
              enviadoEm: new Date().toISOString(),
            };
            docsLocal[c.id].push(novoDoc);
            localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
            resolve({ success: true, documento: novoDoc });
            return;
          }
          reject(error);
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(error);
      reader.readAsDataURL(file);
    });
  }
}

/**
 * Conclui e finaliza o envio da admissão para o RH
 */
export async function finalizarEnvioCandidato(token) {
  try {
    const res = await api.post(`/admissao/public/candidato/${token}/finalizar`);
    return res.data;
  } catch (error) {
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const idx = listaLocal.findIndex((c) => c.token === token);
    if (idx !== -1) {
      listaLocal[idx].status = 'em_analise';
      listaLocal[idx].finalizadoEm = new Date().toISOString();
      localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaLocal));
      return { success: true, status: 'em_analise' };
    }
    throw error;
  }
}

// ==============================================================
// 2. MÉTODOS PARA O PAINEL DO RECURSOS HUMANOS (RH)
// ==============================================================

/**
 * Cria um novo convite de admissão com token e data de expiração
 */
export async function gerarConviteAdmissao(dados) {
  try {
    const res = await api.post('/admissao/convites', dados);
    return res.data;
  } catch (error) {
    console.warn('Falha na API, gerando convite em modo de contingência local:', error.message);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const validadeDias = Number(dados.validadeDias) || (dados.candidatoApto ? 30 : 2);
    const expiraEm = new Date();
    expiraEm.setDate(expiraEm.getDate() + validadeDias);

    const statusInicial = dados.candidatoApto ? 'aguardando_gestao' : 'pendente_envio';

    const novo = {
      id: Date.now(),
      token,
      nomeCandidato: dados.nomeCandidato,
      emailCandidato: dados.emailCandidato || '',
      telefoneCandidato: dados.telefoneCandidato || '',
      cpf: dados.cpf || '',
      rg: dados.rg || '',
      cargoPretendido: dados.cargoPretendido || '',
      setorPretendido: dados.setorPretendido || '',
      filial: dados.filial || 'Matriz',
      candidatoApto: Boolean(dados.candidatoApto),
      status: statusInicial,
      expiraEm: expiraEm.toISOString(),
      criadoPor: dados.criadoPor || 'RH',
      createdAt: new Date().toISOString(),
      totalDocumentos: Array.isArray(dados.documentos) ? dados.documentos.length : 0,
      docsAprovados: 0,
      docsReprovados: 0,
      docsPendentes: Array.isArray(dados.documentos) ? dados.documentos.length : 0,
      linkAcesso: `/admissao/${token}`,
    };

    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    listaLocal.unshift(novo);
    localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaLocal));

    if (Array.isArray(dados.documentos) && dados.documentos.length > 0) {
      const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
      docsLocal[novo.id] = dados.documentos;
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
    }

    return novo;
  }
}

/**
 * Upload avulso de arquivo para pré-anexação em Agendamentos ou no formulário do RH
 */
export async function uploadArquivoAdmissaoAvulso(file, tipoDocumento = 'documento_admissao') {
  try {
    const formData = new FormData();
    formData.append('arquivo', file);
    formData.append('tipoDocumento', tipoDocumento);

    const res = await api.post('/admissao/upload-arquivo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  } catch (error) {
    console.warn('Falha no upload de arquivo avulso no servidor, convertendo em dataURL local:', error.message);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          success: true,
          documento: {
            tipoDocumento,
            nomeOriginal: file.name,
            nomeSalvo: `local_${Date.now()}_${file.name}`,
            caminhoArquivo: reader.result,
            urlArquivo: reader.result,
            mimetype: file.type,
            tamanhoBytes: file.size,
          },
        });
      };
      reader.onerror = () => reject(error);
      reader.readAsDataURL(file);
    });
  }
}

/**
 * Lista todos os candidatos em admissão digital
 */
export async function listarCandidatosAdmissao(filtros = {}) {
  try {
    const res = await api.get('/admissao/candidatos', { params: filtros });
    return res.data;
  } catch (error) {
    console.warn('Falha na API ao listar candidatos, usando armazenamento local:', error.message);
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');

    return listaLocal.map((item) => {
      const docs = docsLocal[item.id] || [];
      return {
        ...item,
        totalDocumentos: docs.length,
        docsAprovados: docs.filter((d) => d.status === 'aprovado').length,
        docsReprovados: docs.filter((d) => d.status === 'reprovado').length,
        docsPendentes: docs.filter((d) => d.status === 'pendente').length,
      };
    });
  }
}

/**
 * Obtém os detalhes completos de um candidato no RH (incluindo documentos e histórico)
 */
export async function obterCandidatoAdmissao(id) {
  try {
    const res = await api.get(`/admissao/candidatos/${id}`);
    return res.data;
  } catch (error) {
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const item = listaLocal.find((c) => String(c.id) === String(id));
    if (item) {
      const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
      return {
        ...item,
        documentos: docsLocal[item.id] || [],
        historico: [],
      };
    }
    throw error;
  }
}

/**
 * RH aprova ou reprova um documento específico de um candidato
 */
export async function atualizarStatusDocumento(docId, status, motivoRecusa = null) {
  try {
    const res = await api.patch(`/admissao/documentos/${docId}/status`, {
      status,
      motivoRecusa,
    });
    return res.data;
  } catch (error) {
    const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
    for (const candId in docsLocal) {
      const doc = docsLocal[candId].find((d) => String(d.id) === String(docId));
      if (doc) {
        doc.status = status;
        doc.motivoRecusa = status === 'reprovado' ? motivoRecusa : null;
        doc.revisadoEm = new Date().toISOString();
        localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
        return { success: true, status, motivoRecusa };
      }
    }
    throw error;
  }
}

/**
 * RH anexa um documento (ex: Certidão de Antecedentes Criminais em PDF) diretamente a um candidato existente
 */
export async function anexarDocumentoCandidatoExistenteRH(candidatoId, file, tipoDocumento = 'antecedentes_criminais') {
  try {
    const formData = new FormData();
    formData.append('arquivo', file);
    formData.append('tipoDocumento', tipoDocumento);

    const res = await api.post(`/admissao/candidatos/${candidatoId}/documentos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  } catch (error) {
    console.warn('Falha na API ao anexar documento ao candidato, salvando localmente:', error.message);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
          if (!docsLocal[candidatoId]) docsLocal[candidatoId] = [];

          docsLocal[candidatoId] = docsLocal[candidatoId].filter((d) => d.tipoDocumento !== tipoDocumento);
          const novoDoc = {
            id: Date.now(),
            admissaoId: candidatoId,
            tipoDocumento,
            nomeOriginal: file.name,
            nomeSalvo: `local_${Date.now()}_${file.name}`,
            urlArquivo: reader.result,
            mimetype: file.type,
            tamanhoBytes: file.size,
            status: 'aprovado',
            enviadoEm: new Date().toISOString(),
          };
          docsLocal[candidatoId].push(novoDoc);
          localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
          resolve({ success: true, documento: novoDoc });
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(error);
      reader.readAsDataURL(file);
    });
  }
}

/**
 * Coordenação / Gestora firma o contrato de trabalho e efetiva a contratação
 */
export async function firmarContratoAdmissao(candidatoId, dados = {}) {
  try {
    const res = await api.patch(`/admissao/candidatos/${candidatoId}/firmar-contrato`, dados);
    return res.data;
  } catch (error) {
    console.warn('Falha na API ao firmar contrato, atualizando localmente:', error.message);
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const idx = listaLocal.findIndex((c) => String(c.id) === String(candidatoId));
    if (idx !== -1) {
      listaLocal[idx] = {
        ...listaLocal[idx],
        status: 'contrato_firmado',
        candidatoApto: true,
        contratoFirmadoEm: new Date().toISOString(),
        contratoFirmadoPor: dados.aprovadoPor || 'Coordenação RH',
        observacoesContrato: dados.observacoesContrato || '',
      };
      localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaLocal));

      // Aprova todos os documentos
      const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
      if (docsLocal[candidatoId]) {
        docsLocal[candidatoId] = docsLocal[candidatoId].map((d) => ({
          ...d,
          status: 'aprovado',
          revisadoEm: new Date().toISOString(),
          revisadoPor: dados.aprovadoPor || 'Coordenação RH',
        }));
        localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
      }

      return {
        success: true,
        status: 'contrato_firmado',
        contratoFirmadoEm: new Date().toISOString(),
      };
    }
    throw error;
  }
}

/**
 * RH exclui um convite de admissão
 */
export async function excluirCandidatoAdmissao(id) {
  try {
    const res = await api.delete(`/admissao/candidatos/${id}`);
    return res.data;
  } catch (error) {
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const filtrada = listaLocal.filter((c) => String(c.id) !== String(id));
    localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(filtrada));

    const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
    delete docsLocal[id];
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));

    return { success: true };
  }
}

/**
 * Gera mensagem formatada para envio via WhatsApp do RH para o candidato
 */
export function gerarMensagemWhatsAppConvite(candidato, linkAcessoCompleto) {
  const nome = candidato.nomeCandidato || 'Candidato(a)';
  const cargo = candidato.cargoPretendido ? ` para a vaga de *${candidato.cargoPretendido}*` : '';
  const filial = candidato.filial || 'Big Master';

  return (
    `👋 Olá, *${nome}*!\n\n` +
    `Aqui é da equipe de *Recursos Humanos da ${filial}*.\n\n` +
    `Parabéns pelo avanço em nosso processo seletivo${cargo}! 🎉\n\n` +
    `Para darmos continuidade à sua contratação, por gentileza acesse o link seguro abaixo pelo navegador do seu celular para preencher seus dados e enviar as fotos dos seus documentos:\n\n` +
    `🔗 *Acesse aqui:* ${linkAcessoCompleto}\n\n` +
    `📌 *Instruções importantes:*\n` +
    `• Não é necessário criar senha.\n` +
    `• Tire fotos nítidas dos documentos, sem reflexos ou sombras.\n` +
    `• O link é individual e temporário.\n\n` +
    `Qualquer dúvida, estamos à disposição por este canal. Boa sorte!`
  );
}

/**
 * Atualiza ou sincroniza em lote a lista de documentos de um candidato existente no RH
 */
export async function sincronizarDocumentosCandidatoRH(candidatoId, documentos = []) {
  try {
    const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');
    docsLocal[candidatoId] = documentos.map((d) => ({
      ...d,
      id: d.id || Date.now() + Math.floor(Math.random() * 1000),
      admissaoId: candidatoId,
      status: d.status || 'aprovado',
      enviadoEm: d.enviadoEm || new Date().toISOString(),
    }));
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));

    // Atualiza contadores no candidato local se existir
    const listaLocal = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const idx = listaLocal.findIndex((c) => String(c.id) === String(candidatoId));
    if (idx !== -1) {
      listaLocal[idx] = {
        ...listaLocal[idx],
        totalDocumentos: docsLocal[candidatoId].length,
        documentos: docsLocal[candidatoId],
      };
      localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaLocal));
    }

    return { success: true, documentos: docsLocal[candidatoId] };
  } catch (err) {
    console.error('Erro ao sincronizar documentos do candidato no RH:', err);
    return { success: false, error: err };
  }
}

