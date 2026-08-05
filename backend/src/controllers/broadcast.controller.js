const whatsappService = require('../services/whatsapp.service');
const logger = require('../utils/logger');
const { MessageMedia } = require('whatsapp-web.js');

// active campaigns: clientId -> { numbers, message, delay, currentIndex, status, timeoutId, stats: { sent, failed } }
const activeCampaigns = new Map();

class BroadcastController {
    getStatus(req, res) {
        const campaign = activeCampaigns.get(req.clientId);
        if (!campaign) {
            return res.json({ active: false });
        }
        res.json({
            active: campaign.status === 'running',
            status: campaign.status,
            total: campaign.numbers.length,
            currentIndex: campaign.currentIndex,
            stats: campaign.stats
        });
    }

    async startBroadcast(req, res) {
        const { numbers, message, delay = 15, media } = req.body;
        const clientId = req.clientId;

        if (!numbers || !Array.isArray(numbers) || numbers.length === 0) {
            return res.status(400).json({ error: 'Lista de números inválida ou vazia.' });
        }
        if (!message || message.trim() === '') {
            return res.status(400).json({ error: 'Mensagem de disparo é obrigatória.' });
        }

        const clientState = whatsappService.getStatus(clientId);
        if (!clientState || clientState.status !== 'CONNECTED') {
            return res.status(503).json({ error: 'O WhatsApp precisa estar conectado para realizar disparos.' });
        }

        // Cancel previous campaign if it exists
        if (activeCampaigns.has(clientId)) {
            const oldCampaign = activeCampaigns.get(clientId);
            if (oldCampaign.timeoutId) clearTimeout(oldCampaign.timeoutId);
        }

        const campaign = {
            numbers,
            message,
            delay: Math.max(3, parseInt(delay)), // Minimum of 3s
            media,
            currentIndex: 0,
            status: 'running',
            timeoutId: null,
            stats: { sent: 0, failed: 0 }
        };

        activeCampaigns.set(clientId, campaign);
        res.json({ success: true, message: 'Disparos em massa iniciados em segundo plano.', total: numbers.length });

        // Run async loop
        runCampaignStep(clientId);
    }

    async cancelBroadcast(req, res) {
        const clientId = req.clientId;
        const campaign = activeCampaigns.get(clientId);

        if (!campaign) {
            return res.status(404).json({ error: 'Nenhum disparo em andamento para cancelar.' });
        }

        if (campaign.timeoutId) {
            clearTimeout(campaign.timeoutId);
        }
        campaign.status = 'cancelled';
        activeCampaigns.delete(clientId);

        if (global.io) {
            global.io.to(clientId).emit('broadcast_progress', {
                status: 'cancelled',
                stats: campaign.stats,
                currentIndex: campaign.currentIndex
            });
        }

        res.json({ success: true, message: 'Fila de disparos cancelada com sucesso.' });
    }
}

async function runCampaignStep(clientId) {
    const campaign = activeCampaigns.get(clientId);
    if (!campaign || campaign.status !== 'running') return;

    if (campaign.currentIndex >= campaign.numbers.length) {
        campaign.status = 'completed';
        if (global.io) {
            global.io.to(clientId).emit('broadcast_progress', {
                status: 'completed',
                stats: campaign.stats,
                currentIndex: campaign.currentIndex
            });
        }
        activeCampaigns.delete(clientId);
        return;
    }

    const rawNumber = campaign.numbers[campaign.currentIndex];
    
    // Format number
    let formattedTo = rawNumber.trim();
    const cleanPhone = formattedTo.replace(/\D/g, '');
    let finalPhone = cleanPhone;
    if (cleanPhone.length >= 10 && cleanPhone.length <= 11 && !cleanPhone.startsWith('55')) {
        finalPhone = '55' + cleanPhone;
    }
    formattedTo = formattedTo.includes('@') ? formattedTo : `${finalPhone}@c.us`;

    const clientState = whatsappService.getStatus(clientId);
    let success = false;
    let errorReason = null;

    if (clientState && clientState.status === 'CONNECTED') {
        try {
            logger.info(`[Broadcast] Resolvendo número ID para ${formattedTo}...`);
            const numberId = await clientState.client.getNumberId(formattedTo);
            if (numberId) {
                formattedTo = numberId._serialized;
                logger.info(`[Broadcast] Número ID resolvido com sucesso: ${formattedTo}`);
            } else {
                logger.warn(`[Broadcast] Número não registrado no WhatsApp: ${formattedTo}`);
                throw new Error('Número não registrado no WhatsApp');
            }

            // Obtém o chat para simular digitação humana (escrevendo...)
            const chat = await clientState.client.getChatById(formattedTo);

            if (campaign.media && campaign.media.data) {
                // --- Envio com mídia: envia o arquivo primeiro, depois o texto separado ---
                const mediaObj = new MessageMedia(
                    campaign.media.mimetype,
                    campaign.media.data,
                    campaign.media.filename
                );

                // Simula digitação antes do arquivo (delay curto, fixo)
                try { await chat.sendStateTyping(); } catch(e) {}
                const mediaTypingDelay = 1500 + Math.random() * 1000;
                await new Promise(res => setTimeout(res, mediaTypingDelay));

                await clientState.client.sendMessage(formattedTo, mediaObj, { caption: '' });
                try { await chat.clearState(); } catch(e) {}

                await whatsappService.saveMessage(
                    clientId,
                    formattedTo,
                    'agent',
                    `[Arquivo: ${campaign.media.filename}]`
                );

                // Se há mensagem de texto, envia separadamente com nova digitação
                if (campaign.message && campaign.message.trim()) {
                    // Pausa natural entre mídia e texto (700ms ~ 1.5s)
                    await new Promise(res => setTimeout(res, 700 + Math.random() * 800));

                    // Simula digitação proporcional ao tamanho da mensagem
                    try { await chat.sendStateTyping(); } catch(e) {}
                    const typingMs = Math.min(Math.max(campaign.message.length * 45, 1200), 8000) + Math.random() * 800;
                    await new Promise(res => setTimeout(res, typingMs));

                    await clientState.client.sendMessage(formattedTo, campaign.message);
                    try { await chat.clearState(); } catch(e) {}

                    await whatsappService.saveMessage(clientId, formattedTo, 'agent', campaign.message);
                    logger.info(`[Broadcast] ✅ Enviado para ${rawNumber}: mídia + texto`);
                } else {
                    logger.info(`[Broadcast] ✅ Enviado para ${rawNumber}: apenas mídia`);
                }

            } else {
                // --- Envio somente de texto com simulação de digitação humana ---
                try { await chat.sendStateTyping(); } catch(e) {}

                // Delay proporcional ao tamanho da mensagem (mínimo 1.2s, máximo 8s)
                const typingMs = Math.min(Math.max(campaign.message.length * 45, 1200), 8000) + Math.random() * 800;
                await new Promise(res => setTimeout(res, typingMs));

                await clientState.client.sendMessage(formattedTo, campaign.message);
                try { await chat.clearState(); } catch(e) {}

                await whatsappService.saveMessage(clientId, formattedTo, 'agent', campaign.message);
                logger.info(`[Broadcast] ✅ Enviado para ${rawNumber}: texto`);
            }

            campaign.stats.sent++;
            success = true;
        } catch (err) {
            logger.error(`[Broadcast] Erro ao enviar para ${rawNumber}:`, err);
            campaign.stats.failed++;
            errorReason = err.message || 'Erro de envio';
        }
    } else {
        campaign.status = 'error';
        errorReason = 'WhatsApp desconectado durante a campanha';
    }

    // Emit progress to active socket room
    if (global.io) {
        global.io.to(clientId).emit('broadcast_progress', {
            status: campaign.status,
            number: rawNumber,
            success,
            errorReason,
            currentIndex: campaign.currentIndex + 1,
            total: campaign.numbers.length,
            stats: campaign.stats
        });
    }

    if (campaign.status === 'running') {
        campaign.currentIndex++;
        campaign.timeoutId = setTimeout(() => {
            runCampaignStep(clientId);
        }, campaign.delay * 1000);
    } else {
        activeCampaigns.delete(clientId);
    }
}

module.exports = new BroadcastController();
