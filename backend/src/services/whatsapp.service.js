const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const googleTTS = require('google-tts-api');
const path = require('path');
const fs = require('fs');
const { execSync, spawnSync } = require('child_process');
const db = require('../database/db');
const logger = require('../utils/logger');
const agentService = require('./agent.service');

const whatsappClients = new Map();
const messageQueues = new Map();
const initializingClients = new Set();
const reconnectAttempts = new Map(); // Rastreia tentativas de reconexão por clientId
const MAX_RECONNECT_ATTEMPTS = 5;   // Limite máximo de reconexões automáticas
const initQueue = [];
let isProcessingQueue = false;

class WhatsAppService {
    getChromePath() {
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

    async saveMessage(clientId, contactId, sender, text, name = null) {
        try {
            await db('messages').insert({ client_id: clientId, contact_id: contactId, sender, text });
            
            const existing = await db('contacts').where({ client_id: clientId, contact_id: contactId }).first();
            if (existing) {
                await db('contacts').where({ client_id: clientId, contact_id: contactId })
                    .update({ last_message: text, last_update: db.fn.now(), name: name || existing.name });
            } else {
                await db('contacts').insert({
                    client_id: clientId, contact_id: contactId, name: name || 'Desconhecido', last_message: text, last_update: db.fn.now()
                });
                
                // Criar notificação de novo contato
                try {
                    const notificationService = require('./notification.service');
                    await notificationService.createNotification(clientId, {
                        title: 'Novo Cliente Cadastrado',
                        message: `Cliente ${name || 'Desconhecido'} (${contactId.split('@')[0]}) iniciou contato.`,
                        type: 'new_contact',
                        reference_id: contactId
                    });
                } catch (notifErr) {
                    logger.error('[WhatsAppService] Erro ao criar notificação de contato:', notifErr);
                }
            }
            if (global.io) global.io.to(clientId).emit('new_message', { contactId, sender, text, name: name || (existing ? existing.name : 'Desconhecido') });
        } catch (error) {
            logger.error('Erro ao salvar mensagem no banco:', error);
        }
    }

    async transcribeAudio(mediaData, mimeType) {
        try {
            const { GoogleGenerativeAI } = require('@google/generative-ai');
            const apiKey = process.env.GEMINI_API_KEY || "AIzaSyBnEOB3E2JNL3u1Z6nxA1F8KMQfYvIqnLs";
            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
            
            const prompt = "Por favor, transcreva o Ã¡udio a seguir com exatidÃ£o. NÃ£o adicione comentÃ¡rios, apenas o texto transcrito.";
            const audioPart = {
                inlineData: {
                    data: mediaData,
                    mimeType: mimeType
                }
            };
            
            const result = await model.generateContent([prompt, audioPart]);
            const response = await result.response;
            return response.text().trim();
        } catch (error) {
            logger.error('Erro na transcriÃ§Ã£o de Ã¡udio:', error);
            return null;
        }
    }

    initWhatsAppClient(clientId, isReconnect = false) {
        if (whatsappClients.has(clientId) || initializingClients.has(clientId)) return;

        // Verifica limite de tentativas de reconexão
        if (isReconnect) {
            const attempts = (reconnectAttempts.get(clientId) || 0) + 1;
            reconnectAttempts.set(clientId, attempts);
            if (attempts > MAX_RECONNECT_ATTEMPTS) {
                logger.error(`[${clientId}] Limite de ${MAX_RECONNECT_ATTEMPTS} reconexões atingido. Abortando reconexão automática. Faça logout e escaneie o QR novamente.`);
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'ERROR', qr: null, error: 'Reconexão falhou repetidamente. Faça logout e escaneie o QR novamente.' });
                this.notifyStatusChange(clientId, 'ERROR');
                return;
            }
            logger.warn(`[${clientId}] Tentativa de reconexão ${attempts}/${MAX_RECONNECT_ATTEMPTS}...`);
        } else {
            // Reset do contador ao iniciar manualmente
            reconnectAttempts.delete(clientId);
        }

        logger.info(`[${clientId}] Adicionado à fila de inicialização.`);
        initQueue.push(clientId);
        this.processInitQueue();
    }

    async processInitQueue() {
        if (isProcessingQueue || initQueue.length === 0) return;
        isProcessingQueue = true;
        
        const clientId = initQueue.shift();
        initializingClients.add(clientId);

        try {
            logger.info(`[${clientId}] Iniciando processamento da instância...`);
            const sanitizedClientId = clientId.replace(/[^a-zA-Z0-9_-]/g, '_');
            const dataPath = path.join(process.env.DATA_DIR || './', '.wwebjs_auth');
            const sessionPath = path.join(dataPath, `session-${sanitizedClientId}`);

            // PASSO 1: Matar qualquer processo Chrome/Chromium travado ANTES de tentar inicializar
            // Usa -EncodedCommand (Base64 UTF-16LE) para evitar problemas de encoding com paths não-ASCII
            // (ex: C:\Users\USUÁRIO) que causam falhas no PowerShell quando passados via -Command.
            logger.info(`[${clientId}] Encerrando processos Chrome órfãos antes de inicializar (sessão: ${sanitizedClientId})...`);
            try {
                const psScript = [
                    `Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe' or Name = 'chromium.exe'"`,
                    `| Where-Object { $_.CommandLine -like '*wwebjs_auth*' -and $_.CommandLine -like '*session-${sanitizedClientId}*' }`,
                    `| ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`
                ].join(' ');
                const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
                spawnSync('powershell', ['-EncodedCommand', encoded], { stdio: 'ignore', timeout: 10000 });
                // Aguarda o SO liberar os recursos de arquivo
                await new Promise(res => setTimeout(res, 2000));
            } catch (killErr) {
                logger.warn(`[${clientId}] Aviso ao encerrar Chrome: ${killErr.message}`);
            }

            // PASSO 2: Remover lock files de sessão travada
            const lockFiles = [
                path.join(sessionPath, 'lockfile'),
                path.join(sessionPath, 'SingletonLock'),
                path.join(sessionPath, 'Default', 'Lockfile'),
                path.join(sessionPath, 'Default', 'SingletonLock'),
                path.join(sessionPath, 'Default', 'lockfile')
            ];

            lockFiles.forEach(f => {
                if (fs.existsSync(f)) {
                    try {
                        fs.rmSync(f, { force: true });
                        logger.info(`[${clientId}] Lock file removido: ${path.basename(f)}`);
                    } catch (e) {
                        logger.warn(`[${clientId}] Não foi possível remover lock file ${path.basename(f)}: ${e.message}`);
                    }
                }
            });

            const puppeteerOptions = {
                headless: true,
                protocolTimeout: 120000,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
            };
            const chromePath = this.getChromePath();
            if (chromePath) puppeteerOptions.executablePath = chromePath;

            const client = new Client({
                authStrategy: new LocalAuth({ clientId: sanitizedClientId, dataPath: dataPath }),
                authTimeoutMs: 300000,
                qrMaxRetries: 30,
                webVersionCache: {
                    type: 'remote',
                    remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
                },
                puppeteer: puppeteerOptions
            });

            whatsappClients.set(clientId, { client, status: 'STARTING', qr: null });
            this.notifyStatusChange(clientId, 'STARTING');
            const state = whatsappClients.get(clientId);

            client.on('qr', (qr) => {
                logger.info(`[${clientId}] QR Code pronto.`);
                state.qr = qr;
                state.status = 'QR_READY';
                initializingClients.delete(clientId);
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'QR_READY', qr });
                this.notifyStatusChange(clientId, 'QR_READY');
            });

            client.on('ready', async () => {
                logger.info(`[${clientId}] Conectado!`);
                state.status = 'CONNECTED';
                state.qr = null;
                reconnectAttempts.delete(clientId);
                initializingClients.delete(clientId);
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'CONNECTED', qr: null });
                this.notifyStatusChange(clientId, 'CONNECTED');

                // Criar notificação de conexão
                try {
                    const notificationService = require('./notification.service');
                    await notificationService.createNotification(clientId, {
                        title: 'WhatsApp Conectado',
                        message: 'O WhatsApp foi conectado com sucesso e está pronto.',
                        type: 'whatsapp_status'
                    });
                } catch (notifErr) {
                    logger.error('[WhatsAppService] Erro ao criar notificação de conexão:', notifErr);
                }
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
                            const transcript = await this.transcribeAudio(media.data, media.mimetype);
                            if (transcript) {
                                textToSave = `ðŸŽ™ï¸  [Ã udio Transcrito]: ${transcript}`;
                            } else {
                                textToSave = "ðŸŽ™ï¸  [Ã udio Recebido - Falha na transcriÃ§Ã£o]";
                            }
                        } else if (media && media.mimetype.startsWith('image/')) {
                            mediaPart = { inlineData: { data: media.data, mimeType: media.mimetype } };
                            textToSave = "ðŸ“· [Imagem Recebida] " + msg.body;
                        }
                    } catch (err) {
                        logger.error('Erro ao processar media do WhatsApp:', err);
                    }
                }

                await this.saveMessage(clientId, msg.from, 'user', textToSave, contactName);

                const contactState = await db('contacts').where({ client_id: clientId, contact_id: msg.from }).first();
                if (contactState && contactState.is_paused === 1) return;

                const agentConfig = await agentService.getConfig(clientId);
                if (agentConfig.is_active === 0) return;

                const queueKey = `${clientId}_${msg.from}`;
                if (!messageQueues.has(queueKey)) {
                    messageQueues.set(queueKey, { messages: [], mediaParts: [], timer: null, chat: await msg.getChat() });
                }

                const queue = messageQueues.get(queueKey);
                queue.messages.push(textToSave);
                if (mediaPart) queue.mediaParts.push(mediaPart);

                if (queue.timer) clearTimeout(queue.timer);
                queue.timer = setTimeout(async () => {
                    messageQueues.delete(queueKey);
                    const chat = queue.chat;
                    if (chat?.sendSeen) try { await chat.sendSeen(); } catch(e) {}

                    const combinedText = queue.messages.join('\n');
                    const collectedMedia = queue.mediaParts; 
                    
                    if (chat?.sendStateTyping) try { await chat.sendStateTyping(); } catch(e) {}

                    try {
                        const reply = await agentService.processMessage(clientId, msg.from, combinedText, collectedMedia);
                        
                        const replyChunks = [];
                        const regex = /\[AUDIO\]([\s\S]*?)\[\/AUDIO\]/gi;
                        let lastIndex = 0;
                        let match;
                        
                        while ((match = regex.exec(reply)) !== null) {
                            if (match.index > lastIndex) {
                                const textChunk = reply.slice(lastIndex, match.index).trim();
                                if (textChunk) {
                                    replyChunks.push(...textChunk.split('\n').map(c => c.trim()).filter(c => c));
                                }
                            }
                            replyChunks.push({ type: 'audio', text: match[1].trim() });
                            lastIndex = regex.lastIndex;
                        }
                        if (lastIndex < reply.length) {
                            const textChunk = reply.slice(lastIndex).trim();
                            if (textChunk) {
                                replyChunks.push(...textChunk.split('\n').map(c => c.trim()).filter(c => c));
                            }
                        }
                        
                        for (let i = 0; i < replyChunks.length; i++) {
                            const item = replyChunks[i];
                            
                            if (typeof item === 'string') {
                                const chunk = item;
                                if (chat?.sendStateTyping) try { await chat.sendStateTyping(); } catch(e) {}
                                await new Promise(res => setTimeout(res, 2000));
                                
                                await client.sendMessage(msg.from, chunk);
                                if (chat?.clearState) try { await chat.clearState(); } catch(e) {}
                                await this.saveMessage(clientId, msg.from, 'agent', chunk);
                            } else if (item.type === 'audio') {
                                if (chat?.sendStateRecording) try { await chat.sendStateRecording(); } catch(e) {}
                                const recordingTime = Math.min(Math.max(item.text.length * 80, 2000), 12000) + (Math.random() * 1000);
                                await new Promise(res => setTimeout(res, recordingTime));
                                
                                try {
                                    const results = await googleTTS.getAllAudioBase64(item.text, { lang: 'pt', slow: false });
                                    const audioBuffers = results.map(res => Buffer.from(res.base64, 'base64'));
                                    const finalBuffer = Buffer.concat(audioBuffers);
                                    const audioBase64 = finalBuffer.toString('base64');
                                    
                                    const media = new MessageMedia('audio/mp3', audioBase64, 'voice.mp3');
                                    await client.sendMessage(msg.from, media, { sendAudioAsVoice: true });
                                    if (chat?.clearState) try { await chat.clearState(); } catch(e) {}
                                    await this.saveMessage(clientId, msg.from, 'agent', `ðŸŽ™ï¸  [Ã udio Enviado]: ${item.text}`);
                                } catch (ttsErr) {
                                    logger.error('Erro no TTS:', ttsErr);
                                    await client.sendMessage(msg.from, item.text);
                                    await this.saveMessage(clientId, msg.from, 'agent', item.text);
                                }
                            }
                        }
                    } catch (error) {
                        logger.error(`[${clientId}] Erro IA:`, error);
                    }
                }, 4500);
            });

            client.on('auth_failure', async () => {
                logger.error(`[${clientId}] Falha de autenticaÃ§Ã£o.`);
                whatsappClients.delete(clientId);
                initializingClients.delete(clientId);
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'DISCONNECTED', qr: null });
                this.notifyStatusChange(clientId, 'DISCONNECTED');

                // Criar notificação de falha de autenticação
                try {
                    const notificationService = require('./notification.service');
                    await notificationService.createNotification(clientId, {
                        title: 'Falha de Conexão WhatsApp',
                        message: 'Falha na autenticação do WhatsApp. Por favor, escaneie o QR Code novamente.',
                        type: 'whatsapp_status'
                    });
                } catch (notifErr) {
                    logger.error('[WhatsAppService] Erro ao criar notificação de falha de auth:', notifErr);
                }
            });

            client.on('disconnected', async (reason) => {
                logger.warn(`[${clientId}] Desconectado: ${reason}`);
                whatsappClients.delete(clientId);
                initializingClients.delete(clientId);
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'DISCONNECTED', qr: null });
                this.notifyStatusChange(clientId, 'DISCONNECTED');

                // Criar notificação de desconexão
                try {
                    const notificationService = require('./notification.service');
                    await notificationService.createNotification(clientId, {
                        title: 'WhatsApp Desconectado',
                        message: `O WhatsApp foi desconectado (Motivo: ${reason || 'desconhecido'}).`,
                        type: 'whatsapp_status'
                    });
                } catch (notifErr) {
                    logger.error('[WhatsAppService] Erro ao criar notificação de desconexão:', notifErr);
                }

                const attempts = reconnectAttempts.get(clientId) || 0;
                const backoffMs = Math.min(10000 * Math.pow(2, attempts), 160000);
                logger.info(`[${clientId}] Reagendando reconexão em ${backoffMs / 1000}s (tentativa ${attempts + 1}/${MAX_RECONNECT_ATTEMPTS})...`);
                setTimeout(() => this.initWhatsAppClient(clientId, true), backoffMs);
            });

            await client.initialize();
            
        } catch (error) {
            logger.error(`[${clientId}] Falha crítica:`, error);

            if (error.message && error.message.includes('browser is already running')) {
                logger.warn(`[${clientId}] Detectada trava irrecuperável. Limpando sessão para forçar novo QR Code...`);
                try {
                    const sanitizedClientId = clientId.replace(/[^a-zA-Z0-9_-]/g, '_');
                    const sessionPath = path.join(process.env.DATA_DIR || './', '.wwebjs_auth', `session-${sanitizedClientId}`);
                    const locks = [
                        path.join(sessionPath, 'lockfile'),
                        path.join(sessionPath, 'SingletonLock'),
                        path.join(sessionPath, 'Default', 'Lockfile'),
                        path.join(sessionPath, 'Default', 'SingletonLock'),
                        path.join(sessionPath, 'Default', 'lockfile')
                    ];
                    locks.forEach(f => { try { fs.rmSync(f, { force: true }); } catch(e) {} });
                    logger.info(`[${clientId}] Lock files limpos. Sessão preservada.`);
                } catch(e) {
                    logger.error(`[${clientId}] Falha ao limpar lock files:`, e);
                }
                if (global.io) global.io.to(clientId).emit('whatsapp_status', { status: 'ERROR', qr: null, error: 'Falha de inicialização. Tente fazer logout e escanear o QR novamente.' });
                this.notifyStatusChange(clientId, 'ERROR');
            }

            initializingClients.delete(clientId);
            whatsappClients.delete(clientId);
        } finally {
            isProcessingQueue = false;
            this.processInitQueue();
        }
    }

    getStatus(clientId) {
        return whatsappClients.get(clientId);
    }
    
    async logout(clientId) {
        const state = whatsappClients.get(clientId);
        if (state) {
            try {
                await state.client.logout();
                await state.client.destroy();
            } catch (err) {
                try { await state.client.destroy(); } catch(e) {}
            }
            whatsappClients.delete(clientId);
            
            try {
                await db('messages').where({ client_id: clientId }).del();
                await db('contacts').where({ client_id: clientId }).del();
            } catch(e) { logger.error('Erro ao limpar historico db', e); }
            
            setTimeout(() => this.initWhatsAppClient(clientId), 2000);
            this.notifyStatusChange(clientId, 'DISCONNECTED');
            return true;
        }
        return false;
    }

    notifyStatusChange(clientId, status) {
        if (global.io) {
            logger.info(`[WhatsAppService] Emitindo whatsapp_status_change global: ${clientId} -> ${status}`);
            global.io.emit('whatsapp_status_change', { clientId, status });
        }
    }
}

module.exports = new WhatsAppService();

