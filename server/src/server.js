// Servidor Principal JSA Financeiro
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import apiRoutes from './routes/apiRoutes.js';
import pool from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carrega variáveis do arquivo .env raiz se existir
const rootEnv = path.resolve(__dirname, '../../.env');
if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else {
  dotenv.config();
}

const app = express();
const DEFAULT_PORT = Number(process.env.API_PORT || process.env.PORT || 4000);

// Middlewares Globais
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-email', 'x-user-uid', 'x-user-role', 'x-user-filial', 'x-custom-origin'],
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Servir diretório de uploads de mídias/evidências
const uploadsDir = path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
const evidenciasDir = path.join(uploadsDir, 'evidencias');
if (!fs.existsSync(evidenciasDir)) {
  fs.mkdirSync(evidenciasDir, { recursive: true });
}
const admissoesDir = path.join(uploadsDir, 'admissoes');
if (!fs.existsSync(admissoesDir)) {
  fs.mkdirSync(admissoesDir, { recursive: true });
}
const staticUploadsOptions = {
  setHeaders: (res, filePath) => {
    res.setHeader('Accept-Ranges', 'bytes');
    if (filePath && filePath.endsWith('.mp4')) {
      res.setHeader('Content-Type', 'video/mp4');
    }
  },
};
app.use('/uploads', express.static(uploadsDir, staticUploadsOptions));
app.use('/api/uploads', express.static(uploadsDir, staticUploadsOptions));

// Logging de requisições simples
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${req.method} ${req.originalUrl}`);
  next();
});

// Rotas da API
app.use('/api', apiRoutes);

// Tratamento de Rota Não Encontrada
app.use((req, res) => {
  res.status(404).json({ error: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
});

// Tratamento Global de Erros
app.use((err, req, res, next) => {
  console.error('❌ Erro no Servidor:', err);
  res.status(500).json({ error: 'Erro interno do servidor.', details: err.message });
});

// Inicialização com suporte a fallback de porta
async function startServer(port = DEFAULT_PORT) {
  try {
    const conn = await pool.getConnection();
    console.log('✔ [MySQL] Conexão com o banco de dados estabelecida com sucesso!');
    conn.release();
  } catch (error) {
    console.warn('⚠️ [MySQL] Aviso: Não foi possível conectar ao banco de dados imediatamente.');
    console.warn(`   Detalhes: ${error.message}`);
    console.warn('   Execute "npm run db:migrate" para criar o banco e as tabelas.');
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log('====================================================');
    console.log(`🚀 [JSA Server] API Back-end rodando na porta ${port}`);
    console.log(`📡 Local:   http://localhost:${port}/api/health`);
    console.log(`📡 LAN:     http://192.168.40.67:${port}/api/health`);
    console.log(`📡 VPN:     http://26.118.72.235:${port}/api/health`);
    console.log(`📡 WAN:     https://179.125.40.202:3000/api/health (e http://179.125.40.202:3000/api/health)`);
    console.log(`📱 Acessível para Frontend Desktop (5173), Mobile (2515) e Externo (3000)`);
    console.log('====================================================');

    // Inicializa a sessão oficial do bot WhatsApp do Admin (65984027342) em background se houver credenciais
    import('./services/whatsappService.js')
      .then((ws) => {
        if (ws.obterCredenciaisBaileysSalvas('admin')) {
          console.log('🤖 [WhatsApp] Inicializando sessão oficial do bot Admin (65984027342)...');
          ws.inicializarWhatsApp(false, 'admin').catch((e) => {
            console.warn('⚠️ [WhatsApp] Aviso ao inicializar bot Admin:', e.message);
          });
        }
      })
      .catch((e) => console.warn('⚠️ [WhatsApp] Falha ao importar whatsappService:', e.message));

    // Inicializa o motor de lembretes automáticos de agendamentos no WhatsApp (1 dia antes, 2h antes, 10min antes e hora exata)
    import('./services/agendamentoLembreteService.js')
      .then((als) => {
        console.log('⏰ [Agendamento] Motor de lembretes automáticos do WhatsApp ativo (1d, 2h, 10m e hora exata)!');
        setTimeout(() => {
          als.processarLembretesAgendamentos().catch(() => {});
        }, 8000);
        setInterval(() => {
          als.processarLembretesAgendamentos().catch((e) => {
            console.warn('⚠️ [Agendamento] Erro no ciclo de lembretes:', e.message);
          });
        }, 30 * 1000);
      })
      .catch((e) => console.warn('⚠️ [Agendamento] Falha ao iniciar agendamentoLembreteService:', e.message));

    // Inicializa o motor de disparos educativos automáticos de feriados e pontos facultativos para todos os contatos
    import('./services/feriadosNotificacaoService.js')
      .then((fns) => {
        console.log('📢 [Feriados Bot] Motor de mensagens explicativas de feriados para todos os contatos ativo!');
        setTimeout(() => {
          fns.verificarEEnviarMensagensFeriadoDoDia().catch(() => {});
        }, 12000);
        setInterval(() => {
          fns.verificarEEnviarMensagensFeriadoDoDia().catch((e) => {
            console.warn('⚠️ [Feriados Bot] Erro no ciclo de envio de feriados:', e.message);
          });
        }, 15 * 60 * 1000);
      })
      .catch((e) => console.warn('⚠️ [Feriados Bot] Falha ao iniciar feriadosNotificacaoService:', e.message));

    // Inicializa o motor de alertas automáticos de 5 dias de ocorrências pendentes da Prevenção de Perdas (WhatsApp)
    import('./services/prevencaoAlertaService.js')
      .then((pas) => {
        console.log('🛡️ [Prevenção Bot] Motor de alertas de ocorrências pendentes (5 dias) ativo!');
        setTimeout(() => {
          pas.processarAlertasPrevencao().catch(() => {});
        }, 15000);
        // Ciclo periódico a cada 10 minutos (envia a partir das 08:00 sem duplicidade diária)
        setInterval(() => {
          pas.processarAlertasPrevencao().catch((e) => {
            console.warn('⚠️ [Prevenção Bot] Erro no ciclo de alertas de prevenção:', e.message);
          });
        }, 10 * 60 * 1000);
      })
      .catch((e) => console.warn('⚠️ [Prevenção Bot] Falha ao iniciar prevencaoAlertaService:', e.message));
  });

  server.on('error', (err) => {
    if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
      console.warn(`⚠️ Porta ${port} ocupada ou sem permissão. Tentando porta ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('❌ Erro ao iniciar servidor:', err);
    }
  });
}

startServer();
// reload
