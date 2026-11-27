// src/services/whatsappNotificationService.js
import { toast } from 'react-toastify';
import { listarAgendamentos } from './agendamentoService';
import { listarCandidatosAdmissao } from './admissaoService';

/**
 * Limpa e formata qualquer número de telefone para o padrão do WhatsApp (wa.me)
 * Suporta formatos brasileiros (DDD + 8 ou 9 dígitos) e adiciona DDI 55 quando necessário.
 */
export function formatarTelefoneWhatsApp(telefone) {
  if (!telefone) return '';
  const digits = String(telefone).replace(/\D/g, '');
  if (!digits) return '';

  // Se começar com 0, remove o zero inicial (ex: 066 -> 66)
  const semZero = digits.startsWith('0') ? digits.slice(1) : digits;

  // Se tiver 10 ou 11 dígitos, é DDD + número no Brasil -> adiciona 55
  if (semZero.length === 10 || semZero.length === 11) {
    return `55${semZero}`;
  }

  // Se já tiver 12 ou 13 dígitos e começar com 55, mantém
  if (semZero.startsWith('55') && (semZero.length === 12 || semZero.length === 13)) {
    return semZero;
  }

  return semZero;
}

/**
 * Formata número de telefone para exibição amigável (Ex: (65) 98402-7342)
 */
export function formatarTelefoneExibicao(telefone) {
  if (!telefone) return '';
  const digits = String(telefone).replace(/\D/g, '');
  const num = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;

  if (num.length <= 2) return num ? `(${num}` : '';
  if (num.length <= 6) return `(${num.slice(0, 2)}) ${num.slice(2)}`;
  if (num.length <= 10) return `(${num.slice(0, 2)}) ${num.slice(2, 6)}-${num.slice(6)}`;
  return `(${num.slice(0, 2)}) ${num.slice(2, 7)}-${num.slice(7, 11)}`;
}

/**
 * Gera URL oficial para envio via WhatsApp Web / App
 */
export function gerarLinkWhatsApp(telefone, mensagem) {
  const telLimpo = formatarTelefoneWhatsApp(telefone);
  const textoEncoded = encodeURIComponent(mensagem || '');
  if (telLimpo) {
    return `https://wa.me/${telLimpo}?text=${textoEncoded}`;
  }
  return `https://wa.me/?text=${textoEncoded}`;
}

/**
 * Abre a janela do WhatsApp e exibe notificação amigável
 */
export function dispararEnvioWhatsApp(telefone, mensagem, nomeDestinatario = '') {
  // Registra no histórico de conversas do sistema para aparecer imediatamente na lista
  try {
    if (typeof window !== 'undefined' && telefone && mensagem) {
      window.dispatchEvent(
        new CustomEvent('jsa:registrar_mensagem_enviada', {
          detail: {
            telefone,
            mensagem,
            nomeDestinatario,
            dadosContexto: {
              nome: nomeDestinatario,
            },
          },
        })
      );
    }
  } catch (_) { }

  const link = gerarLinkWhatsApp(telefone, mensagem);
  const win = window.open(link, '_blank');
  if (win) {
    toast.success(
      nomeDestinatario
        ? `Abrindo WhatsApp para enviar mensagem a ${nomeDestinatario}!`
        : 'Abrindo WhatsApp para envio!'
    );
    return true;
  } else {
    toast.warning('O navegador bloqueou a abertura do WhatsApp. Por favor, permita pop-ups.');
    return false;
  }
}

/**
 * Formata data ISO para PT-BR (ou data atual caso vazia)
 */
function formatarDataBR(dataIso) {
  if (!dataIso) {
    const hoje = new Date();
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}/${hoje.getFullYear()}`;
  }
  try {
    const [ano, mes, dia] = dataIso.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  } catch {
    return dataIso;
  }
}

/**
 * Gera protocolo no formato oficial solicitado:
 * Iniciais do mês atual (Ex: Novembro -> NV) + '-' + DDMM + '-' + YYYY + '#' + quantidade exata de agendamentos cadastrados (com 2 dígitos)
 * Exemplo oficial: NV-0211-2026#01
 */
export function gerarProtocoloMensagemWhatsApp(agendamento = {}) {
  // Se o agendamento já tiver um protocolo nesse formato exato NV-0211-2026#01 (ou MAR/MAI com 3 letras), mantém
  if (agendamento?.protocolo && /^[A-Z]{2,3}-\d{4}-\d{4}#\d+/.test(agendamento.protocolo)) {
    return agendamento.protocolo;
  }

  let d = new Date();
  try {
    if (agendamento?.dataAgendamento) {
      const dataIsoStr = String(agendamento.dataAgendamento).slice(0, 10);
      d = new Date(`${dataIsoStr}T12:00:00`);
      if (isNaN(d.getTime())) d = new Date();
    }
  } catch {
    d = new Date();
  }

  const mesNum = d.getMonth(); // 0 a 11 (índice 0 = Janeiro, 2 = Março, 4 = Maio, 10 = Novembro)
  const SIGLAS_MESES = [
    'JA', // 1: Janeiro
    'FE', // 2: Fevereiro
    'MAR', // 3: Março
    'AB', // 4: Abril
    'MAI', // 5: Maio
    'JU', // 6: Junho
    'JL', // 7: Julho
    'AG', // 8: Agosto
    'SE', // 9: Setembro
    'OU', // 10: Outubro
    'NV', // 11: Novembro (exemplo do usuário: "Novembro NV")
    'DE', // 12: Dezembro
  ];
  const siglaMes = SIGLAS_MESES[mesNum] || 'NV';
  const diaStr = String(d.getDate()).padStart(2, '0');
  const mesStr = String(mesNum + 1).padStart(2, '0');
  const anoStr = String(d.getFullYear());

  // Quantidade exata de agendamentos já cadastrados
  let totalCadastrados = 1;
  try {
    const lista = listarAgendamentos();
    if (Array.isArray(lista) && lista.length > 0) {
      totalCadastrados = lista.length;
    }
  } catch {
    totalCadastrados = 1;
  }
  const countStr = String(totalCadastrados).padStart(2, '0');

  return `${siglaMes}-${diaStr}${mesStr}-${anoStr}#${countStr}`;
}

// =========================================================================
// MODELOS DE MENSAGENS PERSONALIZADAS PARA O CANDIDATO / CLIENTE
// =========================================================================

/**
 * 1. Mensagem de Confirmação de Entrevista de Emprego
 */
export function templateConfirmacaoEntrevista(agendamento = {}, dadosExtras = {}) {
  const nome =
    agendamento?.nomeCandidato ||
    agendamento?.clienteNome ||
    agendamento?.nome ||
    'Candidato(a)';

  const cargo =
    agendamento?.cargoPretendido ||
    agendamento?.cargo ||
    agendamento?.servicoTipo ||
    'Entrevista de Emprego / Admissão';

  const dataFmt = formatarDataBR(agendamento?.dataAgendamento);
  const hora = agendamento?.horario || '09:00';
  const turno = agendamento?.turno || 'Manhã';
  const responsavel = agendamento?.tecnicoResponsavel || 'Recrutamento / RH';
  const protocolo = gerarProtocoloMensagemWhatsApp(agendamento);

  return (
    `👋 Olá, *${nome}*!\n\n` +
    `Aqui é da equipe de *Recursos Humanos do Grupo BIG MASTER!*.\n\n` +
    `Confirmamos o seu agendamento para *Entrevista de Emprego*! 🎉\n\n` +
    `📌 *Protocolo:* \`${protocolo}\`\n` +
    `💼 *Vaga / Cargo:* ${cargo}\n` +
    `📅 *Data:* ${dataFmt}\n` +
    `⏰ *Horário:* ${hora} (${turno})\n` +
    `🏢 *Local / Setor:* Recursos Humanos - BIG MASTER DA RUA 1\n` +
    `👤 *Entrevistador(a):* ${responsavel}\n\n` +
    `📎 *Documentos recomendados:*\n` +
    `• Documento com foto (RG ou CNH)\n` +
    `• CPF e Carteira de Trabalho (física ou digital)\n` +
    `• Comprovante de Residência recente\n` +
    `• Histórico Escolar / Certificado\n\n` +
    `Caso precise reagendar ou tenha qualquer imprevisto, por gentileza nos avise por este canal com antecedência.\n\n` +
    `Te aguardamos e desejamos boa sorte! 🚀`
  );
}

/**
 * 2. Mensagem de Candidato Apto para Contratação
 */
export function templateCandidatoApto(agendamento, dadosExtras = {}) {
  const nome = agendamento.clienteNome || agendamento.nomeCandidato || 'Candidato(a)';
  const cargo = agendamento.cargoPretendido || 'Quadro Geral';
  const filial = agendamento.filial || 'Matriz';

  return (
    `🎉 Olá, *${nome}*!\n\n` +
    `Temos uma excelente notícia sobre a sua candidatura para a vaga de *${cargo}* na *${filial}*! 👏\n\n` +
    `✅ Você foi avaliado(a) no processo seletivo e está *APTO(A) PARA CONTRATAÇÃO*! 🌟\n\n` +
    `Seu pré-cadastro e documentação já foram encaminhados para a 
    Coordenação e Gestão de Recursos Humanos para a conferência final e 
    formalização do contrato de trabalho.\n\n` +
    `📌 *Próximos passos:*\n` +
    `Aguarde o nosso contato para orientações sobre o Exame Médico Admissional (ASO) e 
    assinatura contratual.\n\n` +
    `Parabéns por essa conquista e seja bem-vindo(a) ao Grupo BIG MASTER! 🤝✨`
  );
}

/**
 * 3. Mensagem de Lembrete de Entrevista (24h / No Dia)
 */
export function templateLembreteEntrevista(agendamento) {
  const nome = agendamento.clienteNome || 'Candidato(a)';
  const cargo = agendamento.cargoPretendido || 'Entrevista de Emprego';
  const dataFmt = formatarDataBR(agendamento.dataAgendamento);
  const hora = agendamento.horario || '09:00';
  const filial = agendamento.filial || 'Matriz';
  const local = agendamento.endereco || 'Setor de Recursos Humanos';

  return (
    `⏰ *LEMBRETE DE ENTREVISTA DE EMPREGO*\n\n` +
    `Olá, *${nome}*! Tudo bem?\n\n` +
    `Lembramos que a sua entrevista para a vaga de *${cargo}* está agendada para:\n\n` +
    `📅 *Data:* ${dataFmt}\n` +
    `⏰ *Horário:* ${hora}\n` +
    `🏢 *Local:* ${local} (${filial})\n\n` +
    `Pedimos a gentileza de comparecer com 10 minutos de antecedência portando seus documentos de identificação.\n\n` +
    `Nos vemos em breve! 👍`
  );
}

/**
 * 4. Mensagem para Solicitar Documentos Pendentes
 */
export function templateSolicitacaoDocumentos(agendamento, docsFaltantes = []) {
  const nome = agendamento.clienteNome || agendamento.nomeCandidato || 'Candidato(a)';
  const cargo = agendamento.cargoPretendido || 'Processo Seletivo';
  const filial = agendamento.filial || 'Matriz';

  const listaDocs = docsFaltantes.length > 0
    ? docsFaltantes.map((d) => `• ${d}`).join('\n')
    : '• RG ou CNH (Frente e Verso)\n• Carteira de Trabalho (CTPS / PIS)\n• Comprovante de Residência\n• Histórico Escolar / Escolaridade\n• Foto 3x4 / Selfie';

  return (
    `📋 Olá, *${nome}*!\n\n` +
    `Aqui é do departamento de *Recursos Humanos da ${filial}* referente à vaga de *${cargo}*.\n\n` +
    `Para darmos continuidade ao seu processo admissional, precisamos que nos envie fotos nítidas dos seguintes documentos pendentes:\n\n` +
    `${listaDocs}\n\n` +
    `Você pode nos responder diretamente por aqui enviando fotos legíveis e bem iluminadas, ou pelo nosso link seguro se já possuir.\n\n` +
    `Agradecemos a colaboração!`
  );
}

/**
 * 5. Mensagem de Comprovante de Agendamento Técnico / Geral
 */
export function templateComprovanteTecnico(agendamento) {
  const nome = agendamento.clienteNome || 'Cliente';
  const dataFmt = formatarDataBR(agendamento.dataAgendamento);
  const hora = agendamento.horario || '09:00';

  return (
    `*JSA SOLUÇÕES TECNOLÓGICAS • AGENDAMENTO TÉCNICO*\n\n` +
    `📌 *Protocolo:* ${agendamento.protocolo || '#AGD'}\n` +
    `👤 *Solicitante:* ${nome}\n` +
    `🔧 *Serviço:* ${agendamento.servicoTipo}\n` +
    `📍 *Filial/Unidade:* ${agendamento.filial}\n` +
    `📅 *Data Prevista:* ${dataFmt} às ${hora} (${agendamento.turno || 'Manhã'})\n` +
    `👨‍🔧 *Técnico Responsável:* ${agendamento.tecnicoResponsavel || 'Equipe JSA'}\n` +
    (agendamento.endereco ? `🏢 *Local:* ${agendamento.endereco}\n` : '') +
    `⚡ *Status:* ${agendamento.status || 'Agendado'}\n` +
    (agendamento.observacoes ? `📝 *Observações:* ${agendamento.observacoes}\n` : '') +
    `\n_Qualquer dúvida, estamos à disposição por este WhatsApp._`
  );
}

// =========================================================================
// BUSCADOR INTELIGENTE DE CANDIDATOS E AGENDAMENTOS
// =========================================================================

/**
 * Procura candidatos e agendamentos pelo termo informado (nome, telefone, cargo, protocolo)
 */
export function buscarDestinatariosWhatsApp(termo = '') {
  const q = String(termo).toLowerCase().trim();
  const resultados = [];

  try {
    // 1. Busca em Agendamentos
    const agendamentos = listarAgendamentos();
    agendamentos.forEach((ag) => {
      const match = !q ||
        (ag.clienteNome && ag.clienteNome.toLowerCase().includes(q)) ||
        (ag.clienteTelefone && ag.clienteTelefone.includes(q)) ||
        (ag.clienteDocumento && ag.clienteDocumento.includes(q)) ||
        (ag.protocolo && ag.protocolo.toLowerCase().includes(q)) ||
        (ag.cargoPretendido && ag.cargoPretendido.toLowerCase().includes(q)) ||
        (ag.servicoTipo && ag.servicoTipo.toLowerCase().includes(q));

      if (match) {
        resultados.push({
          id: `agd_${ag.id}`,
          tipoOrigem: 'agendamento',
          nome: ag.clienteNome,
          telefone: ag.clienteTelefone,
          documento: ag.clienteDocumento,
          cargo: ag.cargoPretendido || ag.servicoTipo,
          filial: ag.filial,
          data: ag.dataAgendamento,
          horario: ag.horario,
          status: ag.status,
          candidatoApto: ag.candidatoApto,
          objetoOriginal: ag,
        });
      }
    });

    // 2. Busca em Admissão Digital RH
    const admissoes = listarCandidatosAdmissao();
    admissoes.forEach((adm) => {
      const match = !q ||
        (adm.nomeCandidato && adm.nomeCandidato.toLowerCase().includes(q)) ||
        (adm.telefoneCandidato && adm.telefoneCandidato.includes(q)) ||
        (adm.cpf && adm.cpf.includes(q)) ||
        (adm.cargoPretendido && adm.cargoPretendido.toLowerCase().includes(q));

      if (match && !resultados.some((r) => r.telefone && r.telefone === adm.telefoneCandidato)) {
        resultados.push({
          id: `rh_${adm.id}`,
          tipoOrigem: 'admissao_rh',
          nome: adm.nomeCandidato,
          telefone: adm.telefoneCandidato,
          documento: adm.cpf,
          cargo: adm.cargoPretendido,
          filial: adm.filial,
          status: adm.status,
          candidatoApto: adm.candidatoApto,
          token: adm.token,
          objetoOriginal: adm,
        });
      }
    });
  } catch (err) {
    console.warn('[whatsappNotificationService] Erro ao buscar registros:', err);
  }

  return resultados;
}

/**
 * Notifica o ecossistema (e o Bot JSA) para oferecer envio de WhatsApp
 */
export function notificarEventoWhatsApp(detalhes) {
  try {
    window.dispatchEvent(new CustomEvent('jsa:solicitar_envio_whatsapp', { detail: detalhes }));
  } catch (e) {
    console.error(e);
  }
}
