// src/services/salaoBelezaService.js
/**
 * SERVIÇO DE GESTÃO PARA SALÃO DE BELEZA & ESTÉTICA
 * JSA Soluções Tecnológicas © 2026
 *
 * Funcionalidades:
 * - Multi-salão personalizado por usuário/filial
 * - Grade e validação de disponibilidade e choque de horários
 * - Integração WhatsApp com leitura de QR Code
 * - Atendente Autônomo de IA para agendamento inteligente via WhatsApp
 */

import QRCode from 'qrcode';
import { getUser, listUsers } from '../auth/auth';
import { salvarConta, listarContas, atualizarConta } from './contasService';
import { sendTelegramEvent } from '../utils/telegram';
import { api } from '../api/client';
import {
  gerarQRCodeConexao,
  solicitarCodigoPareamentoBackend,
  sincronizarStatusBackend,
  listarContatosWhatsApp,
} from './whatsappWebService';

const STORAGE_SALOES_CONFIG = 'jsa_salao_config_';
const STORAGE_SALOES_AGENDAMENTOS = 'jsa_salao_agendamentos_';
const STORAGE_SALOES_SERVICOS = 'jsa_salao_servicos_';
const STORAGE_SALOES_PROFISSIONAIS = 'jsa_salao_profissionais_';
const STORAGE_SALOES_WPP = 'jsa_salao_wpp_';
const STORAGE_SALOES_CONVERSAS_IA = 'jsa_salao_conversas_ia_';

export const STORAGE_CATALOGO_SALOES = 'jsa_catalogo_saloes_v1';
export const STORAGE_USUARIOS_SALOES = 'jsa_vinculos_usuarios_saloes_v1';

// Canal BroadcastChannel para sincronização instantânea em tempo real entre abas / sessões
let salaoBroadcastChannel = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    salaoBroadcastChannel = new BroadcastChannel('jsa_salao_sync_channel');
  }
} catch (_) {}

/**
 * Notifica todas as abas e componentes sobre alterações cadastrais ou de configuração do salão
 */
export function notificarSincronizacaoSalao(dados = {}) {
  try {
    if (salaoBroadcastChannel) {
      salaoBroadcastChannel.postMessage({
        timestamp: Date.now(),
        ...dados,
      });
    }
  } catch (_) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('salao_alterado', { detail: dados }));
    window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: dados.config || dados }));
  }
}

/**
 * Assina atualizações em tempo real do salão
 */
export function assinarSincronizacaoSalao(callback) {
  if (typeof window === 'undefined') return () => {};

  const handleBroadcast = (evt) => {
    if (evt && evt.data) {
      callback(evt.data);
    }
  };

  const handleStorage = (evt) => {
    if (
      evt.key === STORAGE_CATALOGO_SALOES ||
      (evt.key && evt.key.startsWith(STORAGE_SALOES_CONFIG))
    ) {
      callback({ tipo: 'storage_change', key: evt.key });
    }
  };

  const handleCustomEvent = (evt) => {
    callback({ tipo: 'custom_event', detail: evt.detail });
  };

  if (salaoBroadcastChannel) {
    salaoBroadcastChannel.addEventListener('message', handleBroadcast);
  }
  window.addEventListener('storage', handleStorage);
  window.addEventListener('salao_alterado', handleCustomEvent);
  window.addEventListener('salao_config_alterada', handleCustomEvent);

  return () => {
    if (salaoBroadcastChannel) {
      salaoBroadcastChannel.removeEventListener('message', handleBroadcast);
    }
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('salao_alterado', handleCustomEvent);
    window.removeEventListener('salao_config_alterada', handleCustomEvent);
  };
}

// Categorias de Beleza & Estética
export const CATEGORIAS_SERVICOS = [
  'Cabelo Feminino',
  'Barbearia & Masculino',
  'Unhas & Nail Designer',
  'Spa & Bem-Estar',
  'Estética Facial & Corporal',
  'Makers & Maquiagem',
  'Sobrancelhas & Cílios',
  'Combos & Pacotes',
];

export const PUBLICOS_ALVO = ['Feminino', 'Masculino', 'Unissex'];

export const TIPOS_OFERTA = [
  { id: 'normal', label: 'Preço Normal', badge: 'Normal', cor: '#64748b' },
  { id: 'promocao', label: 'Promoção Especial', badge: '🎉 PROMOÇÃO', cor: '#ec4899' },
  { id: 'oferta', label: 'Oferta Relâmpago', badge: '🔥 OFERTA', cor: '#f59e0b' },
  { id: 'combo', label: 'Combo / Pacote', badge: '🎁 COMBO', cor: '#10b981' },
];

// Serviços e Combos padrão de referência para Salão, Barbearia, Spa, Estética e Makers
const SERVICOS_PADRAO = [
  // --- COMBOS & PACOTES ESPECIAIS ---
  {
    id: 'combo_vip_masc',
    nome: 'COMBO VIP: Cabelo + Barba + Sobrancelha',
    categoria: 'Combos & Pacotes',
    publico: 'Masculino',
    duracaoMinutos: 60,
    valor: 110.0,
    tipoOferta: 'combo',
    valorPromocional: 85.0,
    descricaoOferta: 'Corte Degradê + Barboterapia Toalha Quente + Alinhamento (Economia de R$ 25)',
    itensInclusos: 'Corte Fade, Barba com Toalha Quente, Sobrancelha Alinhada',
    descricao: 'Pacote completo masculino para visual impecável e barba alinhada.',
    destaque: true,
  },
  {
    id: 'combo_glamour_fem',
    nome: 'COMBO GLAMOUR: Escova + Manicure + Pedicure',
    categoria: 'Combos & Pacotes',
    publico: 'Feminino',
    duracaoMinutos: 75,
    valor: 145.0,
    tipoOferta: 'combo',
    valorPromocional: 115.0,
    descricaoOferta: 'Lavagem Especial + Escova Modelada + Unhas Completas (Economia de R$ 30)',
    itensInclusos: 'Lavagem com massagem, Escova Modelada, Manicure e Pedicure',
    descricao: 'Produção completa para o dia a dia e ocasiões especiais.',
    destaque: true,
  },
  {
    id: 'combo_makers_festa',
    nome: 'COMBO MAKERS: Make Glamour + Escova Modelada',
    categoria: 'Combos & Pacotes',
    publico: 'Feminino',
    duracaoMinutos: 90,
    valor: 235.0,
    tipoOferta: 'combo',
    valorPromocional: 185.0,
    descricaoOferta: 'Produção Artística (Makers) + Penteado/Escova para Eventos e Festas',
    itensInclusos: 'Maquiagem Social HD blindada, Cílios postiços, Escova Modelada',
    descricao: 'Pacote exclusivo para convidadas, formandas e aniversariantes.',
    destaque: true,
  },
  {
    id: 'combo_spa_day',
    nome: 'COMBO SPA DAY: Massagem + Spa dos Pés + Facial',
    categoria: 'Combos & Pacotes',
    publico: 'Unissex',
    duracaoMinutos: 90,
    valor: 290.0,
    tipoOferta: 'combo',
    valorPromocional: 219.0,
    descricaoOferta: 'Relaxamento total do corpo, pés e revitalização facial (Economia de R$ 71)',
    itensInclusos: 'Massagem Relaxante com óleos, Spa dos Pés com esfoliação, Higienização Facial',
    descricao: 'Experiência sensorial e revigorante para mente e corpo.',
    destaque: true,
  },

  // --- CABELO FEMININO ---
  {
    id: 'srv_corte_fem',
    nome: 'Corte Feminino & Escova Modelada',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 45,
    valor: 85.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Lavagem capilar relaxante, corte visagista personalizado e finalização com escova.',
    destaque: false,
  },
  {
    id: 'srv_coloracao',
    nome: 'Coloração & Mechas Iluminadas / Balayage',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 120,
    valor: 260.0,
    tipoOferta: 'promocao',
    valorPromocional: 220.0,
    descricaoOferta: 'Promoção Morena Iluminada / Loiro dos Sonhos com matização inclusa',
    itensInclusos: 'Descoloração segura, Tonalização/Matização, Escova de Fechamento',
    descricao: 'Técnicas avançadas de mechas, proteção Plex e reconstrução dos fios.',
    destaque: true,
  },
  {
    id: 'srv_hidratacao',
    nome: 'Cronograma Capilar & Hidratação Profunda',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 45,
    valor: 110.0,
    tipoOferta: 'oferta',
    valorPromocional: 89.9,
    descricaoOferta: 'Oferta Relâmpago: Nutrição Lipídica + Escova Modelada',
    itensInclusos: 'Aplicação de máscara profissional, touca térmica e escova',
    descricao: 'Reposição de massa e brilho espelhado para fios danificados ou ressecados.',
    destaque: false,
  },

  // --- BARBEARIA & MASCULINO ---
  {
    id: 'srv_corte_masc',
    nome: 'Corte Masculino Degradê / Fade & Visagismo',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 35,
    valor: 50.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Corte moderno na máquina e tesoura, degradê na navalha e finalização com pomada.',
    destaque: false,
  },
  {
    id: 'srv_barboterapia',
    nome: 'Barboterapia com Toalha Quente & Ozônio',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 35,
    valor: 45.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Esfoliação facial, toalha quente, navalhete descartável e pós-barba refrescante.',
    destaque: false,
  },

  // --- UNHAS & NAIL DESIGNER ---
  {
    id: 'srv_manicure',
    nome: 'Manicure & Pedicure Tradicional',
    categoria: 'Unhas & Nail Designer',
    publico: 'Unissex',
    duracaoMinutos: 50,
    valor: 60.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Cuticulagem impecável, lixamento técnico, hidratação profunda e esmaltação.',
    destaque: false,
  },
  {
    id: 'srv_alongamento_unhas',
    nome: 'Alongamento em Fibra de Vidro / Gel',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 90,
    valor: 180.0,
    tipoOferta: 'promocao',
    valorPromocional: 149.9,
    descricaoOferta: 'Promoção Nail Designer: Alongamento com Esmaltação em Gel Inclusa',
    itensInclusos: 'Estruturação em fibra, curvatura C e esmaltação em gel de alta duração',
    descricao: 'Unhas alongadas resistentes com acabamento fino e natural.',
    destaque: true,
  },
  {
    id: 'srv_spa_pes',
    nome: 'Spa dos Pés com Hidratação & Esfoliação',
    categoria: 'Unhas & Nail Designer',
    publico: 'Unissex',
    duracaoMinutos: 40,
    valor: 55.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Imersão aromática, esfoliação anti-rachadura, lixamento plantar e massagem podal.',
    destaque: false,
  },

  // --- SPA & BEM-ESTAR ---
  {
    id: 'srv_massagem_relax',
    nome: 'Massagem Relaxante com Aromaterapia',
    categoria: 'Spa & Bem-Estar',
    publico: 'Unissex',
    duracaoMinutos: 50,
    valor: 120.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Movimentos suaves com óleos essenciais para alívio de tensões e estresse.',
    destaque: false,
  },
  {
    id: 'srv_drenagem',
    nome: 'Drenagem Linfática Corporal Manual',
    categoria: 'Spa & Bem-Estar',
    publico: 'Unissex',
    duracaoMinutos: 50,
    valor: 130.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Eliminação de retenção de líquidos, desinchaço e ativação da circulação.',
    destaque: false,
  },

  // --- ESTÉTICA FACIAL & CORPORAL ---
  {
    id: 'srv_limpeza_pele',
    nome: 'Limpeza de Pele Profunda com Vapor de Ozônio',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 60,
    valor: 130.0,
    tipoOferta: 'promocao',
    valorPromocional: 110.0,
    descricaoOferta: 'Promoção Pele Renovada: Extração de Cravos + Alta Frequência',
    itensInclusos: 'Higienização, emoliência com ozônio, extração indolor e máscara calmante',
    descricao: 'Desintoxicação profunda, controle de oleosidade e renovação da cútis.',
    destaque: false,
  },

  // --- MAKERS & MAQUIAGEM ---
  {
    id: 'srv_make_social',
    nome: 'Maquiagem Social Glamour & Formandas (Makers)',
    categoria: 'Makers & Maquiagem',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 150.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Pele blindada de longa duração, técnicas de contorno, esfumado e cílios postiços.',
    destaque: false,
  },

  // --- SOBRANCELHAS & CÍLIOS ---
  {
    id: 'srv_sobrancelha',
    nome: 'Design de Sobrancelhas com Henna Natural',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 35,
    valor: 45.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Mapeamento facial visagista, alinhamento com linha e aplicação de henna orgânica.',
    destaque: false,
  },
  {
    id: 'srv_extensao_cilios',
    nome: 'Extensão de Cílios Fio a Fio / Volume Híbrido',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 90,
    valor: 160.0,
    tipoOferta: 'oferta',
    valorPromocional: 129.9,
    descricaoOferta: 'Oferta: Cílios com efeito natural e duradouro',
    itensInclusos: 'Isolamento fio a fio com cola antialérgica certificada',
    descricao: 'Olhar marcante, valorização expressiva e conforto para o dia a dia.',
    destaque: true,
  },
];

// Catálogo hiper-especializado Lash Design & Estética (12 procedimentos oficiais da Studio Cristina Cândido)
export const SERVICOS_PADRAO_LASH = [
  {
    id: 'lash_fio_a_fio',
    nome: 'Extensão de Cílios Fio a Fio Clássico',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 150, // 2h30 exatas
    valor: 160.0,
    tipoOferta: 'normal',
    descricao: 'Aplicação clássica de um fio sintético sobre cada fio natural isolado. Resultado sutil, elegante e natural.',
    destaque: true,
  },
  {
    id: 'lash_vol_brasileiro',
    nome: 'Extensão de Cílios Volume Brasileiro (Fios Y)',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 120, // 2h exatas
    valor: 180.0,
    tipoOferta: 'promocao',
    valorPromocional: 160.0,
    descricaoOferta: 'O queridinho das clientes: volume marcante com leveza dos fios tecnológicos Y',
    descricao: 'Proporciona preenchimento superior com extrema leveza e retenção prolongada.',
    destaque: true,
  },
  {
    id: 'lash_vol_russo',
    nome: 'Extensão de Cílios Volume Russo Artesanal',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 150, // 2h30 exatas
    valor: 220.0,
    tipoOferta: 'normal',
    descricao: 'Fans artesanais de 3D a 6D montados na hora com fios ultrafinos de 0.05mm a 0.07mm.',
    destaque: true,
  },
  {
    id: 'lash_mega_volume',
    nome: 'Extensão de Cílios Mega Volume VIP',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 180, // 3h exatas
    valor: 270.0,
    tipoOferta: 'normal',
    descricao: 'Densidade máxima e efeito bem pretinho, fans de 8D a 15D com fios 0.03mm de altíssima leveza.',
  },
  {
    id: 'lash_manut_15_dias',
    nome: 'Manutenção de Cílios (Até 15 Dias)',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 75, // 1h15 exata
    valor: 90.0,
    tipoOferta: 'normal',
    descricao: 'Higienização profunda, remoção de fios crescidos e preenchimento dos novos fios naturais (mínimo 50% de retenção).',
    destaque: true,
  },
  {
    id: 'lash_manut_21_dias',
    nome: 'Manutenção de Cílios (16 a 21 Dias)',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 90, // 1h30 exata
    valor: 110.0,
    tipoOferta: 'normal',
    descricao: 'Manutenção estendida até 21 dias. Acima de 21 dias é necessário agendar nova aplicação completa.',
  },
  {
    id: 'lash_remocao_quimica',
    nome: 'Remoção Química Segura com Gel/Creme',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 40,
    valor: 50.0,
    tipoOferta: 'normal',
    descricao: 'Remoção indolor com removedor em creme dermatológico sem danificar os fios naturais.',
  },
  {
    id: 'lash_lifting_botox',
    nome: 'Lash Lifting Nutritivo + Tintura + Botox',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 130.0,
    tipoOferta: 'promocao',
    valorPromocional: 110.0,
    descricaoOferta: 'Curvatura natural e tratamento dos próprios fios sem fios artificiais',
    descricao: 'Tratamento que curva, nutre e pigmenta os fios naturais por até 6 a 8 semanas.',
  },
  {
    id: 'lash_combo_fidelidade',
    nome: 'COMBO LASH VIP: 1 Aplicação + 2 Manutenções',
    categoria: 'Combos & Pacotes',
    publico: 'Feminino',
    duracaoMinutos: 150,
    valor: 360.0,
    tipoOferta: 'combo',
    valorPromocional: 310.0,
    descricaoOferta: 'Pacote Mensal Completo: Economia de R$ 50 no ciclo de 45 dias',
    itensInclusos: '1 Nova Aplicação (Volume à escolha) + 2 Manutenções de 15 dias',
    descricao: 'Garanta seus cílios perfeitos o mês inteiro com horário garantido e economia.',
    destaque: true,
  },
  {
    id: 'srv_make_social',
    nome: 'Maquiagem Social Glamour & Formandas (Makers)',
    categoria: 'Makers & Maquiagem',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 150.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Pele blindada de longa duração, técnicas de contorno, esfumado e cílios postiços.',
    destaque: false,
  },
  {
    id: 'srv_sobrancelha',
    nome: 'Design de Sobrancelhas com Henna Natural',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 35,
    valor: 45.0,
    tipoOferta: 'normal',
    valorPromocional: null,
    descricaoOferta: '',
    itensInclusos: '',
    descricao: 'Mapeamento facial visagista, alinhamento com linha e aplicação de henna orgânica.',
    destaque: false,
  },
  {
    id: 'srv_extensao_cilios',
    nome: 'Extensão de Cílios Fio a Fio / Volume Híbrido',
    categoria: 'Sobrancelhas & Cílios',
    publico: 'Feminino',
    duracaoMinutos: 90,
    valor: 160.0,
    tipoOferta: 'oferta',
    valorPromocional: 129.9,
    descricaoOferta: 'Oferta: Cílios com efeito natural e duradouro',
    itensInclusos: 'Isolamento fio a fio com cola antialérgica certificada',
    descricao: 'Olhar marcante, valorização expressiva e conforto para o dia a dia.',
    destaque: true,
  },
];

// Profissionais padrão
const PROFISSIONAIS_PADRAO = [
  { id: 'pro_ana', nome: 'Ana Paula Santos', especialidade: 'Cabeleireira & Colorista', telefone: '(66) 99654-1120', avatar: '👩‍🦰', cor: '#ec4899', ativo: true },
  { id: 'pro_juliana', nome: 'Juliana Mendes', especialidade: 'Manicure & Nail Designer', telefone: '(66) 99712-4433', avatar: '💅', cor: '#a855f7', ativo: true },
  { id: 'pro_marcos', nome: 'Marcos Vinícius', especialidade: 'Barbeiro & Visagista', telefone: '(66) 99887-5561', avatar: '💈', cor: '#3b82f6', ativo: true },
  { id: 'pro_camila', nome: 'Camila Rodrigues', especialidade: 'Esteticista & Sobrancelhas', telefone: '(66) 99923-8877', avatar: '✨', cor: '#10b981', ativo: true },
];

/**
 * Lista todos os usuários cadastrados no sistema para seleção de personalização pelo ADMIN
 */
export function listarUsuariosDoSistema() {
  try {
    const users = listUsers() || [];
    return users.map((u) => ({
      id: u.id || u.username || u.email,
      name: u.name || u.nome || u.username || 'Usuário Sem Nome',
      email: u.email || '',
      username: u.username || '',
      role: u.role || 'USER',
      whatsapp: u.whatsapp || u.telefone || '',
    }));
  } catch (e) {
    console.warn('Erro ao listar usuários do sistema:', e);
    return [];
  }
}

/**
 * Normaliza e obtém a chave única de identificação de um usuário
 */
export function obterChaveUsuario(userCustom = null) {
  if (!userCustom) {
    const logado = getUser() || {};
    return String(logado.id || logado.username || logado.email || 'usuario_padrao').trim().toLowerCase();
  }
  if (typeof userCustom === 'string') {
    return userCustom.trim().toLowerCase();
  }
  return String(userCustom.id || userCustom.username || userCustom.email || 'usuario_padrao').trim().toLowerCase();
}

/**
 * Lista todos os salões cadastrados no catálogo global
 */
export const PROFISSIONAL_PADRAO_CRISTINA = {
  id: 'pro_cristina_candido',
  nome: 'Cristina Cândido',
  especialidade: 'Esteticista & Sobrancelhas',
  telefone: '(65) 99623-0943',
  avatar: '👩‍🦱',
  cor: '#ec4899',
  ativo: true,
};

export const SALAO_PADRAO_CRISTINA = {
  id: 'salao_studio_cristina_candido',
  nome: 'STUDIO CRISCANDIDOLASH',
  slogan: 'Realçando sua beleza natural com sofisticação e excelência',
  responsavel: 'Cristina Candido',
  cidade: 'Tangará da Serra - MT',
  endereco: 'Av. Ismael José do Nascimento n 970-W Jd. Santa Lúcia',
  telefone: '(65) 99623-0943',
  whatsapp: '(65) 99623-0943',
  cnpj: '020.652.801-90',
  cpf: '020.652.801-90',
  email: 'cristinacandido2014@gmail.com',
  chavePix: '020.652.801-90',
  titularPix: 'Cristina Cândido',
  criadoPor: 'admin',
  criadoEm: '2026-11-27T00:00:00.000Z',
  membros: [
    'cristina',
    'cristina candido',
    'cristina cândido',
    'cristina cândido cândido',
    'cristinacandido',
    'cristina.candido',
    'cristinacandido2014@gmail.com',
    '(65) 99623-0943',
    '65996230943',
    '996230943',
  ],
  ramosAtivos: ['cilios'],
  ramoPrincipal: 'cilios',
  fotoEstabelecimento: null,
};

export function listarCatalogoSaloes() {
  const salaoPadrao = {
    id: 'salao_principal',
    nome: 'JSA Studio & Spa de Beleza',
    slogan: 'Realçando sua beleza natural com tecnologia e sofisticação',
    responsavel: 'Josafá Santos',
    cidade: 'Tangará da Serra - MT',
    telefone: '(66) 99654-1120',
    whatsapp: '(66) 99654-1120',
    cnpj: '12.345.678/0001-90',
    email: 'contato@salao.com.br',
    criadoPor: 'admin',
    criadoEm: '2026-01-01T00:00:00.000Z',
    membros: ['admin', '1', 'josafa', 'jsa'],
    ramosAtivos: ['cilios', 'esmaltacao', 'cabelo', 'barbearia', 'botox', 'spa'],
    ramoPrincipal: 'cilios',
    fotoEstabelecimento: null,
  };

  const raw = localStorage.getItem(STORAGE_CATALOGO_SALOES);
  if (raw) {
    try {
      const saloes = JSON.parse(raw);
      if (Array.isArray(saloes) && saloes.length > 0) {
        // Assegura que o container do Studio Cristina Candido esteja sempre disponível e com dados oficiais
        const idxCris = saloes.findIndex(
          (s) =>
            s.id === SALAO_PADRAO_CRISTINA.id ||
            normalizarTexto(s.nome).includes('cristina') ||
            normalizarTexto(s.nome).includes('cris') ||
            normalizarTexto(s.responsavel).includes('cristina')
        );
        if (idxCris === -1) {
          saloes.push(SALAO_PADRAO_CRISTINA);
          localStorage.setItem(STORAGE_CATALOGO_SALOES, JSON.stringify(saloes));
        } else {
          const atual = saloes[idxCris];
          const precisaAtualizar =
            atual.cnpj === '12.345.678/0001-90' ||
            !atual.endereco ||
            atual.nome === 'STUDIO CRISTINA CANDIDO' ||
            atual.nome === 'STUDIO CRISTINACANDIDOLASH' ||
            !atual.cpf ||
            !Array.isArray(atual.membros) ||
            !atual.membros.includes('cristinacandido2014@gmail.com');
          if (precisaAtualizar) {
            saloes[idxCris] = {
              ...SALAO_PADRAO_CRISTINA,
              ...atual,
              nome: (atual.nome && atual.nome !== 'STUDIO CRISTINA CANDIDO' && atual.nome !== 'STUDIO CRISTINACANDIDOLASH') ? atual.nome : SALAO_PADRAO_CRISTINA.nome,
              slogan: atual.slogan || SALAO_PADRAO_CRISTINA.slogan,
              cnpj: SALAO_PADRAO_CRISTINA.cnpj,
              cpf: SALAO_PADRAO_CRISTINA.cpf,
              email: SALAO_PADRAO_CRISTINA.email,
              endereco: SALAO_PADRAO_CRISTINA.endereco,
              cidade: SALAO_PADRAO_CRISTINA.cidade,
              telefone: SALAO_PADRAO_CRISTINA.telefone,
              whatsapp: SALAO_PADRAO_CRISTINA.whatsapp,
              chavePix: SALAO_PADRAO_CRISTINA.chavePix,
              titularPix: SALAO_PADRAO_CRISTINA.titularPix,
              membros: Array.from(new Set([...(atual.membros || []), ...SALAO_PADRAO_CRISTINA.membros])),
            };
            localStorage.setItem(STORAGE_CATALOGO_SALOES, JSON.stringify(saloes));
          }
        }
        return saloes;
      }
    } catch (e) {
      console.warn('Erro ao ler catálogo de salões:', e);
    }
  }

  const listaInicial = [salaoPadrao, SALAO_PADRAO_CRISTINA];
  salvarCatalogoSaloes(listaInicial);
  return listaInicial;
}

/**
 * Salva a lista de salões no catálogo local e sincroniza com o servidor
 */
export function salvarCatalogoSaloes(lista) {
  try {
    localStorage.setItem(STORAGE_CATALOGO_SALOES, JSON.stringify(lista));
    api.post('/saloes', { saloes: lista }).catch(() => {});
  } catch (e) {
    console.error('Erro ao salvar catálogo de salões:', e);
  }
}

/**
 * Sincroniza o catálogo de salões com o backend para refletir alterações em qualquer sessão
 */
export async function sincronizarCatalogoComBackend() {
  try {
    const resp = await api.get('/saloes');
    if (resp.data && Array.isArray(resp.data.saloes) && resp.data.saloes.length > 0) {
      const novosSaloes = resp.data.saloes;
      const rawLocal = localStorage.getItem(STORAGE_CATALOGO_SALOES);
      let mudou = rawLocal !== JSON.stringify(novosSaloes);

      localStorage.setItem(STORAGE_CATALOGO_SALOES, JSON.stringify(novosSaloes));

      // Sincroniza cada salão recebido com a sua respectiva configuração local
      novosSaloes.forEach((s) => {
        if (!s.id) return;
        const cfgKey = `${STORAGE_SALOES_CONFIG}${s.id}`;
        const rawCfg = localStorage.getItem(cfgKey);
        let cfg = {};
        try {
          cfg = rawCfg ? JSON.parse(rawCfg) : {};
        } catch (_) {}

        let alterouCfg = false;
        if (s.nome && cfg.nomeSalao !== s.nome) {
          cfg.nomeSalao = s.nome;
          alterouCfg = true;
        }
        if (s.slogan && cfg.slogan !== s.slogan) {
          cfg.slogan = s.slogan;
          alterouCfg = true;
        }
        if (s.endereco && cfg.endereco !== s.endereco) {
          cfg.endereco = s.endereco;
          alterouCfg = true;
        }
        if (s.cidade && cfg.cidade !== s.cidade) {
          cfg.cidade = s.cidade;
          alterouCfg = true;
        }
        if (s.telefone && cfg.telefone !== s.telefone) {
          cfg.telefone = s.telefone;
          alterouCfg = true;
        }
        if (s.cnpj && cfg.cnpj !== s.cnpj) {
          cfg.cnpj = s.cnpj;
          alterouCfg = true;
        }
        if (s.email && cfg.email !== s.email) {
          cfg.email = s.email;
          alterouCfg = true;
        }
        if (s.chavePix && cfg.chavePix !== s.chavePix) {
          cfg.chavePix = s.chavePix;
          alterouCfg = true;
        }
        if (s.responsavel && cfg.responsavel !== s.responsavel) {
          cfg.responsavel = s.responsavel;
          alterouCfg = true;
        }
        if (s.ramosAtivos && JSON.stringify(cfg.ramosAtivos) !== JSON.stringify(s.ramosAtivos)) {
          cfg.ramosAtivos = s.ramosAtivos;
          alterouCfg = true;
        }
        if (s.ramoPrincipal && cfg.ramoPrincipal !== s.ramoPrincipal) {
          cfg.ramoPrincipal = s.ramoPrincipal;
          alterouCfg = true;
        }
        if (s.fotoEstabelecimento !== undefined && cfg.fotoEstabelecimento !== s.fotoEstabelecimento) {
          cfg.fotoEstabelecimento = s.fotoEstabelecimento;
          alterouCfg = true;
        }
        if (s.config && typeof s.config === 'object') {
          cfg = { ...cfg, ...s.config };
          alterouCfg = true;
        }

        if (alterouCfg) {
          cfg.salaoId = s.id;
          cfg.atualizadoEm = new Date().toISOString();
          localStorage.setItem(cfgKey, JSON.stringify(cfg));
          mudou = true;
        }
      });

      if (mudou) {
        notificarSincronizacaoSalao({ tipo: 'catalogo_sincronizado', saloes: novosSaloes });
      }
      return novosSaloes;
    }
  } catch (err) {
    // Modo offline/silencioso
  }
  return listarCatalogoSaloes();
}

/**
 * Obtém o mapa de vínculos de usuário -> salão
 */
export function obterMapaVinculosUsuariosSaloes() {
  const raw = localStorage.getItem(STORAGE_USUARIOS_SALOES);
  if (raw) {
    try {
      return JSON.parse(raw) || {};
    } catch (e) {
      console.warn('Erro ao ler mapa de vínculos de salões:', e);
    }
  }
  return { admin: 'salao_principal', '1': 'salao_principal' };
}

/**
 * Salva o mapa de vínculos
 */
export function salvarMapaVinculosUsuariosSaloes(mapa) {
  try {
    localStorage.setItem(STORAGE_USUARIOS_SALOES, JSON.stringify(mapa));
  } catch (e) {
    console.error('Erro ao salvar mapa de vínculos:', e);
  }
}

/**
 * Atualiza campos de um salão específico no catálogo
 */
export function atualizarSalaoNoCatalogo(salaoId, camposAtualizados = {}) {
  const saloes = listarCatalogoSaloes();
  const idx = saloes.findIndex((s) => s.id === salaoId);
  if (idx !== -1) {
    saloes[idx] = {
      ...saloes[idx],
      ...camposAtualizados,
      atualizadoEm: new Date().toISOString(),
    };
    salvarCatalogoSaloes(saloes);

    // Envia atualização pontual para o backend
    api.post('/saloes/atualizar', { salaoId, campos: camposAtualizados }).catch(() => {});

    // Sincroniza também no storage de config
    const cfgKey = `${STORAGE_SALOES_CONFIG}${salaoId}`;
    const rawCfg = localStorage.getItem(cfgKey);
    if (rawCfg) {
      try {
        const cfg = JSON.parse(rawCfg);
        if (camposAtualizados.nome) cfg.nomeSalao = camposAtualizados.nome;
        if (camposAtualizados.slogan) cfg.slogan = camposAtualizados.slogan;
        if (camposAtualizados.endereco) cfg.endereco = camposAtualizados.endereco;
        if (camposAtualizados.cidade) cfg.cidade = camposAtualizados.cidade;
        if (camposAtualizados.telefone) cfg.telefone = camposAtualizados.telefone;
        if (camposAtualizados.cnpj) cfg.cnpj = camposAtualizados.cnpj;
        if (camposAtualizados.fotoEstabelecimento !== undefined) cfg.fotoEstabelecimento = camposAtualizados.fotoEstabelecimento;
        cfg.atualizadoEm = new Date().toISOString();
        localStorage.setItem(cfgKey, JSON.stringify(cfg));
      } catch (_) {}
    }

    notificarSincronizacaoSalao({ tipo: 'salao_alterado', salaoId, salao: saloes[idx], campos: camposAtualizados });
    return saloes[idx];
  }
  return null;
}

/**
 * Alterna ou define o status de bloqueio por falta de pagamento de um salão
 */
export function alternarBloqueioSalao(salaoId, bloquear = null, motivo = 'Falta de Pagamento da Mensalidade SYS_JSA') {
  const saloes = listarCatalogoSaloes();
  const idx = saloes.findIndex((s) => s.id === salaoId);
  if (idx !== -1) {
    const statusAtual = Boolean(saloes[idx].bloqueado || saloes[idx].bloqueadoPorFaltaPagamento);
    const novoStatus = bloquear !== null ? Boolean(bloquear) : !statusAtual;

    saloes[idx] = {
      ...saloes[idx],
      bloqueado: novoStatus,
      bloqueadoPorFaltaPagamento: novoStatus,
      motivoBloqueio: novoStatus ? motivo : null,
      dataBloqueio: novoStatus ? new Date().toISOString() : null,
      atualizadoEm: new Date().toISOString(),
    };
    salvarCatalogoSaloes(saloes);

    window.dispatchEvent(new CustomEvent('salao_status_alterado', { detail: saloes[idx] }));
    window.dispatchEvent(new CustomEvent('salao_alterado', { detail: saloes[idx] }));
    return saloes[idx];
  }
  return null;
}

/**
 * Exclui um salão do catálogo e remove vínculos com usuários
 */
export function excluirSalaoDoCatalogo(salaoId) {
  const saloes = listarCatalogoSaloes();
  const filtrados = saloes.filter((s) => s.id !== salaoId);
  salvarCatalogoSaloes(filtrados);

  // Limpa vínculos do mapa de usuários
  const mapa = obterMapaVinculosUsuariosSaloes();
  let alterouMapa = false;
  Object.keys(mapa).forEach((userKey) => {
    if (mapa[userKey] === salaoId) {
      delete mapa[userKey];
      alterouMapa = true;
    }
  });
  if (alterouMapa) {
    salvarMapaVinculosUsuariosSaloes(mapa);
  }

  window.dispatchEvent(new CustomEvent('salao_excluido', { detail: { salaoId } }));
  window.dispatchEvent(new CustomEvent('salao_alterado', { detail: { salaoId, excluido: true } }));
  return filtrados;
}

/**
 * Verifica se um salão está bloqueado por falta de pagamento
 */
export function salaoEstaBloqueado(salaoId) {
  if (!salaoId) return false;
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  return Boolean(salao?.bloqueado || salao?.bloqueadoPorFaltaPagamento);
}

// Normalizadores para comparações inteligentes e insensíveis a acentos/caracteres
export function normalizarTexto(txt) {
  if (!txt) return '';
  return String(txt)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function normalizarTelefone(tel) {
  if (!tel) return '';
  return String(tel).replace(/\D/g, '');
}

/**
 * Localiza de forma inteligente o container do salão de um usuário,
 * considerando nome do responsável (com ou sem acentos), telefone/whatsapp,
 * email, username, id, lista de membros e filiais cadastradas.
 */
export function encontrarSalaoDoUsuario(userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  if (!user || (!user.id && !user.username && !user.email && !user.name && !user.nome)) {
    return null;
  }

  const saloes = listarCatalogoSaloes();
  if (!Array.isArray(saloes) || saloes.length === 0) return null;

  const userKeys = [
    String(user.username || '').trim().toLowerCase(),
    String(user.id || '').trim().toLowerCase(),
    String(user.email || '').trim().toLowerCase(),
  ].filter(Boolean);

  const userNameNorm = normalizarTexto(user.name || user.nome);
  const userTelNorm = normalizarTelefone(user.whatsapp || user.telefone);
  const userEmailNorm = String(user.email || '').trim().toLowerCase();
  const filialNorm = normalizarTexto(user.filial);
  const mapa = obterMapaVinculosUsuariosSaloes();

  // 1. Busca por vínculo direto no mapa de usuários x salões
  for (const k of userKeys) {
    if (mapa[k] && mapa[k] !== 'salao_principal') {
      const sMap = saloes.find((s) => s.id === mapa[k]);
      if (sMap) return sMap;
    }
  }

  // 2. Busca no catálogo de salões por critérios inteligentes (responsável, telefone, email, membros)
  for (const s of saloes) {
    if (!s) continue;

    const membrosLower = Array.isArray(s.membros)
      ? s.membros.map((m) => String(m).trim().toLowerCase())
      : [];

    // a) Membro explícito na lista de membros do salão
    const ehMembro = userKeys.some((k) => membrosLower.includes(k));
    if (ehMembro) {
      return s;
    }

    // b) Nome do Responsável (insensível a acentos: ex: Cristina Cândido == Cristina Candido)
    if (userNameNorm && s.responsavel) {
      const sRespNorm = normalizarTexto(s.responsavel);
      if (
        userNameNorm === sRespNorm ||
        userNameNorm.includes(sRespNorm) ||
        sRespNorm.includes(userNameNorm)
      ) {
        // Auto-vincula para consultas subsequentes imediatas
        if (userKeys[0] && !membrosLower.includes(userKeys[0])) {
          s.membros = [...membrosLower, userKeys[0]];
          salvarCatalogoSaloes(saloes);
        }
        if (userKeys[0]) {
          mapa[userKeys[0]] = s.id;
          salvarMapaVinculosUsuariosSaloes(mapa);
        }
        return s;
      }
    }

    // c) Telefone / WhatsApp de contato do salão e do usuário
    if (userTelNorm && (s.telefone || s.whatsapp)) {
      const sTelNorm = normalizarTelefone(s.telefone || s.whatsapp);
      if (sTelNorm && (userTelNorm === sTelNorm || userTelNorm.endsWith(sTelNorm) || sTelNorm.endsWith(userTelNorm))) {
        if (userKeys[0] && !membrosLower.includes(userKeys[0])) {
          s.membros = [...membrosLower, userKeys[0]];
          salvarCatalogoSaloes(saloes);
        }
        if (userKeys[0]) {
          mapa[userKeys[0]] = s.id;
          salvarMapaVinculosUsuariosSaloes(mapa);
        }
        return s;
      }
    }

    // d) E-mail do salão correspondente ao e-mail do usuário
    if (userEmailNorm && s.email) {
      const sEmailNorm = String(s.email).trim().toLowerCase();
      if (userEmailNorm === sEmailNorm) {
        if (userKeys[0] && !membrosLower.includes(userKeys[0])) {
          s.membros = [...membrosLower, userKeys[0]];
          salvarCatalogoSaloes(saloes);
        }
        if (userKeys[0]) {
          mapa[userKeys[0]] = s.id;
          salvarMapaVinculosUsuariosSaloes(mapa);
        }
        return s;
      }
    }

    // e) Criador ou Dono do Salão
    if (s.criadoPor && userKeys.includes(String(s.criadoPor).trim().toLowerCase())) {
      return s;
    }
    if (s.usuarioId && userKeys.includes(String(s.usuarioId).trim().toLowerCase())) {
      return s;
    }

    // f) Filial associada ao nome do salão
    if (filialNorm && s.nome) {
      const sNomeNorm = normalizarTexto(s.nome);
      if (sNomeNorm && (sNomeNorm.includes(filialNorm) || filialNorm.includes(sNomeNorm))) {
        return s;
      }
    }

    // g) Nome do Salão associado diretamente ao nome do usuário (ex: "STUDIO CRISTINA CANDIDO" vs "Cristina Cândido")
    if (userNameNorm && s.nome) {
      const sNomeNorm = normalizarTexto(s.nome);
      if (
        sNomeNorm.includes(userNameNorm) ||
        (userNameNorm.length >= 4 && sNomeNorm.includes(userNameNorm.split(' ')[0]))
      ) {
        if (userKeys[0] && !membrosLower.includes(userKeys[0])) {
          s.membros = [...membrosLower, userKeys[0]];
          salvarCatalogoSaloes(saloes);
        }
        if (userKeys[0]) {
          mapa[userKeys[0]] = s.id;
          salvarMapaVinculosUsuariosSaloes(mapa);
        }
        return s;
      }
    }
  }

  // Fallback dedicado para identificação imediata de Cristina Cândido (Studio Cris Cândido Lash)
  if (
    userNameNorm.includes('cristina') ||
    userNameNorm.includes('cris') ||
    userKeys.some((k) => k.includes('cristina') || k.includes('cris') || k.includes('996230943')) ||
    (userTelNorm && userTelNorm.includes('996230943'))
  ) {
    const salaoCris = saloes.find(
      (s) =>
        s.id === SALAO_PADRAO_CRISTINA.id ||
        normalizarTexto(s.nome).includes('cristina') ||
        normalizarTexto(s.nome).includes('cris') ||
        normalizarTexto(s.responsavel).includes('cristina') ||
        normalizarTelefone(s.telefone || s.whatsapp).includes('996230943')
    ) || SALAO_PADRAO_CRISTINA;

    if (salaoCris) {
      const membrosAtuais = Array.isArray(salaoCris.membros) ? salaoCris.membros : [];
      if (userKeys[0] && !membrosAtuais.includes(userKeys[0])) {
        salaoCris.membros = [...membrosAtuais, userKeys[0]];
        salvarCatalogoSaloes(saloes);
      }
      if (userKeys[0]) {
        mapa[userKeys[0]] = salaoCris.id;
        salvarMapaVinculosUsuariosSaloes(mapa);
      }
      return salaoCris;
    }
  }

  // 3. Caso o usuário seja admin e haja mapa para o salão principal
  for (const k of userKeys) {
    if (mapa[k]) {
      const sMap = saloes.find((s) => s.id === mapa[k]);
      if (sMap && (user.role === 'ADMIN' || user.role === 'admin' || k === 'admin')) {
        return sMap;
      }
    }
  }

  return null;
}

/**
 * Verifica se um usuário possui algum salão vinculado
 */
export function usuarioTemSalaoVinculado(userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  const userKey = obterChaveUsuario(user);

  if (userKey === 'admin' || userKey === '1' || user.role === 'ADMIN' || user.role === 'admin') {
    return true;
  }

  const salao = encontrarSalaoDoUsuario(user);
  return Boolean(salao);
}

/**
 * Verifica se um usuário possui de fato um container de salão exclusivo criado no catálogo
 * (Usado para filtrar a listagem do admin e para liberar ou bloquear acesso)
 */
export function usuarioTemContainerSalaoCriado(userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  if (!user || (!user.id && !user.username && !user.email && !user.name && !user.nome)) {
    return false;
  }

  const userKey = String(user.username || user.id || user.email || '').trim().toLowerCase();
  // Caso especial para conta administrativa
  if (userKey === 'admin' || user.role === 'ADMIN' || user.role === 'admin') {
    return true;
  }

  const salao = encontrarSalaoDoUsuario(user);
  if (salao) return true;

  // Reconhecimento imediato para Cristina Cândido ou derivado
  const userNameNorm = normalizarTexto(user.name || user.nome);
  const userTelNorm = normalizarTelefone(user.whatsapp || user.telefone);
  if (
    userNameNorm.includes('cristina') ||
    userKey.includes('cristina') ||
    (userTelNorm && userTelNorm.includes('996230943'))
  ) {
    return true;
  }

  return false;
}

/**
 * Registra um chamado no sistema para criação de um novo container de salão
 * Notifica o Telegram do Admin e dispara mensagem via WhatsApp para suporte JSA
 */
export async function abrirChamadoCriacaoSalao(usuario, dadosSalao = {}) {
  const protocolo = Math.floor(100000 + Math.random() * 900000);
  const dataHora = new Date().toLocaleString('pt-BR');
  const nomeSalao = dadosSalao.nomeSalao?.trim() || 'Meu Salão de Beleza';
  const responsavel = dadosSalao.responsavel?.trim() || usuario?.name || usuario?.nome || 'Profissional';
  const whatsapp = dadosSalao.whatsapp?.trim() || usuario?.whatsapp || usuario?.telefone || '';
  const cidade = dadosSalao.cidade?.trim() || 'Tangará da Serra - MT';
  const ramo = dadosSalao.ramoDesejado || 'cilios';
  const obs = dadosSalao.observacao?.trim() || 'Solicitação de criação de container exclusivo para Salão de Beleza.';

  const novoChamado = {
    id: `CHM-SALAO-CRIAR-${Date.now()}`,
    protocolo,
    clienteNome: `${responsavel} • ${nomeSalao}`,
    clienteEmail: usuario?.email || 'contato@salao.com',
    whatsapp,
    categoria: 'Criação de Salão / Estabelecimento',
    prioridade: 'Alta',
    assunto: `[Novo Estabelecimento] Solicitação de Criação do Salão: ${nomeSalao}`,
    descricao: `SOLICITAÇÃO DE CRIAÇÃO DE CONTAINER DE SALÃO NO SISTEMA JSA\n\n` +
      `Nome Desejado do Salão: ${nomeSalao}\n` +
      `Responsável Técnico: ${responsavel}\n` +
      `WhatsApp para Contato / Atendimentos: ${whatsapp || '-'}\n` +
      `Cidade: ${cidade}\n` +
      `Segmento Desejado: ${ramo}\n` +
      `Observações: ${obs}\n\n` +
      `PROCEDIMENTO DO ADMIN:\n` +
      `Acesse "Beleza & Estética" no Painel Admin e clique em "+ Cadastrar Salão" para criar o container exclusivo e vincular este usuário.`,
    status: 'Aberto',
    dataCriacao: dataHora,
    respostas: [
      {
        autor: 'Sistema JSA',
        texto: `Chamado registrado com sucesso. Nossa equipe administrativa foi notificada para criar e liberar o container exclusivo do salão "${nomeSalao}".`,
        data: dataHora,
      },
    ],
    tipo: 'criacao_salao',
    usuarioId: usuario?.id || usuario?.username || 'usuario',
  };

  const raw = localStorage.getItem('chamados_db');
  const lista = raw ? JSON.parse(raw) : [];
  localStorage.setItem('chamados_db', JSON.stringify([novoChamado, ...lista]));

  try {
    await api.post('/chamados', novoChamado);
  } catch (errApi) {
    console.warn('Aviso ao sincronizar chamado de criação de salão na API:', errApi);
  }

  sendTelegramEvent({
    title: '✂️ Nova Solicitação de Criação de Salão / Estabelecimento',
    emoji: '✂️',
    lines: [
      `Nome do Salão: ${nomeSalao}`,
      `Responsável: ${responsavel}`,
      `WhatsApp: ${whatsapp || '-'}`,
      `Cidade: ${cidade}`,
      `Segmento: ${ramo}`,
      `Protocolo: #${protocolo}`,
      `Ação do Admin: Criar container no Painel Admin > Beleza e Estética`,
    ],
  });

  const textoZap =
    `Olá JSA Soluções Tecnológicas! 👋\n\n` +
    `Gostaria de solicitar a *Criação do Container do meu Salão* no sistema:\n\n` +
    `🏢 *Nome do Estabelecimento:* ${nomeSalao}\n` +
    `👤 *Responsável:* ${responsavel}\n` +
    `📱 *WhatsApp:* ${whatsapp || '-'}\n` +
    `📍 *Cidade:* ${cidade}\n` +
    `🎯 *Segmento Desejado:* ${ramo}\n` +
    `🎫 *Chamado Protocolo:* #${protocolo}\n` +
    `📅 *Data:* ${new Date().toLocaleDateString('pt-BR')}\n\n` +
    `Por favor, criar e liberar o container do meu estabelecimento para liberar o meu acesso. Obrigado!`;

  const urlZap = `https://wa.me/5565920040409?text=${encodeURIComponent(textoZap)}`;
  window.open(urlZap, '_blank');

  window.dispatchEvent(new CustomEvent('salao_chamado_criado', { detail: novoChamado }));
  return novoChamado;
}

/**
 * Resolve o identificador do salão com base no usuário logado ou selecionado
 */
export function obterIdSalaoUsuario(userCustom = null) {
  if (typeof userCustom === 'string' && userCustom.trim()) {
    return userCustom.trim();
  }

  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  const salaoInteligente = encontrarSalaoDoUsuario(user);
  if (salaoInteligente && salaoInteligente.id) {
    return salaoInteligente.id;
  }

  const userKey = obterChaveUsuario(userCustom);
  const mapa = obterMapaVinculosUsuariosSaloes();
  const saloes = listarCatalogoSaloes();

  if (mapa[userKey] && saloes.some((s) => s.id === mapa[userKey])) {
    return mapa[userKey];
  }

  const salaoMembro = saloes.find((s) => Array.isArray(s.membros) && s.membros.includes(userKey));
  if (salaoMembro) {
    mapa[userKey] = salaoMembro.id;
    salvarMapaVinculosUsuariosSaloes(mapa);
    return salaoMembro.id;
  }

  // Verifica se a filial do usuário corresponde a algum salão cadastrado
  if (user && user.filial) {
    const filialLower = String(user.filial).toLowerCase();
    const salaoPorFilial = saloes.find(
      (s) => filialLower.includes(String(s.nome).toLowerCase()) || filialLower.includes(String(s.id).toLowerCase())
    );
    if (salaoPorFilial) {
      mapa[userKey] = salaoPorFilial.id;
      salvarMapaVinculosUsuariosSaloes(mapa);
      return salaoPorFilial.id;
    }
  }

  // Fallback padrão: associa ao salão principal do sistema
  const salaoPadraoId = saloes[0]?.id || 'salao_principal';
  return salaoPadraoId;
}

/**
 * Retorna os dados completos do salão atualmente ativo para o usuário
 */
export function obterSalaoAtivo(userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  const salaoInteligente = encontrarSalaoDoUsuario(user);
  if (salaoInteligente) return salaoInteligente;

  // Reconhecimento imediato do salão de Cristina Cândido
  const userNameNorm = normalizarTexto(user.name || user.nome);
  const userTelNorm = normalizarTelefone(user.whatsapp || user.telefone);
  const userKey = String(user.username || user.id || user.email || '').trim().toLowerCase();
  if (
    userNameNorm.includes('cristina') ||
    userKey.includes('cristina') ||
    (userTelNorm && userTelNorm.includes('996230943'))
  ) {
    const saloes = listarCatalogoSaloes();
    const salaoCris = saloes.find(
      (s) =>
        s.id === SALAO_PADRAO_CRISTINA.id ||
        normalizarTexto(s.nome).includes('cristina') ||
        normalizarTexto(s.responsavel).includes('cristina')
    ) || SALAO_PADRAO_CRISTINA;
    return salaoCris;
  }

  const salaoId = obterIdSalaoUsuario(userCustom);
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (salao) return salao;

  // Fallback se ainda não estiver no catálogo
  const cfg = obterConfiguracaoSalao(userCustom);
  return {
    id: salaoId,
    nome: cfg.nomeSalao || 'Studio de Beleza',
    slogan: cfg.slogan || '',
    responsavel: cfg.responsavel || '',
    cidade: cfg.cidade || '',
    telefone: cfg.telefone || '',
    cnpj: cfg.cnpj || '',
    email: cfg.email || '',
    membros: [obterChaveUsuario(userCustom)],
    fotoEstabelecimento: cfg.fotoEstabelecimento || null,
  };
}

/**
 * Vincula um usuário a um salão existente
 */
export function vincularUsuarioAoSalao(userCustom, salaoId) {
  const userKey = obterChaveUsuario(userCustom);
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);

  if (!salao) {
    throw new Error('Salão não encontrado no catálogo.');
  }

  if (!Array.isArray(salao.membros)) {
    salao.membros = [];
  }
  if (!salao.membros.includes(userKey)) {
    salao.membros.push(userKey);
    salvarCatalogoSaloes(saloes);
  }

  const mapa = obterMapaVinculosUsuariosSaloes();
  mapa[userKey] = salaoId;
  salvarMapaVinculosUsuariosSaloes(mapa);

  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: { salaoId, userKey } }));
  return salao;
}

/**
 * Cria um novo salão independente e vincula o usuário criador a ele
 */
export function criarNovoSalao(dados, userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  const userKey = obterChaveUsuario(user);

  const novoId = `salao_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const nomeSalao = (dados.nome || dados.nomeSalao || `Studio ${user.name || user.nome || 'Beleza'}`).trim();

  const novoSalao = {
    id: novoId,
    nome: nomeSalao,
    slogan: dados.slogan || 'Realçando sua melhor versão com excelência e cuidado',
    responsavel: dados.responsavel || user.name || user.nome || 'Responsável',
    cidade: dados.cidade || 'Tangará da Serra - MT',
    endereco: dados.endereco || '',
    telefone: dados.telefone || user.whatsapp || user.telefone || '(66) 99723-5560',
    cnpj: dados.cnpj || dados.cpf || '12.345.678/0001-90',
    cpf: dados.cpf || dados.cnpj || '',
    email: dados.email || user.email || 'contato@salao.com.br',
    chavePix: dados.chavePix || dados.telefone || user.whatsapp || '(66) 99723-5560',
    criadoPor: userKey,
    criadoEm: new Date().toISOString(),
    membros: [userKey],
    fotoEstabelecimento: dados.fotoEstabelecimento || null,
  };

  const saloes = listarCatalogoSaloes();
  saloes.push(novoSalao);
  salvarCatalogoSaloes(saloes);

  // Inicializa configuração exclusiva para o novo salão
  const configNova = {
    salaoId: novoId,
    nomeSalao: novoSalao.nome,
    slogan: novoSalao.slogan,
    responsavel: novoSalao.responsavel,
    telefone: novoSalao.telefone,
    cnpj: novoSalao.cnpj,
    email: novoSalao.email,
    endereco: dados.endereco || 'Av. Brasil, Centro',
    cidade: novoSalao.cidade,
    horarioAbertura: '08:00',
    horarioFechamento: '19:00',
    horarioAtendimento: 'Segunda a Sábado das 08:00 às 19:00',
    intervaloMinutos: 30,
    diasFuncionamento: ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
    corTema: '#ec4899',
    chavePix: novoSalao.telefone,
    tipoChavePix: 'telefone',
    titularPix: novoSalao.nome,
    bancoPix: 'Banco Cora / Inter',
    cidadePix: novoSalao.cidade.split('-')[0].trim(),
    criadoPor: userKey,
    ano: 2026,
    fotoEstabelecimento: novoSalao.fotoEstabelecimento,
  };
  localStorage.setItem(`${STORAGE_SALOES_CONFIG}${novoId}`, JSON.stringify(configNova));

  // Inicializa com os procedimentos e profissionais padrão para já estar funcional
  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${novoId}`, JSON.stringify(SERVICOS_PADRAO));
  localStorage.setItem(`${STORAGE_SALOES_PROFISSIONAIS}${novoId}`, JSON.stringify(PROFISSIONAIS_PADRAO));
  localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${novoId}`, JSON.stringify([]));

  // Vincula o usuário ao novo salão
  const mapa = obterMapaVinculosUsuariosSaloes();
  mapa[userKey] = novoId;
  salvarMapaVinculosUsuariosSaloes(mapa);

  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: { salaoId: novoId, userKey } }));
  return novoSalao;
}

/**
 * Adiciona um usuário aos colaboradores/membros do salão
 */
export function adicionarUsuarioAoSalao(salaoId, userKey) {
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (!salao) throw new Error('Salão não encontrado.');

  if (!Array.isArray(salao.membros)) salao.membros = [];
  const keyNorm = String(userKey).trim().toLowerCase();
  if (!salao.membros.includes(keyNorm)) {
    salao.membros.push(keyNorm);
    salvarCatalogoSaloes(saloes);
  }

  // Atualiza também o mapeamento do usuário para apontar para este salão
  const mapa = obterMapaVinculosUsuariosSaloes();
  mapa[keyNorm] = salaoId;
  salvarMapaVinculosUsuariosSaloes(mapa);

  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: { salaoId, userKey: keyNorm } }));
  return salao;
}

/**
 * Remove um usuário dos membros do salão
 */
export function removerUsuarioDoSalao(salaoId, userKey) {
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (!salao) throw new Error('Salão não encontrado.');

  const keyNorm = String(userKey).trim().toLowerCase();
  if (Array.isArray(salao.membros)) {
    salao.membros = salao.membros.filter((m) => m !== keyNorm);
    salvarCatalogoSaloes(saloes);
  }

  const mapa = obterMapaVinculosUsuariosSaloes();
  if (mapa[keyNorm] === salaoId) {
    delete mapa[keyNorm];
    salvarMapaVinculosUsuariosSaloes(mapa);
  }

  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: { salaoId, userKey: keyNorm } }));
  return salao;
}

/**
 * Lista detalhes completos de todos os membros de um salão.
 * Mesmo com ADMIN acessando para validação e melhoria, exibe apenas
 * o Usuário Titular e seus atendentes, nunca o nome do criador/admin.
 */
export function listarMembrosCompletosDoSalao(salaoId, usuarioContexto = null) {
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (!salao) return [];

  if (!Array.isArray(salao.membros)) {
    salao.membros = [];
  }

  // Remove criador/admin do sistema da lista de membros do salão
  const membrosLimpos = salao.membros.filter((m) => {
    const k = String(m).trim().toLowerCase();
    return k !== 'admin' && k !== 'administrador do sistema';
  });

  const todosUsuarios = listarUsuariosDoSistema();

  // Garante que o Usuário Titular (de contexto ou responsável) conste na lista
  const userCtxKey = usuarioContexto && typeof usuarioContexto === 'object'
    ? String(usuarioContexto.username || usuarioContexto.id || '').trim().toLowerCase()
    : (typeof usuarioContexto === 'string' ? usuarioContexto.trim().toLowerCase() : '');

  if (userCtxKey && userCtxKey !== 'admin' && !membrosLimpos.includes(userCtxKey)) {
    membrosLimpos.unshift(userCtxKey);
  }

  // Se a lista estiver vazia, busca o usuário correspondente ao responsável do salão
  if (membrosLimpos.length === 0 && salao.responsavel) {
    const respLower = String(salao.responsavel).trim().toLowerCase();
    const userResp = todosUsuarios.find(
      (u) =>
        String(u.name || '').trim().toLowerCase() === respLower ||
        String(u.username || '').trim().toLowerCase() === respLower
    );
    if (userResp && userResp.username !== 'admin') {
      membrosLimpos.push(String(userResp.username || userResp.id).toLowerCase());
    }
  }

  // Verifica no mapa de vínculos se algum usuário não-admin pertence a este salão
  const mapa = obterMapaVinculosUsuariosSaloes();
  Object.keys(mapa).forEach((key) => {
    const k = String(key).trim().toLowerCase();
    if (mapa[key] === salaoId && k !== 'admin' && !membrosLimpos.includes(k)) {
      membrosLimpos.push(k);
    }
  });

  // Atualiza catálogo persistido removendo o admin de salao.membros
  if (JSON.stringify(salao.membros) !== JSON.stringify(membrosLimpos)) {
    salao.membros = membrosLimpos;
    salvarCatalogoSaloes(saloes);
  }

  // Mapeia detalhes de cada membro garantindo a distinção entre Titular e Atendentes
  const listaMapeada = membrosLimpos.map((membroKey, index) => {
    const keyNorm = String(membroKey).trim().toLowerCase();
    const usuarioEncontrado = todosUsuarios.find(
      (u) =>
        String(u.id).toLowerCase() === keyNorm ||
        String(u.username).toLowerCase() === keyNorm ||
        String(u.email).toLowerCase() === keyNorm
    );

    if (usuarioEncontrado) {
      return {
        ...usuarioEncontrado,
        chave: keyNorm,
        ehTitular: index === 0,
        ehAtendente: index > 0,
        ehCriador: false,
      };
    }

    return {
      id: keyNorm,
      chave: keyNorm,
      name: salao.responsavel || `Profissional (${keyNorm})`,
      username: keyNorm,
      email: '',
      role: 'USER',
      whatsapp: salao.telefone || '',
      ehTitular: index === 0,
      ehAtendente: index > 0,
      ehCriador: false,
    };
  });

  // Se ainda estiver vazia (salão sem nenhum usuário cadastrado ainda), cria o Usuário Titular a partir do salão
  if (listaMapeada.length === 0) {
    const nomeTitular = salao.responsavel || salao.nome || 'Usuário Titular';
    const chaveTitular = salao.responsavel ? String(salao.responsavel).toLowerCase().replace(/\s+/g, '.') : 'titular';
    listaMapeada.push({
      id: chaveTitular,
      chave: chaveTitular,
      name: nomeTitular,
      username: chaveTitular,
      email: salao.email || '',
      role: 'USER',
      whatsapp: salao.telefone || '',
      ehTitular: true,
      ehAtendente: false,
      ehCriador: false,
    });
  }

  return listaMapeada;
}

/**
 * Obtém as configurações do salão personalizado
 */
export function obterConfiguracaoSalao(userCustom = null) {
  const user = userCustom && typeof userCustom === 'object' ? userCustom : getUser() || {};
  const salaoId = obterIdSalaoUsuario(userCustom);
  const raw = localStorage.getItem(`${STORAGE_SALOES_CONFIG}${salaoId}`);

  // Consulta salão correspondente no catálogo oficial para garantir fidelidade cadastral
  const saloes = listarCatalogoSaloes();
  let salaoOficial = saloes.find((s) => s.id === salaoId);
  if (!salaoOficial && userCustom) {
    salaoOficial = encontrarSalaoDoUsuario(userCustom) || obterSalaoAtivo(userCustom);
  }
  const isCris =
    salaoId === SALAO_PADRAO_CRISTINA.id ||
    normalizarTexto(user.name || user.nome).includes('cristina') ||
    (salaoOficial && normalizarTexto(salaoOficial.nome).includes('cristina'));

  if (isCris && !salaoOficial) {
    salaoOficial = SALAO_PADRAO_CRISTINA;
  }

  if (raw) {
    try {
      const cfg = JSON.parse(raw);
      // Se salaoOficial existe, sobrepõe dados cadastrais homologados caso cfg contenha mock ou esteja desatualizado
      if (salaoOficial) {
        cfg.nomeSalao = salaoOficial.nome || cfg.nomeSalao;
        if (salaoOficial.slogan) cfg.slogan = salaoOficial.slogan;
        if (salaoOficial.responsavel) cfg.responsavel = salaoOficial.responsavel;
        if (salaoOficial.endereco) cfg.endereco = salaoOficial.endereco;
        if (salaoOficial.cidade) cfg.cidade = salaoOficial.cidade;
        if (salaoOficial.telefone || salaoOficial.whatsapp) cfg.telefone = salaoOficial.telefone || salaoOficial.whatsapp;
        if (salaoOficial.cnpj || salaoOficial.cpf) cfg.cnpj = salaoOficial.cnpj || salaoOficial.cpf;
        if (salaoOficial.email) cfg.email = salaoOficial.email;
        if (salaoOficial.chavePix) cfg.chavePix = salaoOficial.chavePix;
        if (salaoOficial.titularPix) cfg.titularPix = salaoOficial.titularPix;
        if (salaoOficial.fotoEstabelecimento !== undefined) cfg.fotoEstabelecimento = salaoOficial.fotoEstabelecimento;
        if (salaoOficial.ramosAtivos) cfg.ramosAtivos = salaoOficial.ramosAtivos;
        if (salaoOficial.ramoPrincipal) cfg.ramoPrincipal = salaoOficial.ramoPrincipal;
        if (salaoOficial.segmento) cfg.segmento = salaoOficial.segmento;
      }
      if (isCris) {
        cfg.titularPix = 'Cristina Cândido';
      }
      if (!cfg.cnpj) cfg.cnpj = salaoOficial?.cnpj || (isCris ? '020.652.801-90' : '12.345.678/0001-90');
      if (!cfg.email) cfg.email = salaoOficial?.email || user.email || (isCris ? 'cristinacandido2014@gmail.com' : 'contato@salao.com.br');
      if (!cfg.endereco) cfg.endereco = salaoOficial?.endereco || (isCris ? 'Av. Ismael José do Nascimento n 970-W Jd. Santa Lúcia' : 'Av. Brasil, 1420 - Centro');
      if (!cfg.cidade) cfg.cidade = salaoOficial?.cidade || 'Tangará da Serra - MT';
      if (!cfg.horarioAtendimento) cfg.horarioAtendimento = `${cfg.horarioAbertura || '08:00'} às ${cfg.horarioFechamento || '19:00'} (Segunda a Sábado)`;

      localStorage.setItem(`${STORAGE_SALOES_CONFIG}${salaoId}`, JSON.stringify(cfg));
      return cfg;
    } catch (e) {
      console.warn('Erro ao ler config do salão:', e);
    }
  }

  // Configuração padrão personalizada com o nome do usuário e dados homologados
  const nomeUsuario = user.name || user.nome || (isCris ? 'Cristina Candido' : 'Profissional');
  const configPadrao = {
    salaoId,
    nomeSalao: salaoOficial?.nome || (isCris ? SALAO_PADRAO_CRISTINA.nome : `Studio ${nomeUsuario} • Beleza & Estética`),
    slogan: salaoOficial?.slogan || (isCris ? SALAO_PADRAO_CRISTINA.slogan : 'Realçando sua melhor versão com excelência e cuidado'),
    responsavel: salaoOficial?.responsavel || (isCris ? SALAO_PADRAO_CRISTINA.responsavel : nomeUsuario),
    telefone: salaoOficial?.telefone || salaoOficial?.whatsapp || user.whatsapp || user.telefone || (isCris ? SALAO_PADRAO_CRISTINA.telefone : '(66) 99723-5560'),
    cnpj: salaoOficial?.cnpj || (isCris ? SALAO_PADRAO_CRISTINA.cnpj : '12.345.678/0001-90'),
    email: salaoOficial?.email || user.email || (isCris ? SALAO_PADRAO_CRISTINA.email : 'contato@salao.com.br'),
    endereco: salaoOficial?.endereco || (isCris ? SALAO_PADRAO_CRISTINA.endereco : 'Av. Brasil, 1420 - Centro'),
    cidade: salaoOficial?.cidade || (isCris ? SALAO_PADRAO_CRISTINA.cidade : 'Tangará da Serra - MT'),
    horarioAbertura: '08:00',
    horarioFechamento: '19:00',
    horarioAtendimento: 'Segunda a Sábado das 08:00 às 19:00',
    intervaloMinutos: 30,
    diasFuncionamento: ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'], // dom fechado
    corTema: '#ec4899', // Rosa glamour
    chavePix: salaoOficial?.chavePix || (isCris ? SALAO_PADRAO_CRISTINA.chavePix : user.whatsapp || user.telefone || '(66) 99723-5560'),
    tipoChavePix: isCris ? 'cpf' : 'telefone',
    titularPix: isCris ? 'Cristina Cândido' : (salaoOficial?.titularPix || salaoOficial?.responsavel || salaoOficial?.nome || `Studio ${nomeUsuario}`),
    bancoPix: 'Banco Cora / Inter',
    cidadePix: 'Tangará da Serra',
    segmento: salaoOficial?.ramoPrincipal || 'cilios',
    criadoPor: 'JSA Soluções Tecnológicas',
    ano: 2026,
  };

  localStorage.setItem(`${STORAGE_SALOES_CONFIG}${salaoId}`, JSON.stringify(configPadrao));
  return configPadrao;
}

/**
 * Salva as configurações do salão
 */
export function salvarConfiguracaoSalao(novaConfig, userCustom = null) {
  const salaoId = typeof userCustom === 'string' && userCustom.trim() ? userCustom.trim() : obterIdSalaoUsuario(userCustom);
  const atual = obterConfiguracaoSalao(userCustom);
  const mesclado = {
    ...atual,
    ...novaConfig,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };

  const isCris =
    salaoId === SALAO_PADRAO_CRISTINA.id ||
    (mesclado.nomeSalao && normalizarTexto(mesclado.nomeSalao).includes('cristina')) ||
    (mesclado.responsavel && normalizarTexto(mesclado.responsavel).includes('cristina'));

  if (isCris || (mesclado.titularPix && normalizarTexto(mesclado.titularPix).includes('cristina'))) {
    mesclado.titularPix = 'Cristina Cândido';
  }

  localStorage.setItem(`${STORAGE_SALOES_CONFIG}${salaoId}`, JSON.stringify(mesclado));

  // Sincroniza dados no catálogo global de salões
  atualizarSalaoNoCatalogo(salaoId, {
    nome: mesclado.nomeSalao,
    slogan: mesclado.slogan,
    responsavel: mesclado.responsavel,
    telefone: mesclado.telefone,
    cidade: mesclado.cidade,
    endereco: mesclado.endereco,
    cnpj: mesclado.cnpj,
    cpf: mesclado.cnpj,
    email: mesclado.email,
    chavePix: mesclado.chavePix,
    titularPix: mesclado.titularPix,
    fotoEstabelecimento: mesclado.fotoEstabelecimento,
  });

  notificarSincronizacaoSalao({ tipo: 'salao_config_alterada', salaoId, config: mesclado });

  return mesclado;
}

/**
 * Detecta se o salão é especializado em Estética de Cílios & Lash Design (ex: STUDIO CRISCANDIDOLASH)
 */
export function ehLashSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  if (
    salaoId === 'salao_studio_cristina_candido' ||
    salaoId === SALAO_PADRAO_CRISTINA.id ||
    String(salaoId).toLowerCase().includes('cristina') ||
    String(salaoId).toLowerCase().includes('cris') ||
    String(salaoId).toLowerCase().includes('lash')
  ) {
    return true;
  }
  try {
    const saloes = listarCatalogoSaloes();
    const salao = saloes.find((s) => s.id === salaoId);
    if (salao) {
      if (salao.ramoPrincipal === 'cilios') return true;
      const ramos = Array.isArray(salao.ramosAtivos) ? salao.ramosAtivos : [];
      if (ramos.length === 1 && ramos[0] === 'cilios') return true;
      const nomeNorm = String(salao.nome || '').toLowerCase();
      if (
        nomeNorm.includes('lash') ||
        nomeNorm.includes('cilios') ||
        nomeNorm.includes('cílios') ||
        nomeNorm.includes('cristina') ||
        nomeNorm.includes('cris')
      ) {
        return true;
      }
    }
  } catch (e) {}
  return false;
}

/**
 * Lista os serviços do salão
 */
export function listarServicos(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`);
  const ehLash = ehLashSalao(salaoId);

  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) {
        if (ehLash) {
          // Garante que TODOS os 12 procedimentos oficiais estejam disponíveis para o estúdio de cílios
          const nomesExistentes = new Set(list.map((s) => String(s.nome || '').toLowerCase().trim()));
          let atualizou = false;
          SERVICOS_PADRAO_LASH.forEach((sLash) => {
            const nomeNorm = String(sLash.nome || '').toLowerCase().trim();
            if (!nomesExistentes.has(nomeNorm)) {
              list.push({ ...sLash });
              nomesExistentes.add(nomeNorm);
              atualizou = true;
            }
          });
          if (atualizou) {
            localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(list));
          }
        }
        return list;
      }
    } catch (e) { }
  }
  // Se ainda não inicializado para este salão, salva os procedimentos padrão iniciais
  const padraoInicial = ehLash ? SERVICOS_PADRAO_LASH : SERVICOS_PADRAO;
  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(padraoInicial));
  return padraoInicial;
}

/**
 * Restaura os procedimentos para o catálogo padrão completo de Salão, Barbearia, Spa, Estética e Makers
 */
export function restaurarServicosPadrao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const ehLash = ehLashSalao(salaoId);
  const catalogoBase = ehLash ? SERVICOS_PADRAO_LASH : SERVICOS_PADRAO;
  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(catalogoBase));
  window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos: catalogoBase } }));
  return catalogoBase;
}

/**
 * Salva ou atualiza um serviço / procedimento / combo
 */
export function salvarServico(servico, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const servicos = listarServicos(salaoId);
  const index = servicos.findIndex((s) => s.id === servico.id);

  const valorBase = Number(servico.valor) || 0;
  const valorPromoNum = servico.valorPromocional !== undefined && servico.valorPromocional !== null && servico.valorPromocional !== ''
    ? Number(servico.valorPromocional)
    : null;

  const item = {
    ...servico,
    id: servico.id || `srv_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    nome: servico.nome ? String(servico.nome).trim() : 'Novo Procedimento',
    categoria: servico.categoria || 'Cabelo Feminino',
    publico: servico.publico || 'Unissex',
    duracaoMinutos: Number(servico.duracaoMinutos) || 30,
    valor: valorBase,
    tipoOferta: servico.tipoOferta || 'normal', // 'normal' | 'promocao' | 'oferta' | 'combo'
    valorPromocional: valorPromoNum,
    descricaoOferta: servico.descricaoOferta ? String(servico.descricaoOferta).trim() : '',
    itensInclusos: servico.itensInclusos ? String(servico.itensInclusos).trim() : '',
    descricao: servico.descricao ? String(servico.descricao).trim() : '',
    destaque: Boolean(servico.destaque),
    atualizadoEm: new Date().toISOString(),
  };

  if (index >= 0) {
    servicos[index] = item;
  } else {
    servicos.unshift(item); // adiciona no topo
  }

  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(servicos));
  window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos } }));
  return item;
}

/**
 * Exclui um serviço
 */
export function excluirServico(servicoId, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const servicos = listarServicos(salaoId).filter((s) => s.id !== servicoId);
  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(servicos));
  window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos } }));
  return true;
}

/**
 * Lista profissionais da equipe
 */
export function listarProfissionais(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_PROFISSIONAIS}${salaoId}`);
  const ehLash = ehLashSalao(salaoId);

  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) {
        if (ehLash) {
          const temCris = list.some((p) => normalizarTexto(p.nome).includes('cristina') || normalizarTexto(p.nome).includes('cris'));
          if (!temCris) {
            list.unshift(PROFISSIONAL_PADRAO_CRISTINA);
            localStorage.setItem(`${STORAGE_SALOES_PROFISSIONAIS}${salaoId}`, JSON.stringify(list));
          }
        }
        return list;
      }
    } catch (e) { }
  }

  const padrao = ehLash ? [PROFISSIONAL_PADRAO_CRISTINA] : PROFISSIONAIS_PADRAO;
  localStorage.setItem(`${STORAGE_SALOES_PROFISSIONAIS}${salaoId}`, JSON.stringify(padrao));
  return padrao;
}

/**
 * Salva ou atualiza um profissional
 */
export function salvarProfissional(profissional, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const profissionais = listarProfissionais(salaoId);
  const index = profissionais.findIndex((p) => p.id === profissional.id);
  const item = {
    ...profissional,
    id: profissional.id || `pro_${Date.now()}`,
    ativo: profissional.ativo !== false,
  };

  if (index >= 0) {
    profissionais[index] = item;
  } else {
    profissionais.push(item);
  }

  localStorage.setItem(`${STORAGE_SALOES_PROFISSIONAIS}${salaoId}`, JSON.stringify(profissionais));
  return item;
}

/**
 * Exclui profissional
 */
export function excluirProfissional(profissionalId, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const profissionais = listarProfissionais(salaoId).filter((p) => p.id !== profissionalId);
  localStorage.setItem(`${STORAGE_SALOES_PROFISSIONAIS}${salaoId}`, JSON.stringify(profissionais));
  return true;
}

/**
 * Converte HH:MM em minutos desde 00:00
 */
function horaParaMinutos(horaStr) {
  if (!horaStr) return 0;
  const [h, m] = horaStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Converte minutos para HH:MM
 */
function minutosParaHora(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Lista todos os agendamentos do salão
 */
export function listarAgendamentos(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`);
  const ehLash = ehLashSalao(salaoId);

  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        if (ehLash) {
          // Remove agendamentos de corte/cabelo genéricos caso tenham sido herdados de fallback antigo
          const filtrados = list.filter((a) => !String(a.servicoNome || '').toLowerCase().includes('corte') && a.profissionalNome !== 'Ana Paula Santos');
          if (filtrados.length !== list.length) {
            localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(filtrados));
            return filtrados;
          }
        }
        return list.sort((a, b) => {
          const dtA = `${a.data}T${a.horario || '00:00'}`;
          const dtB = `${b.data}T${b.horario || '00:00'}`;
          return new Date(dtA) - new Date(dtB);
        });
      }
    } catch (e) { }
  }

  if (ehLash) {
    const limpa = [];
    localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(limpa));
    return limpa;
  }

  // Gera dados exemplares iniciais para demonstração rica
  const hoje = new Date().toISOString().slice(0, 10);
  const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const exemplosIniciais = [
    {
      id: `AGD-${Date.now()}-101`,
      salaoId,
      clienteNome: 'Mariana Silveira',
      clienteTelefone: '(66) 99812-3344',
      servicoId: 'srv_corte_fem',
      servicoNome: 'Corte Feminino & Escova',
      profissionalId: 'pro_ana',
      profissionalNome: 'Ana Paula Santos',
      data: hoje,
      horario: '09:00',
      duracaoMinutos: 45,
      valor: 85.0,
      status: 'confirmado',
      origem: 'whatsapp_ia',
      observacoes: 'Cliente prefere escova com pontas viradas para fora.',
      lembreteEnviado: true,
      criadoEm: new Date().toISOString(),
    },
    {
      id: `AGD-${Date.now()}-102`,
      salaoId,
      clienteNome: 'Fernanda Carvalho',
      clienteTelefone: '(66) 99654-7788',
      servicoId: 'srv_manicure',
      servicoNome: 'Manicure & Pedicure Completa',
      profissionalId: 'pro_juliana',
      profissionalNome: 'Juliana Mendes',
      data: hoje,
      horario: '10:30',
      duracaoMinutos: 50,
      valor: 60.0,
      status: 'confirmado',
      origem: 'whatsapp_ia',
      observacoes: 'Esmalte vermelho clássico.',
      lembreteEnviado: true,
      criadoEm: new Date().toISOString(),
    },
    {
      id: `AGD-${Date.now()}-103`,
      salaoId,
      clienteNome: 'Lucas Andrade',
      clienteTelefone: '(66) 99744-1234',
      servicoId: 'srv_corte_masc',
      servicoNome: 'Corte Masculino & Barba',
      profissionalId: 'pro_marcos',
      profissionalNome: 'Marcos Vinícius',
      data: hoje,
      horario: '14:00',
      duracaoMinutos: 40,
      valor: 65.0,
      status: 'pendente',
      origem: 'whatsapp_ia',
      observacoes: 'Agendado autonomamente pela IA às 08:22.',
      lembreteEnviado: false,
      criadoEm: new Date().toISOString(),
    },
    {
      id: `AGD-${Date.now()}-104`,
      salaoId,
      clienteNome: 'Beatriz Vasconcelos',
      clienteTelefone: '(66) 99901-5522',
      servicoId: 'srv_coloracao',
      servicoNome: 'Coloração & Mechas Iluminadas',
      profissionalId: 'pro_ana',
      profissionalNome: 'Ana Paula Santos',
      data: amanha,
      horario: '09:30',
      duracaoMinutos: 120,
      valor: 260.0,
      status: 'confirmado',
      origem: 'manual',
      observacoes: 'Teste de mecha realizado anteriormente.',
      lembreteEnviado: false,
      criadoEm: new Date().toISOString(),
    },
  ];

  localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(exemplosIniciais));
  return exemplosIniciais;
}

/**
 * Valida choque de horários na agenda do salão e do profissional
 */
export function validarDisponibilidade(salaoIdParam, data, horario, duracaoMinutos, profissionalId, agendamentoIdIgnorar = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const duracao = Number(duracaoMinutos) || 30;
  const inicioNovo = horaParaMinutos(horario);
  const fimNovo = inicioNovo + duracao;

  const config = obterConfiguracaoSalao();
  const aberturaMin = horaParaMinutos(config.horarioAbertura || '08:00');
  const fechamentoMin = horaParaMinutos(config.horarioFechamento || '19:00');

  // Checa se está dentro do horário de funcionamento
  if (inicioNovo < aberturaMin || fimNovo > fechamentoMin) {
    return {
      disponivel: false,
      motivo: `Horário fora do funcionamento do salão (${config.horarioAbertura} às ${config.horarioFechamento}).`,
    };
  }

  // Checa conflitos com outros agendamentos ativos na mesma data e com o mesmo profissional
  const conflito = agendamentos.find((agd) => {
    if (agd.id === agendamentoIdIgnorar) return false;
    if (agd.data !== data) return false;
    if (agd.status === 'cancelado') return false;

    // Se profissional foi especificado, checa apenas choque no mesmo profissional
    if (profissionalId && agd.profissionalId && agd.profissionalId !== profissionalId) {
      return false;
    }

    const agdInicio = horaParaMinutos(agd.horario);
    const agdFim = agdInicio + (Number(agd.duracaoMinutos) || 30);

    // Existe sobreposição temporal
    const sobreposicao = inicioNovo < agdFim && fimNovo > agdInicio;
    return sobreposicao;
  });

  if (conflito) {
    return {
      disponivel: false,
      motivo: `O profissional ${conflito.profissionalNome || 'selecionado'} já possui agendamento das ${conflito.horario} às ${minutosParaHora(horaParaMinutos(conflito.horario) + (Number(conflito.duracaoMinutos) || 30))} (${conflito.servicoNome} para ${conflito.clienteNome}).`,
      conflito,
    };
  }

  return { disponivel: true };
}

/**
 * Retorna todos os horários disponíveis em uma data para um serviço/profissional
 */
export function obterHorariosDisponiveis(salaoIdParam, data, duracaoMinutos = 30, profissionalId = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const config = obterConfiguracaoSalao();
  const abertura = horaParaMinutos(config.horarioAbertura || '08:00');
  const fechamento = horaParaMinutos(config.horarioFechamento || '19:00');
  const intervalo = Number(config.intervaloMinutos) || 30;

  const horariosLivres = [];

  for (let min = abertura; min + duracaoMinutos <= fechamento; min += intervalo) {
    const horaTexto = minutosParaHora(min);
    const validacao = validarDisponibilidade(salaoId, data, horaTexto, duracaoMinutos, profissionalId);
    if (validacao.disponivel) {
      horariosLivres.push(horaTexto);
    }
  }

  return horariosLivres;
}

/**
 * Salva ou atualiza um agendamento
 */
export function salvarAgendamento(agendamento, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const index = agendamentos.findIndex((a) => a.id === agendamento.id);

  const valorFinal = Number(agendamento.valor) || 0;

  const novoItem = {
    ...agendamento,
    id: agendamento.id || `AGD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    salaoId,
    valor: valorFinal,
    tipoOferta: agendamento.tipoOferta || 'normal',
    valorPromocional: agendamento.valorPromocional ? Number(agendamento.valorPromocional) : null,
    descricaoOferta: agendamento.descricaoOferta || '',
    status: agendamento.status || 'confirmado',
    origem: agendamento.origem || 'manual',
    criadoEm: agendamento.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  if (index >= 0) {
    agendamentos[index] = novoItem;
  } else {
    agendamentos.push(novoItem);
  }

  localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(agendamentos));
  // Sincroniza imediatamente com o backend (compartilhado entre todos os usuários do mesmo salão — Web e APK)
  try {
    api.post(`/saloes/${encodeURIComponent(salaoId)}/agendamentos`, novoItem).catch(() => {});
  } catch {}
  return novoItem;
}

/**
 * Sincroniza todos os agendamentos do salão com o servidor (MySQL),
 * garantindo que todos os usuários vinculados ao mesmo salão vejam todos os agendamentos.
 */
export async function sincronizarAgendamentosSalaoComBackend(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  if (!salaoId) return [];
  try {
    const resp = await api.get(`/saloes/${encodeURIComponent(salaoId)}/agendamentos`, { timeout: 7000 });
    const remotos = Array.isArray(resp?.data?.agendamentos) ? resp.data.agendamentos : null;
    if (!remotos) return listarAgendamentos(salaoId);

    const locais = listarAgendamentos(salaoId);
    const mapa = new Map();
    remotos.forEach((r) => {
      if (r && r.id) mapa.set(r.id, r);
    });

    // Preserva e sobe agendamentos criados localmente que ainda não estejam no servidor
    const apenasLocais = [];
    locais.forEach((l) => {
      if (!l || !l.id) return;
      if (!mapa.has(l.id)) {
        mapa.set(l.id, l);
        apenasLocais.push(l);
      } else {
        const rem = mapa.get(l.id);
        const tsLocal = new Date(l.atualizadoEm || l.criadoEm || 0).getTime();
        const tsRem = new Date(rem.atualizadoEm || rem.criadoEm || 0).getTime();
        if (tsLocal > tsRem) {
          mapa.set(l.id, l);
          apenasLocais.push(l);
        }
      }
    });

    if (apenasLocais.length > 0) {
      api.post(`/saloes/${encodeURIComponent(salaoId)}/agendamentos`, { agendamentos: apenasLocais }).catch(() => {});
    }

    const mesclados = Array.from(mapa.values());
    localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(mesclados));
    return mesclados;
  } catch {
    return listarAgendamentos(salaoId);
  }
}

/**
 * Atualiza o status de um agendamento
 */
export function atualizarStatusAgendamento(agendamentoId, novoStatus, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const agd = agendamentos.find((a) => a.id === agendamentoId);
  if (agd) {
    agd.status = novoStatus;
    agd.atualizadoEm = new Date().toISOString();
    localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(agendamentos));
    try {
      api.post(`/saloes/${encodeURIComponent(salaoId)}/agendamentos`, agd).catch(() => {});
    } catch {}
  }
  return agd;
}

/**
 * Exclui agendamento
 */
export function excluirAgendamento(agendamentoId, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId).filter((a) => a.id !== agendamentoId);
  localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(agendamentos));
  try {
    api.delete(`/saloes/${encodeURIComponent(salaoId)}/agendamentos/${encodeURIComponent(agendamentoId)}`).catch(() => {});
  } catch {}
  return true;
}

/**
 * Calcula métricas do salão
 */
export function calcularMetricasSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const hoje = new Date().toISOString().slice(0, 10);
  const mesAtual = hoje.slice(0, 7);

  const doDia = agendamentos.filter((a) => a.data === hoje && a.status !== 'cancelado');
  const doMes = agendamentos.filter((a) => a.data && a.data.startsWith(mesAtual) && a.status !== 'cancelado');

  const faturamentoHoje = doDia.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);
  const faturamentoMes = doMes.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);
  const agendadosPelaIA = agendamentos.filter((a) => a.origem === 'whatsapp_ia').length;
  const concluidosHoje = doDia.filter((a) => a.status === 'concluido').length;

  return {
    totalAgendamentosHoje: doDia.length,
    concluidosHoje,
    faturamentoHoje,
    faturamentoMes,
    totalMes: doMes.length,
    agendadosPelaIA,
    taxaOcupacao: Math.min(100, Math.round((doDia.length / 12) * 100)), // estimado com base em 12 slots/dia
  };
}

// =========================================================================
// 2. INTEGRAÇÃO WHATSAPP & QR CODE DO SALÃO
// =========================================================================

/**
 * Obtém o status da sessão WhatsApp do Salão
 */
export function obterSessaoWhatsappSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_WPP}${salaoId}`);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) { }
  }
  return {
    conectado: false,
    numero: '',
    nomeDispositivo: 'WhatsApp Web Salão',
    conectadoEm: null,
    botAutonomoAtivo: true,
    lembretesAutomaticos: true,
  };
}

/**
 * Salva o status do WhatsApp do Salão
 */
export function salvarSessaoWhatsappSalao(dados, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const atual = obterSessaoWhatsappSalao(salaoId);
  const novo = { ...atual, ...dados };
  localStorage.setItem(`${STORAGE_SALOES_WPP}${salaoId}`, JSON.stringify(novo));
  return novo;
}

/**
 * Gera um QR Code real DataURL para pareamento do WhatsApp do Salão
 * Conectado diretamente à sessão autêntica Baileys (Multi-Device)
 */
export async function gerarQRCodeWhatsappSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const res = await gerarQRCodeConexao();
    if (res?.dataUrl) {
      return { token: res.raw || 'BAILEYS-AUTH', qrDataUrl: res.dataUrl, raw: res.raw };
    }
    if (res?.conectada) {
      return { conectada: true };
    }
    if (res?.aguardando) {
      return { aguardando: true };
    }
  } catch (e) {
    console.warn('[salaoBelezaService] Falha ao obter QR code Baileys:', e.message);
  }

  return { aguardando: true };
}

/**
 * Conecta a sessão simulando a leitura do QR Code
 */
export function conectarWhatsappSalao(numero, nomeDispositivo, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const dados = {
    conectado: true,
    numero: numero || '(66) 99723-5560',
    nomeDispositivo: nomeDispositivo || 'WhatsApp Business do Salão',
    conectadoEm: new Date().toISOString(),
    bateria: 94,
    botAutonomoAtivo: true,
    lembretesAutomaticos: true,
  };
  return salvarSessaoWhatsappSalao(dados, salaoId);
}

/**
 * Desconecta a sessão WhatsApp do Salão
 */
export function desconectarWhatsappSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  return salvarSessaoWhatsappSalao(
    {
      conectado: false,
      numero: '',
      conectadoEm: null,
    },
    salaoId
  );
}

export {
  solicitarCodigoPareamentoBackend,
  sincronizarStatusBackend,
  listarContatosWhatsApp,
};

// =========================================================================
// 3. ATENDENTE AUTÔNOMO DE IA (WHATSAPP AGENT)
// =========================================================================

/**
 * Histórico de conversas da IA para o Salão
 */
export function listarConversasIASalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_CONVERSAS_IA}${salaoId}`);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) { }
  }
  return [
    {
      id: 'chat_1',
      clienteNome: 'Juliana Paes',
      clienteTelefone: '(66) 99841-9922',
      mensagens: [
        { autor: 'cliente', texto: 'Olá, boa tarde! Vocês têm horário pra fazer unha amanhã?', hora: '14:15' },
        { autor: 'ia', texto: 'Olá Juliana! Seja muito bem-vinda ao nosso espaço! Sim, temos sim! Amanhã temos horários com a Juliana Mendes às 10:30, 14:00 e 16:30. Qual fica melhor para você?', hora: '14:15' },
        { autor: 'cliente', texto: 'Pode ser às 14:00 por favor!', hora: '14:16' },
        { autor: 'ia', texto: 'Perfeito! Agendamento confirmado com sucesso! ✅\n\n💅 Manicure & Pedicure Completa\n👩‍🎨 Profissional: Juliana Mendes\n📅 Data: Amanhã às 14:00\n💰 Valor: R$ 60,00\n📍 Av. Brasil, 1420 - Centro\n\nTe esperamos com todo carinho! Caso precise remarcar, só me avisar por aqui. Até lá! ✨', hora: '14:16' },
      ],
      status: 'agendado',
      ultimoServico: 'Manicure & Pedicure Completa',
      atualizadoEm: new Date().toISOString(),
    },
  ];
}

export function salvarConversasIASalao(conversas, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  localStorage.setItem(`${STORAGE_SALOES_CONVERSAS_IA}${salaoId}`, JSON.stringify(conversas));
}

export function rotuloDocumentoEmpresa(doc = '') {
  const limpo = String(doc || '').replace(/\D/g, '');
  return limpo.length <= 11 ? 'CPF' : 'CNPJ';
}

/**
 * MOTOR COGNITIVO DO ROBÔ DE IA:
 * Processa a mensagem do cliente, verifica intenção, busca datas e horários livres,
 * valida a agenda e fecha o agendamento de forma totalmente autônoma!
 */
export function processarMensagemIAAutonoma(mensagemCliente, chatId = null, clienteNome = 'Cliente', clienteTelefone = '(66) 99999-0000', salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const config = obterConfiguracaoSalao();
  const servicos = listarServicos(salaoId);
  const profissionais = listarProfissionais(salaoId).filter((p) => p.ativo);
  const msgLower = mensagemCliente.toLowerCase().trim();

  const hoje = new Date();
  const dataHojeStr = hoje.toISOString().slice(0, 10);
  const amanha = new Date(hoje.getTime() + 86400000);
  const dataAmanhaStr = amanha.toISOString().slice(0, 10);

  // 1. Identificar Serviço ou Combo mencionado
  let servicoEscolhido = servicos.find((s) => {
    const nomeL = s.nome.toLowerCase();
    const catL = (s.categoria || '').toLowerCase();
    const descL = (s.descricao || '').toLowerCase();
    const itensL = (s.itensInclusos || '').toLowerCase();

    // Combos específicos
    if (msgLower.includes('combo vip') && nomeL.includes('vip')) return true;
    if (msgLower.includes('combo glamour') && nomeL.includes('glamour')) return true;
    if (msgLower.includes('combo makers') && nomeL.includes('makers')) return true;
    if (msgLower.includes('combo spa') && (nomeL.includes('spa') || catL.includes('spa'))) return true;

    // Categorias e procedimentos
    if (msgLower.includes('combo') && (s.tipoOferta === 'combo' || catL.includes('combos'))) return true;
    if (msgLower.includes('make') || msgLower.includes('maquiagem') || msgLower.includes('makers')) {
      return catL.includes('makers') || nomeL.includes('make') || nomeL.includes('maquiagem');
    }
    if (msgLower.includes('massagem') || msgLower.includes('spa') || msgLower.includes('relaxante')) {
      return catL.includes('spa') || nomeL.includes('massagem') || nomeL.includes('spa');
    }
    if (msgLower.includes('corte') && (msgLower.includes('homem') || msgLower.includes('masculino') || msgLower.includes('fade') || msgLower.includes('degradê'))) {
      return s.publico === 'Masculino' && nomeL.includes('corte');
    }
    if (msgLower.includes('barba')) {
      return catL.includes('barbearia') || nomeL.includes('barba');
    }
    if (msgLower.includes('alongamento') || msgLower.includes('fibra') || msgLower.includes('gel')) {
      return nomeL.includes('alongamento') || nomeL.includes('gel');
    }
    if (msgLower.includes('cilios') || msgLower.includes('cílios') || msgLower.includes('lash')) {
      return nomeL.includes('cílios') || nomeL.includes('lash');
    }
    if (msgLower.includes('sobrancelha') || msgLower.includes('henna') || msgLower.includes('brow')) {
      return nomeL.includes('sobrancelha') || nomeL.includes('henna');
    }
    if (msgLower.includes('mechas') || msgLower.includes('luzes') || msgLower.includes('loiro') || msgLower.includes('iluminada')) {
      return nomeL.includes('mechas') || nomeL.includes('coloração');
    }
    if (msgLower.includes('limpeza') || msgLower.includes('pele') || msgLower.includes('facial')) {
      return nomeL.includes('limpeza') || catL.includes('estética');
    }
    if (msgLower.includes('unha') || msgLower.includes('manicure') || msgLower.includes('pedicure')) {
      return catL.includes('unhas') || nomeL.includes('manicure');
    }

    return (
      msgLower.includes(nomeL) ||
      (msgLower.includes('corte') && nomeL.includes('corte')) ||
      descL.includes(msgLower) ||
      itensL.includes(msgLower)
    );
  }) || servicos[0];

  // 2. Identificar Data mencionada (hoje, amanhã ou data padrão)
  let dataAlvo = dataHojeStr;
  let dataNomeLegivel = 'hoje';

  if (msgLower.includes('amanha') || msgLower.includes('amanhã')) {
    dataAlvo = dataAmanhaStr;
    dataNomeLegivel = 'amanhã';
  } else if (msgLower.includes('sábado') || msgLower.includes('sabado')) {
    dataNomeLegivel = 'sábado';
    const diasAteSabado = (6 - hoje.getDay() + 7) % 7 || 7;
    const proxSabado = new Date(hoje.getTime() + diasAteSabado * 86400000);
    dataAlvo = proxSabado.toISOString().slice(0, 10);
  } else if (msgLower.includes('sexta')) {
    dataNomeLegivel = 'sexta-feira';
    const diasAteSexta = (5 - hoje.getDay() + 7) % 7 || 7;
    const proxSexta = new Date(hoje.getTime() + diasAteSexta * 86400000);
    dataAlvo = proxSexta.toISOString().slice(0, 10);
  }

  // 3. Identificar Profissional
  let profissionalAlvo = profissionais.find((p) => msgLower.includes(p.nome.toLowerCase().split(' ')[0])) || profissionais[0];

  // 4. Checar se a mensagem contém um horário explícito de confirmação (ex: "às 14:00", "pode ser 10:30", "15h")
  const horaRegex = /(\d{1,2})(:|\s?h\s?)(\d{2})?/i;
  const matchHora = msgLower.match(horaRegex);

  let horarioConfirmado = null;
  if (matchHora) {
    let horaNum = parseInt(matchHora[1], 10);
    let minNum = matchHora[3] ? parseInt(matchHora[3], 10) : 0;
    if (horaNum >= 7 && horaNum <= 20) {
      horarioConfirmado = `${String(horaNum).padStart(2, '0')}:${String(minNum).padStart(2, '0')}`;
    }
  }

  // Define valor aplicável (se tem valor promocional / combo, aplica com desconto!)
  const valorEfetivo =
    servicoEscolhido.tipoOferta !== 'normal' &&
      servicoEscolhido.valorPromocional &&
      Number(servicoEscolhido.valorPromocional) > 0
      ? Number(servicoEscolhido.valorPromocional)
      : Number(servicoEscolhido.valor || 0);

  // A) SE O CLIENTE JÁ ESCOLHEU UM HORÁRIO ESPECÍFICO: Envia solicitação ao sistema para aprovação/edição pelo profissional
  if (horarioConfirmado) {
    const checagem = validarDisponibilidade(salaoId, dataAlvo, horarioConfirmado, servicoEscolhido.duracaoMinutos, profissionalAlvo.id);

    if (checagem.disponivel) {
      // Registra a solicitação de agendamento no sistema aguardando aprovação do usuário/profissional
      const novoAgendamento = salvarAgendamento(
        {
          clienteNome,
          clienteTelefone,
          servicoId: servicoEscolhido.id,
          servicoNome: servicoEscolhido.nome,
          profissionalId: profissionalAlvo.id,
          profissionalNome: profissionalAlvo.nome,
          data: dataAlvo,
          horario: horarioConfirmado,
          duracaoMinutos: servicoEscolhido.duracaoMinutos,
          valor: valorEfetivo,
          tipoOferta: servicoEscolhido.tipoOferta || 'normal',
          valorPromocional: servicoEscolhido.valorPromocional || null,
          descricaoOferta: servicoEscolhido.descricaoOferta || '',
          status: 'aguardando_aprovacao',
          origem: 'whatsapp_ia',
          observacoes: `Solicitação registrada autonomamente pelo Bot IA em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Aguardando aceite ou ajuste de horário pelo profissional no sistema.`,
        },
        salaoId
      );

      const [ano, mes, dia] = dataAlvo.split('-');
      const dataFmt = `${dia}/${mes}/${ano}`;

      const tagOferta =
        servicoEscolhido.tipoOferta === 'combo'
          ? '\n🎁 *Condição:* COMBO PROMOCIONAL'
          : servicoEscolhido.tipoOferta === 'promocao' || servicoEscolhido.tipoOferta === 'oferta'
            ? '\n🔥 *Condição:* OFERTA / PROMOÇÃO ESPECIAL'
            : '';

      const dadosOficiaisEmpresa = `🏢 *DADOS OFICIAIS DA EMPRESA:*\n• *Salão:* ${config.nomeSalao}\n• *${rotuloDocumentoEmpresa(config.cnpj)}:* ${config.cnpj || '12.345.678/0001-90'}\n• *E-mail:* ${config.email || 'contato@salao.com'}\n• *WhatsApp Oficial:* ${config.telefone || '(66) 99723-5560'}\n• *Horário de Atendimento:* ${config.horarioAtendimento || `${config.horarioAbertura} às ${config.horarioFechamento}`}\n• *Endereço:* ${config.endereco} - ${config.cidade}`;

      return {
        resposta: `Maravilha, ${clienteNome}! Sua solicitação de agendamento no *${config.nomeSalao}* foi ENVIADA COM SUCESSO para o nosso sistema! 📲✨\n\n✂️ *Procedimento:* ${servicoEscolhido.nome}${tagOferta}\n👩‍🎨 *Profissional:* ${profissionalAlvo.nome}\n📅 *Data Solicitada:* ${dataFmt} (${dataNomeLegivel})\n⏰ *Horário Solicitado:* ${horarioConfirmado}\n💰 *Valor:* R$ ${valorEfetivo.toFixed(2).replace('.', ',')}\n\n${dadosOficiaisEmpresa}\n\n🔔 *STATUS DA SOLICITAÇÃO:* A nossa equipe já foi notificada no sistema para verificar a grade e aceitar ou validar o seu horário! Em instantes você receberá a confirmação definitiva por aqui. Agradecemos muito a sua preferência! ✨`,
        agendamentoCriado: novoAgendamento,
        tipo: 'solicitacao_enviada',
      };
    } else {
      // Horário ocupado! Sugere outros horários livres daquele profissional/dia
      const livres = obterHorariosDisponiveis(salaoId, dataAlvo, servicoEscolhido.duracaoMinutos, profissionalAlvo.id).slice(0, 4);
      const sugestaoTexto = livres.length > 0 ? livres.join(', ') : '15:00 ou 16:30';

      const dadosRapidos = `📍 *Endereço:* ${config.endereco} - ${config.cidade}\n⏰ *Atendimento:* ${config.horarioAtendimento || `${config.horarioAbertura} às ${config.horarioFechamento}`}\n🏢 *${rotuloDocumentoEmpresa(config.cnpj)}:* ${config.cnpj || '12.345.678/0001-90'} | ✉️ *E-mail:* ${config.email || 'contato@salao.com'}`;

      return {
        resposta: `Puxa, ${clienteNome}! O horário das ${horarioConfirmado} já está reservado na agenda da ${profissionalAlvo.nome} para ${dataNomeLegivel}. 😅\n\nMas temos estes horários livres para você:\n👉 *${sugestaoTexto}*\n\nQual desses você prefere? Só me responder com o horário que envio a solicitação na hora ao sistema para a equipe! ✨\n\n${dadosRapidos}`,
        tipo: 'sugestao_horarios',
      };
    }
  }

  // B) O CLIENTE ESTÁ PERGUNTANDO POR COMBOS, PROMOÇÕES OU OFERTAS:
  if (
    msgLower.includes('combo') ||
    msgLower.includes('pacote') ||
    msgLower.includes('promocao') ||
    msgLower.includes('promoção') ||
    msgLower.includes('oferta') ||
    msgLower.includes('desconto')
  ) {
    const ofertasAtivas = servicos.filter(
      (s) => s.tipoOferta === 'combo' || s.tipoOferta === 'promocao' || s.tipoOferta === 'oferta'
    );
    const listaCombos = (ofertasAtivas.length > 0 ? ofertasAtivas : servicos.slice(0, 4))
      .map((s) => {
        const valDe = Number(s.valor || 0).toFixed(2).replace('.', ',');
        const valPor = s.valorPromocional
          ? Number(s.valorPromocional).toFixed(2).replace('.', ',')
          : valDe;
        const selo = s.tipoOferta === 'combo' ? '🎁 [COMBO]' : '🔥 [OFERTA]';
        const detalhe = s.descricaoOferta ? `\n   ↳ _${s.descricaoOferta}_` : '';
        return `• ${selo} *${s.nome}*\n   De ~R$ ${valDe}~ por *R$ ${valPor}*${detalhe}`;
      })
      .join('\n\n');

    const rodapeInstitucional = `🏢 *${config.nomeSalao}* • ${rotuloDocumentoEmpresa(config.cnpj)}: ${config.cnpj || '12.345.678/0001-90'}\n📍 ${config.endereco} - ${config.cidade}\n📱 WhatsApp: ${config.telefone} | ✉️ ${config.email || 'contato@salao.com'}\n⏰ Atendimento: ${config.horarioAtendimento || `${config.horarioAbertura} às ${config.horarioFechamento}`}`;

    return {
      resposta: `Olá ${clienteNome}! Temos promoções e combos especiais imperdíveis hoje no *${config.nomeSalao}*! ✨\n\n${listaCombos}\n\nQual desses você gostaria de agendar? Me informe o dia e horário que envio sua solicitação direto para a nossa equipe no sistema!\n\n${rodapeInstitucional}`,
      tipo: 'tabela_promocoes',
    };
  }

  // C) O CLIENTE ESTÁ PERGUNTANDO PREÇOS OU TABELA GERAL:
  if (msgLower.includes('preco') || msgLower.includes('preço') || msgLower.includes('quanto custa') || msgLower.includes('valor')) {
    const listaPrecos = servicos.slice(0, 6).map((s) => {
      const preco = s.valorPromocional && s.tipoOferta !== 'normal'
        ? `*R$ ${Number(s.valorPromocional).toFixed(2).replace('.', ',')}* _(em oferta)_`
        : `*R$ ${Number(s.valor || 0).toFixed(2).replace('.', ',')}*`;
      return `• *${s.nome}:* ${preco}`;
    }).join('\n');

    const rodapeInstitucional = `🏢 *${config.nomeSalao}* • ${rotuloDocumentoEmpresa(config.cnpj)}: ${config.cnpj || '12.345.678/0001-90'}\n📍 ${config.endereco} - ${config.cidade}\n📱 WhatsApp: ${config.telefone} | ✉️ ${config.email || 'contato@salao.com'}\n⏰ Horário de Atendimento: ${config.horarioAtendimento || `${config.horarioAbertura} às ${config.horarioFechamento}`}`;

    return {
      resposta: `Olá ${clienteNome}! Segue nossa tabela com os serviços mais pedidos no *${config.nomeSalao}*: ✨\n\n${listaPrecos}\n\nTodos os procedimentos contam com produtos de alta performance. Qual serviço você deseja solicitar agendamento?\n\n${rodapeInstitucional}`,
      tipo: 'tabela_precos',
    };
  }

  // D) PERGUNTANDO HORÁRIOS LIVRES: Busca os próximos horários livres e apresenta ao cliente
  const horariosLivres = obterHorariosDisponiveis(salaoId, dataAlvo, servicoEscolhido.duracaoMinutos, profissionalAlvo.id).slice(0, 4);
  const opcoesHorario = horariosLivres.length > 0 ? horariosLivres.join('  •  ') : '09:30  •  14:00  •  16:30';

  const [anoA, mesA, diaA] = dataAlvo.split('-');
  const dataFmtA = `${diaA}/${mesA}/${anoA}`;

  const infoEmpresa = `🏢 *${config.nomeSalao}* (${rotuloDocumentoEmpresa(config.cnpj)}: ${config.cnpj || '12.345.678/0001-90'})\n📍 ${config.endereco} - ${config.cidade} | ✉️ ${config.email || 'contato@salao.com'}\n⏰ Atendimento: ${config.horarioAtendimento || `${config.horarioAbertura} às ${config.horarioFechamento}`} | 📱 ${config.telefone}`;

  return {
    resposta: `Olá ${clienteNome}! Tudo bem? Seja muito bem-vinda(o) ao *${config.nomeSalao}*! ✨\n\nPara o serviço de *${servicoEscolhido.nome}* com *${profissionalAlvo.nome}* para *${dataNomeLegivel}* (${dataFmtA}), temos os seguintes horários disponíveis na agenda:\n\n⏰ *${opcoesHorario}*\n\nQual desses horários você prefere? Só me responder aqui com o horário escolhido que já envio sua solicitação ao sistema para a confirmação da equipe!\n\n${infoEmpresa}`,
    tipo: 'oferta_horarios',
  };
}

/**
 * Aprova uma solicitação de agendamento vinda do bot ou edita dia/horário antes de aprovar
 */
export function aprovarSolicitacaoBot(agdId, novaData = null, novoHorario = null, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const idx = agendamentos.findIndex((a) => a.id === agdId);
  if (idx !== -1) {
    const atual = agendamentos[idx];
    const dataFinal = novaData || atual.data;
    const horarioFinal = novoHorario || atual.horario;
    const alterado = (novaData && novaData !== atual.data) || (novoHorario && novoHorario !== atual.horario);

    const agdAtualizado = {
      ...atual,
      data: dataFinal,
      horario: horarioFinal,
      status: 'confirmado',
      aprovadoEm: new Date().toISOString(),
      observacoes: alterado
        ? `${atual.observacoes || ''} | [VALIDADO PELO PROFISSIONAL: Horário ajustado de ${atual.data} ${atual.horario} para ${dataFinal} às ${horarioFinal}].`.trim()
        : `${atual.observacoes || ''} | [APROVADO PELO PROFISSIONAL às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}].`.trim(),
    };

    agendamentos[idx] = agdAtualizado;
    localStorage.setItem(`${STORAGE_SALOES_AGENDAMENTOS}${salaoId}`, JSON.stringify(agendamentos));
    return { agendamento: agdAtualizado, houveAlteracao: alterado };
  }
  return null;
}

/**
 * Formata mensagem de confirmação para o WhatsApp após aceite ou edição de horário pelo profissional
 */
export function formatarMensagemWhatsappConfirmacaoAprovacao(agendamento, configSalao = null, houveAlteracao = false) {
  const cfg = configSalao || obterConfiguracaoSalao();
  const [ano, mes, dia] = (agendamento.data || '').split('-');
  const dataFmt = dia && mes && ano ? `${dia}/${mes}/${ano}` : agendamento.data;
  const tagOferta =
    agendamento.tipoOferta === 'combo'
      ? '\n🎁 *Condição:* Combo Promocional Especial'
      : agendamento.tipoOferta === 'promocao' || agendamento.tipoOferta === 'oferta'
        ? '\n🔥 *Condição:* Oferta / Promoção Ativa'
        : '';

  const dadosOficiais = `🏢 *DADOS OFICIAIS:*\n• *Empresa:* ${cfg.nomeSalao}\n• *${rotuloDocumentoEmpresa(cfg.cnpj)}:* ${cfg.cnpj || '12.345.678/0001-90'}\n• *E-mail:* ${cfg.email || 'contato@salao.com'}\n• *WhatsApp:* ${cfg.telefone}\n• *Horário de Atendimento:* ${cfg.horarioAtendimento || `${cfg.horarioAbertura} às ${cfg.horarioFechamento}`}\n• *Local:* ${cfg.endereco} - ${cfg.cidade}`;

  if (houveAlteracao) {
    return `Olá, *${agendamento.clienteNome}*! ✨\n\nA equipe do *${cfg.nomeSalao}* revisou sua solicitação no sistema e ajustou o melhor horário para o seu atendimento:\n\n✨ *HORÁRIO CONFIRMADO PELA EQUIPE:*\n✂️ *Procedimento:* ${agendamento.servicoNome}${tagOferta}\n👩‍🎨 *Profissional:* ${agendamento.profissionalNome}\n📅 *Data:* ${dataFmt}\n⏰ *Horário:* ${agendamento.horario}\n💰 *Valor:* R$ ${Number(agendamento.valor || 0).toFixed(2).replace('.', ',')}\n\n${dadosOficiais}\n\nSeu horário está confirmado na nossa agenda! Caso deseje outro momento, basta responder aqui. Te aguardamos com muito carinho! ✨\n_Tecnologia de Agendamento JSA Soluções Tecnológicas © 2026_`;
  }

  return `Olá, *${agendamento.clienteNome}*! ✨\n\nÓtima notícia! Sua solicitação de agendamento no *${cfg.nomeSalao}* foi *ACEITA E CONFIRMADA* pela nossa equipe no sistema! 🎉\n\n✂️ *Procedimento:* ${agendamento.servicoNome}${tagOferta}\n👩‍🎨 *Profissional:* ${agendamento.profissionalNome}\n📅 *Data:* ${dataFmt}\n⏰ *Horário:* ${agendamento.horario}\n💰 *Valor:* R$ ${Number(agendamento.valor || 0).toFixed(2).replace('.', ',')}\n\n${dadosOficiais}\n\nJá reservamos o espaço com muito carinho para você. Até breve! ✨\n_Tecnologia de Agendamento JSA Soluções Tecnológicas © 2026_`;
}

/**
 * Gera texto para envio de mensagem via WhatsApp
 */
export function formatarMensagemWhatsappConfirmacao(agendamento, configSalao = null) {
  const cfg = configSalao || obterConfiguracaoSalao();
  const [ano, mes, dia] = (agendamento.data || '').split('-');
  const dataFmt = dia && mes && ano ? `${dia}/${mes}/${ano}` : agendamento.data;
  const tagOferta =
    agendamento.tipoOferta === 'combo'
      ? '\n🎁 *Condição:* Combo Promocional Especial'
      : agendamento.tipoOferta === 'promocao' || agendamento.tipoOferta === 'oferta'
        ? '\n🔥 *Condição:* Oferta / Promoção Ativa'
        : '';

  return `Olá, *${agendamento.clienteNome}*! ✨\n\nPassando para confirmar seu agendamento no *${cfg.nomeSalao}*:\n\n✂️ *Procedimento:* ${agendamento.servicoNome}${tagOferta}\n👩‍🎨 *Profissional:* ${agendamento.profissionalNome}\n📅 *Data:* ${dataFmt}\n⏰ *Horário:* ${agendamento.horario}\n💰 *Valor:* R$ ${Number(agendamento.valor || 0).toFixed(2).replace('.', ',')}\n📍 *Local:* ${cfg.endereco}\n\nQualquer dúvida ou se precisar remarcar, estamos à disposição por aqui. Até breve! ✨\n_Tecnologia de Agendamento JSA Soluções Tecnológicas_`;
}

// =========================================================================
// 4. MOTOR PIX EMV (BR CODE) & COMPROVANTES DE PAGAMENTO
// =========================================================================

function formatarCampoEmv(id, valor) {
  const v = String(valor ?? '');
  const tamanho = String(v.length).padStart(2, '0');
  return `${id}${tamanho}${v}`;
}

function calcularCRC16(payloadSemCrc) {
  const str = payloadSemCrc + '6304';
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Gera o código Pix Copia e Cola Oficial (Padrão Banco Central do Brasil)
 */
export function gerarPixCopiaECola({
  chave,
  valor = null,
  nomeRecebedor = 'SALAO BELEZA',
  cidade = 'RONDONOPOLIS',
  txId = '***',
  descricao = null,
}) {
  if (!chave) return '';
  const chaveLimpa = String(chave).trim();
  const nomeLimpo = nomeRecebedor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .slice(0, 25)
    .toUpperCase();
  const cidadeLimpa = cidade
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .slice(0, 15)
    .toUpperCase();
  const txIdLimpo = (txId || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

  // ID 26: Merchant Account Information
  let merchantInfo = formatarCampoEmv('00', 'br.gov.bcb.pix');
  merchantInfo += formatarCampoEmv('01', chaveLimpa);
  if (descricao) {
    const descLimpa = descricao.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 40);
    merchantInfo += formatarCampoEmv('02', descLimpa);
  }

  // ID 62: Additional Data Field (TxId)
  const additionalData = formatarCampoEmv('05', txIdLimpo);

  let payload = '';
  payload += formatarCampoEmv('00', '01'); // Payload Format Indicator
  payload += formatarCampoEmv('01', '12'); // Point of Initiation (12 = dinâmico/específico)
  payload += formatarCampoEmv('26', merchantInfo);
  payload += formatarCampoEmv('52', '0000'); // Merchant Category Code
  payload += formatarCampoEmv('53', '986'); // Currency BRL

  if (valor && Number(valor) > 0) {
    const valFmt = Number(valor).toFixed(2);
    payload += formatarCampoEmv('54', valFmt);
  }

  payload += formatarCampoEmv('58', 'BR'); // Country Code
  payload += formatarCampoEmv('59', nomeLimpo); // Merchant Name
  payload += formatarCampoEmv('60', cidadeLimpa); // Merchant City
  payload += formatarCampoEmv('62', additionalData); // Additional Data

  const crc = calcularCRC16(payload);
  return `${payload}6304${crc}`;
}

/**
 * Gera o QR Code DataURL para o Pix
 */
export async function gerarQRCodePixDataURL(payloadPix) {
  try {
    return await QRCode.toDataURL(payloadPix, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  } catch (e) {
    console.error('Erro ao gerar QRCode Pix:', e);
    return null;
  }
}

// Aliases para agendamento online e integrações externas
export const gerarPayloadPixCopiaECola = (opts) =>
  gerarPixCopiaECola({
    chave: opts?.chave || opts?.chavePix,
    valor: opts?.valor,
    nomeRecebedor: opts?.nomeTitular || opts?.nomeRecebedor || 'SALAO BELEZA',
    cidade: opts?.cidade || 'RONDONOPOLIS',
    txId: opts?.txid || opts?.txId || '***',
    descricao: opts?.descricao,
  });

export const gerarQRCodeDinamicoPix = gerarQRCodePixDataURL;

/**
 * Gera identificador / protocolo oficial de comprovante
 */
export function gerarProtocoloComprovante(agendamentoId = '') {
  const agora = Date.now();
  const sufixo = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  const baseId = agendamentoId ? agendamentoId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) : '';
  return `REC-SALAO-${agora.toString().slice(-8)}${baseId ? '-' + baseId : '-' + sufixo}`;
}

/**
 * Formata mensagem de cobrança Pix para disparo no WhatsApp
 */
export function formatarMensagemWhatsappCobrancaPix(agendamento, chavePixParaEnvio = null, configSalao = null) {
  const cfg = configSalao || obterConfiguracaoSalao();
  const valorFmt = Number(agendamento.valor || 0).toFixed(2).replace('.', ',');
  const chave = chavePixParaEnvio || cfg.chavePix || cfg.telefone || '';

  return `Olá, *${agendamento.clienteNome}*! ✨\n\nSegue os dados para pagamento via *PIX* do seu atendimento no *${cfg.nomeSalao}*:\n\n✂️ *Procedimento:* ${agendamento.servicoNome}\n💰 *Valor Total:* R$ ${valorFmt}\n👤 *Titular:* ${cfg.titularPix || cfg.nomeSalao}\n\n👇 *Chave PIX para Pagamento:*\n\`\`\`${chave}\`\`\`\n\nBasta copiar a chave Pix acima e colar no seu aplicativo bancário na opção *Pix*. Assim que realizar a transferência, nos envie o comprovante por aqui. Muito obrigado(a)! ✨\n_JSA Soluções Tecnológicas_`;
}

/**
 * Formata mensagem de comprovante para envio no WhatsApp
 */
export function formatarMensagemWhatsappComprovante(agendamento, protocolo, configSalao = null, formaPagamento = 'PIX') {
  const cfg = configSalao || obterConfiguracaoSalao();
  const valorFmt = Number(agendamento.valor || agendamento.valorTotal || 0).toFixed(2).replace('.', ',');
  const [ano, mes, dia] = (agendamento.data || agendamento.dataAgendamento || '').split('-');
  const dataFmt = dia && mes && ano ? `${dia}/${mes}/${ano}` : (agendamento.data || agendamento.dataAgendamento || '');
  const horario = agendamento.horario || agendamento.hora || '';
  const servico = agendamento.servicoNome || agendamento.servico || 'Procedimento Estético';
  const cliente = agendamento.clienteNome || agendamento.cliente || 'Cliente';
  const profissional = agendamento.profissionalNome || agendamento.profissional || cfg.responsavel || 'Equipe do Salão';
  const forma = formaPagamento || agendamento.formaPagamento || 'PIX';

  return `*COMPROVANTE OFICIAL DE PAGAMENTO* 🧾✨
*${cfg.nomeSalao}*
_${cfg.slogan}_

📄 *Protocolo:* ${protocolo}
👤 *Cliente:* ${cliente}
✂️ *Procedimento:* ${servico}
👩‍🎨 *Profissional:* ${profissional}
📅 *Data do Atendimento:* ${dataFmt}${horario ? ` às ${horario}` : ''}
💰 *Valor Liquidado:* R$ ${valorFmt}
💳 *Forma de Pagamento:* ${forma}
✅ *Status:* PAGO E CONFIRMADO

📍 *Endereço:* ${cfg.endereco} • ${cfg.cidade}
📱 *WhatsApp do Salão:* ${cfg.telefone}
🏢 *CNPJ:* ${cfg.cnpj || '12.345.678/0001-90'}

Agradecemos imensamente pela preferência e confiança! Volte sempre! ✨

━━━━━━━━━━━━━━━━━━━━
⚡ *JSA Soluções Tecnológicas © 2026*
_Autenticação Digital • Sistema SYS_JSA Homologado_
_CNPJ JSA: 63.061.124/0001-05_`;
}

/* =========================================================
   FATURAS DE MANUTENÇÃO DO SISTEMA PARA SALÕES DE BELEZA
   Chave PIX Oficial JSA: 63061124000105
========================================================= */
export const CHAVE_PIX_OFICIAL_JSA = '63061124000105';
export const STORAGE_SALOES_FATURAS = 'jsa_saloes_faturas_v1';

/**
 * Lista todas as faturas emitidas para um determinado salão
 */
export function listarFaturasSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Erro ao listar faturas do salão:', e);
  }
  return [];
}

/**
 * Retorna a fatura pendente de pagamento do salão (ou null se quitado)
 */
export function obterFaturaPendenteSalao(salaoIdParam = null) {
  const faturas = listarFaturasSalao(salaoIdParam);
  return faturas.find((f) => f.status === 'pendente') || null;
}

/**
 * Retorna qualquer fatura em aberto (pendente ou aguardando aprovação)
 */
export function obterFaturaAtivaSalao(salaoIdParam = null) {
  const faturas = listarFaturasSalao(salaoIdParam);
  return faturas.find((f) => f.status === 'pendente' || f.status === 'aguardando_aprovacao') || null;
}

/**
 * Cria ou atualiza uma fatura de manutenção para o salão
 */
export function salvarFaturaSalao(salaoIdParam, faturaData) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const faturas = listarFaturasSalao(salaoId);
  const id = faturaData.id || `FAT-SAL-${Date.now()}`;

  const faturaCompleta = {
    id,
    salaoId,
    valor: Number(faturaData.valor) || 0,
    descricao: faturaData.descricao || 'Manutenção do Sistema JSA',
    mesReferencia: faturaData.mesReferencia || new Date().toISOString().slice(0, 7),
    vencimento: faturaData.vencimento || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    chavePix: CHAVE_PIX_OFICIAL_JSA,
    nomeTitular: 'JSA Soluções Tecnológicas',
    status: faturaData.status || 'pendente', // 'pendente' | 'aguardando_aprovacao' | 'pago' | 'cancelado'
    comprovanteUrl: faturaData.comprovanteUrl || null,
    comprovanteNome: faturaData.comprovanteNome || null,
    comprovanteTipo: faturaData.comprovanteTipo || null,
    dataEnvioComprovante: faturaData.dataEnvioComprovante || null,
    dataAprovacao: faturaData.dataAprovacao || null,
    criadoEm: faturaData.criadoEm || new Date().toISOString(),
    contaReceberId: faturaData.contaReceberId || null,
    salaoNome: faturaData.salaoNome || '',
    aguardandoDefinicaoDia: faturaData.aguardandoDefinicaoDia ?? false,
  };

  const index = faturas.findIndex((f) => f.id === id);
  if (index >= 0) {
    faturas[index] = { ...faturas[index], ...faturaCompleta };
  } else {
    faturas.unshift(faturaCompleta);
  }

  localStorage.setItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`, JSON.stringify(faturas));
  sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturaCompleta);
  window.dispatchEvent(new CustomEvent('salao_fatura_alterada', { detail: { salaoId, fatura: faturaCompleta } }));
  window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId } }));
  return faturaCompleta;
}

/**
 * Envia o comprovante anexado pelo usuário para validação do Admin
 */
export function enviarComprovanteFaturaSalao(salaoIdParam, faturaId, comprovanteInfo) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const faturas = listarFaturasSalao(salaoId);
  const index = faturas.findIndex((f) => f.id === faturaId);
  if (index >= 0) {
    faturas[index].status = 'aguardando_aprovacao';
    faturas[index].comprovanteUrl = comprovanteInfo.dataUrl;
    faturas[index].comprovanteNome = comprovanteInfo.nome || 'comprovante.png';
    faturas[index].comprovanteTipo = comprovanteInfo.tipo || 'image/png';
    faturas[index].dataEnvioComprovante = new Date().toISOString();
    localStorage.setItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`, JSON.stringify(faturas));
    sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturas[index]);
    window.dispatchEvent(new CustomEvent('salao_fatura_alterada', { detail: { salaoId, fatura: faturas[index] } }));
    window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId } }));
    return faturas[index];
  }
  return null;
}

/**
 * Aprova o pagamento da fatura pelo Admin e libera o salão
 */
export function aprovarFaturaSalao(salaoIdParam, faturaId) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const faturas = listarFaturasSalao(salaoId);
  const index = faturas.findIndex((f) => f.id === faturaId);
  if (index >= 0) {
    faturas[index].status = 'pago';
    faturas[index].dataAprovacao = new Date().toISOString();
    localStorage.setItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`, JSON.stringify(faturas));
    sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturas[index]);

    // Se for fatura de upgrade de módulo, adiciona automaticamente aos ramos liberados do salão
    if (faturas[index].tipo === 'upgrade' && faturas[index].moduloLiberadoAposPagamento) {
      const modId = faturas[index].moduloLiberadoAposPagamento;
      const ramosAtuais = obterRamosLiberadosSalao(salaoId);
      if (!ramosAtuais.includes(modId)) {
        aplicarRamosAoCatalogoSalao(salaoId, [...ramosAtuais, modId]);
      }
      concluirSolicitacaoUpgradeSalao(salaoId, modId, faturas[index].id);
    }

    window.dispatchEvent(new CustomEvent('salao_fatura_alterada', { detail: { salaoId, fatura: faturas[index] } }));
    window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId } }));
    return faturas[index];
  }
  return null;
}

/**
 * Salva a preferência do dia de vencimento mensal do salão (ex: 5, 10, 15, 20...)
 * e ajusta faturas em aberto para coincidir com a data escolhida.
 */
export async function salvarDiaVencimentoSalao(salaoIdParam, dia, ajustarFaturaAtiva = true) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const diaNum = Math.min(31, Math.max(1, parseInt(dia, 10) || 10));

  // 1. Atualiza no catálogo global de salões
  atualizarSalaoNoCatalogo(salaoId, { diaVencimentoMensal: diaNum });

  // 2. Atualiza nas configurações locais do salão
  const cfg = obterConfiguracaoSalao();
  salvarConfiguracaoSalao({ ...cfg, diaVencimentoMensal: diaNum });

  // 3. Se houver fatura ativa / pendente, ajusta o vencimento da fatura e da conta a receber
  if (ajustarFaturaAtiva) {
    const faturas = listarFaturasSalao(salaoId);
    const faturaAtiva = faturas.find((f) => f.status === 'pendente');
    if (faturaAtiva) {
      const hoje = new Date();
      const ano = hoje.getFullYear();
      const mes = hoje.getMonth() + 1; // 1 a 12

      const ultimoDiaMes = new Date(ano, mes, 0).getDate();
      const diaAjustado = Math.min(diaNum, ultimoDiaMes);
      const novaDataVenc = `${ano}-${String(mes).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;

      faturaAtiva.vencimento = novaDataVenc;
      faturaAtiva.aguardandoDefinicaoDia = false;
      localStorage.setItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`, JSON.stringify(faturas));
      sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturaAtiva);

      // Atualiza também na Conta a Receber correspondente
      try {
        const contas = listarContas() || [];
        const contaAlvo = contas.find(
          (c) =>
            (faturaAtiva.contaReceberId && String(c.id) === String(faturaAtiva.contaReceberId)) ||
            (c.faturaSalaoId && c.faturaSalaoId === faturaAtiva.id)
        );
        if (contaAlvo) {
          contaAlvo.vencimento = novaDataVenc;
          await atualizarConta(contaAlvo.id, contaAlvo);
        }
      } catch (errSync) {
        console.warn('Aviso ao sincronizar nova data na conta:', errSync);
      }

      window.dispatchEvent(new CustomEvent('salao_fatura_alterada', { detail: { salaoId, fatura: faturaAtiva } }));
    }
  }

  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: { salaoId, diaVencimentoMensal: diaNum } }));
  return diaNum;
}

/**
 * Salva a preferência de dia e gera ou atualiza imediatamente a fatura do salão
 * vinculada com a Conta a Receber correspondente.
 */
export async function gerarOuAtualizarFaturaAoDefinirDia(salaoIdParam, diaParam) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const diaNum = Math.min(31, Math.max(1, parseInt(diaParam, 10) || 10));

  // 1. Salva a preferência de dia
  await salvarDiaVencimentoSalao(salaoId, diaNum, true);

  // 2. Verifica se já existe fatura em aberto
  const faturas = listarFaturasSalao(salaoId);
  let faturaAtiva = faturas.find((f) => f.status === 'pendente' || f.status === 'aguardando_aprovacao');

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mesIdx = hoje.getMonth();
  const mesNum = mesIdx + 1;
  const mesNomes = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const mesReferenciaStr = `${mesNomes[mesIdx]}/${ano}`;

  const ultDiaMes = new Date(ano, mesNum, 0).getDate();
  const diaAjustado = Math.min(diaNum, ultDiaMes);
  const dataVenc = `${ano}-${String(mesNum).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;

  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId) || {};
  const nomeSalao = salao.nome || 'Salão de Beleza';
  const valorFixo = salao.valorMensalFixo || obterValorMensalFixoSalao(salaoId) || 150.00;

  if (faturaAtiva) {
    // Atualiza a fatura existente com o novo vencimento
    faturaAtiva.vencimento = dataVenc;
    faturaAtiva.aguardandoDefinicaoDia = false;
    localStorage.setItem(`${STORAGE_SALOES_FATURAS}_${salaoId}`, JSON.stringify(faturas));
    sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturaAtiva);
  } else {
    // Cria nova fatura com o dia de vencimento definido
    const faturaId = `FAT-${Date.now()}`;
    const contaId = Date.now();

    // Cria Conta a Receber no módulo Financeiro do Admin
    try {
      await salvarConta({
        id: contaId,
        descricao: `Manutenção do Sistema - ${nomeSalao}`,
        tipo: 'Receber',
        categoria: 'Mensalidade Salão / Sistema',
        valor: Number(valorFixo),
        vencimento: dataVenc,
        status: 'Pendente',
        cliente: nomeSalao,
        salaoId: salaoId,
        faturaSalaoId: faturaId,
        chavePix: CHAVE_PIX_OFICIAL_JSA,
        observacao: `Manutenção Recorrente Mensal • Ref: ${mesReferenciaStr} • Vencimento todo dia ${diaNum}`,
        editada: false,
        aguardandoValidacao: false,
        comprovanteUrl: null,
      }, { silencioso: true });
    } catch (err) {
      console.warn('Aviso ao registrar conta a receber:', err);
    }

    faturaAtiva = salvarFaturaSalao(salaoId, {
      id: faturaId,
      valor: Number(valorFixo),
      descricao: `Manutenção e Hospedagem do Sistema JSA • ${nomeSalao}`,
      mesReferencia: mesReferenciaStr,
      vencimento: dataVenc,
      contaReceberId: contaId,
      salaoNome: nomeSalao,
      status: 'pendente',
      aguardandoDefinicaoDia: false,
    });
    sincronizarFaturaComLancamentoFinanceiroSalao(salaoId, faturaAtiva);
  }

  window.dispatchEvent(new CustomEvent('salao_fatura_alterada', { detail: { salaoId, fatura: faturaAtiva } }));
  return faturaAtiva;
}

/**
 * Obtém o dia de vencimento fixado pelo salão (ou null se não definido)
 */
export function obterDiaVencimentoSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (salao?.diaVencimentoMensal) return Number(salao.diaVencimentoMensal);
  const cfg = obterConfiguracaoSalao();
  return cfg?.diaVencimentoMensal ? Number(cfg.diaVencimentoMensal) : null;
}

/**
 * Salva o valor mensal fixo do salão (a partir da 3ª fatura)
 */
export function salvarValorMensalFixoSalao(salaoIdParam, valor) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const valNum = Number(String(valor).replace(',', '.')) || 0;
  atualizarSalaoNoCatalogo(salaoId, { valorMensalFixo: valNum });
  const cfg = obterConfiguracaoSalao();
  salvarConfiguracaoSalao({ ...cfg, valorMensalFixo: valNum });
  return valNum;
}

/**
 * Obtém o valor mensal fixado para o salão (a partir da 3ª fatura)
 */
export function obterValorMensalFixoSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (salao?.valorMensalFixo && Number(salao.valorMensalFixo) > 0) {
    return Number(salao.valorMensalFixo);
  }
  const cfg = obterConfiguracaoSalao();
  return cfg?.valorMensalFixo && Number(cfg.valorMensalFixo) > 0 ? Number(cfg.valorMensalFixo) : null;
}

/**
 * Motor de Recorrência Mensal:
 * Verifica e gera faturas automáticas mensais para todos os salões cadastrados
 * que já concluíram as duas primeiras faturas e possuem dia de vencimento e valor fixo definidos.
 */
export async function verificarEGerarFaturasMensaisSaloes(salaoIdEspecifico = null) {
  const saloes = listarCatalogoSaloes();
  const saloesAlvo = salaoIdEspecifico ? saloes.filter((s) => s.id === salaoIdEspecifico) : saloes;

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mesIdx = hoje.getMonth(); // 0 a 11
  const mesNum = mesIdx + 1;
  const mesNomes = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const mesReferenciaStr = `${mesNomes[mesIdx]}/${ano}`;

  for (const salao of saloesAlvo) {
    if (!salao || !salao.id) continue;

    const faturas = listarFaturasSalao(salao.id);
    const diaVenc = salao.diaVencimentoMensal || obterDiaVencimentoSalao(salao.id);
    const valorFixo = salao.valorMensalFixo || obterValorMensalFixoSalao(salao.id);

    // Conforme regra do usuário:
    // As duas primeiras faturas precisam que o ADMIN insira o valor manualmente.
    // A partir da 3ª fatura (faturas.length >= 2), o sistema gera automaticamente no dia selecionado com o valor fixado.
    if (faturas.length < 2) {
      continue;
    }

    if (!diaVenc || !valorFixo || Number(valorFixo) <= 0) {
      continue;
    }

    // Verifica se já existe fatura para o mês de referência atual
    const jaExisteFaturaMes = faturas.some(
      (f) =>
        f.mesReferencia === mesReferenciaStr ||
        (f.vencimento && f.vencimento.startsWith(`${ano}-${String(mesNum).padStart(2, '0')}`))
    );

    if (jaExisteFaturaMes) {
      continue;
    }

    // Calcula a data de vencimento correta para o mês
    const ultimoDiaMes = new Date(ano, mesNum, 0).getDate();
    const diaAjustado = Math.min(Number(diaVenc), ultimoDiaMes);
    const vencimentoFormatado = `${ano}-${String(mesNum).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;

    const faturaId = `FAT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const contaId = Date.now() + Math.floor(Math.random() * 500);

    // 1. Cria a Conta a Receber no Financeiro
    try {
      await salvarConta({
        id: contaId,
        descricao: `Manutenção do Sistema - ${salao.nome}`,
        tipo: 'Receber',
        categoria: 'Mensalidade Salão / Sistema',
        valor: Number(valorFixo),
        vencimento: vencimentoFormatado,
        status: 'Pendente',
        cliente: salao.nome,
        salaoId: salao.id,
        faturaSalaoId: faturaId,
        chavePix: CHAVE_PIX_OFICIAL_JSA,
        observacao: `Manutenção Recorrente Mensal • Ref: ${mesReferenciaStr} • Vencimento todo dia ${diaVenc}`,
        editada: false,
        aguardandoValidacao: false,
        comprovanteUrl: null,
      }, { silencioso: true });
    } catch (errConta) {
      console.warn('Aviso ao registrar conta a receber recorrente:', errConta);
    }

    // 2. Salva a nova fatura mensal do Salão
    salvarFaturaSalao(salao.id, {
      id: faturaId,
      valor: Number(valorFixo),
      descricao: `Manutenção do Sistema JSA • ${salao.nome}`,
      mesReferencia: mesReferenciaStr,
      vencimento: vencimentoFormatado,
      contaReceberId: contaId,
      salaoNome: salao.nome,
      status: 'pendente',
      aguardandoDefinicaoDia: false,
    });

    // 3. Notifica Telegram
    sendTelegramEvent({
      title: 'Fatura Recorrente Automática Gerada',
      emoji: '🔄',
      lines: [
        `Salão: ${salao.nome}`,
        `Referência: ${mesReferenciaStr}`,
        `Valor Fixado: R$ ${Number(valorFixo).toFixed(2).replace('.', ',')}`,
        `Vencimento: Dia ${diaVenc} (${vencimentoFormatado.split('-').reverse().join('/')})`,
        `Geração: 100% Automática Mensal`,
      ],
    });
  }
}

/* =========================================================
   GESTÃO FINANCEIRA MULTI-TENANT DO SALÃO DE BELEZA
   Controle de Receitas, Despesas (Pagar), Entradas (Receber),
   Serviços Prestados, Comissões, Gastos e Lucro Líquido
========================================================= */

export const STORAGE_SALOES_FINANCEIRO = 'jsa_salao_financeiro_';

export const CATEGORIAS_DESPESAS_SALAO = [
  'Manutenção de Sistema JSA (SYS_JSA)',
  'Produtos & Cosméticos',
  'Aluguel & Condomínio',
  'Água, Luz & Internet',
  'Comissões & Equipe',
  'Marketing & Redes Sociais',
  'Manutenção & Equipamentos',
  'Descartáveis & Higiene',
  'Café & Copa',
  'Taxas de Cartão & Bancárias',
  'Outros Gastos Operacionais',
];

export const CATEGORIAS_RECEITAS_SALAO = [
  'Serviço de Beleza / Cabelo',
  'Manicure & Pedicure',
  'Estética & Massoterapia',
  'Barbearia & Corte Masculino',
  'Venda de Produtos & Cosméticos',
  'Combos & Pacotes Promocionais',
  'Cursos & Especializações',
  'Outras Receitas',
];

export const FORMAS_PAGAMENTO_SALAO = [
  'PIX',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro em Espécie',
  'Boleto Bancário',
  'Transferência',
];

/**
 * Sincroniza uma Fatura do Salão com o módulo local de Gestão Financeira,
 * inserindo ou atualizando a Conta a Pagar correspondente com a descrição "Fatura SYS_JSA"
 */
export function sincronizarFaturaComLancamentoFinanceiroSalao(salaoIdParam, fatura) {
  if (!fatura || !fatura.id) return;
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  let lancamentos = [];
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) lancamentos = parsed;
    }
  } catch (e) {
    console.warn('Erro ao carregar lançamentos para sincronizar fatura:', e);
  }

  const finId = `FIN-FAT-${fatura.id}`;
  const idx = lancamentos.findIndex((l) => l.faturaId === fatura.id || l.id === finId);

  let statusFmt = 'Pendente';
  if (fatura.status === 'pago') statusFmt = 'Pago';
  else if (fatura.status === 'aguardando_aprovacao') statusFmt = 'Aguardando Aprovação';

  const lancFatura = {
    id: finId,
    salaoId,
    tipo: 'Pagar',
    descricao: 'Fatura SYS_JSA',
    detalheDescricao: `Fatura SYS_JSA • ${fatura.mesReferencia || 'Mensalidade de Sistema'}`,
    categoria: 'Manutenção de Sistema JSA (SYS_JSA)',
    valor: Number(fatura.valor) || 0,
    dataVencimento: fatura.vencimento || new Date().toISOString().slice(0, 10),
    dataPagamento: fatura.status === 'pago' ? (fatura.dataAprovacao ? fatura.dataAprovacao.slice(0, 10) : new Date().toISOString().slice(0, 10)) : null,
    status: statusFmt,
    fornecedorOuCliente: 'JSA Soluções Tecnológicas',
    formaPagamento: 'PIX',
    observacoes: `Fatura de manutenção e licença do sistema SYS_JSA • Chave Pix: ${CHAVE_PIX_OFICIAL_JSA}`,
    faturaId: fatura.id,
    isFaturaSysJsa: true,
    faturaOriginal: fatura,
    criadoEm: fatura.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  if (idx >= 0) {
    lancamentos[idx] = { ...lancamentos[idx], ...lancFatura };
  } else {
    lancamentos.unshift(lancFatura);
  }

  try {
    localStorage.setItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`, JSON.stringify(lancamentos));
  } catch (e) {
    console.error('Erro ao persistir sincronização da fatura no financeiro:', e);
  }
}

/**
 * Lista todos os lançamentos financeiros do salão (Contas a Pagar e a Receber),
 * mesclando de forma dinâmica e automática as faturas ativas e históricas como "Fatura SYS_JSA"
 */
export function listarLancamentosFinanceirosSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  let lancamentos = [];
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) lancamentos = parsed;
    }
  } catch (e) {
    console.error('Erro ao listar lançamentos financeiros do salão:', e);
  }

  // Mescla dinamicamente com todas as faturas do salão para garantir presença imediata de Fatura SYS_JSA
  try {
    const faturas = listarFaturasSalao(salaoId) || [];
    for (const fat of faturas) {
      if (!fat || !fat.id) continue;
      const finId = `FIN-FAT-${fat.id}`;
      const idx = lancamentos.findIndex((l) => l.faturaId === fat.id || l.id === finId);

      let statusFmt = 'Pendente';
      if (fat.status === 'pago') statusFmt = 'Pago';
      else if (fat.status === 'aguardando_aprovacao') statusFmt = 'Aguardando Aprovação';

      const itemSysJsa = {
        id: finId,
        salaoId,
        tipo: 'Pagar',
        descricao: 'Fatura SYS_JSA',
        detalheDescricao: `Fatura SYS_JSA • ${fat.mesReferencia || 'Mensalidade de Sistema'}`,
        categoria: 'Manutenção de Sistema JSA (SYS_JSA)',
        valor: Number(fat.valor) || 0,
        dataVencimento: fat.vencimento || new Date().toISOString().slice(0, 10),
        dataPagamento: fat.status === 'pago' ? (fat.dataAprovacao ? fat.dataAprovacao.slice(0, 10) : new Date().toISOString().slice(0, 10)) : null,
        status: statusFmt,
        fornecedorOuCliente: 'JSA Soluções Tecnológicas',
        formaPagamento: 'PIX',
        observacoes: `Fatura de manutenção e licença do sistema SYS_JSA • Chave Pix: ${CHAVE_PIX_OFICIAL_JSA}`,
        faturaId: fat.id,
        isFaturaSysJsa: true,
        faturaOriginal: fat,
        criadoEm: fat.criadoEm || new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
      };

      if (idx >= 0) {
        lancamentos[idx] = { ...lancamentos[idx], ...itemSysJsa };
      } else {
        lancamentos.unshift(itemSysJsa);
      }
    }
  } catch (eFat) {
    console.warn('Aviso ao sincronizar faturas no financeiro do salão:', eFat);
  }

  return lancamentos;
}

/**
 * Salva ou atualiza um lançamento financeiro (Conta a Pagar ou Conta a Receber)
 */
export function salvarLancamentoFinanceiroSalao(salaoIdParam, lancamentoData) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const lancamentos = listarLancamentosFinanceirosSalao(salaoId);
  const id = lancamentoData.id || `FIN-SAL-${Date.now()}`;

  const lancamentoCompleto = {
    id,
    salaoId,
    tipo: lancamentoData.tipo || 'Pagar', // 'Pagar' | 'Receber'
    descricao: lancamentoData.descricao || 'Lançamento Financeiro',
    categoria: lancamentoData.categoria || (lancamentoData.tipo === 'Pagar' ? 'Produtos & Cosméticos' : 'Outras Receitas'),
    valor: Number(lancamentoData.valor) || 0,
    dataVencimento: lancamentoData.dataVencimento || new Date().toISOString().slice(0, 10),
    dataPagamento: lancamentoData.dataPagamento || (lancamentoData.status === 'Pago' || lancamentoData.status === 'Recebido' ? new Date().toISOString().slice(0, 10) : null),
    status: lancamentoData.status || 'Pendente', // 'Pendente' | 'Pago' | 'Recebido'
    formaPagamento: lancamentoData.formaPagamento || 'PIX',
    fornecedorOuCliente: lancamentoData.fornecedorOuCliente || '',
    observacoes: lancamentoData.observacoes || '',
    criadoEm: lancamentoData.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  const index = lancamentos.findIndex((l) => l.id === id);
  if (index >= 0) {
    lancamentos[index] = { ...lancamentos[index], ...lancamentoCompleto };
  } else {
    lancamentos.unshift(lancamentoCompleto);
  }

  localStorage.setItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`, JSON.stringify(lancamentos));
  window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId, lancamento: lancamentoCompleto } }));
  return lancamentoCompleto;
}

/**
 * Exclui um lançamento financeiro do salão
 */
export function excluirLancamentoFinanceiroSalao(salaoIdParam, lancamentoId) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const lancamentos = listarLancamentosFinanceirosSalao(salaoId);
  const alvo = lancamentos.find((l) => l.id === lancamentoId);
  if (alvo?.isFaturaSysJsa) {
    throw new Error('A Fatura SYS_JSA não pode ser excluída manualmente. Ela é gerenciada pelo sistema JSA.');
  }
  const filtrados = lancamentos.filter((l) => l.id !== lancamentoId);
  localStorage.setItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`, JSON.stringify(filtrados));
  window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId, lancamentoId } }));
  return true;
}

/**
 * Realiza a baixa (marca como Pago / Recebido) de um lançamento
 */
export function baixarLancamentoFinanceiroSalao(salaoIdParam, lancamentoId, dadosBaixa = {}) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const lancamentos = listarLancamentosFinanceirosSalao(salaoId);
  const index = lancamentos.findIndex((l) => l.id === lancamentoId);
  if (index >= 0) {
    const item = lancamentos[index];
    const novoStatus = item.tipo === 'Pagar' ? 'Pago' : 'Recebido';
    lancamentos[index] = {
      ...item,
      status: novoStatus,
      dataPagamento: dadosBaixa.dataPagamento || new Date().toISOString().slice(0, 10),
      formaPagamento: dadosBaixa.formaPagamento || item.formaPagamento || 'PIX',
      valor: dadosBaixa.valor ? Number(dadosBaixa.valor) : item.valor,
      observacoes: dadosBaixa.observacoes ? `${item.observacoes || ''} [Baixa: ${dadosBaixa.observacoes}]`.trim() : item.observacoes,
      atualizadoEm: new Date().toISOString(),
    };
    localStorage.setItem(`${STORAGE_SALOES_FINANCEIRO}${salaoId}`, JSON.stringify(lancamentos));
    window.dispatchEvent(new CustomEvent('salao_financeiro_alterado', { detail: { salaoId, lancamento: lancamentos[index] } }));
    return lancamentos[index];
  }
  return null;
}

/**
 * Calcula o resumo financeiro completo do salão:
 * Agrupa faturamento real de procedimentos atendidos + contas a receber baixadas
 * vs contas a pagar pagas, calculando lucro líquido e projeções.
 */
export function calcularResumoFinanceiroCompletoSalao(salaoIdParam = null, periodo = 'mes', dataInicioParam = null, dataFimParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const rawAgd = listarAgendamentos(salaoId);
    const agendamentos = Array.isArray(rawAgd) ? rawAgd : [];
    const rawLanc = listarLancamentosFinanceirosSalao(salaoId);
    const lancamentos = Array.isArray(rawLanc) ? rawLanc : [];

    const hoje = new Date();
    const hojeStr = hoje.toISOString().slice(0, 10);
    const mesAtualStr = hojeStr.slice(0, 7);

    // Define datas limite conforme período selecionado
    let dInicio = dataInicioParam;
    let dFim = dataFimParam;

    if (periodo === 'hoje') {
      dInicio = hojeStr;
      dFim = hojeStr;
    } else if (periodo === 'semana') {
      const diaSemana = hoje.getDay(); // 0 dom a 6 sab
      const inicioSemana = new Date(hoje);
      inicioSemana.setDate(hoje.getDate() - diaSemana);
      dInicio = inicioSemana.toISOString().slice(0, 10);
      const fimSemana = new Date(inicioSemana);
      fimSemana.setDate(inicioSemana.getDate() + 6);
      dFim = fimSemana.toISOString().slice(0, 10);
    } else if (periodo === 'mes') {
      dInicio = `${mesAtualStr}-01`;
      const ultDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
      dFim = `${mesAtualStr}-${String(ultDia).padStart(2, '0')}`;
    } else if (periodo === 'mes_anterior') {
      const mesAntDate = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
      const mesAntStr = mesAntDate.toISOString().slice(0, 7);
      dInicio = `${mesAntStr}-01`;
      const ultDiaAnt = new Date(mesAntDate.getFullYear(), mesAntDate.getMonth() + 1, 0).getDate();
      dFim = `${mesAntStr}-${String(ultDiaAnt).padStart(2, '0')}`;
    }

    const dentroDoPeriodo = (dataString) => {
      if (!dataString) return false;
      if (dInicio && dataString < dInicio) return false;
      if (dFim && dataString > dFim) return false;
      return true;
    };

    // 1. Procedimentos e Serviços Prestados
    const agendamentosFiltrados = agendamentos.filter((a) => {
      if (a.status === 'cancelado') return false;
      return dentroDoPeriodo(a.data);
    });

    const agendamentosConcluidos = agendamentosFiltrados.filter(
      (a) => a.status === 'concluido' || a.status === 'confirmado'
    );
    const faturamentoServicosRealizado = agendamentosConcluidos.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    const agendamentosPendentes = agendamentosFiltrados.filter(
      (a) => a.status === 'agendado'
    );
    const faturamentoServicosPendente = agendamentosPendentes.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    // 2. Lançamentos Financeiros (Contas a Pagar e a Receber)
    const lancamentosFiltrados = lancamentos.filter((l) => {
      const refData = l.dataPagamento || l.dataVencimento;
      return dentroDoPeriodo(refData);
    });

    // Contas a Pagar (Despesas)
    const despesasPagas = lancamentosFiltrados.filter(
      (l) => l.tipo === 'Pagar' && (l.status === 'Pago' || Boolean(l.dataPagamento))
    );
    const totalDespesasPagas = despesasPagas.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    const despesasPendentes = lancamentosFiltrados.filter(
      (l) => l.tipo === 'Pagar' && l.status === 'Pendente' && !l.dataPagamento
    );
    const totalDespesasPendentes = despesasPendentes.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    // Contas a Receber (Vendas e Outras Entradas Manuais)
    const receitasExtrasRecebidas = lancamentosFiltrados.filter(
      (l) => l.tipo === 'Receber' && (l.status === 'Recebido' || l.status === 'Pago' || Boolean(l.dataPagamento))
    );
    const totalReceitasExtrasRecebidas = receitasExtrasRecebidas.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    const receitasExtrasPendentes = lancamentosFiltrados.filter(
      (l) => l.tipo === 'Receber' && l.status === 'Pendente' && !l.dataPagamento
    );
    const totalReceitasExtrasPendentes = receitasExtrasPendentes.reduce(
      (acc, curr) => acc + (Number(curr.valor) || 0),
      0
    );

    // 3. Totais Consolidados & Lucro
    const totalReceitasRealizadas = faturamentoServicosRealizado + totalReceitasExtrasRecebidas;
    const lucroLiquidoReal = totalReceitasRealizadas - totalDespesasPagas;

    const totalPrevisaoReceber = faturamentoServicosPendente + totalReceitasExtrasPendentes;
    const totalPrevisaoPagar = totalDespesasPendentes;
    const lucroLiquidoProjetado = (totalReceitasRealizadas + totalPrevisaoReceber) - (totalDespesasPagas + totalPrevisaoPagar);

    const margemLucroPercentual = totalReceitasRealizadas > 0
      ? Math.round((lucroLiquidoReal / totalReceitasRealizadas) * 100)
      : 0;

    return {
      periodo,
      dInicio: dInicio || null,
      dFim: dFim || null,
      // Realizado (Efetivado)
      faturamentoServicosRealizado: Number(faturamentoServicosRealizado) || 0,
      totalReceitasExtrasRecebidas: Number(totalReceitasExtrasRecebidas) || 0,
      totalReceitasRealizadas: Number(totalReceitasRealizadas) || 0,
      totalDespesasPagas: Number(totalDespesasPagas) || 0,
      lucroLiquidoReal: Number(lucroLiquidoReal) || 0,
      margemLucroPercentual: Number(margemLucroPercentual) || 0,
      // Previsões (Pendentes)
      faturamentoServicosPendente: Number(faturamentoServicosPendente) || 0,
      totalReceitasExtrasPendentes: Number(totalReceitasExtrasPendentes) || 0,
      totalPrevisaoReceber: Number(totalPrevisaoReceber) || 0,
      totalDespesasPendentes: Number(totalDespesasPendentes) || 0,
      lucroLiquidoProjetado: Number(lucroLiquidoProjetado) || 0,
      // Listas do período
      agendamentosPeriodo: Array.isArray(agendamentosFiltrados) ? agendamentosFiltrados : [],
      lancamentosPeriodo: Array.isArray(lancamentosFiltrados) ? lancamentosFiltrados : [],
      qtdServicosRealizados: Array.isArray(agendamentosConcluidos) ? agendamentosConcluidos.length : 0,
      qtdDespesasPagas: Array.isArray(despesasPagas) ? despesasPagas.length : 0,
      qtdDespesasPendentes: Array.isArray(despesasPendentes) ? despesasPendentes.length : 0,
    };
  } catch (err) {
    console.error('Erro ao calcular resumo financeiro:', err);
    return {
      periodo,
      dInicio: null,
      dFim: null,
      faturamentoServicosRealizado: 0,
      totalReceitasExtrasRecebidas: 0,
      totalReceitasRealizadas: 0,
      totalDespesasPagas: 0,
      lucroLiquidoReal: 0,
      margemLucroPercentual: 0,
      faturamentoServicosPendente: 0,
      totalReceitasExtrasPendentes: 0,
      totalPrevisaoReceber: 0,
      totalDespesasPendentes: 0,
      lucroLiquidoProjetado: 0,
      agendamentosPeriodo: [],
      lancamentosPeriodo: [],
      qtdServicosRealizados: 0,
      qtdDespesasPagas: 0,
      qtdDespesasPendentes: 0,
    };
  }
}

// =======================================================================
// MÓDULO ESPECIALIZADO: ESTÉTICA DE CÍLIOS & LASH DESIGNER
// Prontuário, Ficha de Anamnese Ocular, Mapping, Controle de Retornos,
// Gestão de Validade de Colas/Adesivos, Sinal de Reserva e CRM
// JSA Soluções Tecnológicas © 2026
// =======================================================================

const STORAGE_SALOES_ANAMNESE = 'jsa_salao_anamnese_';
const STORAGE_SALOES_INSUMOS = 'jsa_salao_insumos_';
const STORAGE_SALOES_PACOTES = 'jsa_salao_pacotes_';

// Especializações / Segmentos disponíveis para o estabelecimento
export const SEGMENTOS_SALAO = [
  {
    id: 'cilios',
    nome: 'Estúdio de Cílios & Lash Design',
    icone: '👁️',
    sloganSugerido: 'Realçando a beleza do seu olhar com técnica, saúde ocular e retenção impecável.',
    descricao: 'Especializado em extensão de cílios, mapping, retenção, ficha de anamnese e manutenções periódicas',
  },
  {
    id: 'botox',
    nome: 'Botox & Harmonização Facial (Injetáveis)',
    icone: '💉',
    sloganSugerido: 'Rejuvenescimento, prevenção de rugas e harmonização facial com segurança e precisão médica.',
    descricao: 'Toxina botulínica (3 regiões, full face), preenchimento com ácido hialurônico, bioestimuladores e retoque em 15 dias',
  },
  {
    id: 'barbearia',
    nome: 'Barbearia & Barber Shop',
    icone: '💈',
    sloganSugerido: 'Estilo, precisão no degradê e barboterapia clássica toalha quente.',
    descricao: 'Corte fade, barboterapia, alinhamento e estética masculina',
  },
  {
    id: 'esmaltacao',
    nome: 'Nail Designer & Esmaltação',
    icone: '💅',
    sloganSugerido: 'Alongamento em fibra de vidro, gel e arte em unhas com durabilidade.',
    descricao: 'Alongamento em gel, fibra de vidro, manicure e pedicure',
  },
  {
    id: 'salao_geral',
    nome: 'Salão de Beleza Completo & Cabelos',
    icone: '💇‍♀️',
    sloganSugerido: 'Cortes, coloração, químicas, escovas e penteados de alto padrão.',
    descricao: 'Cortes, mechas, coloração, tratamentos capilares e químicas',
  },
  {
    id: 'estetica',
    nome: 'Estética Facial, Corporal & Spa',
    icone: '✨',
    sloganSugerido: 'Cuidados avançados com a sua pele, corpo e bem-estar.',
    descricao: 'Limpeza de pele, massagens, drenagem e tratamentos estéticos',
  },
];

// Curvaturas oficiais da extensão de cílios
export const CURVATURAS_LASH = ['C', 'CC', 'D', 'DD', 'L', 'M', 'LC', 'LD'];

// Espessuras oficiais dos fios
export const ESPESSURAS_LASH = ['0.03mm', '0.05mm', '0.07mm', '0.10mm', '0.12mm', '0.15mm', '0.20mm'];

// Estilos de Mapping clássicos e modernos
export const ESTILOS_MAPPING = [
  { id: 'gatinho', nome: 'Efeito Gatinho (Cat Eyes)', desc: 'Fios mais longos no canto externo, olhar marcante, sensual e levantado' },
  { id: 'boneca', nome: 'Efeito Boneca (Doll)', desc: 'Fios mais longos no centro dos olhos, olhar aberto, jovial e expressivo' },
  { id: 'esquilo', nome: 'Efeito Esquilo (Squirrel)', desc: 'Ponto alto no arco da sobrancelha, ideal para disfarçar olhos caídos' },
  { id: 'natural', nome: 'Efeito Natural (Open Eyes)', desc: 'Acompanha o tamanho natural dos cílios com suavidade e elegância' },
  { id: 'fox', nome: 'Fox Eyes (Olhar de Raposa)', desc: 'Alongamento em degradê e inclinado na extremidade lateral externa' },
  { id: 'hibrido', nome: 'Híbrido / Kim K (Spikes)', desc: 'Mistura de volumes com picos (spikes) em destaque intercalados' },
];

/**
 * Lista as Fichas de Anamnese & Mapping do Salão
 */
export function listarAnamnesesSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE}${salaoId}`);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (e) {
    console.error('Erro ao ler fichas de anamnese:', e);
  }
  return [];
}

/**
 * Salva ou atualiza Ficha de Anamnese & Mapping
 */
export function salvarAnamneseSalao(salaoIdParam, fichaData) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesSalao(salaoId);
  const id = fichaData.id || `ANAM-${Date.now()}`;

  const novaFicha = {
    id,
    salaoId,
    // Dados da cliente
    clienteNome: fichaData.clienteNome || 'Cliente',
    clienteTelefone: fichaData.clienteTelefone || '',
    clienteEmail: fichaData.clienteEmail || '',
    dataNascimento: fichaData.dataNascimento || '',
    profissao: fichaData.profissao || '',
    // Perguntas de Saúde & Anamnese Ocular
    alergias: fichaData.alergias || 'Nenhuma declarada',
    temAlergiaCianoacrilato: Boolean(fichaData.temAlergiaCianoacrilato),
    usaLentesContato: Boolean(fichaData.usaLentesContato),
    fezCirurgiaOcularRecente: Boolean(fichaData.fezCirurgiaOcularRecente),
    descricaoCirurgia: fichaData.descricaoCirurgia || '',
    gestanteOuLactante: Boolean(fichaData.gestanteOuLactante),
    problemaTireoide: Boolean(fichaData.problemaTireoide),
    dormeDeBrucos: Boolean(fichaData.dormeDeBrucos),
    olhosSensiveisOuLacrimejam: Boolean(fichaData.olhosSensiveisOuLacrimejam),
    usaMascaraProvaDagua: Boolean(fichaData.usaMascaraProvaDagua),
    observacoesSaude: fichaData.observacoesSaude || '',
    // Ficha Técnica de Mapping dos Cílios
    estiloMapping: fichaData.estiloMapping || 'gatinho',
    curvatura: fichaData.curvatura || 'D',
    espessura: fichaData.espessura || '0.07mm',
    tamanhos: fichaData.tamanhos || '8mm a 13mm (Canto int: 8-9mm, Meio: 10-12mm, Canto ext: 13mm)',
    adesivoCola: fichaData.adesivoCola || 'Sobelle / Elite / Rastelli',
    loteCola: fichaData.loteCola || '',
    temperaturaAmbiente: fichaData.temperaturaAmbiente || '22°C',
    umidadeAmbiente: fichaData.umidadeAmbiente || '55%',
    tecnicaUtilizada: fichaData.tecnicaUtilizada || 'Volume Brasileiro',
    // Fotos Antes & Depois
    fotoAntes: fichaData.fotoAntes || null,
    fotoDepois: fichaData.fotoDepois || null,
    // Assinatura Digital do Termo
    termoAceito: Boolean(fichaData.termoAceito),
    assinaturaDigital: fichaData.assinaturaDigital || null, // Base64 dataURL
    dataAssinatura: fichaData.dataAssinatura || new Date().toISOString(),
    // Histórico de Manutenções da Cliente
    manutencoes: Array.isArray(fichaData.manutencoes) ? fichaData.manutencoes : [],
    criadoEm: fichaData.criadoEm || new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  };

  const idx = fichas.findIndex((f) => f.id === id);
  if (idx >= 0) {
    fichas[idx] = { ...fichas[idx], ...novaFicha };
  } else {
    fichas.unshift(novaFicha);
  }

  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE}${salaoId}`, JSON.stringify(fichas));
  window.dispatchEvent(new CustomEvent('salao_anamnese_alterada', { detail: { salaoId, ficha: novaFicha } }));
  return novaFicha;
}

/**
 * Exclui ficha de anamnese
 */
export function excluirAnamneseSalao(salaoIdParam, fichaId) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesSalao(salaoId);
  const filtradas = fichas.filter((f) => f.id !== fichaId);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE}${salaoId}`, JSON.stringify(filtradas));
  window.dispatchEvent(new CustomEvent('salao_anamnese_alterada', { detail: { salaoId, fichaId } }));
  return true;
}

/**
 * Busca ficha de anamnese por cliente
 */
export function obterAnamnesePorCliente(salaoIdParam, termo) {
  if (!termo) return null;
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesSalao(salaoId);
  const t = termo.toLowerCase().trim();
  return (
    fichas.find(
      (f) =>
        f.clienteNome?.toLowerCase().includes(t) ||
        f.clienteTelefone?.replace(/\D/g, '').includes(termo.replace(/\D/g, ''))
    ) || null
  );
}

/**
 * Lista Insumos e Frascos de Cola (Adesivos) com controle de abertura e validade
 */
export function listarInsumosColasSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const hoje = new Date();
        return list.map((item) => {
          let diasAberto = 0;
          let statusValidade = 'otimo'; // 'otimo' | 'atencao' | 'vencido'
          let diasRestantes = 45;

          if (item.dataAbertura) {
            const dtAbertura = new Date(item.dataAbertura);
            const diffTime = Math.abs(hoje - dtAbertura);
            diasAberto = Math.floor(diffTime / (1000 * 60 * 60 * 24));
            const limiteDias = Number(item.validadeDiasAberto || 45);
            diasRestantes = Math.max(0, limiteDias - diasAberto);

            if (diasAberto > limiteDias) {
              statusValidade = 'vencido';
            } else if (diasAberto > limiteDias - 10) {
              statusValidade = 'atencao';
            } else {
              statusValidade = 'otimo';
            }
          }

          return {
            ...item,
            diasAberto,
            diasRestantes,
            statusValidade,
          };
        });
      }
    }
  } catch (e) {
    console.error('Erro ao ler insumos/colas:', e);
  }

  // Exemplos iniciais para teste imediato
  const hojeStr = new Date().toISOString().slice(0, 10);
  const dezDiasAtras = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
  const trintaCincoDiasAtras = new Date(Date.now() - 35 * 86400000).toISOString().slice(0, 10);

  const exemplos = [
    {
      id: 'cola_1',
      nome: 'Adesivo Sobelle Master Elite Black',
      tipo: 'adesivo_cola',
      lote: 'EL-2026-B8',
      dataAbertura: dezDiasAtras,
      validadeDiasAberto: 45,
      quantidadeEstoque: 2,
      temperaturaIdeal: '20°C a 24°C',
      umidadeIdeal: '45% a 65%',
      tempoSecagem: '0.5s a 1s',
      observacoes: 'Frasco principal em uso na bancada 1.',
    },
    {
      id: 'cola_2',
      nome: 'Adesivo Rastelli Glamour Pro',
      tipo: 'adesivo_cola',
      lote: 'RAST-884',
      dataAbertura: trintaCincoDiasAtras,
      validadeDiasAberto: 45,
      quantidadeEstoque: 1,
      temperaturaIdeal: '19°C a 25°C',
      umidadeIdeal: '50% a 70%',
      tempoSecagem: '1s',
      observacoes: 'Atenção: Frasco aberto há 35 dias, providenciar novo frasco para retenção ideal.',
    },
    {
      id: 'ins_fios_y',
      nome: 'Caixa de Cílios Volume Brasileiro Fios Y (Mix 8-14mm Curvatura D)',
      tipo: 'fios',
      marca: 'Nagaraku / DecemMars',
      quantidadeEstoque: 8,
      estoqueMinimo: 3,
      observacoes: 'Tamanhos mais usados: 10, 11 e 12mm',
    },
    {
      id: 'ins_pads',
      nome: 'Pads de Gel Hidrogel Protetor para Pálpebras (Pacote c/ 50 pares)',
      tipo: 'descartavel',
      marca: 'Navina',
      quantidadeEstoque: 4,
      estoqueMinimo: 2,
      observacoes: 'Isolamento de cílios inferiores sem irritação ocular',
    },
  ];

  localStorage.setItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`, JSON.stringify(exemplos));
  return listarInsumosColasSalao(salaoId);
}

/**
 * Salva ou atualiza Insumo / Cola
 */
export function salvarInsumoColaSalao(salaoIdParam, itemData) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`);
  let list = [];
  try {
    if (raw) list = JSON.parse(raw) || [];
  } catch (e) { }

  const id = itemData.id || `INS-${Date.now()}`;
  const novoItem = {
    id,
    salaoId,
    nome: itemData.nome || 'Insumo Lash',
    tipo: itemData.tipo || 'adesivo_cola', // 'adesivo_cola' | 'fios' | 'descartavel' | 'outro'
    lote: itemData.lote || '',
    dataAbertura: itemData.dataAbertura || new Date().toISOString().slice(0, 10),
    validadeDiasAberto: Number(itemData.validadeDiasAberto || 45),
    quantidadeEstoque: Number(itemData.quantidadeEstoque || 1),
    estoqueMinimo: Number(itemData.estoqueMinimo || 2),
    temperaturaIdeal: itemData.temperaturaIdeal || '',
    umidadeIdeal: itemData.umidadeIdeal || '',
    tempoSecagem: itemData.tempoSecagem || '',
    observacoes: itemData.observacoes || '',
    atualizadoEm: new Date().toISOString(),
  };

  const idx = list.findIndex((i) => i.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...novoItem };
  } else {
    list.unshift(novoItem);
  }

  localStorage.setItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent('salao_insumos_alterados', { detail: { salaoId, item: novoItem } }));
  return novoItem;
}

/**
 * Exclui insumo ou cola
 */
export function excluirInsumoColaSalao(salaoIdParam, itemId) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`);
  if (!raw) return true;
  try {
    const list = JSON.parse(raw) || [];
    const filtrados = list.filter((i) => i.id !== itemId);
    localStorage.setItem(`${STORAGE_SALOES_INSUMOS}${salaoId}`, JSON.stringify(filtrados));
    window.dispatchEvent(new CustomEvent('salao_insumos_alterados', { detail: { salaoId, itemId } }));
  } catch (e) { }
  return true;
}

/**
 * Lista Pacotes e Saldo de Sessões de Clientes (ex: 1 Aplicação + 2 Manutenções)
 */
export function listarPacotesSessoesSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  try {
    const raw = localStorage.getItem(`${STORAGE_SALOES_PACOTES}${salaoId}`);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (e) { }
  return [];
}

/**
 * Salva ou cria Pacote de Sessões
 */
export function salvarPacoteSessoesSalao(salaoIdParam, pacoteData) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const pacotes = listarPacotesSessoesSalao(salaoId);
  const id = pacoteData.id || `PAC-${Date.now()}`;

  const total = Number(pacoteData.totalSessoes || 3);
  const usadas = Number(pacoteData.sessoesUtilizadas || 0);
  const restantes = Math.max(0, total - usadas);

  const novoPacote = {
    id,
    salaoId,
    clienteNome: pacoteData.clienteNome || 'Cliente VIP',
    clienteTelefone: pacoteData.clienteTelefone || '',
    nomePacote: pacoteData.nomePacote || 'Combo Lash VIP (1 Aplicação + 2 Manutenções)',
    totalSessoes: total,
    sessoesUtilizadas: usadas,
    sessoesRestantes: restantes,
    valorTotal: Number(pacoteData.valorTotal || 310),
    dataCompra: pacoteData.dataCompra || new Date().toISOString().slice(0, 10),
    validadeMeses: Number(pacoteData.validadeMeses || 2),
    historicoUso: Array.isArray(pacoteData.historicoUso) ? pacoteData.historicoUso : [],
    status: restantes === 0 ? 'concluido' : 'ativo',
    atualizadoEm: new Date().toISOString(),
  };

  const idx = pacotes.findIndex((p) => p.id === id);
  if (idx >= 0) {
    pacotes[idx] = { ...pacotes[idx], ...novoPacote };
  } else {
    pacotes.unshift(novoPacote);
  }

  localStorage.setItem(`${STORAGE_SALOES_PACOTES}${salaoId}`, JSON.stringify(pacotes));
  window.dispatchEvent(new CustomEvent('salao_pacotes_alterados', { detail: { salaoId, pacote: novoPacote } }));
  return novoPacote;
}

/**
 * Consome / dá baixa em 1 sessão de um pacote ativo
 */
export function consumirSessaoPacote(salaoIdParam, pacoteId, dadosUso = {}) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const pacotes = listarPacotesSessoesSalao(salaoId);
  const idx = pacotes.findIndex((p) => p.id === pacoteId);
  if (idx < 0) return null;

  const p = pacotes[idx];
  if (p.sessoesRestantes <= 0) {
    throw new Error('Todas as sessões deste pacote já foram consumidas!');
  }

  const novasUsadas = p.sessoesUtilizadas + 1;
  const novasRestantes = p.totalSessoes - novasUsadas;
  const novoRegistro = {
    data: dadosUso.data || new Date().toISOString().slice(0, 10),
    servico: dadosUso.servico || 'Sessão de Manutenção de Cílios',
    profissional: dadosUso.profissional || 'Equipe Lash',
    observacoes: dadosUso.observacoes || 'Sessão debitada do pacote',
  };

  const atualizado = {
    ...p,
    sessoesUtilizadas: novasUsadas,
    sessoesRestantes: novasRestantes,
    status: novasRestantes === 0 ? 'concluido' : 'ativo',
    historicoUso: [novoRegistro, ...(p.historicoUso || [])],
    atualizadoEm: new Date().toISOString(),
  };

  pacotes[idx] = atualizado;
  localStorage.setItem(`${STORAGE_SALOES_PACOTES}${salaoId}`, JSON.stringify(pacotes));
  window.dispatchEvent(new CustomEvent('salao_pacotes_alterados', { detail: { salaoId, pacote: atualizado } }));
  return atualizado;
}

/**
 * Exclui pacote de sessões
 */
export function excluirPacoteSessoesSalao(salaoIdParam, pacoteId) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const pacotes = listarPacotesSessoesSalao(salaoId);
  const filtrados = pacotes.filter((p) => p.id !== pacoteId);
  localStorage.setItem(`${STORAGE_SALOES_PACOTES}${salaoId}`, JSON.stringify(filtrados));
  window.dispatchEvent(new CustomEvent('salao_pacotes_alterados', { detail: { salaoId, pacoteId } }));
  return true;
}

/**
 * CRM LASH: Obtém clientes para controle de retorno e régua de reativação
 * Analisa os agendamentos concluídos e calcula o intervalo de dias desde a última sessão.
 */
export function obterClientesParaRetorno(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const agendamentos = listarAgendamentos(salaoId);
  const hoje = new Date();

  // Mapeia o último atendimento por cliente
  const mapaUltimoAtendimento = {};

  agendamentos.forEach((a) => {
    if (a.status !== 'concluido' && a.status !== 'confirmado') return;
    if (!a.clienteNome || !a.data) return;

    const chave = `${a.clienteNome.trim().toLowerCase()}_${(a.clienteTelefone || '').replace(/\D/g, '')}`;
    if (!mapaUltimoAtendimento[chave] || new Date(a.data) > new Date(mapaUltimoAtendimento[chave].data)) {
      mapaUltimoAtendimento[chave] = {
        clienteNome: a.clienteNome,
        clienteTelefone: a.clienteTelefone || '',
        servico: a.servico || 'Extensão de Cílios',
        profissional: a.profissional || 'Lash Designer',
        data: a.data,
      };
    }
  });

  const listaClientes = Object.values(mapaUltimoAtendimento);
  const retornoIdeal = []; // 15 a 21 dias (Período perfeito de manutenção)
  const atencaoLimite = []; // 22 a 29 dias (Quase perdendo o prazo de manutenção)
  const inativas = []; // 30 a 44 dias (Régua de reativação)
  const perdidas = []; // >= 45 dias (Risco de perda total)

  listaClientes.forEach((item) => {
    const dtAtend = new Date(item.data);
    const diffTime = Math.abs(hoje - dtAtend);
    const dias = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    const obj = { ...item, diasDesdeUltimo: dias };

    if (dias >= 14 && dias <= 21) {
      retornoIdeal.push(obj);
    } else if (dias >= 22 && dias <= 29) {
      atencaoLimite.push(obj);
    } else if (dias >= 30 && dias <= 44) {
      inativas.push(obj);
    } else if (dias >= 45) {
      perdidas.push(obj);
    }
  });

  // Ordena por dias
  retornoIdeal.sort((a, b) => b.diasDesdeUltimo - a.diasDesdeUltimo);
  atencaoLimite.sort((a, b) => b.diasDesdeUltimo - a.diasDesdeUltimo);
  inativas.sort((a, b) => b.diasDesdeUltimo - a.diasDesdeUltimo);
  perdidas.sort((a, b) => b.diasDesdeUltimo - a.diasDesdeUltimo);

  return {
    totalClientesMapeadas: listaClientes.length,
    retornoIdeal,
    atencaoLimite,
    inativas,
    perdidas,
  };
}

/**
 * Gera mensagem personalizada para WhatsApp de retorno / CRM
 */
export function gerarMensagemWhatsAppRetorno(cliente, tipo = 'manutencao_ideal', configSalao = null) {
  const nomeSalao = configSalao?.nomeSalao || 'Nosso Estúdio de Cílios';
  const primeiroNome = (cliente.clienteNome || 'Cliente').split(' ')[0];

  if (tipo === 'manutencao_ideal') {
    return `Olá, *${primeiroNome}*! ✨ Tudo bem com você?\n\nPassando para lembrar que já se passaram *${cliente.diasDesdeUltimo} dias* desde a sua última aplicação de cílios aqui no *${nomeSalao}*! 👁️💖\n\nEsse é o momento *perfeito para fazer sua manutenção*, garantir que o olhar continue cheio, alinhado e manter a saúde dos seus fios naturais.\n\nPodemos reservar o seu horário para esta semana? Responda aqui com seu melhor dia e horário! 🥰✨`;
  }

  if (tipo === 'atencao_limite') {
    return `Olá, *${primeiroNome}*! Tudo bem? 💖\n\nNotamos aqui na agenda do *${nomeSalao}* que seu último atendimento faz *${cliente.diasDesdeUltimo} dias*.\n\n⚠️ O prazo máximo recomendado para manutenção é de até 21 dias para aproveitar o valor reduzido de manutenção e preservar seus fios! Se passar dessa semana, será necessário fazer uma nova aplicação completa.\n\nVamos garantir seu horário antes que fique sem vaga? 📲`;
  }

  if (tipo === 'reativacao') {
    return `Oi, *${primeiroNome}*! Que saudades de você aqui no *${nomeSalao}*! ✨\n\nJá faz mais de um mês desde seu último atendimento e preparamos um carinho especial para o seu retorno neste mês: agendando sua nova aplicação completa, você ganha uma higienização profunda + escovinha de cristal exclusiva! 🎁👁️\n\nQual dia fica melhor para você renovar o seu olhar? 💖`;
  }

  return `Olá, *${primeiroNome}*! Tudo bem? Passando para te convidar a renovar seus cílios aqui no *${nomeSalao}*! Como estão seus horários para esta semana? ✨`;
}

/**
 * Gera mensagem de pós-atendimento com instruções de cuidados Lash
 */
export function gerarMensagemPosAtendimentoLash(cliente, agendamento = null, configSalao = null) {
  const nomeSalao = configSalao?.nomeSalao || 'Nosso Estúdio de Cílios';
  const primeiroNome = (cliente.clienteNome || agendamento?.clienteNome || 'Cliente').split(' ')[0];

  return `✨ *INSTRUÇÕES DE CUIDADOS COM SEUS CÍLIOS* ✨\n\nOlá, *${primeiroNome}*! Foi um prazer atender você hoje no *${nomeSalao}*! O seu olhar ficou deslumbrante! 💖\n\nPara que sua extensão tenha a *MÁXIMA RETENÇÃO* e dure semanas com fios impecáveis, siga essas dicas essenciais:\n\n1️⃣ *Primeiras Horas:* Evite água quente, sauna, vapor excessivo ou esfregar os olhos.\n2️⃣ *Higienização Diária:* Lave seus cílios todos os dias com espuma de shampoo neutro infantil (Johnson) e água fria para manter a raiz limpa e livre de oleosidade.\n3️⃣ *Escovação:* Escove os fios delicadamente uma vez ao dia com a escovinha que você recebeu, sempre das pontas para o meio (nunca puxe a raiz).\n4️⃣ *Proibido Rímel:* Não utilize máscara de cílios (rímel), curvex ou demaquilantes bifásicos oleosos na região dos olhos.\n5️⃣ *Ao Dormir:* Evite dormir com o rosto amassado no travesseiro.\n\n📅 *DICA DE OURO:* Agende sua manutenção entre *15 a 21 dias* para garantir fios sempre alinhados e cheios com valor especial!\n\nQualquer dúvida estamos à sua total disposição! Tenha um dia maravilhoso! 🥰👁️✨`;
}

/**
 * Aplica Preset oficial de Estúdio de Cílios & Lash Design
 */
export function aplicarPresetLashDesign(salaoIdParam = null, userCustom = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario(userCustom);
  const cfgAtual = obterConfiguracaoSalao(userCustom);

  // 1. Atualiza configuração para segmento de cílios com sinal de reserva
  const novaConfig = {
    ...cfgAtual,
    segmento: 'cilios',
    nomeSegmento: 'Estúdio de Cílios & Lash Design',
    slogan: cfgAtual.slogan || 'Realçando sua beleza natural com sofisticação e excelência',
    intervaloMinutos: 30, // base da grade
    taxaSinalReserva: cfgAtual.taxaSinalReserva || 30.0, // R$ 30,00 de sinal padrão
    exigirSinalOnline: true,
  };
  salvarConfiguracaoSalao(novaConfig, userCustom);

  // 2. Adiciona os procedimentos de cílios ao catálogo do salão se ainda não existirem
  const servicosAtuais = listarServicos(salaoId);
  const nomesExistentes = new Set(servicosAtuais.map((s) => (s.nome || '').toLowerCase().trim()));

  const novosParaAdicionar = SERVICOS_PADRAO_LASH.filter(
    (s) => !nomesExistentes.has((s.nome || '').toLowerCase().trim())
  );

  let listaCombinada = servicosAtuais;
  if (novosParaAdicionar.length > 0) {
    listaCombinada = [...servicosAtuais, ...novosParaAdicionar];
    localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(listaCombinada));
    window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos: listaCombinada } }));
  }

  // 3. Inicializa estoque e colas se vazio
  listarInsumosColasSalao(salaoId);

  return novaConfig;
}

// ============================================================================
// RAMOS DE ATUAÇÃO E SERVIÇOS LIBERADOS PELO ADMIN MULTI-SALÃO
// ============================================================================

export const RAMOS_SALOES = [
  {
    id: 'cilios',
    nome: 'Estética de Cílios & Lash Design',
    curto: 'Estética Cílios',
    icone: '👁️',
    cor: '#ec4899',
    descricao: 'Extensão de cílios (Fio a Fio, Volume Russo, Volume Brasileiro, Mega Volume), Mapping, Anamnese, Retorno 15-21 dias e Link na Bio.',
    categoriaPrincipal: 'Sobrancelhas & Cílios',
  },
  {
    id: 'botox',
    nome: 'Botox & Harmonização Facial (Injetáveis)',
    curto: 'Botox & Injetáveis',
    icone: '💉',
    cor: '#8b5cf6',
    descricao: 'Toxina botulínica (3 regiões, full face), Preenchimento com ácido hialurônico, Bioestimulador, Skinbooster e Retoque 15 dias.',
    categoriaPrincipal: 'Estética Facial & Corporal',
  },
  {
    id: 'barbearia',
    nome: 'Barbearia & Barber Shop Masculino',
    curto: 'Barbearia & Fade',
    icone: '💈',
    cor: '#3b82f6',
    descricao: 'Cortes degradê/fade visagistas, Barboterapia tradicional com toalha quente, alinhamento e pigmentação de barba.',
    categoriaPrincipal: 'Barbearia & Masculino',
  },
  {
    id: 'esmaltacao',
    nome: 'Estética & Esmaltação (Nail Designer)',
    curto: 'Unhas & Esmaltação',
    icone: '💅',
    cor: '#f43f5e',
    descricao: 'Alongamento em fibra de vidro, gel moldado, esmaltação em gel de alta durabilidade, blindagem e spa dos pés podal.',
    categoriaPrincipal: 'Unhas & Nail Designer',
  },
  {
    id: 'cabelo',
    nome: 'Cabelo Feminino & Mechas Iluminadas',
    curto: 'Cabelo Feminino',
    icone: '💇‍♀️',
    cor: '#eab308',
    descricao: 'Cortes visagistas femininos, mechas iluminadas, morena iluminada, coloração, cronograma capilar e escovas.',
    categoriaPrincipal: 'Cabelo Feminino',
  },
  {
    id: 'spa',
    nome: 'Spa, Terapias & Bem-Estar',
    curto: 'Spa & Massoterapia',
    icone: '🧖‍♀️',
    cor: '#10b981',
    descricao: 'Massagem relaxante com óleos essenciais, drenagem linfática corporal, limpeza profunda de pele e renovação podal.',
    categoriaPrincipal: 'Spa & Bem-Estar',
  },
];

// Procedimentos Especializados de Botox & Injetáveis
export const SERVICOS_PADRAO_BOTOX = [
  {
    id: 'botox_3_regioes',
    nome: 'Aplicação de Botox (Toxina Botulínica - 3 Regiões)',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 45,
    valor: 980.0,
    tipoOferta: 'promocao',
    valorPromocional: 850.0,
    descricaoOferta: 'Regiões Frontal (Testa), Glabela (Entre as Sobrancelhas) e Periorbicular (Pés de Galinha)',
    itensInclusos: 'Avaliação facial detalhada, demarcação de pontos, assepsia, anestésico tópico e aplicação com agulha ultrafina',
    descricao: 'Tratamento de rugas dinâmicas e linhas de expressão com toxina botulínica pura de alta durabilidade.',
    destaque: true,
  },
  {
    id: 'botox_full_face',
    nome: 'Botox Terço Superior Facial Completo (Full Face)',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 60,
    valor: 1350.0,
    tipoOferta: 'normal',
    descricao: 'Tratamento completo da testa, glabela, pés de galinha, bunny lines (rugas do nariz) e elevação de cauda de sobrancelhas.',
    destaque: true,
  },
  {
    id: 'preenchimento_labial',
    nome: 'Preenchimento Labial com Ácido Hialurônico (1ml)',
    categoria: 'Estética Facial & Corporal',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 1150.0,
    tipoOferta: 'promocao',
    valorPromocional: 990.0,
    descricaoOferta: 'Contorno, hidratação e volume com ácido hialurônico reticulado com lidocaína para máximo conforto',
    descricao: 'Definição do arco do cupido, hidratação profunda e volume proporcional à harmonia da face.',
    destaque: true,
  },
  {
    id: 'bioestimulador_colageno',
    nome: 'Bioestimulador de Colágeno Facial (Radiesse / Sculptra)',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 60,
    valor: 1850.0,
    tipoOferta: 'normal',
    descricao: 'Estímulo potente da neocolagênese para combate à flacidez, reestruturação da derme e efeito lifting gradual.',
  },
  {
    id: 'skinbooster_injetavel',
    nome: 'Skinbooster Injetável de Alta Hidratação & Glow',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 45,
    valor: 550.0,
    tipoOferta: 'normal',
    descricao: 'Injeções de microgotas de ácido hialurônico não reticulado para restaurar o viço, elasticidade e luminosidade.',
  },
  {
    id: 'botox_retorno_avaliacao',
    nome: 'Retorno & Avaliação de Retoque de Botox (15 Dias)',
    categoria: 'Estética Facial & Corporal',
    publico: 'Unissex',
    duracaoMinutos: 30,
    valor: 0.0,
    tipoOferta: 'normal',
    descricao: 'Avaliação presencial obrigatória aos 15 dias após a aplicação para conferência de simetria e refinamento pontual caso necessário.',
    destaque: true,
  },
];

// Procedimentos Especializados de Barbearia Masculina
export const SERVICOS_PADRAO_BARBEARIA = [
  {
    id: 'barb_corte_fade',
    nome: 'Corte Masculino Degradê / Fade & Visagismo',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 40,
    valor: 45.0,
    tipoOferta: 'normal',
    descricao: 'Corte moderno com navalha ou shaver, transição suave de fade e penteado finalizado com pomada matte.',
    destaque: true,
  },
  {
    id: 'barb_barboterapia',
    nome: 'Barboterapia Tradicional com Toalha Quente & Óleos',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 40,
    valor: 45.0,
    tipoOferta: 'normal',
    descricao: 'Higienização, abertura dos poros com toalha aquecida aromática, barbear preciso com navalha descartável e pós-barba refrescante.',
    destaque: true,
  },
  {
    id: 'barb_combo_completo',
    nome: 'COMBO BARBA VIP: Corte + Barboterapia + Sobrancelha',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 60,
    valor: 85.0,
    tipoOferta: 'combo',
    valorPromocional: 70.0,
    descricaoOferta: 'Combo completo de cabelo fade, barba desenhada com toalha quente e alinhamento de sobrancelha',
    descricao: 'O pacote preferido dos clientes para renovação completa do visual com economia.',
    destaque: true,
  },
  {
    id: 'barb_alinhamento',
    nome: 'Alinhamento & Pigmentação de Barba',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 35,
    valor: 40.0,
    tipoOferta: 'normal',
    descricao: 'Preenchimento visual de falhas com pigmentação semipermanente de acabamento natural e contorno navalhado.',
  },
  {
    id: 'barb_platinado',
    nome: 'Platinado Global / Nevou Masculino',
    categoria: 'Barbearia & Masculino',
    publico: 'Masculino',
    duracaoMinutos: 90,
    valor: 140.0,
    tipoOferta: 'normal',
    descricao: 'Descoloração em múltiplos passos com proteção do couro cabeludo e matização branco gelo / prata.',
  },
];

// Procedimentos Especializados de Esmaltação & Nail Designer
export const SERVICOS_PADRAO_ESMALTACAO = [
  {
    id: 'unha_alongamento_fibra',
    nome: 'Alongamento em Fibra de Vidro com Curvatura C',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 120,
    valor: 180.0,
    tipoOferta: 'promocao',
    valorPromocional: 149.9,
    descricaoOferta: 'Alongamento com estrutura em fibra ultrafina, curvatura C elegante e esmaltação inclusa',
    descricao: 'Unhas longas, resistentes e com espessura extremamente fina e natural.',
    destaque: true,
  },
  {
    id: 'unha_alongamento_gel',
    nome: 'Alongamento em Gel Moldado / Tip Estruturado',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 110,
    valor: 165.0,
    tipoOferta: 'normal',
    descricao: 'Alongamento em gel construtor com molde russo para formato impecável (quadrada, amendoada ou bailarina).',
  },
  {
    id: 'unha_manutencao_fibra',
    nome: 'Manutenção de Alongamento em Gel / Fibra (Até 25 Dias)',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 75,
    valor: 95.0,
    tipoOferta: 'normal',
    descricao: 'Nivelamento do crescimento, remoção de ar/infiltrações, reforço da borda livre e nova esmaltação.',
    destaque: true,
  },
  {
    id: 'unha_esmalte_gel',
    nome: 'Esmaltação em Gel de Longa Duração (Unhas Naturais)',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 50,
    valor: 65.0,
    tipoOferta: 'normal',
    descricao: 'Esmalte curado em cabine LED/UV que não descasca, não perde o brilho e dura de 15 a 21 dias intacto.',
    destaque: true,
  },
  {
    id: 'unha_mani_pedi',
    nome: 'Manicure & Pedicure Completa Tradicional',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 60.0,
    tipoOferta: 'normal',
    descricao: 'Cutilagem russa ou tradicional, esfoliação, lixamento, hidratação profunda e esmaltação clássica.',
  },
  {
    id: 'unha_spa_pes',
    nome: 'Spa dos Pés com Plástica Podal & Renovação',
    categoria: 'Unhas & Nail Designer',
    publico: 'Unissex',
    duracaoMinutos: 45,
    valor: 65.0,
    tipoOferta: 'normal',
    descricao: 'Emoliência de calosidades, esfoliação com sais marinhos, lixamento e massagem relaxante com uréia a 10%.',
  },
  {
    id: 'unha_blindagem_diamante',
    nome: 'Blindagem Diamante / Banho de Gel Protetor',
    categoria: 'Unhas & Nail Designer',
    publico: 'Feminino',
    duracaoMinutos: 45,
    valor: 75.0,
    tipoOferta: 'normal',
    descricao: 'Camada de gel reforçado sobre a unha natural para evitar quebras e permitir que cresça forte e saudável.',
  },
];

export const SERVICOS_PADRAO_NAILS = SERVICOS_PADRAO_ESMALTACAO;

const STORAGE_SALOES_ANAMNESE_BOTOX = 'jsa_salao_anamnese_botox_';

/**
 * Obtém os ramos liberados para um determinado salão
 */
export function obterRamosLiberadosSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const saloes = listarCatalogoSaloes();
  const salao = saloes.find((s) => s.id === salaoId);
  if (salao?.ramosAtivos && Array.isArray(salao.ramosAtivos) && salao.ramosAtivos.length > 0) {
    return salao.ramosAtivos;
  }
  const cfg = obterConfiguracaoSalao(salaoId);
  if (cfg?.ramosAtivos && Array.isArray(cfg.ramosAtivos) && cfg.ramosAtivos.length > 0) {
    return cfg.ramosAtivos;
  }
  return ['cilios', 'esmaltacao', 'cabelo'];
}

/**
 * Aplica os ramos de atuação ao salão selecionado pelo ADMIN:
 * Sincroniza configurações, módulos e insere os procedimentos especializados no catálogo do salão.
 */
export function aplicarRamosAoCatalogoSalao(salaoIdParam = null, ramosAtivos = ['cilios'], ramoPrincipal = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const salaoAtual = (listarCatalogoSaloes() || []).find((s) => s.id === salaoId);
  const cfgAtual = obterConfiguracaoSalao(salaoId);

  const ramosValidos = Array.isArray(ramosAtivos) && ramosAtivos.length > 0 ? ramosAtivos : ['cilios'];
  // PRESERVA O RAMO PRINCIPAL / SEGMENTO ATUAL DO SALÃO caso não tenha sido especificado explicitamente
  const principal = ramoPrincipal || salaoAtual?.ramoPrincipal || cfgAtual?.ramoPrincipal || cfgAtual?.segmento || ramosValidos[0] || 'cilios';
  const rObj = RAMOS_SALOES.find((r) => r.id === principal);

  // 1. Atualiza salão no catálogo geral
  atualizarSalaoNoCatalogo(salaoId, {
    ramosAtivos: ramosValidos,
    ramoPrincipal: principal,
    segmento: principal,
  });

  // 2. Atualiza configuração do salão
  const novaConfig = {
    ...cfgAtual,
    segmento: principal,
    nomeSegmento: cfgAtual.nomeSegmento || rObj?.nome || 'Estúdio de Beleza & Estética',
    slogan: cfgAtual.slogan || rObj?.descricao || 'Realçando sua beleza com sofisticação e alta tecnologia',
    ramosAtivos: ramosValidos,
    ramoPrincipal: principal,
    modulosLiberados: {
      ...(cfgAtual.modulosLiberados || {}),
      cilios: ramosValidos.includes('cilios'),
      botox: ramosValidos.includes('botox'),
      barbearia: ramosValidos.includes('barbearia'),
      esmaltacao: ramosValidos.includes('esmaltacao'),
      cabelo: ramosValidos.includes('cabelo'),
      spa: ramosValidos.includes('spa'),
    },
  };
  salvarConfiguracaoSalao(novaConfig, salaoId);

  // 3. Monta catálogo unificado com os serviços dos ramos liberados
  let novosServicos = [];
  if (ramosValidos.includes('cilios')) novosServicos.push(...SERVICOS_PADRAO_LASH);
  if (ramosValidos.includes('botox')) novosServicos.push(...SERVICOS_PADRAO_BOTOX);
  if (ramosValidos.includes('barbearia')) novosServicos.push(...SERVICOS_PADRAO_BARBEARIA);
  if (ramosValidos.includes('esmaltacao')) novosServicos.push(...SERVICOS_PADRAO_ESMALTACAO);
  if (ramosValidos.includes('cabelo')) novosServicos.push(...SERVICOS_PADRAO_CABELO);
  if (ramosValidos.includes('spa')) novosServicos.push(...SERVICOS_PADRAO_SPA);

  if (novosServicos.length === 0) {
    novosServicos = SERVICOS_PADRAO;
  }

  const servicosAtuais = listarServicos(salaoId) || [];
  // Mantém TODOS os serviços atuais do salão e apenas adiciona os novos procedimentos que ainda não existem
  const nomesExistentes = new Set(servicosAtuais.map((s) => s.nome.toLowerCase().trim()));
  const paraAdicionar = novosServicos.filter((s) => !nomesExistentes.has(s.nome.toLowerCase().trim()));

  const listaFinal = [...servicosAtuais, ...paraAdicionar];
  localStorage.setItem(`${STORAGE_SALOES_SERVICOS}${salaoId}`, JSON.stringify(listaFinal));

  // Dispara eventos para atualizar componentes ativos em tempo real
  window.dispatchEvent(new CustomEvent('salao_alterado', { detail: { salaoId, config: novaConfig } }));
  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: novaConfig }));
  window.dispatchEvent(new CustomEvent('salao_ramos_alterados', { detail: { salaoId, ramos: ramosValidos } }));
  window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos: listaFinal } }));

  return { config: novaConfig, servicos: listaFinal, salaoId };
}

/**
 * Prontuário & Anamnese Especializada para Botox & Harmonização Facial
 */
export function listarAnamnesesBotoxSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE_BOTOX}${salaoId}`);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) { }
  }
  return [
    {
      id: 'botox_amostra_1',
      clienteNome: 'Mariana Duarte',
      clienteTelefone: '(66) 99881-2244',
      procedimento: 'Aplicação de Toxina Botulínica (3 Regiões)',
      dataAplicacao: '2026-11-15',
      dataRetornoSugerido: '2026-11-30',
      marcaToxina: 'Botox Allergan (100U)',
      loteToxina: 'C3948-2026',
      unidadesAplicadas: 48,
      regioes: ['Frontal (Testa)', 'Glabela', 'Pés de Galinha'],
      contraindicacoes: 'Nenhuma contraindicação relatada. Sem histórico alérgico.',
      observacoes: 'Pele com excelente tônus. Retorno de 15 dias para avaliar simetria e necessidade de retoque.',
      retornoRealizado: false,
      criadoEm: '2026-11-15T10:00:00.000Z',
    },
  ];
}

export function salvarAnamneseBotoxSalao(ficha, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesBotoxSalao(salaoId);
  const index = fichas.findIndex((f) => f.id === ficha.id);
  const nova = {
    ...ficha,
    id: ficha.id || `BTX-${Date.now()}`,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };
  if (index >= 0) {
    fichas[index] = nova;
  } else {
    fichas.unshift({ ...nova, criadoEm: new Date().toISOString() });
  }
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_BOTOX}${salaoId}`, JSON.stringify(fichas));
  return nova;
}

export function excluirAnamneseBotoxSalao(id, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesBotoxSalao(salaoId).filter((f) => f.id !== id);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_BOTOX}${salaoId}`, JSON.stringify(fichas));
  return true;
}

// Procedimentos Especializados de Cabelo Feminino & Mechas
export const SERVICOS_PADRAO_CABELO = [
  {
    id: 'cabelo_corte_visagista',
    nome: 'Corte Feminino Visagista & Escova Modelada',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 50,
    valor: 95.0,
    tipoOferta: 'normal',
    descricao: 'Diagnóstico capilar visagista, lavagem terapêutica, corte personalizado e finalização com escova modelada.',
    destaque: true,
  },
  {
    id: 'cabelo_mechas_iluminada',
    nome: 'Morena Iluminada / Mechas Luxo com Matização',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 150,
    valor: 320.0,
    tipoOferta: 'promocao',
    valorPromocional: 260.0,
    descricaoOferta: 'Técnica exclusiva Morena Iluminada / Mechas com tratamento Plex e matização inclusa',
    descricao: 'Descoloração com proteção capilar anti-danos, tonalização precisa e escova finalizadora.',
    destaque: true,
  },
  {
    id: 'cabelo_cronograma_capilar',
    nome: 'Cronograma Capilar Completo (Nutrição + Reconstrução)',
    categoria: 'Cabelo Feminino',
    publico: 'Feminino',
    duracaoMinutos: 50,
    valor: 130.0,
    tipoOferta: 'oferta',
    valorPromocional: 99.0,
    descricaoOferta: 'Tratamento intensivo de reposição lipídica e selagem de cutículas',
    descricao: 'Tratamento de alto impacto para fios danificados, ressecados ou com químicas.',
    destaque: false,
  },
];

// Procedimentos Especializados de Spa & Bem-Estar
export const SERVICOS_PADRAO_SPA = [
  {
    id: 'spa_massagem_relaxante',
    nome: 'Massagem Relaxante com Óleos Essenciais (Corpo Inteiro)',
    categoria: 'Spa & Bem-Estar',
    publico: 'Unissex',
    duracaoMinutos: 60,
    valor: 140.0,
    tipoOferta: 'normal',
    descricao: 'Manobras suaves e profundas para alívio de tensões, redução do estresse e relaxamento muscular integral.',
    destaque: true,
  },
  {
    id: 'spa_drenagem_linfatica',
    nome: 'Drenagem Linfática Corporal Manual',
    categoria: 'Spa & Bem-Estar',
    publico: 'Feminino',
    duracaoMinutos: 60,
    valor: 130.0,
    tipoOferta: 'promocao',
    valorPromocional: 110.0,
    descricaoOferta: 'Redução de retenção de líquidos e inchaço corporal',
    descricao: 'Técnica suave com movimentos precisos para ativação da circulação e eliminação de toxinas.',
    destaque: true,
  },
  {
    id: 'spa_limpeza_pele_profunda',
    nome: 'Limpeza de Pele Profunda com Extração & LED Terapia',
    categoria: 'Spa & Bem-Estar',
    publico: 'Unissex',
    duracaoMinutos: 75,
    valor: 160.0,
    tipoOferta: 'normal',
    descricao: 'Higienização profunda, emoliência, extração de cravos, máscara calmante e fototerapia LED.',
    destaque: true,
  },
];

// Constantes de Armazenamento para Prontuários Especializados dos Ramos
export const STORAGE_SALOES_ANAMNESE_BARBEARIA = 'jsa_salao_anamnese_barb_';
export const STORAGE_SALOES_ANAMNESE_NAILS = 'jsa_salao_anamnese_nails_';
export const STORAGE_SALOES_ANAMNESE_CABELO = 'jsa_salao_anamnese_cabelo_';
export const STORAGE_SALOES_ANAMNESE_SPA = 'jsa_salao_anamnese_spa_';

/**
 * Valida se um determinado serviço pertence a algum dos ramos liberados pelo ADMIN
 */
export function servicoPertenceAosRamos(servico, ramosLiberados = ['cilios']) {
  if (!servico) return false;
  const ramos = Array.isArray(ramosLiberados) && ramosLiberados.length > 0 ? ramosLiberados : ['cilios', 'esmaltacao', 'cabelo'];
  
  if (servico.ramoId && ramos.includes(servico.ramoId)) return true;

  const nome = (servico.nome || '').toLowerCase();
  const cat = (servico.categoria || '').toLowerCase();
  const desc = (servico.descricao || '').toLowerCase();
  const texto = `${nome} ${cat} ${desc}`;

  // Cílios
  if (ramos.includes('cilios')) {
    if (
      cat.includes('cílios') ||
      cat.includes('cilios') ||
      cat.includes('sobrancelha') ||
      cat.includes('makers') ||
      cat.includes('maquiagem') ||
      texto.includes('cílios') ||
      texto.includes('cilios') ||
      texto.includes('lash') ||
      texto.includes('fio a fio') ||
      texto.includes('volume russo') ||
      texto.includes('volume brasileiro') ||
      texto.includes('mega volume') ||
      texto.includes('mapping') ||
      texto.includes('lifting') ||
      texto.includes('henna') ||
      texto.includes('maquiagem') ||
      texto.includes('makers') ||
      texto.includes('remoção química') ||
      texto.includes('remocao quimica') ||
      texto.includes('manutenção') ||
      texto.includes('manutencao')
    ) return true;
  }
  // Botox
  if (ramos.includes('botox')) {
    if (texto.includes('botox') || texto.includes('toxina') || texto.includes('harmonização') || texto.includes('injetáve') || texto.includes('preenchimento') || texto.includes('hialurônico') || texto.includes('skinbooster') || texto.includes('bioestimulador')) return true;
  }
  // Barbearia
  if (ramos.includes('barbearia')) {
    if (cat.includes('barbearia') || cat.includes('masculino') || texto.includes('barba') || texto.includes('fade') || texto.includes('degradê') || texto.includes('corte masculino') || texto.includes('barboterapia') || texto.includes('toalha quente')) return true;
  }
  // Esmaltação
  if (ramos.includes('esmaltacao')) {
    if (cat.includes('unha') || cat.includes('nail') || texto.includes('manicure') || texto.includes('pedicure') || texto.includes('fibra de vidro') || texto.includes('gel moldado') || texto.includes('esmaltação') || texto.includes('esmaltacao') || texto.includes('alongamento em')) return true;
  }
  // Cabelo
  if (ramos.includes('cabelo')) {
    if (cat.includes('cabelo') || texto.includes('mechas') || texto.includes('morena iluminada') || texto.includes('escova') || texto.includes('cronograma capilar') || texto.includes('corte feminino') || texto.includes('coloração') || texto.includes('hidratação')) return true;
  }
  // Spa
  if (ramos.includes('spa')) {
    if (cat.includes('spa') || cat.includes('bem-estar') || texto.includes('massagem') || texto.includes('drenagem') || texto.includes('limpeza de pele') || texto.includes('terapia') || texto.includes('relaxante')) return true;
  }

  // Combos
  if (cat.includes('combos') || servico.tipoOferta === 'combo') {
    for (const r of ramos) {
      if (r === 'cilios' && (texto.includes('cilio') || texto.includes('lash') || texto.includes('fio') || texto.includes('manuten'))) return true;
      if (r === 'botox' && texto.includes('botox')) return true;
      if (r === 'barbearia' && (texto.includes('barba') || texto.includes('masc'))) return true;
      if (r === 'esmaltacao' && (texto.includes('unha') || texto.includes('manicure'))) return true;
      if (r === 'cabelo' && texto.includes('cabelo')) return true;
      if (r === 'spa' && (texto.includes('spa') || texto.includes('massagem'))) return true;
    }
  }

  return false;
}

/**
 * Filtra a lista de procedimentos retornando estritamente os liberados para o salão
 */
export function filtrarServicosPorRamosLiberados(servicos = [], ramosLiberados = ['cilios']) {
  return servicos.filter((s) => servicoPertenceAosRamos(s, ramosLiberados));
}

/**
 * Retorna as categorias de procedimentos disponíveis conforme os ramos ativos
 */
export function obterCategoriasLiberadasSalao(ramosLiberados = ['cilios']) {
  const ramos = Array.isArray(ramosLiberados) && ramosLiberados.length > 0 ? ramosLiberados : ['cilios'];
  const cats = [];
  if (ramos.includes('cilios')) {
    cats.push('Sobrancelhas & Cílios');
    cats.push('Makers & Maquiagem');
  }
  if (ramos.includes('botox')) cats.push('Estética Facial & Corporal');
  if (ramos.includes('barbearia')) cats.push('Barbearia & Masculino');
  if (ramos.includes('esmaltacao')) cats.push('Unhas & Nail Designer');
  if (ramos.includes('cabelo')) cats.push('Cabelo Feminino');
  if (ramos.includes('spa')) cats.push('Spa & Bem-Estar');
  cats.push('Combos & Pacotes');
  return cats;
}

// Prontuários Especializados de Barbearia
export function listarAnamnesesBarbeariaSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE_BARBEARIA}${salaoId}`);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) { }
  }
  return [
    {
      id: 'barb_amostra_1',
      clienteNome: 'Lucas Oliveira',
      clienteTelefone: '(66) 99654-1122',
      estiloCorte: 'Mid Fade Navalhado com Textura no Topo',
      estiloBarba: 'Barba Lenhador com Alinhamento e Pigmentação',
      dataAtendimento: '2026-11-20',
      dataRetornoSugerido: '2026-12-04',
      observacoes: 'Cliente prefere degradê iniciando no zero navalhado. Finalização com óleo hidratante para barba e pomada efeito seco.',
      retornoRealizado: false,
      criadoEm: '2026-11-20T14:30:00.000Z',
    },
  ];
}

export function salvarAnamneseBarbeariaSalao(ficha, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesBarbeariaSalao(salaoId);
  const index = fichas.findIndex((f) => f.id === ficha.id);
  const nova = {
    ...ficha,
    id: ficha.id || `BARB-${Date.now()}`,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };
  if (index >= 0) {
    fichas[index] = nova;
  } else {
    fichas.unshift({ ...nova, criadoEm: new Date().toISOString() });
  }
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_BARBEARIA}${salaoId}`, JSON.stringify(fichas));
  return nova;
}

export function excluirAnamneseBarbeariaSalao(id, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesBarbeariaSalao(salaoId).filter((f) => f.id !== id);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_BARBEARIA}${salaoId}`, JSON.stringify(fichas));
  return true;
}

// Prontuários Especializados de Unhas & Nail Designer
export function listarAnamnesesNailsSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE_NAILS}${salaoId}`);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) { }
  }
  return [
    {
      id: 'nail_amostra_1',
      clienteNome: 'Fernanda Martins',
      clienteTelefone: '(66) 99233-8877',
      tecnica: 'Alongamento em Fibra de Vidro com Curvatura C',
      formato: 'Almond Elegante',
      corEsmalte: 'Nude Rosé com Glitter Encapsulado',
      dataAplicacao: '2026-11-18',
      dataRetornoSugerido: '2026-12-06',
      observacoes: 'Leito ungueal saudável. Orientada sobre cuidados para evitar batidas e umidade excessiva sem luvas.',
      retornoRealizado: false,
      criadoEm: '2026-11-18T11:00:00.000Z',
    },
  ];
}

export function salvarAnamneseNailsSalao(ficha, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesNailsSalao(salaoId);
  const index = fichas.findIndex((f) => f.id === ficha.id);
  const nova = {
    ...ficha,
    id: ficha.id || `NAIL-${Date.now()}`,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };
  if (index >= 0) {
    fichas[index] = nova;
  } else {
    fichas.unshift({ ...nova, criadoEm: new Date().toISOString() });
  }
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_NAILS}${salaoId}`, JSON.stringify(fichas));
  return nova;
}

export function excluirAnamneseNailsSalao(id, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesNailsSalao(salaoId).filter((f) => f.id !== id);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_NAILS}${salaoId}`, JSON.stringify(fichas));
  return true;
}

// Prontuários Especializados de Cabelo Feminino & Mechas
export function listarAnamnesesCabeloSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE_CABELO}${salaoId}`);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) { }
  }
  return [
    {
      id: 'cab_amostra_1',
      clienteNome: 'Carla Silveira',
      clienteTelefone: '(66) 99712-4455',
      procedimento: 'Morena Iluminada em Tons de Doce de Leite & Avelã',
      testeMecha: 'Aprovado (Elasticidade normal e fundo 8 atingido com segurança)',
      fundoClareamento: 'Fundo 8 (Amarelo Claro)',
      tonalizanteUsado: 'Color Touch 8/73 + 7/0',
      dataProcedimento: '2026-11-12',
      dataRetornoSugerido: '2026-12-12',
      observacoes: 'Aplicado protetor Plex na descoloração. Recomendado kit home care de hidratação lipídica.',
      retornoRealizado: false,
      criadoEm: '2026-11-12T15:00:00.000Z',
    },
  ];
}

export function salvarAnamneseCabeloSalao(ficha, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesCabeloSalao(salaoId);
  const index = fichas.findIndex((f) => f.id === ficha.id);
  const nova = {
    ...ficha,
    id: ficha.id || `CAB-${Date.now()}`,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };
  if (index >= 0) {
    fichas[index] = nova;
  } else {
    fichas.unshift({ ...nova, criadoEm: new Date().toISOString() });
  }
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_CABELO}${salaoId}`, JSON.stringify(fichas));
  return nova;
}

export function excluirAnamneseCabeloSalao(id, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesCabeloSalao(salaoId).filter((f) => f.id !== id);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_CABELO}${salaoId}`, JSON.stringify(fichas));
  return true;
}

// Prontuários Especializados de Spa & Massoterapia
export function listarAnamnesesSpaSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_ANAMNESE_SPA}${salaoId}`);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    } catch (e) { }
  }
  return [
    {
      id: 'spa_amostra_1',
      clienteNome: 'Juliana Costa',
      clienteTelefone: '(66) 99321-9900',
      procedimento: 'Massagem Relaxante com Óleo Essencial de Lavanda + Spa Podal',
      queixasPrincipais: 'Tensão muscular na região cervical, ombros e cansaço nas pernas',
      oleoEssencial: 'Lavanda Francesa com Carreador de Semente de Uva',
      contraindicacoes: 'Nenhuma contraindicação. Pressão arterial aferida: 12x8.',
      dataSessao: '2026-11-22',
      dataRetornoSugerido: '2026-12-06',
      observacoes: 'Excelente resposta ao relaxamento. Alívio de nós de tensão nos trapézios.',
      retornoRealizado: false,
      criadoEm: '2026-11-22T16:00:00.000Z',
    },
  ];
}

export function salvarAnamneseSpaSalao(ficha, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesSpaSalao(salaoId);
  const index = fichas.findIndex((f) => f.id === ficha.id);
  const nova = {
    ...ficha,
    id: ficha.id || `SPA-${Date.now()}`,
    salaoId,
    atualizadoEm: new Date().toISOString(),
  };
  if (index >= 0) {
    fichas[index] = nova;
  } else {
    fichas.unshift({ ...nova, criadoEm: new Date().toISOString() });
  }
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_SPA}${salaoId}`, JSON.stringify(fichas));
  return nova;
}

export function excluirAnamneseSpaSalao(id, salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const fichas = listarAnamnesesSpaSalao(salaoId).filter((f) => f.id !== id);
  localStorage.setItem(`${STORAGE_SALOES_ANAMNESE_SPA}${salaoId}`, JSON.stringify(fichas));
  return true;
}

// =========================================================
// GESTÃO DE AQUISIÇÃO E UPGRADE DE MÓDULOS DE SALÃO
// =========================================================
export const STORAGE_SALOES_UPGRADE = 'jsa_saloes_upgrade_pendente_';

/**
 * Registra a solicitação de upgrade do salão, cria chamado técnico e notifica o Admin
 */
export async function solicitarUpgradeModuloSalao(salaoIdParam, upgradeData = {}) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const protocolo = Math.floor(100000 + Math.random() * 900000);
  const dataHora = new Date().toLocaleString('pt-BR');
  const nomeSalao = upgradeData.salaoNome || 'Salão de Beleza';

  const dadosUpgrade = {
    id: `UPG-${Date.now()}`,
    protocolo,
    salaoId,
    salaoNome: nomeSalao,
    moduloId: upgradeData.moduloId || 'cabelo',
    moduloNome: upgradeData.moduloNome || 'Cabelos & Visagismo',
    moduloIcone: upgradeData.moduloIcone || '✨',
    solicitante: upgradeData.solicitante || 'Responsável',
    email: upgradeData.email || '',
    telefone: upgradeData.telefone || '',
    observacao: upgradeData.observacao || '',
    status: 'aguardando_fatura', // 'aguardando_fatura' | 'fatura_gerada' | 'concluido'
    dataSolicitacao: dataHora,
    faturaId: null,
  };

  // 1. Salva a solicitação ativa no localStorage do salão
  localStorage.setItem(`${STORAGE_SALOES_UPGRADE}${salaoId}`, JSON.stringify(dadosUpgrade));

  // 2. Registra como Chamado no sistema (chamados_db)
  const novoChamado = {
    id: `CHM-UPGRADE-${Date.now()}`,
    protocolo,
    clienteNome: `${upgradeData.solicitante || 'Usuário'} • ${nomeSalao}`,
    clienteEmail: upgradeData.email || 'contato@salao.com',
    whatsapp: upgradeData.telefone || '',
    categoria: 'Aquisição de Módulo / Upgrade',
    prioridade: 'Alta',
    assunto: `[Upgrade Salão] Aquisição do Módulo: ${upgradeData.moduloNome || 'Novo Módulo'}`,
    descricao: `SOLICITAÇÃO DE AQUISIÇÃO / UPGRADE DE MÓDULO NO SISTEMA JSA\n\nEstabelecimento: ${nomeSalao} (ID: ${salaoId})\nSolicitante: ${upgradeData.solicitante || 'Responsável'}\nTelefone: ${upgradeData.telefone || '-'}\n\nMÓDULO / RAMO SOLICITADO:\n${upgradeData.moduloNome} (${upgradeData.moduloId})\n\nOBSERVAÇÕES DO CLIENTE:\n${upgradeData.observacao?.trim() || 'Nenhuma observação informada.'}\n\nPROCEDIMENTO:\nO valor da diferença desta aquisição será deferido pela equipe JSA Soluções Tecnológicas na hora de gerar a fatura SYS_JSA no sistema.`,
    status: 'Aguardando Fatura',
    dataCriacao: dataHora,
    respostas: [
      {
        autor: 'Sistema JSA',
        texto: `🚀 Solicitação de Upgrade para o módulo "${upgradeData.moduloNome}" registrada com sucesso. A administração JSA gerará a fatura da diferença para pagamento via PIX.`,
        data: dataHora,
      },
    ],
    tipo: 'upgrade_modulo',
    salaoId,
    moduloId: upgradeData.moduloId,
    moduloNome: upgradeData.moduloNome,
  };

  const raw = localStorage.getItem('chamados_db');
  const lista = raw ? JSON.parse(raw) : [];
  localStorage.setItem('chamados_db', JSON.stringify([novoChamado, ...lista]));

  try {
    await api.post('/chamados', novoChamado);
  } catch (errApi) {
    console.warn('Aviso ao sincronizar chamado de upgrade na API:', errApi);
  }

  // 3. Notifica Telegram do Admin
  sendTelegramEvent({
    title: '🚀 Nova Solicitação de Upgrade de Módulo do Salão',
    emoji: '🚀',
    lines: [
      `Salão: ${nomeSalao}`,
      `Solicitante: ${upgradeData.solicitante || 'Responsável'}`,
      `Módulo Solicitado: ${upgradeData.moduloNome}`,
      `Status: Aguardando Fatura do Admin`,
      `Protocolo: #${protocolo}`,
      `Ação do Admin: Definir valor e gerar Fatura SYS_JSA no painel`,
    ],
  });

  window.dispatchEvent(new CustomEvent('salao_upgrade_solicitado', { detail: { salaoId, upgrade: dadosUpgrade } }));
  return dadosUpgrade;
}

/**
 * Retorna a solicitação de upgrade pendente para o salão
 */
export function obterSolicitacaoUpgradeSalao(salaoIdParam = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  const raw = localStorage.getItem(`${STORAGE_SALOES_UPGRADE}${salaoId}`);
  if (raw) {
    try {
      const upg = JSON.parse(raw);
      if (upg && upg.status !== 'concluido') return upg;
    } catch (e) {}
  }
  return null;
}

/**
 * Conclui ou cancela a solicitação de upgrade do salão
 */
export function concluirSolicitacaoUpgradeSalao(salaoIdParam, moduloId = null, faturaId = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  localStorage.removeItem(`${STORAGE_SALOES_UPGRADE}${salaoId}`);

  // Atualiza chamado correspondente para Concluído
  const raw = localStorage.getItem('chamados_db');
  if (raw) {
    try {
      const lista = JSON.parse(raw);
      let alterou = false;
      lista.forEach((c) => {
        if (c.tipo === 'upgrade_modulo' && c.salaoId === salaoId && (!moduloId || c.moduloId === moduloId)) {
          c.status = 'Concluído';
          c.respostas = c.respostas || [];
          c.respostas.push({
            autor: 'Sistema JSA',
            texto: `✅ Pagamento confirmado! Módulo "${c.moduloNome || moduloId}" ativado e integrado com sucesso ao sistema do seu salão.`,
            data: new Date().toLocaleString('pt-BR'),
          });
          alterou = true;
        }
      });
      if (alterou) {
        localStorage.setItem('chamados_db', JSON.stringify(lista));
      }
    } catch (e) {}
  }

  window.dispatchEvent(new CustomEvent('salao_upgrade_concluido', { detail: { salaoId, moduloId, faturaId } }));
}

/**
 * Libera de imediato o acesso a um novo recurso/módulo solicitado pelo salão.
 * Adiciona aos ramos liberados sem alterar o segmento principal atual,
 * insere os procedimentos especializados e conclui a solicitação e chamado.
 */
export function liberarRecursoSolicitadoAdmin(salaoIdParam = null, moduloId, protocolo = null) {
  const salaoId = salaoIdParam || obterIdSalaoUsuario();
  if (!moduloId) return null;

  // Normalização de identificadores (ex: salao_geral -> cabelo, estetica -> spa)
  let modId = moduloId;
  if (modId === 'salao_geral') modId = 'cabelo';
  if (modId === 'estetica') modId = 'spa';

  const salao = (listarCatalogoSaloes() || []).find((s) => s.id === salaoId);
  const cfg = obterConfiguracaoSalao(salaoId);
  const ramosAtuais = obterRamosLiberadosSalao(salaoId);

  const novosRamos = ramosAtuais.includes(modId) ? ramosAtuais : [...ramosAtuais, modId];
  // Mantém estritamente o ramo/segmento atual do salão
  const ramoPrincipal = salao?.ramoPrincipal || cfg?.ramoPrincipal || cfg?.segmento || ramosAtuais[0] || 'cilios';

  const resultado = aplicarRamosAoCatalogoSalao(salaoId, novosRamos, ramoPrincipal);
  concluirSolicitacaoUpgradeSalao(salaoId, modId);

  // Dispara eventos em tempo real para toda a interface
  window.dispatchEvent(new CustomEvent('salao_upgrade_concluido', { detail: { salaoId, moduloId: modId, protocolo } }));
  window.dispatchEvent(new CustomEvent('salao_ramos_alterados', { detail: { salaoId, ramos: novosRamos } }));
  window.dispatchEvent(new CustomEvent('salao_config_alterada', { detail: resultado.config }));
  window.dispatchEvent(new CustomEvent('salao_servicos_alterados', { detail: { salaoId, servicos: resultado.servicos } }));

  return resultado;
}








