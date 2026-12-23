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
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-user-id',
    'x-user-username',
    'x-user-name',
    'x-user-email',
    'x-user-uid',
    'x-user-role',
    'x-user-filial',
    'x-custom-origin',
  ],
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

// =========================================================================
// Distribuição & Download do APK BIG-PREVENÇÃO (sempre entrega a versão mais atual)
// =========================================================================
const distApkDir = path.resolve(__dirname, '../../dist_apk');
const apkFilePath = path.join(distApkDir, 'BIG-PREVENCAO.apk');
const apkVersionJsonPath = path.resolve(__dirname, '../../src/config/apkVersion.json');

function lerInfoApkAtual() {
  let version = 'JSA-001#1';
  let versionCode = 1;
  try {
    if (fs.existsSync(apkVersionJsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(apkVersionJsonPath, 'utf8'));
      if (parsed?.version) version = parsed.version;
      if (parsed?.versionCode) versionCode = parsed.versionCode;
    }
  } catch {}
  let exists = false;
  let sizeMB = '0.00';
  let updatedAt = null;
  try {
    if (fs.existsSync(apkFilePath)) {
      const st = fs.statSync(apkFilePath);
      exists = true;
      sizeMB = (st.size / (1024 * 1024)).toFixed(2);
      updatedAt = st.mtime.toISOString();
    }
  } catch {}
  return { version, versionCode, exists, sizeMB, updatedAt, filename: 'BIG-PREVENCAO.apk' };
}

function enviarApkDownload(req, res) {
  if (!fs.existsSync(apkFilePath)) {
    return res.status(404).send('Instalador BIG-PREVENCAO.apk não encontrado no servidor.');
  }
  const info = lerInfoApkAtual();
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="BIG-PREVENCAO-${info.version}.apk"`);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  return res.sendFile(apkFilePath);
}

app.get(['/apk', '/instalar-apk', '/api/apk/download', '/download/BIG-PREVENCAO.apk', '/download/BGI-PREVENCAO.apk'], enviarApkDownload);

// Aceita também o caminho completo digitado no navegador (com ou sem C:\Users\...\dist_apk\BGI-PREVENCAO.apk ou BIG-PREVENCAO.apk)
app.get(/\/(big|bgi)-prevencao\.apk$/i, enviarApkDownload);

// =========================================================================
// Distribuição & Download do APK JSA-STD (Salão de Beleza — sempre entrega a versão mais atual)
// =========================================================================
const apkStdFilePath = path.join(distApkDir, 'JSA-STD.apk');
const apkStdVersionJsonPath = path.resolve(__dirname, '../../src/config/apkVersionStd.json');

function lerInfoApkStdAtual() {
  let version = 'JSA-001#1';
  let versionCode = 1;
  try {
    if (fs.existsSync(apkStdVersionJsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(apkStdVersionJsonPath, 'utf8'));
      if (parsed?.version) version = parsed.version;
      if (parsed?.versionCode) versionCode = parsed.versionCode;
    }
  } catch {}
  let exists = false;
  let sizeMB = '0.00';
  let updatedAt = null;
  try {
    if (fs.existsSync(apkStdFilePath)) {
      const st = fs.statSync(apkStdFilePath);
      exists = true;
      sizeMB = (st.size / (1024 * 1024)).toFixed(2);
      updatedAt = st.mtime.toISOString();
    }
  } catch {}
  return { version, versionCode, exists, sizeMB, updatedAt, filename: 'JSA-STD.apk' };
}

function enviarApkStdDownload(req, res) {
  if (!fs.existsSync(apkStdFilePath)) {
    return res.status(404).send('Instalador JSA-STD.apk não encontrado no servidor.');
  }
  const info = lerInfoApkStdAtual();
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="JSA-STD-${info.version}.apk"`);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  return res.sendFile(apkStdFilePath);
}

app.get(['/apk-std', '/instalar-apk-std', '/api/apk-std/download', '/download/JSA-STD.apk'], enviarApkStdDownload);
app.get(/\/jsa-std\.apk$/i, enviarApkStdDownload);

app.get('/api/apk-std/version', (req, res) => {
  const info = lerInfoApkStdAtual();
  res.json({ ...info, downloadUrl: '/apk-std', installPageUrl: '/instalar-std' });
});

app.get(['/instalar-std', '/baixar-apk-std'], (req, res) => {
  const info = lerInfoApkStdAtual();
  const dataFmt = info.updatedAt ? new Date(info.updatedAt).toLocaleString('pt-BR') : '—';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Instalar JSA-STD • ${info.version}</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #090d16; color: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 18px; }
    .card { width: 100%; max-width: 420px; background: linear-gradient(160deg, #0f172a 0%, #1e1030 100%); border: 1.5px solid rgba(244, 114, 182, 0.45); border-radius: 18px; padding: 24px 20px; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.65); }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(244, 114, 182, 0.16); border: 1px solid rgba(244, 114, 182, 0.45); color: #f472b6; font-size: 0.78rem; font-weight: 800; margin-bottom: 12px; }
    h1 { margin: 0; font-size: 1.45rem; color: #f472b6; letter-spacing: 0.5px; }
    p { color: #94a3b8; font-size: 0.86rem; line-height: 1.45; margin: 10px 0 18px; }
    .meta { background: #090d16; border: 1px solid #1e293b; border-radius: 12px; padding: 12px; margin-bottom: 18px; font-size: 0.8rem; color: #cbd5e1; text-align: left; display: flex; flex-direction: column; gap: 6px; }
    .btn { display: block; width: 100%; padding: 14px 16px; border-radius: 12px; background: linear-gradient(135deg, #ec4899 0%, #db2777 100%); color: #fff; font-weight: 800; font-size: 0.98rem; text-decoration: none; box-shadow: 0 8px 24px rgba(236, 72, 153, 0.35); }
    .note { margin-top: 14px; font-size: 0.74rem; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Versão Atual: ${info.version}</div>
    <h1>💇‍♀️ JSA-STD</h1>
    <p>Instalador oficial assinado (Release) para Android — Salão de Beleza com suporte Offline.</p>
    <div class="meta">
      <div><strong>📦 Arquivo:</strong> JSA-STD-${info.version}.apk</div>
      <div><strong>💾 Tamanho:</strong> ${info.sizeMB} MB</div>
      <div><strong>🕒 Atualizado em:</strong> ${dataFmt}</div>
    </div>
    <a class="btn" href="/apk-std">⬇️ Baixar e Instalar Versão Atual</a>
    <div class="note">JSA Soluções Tecnológicas • Download direto da rede local</div>
  </div>
</body>
</html>`);
});

app.get('/api/apk/version', (req, res) => {
  const info = lerInfoApkAtual();
  res.json({ ...info, downloadUrl: '/apk', installPageUrl: '/instalar' });
});

app.get(['/instalar', '/baixar-apk'], (req, res) => {
  const info = lerInfoApkAtual();
  const dataFmt = info.updatedAt ? new Date(info.updatedAt).toLocaleString('pt-BR') : '—';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Instalar BIG-PREVENÇÃO • ${info.version}</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #090d16; color: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 18px; }
    .card { width: 100%; max-width: 420px; background: linear-gradient(160deg, #0f172a 0%, #111827 100%); border: 1.5px solid rgba(250, 204, 21, 0.35); border-radius: 18px; padding: 24px 20px; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.65); }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.45); color: #38bdf8; font-size: 0.78rem; font-weight: 800; margin-bottom: 12px; }
    h1 { margin: 0; font-size: 1.45rem; color: #facc15; letter-spacing: 0.5px; }
    p { color: #94a3b8; font-size: 0.86rem; line-height: 1.45; margin: 10px 0 18px; }
    .meta { background: #090d16; border: 1px solid #1e293b; border-radius: 12px; padding: 12px; margin-bottom: 18px; font-size: 0.8rem; color: #cbd5e1; text-align: left; display: flex; flex-direction: column; gap: 6px; }
    .btn { display: block; width: 100%; padding: 14px 16px; border-radius: 12px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #fff; font-weight: 800; font-size: 0.98rem; text-decoration: none; box-shadow: 0 8px 24px rgba(16, 185, 129, 0.35); }
    .note { margin-top: 14px; font-size: 0.74rem; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Versão Atual: ${info.version}</div>
    <h1>🛡️ BIG-PREVENÇÃO</h1>
    <p>Instalador oficial assinado (Release) para Android — Prevenção de Perdas e Roubos com suporte Offline.</p>
    <div class="meta">
      <div><strong>📦 Arquivo:</strong> BIG-PREVENCAO-${info.version}.apk</div>
      <div><strong>💾 Tamanho:</strong> ${info.sizeMB} MB</div>
      <div><strong>🕒 Atualizado em:</strong> ${dataFmt}</div>
    </div>
    <a class="btn" href="/apk">⬇️ Baixar e Instalar Versão Atual</a>
    <div class="note">JSA Soluções Tecnológicas • Download direto da rede local</div>
  </div>
</body>
</html>`);
});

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
    console.log(`📲 Instalar BIG-PREVENÇÃO: http://192.168.40.67:${port}/instalar (direto: /apk)`);
    console.log(`📲 Instalar JSA-STD:       http://192.168.40.67:${port}/instalar-std (direto: /apk-std)`);
    console.log(`📱 Acessível para Frontend Desktop (5173) e Mobile (2515)`);
    console.log('====================================================');

    // Inicializa a sessão oficial do bot WhatsApp do Admin (65920040409) em background se houver credenciais
    import('./services/whatsappService.js')
      .then((ws) => {
        if (ws.obterCredenciaisBaileysSalvas('admin')) {
          console.log('🤖 [WhatsApp] Inicializando sessão oficial do bot Admin (65920040409)...');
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
