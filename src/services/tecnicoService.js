// src/services/tecnicoService.js
import axios from 'axios';

const STORAGE_KEY = 'jsa_tecnicos_db';
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export const ESPECIALIDADES_TECNICOS = [
  'Redes / Fibra Óptica & Infraestrutura',
  'CFTV & Segurança Eletrônica',
  'Suporte Técnico N1/N2 & Hardware',
  'Infraestrutura & Cabeamento Estruturado',
  'Servidores, Backup & Nuvem',
  'Eletricista / Automação / Nobreaks',
  'Atendimento Geral & Plantão Emergencial',
  'Terceirizado / Especialista Externo',
];

export const STATUS_TECNICOS = ['Ativo', 'Em Plantão', 'Férias', 'Inativo'];

export const TECNICOS_INICIAIS = [
  {
    id: 'tec-1',
    nome: 'Carlos Eduardo',
    especialidade: 'Redes / Fibra Óptica & Infraestrutura',
    telefone: '(11) 98765-4321',
    email: 'carlos.eduardo@jsa.com.br',
    cpf: '123.456.789-01',
    status: 'Ativo',
    filial: 'Todas',
    observacoes: 'Certificação Mikrotik MTCNA, NR-10 e NR-35.',
    criadoEm: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'tec-2',
    nome: 'Marcos Vinicius',
    especialidade: 'CFTV & Segurança Eletrônica',
    telefone: '(11) 97654-3210',
    email: 'marcos.vinicius@jsa.com.br',
    cpf: '234.567.890-12',
    status: 'Ativo',
    filial: 'Filial 1',
    observacoes: 'Especialista em câmeras IP Hikvision e Intelbras.',
    criadoEm: '2026-01-12T09:30:00.000Z',
  },
  {
    id: 'tec-3',
    nome: 'Roberto Souza',
    especialidade: 'Suporte Técnico N1/N2 & Hardware',
    telefone: '(11) 96543-2109',
    email: 'roberto.souza@jsa.com.br',
    cpf: '345.678.901-23',
    status: 'Ativo',
    filial: 'Filial 2',
    observacoes: 'Manutenção de computadores, impressoras e PDVs.',
    criadoEm: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'tec-4',
    nome: 'Equipe Suporte JSA',
    especialidade: 'Atendimento Geral & Plantão Emergencial',
    telefone: '(11) 95432-1098',
    email: 'suporte@jsa.com.br',
    cpf: '',
    status: 'Ativo',
    filial: 'Todas',
    observacoes: 'Equipe de plantão e suporte de prontidão.',
    criadoEm: '2026-01-01T00:00:00.000Z',
  },
];

function getLocalTecnicos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(TECNICOS_INICIAIS));
      return TECNICOS_INICIAIS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : TECNICOS_INICIAIS;
  } catch {
    return TECNICOS_INICIAIS;
  }
}

function setLocalTecnicos(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('jsa_tecnicos_updated', { detail: list }));
  } catch (err) {
    console.error('[TecnicoService] Erro ao salvar local:', err);
  }
}

export async function getTecnicos() {
  const localList = getLocalTecnicos();
  try {
    const res = await axios.get(`${API_BASE}/tecnicos`, { timeout: 3500 });
    if (Array.isArray(res.data) && res.data.length > 0) {
      setLocalTecnicos(res.data);
      return res.data;
    }
  } catch (err) {
    // Modo offline / servidor desligado
    console.warn('[TecnicoService] Servidor offline, usando cache local:', err.message);
  }
  return localList;
}

export async function salvarTecnico(tecnicoData) {
  let localList = getLocalTecnicos();
  const isEditing = Boolean(tecnicoData.id && localList.some((t) => t.id === tecnicoData.id));

  let savedItem = null;

  // 1. Tenta salvar na API
  try {
    if (isEditing) {
      const res = await axios.put(`${API_BASE}/tecnicos/${tecnicoData.id}`, tecnicoData, { timeout: 4000 });
      savedItem = res.data;
    } else {
      const payload = {
        ...tecnicoData,
        id: tecnicoData.id || `tec-${Date.now()}`,
      };
      const res = await axios.post(`${API_BASE}/tecnicos`, payload, { timeout: 4000 });
      savedItem = res.data;
    }
  } catch (err) {
    console.warn('[TecnicoService] API falhou ao salvar, gravando em cache local:', err.message);
  }

  // 2. Se a API não respondeu, cria localmente
  if (!savedItem) {
    if (isEditing) {
      savedItem = {
        ...tecnicoData,
        atualizadoEm: new Date().toISOString(),
      };
    } else {
      savedItem = {
        ...tecnicoData,
        id: tecnicoData.id || `tec-${Date.now()}`,
        criadoEm: new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
      };
    }
  }

  // 3. Atualiza localmente
  if (isEditing) {
    localList = localList.map((t) => (t.id === savedItem.id ? savedItem : t));
  } else {
    localList = [savedItem, ...localList];
  }
  setLocalTecnicos(localList);

  return savedItem;
}

export async function excluirTecnico(id) {
  try {
    await axios.delete(`${API_BASE}/tecnicos/${id}`, { timeout: 3500 });
  } catch (err) {
    console.warn('[TecnicoService] API falhou ao deletar, removendo local:', err.message);
  }

  const localList = getLocalTecnicos().filter((t) => t.id !== id);
  setLocalTecnicos(localList);
  return true;
}
