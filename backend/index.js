process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception thrown:', err);
});

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const googleTTS = require('google-tts-api');
const qrcode = require('qrcode-terminal');
const { processMessage, getConfig, updateConfig, resetMemory, addConhecimento, removeConhecimento, testConnection } = require('./agent');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const db = require('./db');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
console.log('--- SISTEMA SaaS MULTI-USUÃRIO INICIADO ---');

// Limpeza de processos fantasmas no Windows
try {
    const { execSync } = require('child_process');
    console.log('Limpando processos antigos do Chrome (Modo Agressivo)...');
    
    // Comando PowerShell para garantir que TUDO relacionado ao Chrome seja encerrado
    execSync('powershell -Command "Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force"', { stdio: 'ignore' });
    
    console.log('Aguardando liberaÃ§Ã£o de recursos do sistema...');
    execSync('timeout /t 5', { stdio: 'ignore' });
} catch (e) {
    // Silencioso
}

console.log('Servidor configurado com limite de 100MB para uploads.');

// FunÃ§Ã£o auxiliar para salvar mensagens e atualizar contatos
function saveMessage(clientId, contactId, sender, text, name = null) {
    try {
        // Salva a mensagem
        const msgStmt = db.prepare('INSERT INTO messages (client_id, contact_id, sender, text) VALUES (?, ?, ?, ?)');
        msgStmt.run(clientId, contactId, sender, text);

        // Atualiza ou insere o contato
        const contactStmt = db.prepare(`
            INSERT INTO contacts (client_id, contact_id, name, last_message, last_update)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(client_id, contact_id) DO UPDATE SET
                last_message = excluded.last_message,
                last_update = CURRENT_TIMESTAMP,
                name = COALESCE(excluded.name, contacts.name)
        `);
        contactStmt.run(clientId, contactId, name, text);
    } catch (error) {
        console.error('Erro ao salvar mensagem no banco:', error);
    }
}

const whatsappClients = new Map(); // clientId -> { client, status, qr }
const messageQueues = new Map(); // clientId_contactId -> { timer, messages: [], mediaParts: [], chat: any }
const initializingClients = new Set(); 
const initQueue = []; // Fila global para inicializaÃ§Ã£o sequencial
let isProcessingQueue = false;

// FunÃ§Ã£o para obter o clientId dos headers
function getClientId(req) {
    return req.headers['x-client-id'] || 'default_user';
}

function getChromePath() {
    const paths = [
        process.env.CHROME_PATH,
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Users\\' + process.env.USERNAME + '\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'
    ];
    for (const p of paths) {
        if (p && fs.existsSync(p)) return p;
    }
    return null;
}

function initWhatsAppClient(clientId) {
    if (whatsappClients.has(clientId) || initializingClients.has(clientId)) return;
    
    console.log(`[${clientId}] Adicionado Ã  fila de inicializaÃ§Ã£o.`);
    initQueue.push(clientId);
    processInitQueue();
}

async function processInitQueue() {
    if (isProcessingQueue || initQueue.length === 0) return;
    
    isProcessingQueue = true;
    const clientId = initQueue.shift();
    initializingClients.add(clientId);

    try {
        console.log(`[${clientId}] Iniciando processamento da instÃ¢ncia...`);
        
        const sanitizedClientId = clientId.replace(/[^a-zA-Z0-9_-]/g, '_');
        const dataPath = path.join(process.env.DATA_DIR || './', '.wwebjs_auth');
        const sessionPath = path.join(dataPath, `session-${sanitizedClientId}`);
        
        // Limpa lockfiles preventivamente (limpeza via comando de sistema)
        const { execSync } = require('child_process');
        const lockFiles = [
            path.join(sessionPath, 'lockfile'),
            path.join(sessionPath, 'SingletonLock'),
            path.join(sessionPath, 'Default', 'Lockfile'),
            path.join(sessionPath, 'Default', 'SingletonLock')
        ];
        
        lockFiles.forEach(f => {
            if (fs.existsSync(f)) {
                try {
                    // Tenta deletar via comando nativo do Windows (mais agressivo que o Node)
                    execSync(`del /F /Q "${f}"`, { stdio: 'ignore' });
                    console.log(`[${clientId}] Trava removida (Sistema): ${path.basename(f)}`);
                } catch (e) {
                    console.error(`[${clientId}] Falha ao remover trava via Sistema. Tentando reset...`);
                    // Se falhar, tenta o reset de pasta que jÃ¡ tÃ­nhamos
                    const defaultPath = path.join(sessionPath, 'Default');
                    if (fs.existsSync(defaultPath)) {
                        try {
                            fs.renameSync(defaultPath, `${defaultPath}_bak_${Date.now()}`);
                        } catch (renameErr) {}
                    }
                }
            }
        });

        const client = new Client({
            authStrategy: new LocalAuth({ 
                clientId: sanitizedClientId,
                dataPath: dataPath
            }),
            authTimeoutMs: 300000,
            qrMaxRetries: 30,
            webVersionCache: {
                type: 'remote',
                remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
            },
            puppeteer: {
                headless: true,
                protocolTimeout: 120000,
                executablePath: getChromePath(),
                args: [
                    '--no-sandbox', 
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--disable-software-rasterizer',
                    '--window-size=1280,800',
                    `--remote-debugging-port=${9222 + Math.floor(Math.random() * 1000)}`,
                    '--disable-renderer-backgrounding',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
                ]
            }
        });

        whatsappClients.set(clientId, { client, status: 'STARTING', qr: null });
        const state = whatsappClients.get(clientId);

        // --- OUVINTES DE EVENTOS DO CLIENTE ---
        client.on('loading_screen', (percent, message) => {
            console.log(`[${clientId}] Carregando WhatsApp: ${percent}% - ${message}`);
        });

        client.on('qr', (qr) => {
            console.log(`[${clientId}] QR Code pronto.`);
            state.qr = qr;
            state.status = 'QR_READY';
            initializingClients.delete(clientId);
        });

        client.on('ready', () => {
            console.log(`[${clientId}] Conectado!`);
            state.status = 'CONNECTED';
            state.qr = null;
            initializingClients.delete(clientId);
        });

        client.on('message', async msg => {
            const messageTimestamp = msg.timestamp * 1000;
            const now = Date.now();
            if (now - messageTimestamp > 60000) return;
            if(msg.from.includes('@g.us') || msg.from.includes('@newsletter') || msg.from.includes('status@broadcast')) return;

            const contact = await msg.getContact();
            const contactName = contact.pushname || contact.name || msg.from;
            let mediaPart = null;
            let textToSave = msg.body;
            
            if (msg.hasMedia) {
                try {
                    const media = await msg.downloadMedia();
                    if (media && media.mimetype.startsWith('audio/')) {
                        mediaPart = { inlineData: { data: media.data, mimeType: media.mimetype } };
                        textToSave = "ðŸŽ™ï¸ [Ãudio Recebido]";
                    } else if (media && media.mimetype.startsWith('image/')) {
                        mediaPart = { inlineData: { data: media.data, mimeType: media.mimetype } };
                        textToSave = "ðŸ“· [Imagem Recebida] " + msg.body;
                    }
                } catch (err) {}
            }

            saveMessage(clientId, msg.from, 'user', textToSave, contactName);

            const contactState = db.prepare('SELECT is_paused FROM contacts WHERE client_id = ? AND contact_id = ?').get(clientId, msg.from);
            if (contactState && contactState.is_paused === 1) return;

            const agentConfig = getConfig(clientId);
            if (agentConfig.is_active === 0) return;

            const queueKey = `${clientId}_${msg.from}`;
            if (!messageQueues.has(queueKey)) {
                messageQueues.set(queueKey, { messages: [], mediaParts: [], timer: null, chat: await msg.getChat() });
            }

            const queue = messageQueues.get(queueKey);
            if (textToSave && !textToSave.includes('[Imagem') && !textToSave.includes('[Ãudio')) {
                queue.messages.push(textToSave);
            } else if (msg.body) {
                queue.messages.push(msg.body);
            }
            if (mediaPart) queue.mediaParts.push(mediaPart);

            if (queue.timer) clearTimeout(queue.timer);
            queue.timer = setTimeout(async () => {
                messageQueues.delete(queueKey);
                const chat = queue.chat;
                if (chat?.sendSeen) try { await chat.sendSeen(); } catch(e) {}

                const combinedText = queue.messages.join('\n');
                const collectedMedia = queue.mediaParts; 
                await new Promise(res => setTimeout(res, 2500 + Math.random() * 2000));
                
                if (chat?.sendStateTyping) try { await chat.sendStateTyping(); } catch(e) {}

                try {
                    const reply = await processMessage(clientId, msg.from, combinedText, collectedMedia);
                    
                    const replyChunks = [];
                    const regex = /\[AUDIO\]([\s\S]*?)\[\/AUDIO\]/gi;
                    let lastIndex = 0;
                    let match;
                    
                    while ((match = regex.exec(reply)) !== null) {
                        if (match.index > lastIndex) {
                            const textChunk = reply.slice(lastIndex, match.index).trim();
                            if (textChunk) replyChunks.push(...textChunk.split('\n').map(c => c.trim()).filter(c=>c));
                        }
                        replyChunks.push({ type: 'audio', text: match[1].trim() });
                        lastIndex = regex.lastIndex;
                    }
                    if (lastIndex < reply.length) {
                        const textChunk = reply.slice(lastIndex).trim();
                        if (textChunk) replyChunks.push(...textChunk.split('\n').map(c => c.trim()).filter(c=>c));
                    }
                    
                    for (let i = 0; i < replyChunks.length; i++) {
                        const item = replyChunks[i];
                        
                        if (typeof item === 'string') {
                            const chunk = item;
                            if (chat?.sendStateTyping) try { await chat.sendStateTyping(); } catch(e) {}
                            const typingTime = Math.min(Math.max(chunk.length * 40, 1500), 8000) + (Math.random() * 1000);
                            await new Promise(res => setTimeout(res, typingTime));
                            
                            await client.sendMessage(msg.from, chunk);
                            if (chat?.clearState) try { await chat.clearState(); } catch(e) {}
                            saveMessage(clientId, msg.from, 'agent', chunk);
                        } else if (item.type === 'audio') {
                            if (chat?.sendStateRecording) try { await chat.sendStateRecording(); } catch(e) {}
                            const recordingTime = Math.min(Math.max(item.text.length * 80, 2000), 12000) + (Math.random() * 1000);
                            await new Promise(res => setTimeout(res, recordingTime));
                            
                            try {
                                const audioBase64 = await googleTTS.getAudioBase64(item.text, { lang: 'pt', slow: false });
                                const media = new MessageMedia('audio/mp3', audioBase64, 'voice.mp3');
                                await client.sendMessage(msg.from, media, { sendAudioAsVoice: true });
                                if (chat?.clearState) try { await chat.clearState(); } catch(e) {}
                                saveMessage(clientId, msg.from, 'agent', `ðŸŽ™ï¸ [Ãudio Enviado]: ${item.text}`);
                            } catch (ttsErr) {
                                console.error('Erro no TTS:', ttsErr);
                                await client.sendMessage(msg.from, item.text);
                                saveMessage(clientId, msg.from, 'agent', item.text);
                            }
                        }
                        
                        if (i < replyChunks.length - 1) await new Promise(res => setTimeout(res, 1500 + Math.random() * 1500));
                    }
                } catch (error) {
                    console.error(`[${clientId}] Erro IA:`, error);
                }
            }, 4500);
        });

        client.on('auth_failure', () => {
            console.error(`[${clientId}] Falha de autenticaÃ§Ã£o.`);
            whatsappClients.delete(clientId);
            initializingClients.delete(clientId);
        });

        client.on('disconnected', (reason) => {
            console.log(`[${clientId}] Desconectado:`, reason);
            whatsappClients.delete(clientId);
            initializingClients.delete(clientId);
            
            const sanitizedClientId = clientId.replace(/[^a-zA-Z0-9_-]/g, '_');
            const sessionPath = path.join(process.env.DATA_DIR || './', '.wwebjs_auth', `session-${sanitizedClientId}`);
            if (fs.existsSync(sessionPath)) try { fs.rmSync(sessionPath, { recursive: true, force: true }); } catch (e) {}

            setTimeout(() => initWhatsAppClient(clientId), 5000);
        });

        // Timeout de seguranÃ§a: se nÃ£o inicializar em 60s, libera a fila
        const initTimeout = setTimeout(() => {
            if (state.status === 'STARTING') {
                console.error(`[${clientId}] Timeout de inicializaÃ§Ã£o (60s). Liberando fila.`);
                initializingClients.delete(clientId);
                whatsappClients.delete(clientId); // Fix: Remove from whatsappClients so it can be retried
                isProcessingQueue = false;
                processInitQueue();
            }
        }, 60000);

        await client.initialize();
        clearTimeout(initTimeout);
        
        await new Promise(res => setTimeout(res, 3000));
        
    } catch (error) {
        console.error(`[${clientId}] Falha crÃ­tica:`, error.message);
        const fs = require('fs');
        fs.appendFileSync('init_error.log', `[${clientId}] ${new Date().toISOString()} - ${error.stack}\n`);
        initializingClients.delete(clientId);
        whatsappClients.delete(clientId);
    } finally {
        isProcessingQueue = false;
        processInitQueue();
    }
}

// --- ROTAS DO WHATSAPP ---
app.get('/api/status', (req, res) => {
    const clientId = getClientId(req);
    
    const state = whatsappClients.get(clientId);
    console.log(`[API] Status ${clientId}: ${state ? state.status : 'NOT_FOUND'}`);

    if (!state) {
        initWhatsAppClient(clientId);
        return res.json({ status: 'STARTING' });
    }
    
    res.json({ status: state.status });
});

app.get('/api/qr', (req, res) => {
    const clientId = getClientId(req);
    const state = whatsappClients.get(clientId);
    
    if (state && state.status === 'QR_READY' && state.qr) {
        res.json({ qr: state.qr });
    } else {
        res.status(404).json({ message: 'QR Code nÃ£o disponÃ­vel', status: state ? state.status : 'DISCONNECTED' });
    }
});

app.post('/api/logout', async (req, res) => {
    const clientId = getClientId(req);
    if (whatsappClients.has(clientId)) {
        const state = whatsappClients.get(clientId);
        try {
            await state.client.logout();
            await state.client.destroy();
        } catch (err) {
            console.error('Erro no logout, forÃ§ando destruiÃ§Ã£o:', err);
            try { await state.client.destroy(); } catch(e) {}
        }
        
        // Limpa todo o histÃ³rico de conversas e contatos do banco de dados
        try {
            db.prepare('DELETE FROM messages WHERE client_id = ?').run(clientId);
            db.prepare('DELETE FROM contacts WHERE client_id = ?').run(clientId);
            console.log(`[${clientId}] HistÃ³rico de conversas limpo com sucesso.`);
            
            // Limpa a pasta de sessÃ£o do WhatsApp para garantir que o prÃ³ximo QR seja de um "novo" WhatsApp
            const fs = require('fs');
            const sanitizedClientId = clientId.replace(/[^a-zA-Z0-9_-]/g, '_');
            const sessionPath = path.join(process.env.DATA_DIR || './', '.wwebjs_auth', `session-${sanitizedClientId}`);
            if (fs.existsSync(sessionPath)) {
                fs.rmSync(sessionPath, { recursive: true, force: true });
                console.log(`[${clientId}] Pasta de sessÃ£o removida.`);
            }
        } catch (dbErr) {
            console.error('Erro ao limpar histÃ³rico ou sessÃ£o:', dbErr);
        }

        whatsappClients.delete(clientId);
        
        // Reinicia o client imediatamente para agilizar a geraÃ§Ã£o do prÃ³ximo QR
        setTimeout(() => {
            console.log(`[${clientId}] Reiniciando instÃ¢ncia para novo QR...`);
            initWhatsAppClient(clientId);
        }, 2000);

        res.json({ success: true });
    } else {
        res.status(404).json({ message: 'Nenhuma conexÃ£o ativa encontrada' });
    }
});

// --- ROTAS DE CONFIGURAÃ‡ÃƒO DO AGENTE ---
app.get('/api/agent/config', (req, res) => {
    const clientId = getClientId(req);
    res.json(getConfig(clientId));
});

app.post('/api/agent/config', (req, res) => {
    const clientId = getClientId(req);
    const updated = updateConfig(clientId, req.body);
    res.json(updated);
});

const upload = multer({ storage: multer.memoryStorage() });

app.post('/api/agent/upload', upload.single('file'), async (req, res) => {
    const clientId = getClientId(req);
    if (!req.file) {
        return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    }

    try {
        if (req.file.mimetype === 'application/pdf') {
            const data = await pdfParse(req.file.buffer);
            addConhecimento(clientId, req.file.originalname, data.text);
            return res.json({ status: 'ok', name: req.file.originalname });
        } else {
            const text = req.file.buffer.toString('utf-8');
            addConhecimento(clientId, req.file.originalname, text);
            return res.json({ status: 'ok', name: req.file.originalname });
        }
    } catch (error) {
        console.error(`[${clientId}] Erro upload:`, error);
        return res.status(500).json({ error: 'Falha ao processar o arquivo.' });
    }
});

app.get('/api/agent/verify', async (req, res) => {
    const result = await testConnection();
    res.json(result);
});

app.get('/api/agent/models', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return res.status(400).json({ error: 'API Key nÃ£o configurada no .env' });
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        const data = await response.json();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/agent/test', async (req, res) => {
    const clientId = getClientId(req);
    const { message, sessionId, reset } = req.body;
    
    if (reset) {
        try {
            db.prepare('DELETE FROM messages WHERE client_id = ? AND contact_id = ?').run(clientId, sessionId);
        } catch(e) {}
        return res.json({ status: 'ok', message: 'MemÃ³ria resetada' });
    }
    
    // Persiste a mensagem no banco para a IA ter contexto real no painel de teste
    saveMessage(clientId, sessionId, 'user', message, 'Test User');
    
    // Avalia o Thinking Budget utilizado na simulaÃ§Ã£o para espelhar na UI do Sandbox
    const sensitiveKeywords = /(reclam|ruim|pior|problema|erro|caro|desconto|negoci|concorrente|compar|decis|contrato|fechar|proposta|dono|gerente|cancel)/i;
    const isSensitive = message && sensitiveKeywords.test(message);
    const budgetUsed = isSensitive ? 512 : 0;

    const reply = await processMessage(clientId, sessionId, message);
    
    // Persiste a resposta da IA no banco
    saveMessage(clientId, sessionId, 'agent', reply);
    
    res.json({ 
        reply, 
        budgetUsed, 
        chars: reply ? reply.length : 0,
        intentType: isSensitive ? 'NegociaÃ§Ã£o/CrÃ­tica' : 'Direta/BÃ¡sica'
    });
});

app.post('/api/agent/reengage', async (req, res) => {
    const clientId = getClientId(req);
    const { contactId, promptGoal } = req.body;
    if (!contactId) return res.status(400).json({ error: 'contactId obrigatÃ³rio' });

    const instructionPrompt = `[DIRETRIZ DE DISPARO ATIVO / REENGAJAMENTO]: O cliente parou de interagir ou a conversa esfriou. Analise a memÃ³ria recente acima. Escreva uma ÃšNICA mensagem curta, cativante e extremamente natural (estilo WhatsApp) para reabrir o diÃ¡logo baseada no assunto em que pararam.
Embutir este objetivo/isca: "${promptGoal || 'Oferecer condiÃ§Ã£o especial para fechar hoje'}".
NÃƒO use saudaÃ§Ãµes formais longas. Retorne apenas o texto da abordagem sugerida.`;

    try {
        const reply = await processMessage(clientId, contactId, instructionPrompt);
        res.json({ reply });
    } catch (error) {
        console.error(`[${clientId}] Erro no reengajamento:`, error);
        res.status(500).json({ error: 'Erro ao processar isca de reengajamento' });
    }
});


app.post('/api/inbox/status', (req, res) => {
    const clientId = getClientId(req);
    const { contactId, status } = req.body;
    try {
        db.prepare('UPDATE contacts SET status = ? WHERE client_id = ? AND contact_id = ?').run(status, clientId, contactId);
        res.json({ status: 'ok' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar status' });
    }
});

app.post('/api/agent/url', async (req, res) => {
    const clientId = getClientId(req);
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL Ã© obrigatÃ³ria' });

    try {
        console.log(`[${clientId}] Importando conhecimento do site: ${url}`);
        const response = await fetch(url);
        const html = await response.text();
        
        // ExtraÃ§Ã£o simples de texto (remove tags HTML)
        const text = html
            .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, "")
            .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gim, "")
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        addConhecimento(clientId, url, text);
        res.json({ status: 'ok', name: url });
    } catch (error) {
        console.error(`[${clientId}] Erro ao importar site:`, error);
        res.status(500).json({ error: 'Falha ao ler o site. Verifique se o link estÃ¡ correto.' });
    }
});

app.delete('/api/agent/knowledge/:name', (req, res) => {
    const clientId = getClientId(req);
    const { name } = req.params;
    try {
        removeConhecimento(clientId, name);
        res.json({ status: 'ok' });
    } catch (error) {
        console.error(`[${clientId}] Erro ao remover conhecimento:`, error);
        res.status(500).json({ error: 'Falha ao remover o arquivo.' });
    }
});

// --- ROTAS DO INBOX REAL ---
app.get('/api/inbox/contacts', (req, res) => {
    const clientId = getClientId(req);
    try {
        const stmt = db.prepare('SELECT * FROM contacts WHERE client_id = ? ORDER BY last_update DESC');
        const contacts = stmt.all(clientId);
        res.json(contacts);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar contatos' });
    }
});

app.get('/api/inbox/messages/:contactId', (req, res) => {
    const clientId = getClientId(req);
    const { contactId } = req.params;
    try {
        const stmt = db.prepare('SELECT * FROM messages WHERE client_id = ? AND contact_id = ? ORDER BY timestamp ASC');
        const messages = stmt.all(clientId, contactId);
        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar histÃ³rico' });
    }
});

app.post('/api/inbox/toggle-pause', (req, res) => {
    const clientId = getClientId(req);
    const { contactId, isPaused } = req.body;
    
    try {
        const stmt = db.prepare('UPDATE contacts SET is_paused = ?, needs_attention = 0 WHERE client_id = ? AND contact_id = ?');
        stmt.run(isPaused ? 1 : 0, clientId, contactId);
        res.json({ status: 'ok', is_paused: isPaused });
  } catch (error) {
        console.error('Erro ao pausar contato:', error);
        res.status(500).json({ error: 'Erro ao pausar contato' });
    }
});

app.post('/api/inbox/create-mock', (req, res) => {
    console.log('[CREATE-MOCK] Recebido request:', { headers: req.headers, body: req.body });
    
    let clientId = getClientId(req);
    if (!clientId || clientId === 'null' || clientId === 'undefined' || clientId === '') {
        clientId = 'admin@veeluen.ai';
    }
    
    const { contactId, name, interest, estimatedValue, status } = req.body;
    
    const safeContactId = contactId || `mock_${Date.now()}@c.us`;
    const safeName = name || 'Lead de Teste';
    const safeStatus = status || 'Qualificado';
    const safeInterest = interest || 'Sem Interesse Especificado';
    const safeValue = (estimatedValue !== undefined && estimatedValue !== null && !isNaN(estimatedValue)) ? parseFloat(estimatedValue) : 0;
    
    try {
        const stmt = db.prepare(`
            INSERT INTO contacts (client_id, contact_id, name, status, interest, estimated_value, is_paused, last_message, last_update)
            VALUES (?, ?, ?, ?, ?, ?, 1, 'Estou pronto para fechar o negÃ³cio!', CURRENT_TIMESTAMP)
            ON CONFLICT(client_id, contact_id) DO UPDATE SET
                name = excluded.name,
                status = excluded.status,
                interest = excluded.interest,
                estimated_value = excluded.estimated_value,
                is_paused = 1,
                last_message = excluded.last_message,
                last_update = CURRENT_TIMESTAMP
        `);
        stmt.run(clientId, safeContactId, safeName, safeStatus, safeInterest, safeValue);

        db.prepare('DELETE FROM messages WHERE client_id = ? AND contact_id = ?').run(clientId, safeContactId);

        saveMessage(clientId, safeContactId, 'user', `OlÃ¡, tenho interesse em ${safeInterest}.`, safeName);
        saveMessage(clientId, safeContactId, 'agent', `Perfeito! O valor estimado para o projeto Ã© de R$ ${safeValue}.`, safeName);
        saveMessage(clientId, safeContactId, 'user', `Estou pronto para fechar o negÃ³cio!`, safeName);

        res.json({ status: 'ok' });
    } catch (error) {
        console.error('Erro ao criar contato mock:', error);
        try {
            fs.writeFileSync(path.join(__dirname, 'mock_error.log'), error.stack || error.message || String(error));
        } catch(e) {}
        res.status(500).json({ error: 'Erro ao criar contato mock' });
    }
});

app.post('/api/inbox/send-manual', async (req, res) => {
    const clientId = getClientId(req);
    const { contactId, text } = req.body;
    const state = whatsappClients.get(clientId);

    if (!state || state.status !== 'CONNECTED') {
        return res.status(400).json({ error: 'WhatsApp nÃ£o conectado' });
    }

    try {
        await state.client.sendMessage(contactId, text);
        
        // Salva no banco como mensagem do agente
        saveMessage(clientId, contactId, 'agent', text);
        
        res.json({ status: 'ok' });
    } catch (error) {
        console.error('Erro ao enviar mensagem manual:', error);
        res.status(500).json({ error: 'Falha ao enviar mensagem' });
    }
});

app.get('/api/inbox/summary/:contactId', async (req, res) => {
    const clientId = getClientId(req);
    const { contactId } = req.params;
    
    try {
        const stmt = db.prepare('SELECT * FROM messages WHERE client_id = ? AND contact_id = ? ORDER BY timestamp ASC');
        const messages = stmt.all(clientId, contactId);
        
        if (!messages || messages.length === 0) {
            return res.json({ summary: "Nenhuma mensagem trocada ainda para ser resumida." });
        }

        const formattedHistory = messages.map(m => `${m.sender === 'user' ? 'Cliente' : 'IA'}: ${m.text}`).join('\n');
        
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Abaixo estÃ¡ o histÃ³rico completo de uma negociaÃ§Ã£o no WhatsApp entre um Cliente e um Agente IA de Vendas.
FaÃ§a um resumo executivo ultra focado em tÃ³picos diretos para o Atendente Humano que vai assumir o chat agora.

Formato OBRIGATÃ“RIO de saÃ­da:
ðŸŽ¯ **Interesse Principal**: [O que o cliente quer ou busca]
ðŸ”¥ **EstÃ¡gio do Funil**: [Descreva se estÃ¡ frio, tirando dÃºvidas, ou quente para fechar]
âš ï¸ **DÃºvidas ou ObjeÃ§Ãµes**: [Quais entraves ou perguntas ficaram no ar]
ðŸ’¡ **AÃ§Ã£o Recomendada**: [O que o atendente humano deve responder ou fazer agora]

HistÃ³rico da Conversa:
${formattedHistory}`;

        const result = await model.generateContent(prompt);
        const summaryText = result.response.text();
        
        res.json({ summary: summaryText });
    } catch (error) {
        console.error(`[${clientId}] Erro ao resumir conversa:`, error);
        res.status(500).json({ error: 'Erro ao gerar o resumo inteligente.' });
    }
});
// --- SYSTEM SETTINGS ---
app.get('/api/system/settings', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM system_settings').all();
        const settings = {};
        rows.forEach(row => settings[row.key] = row.value);
        res.json(settings);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/system/settings', (req, res) => {
    const settings = req.body;
    try {
        const stmt = db.prepare('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)');
        for (const [key, value] of Object.entries(settings)) {
            stmt.run(key, value);
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/stats', (req, res) => {
    const clientId = getClientId(req);
    
    try {
        // Total de contatos
        const totalContacts = db.prepare('SELECT COUNT(*) as count FROM contacts WHERE client_id = ?').get(clientId)?.count || 0;
        
        // Conversas ativas (mensagens nas Ãºltimas 24h)
        const activeConversations = db.prepare(`
            SELECT COUNT(DISTINCT contact_id) as count 
            FROM messages 
            WHERE client_id = ? AND timestamp > datetime('now', '-1 day')
        `).get(clientId)?.count || 0;
        
        // SolicitaÃ§Ãµes (total de mensagens enviadas por usuÃ¡rios)
        const totalRequests = db.prepare(`
            SELECT COUNT(*) as count 
            FROM messages 
            WHERE client_id = ? AND sender = 'user'
        `).get(clientId)?.count || 0;
        
        // Atividade semanal (Ãºltimos 7 dias)
        const weeklyActivity = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            const count = db.prepare(`
                SELECT COUNT(*) as count 
                FROM messages 
                WHERE client_id = ? 
                AND date(timestamp) = date(?)
            `).get(clientId, dateStr)?.count || 0;
            
            weeklyActivity.push(count);
        }

        res.json({
            totalContacts,
            activeConversations,
            requests: totalRequests,
            weeklyActivity
        });
    } catch (error) {
        console.error('Erro ao buscar estatÃ­sticas:', error);
        res.status(500).json({ error: 'Erro interno ao processar estatÃ­sticas' });
    }
});

// --- ROTAS DE AUTENTICAÃ‡ÃƒO ---
app.post('/api/auth/register', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email e senha obrigatÃ³rios' });
    
    try {
        const stmt = db.prepare('INSERT INTO users (email, password) VALUES (?, ?)');
        stmt.run(email, password);
        res.json({ status: 'ok', email });
    } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
            return res.status(400).json({ error: 'Email jÃ¡ cadastrado' });
        }
        res.status(500).json({ error: 'Erro interno no banco de dados' });
    }
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    
    const stmt = db.prepare('SELECT * FROM users WHERE email = ? AND password = ?');
    const user = stmt.get(email, password);
    
    if (!user) {
        return res.status(401).json({ error: 'Credenciais invÃ¡lidas' });
    }
    res.json({ status: 'ok', email: user.email, role: user.role });
});

app.post('/api/auth/change-password', (req, res) => {
    const clientId = getClientId(req);
    const { newPassword } = req.body;
    
    if (!newPassword) return res.status(400).json({ error: 'Nova senha Ã© obrigatÃ³ria' });
    
    try {
        const stmt = db.prepare('UPDATE users SET password = ? WHERE email = ?');
        const result = stmt.run(newPassword, clientId);
        
        if (result.changes === 0) {
            return res.status(404).json({ error: 'UsuÃ¡rio nÃ£o encontrado' });
        }
        
        res.json({ status: 'ok', message: 'Senha atualizada com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao atualizar senha' });
    }
});


// --- ROTAS DE PAGAMENTO (FATURAMENTO) ---
app.get('/api/payments', (req, res) => {
    const clientId = getClientId(req);
    try {
        const payments = db.prepare('SELECT * FROM payments WHERE client_id = ? ORDER BY created_at DESC').all(clientId);
        res.json(payments);
    } catch (err) {
        console.error('Erro ao buscar pagamentos:', err);
        res.status(500).json({ error: 'Erro ao buscar pagamentos' });
    }
});

app.post('/api/payments/confirm/:id', async (req, res) => {
    const clientId = getClientId(req);
    const { id } = req.params;
    try {
        const payment = db.prepare('SELECT * FROM payments WHERE id = ? AND client_id = ?').get(id, clientId);
        if (!payment) return res.status(404).json({ error: 'Pagamento nÃ£o encontrado' });

        db.prepare("UPDATE payments SET status = 'PAID' WHERE id = ?").run(id);

        // Opcional: Atualiza o status do contato no CRM para "Fechado" se pago
        try {
            db.prepare("UPDATE contacts SET status = 'Fechado' WHERE client_id = ? AND contact_id = ?").run(clientId, payment.contact_id);
        } catch(e) {}

        const confirmMsg = `Confirmamos o recebimento do seu pagamento via ${payment.type.toUpperCase()} no valor de R$ ${payment.amount.toFixed(2).replace('.', ',')}. Seu serviÃ§o/pedido jÃ¡ estÃ¡ sendo processado! Obrigado!`;
        
        // Persiste a mensagem de confirmaÃ§Ã£o
        saveMessage(clientId, payment.contact_id, 'agent', confirmMsg);

        // Se o WhatsApp real estiver conectado, envia por lÃ¡
        const state = whatsappClients.get(clientId);
        if (state && state.status === 'CONNECTED') {
            try {
                await state.client.sendMessage(payment.contact_id, confirmMsg);
            } catch(e) {
                console.error('Erro ao enviar confirmaÃ§Ã£o no WhatsApp:', e);
            }
        }

        res.json({ status: 'ok', payment: { ...payment, status: 'PAID' } });
    } catch (err) {
        console.error('Erro ao confirmar pagamento:', err);
        res.status(500).json({ error: 'Erro ao confirmar pagamento' });
    }
});

app.get('/api/payments/boleto/:id', (req, res) => {
    const { id } = req.params;
    try {
        const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
        if (!payment) return res.status(404).send('Boleto nÃ£o encontrado.');

        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 1);
        const formattedDate = dueDate.toLocaleDateString('pt');

        res.setHeader('Content-Type', 'text/html');
        res.send(`
            <!DOCTYPE html>
            <html lang="pt">
            <head>
                <meta charset="UTF-8">
                <title>Fatura de Boleto - Veeluen Pay</title>
                <style>
                    body { font-family: 'Courier New', Courier, monospace; margin: 40px; color: #333; }
                    .invoice-box { max-width: 800px; margin: auto; padding: 30px; border: 1px solid #eee; box-shadow: 0 0 10px rgba(0, 0, 0, .15); font-size: 14px; line-height: 24px; }
                    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
                    .bank-logo { font-size: 24px; font-weight: bold; }
                    .bank-code { font-size: 20px; font-weight: bold; border-left: 2px solid #000; border-right: 2px solid #000; padding: 0 15px; }
                    .line-digit { font-size: 16px; font-weight: bold; }
                    .details-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                    .details-table td { border: 1px solid #000; padding: 8px; vertical-align: top; }
                    .label { font-size: 10px; text-transform: uppercase; font-weight: bold; display: block; }
                    .value { font-size: 13px; font-weight: bold; }
                    .barcode { text-align: center; margin-top: 40px; }
                    .barcode-lines { display: inline-block; background: #000; height: 60px; width: 80%; }
                </style>
            </head>
            <body>
                <div class="invoice-box">
                    <div class="header">
                        <span class="bank-logo">VeeluenPay</span>
                        <span class="bank-code">341-7</span>
                        <span class="line-digit">${payment.code}</span>
                    </div>
                    <table class="details-table">
                        <tr>
                            <td colspan="3">
                                <span class="label">BeneficiÃ¡rio</span>
                                <span class="value">Veeluen AI SoluÃ§Ãµes Ltda - CNPJ: 45.123.456/0001-89</span>
                            </td>
                            <td>
                                <span class="label">Vencimento</span>
                                <span class="value">${formattedDate}</span>
                            </td>
                        </tr>
                        <tr>
                            <td>
                                <span class="label">Data do Documento</span>
                                <span class="value">${new Date(payment.created_at || Date.now()).toLocaleDateString('pt')}</span>
                            </td>
                            <td>
                                <span class="label">NÂº Documento</span>
                                <span class="value">B-${payment.id}</span>
                            </td>
                            <td>
                                <span class="label">EspÃ©cie Doc.</span>
                                <span class="value">DM</span>
                            </td>
                            <td>
                                <span class="label">Valor Cobrado</span>
                                <span class="value">R$ ${payment.amount.toFixed(2).replace('.', ',')}</span>
                            </td>
                        </tr>
                        <tr>
                            <td colspan="3">
                                <span class="label">Pagador</span>
                                <span class="value">Cliente ${payment.contact_id.split('@')[0]}</span>
                            </td>
                            <td>
                                <span class="label">Status</span>
                                <span class="value" style="color: ${payment.status === 'PAID' ? 'green' : 'orange'}">${payment.status === 'PAID' ? 'PAGO' : 'AGUARDANDO PAGAMENTO'}</span>
                            </td>
                        </tr>
                    </table>
                    <div class="barcode">
                        <span class="label">Ficha de CompensaÃ§Ã£o - CÃ³digo de Barras</span>
                        <div class="barcode-lines"></div>
                        <p style="font-size: 11px; margin-top: 5px;">Pague em qualquer banco ou casa lotÃ©rica atÃ© o vencimento.</p>
                    </div>
                </div>
            </body>
            </html>
        `);
    } catch(err) {
        res.status(500).send('Erro ao abrir boleto.');
    }
});


// --- ROTAS ADMINISTRATIVAS ---
function isAdmin(req, res, next) {
    const clientId = getClientId(req);
    console.log(`[ADMIN CHECK] Verificando se ${clientId} Ã© admin...`);
    const user = db.prepare('SELECT role FROM users WHERE email = ?').get(clientId);
    if (user && user.role === 'admin') {
        console.log(`[ADMIN CHECK] Acesso concedido para ${clientId}`);
        next();
    } else {
        console.log(`[ADMIN CHECK] Acesso negado para ${clientId}. Role encontrada: ${user ? user.role : 'NENHUMA'}`);
        res.status(403).json({ error: 'Acesso negado: Somente administradores.' });
    }
}

// ROTA DE DEBUG - REMOVER EM PRODUÃ‡ÃƒO
app.get('/api/debug/state', (req, res) => {
    const clients = [];
    for (const [key, val] of whatsappClients.entries()) {
        clients.push({ clientId: key, status: val.status, hasQr: !!val.qr });
    }
    res.json({
        whatsappClients: clients,
        initQueue: initQueue,
        initializingClients: Array.from(initializingClients),
        isProcessingQueue: isProcessingQueue
    });
});

app.get('/api/debug/users', (req, res) => {
    const users = db.prepare('SELECT id, email, role, password FROM users').all();
    res.json(users);
});

app.get('/api/admin/users', isAdmin, (req, res) => {
    try {
        console.log('[ADMIN] Tentando buscar usuÃ¡rios do banco...');
        const users = db.prepare('SELECT * FROM users').all();
        
        // Para cada usuÃ¡rio, vamos ver o status do WhatsApp se estiver online
        const usersWithStatus = users.map(u => {
            const state = whatsappClients.get(u.email);
            return { 
                id: u.id,
                email: u.email,
                role: u.role || 'user',
                created_at: u.created_at || new Date().toISOString(),
                whatsappStatus: state ? state.status : 'OFFLINE' 
            };
        });
        console.log(`[ADMIN] Sucesso! Listando ${usersWithStatus.length} usuÃ¡rios.`);
        res.json(usersWithStatus);
    } catch (error) {
        console.error('[ADMIN ERROR] Falha crÃ­tica na consulta SQL:', error);
        res.status(500).json({ error: 'Erro ao listar usuÃ¡rios', details: error.message });
    }
});

app.post('/api/admin/users', isAdmin, (req, res) => {
    const { email, password, role } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email e senha sÃ£o obrigatÃ³rios' });
    
    try {
        const stmt = db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)');
        stmt.run(email, password, role || 'user');
        res.json({ status: 'ok', message: 'UsuÃ¡rio criado com sucesso' });
    } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
            return res.status(400).json({ error: 'Este email jÃ¡ estÃ¡ cadastrado.' });
        }
        res.status(500).json({ error: 'Erro ao criar usuÃ¡rio' });
    }
});

app.delete('/api/admin/users/:id', isAdmin, async (req, res) => {
    const { id } = req.params;
    const adminEmail = getClientId(req);

    try {
        // Busca o email do usuÃ¡rio antes de deletar para limpar a sessÃ£o
        const user = db.prepare('SELECT email FROM users WHERE id = ?').get(id);
        
        if (!user) {
            return res.status(404).json({ error: 'UsuÃ¡rio nÃ£o encontrado' });
        }

        if (user.email === 'admin@veeluen.ai' || user.email === adminEmail) {
            return res.status(403).json({ error: 'NÃ£o Ã© possÃ­vel excluir a prÃ³pria conta master.' });
        }

        console.log(`[ADMIN] Excluindo usuÃ¡rio: ${user.email}`);

        // 1. Tenta desconectar o WhatsApp se estiver ativo
        const state = whatsappClients.get(user.email);
        if (state && state.client) {
            try {
                await state.client.logout();
                await state.client.destroy();
                whatsappClients.delete(user.email);
            } catch (e) { console.error('Erro ao destruir client no delete:', e); }
        }

        // 2. Remove do banco de dados respeitando Foreign Keys (filhos antes dos pais)
        try { db.prepare('DELETE FROM messages WHERE client_id = ?').run(user.email); } catch(e){}
        try { db.prepare('DELETE FROM contacts WHERE client_id = ?').run(user.email); } catch(e){}
        try { db.prepare('DELETE FROM knowledge_base WHERE client_id = ?').run(user.email); } catch(e){}
        try { db.prepare('DELETE FROM agent_configs WHERE client_id = ?').run(user.email); } catch(e){}
        try { db.prepare('DELETE FROM users WHERE id = ?').run(id); } catch(e){}

        res.json({ status: 'ok', message: 'UsuÃ¡rio e dados removidos com sucesso' });
    } catch (error) {
        console.error('Erro ao excluir usuÃ¡rio:', error);
        res.status(500).json({ error: 'Erro interno ao excluir usuÃ¡rio' });
    }
});

// SERVIR FRONTEND EM PRODUÃ‡ÃƒO (RENDER)
app.use(express.static(path.join(__dirname, '../frontend/dist')));

app.use((req, res, next) => {
    // Se a rota nÃ£o comeÃ§ar com /api, serve o index.html do frontend
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, '../frontend/dist', 'index.html'), (err) => {
            if (err) {
                res.status(404).send('Frontend build not found or route not found');
            }
        });
    } else {
        next();
    }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`Backend rodando na porta ${PORT}`);
});

