import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as authController from '../controllers/authController.js';
import * as contasController from '../controllers/contasController.js';
import * as notasController from '../controllers/notasController.js';
import * as osController from '../controllers/osController.js';
import * as chamadosController from '../controllers/chamadosController.js';
import * as contratosController from '../controllers/contratosController.js';
import * as estoqueController from '../controllers/estoqueController.js';
import * as simuladorController from '../controllers/simuladorController.js';
import * as logsController from '../controllers/logsController.js';
import * as prevencaoController from '../controllers/prevencaoController.js';
import * as systemStatusController from '../controllers/systemStatusController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsEvidenciasDir = path.resolve(__dirname, '../../uploads/evidencias');
if (!fs.existsSync(uploadsEvidenciasDir)) {
  fs.mkdirSync(uploadsEvidenciasDir, { recursive: true });
}

const evidenciaStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsEvidenciasDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '');
    const cleanName = path.basename(file.originalname || 'arquivo', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 50);
    cb(null, `${cleanName}_${Date.now()}${ext}`);
  },
});

const uploadEvidenciaMiddleware = multer({
  storage: evidenciaStorage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
});

const router = Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'JSA Gestão Financeira API', timestamp: new Date().toISOString() });
});

// Autenticação & Usuários
router.post('/auth/login', authController.login);
router.post('/auth/salvar-whatsapp', authController.salvarWhatsApp);
router.post('/auth/heartbeat', authController.heartbeat);
router.post('/auth/logout', authController.logout);
router.post('/auth/disconnect-all', authController.disconnectAllUsers);
router.post('/auth/forgot-password', authController.forgotPassword);
router.post('/auth/reset-password', authController.resetPassword);
router.get('/users', authController.listUsers);
router.get('/users/:id', authController.getUserById);
router.post('/users', authController.createUser);
router.put('/users/:id', authController.updateUser);
router.delete('/users/:id', authController.deleteUser);

// Contas a Pagar / Receber
router.get('/contas', contasController.listContas);
router.post('/contas', contasController.createConta);
router.put('/contas/:id', contasController.updateConta);
router.delete('/contas/:id', contasController.deleteConta);

// Notas Fiscais
router.get('/notas', notasController.listNotas);
router.get('/notas/consultar-chave/:chave', notasController.consultarChave);
router.post('/notas', notasController.createNota);
router.put('/notas/:id', notasController.updateNota);
router.delete('/notas/:id', notasController.deleteNota);

// Controle de Notas
import * as controleNotasController from '../controllers/controleNotasController.js';
router.get('/controle-notas', controleNotasController.listControleNotas);
router.get('/relatorio-controle-notas', controleNotasController.getRelatorioControleNotas);
router.post('/controle-notas', controleNotasController.createControleNota);
router.post('/controle-notas/xml-to-danfe', controleNotasController.converterXmlParaDanfePdf);
router.put('/controle-notas/:id', controleNotasController.updateControleNota);
router.delete('/controle-notas/:id', controleNotasController.deleteControleNota);

// Fornecedores (Cadastro compartilhado e sincronizado no banco de dados)
import * as fornecedoresController from '../controllers/fornecedoresController.js';
router.get('/fornecedores', fornecedoresController.listFornecedores);
router.get('/fornecedores/consultar/:cnpj', fornecedoresController.getFornecedorByCnpj);
router.post('/fornecedores', fornecedoresController.createOrUpdateFornecedor);
router.put('/fornecedores/:id', fornecedoresController.createOrUpdateFornecedor);
router.delete('/fornecedores/:id', fornecedoresController.deleteFornecedor);

// Ordens de Serviço (O.S)
router.get('/os', osController.listOS);
router.post('/os', osController.createOS);
router.put('/os/:id', osController.updateOS);
router.delete('/os/todas', osController.deleteAllOS);
router.delete('/os/limpar-todas', osController.deleteAllOS);
router.delete('/os/massa', osController.deleteAllOS);
router.delete('/os', osController.deleteAllOS);
router.delete('/os/:id', osController.deleteOS);

// Chamados / Atendimento
router.get('/chamados', chamadosController.listChamados);
router.post('/chamados', chamadosController.createChamado);
router.put('/chamados/:id', chamadosController.updateChamado);
router.delete('/chamados/:id', chamadosController.deleteChamado);

// Contratos
router.get('/contratos', contratosController.listContratos);
router.post('/contratos', contratosController.createContrato);
router.put('/contratos/:id', contratosController.updateContrato);
router.delete('/contratos/:id', contratosController.deleteContrato);

// Estoque / Produtos
router.get('/produtos', estoqueController.listProdutos);
router.post('/produtos', estoqueController.createProduto);
router.put('/produtos/:id', estoqueController.updateProduto);
router.delete('/produtos/:id', estoqueController.deleteProduto);

// Simulações
router.get('/simulacoes', simuladorController.listSimulacoes);
router.post('/simulacoes', simuladorController.createSimulacao);
router.put('/simulacoes/:id/status', simuladorController.updateSimulacaoStatus);
router.delete('/simulacoes/:id', simuladorController.deleteSimulacao);

// Logs do Sistema
router.get('/logs', logsController.listLogs);
router.post('/logs', logsController.createLog);
router.delete('/logs', logsController.clearAllLogs);

// Prevenção de Perdas e Roubos
router.get('/prevencao', prevencaoController.listPrevencao);
router.post('/prevencao', prevencaoController.createPrevencao);
router.get('/prevencao/alertas/status', prevencaoController.getAlertasStatus);
router.post('/prevencao/alertas/executar', prevencaoController.executarVerificacaoAlertas);
router.post('/prevencao/upload', uploadEvidenciaMiddleware.single('arquivo'), prevencaoController.uploadEvidencia);
router.get('/prevencao/stream/:filename', prevencaoController.streamVideoEvidencia);
router.get('/prevencao/download/:filename', prevencaoController.downloadVideoEvidencia);
router.post('/prevencao/reotimizar-video', prevencaoController.reotimizarVideo);
router.get('/uploads/evidencias/:filename', prevencaoController.streamVideoEvidencia);
router.put('/prevencao/:id', prevencaoController.updatePrevencao);
router.delete('/prevencao/:id', prevencaoController.deletePrevencao);

// Status do Sistema & Manutenção
router.get('/system-status', systemStatusController.getSystemStatus);
router.post('/system-status', systemStatusController.updateSystemStatus);

// Controle de Uniformes (Estoque & Movimentações)
import * as uniformesController from '../controllers/uniformesController.js';
router.get('/uniformes/estoque', uniformesController.listEstoque);
router.get('/uniformes/movimentacoes', uniformesController.listMovimentacoes);
router.post('/uniformes/entrada', uniformesController.cadastrarEntrada);
router.post('/uniformes/saida', uniformesController.cadastrarSaida);
router.delete('/uniformes/movimentacoes/:id', uniformesController.deleteMovimentacao);
router.get('/uniformes/envios', uniformesController.listEnvios);
router.post('/uniformes/envios', uniformesController.cadastrarEnvio);
router.post('/uniformes/envios/receber', uniformesController.receberEnvio);
router.get('/uniformes/fichas', uniformesController.listFichas);
router.post('/uniformes/fichas/gravar', uniformesController.gravarFichaColaborador);
router.post('/uniformes/fichas/sincronizar', uniformesController.sincronizarFichas);
router.get('/uniformes/rascunhos', uniformesController.listRascunhos);
router.post('/uniformes/rascunhos', uniformesController.salvarRascunho);
router.delete('/uniformes/rascunhos/limpar', uniformesController.clearRascunhos);
router.delete('/uniformes/rascunhos/:id', uniformesController.deleteRascunho);
router.get('/uniformes/protocolos/atual', uniformesController.consultarProtocoloAtual);
router.post('/uniformes/protocolos/proximo', uniformesController.reservarProximoProtocolo);
router.get('/uniformes/fichas-impressas', uniformesController.listFichasImpressas);
router.post('/uniformes/fichas-impressas', uniformesController.registrarFichaImpressa);
router.get('/uniformes/fichas-impressas/:codigo', uniformesController.buscarFichaImpressaPorCodigo);
router.put('/uniformes/fichas-impressas/:codigo/concluir', uniformesController.concluirFichaImpressa);

// Gestão de Agendamento
import * as agendamentoController from '../controllers/agendamentoController.js';
router.get('/agendamentos', agendamentoController.listAgendamentos);
router.post('/agendamentos', agendamentoController.createAgendamento);
router.put('/agendamentos/:id', agendamentoController.updateAgendamento);
router.delete('/agendamentos/:id', agendamentoController.deleteAgendamento);

// Cadastro e Gestão de Técnicos
import * as tecnicoController from '../controllers/tecnicoController.js';
router.get('/tecnicos', tecnicoController.listTecnicos);
router.post('/tecnicos', tecnicoController.createTecnico);
router.put('/tecnicos/:id', tecnicoController.updateTecnico);
router.delete('/tecnicos/:id', tecnicoController.deleteTecnico);

// Folha de Ponto & Histórico de Relatórios por Fazenda
import * as folhaPontoController from '../controllers/folhaPontoController.js';
router.get('/folha-ponto', folhaPontoController.listFolhasPonto);
router.get('/folha-ponto/relatorio', folhaPontoController.relatorioFolhasPonto);
router.get('/folha-ponto/:id', folhaPontoController.getFolhaPontoById);
router.post('/folha-ponto', folhaPontoController.saveFolhaPonto);
router.delete('/folha-ponto/:id', folhaPontoController.deleteFolhaPonto);

// Módulo de Admissão Digital (RH & Candidatos via Link Móvel Seguro)
import * as admissaoController from '../controllers/admissaoController.js';
// 1. Rotas Públicas do Candidato (Autenticação via Token Único na URL)
router.get('/admissao/public/candidato/:token', admissaoController.getAdmissaoPorToken);
router.post('/admissao/public/candidato/:token/dados', admissaoController.salvarDadosPessoaisCandidato);
router.post('/admissao/public/candidato/:token/documentos', admissaoController.uploadAdmissaoMiddleware.single('arquivo'), admissaoController.uploadDocumentoCandidato);
router.post('/admissao/public/candidato/:token/finalizar', admissaoController.finalizarEnvioCandidato);

// 2. Rotas de Gestão do RH
router.post('/admissao/convites', admissaoController.criarConviteAdmissao);
router.post('/admissao/upload-arquivo', admissaoController.uploadAdmissaoMiddleware.single('arquivo'), admissaoController.uploadArquivoAvulso);
router.get('/admissao/candidatos', admissaoController.listarCandidatosAdmissao);
router.get('/admissao/candidatos/:id', admissaoController.getCandidatoAdmissaoDetalhes);
router.post('/admissao/candidatos/:id/documentos', admissaoController.uploadAdmissaoMiddleware.single('arquivo'), admissaoController.anexarDocumentoCandidatoRH);
router.patch('/admissao/documentos/:docId/status', admissaoController.atualizarStatusDocumento);
router.patch('/admissao/candidatos/:id/firmar-contrato', admissaoController.firmarContratoAdmissao);
router.delete('/admissao/candidatos/:id', admissaoController.excluirCandidatoAdmissao);

// API de Integração Externa (Prevenção de Perdas & Uniformes)
import integracaoExternaRoutes from './integracaoExternaRoutes.js';
router.use('/v1/integracao', integracaoExternaRoutes);
router.use('/integracao', integracaoExternaRoutes);

// WhatsApp Web Multi-Device & Atendimento em Tempo Real
import * as whatsappController from '../controllers/whatsappController.js';
router.get('/whatsapp/status', whatsappController.getStatus);
router.get('/whatsapp/qr', whatsappController.getQRCode);
router.get('/whatsapp/contatos', whatsappController.getContatos);
router.post('/whatsapp/reset', whatsappController.reiniciarSessao);
router.post('/whatsapp/pairing-code', whatsappController.solicitarCodigoPareamento);
router.post('/whatsapp/send', whatsappController.enviarMensagem);
router.post('/whatsapp/disconnect', whatsappController.desconectar);
router.get('/whatsapp/conversas', whatsappController.listarConversas);
router.get('/whatsapp/notificacoes', whatsappController.obterNotificacoes);
router.get('/whatsapp/conversas/:telefone', whatsappController.obterHistorico);
router.get('/whatsapp/bot-config', whatsappController.getBotConfig);
router.post('/whatsapp/bot-config', whatsappController.updateBotConfig);
router.post('/whatsapp/batch-send', whatsappController.enviarLote);

// Gestão Admin de Conexões WhatsApp & Desafio de Atividade
router.get('/whatsapp/admin/conexoes', whatsappController.listarConexoesUsuarios);
router.post('/whatsapp/admin/verificar-conexao', whatsappController.iniciarVerificacaoConexao);
router.post('/whatsapp/admin/responder-desafio', whatsappController.responderDesafio);
router.get('/whatsapp/meu-desafio-ativo', whatsappController.obterMeuDesafioAtivo);
router.post('/whatsapp/admin/desconectar-usuario-whatsapp', whatsappController.desconectarWhatsAppUsuarioAdmin);
router.post('/whatsapp/admin/desconectar-usuario-sistema', whatsappController.desconectarSistemaUsuarioAdmin);
router.post('/whatsapp/salvar-sessao-usuario', whatsappController.salvarSessaoUsuario);

// Disparos Automáticos e Educativos de Feriados e Pontos Facultativos para Todos os Contatos
router.get('/feriados/status-disparos', whatsappController.getStatusDisparosFeriados);
router.post('/feriados/disparar-hoje', whatsappController.dispararFeriadoHoje);
router.post('/feriados/disparar-evento', whatsappController.dispararEventoFeriado);
router.post('/feriados/testar-admin', whatsappController.testarDisparoFeriadoAdmin);

// Catálogo Global de Salões & Multi-Estabelecimento
import * as salaoController from '../controllers/salaoController.js';
router.get('/saloes', salaoController.listSaloes);
router.post('/saloes', salaoController.saveSaloes);
router.post('/saloes/atualizar', salaoController.atualizarSalao);
router.post('/saloes/vincular', salaoController.vincularUsuario);
router.get('/saloes/meu-salao', salaoController.getSalaoUsuario);
router.get('/saloes/:salaoId/agendamentos', salaoController.listarAgendamentosSalao);
router.post('/saloes/:salaoId/agendamentos', salaoController.salvarAgendamentoSalao);
router.delete('/saloes/:salaoId/agendamentos/:id', salaoController.excluirAgendamentoSalao);

// Pecuária (Campo / Curral)
import * as pecuariaController from '../controllers/pecuariaController.js';
router.get('/pecuaria', pecuariaController.listarPecuaria);
router.post('/pecuaria', pecuariaController.salvarRegistroPecuaria);
router.delete('/pecuaria/:id', pecuariaController.excluirRegistroPecuaria);

// JSA-AGRO (Gestão Agrícola Completa)
import * as agroController from '../controllers/agroController.js';
router.get('/agro', agroController.listarAgro);
router.post('/agro', agroController.salvarRegistroAgro);
router.delete('/agro/:id', agroController.excluirRegistroAgro);

export default router;
