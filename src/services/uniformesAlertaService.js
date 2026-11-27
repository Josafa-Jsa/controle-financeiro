// src/services/uniformesAlertaService.js
import { getUser } from '../auth/auth';
import { enviarMensagemWhatsAppReal } from './whatsappWebService';
import { sendTelegramEvent } from '../utils/telegram';
import { logEvent } from '../utils/logger';
import { toast } from 'react-toastify';

const STORAGE_KEY_ALERTA_UNIFORMES = 'jsa_alerta_estoque_uniformes_levels';
const LIMITE_ESTOQUE_BAIXO = 10;

// Variáveis de controle de concorrência e cooldown para EVITAR DUPLICIDADE de mensagens
let _ultimoDisparoWhatsAppTimestamp = 0;
let _emProcessamento = false;

function lerNiveisGravados() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ALERTA_UNIFORMES);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn('[uniformesAlertaService] Erro ao ler níveis do storage:', e);
    return {};
  }
}

function salvarNiveisGravados(mapa) {
  try {
    localStorage.setItem(STORAGE_KEY_ALERTA_UNIFORMES, JSON.stringify(mapa));
  } catch (e) {
    console.warn('[uniformesAlertaService] Erro ao salvar níveis no storage:', e);
  }
}

/**
 * Monta o texto oficial do Bot para envio via WhatsApp informando ao usuário a baixa de estoque.
 * Se houver múltiplos departamentos, consolida em UMA ÚNICA MENSAGEM para evitar spam e duplicidade.
 */
export function gerarMensagemAlertaEstoqueBaixoConsolidada({ nomeUsuario, departamentosNovos = [], filial }) {
  const agora = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dataHoraFormatada = `${pad(agora.getDate())}/${pad(agora.getMonth() + 1)}/${agora.getFullYear()} às ${pad(agora.getHours())}:${pad(agora.getMinutes())}`;

  if (!departamentosNovos || departamentosNovos.length === 0) return '';

  if (departamentosNovos.length === 1) {
    const dep = departamentosNovos[0];
    return (
      `🤖 *ASSISTENTE JSA - ALERTA DE ESTOQUE BAIXO* ⚠️\n\n` +
      `Olá, *${nomeUsuario}*!\n\n` +
      `Informamos que ocorreu uma *BAIXA DE ESTOQUE* no setor de Uniformes:\n\n` +
      `🏢 *Filial:* ${filial || 'Filial 1'}\n` +
      `👕 *Departamento:* *${dep.departamento}*\n` +
      `📉 *Saldo Atual:* *${dep.quantidade} unidade(s)*\n` +
      `⚠️ *Limite de Alerta:* ${LIMITE_ESTOQUE_BAIXO} unidades\n` +
      `📅 *Data/Hora do Alerta:* ${dataHoraFormatada}\n\n` +
      `⚠️ *Atenção:* O estoque deste departamento atingiu nível crítico (${dep.quantidade} un). Providencie a reposição ou solicite novo lote com antecedência para evitar desabastecimento.\n\n` +
      `_Avisaremos automaticamente a cada nova baixa deste departamento._`
    );
  }

  const listaDeps = departamentosNovos
    .map(
      (d) =>
        `• 👕 *${d.departamento}:* *${d.quantidade} unidade(s)* ${d.quantidade === 0 ? '(⚠️ Esgotado)' : '(🟡 Nível Crítico)'}`
    )
    .join('\n');

  return (
    `🤖 *ASSISTENTE JSA - ALERTA DE ESTOQUE BAIXO* ⚠️\n\n` +
    `Olá, *${nomeUsuario}*!\n\n` +
    `Informamos que ocorreu uma *BAIXA DE ESTOQUE* (≤ ${LIMITE_ESTOQUE_BAIXO} unidades) nos seguintes departamentos de Uniformes:\n\n` +
    `🏢 *Filial:* ${filial || 'Filial 1'}\n` +
    `📅 *Data/Hora do Alerta:* ${dataHoraFormatada}\n` +
    `⚠️ *Limite de Segurança:* ${LIMITE_ESTOQUE_BAIXO} unidades por departamento\n\n` +
    `📋 *Relação dos Departamentos Afetados:*\n` +
    `${listaDeps}\n\n` +
    `⚠️ *Atenção:* Os departamentos acima atingiram nível crítico de estoque. Providencie a reposição com antecedência para evitar desabastecimento.\n\n` +
    `_Avisaremos automaticamente a cada nova baixa destes departamentos._`
  );
}

/**
 * Função mantida para retrocompatibilidade com envio individual
 */
export function gerarMensagemAlertaEstoqueBaixo({ nomeUsuario, departamento, quantidade, filial }) {
  return gerarMensagemAlertaEstoqueBaixoConsolidada({
    nomeUsuario,
    departamentosNovos: [{ departamento, quantidade }],
    filial,
  });
}

/**
 * Dispara o envio via WhatsApp (Bot) e notificações adicionais de forma consolidada e sem duplicidade.
 */
export async function dispararAlertaWhatsAppBot({ nomeUsuario, telefone, departamentosNovos = [], filial }) {
  if (!Array.isArray(departamentosNovos) || departamentosNovos.length === 0) return;

  const agora = Date.now();
  // Proteção de Cooldown de 20 segundos para evitar qualquer disparo duplicado por re-renders rápidos
  if (agora - _ultimoDisparoWhatsAppTimestamp < 20000) {
    console.warn('[uniformesAlertaService] ⚠️ Disparo de WhatsApp ignorado por cooldown recente (20s).');
    return;
  }
  _ultimoDisparoWhatsAppTimestamp = agora;

  const texto = gerarMensagemAlertaEstoqueBaixoConsolidada({ nomeUsuario, departamentosNovos, filial });

  // 1. Envio real via WhatsApp pelo bot se o telefone do usuário estiver disponível
  if (telefone) {
    try {
      await enviarMensagemWhatsAppReal(telefone, texto, 'Assistente JSA');
    } catch (errWs) {
      console.warn('[uniformesAlertaService] Falha no envio direto via WhatsApp:', errWs?.message);
    }

    // Registra evento no canal para aparecer no chat / Central de conversas
    // NOTA: dispararReal: false é fundamental para que o registrarMensagemEnviadaBot NÃO reenvie a mensagem para a API!
    try {
      window.dispatchEvent(
        new CustomEvent('jsa:registrar_mensagem_enviada', {
          detail: {
            telefone,
            mensagem: texto,
            nomeDestinatario: nomeUsuario,
            dadosContexto: {
              modulo: 'Uniformes',
              departamentos: departamentosNovos.map((d) => d.departamento).join(', '),
              dispararReal: false,
            },
          },
        })
      );
    } catch (_) {}
  }

  // 2. Notificação no Telegram
  try {
    const depsResumo = departamentosNovos.map((d) => `${d.departamento} (${d.quantidade} un)`).join(', ');
    sendTelegramEvent(
      `⚠️ *ALERTA DE ESTOQUE BAIXO - UNIFORMES*\n` +
      `👤 *Usuário Notificado:* ${nomeUsuario}\n` +
      `🏢 *Filial:* ${filial || 'Filial 1'}\n` +
      `👕 *Departamentos:* ${depsResumo}\n` +
      `📲 *Status WhatsApp:* ${telefone ? 'Enviado para ' + telefone : 'Disparado pelo Assistente JSA'}`
    );
  } catch (_) {}

  // 3. Registro de Auditoria / Logs do Sistema
  try {
    logEvent('UNIFORMES_ALERTA_ESTOQUE_BAIXO', {
      departamentos: departamentosNovos,
      filial,
      usuario: nomeUsuario,
      telefone,
      limite: LIMITE_ESTOQUE_BAIXO,
    });
  } catch (_) {}
}

/**
 * Verifica a lista de departamentos e identifica baixas <= 10 unidades.
 * Consolida departamentos novos em uma única mensagem para evitar duplicidade.
 */
export async function verificarEstoqueBaixoUniformes(departamentosData = [], filial = 'Filial 1') {
  if (!Array.isArray(departamentosData) || departamentosData.length === 0) {
    return { disparouAlerta: false, departamentosCriticos: [], departamentosNovosAlerta: [] };
  }

  // Mutex para evitar que duas execuções simultâneas em paralelo disparem mensagens duplicadas
  if (_emProcessamento) {
    return { disparouAlerta: false, departamentosCriticos: [], departamentosNovosAlerta: [] };
  }
  _emProcessamento = true;

  try {
    const user = getUser() || {};
    const nomeUsuario = user.name || user.nome || 'Gestor de Uniformes';
    const telefone =
      user.whatsapp ||
      user.telefone ||
      localStorage.getItem('usuario_whatsapp') ||
      localStorage.getItem('usuario_telefone') ||
      '';

    const mapaGravado = lerNiveisGravados();
    let houveNovoDisparo = false;
    const departamentosCriticos = [];
    const departamentosNovosAlerta = [];

    for (const dep of departamentosData) {
      const nomeDep = dep.departamento;
      const qtd = Number(dep.totalGeral || 0);
      const chave = `${filial}_${nomeDep}`;

      if (qtd <= LIMITE_ESTOQUE_BAIXO) {
        departamentosCriticos.push({
          departamento: nomeDep,
          totalGeral: qtd,
          totalNovos: dep.totalNovos || 0,
          totalUsados: dep.totalUsados || 0,
          tamanhos: dep.tamanhos || {},
          filial,
        });

        const nivelAnterior = mapaGravado[chave];

        // Dispara o alerta se:
        // 1. Nunca foi alertado (nivelAnterior === undefined)
        // 2. O estoque baixou ainda mais em relação ao último alerta (qtd < nivelAnterior)
        const deveAlertar = nivelAnterior === undefined || qtd < nivelAnterior;

        if (deveAlertar) {
          mapaGravado[chave] = qtd;
          houveNovoDisparo = true;
          departamentosNovosAlerta.push({
            departamento: nomeDep,
            quantidade: qtd,
            nivelAnterior,
          });
        }
      } else {
        // Se o estoque foi reposto acima de 10, remove o registro para que volte a alertar caso caia novamente para 10
        if (mapaGravado[chave] !== undefined) {
          delete mapaGravado[chave];
          houveNovoDisparo = true;
        }
      }
    }

    // Salva IMEDIATAMENTE no storage para que nenhum outro componente ou render veja nível desatualizado
    if (houveNovoDisparo) {
      salvarNiveisGravados(mapaGravado);
    }

    // Se houve novos departamentos em baixa, envia UMA ÚNICA MENSAGEM CONSOLIDADA no WhatsApp
    if (departamentosNovosAlerta.length > 0) {
      await dispararAlertaWhatsAppBot({
        nomeUsuario,
        telefone,
        departamentosNovos: departamentosNovosAlerta,
        filial,
      });

      const nomesDeps = departamentosNovosAlerta.map((d) => d.departamento).join(', ');
      toast.warning(
        `⚠️ Alerta de Estoque Baixo: Setor(es) ${nomesDeps} com nível crítico! Notificação enviada ao WhatsApp de ${nomeUsuario}.`,
        { autoClose: 6000 }
      );
    }

    return {
      disparouAlerta: houveNovoDisparo && departamentosNovosAlerta.length > 0,
      departamentosCriticos,
      departamentosNovosAlerta,
    };
  } finally {
    _emProcessamento = false;
  }
}
