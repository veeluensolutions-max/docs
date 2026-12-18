require('dotenv').config();
const logger = require('./utils/logger');

process.on('unhandledRejection', (reason, promise) => {
    const reasonStr = reason instanceof Error ? reason.stack : String(reason);
    logger.error('Unhandled Rejection: ' + reasonStr);
});
process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception thrown:', err);
});

const app = require('./app');
const authRoutes = require('./routes/auth.routes');
const agentRoutes = require('./routes/agent.routes');
const inboxRoutes = require('./routes/inbox.routes');
const whatsappRoutes = require('./routes/whatsapp.routes');
const systemRoutes = require('./routes/system.routes');
const adminRoutes = require('./routes/admin.routes');
const contactRoutes = require('./routes/contact.routes');
const paymentRoutes = require('./routes/payment.routes');
const documentRoutes = require('./routes/document.routes');
const budgetCalculationRoutes = require('./routes/budget-calculation.routes');
const noiseHeatRoutes = require('./routes/noiseHeat.routes');
const healthRoutes = require('./routes/health.routes');
const docsRoutes = require('./routes/docs.routes');
const notificationRoutes = require('./routes/notification.routes');
const broadcastRoutes = require('./routes/broadcast.routes');
const systemController = require('./controllers/system.controller');
const authMiddleware = require('./middlewares/auth.middleware');
const whatsappService = require('./services/whatsapp.service');
const db = require('./database/db');

// Limpeza de processos fantasmas do Chrome do Puppeteer (somente sessões wwebjs_auth)
// Usa -EncodedCommand para evitar falhas de encoding com paths não-ASCII (ex: C:\Users\USUÁRIO)
try {
    const { spawnSync } = require('child_process');
    logger.info('Limpando processos Chrome do Puppeteer (wwebjs_auth)...');
    const psScript = [
        `Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe' or Name = 'chromium.exe'"`,
        `| Where-Object { $_.CommandLine -like '*wwebjs_auth*' }`,
        `| ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`
    ].join(' ');
    const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
    spawnSync('powershell', ['-EncodedCommand', encoded], { stdio: 'ignore', timeout: 10000 });
    logger.info('Limpeza de processos Chrome concluída.');
} catch (e) { logger.warn('Aviso na limpeza inicial de Chrome: ' + e.message); }

// Rotas – versão v1
app.use('/api/auth', authRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/inbox', inboxRoutes);
app.use('/api', whatsappRoutes); // Retrocompatibilidade: /api/status, /api/qr, /api/logout
app.use('/api/system', systemRoutes);
app.use('/api/admin', adminRoutes);
app.use('/v1/contacts', contactRoutes);
app.use('/v1/payments', paymentRoutes);
app.use('/v1/documents', documentRoutes);
app.use('/v1/budget-calculations', budgetCalculationRoutes);
app.use('/v1/noise-heat', noiseHeatRoutes);
app.use('/v1/health', healthRoutes);
app.use('/v1/docs', docsRoutes);
app.use('/api/notifications', authMiddleware, notificationRoutes);
app.use('/api/broadcast', authMiddleware, broadcastRoutes);
app.get('/api/stats', authMiddleware, systemController.getStats); // Rota raiz por retrocompatibilidade

const PORT = process.env.PORT || 5000;
const { Server } = require('socket.io');

const server = app.listen(PORT, async () => {
    logger.info(`--- SISTEMA SaaS MULTI-USUÁRIO INICIADO NA PORTA ${PORT} ---`);
    
    // Executar migrações automaticamente no startup
    try {
        logger.info('Executando migrações do banco de dados...');
        await db.migrate.latest();
        logger.info('Migrações concluídas com sucesso.');
    } catch (migrateErr) {
        logger.error('Erro ao executar migrações no startup:', migrateErr);
    }

    logger.info('Verificando inicialização de bots WhatsApp configurados...');
    
    // Inicia os bots que já estão marcados como ativos no banco
    try {
        const configs = await db('agent_configs').where({ is_active: 1 });
        for (const config of configs) {
            whatsappService.initWhatsAppClient(config.client_id);
        }
    } catch (err) {
        logger.error('Erro ao buscar bots para iniciar:', err);
    }
});

const io = new Server(server, { cors: { origin: '*' } });
global.io = io;

io.on('connection', (socket) => {
    const clientId = socket.handshake.query.clientId;
    if (clientId) {
        socket.join(clientId);
        logger.info(`Cliente Socket conectado na sala: ${clientId}`);
        
        // Dispara stats atualizados a cada 5s
        const intervalId = setInterval(async () => {
            try {
                const stats = await systemController.getStatsData(clientId);
                socket.emit('stats_update', stats);
            } catch (err) {}
        }, 5000);
        
        socket.on('disconnect', () => {
            clearInterval(intervalId);
            logger.info(`Cliente Socket desconectado da sala: ${clientId}`);
        });
    }
});
