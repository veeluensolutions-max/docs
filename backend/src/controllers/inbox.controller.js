const db = require('../database/db');
const logger = require('../utils/logger');
const whatsappService = require('../services/whatsapp.service');
const { GoogleGenerativeAI } = require('@google/generative-ai');

class InboxController {
    async getContacts(req, res) {
        try {
            const contacts = await db('contacts').where({ client_id: req.clientId }).orderBy('last_update', 'desc');
            res.json(contacts);
        } catch (error) {
            logger.error('Erro buscar contatos:', error);
            res.status(500).json({ error: 'Erro ao buscar contatos' });
        }
    }

    async getMessages(req, res) {
        const { contactId } = req.params;
        try {
            const messages = await db('messages').where({ client_id: req.clientId, contact_id: contactId }).orderBy('timestamp', 'asc');
            res.json(messages);
        } catch (error) {
            logger.error('Erro buscar mensagens:', error);
            res.status(500).json({ error: 'Erro ao buscar histórico' });
        }
    }

    async togglePause(req, res) {
        const { contactId, isPaused } = req.body;
        try {
            await db('contacts').where({ client_id: req.clientId, contact_id: contactId })
                .update({ is_paused: isPaused ? 1 : 0, needs_attention: 0 });
            res.json({ status: 'ok', is_paused: isPaused });
        } catch (error) {
            logger.error('Erro pausar contato:', error);
            res.status(500).json({ error: 'Erro ao pausar contato' });
        }
    }

    async updateStatus(req, res) {
        const { contactId, status } = req.body;
        try {
            await db('contacts').where({ client_id: req.clientId, contact_id: contactId }).update({ status });
            res.json({ status: 'ok' });
        } catch (error) {
            logger.error('Erro ao atualizar status:', error);
            res.status(500).json({ error: 'Erro ao atualizar status' });
        }
    }

    async createMock(req, res) {
        let clientId = req.clientId;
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
            const existing = await db('contacts').where({ client_id: clientId, contact_id: safeContactId }).first();
            
            if (existing) {
                await db('contacts').where({ client_id: clientId, contact_id: safeContactId })
                    .update({
                        name: safeName, status: safeStatus, interest: safeInterest,
                        estimated_value: safeValue, is_paused: 1,
                        last_message: 'Estou pronto para fechar o negócio!',
                        last_update: db.fn.now()
                    });
            } else {
                await db('contacts').insert({
                    client_id: clientId, contact_id: safeContactId, name: safeName, status: safeStatus,
                    interest: safeInterest, estimated_value: safeValue, is_paused: 1,
                    last_message: 'Estou pronto para fechar o negócio!', last_update: db.fn.now()
                });
            }

            await db('messages').where({ client_id: clientId, contact_id: safeContactId }).del();

            await whatsappService.saveMessage(clientId, safeContactId, 'user', `Olá, tenho interesse em ${safeInterest}.`, safeName);
            await whatsappService.saveMessage(clientId, safeContactId, 'agent', `Perfeito! O valor estimado para o projeto é de R$ ${safeValue}.`, safeName);
            await whatsappService.saveMessage(clientId, safeContactId, 'user', `Estou pronto para fechar o negócio!`, safeName);

            res.json({ status: 'ok' });
        } catch (error) {
            logger.error('Erro criar mock:', error);
            res.status(500).json({ error: 'Erro ao criar contato mock' });
        }
    }

    async sendManual(req, res) {
        const { contactId, text } = req.body;
        const state = whatsappService.getStatus(req.clientId);

        if (!state || state.status !== 'CONNECTED') {
            return res.status(400).json({ error: 'WhatsApp não conectado' });
        }

        try {
            await state.client.sendMessage(contactId, text);
            await whatsappService.saveMessage(req.clientId, contactId, 'agent', text);
            res.json({ status: 'ok' });
        } catch (error) {
            logger.error('Erro enviar mensagem manual:', error);
            res.status(500).json({ error: 'Falha ao enviar mensagem' });
        }
    }

    async getSummary(req, res) {
        const { contactId } = req.params;
        try {
            const messages = await db('messages').where({ client_id: req.clientId, contact_id: contactId }).orderBy('timestamp', 'asc');
            
            if (!messages || messages.length === 0) {
                return res.json({ summary: "Nenhuma mensagem trocada ainda para ser resumida." });
            }

            const formattedHistory = messages.map(m => `${m.sender === 'user' ? 'Cliente' : 'IA'}: ${m.text}`).join('\n');
            
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
            
            const prompt = `Abaixo está o histórico completo de uma negociação no WhatsApp entre um Cliente e um Agente IA de Vendas.
Faça um resumo executivo ultra focado em tópicos diretos para o Atendente Humano que vai assumir o chat agora.

Formato OBRIGATÓRIO de saída:
🎯 **Interesse Principal**: [O que o cliente quer ou busca]
🔥 **Estágio do Funil**: [Descreva se está frio, tirando dúvidas, ou quente para fechar]
⚠️ **Dúvidas ou Objeções**: [Quais entraves ou perguntas ficaram no ar]
💡 **Ação Recomendada**: [O que o atendente humano deve responder ou fazer agora]

Histórico da Conversa:
${formattedHistory}`;

            const result = await model.generateContent(prompt);
            const summaryText = result.response.text();
            
            res.json({ summary: summaryText });
        } catch (error) {
            logger.error(`[${req.clientId}] Erro resumir conversa:`, error);
            res.status(500).json({ error: 'Erro ao gerar o resumo inteligente.' });
        }
    }
}

module.exports = new InboxController();
