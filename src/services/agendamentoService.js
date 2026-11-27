// src/services/agendamentoService.js
import { api } from '../api/client';
import { getUser } from '../auth/auth';

const STORAGE_KEY = 'jsa_agendamentos_db';

const MOCK_INICIAIS = [
  {
    id: 1,
    protocolo: '#AGD-102941',
    clienteNome: 'Supermercado Big Master - Centro',
    clienteDocumento: '12.345.678/0001-90',
    clienteTelefone: '(66) 99874-5521',
    servicoTipo: 'Manutenção de PDV / Caixas',
    tecnicoResponsavel: 'Carlos Eduardo',
    filial: 'Filial 1',
    dataAgendamento: new Date().toISOString().slice(0, 10),
    horario: '09:30',
    turno: 'Manhã',
    endereco: 'Av. Brasil, 1200 - Centro',
    status: 'Em Andamento',
    prazoEstimado: new Date(Date.now() - 3600000).toISOString(), // Vencido (Vermelho)
    observacoes: 'Substituição da impressora térmica do Caixa 04 e revisão do leitor óptico.',
    criadoPor: 'Suporte JSA',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 2,
    protocolo: '#AGD-102942',
    clienteNome: 'Big Master - Filial 2 (Vila Operária)',
    clienteDocumento: '12.345.678/0002-71',
    clienteTelefone: '(66) 99654-1122',
    servicoTipo: 'Instalação de Câmeras CFTV',
    tecnicoResponsavel: 'Marcos Vinicius',
    filial: 'Filial 2',
    dataAgendamento: new Date().toISOString().slice(0, 10),
    horario: '14:00',
    turno: 'Tarde',
    endereco: 'Rua Fernando Corrêa, 850',
    status: 'Agendado',
    prazoEstimado: new Date(Date.now() + 1800000).toISOString(), // Faltando 30 min (Amarelo)
    observacoes: 'Instalação de 2 câmeras IP de alta resolução sobre a área de recebimento de cargas.',
    criadoPor: 'Prevenção de Perdas',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 3,
    protocolo: '#AGD-102943',
    clienteNome: 'Big Master - Filial 3 (Sagrada Família)',
    clienteDocumento: '12.345.678/0003-52',
    clienteTelefone: '(66) 99912-3344',
    servicoTipo: 'Calibração de Balanças',
    tecnicoResponsavel: 'Roberto Souza',
    filial: 'Filial 3',
    dataAgendamento: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    horario: '08:30',
    turno: 'Manhã',
    endereco: 'Av. dos Estudantes, 340',
    status: 'Agendado',
    prazoEstimado: new Date(Date.now() + 86400000 * 2).toISOString(), // Normal
    observacoes: 'Aferição periódica das balanças dos setores de Açougue e Hortifrúti.',
    criadoPor: 'Gerência Operacional',
    createdAt: new Date(Date.now() - 14400000).toISOString(),
  },
  {
    id: 4,
    protocolo: '#AGD-102940',
    clienteNome: 'Filial 4 - Parque das Nações',
    clienteDocumento: '12.345.678/0004-33',
    clienteTelefone: '(66) 99723-8899',
    servicoTipo: 'Suporte de Rede e Internet',
    tecnicoResponsavel: 'Carlos Eduardo',
    filial: 'Filial 4',
    dataAgendamento: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    horario: '10:00',
    turno: 'Manhã',
    endereco: 'Rua das Palmeiras, 110',
    status: 'Concluído',
    prazoEstimado: new Date(Date.now() - 86400000 + 7200000).toISOString(),
    relatoResolucao: 'Substituição completa do switch da gerência e recrimpagem dos cabos RJ45.',
    concluidoEm: new Date(Date.now() - 86400000 + 3600000).toISOString(),
    tecnicoFinalizador: 'Carlos Eduardo',
    observacoes: 'Substituição do Switch Gigabit da gerência e recrimpagem dos cabos de rede.',
    criadoPor: 'TI Central',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

function lerCacheLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_INICIAIS));
      return MOCK_INICIAIS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('[agendamentoService] Erro ao ler localStorage:', e);
    return MOCK_INICIAIS;
  }
}

function salvarCacheLocal(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    window.dispatchEvent(new CustomEvent('agendamentos-atualizados', { detail: { agendamentos: lista } }));
  } catch (e) {
    console.error('[agendamentoService] Erro ao gravar localStorage:', e);
  }
}

/**
 * Lista todos os agendamentos salvos (local ou sincronizados)
 */
export function listarAgendamentos() {
  return lerCacheLocal();
}

/**
 * Busca agendamento por ID
 */
export function obterAgendamentoPorId(id) {
  const lista = lerCacheLocal();
  return lista.find((a) => String(a.id) === String(id)) || null;
}

/**
 * Salva um novo agendamento
 */
export async function salvarAgendamento(dados) {
  const user = getUser();
  const lista = lerCacheLocal();

  const novoId = Date.now();
  const agoraRef = new Date();
  const mesNum = agoraRef.getMonth();
  const SIGLAS_MESES = ['JA', 'FE', 'MAR', 'AB', 'MAI', 'JU', 'JL', 'AG', 'SE', 'OU', 'NV', 'DE'];
  const siglaMes = SIGLAS_MESES[mesNum] || 'NV';
  const diaStr = String(agoraRef.getDate()).padStart(2, '0');
  const mesStr = String(mesNum + 1).padStart(2, '0');
  const anoStr = String(agoraRef.getFullYear());
  const countStr = String((lista?.length || 0) + 1).padStart(2, '0');
  const protocoloGerado = dados.protocolo || `${siglaMes}-${diaStr}${mesStr}-${anoStr}#${countStr}`;

  const novoAgendamento = {
    ...dados,
    id: dados.id || novoId,
    protocolo: protocoloGerado,
    criadoPor: dados.criadoPor || user?.name || user?.nome || 'Usuário Atual',
    usuarioNome: user?.name || user?.nome || 'Usuário Atual',
    usuarioWhatsapp: user?.whatsapp || user?.telefone || '',
    createdAt: new Date().toISOString(),
    status: dados.status || 'Agendado',
    turno: dados.turno || 'Manhã',
    filial: dados.filial || 'Filial 1',
  };

  const atualizada = [novoAgendamento, ...lista];
  salvarCacheLocal(atualizada);

  // Tenta persistir no backend MySQL via API
  try {
    const res = await api.post('/agendamentos', novoAgendamento);
    if (res.data && res.data.id) {
      // Atualiza ID do backend se for retornado
      const comIdApi = atualizada.map((item) =>
        item.protocolo === protocoloGerado ? { ...item, id: res.data.id, admissaoId: res.data.admissaoId } : item
      );
      salvarCacheLocal(comIdApi);
      return res.data;
    }
  } catch (err) {
    console.warn('[agendamentoService] Salvo offline/local:', err.message);

    // Sincronização local com RH Admissão Digital
    sincronizarAgendamentoComAdmissaoRH(novoAgendamento, protocoloGerado);
  }

  return novoAgendamento;
}

/**
 * Sincroniza os dados do agendamento / processo seletivo com o módulo de Admissão Digital do RH
 */
export function sincronizarAgendamentoComAdmissaoRH(agendamento, protocolo = '') {
  if (
    !agendamento.candidatoApto &&
    (!Array.isArray(agendamento.documentosAdmissao) || agendamento.documentosAdmissao.length === 0) &&
    agendamento.servicoTipo !== 'Entrevista de Emprego / Admissão'
  ) {
    return;
  }

  try {
    const STORAGE_ADMISSOES_KEY = 'jsa_rh_admissoes_local';
    const STORAGE_DOCS_KEY = 'jsa_rh_admissoes_docs_local';
    const listaAdm = JSON.parse(localStorage.getItem(STORAGE_ADMISSOES_KEY) || '[]');
    const docsLocal = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '{}');

    const prot = protocolo || agendamento.protocolo || '';

    // Localizar se já existe registro associado
    const idx = listaAdm.findIndex(
      (a) =>
        (agendamento.id && String(a.origemAgendamentoId) === String(agendamento.id)) ||
        (prot && a.agendamentoProtocolo === prot) ||
        (agendamento.clienteNome && a.nomeCandidato && a.nomeCandidato.toLowerCase() === agendamento.clienteNome.toLowerCase())
    );

    const documentos = Array.isArray(agendamento.documentosAdmissao) ? agendamento.documentosAdmissao : [];

    if (idx !== -1) {
      // Atualiza registro existente
      const admExistente = listaAdm[idx];
      listaAdm[idx] = {
        ...admExistente,
        nomeCandidato: agendamento.clienteNome || admExistente.nomeCandidato,
        emailCandidato: agendamento.emailCandidato || admExistente.emailCandidato || '',
        telefoneCandidato: agendamento.clienteTelefone || admExistente.telefoneCandidato || '',
        cpf: agendamento.clienteDocumento || admExistente.cpf || '',
        cargoPretendido: agendamento.cargoPretendido || admExistente.cargoPretendido || 'Entrevista de Emprego',
        setorPretendido: agendamento.setorPretendido || admExistente.setorPretendido || 'Geral',
        filial: agendamento.filial || admExistente.filial || 'Matriz',
        candidatoApto: Boolean(agendamento.candidatoApto),
        status: agendamento.candidatoApto ? 'aguardando_gestao' : admExistente.status,
        totalDocumentos: documentos.length,
        docsPendentes: documentos.length,
        updatedAt: new Date().toISOString(),
      };
      docsLocal[admExistente.id] = documentos;
    } else {
      // Cria novo registro de Admissão
      const token = Array.from(crypto.getRandomValues(new Uint8Array(24)))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const expiraEm = new Date();
      expiraEm.setDate(expiraEm.getDate() + 30);

      const novoId = Date.now();
      const novaAdm = {
        id: novoId,
        token,
        nomeCandidato: agendamento.clienteNome,
        emailCandidato: agendamento.emailCandidato || '',
        telefoneCandidato: agendamento.clienteTelefone || '',
        cpf: agendamento.clienteDocumento || '',
        cargoPretendido: agendamento.cargoPretendido || 'Entrevista de Emprego',
        setorPretendido: agendamento.setorPretendido || 'Geral',
        filial: agendamento.filial || 'Matriz',
        candidatoApto: Boolean(agendamento.candidatoApto),
        status: agendamento.candidatoApto ? 'aguardando_gestao' : 'pendente_envio',
        expiraEm: expiraEm.toISOString(),
        origemAgendamentoId: agendamento.id,
        agendamentoProtocolo: prot,
        criadoPor: agendamento.criadoPor || 'Agendamento RH',
        createdAt: new Date().toISOString(),
        totalDocumentos: documentos.length,
        docsAprovados: 0,
        docsReprovados: 0,
        docsPendentes: documentos.length,
      };

      listaAdm.unshift(novaAdm);
      docsLocal[novoId] = documentos;
    }

    localStorage.setItem(STORAGE_ADMISSOES_KEY, JSON.stringify(listaAdm));
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docsLocal));
  } catch (errAdmLocal) {
    console.warn('Erro ao sincronizar admissão com RH:', errAdmLocal);
  }
}

/**
 * Atualiza um agendamento existente
 */
export async function atualizarAgendamento(agendamentoAtualizado) {
  const lista = lerCacheLocal();
  const idx = lista.findIndex((a) => String(a.id) === String(agendamentoAtualizado.id));

  if (idx !== -1) {
    lista[idx] = {
      ...lista[idx],
      ...agendamentoAtualizado,
      updatedAt: new Date().toISOString(),
    };
    salvarCacheLocal([...lista]);
  }

  // Sincroniza contingência local com RH Admissão Digital
  sincronizarAgendamentoComAdmissaoRH(agendamentoAtualizado);

  // Tenta atualizar no backend MySQL
  try {
    await api.put(`/agendamentos/${agendamentoAtualizado.id}`, agendamentoAtualizado);
  } catch (err) {
    console.warn('[agendamentoService] Atualização persistida no cache local:', err.message);
  }

  return agendamentoAtualizado;
}

/**
 * Exclui um agendamento
 */
export async function excluirAgendamento(id) {
  const lista = lerCacheLocal();
  const novaLista = lista.filter((a) => String(a.id) !== String(id));
  salvarCacheLocal(novaLista);

  // Tenta remover no backend
  try {
    await api.delete(`/agendamentos/${id}`);
  } catch (err) {
    console.warn('[agendamentoService] Exclusão realizada no cache local:', err.message);
  }

  return true;
}

/**
 * Sincroniza os agendamentos do servidor MySQL com o cache local
 */
export async function sincronizarAgendamentosDoServidor() {
  try {
    const res = await api.get('/agendamentos');
    if (Array.isArray(res.data) && res.data.length > 0) {
      salvarCacheLocal(res.data);
      return res.data;
    } else {
      // Se servidor estiver vazio, mas houver cache local, envia o primeiro item ou mantém cache
      const local = lerCacheLocal();
      return local;
    }
  } catch (err) {
    console.warn('[agendamentoService] Falha ao sincronizar com servidor, usando cache:', err.message);
    return lerCacheLocal();
  }
}

/**
 * Calcula métricas para os KPI Cards
 */
export function calcularMetricasAgendamentos(agendamentos = []) {
  const hojeStr = new Date().toISOString().slice(0, 10);

  const total = agendamentos.length;
  const hoje = agendamentos.filter((a) => a.dataAgendamento === hojeStr).length;
  const agendados = agendamentos.filter((a) => a.status === 'Agendado' || a.status === 'Reagendado').length;
  const emAndamento = agendamentos.filter((a) => a.status === 'Em Andamento').length;
  const concluidos = agendamentos.filter((a) => a.status === 'Concluído').length;
  const cancelados = agendamentos.filter((a) => a.status === 'Cancelado').length;

  return {
    total,
    hoje,
    agendados,
    emAndamento,
    concluidos,
    cancelados,
  };
}

/**
 * Calcula o status de SLA / Prazo de execução do agendamento
 * Retorna se o agendamento está 'normal', 'amarelo' (alerta por proximidade de 1 dia, 1 hora ou 1 minuto)
 * ou 'vermelho' (vencido/atrasado).
 */
export function calcularStatusPrazo(agendamento, dataHoraReferencia = new Date()) {
  if (!agendamento) return { cor: 'normal', classe: '', texto: '', badge: null };

  // Se já estiver concluído ou cancelado, não fica vermelho nem amarelo
  if (agendamento.status === 'Concluído' || agendamento.status === 'Cancelado') {
    return {
      cor: 'concluido',
      classe: '',
      texto: agendamento.status === 'Concluído' ? 'Serviço Finalizado' : 'Cancelado',
      badge: null,
      isVencido: false,
      isAlerta: false,
    };
  }

  // Determina a data/hora do prazo estipulado
  let prazoDate = null;
  if (agendamento.prazoEstimado) {
    prazoDate = new Date(agendamento.prazoEstimado);
  } else if (agendamento.dataAgendamento) {
    const hora = agendamento.horario || '18:00';
    prazoDate = new Date(`${agendamento.dataAgendamento}T${hora}:00`);
  }

  if (!prazoDate || isNaN(prazoDate.getTime())) {
    return { cor: 'normal', classe: '', texto: 'Prazo não estipulado', badge: null, isVencido: false, isAlerta: false };
  }

  const nowMs = dataHoraReferencia.getTime();
  const prazoMs = prazoDate.getTime();
  const diffMs = prazoMs - nowMs;

  // CASO 1: VENCIDO / ATRASADO -> CONTAINER EM VERMELHO
  if (diffMs < 0) {
    const atrasoMin = Math.floor(Math.abs(diffMs) / 60000);
    let atrasoFmt = '';
    if (atrasoMin < 60) {
      atrasoFmt = `${atrasoMin} min${atrasoMin === 1 ? '' : 's'}`;
    } else if (atrasoMin < 1440) {
      const h = Math.floor(atrasoMin / 60);
      const m = atrasoMin % 60;
      atrasoFmt = m > 0 ? `${h}h ${m}m` : `${h}h`;
    } else {
      const d = Math.floor(atrasoMin / 1440);
      const h = Math.floor((atrasoMin % 1440) / 60);
      atrasoFmt = h > 0 ? `${d}d ${h}h` : `${d} dia${d === 1 ? '' : 's'}`;
    }

    return {
      cor: 'vermelho',
      classe: 'agd-container-vermelho',
      texto: `Atrasado há ${atrasoFmt}`,
      badge: `🚨 Prazo Vencido (${atrasoFmt})`,
      isVencido: true,
      isAlerta: false,
      diffMs,
    };
  }

  // CASO 2: ALERTA DE PROXIMIDADE -> CONTAINER EM AMARELO
  // Regra do usuário:
  // - "se for em minutos deixe em amarelo se faltar um minuto" (<= 1 minuto)
  // - "se for em horas deixe em amarelo fatando uma hora do informado" (<= 1 hora)
  // - "caso for em dias deixe o container em amarelo faltando um dia" (<= 1 dia / 24 horas)
  const UM_MINUTO_MS = 60 * 1000;
  const UMA_HORA_MS = 60 * 60 * 1000;
  const UM_DIA_MS = 24 * 60 * 60 * 1000;

  if (diffMs <= UM_DIA_MS) {
    let alertaFmt = '';
    if (diffMs <= UM_MINUTO_MS) {
      const segRestantes = Math.max(1, Math.floor(diffMs / 1000));
      alertaFmt = `⚠️ Faltando 1 minuto (${segRestantes}s)`;
    } else if (diffMs <= UMA_HORA_MS) {
      const minRestantes = Math.floor(diffMs / UM_MINUTO_MS);
      alertaFmt = `⚠️ Faltando 1 hora (${minRestantes}m restantes)`;
    } else {
      const horasRestantes = Math.floor(diffMs / UMA_HORA_MS);
      alertaFmt = `⚠️ Faltando 1 dia (${horasRestantes}h restantes)`;
    }

    return {
      cor: 'amarelo',
      classe: 'agd-container-amarelo',
      texto: alertaFmt,
      badge: alertaFmt,
      isVencido: false,
      isAlerta: true,
      diffMs,
    };
  }

  // CASO 3: DENTRO DO PRAZO REGULAR (NORMAL)
  const diasRestantes = Math.floor(diffMs / UM_DIA_MS);
  return {
    cor: 'normal',
    classe: '',
    texto: `Prazo em ${diasRestantes} dias`,
    badge: null,
    isVencido: false,
    isAlerta: false,
    diffMs,
  };
}

/**
 * Calcula o tempo de manutenção / duração do atendimento de um agendamento.
 */
export function calcularTempoManutencao(item) {
  if (!item) return '-';

  if (item.status === 'Cancelado') {
    return 'Cancelado (não executado)';
  }

  if (item.status === 'Agendado' || item.status === 'Reagendado') {
    return 'Pendente (aguardando início)';
  }

  try {
    let inicioMs = null;
    if (item.dataAgendamento && item.horario) {
      inicioMs = new Date(`${item.dataAgendamento}T${item.horario}:00`).getTime();
    } else if (item.createdAt) {
      inicioMs = new Date(item.createdAt).getTime();
    }

    let fimMs = null;
    if (item.status === 'Concluído') {
      if (item.concluidoEm) {
        fimMs = new Date(item.concluidoEm).getTime();
      } else if (inicioMs) {
        // Estimativa para demonstração caso não haja timestamp registrado
        fimMs = inicioMs + 90 * 60 * 1000; // 1h 30m
      }
    } else if (item.status === 'Em Andamento') {
      fimMs = Date.now();
    }

    if (!inicioMs || isNaN(inicioMs) || !fimMs || isNaN(fimMs)) {
      return item.status === 'Concluído' ? '1h 30m (estimado)' : 'Em andamento';
    }

    const diffMs = Math.max(0, fimMs - inicioMs);
    const diffMin = Math.max(1, Math.round(diffMs / 60000));

    if (diffMin < 60) {
      const txt = `${diffMin} min${diffMin === 1 ? '' : 's'}`;
      return item.status === 'Em Andamento' ? `Em andamento (${txt})` : txt;
    }

    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    const txt = m > 0 ? `${h}h ${m}m` : `${h}h`;
    return item.status === 'Em Andamento' ? `Em andamento (${txt})` : txt;
  } catch {
    return '-';
  }
}


