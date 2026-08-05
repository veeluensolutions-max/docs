const agentService = require('../services/agent.service');
const logger = require('../utils/logger');
const pdfParse = require('pdf-parse');

class AgentController {
    async getConfig(req, res) {
        try {
            const config = await agentService.getConfig(req.clientId);
            res.json(config);
        } catch (error) {
            logger.error('Erro getConfig:', error);
            res.status(500).json({ error: 'Erro ao buscar configuração' });
        }
    }

    async updateConfig(req, res) {
        try {
            const updated = await agentService.updateConfig(req.clientId, req.body);
            res.json(updated);
        } catch (error) {
            logger.error('Erro updateConfig:', error);
            res.status(500).json({ error: 'Erro ao atualizar configuração' });
        }
    }

    async uploadKnowledge(req, res) {
        if (!req.file) {
            return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
        }
        try {
            if (req.file.mimetype === 'application/pdf') {
                const data = await pdfParse(req.file.buffer);
                await agentService.addConhecimento(req.clientId, req.file.originalname, data.text);
            } else {
                const text = req.file.buffer.toString('utf-8');
                await agentService.addConhecimento(req.clientId, req.file.originalname, text);
            }
            res.json({ status: 'ok', name: req.file.originalname });
        } catch (error) {
            logger.error(`[${req.clientId}] Erro upload:`, error);
            res.status(500).json({ error: 'Falha ao processar o arquivo.' });
        }
    }

    async importUrl(req, res) {
        const { url } = req.body;
        if (!url) return res.status(400).json({ error: 'URL é obrigatória' });

        try {
            const response = await fetch(url);
            const html = await response.text();
            
            const text = html
                .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, "")
                .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gim, "")
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            await agentService.addConhecimento(req.clientId, url, text);
            res.json({ status: 'ok', name: url });
        } catch (error) {
            logger.error(`[${req.clientId}] Erro ao importar site:`, error);
            res.status(500).json({ error: 'Falha ao ler o site.' });
        }
    }

    async removeKnowledge(req, res) {
        const { name } = req.params;
        try {
            await agentService.removeConhecimento(req.clientId, name);
            res.json({ status: 'ok' });
        } catch (error) {
            logger.error(`[${req.clientId}] Erro remover conhecimento:`, error);
            res.status(500).json({ error: 'Falha ao remover arquivo.' });
        }
    }

    async verifyConnection(req, res) {
        const result = await agentService.testConnection();
        res.json(result);
    }

    async getModels(req, res) {
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) return res.status(400).json({ error: 'API Key não configurada no .env' });
        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
            const data = await response.json();
            res.json(data);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async testAgent(req, res) {
        const clientId = req.clientId;
        const { message, sessionId, reset } = req.body;
        
        if (reset) {
            try {
                await db('messages').where({ client_id: clientId, contact_id: sessionId }).del();
            } catch(e) {}
            return res.json({ status: 'ok', message: 'Memória resetada' });
        }
        
        const whatsappService = require('../services/whatsapp.service');
        await whatsappService.saveMessage(clientId, sessionId, 'user', message, 'Test User');
        
        const sensitiveKeywords = /(reclam|ruim|pior|problema|erro|caro|desconto|negoci|concorrente|compar|decis|contrato|fechar|proposta|dono|gerente|cancel)/i;
        const isSensitive = message && sensitiveKeywords.test(message);
        const budgetUsed = isSensitive ? 512 : 0;

        const reply = await agentService.processMessage(clientId, sessionId, message);
        await whatsappService.saveMessage(clientId, sessionId, 'agent', reply);
        
        res.json({ 
            reply, 
            budgetUsed, 
            chars: reply ? reply.length : 0,
            intentType: isSensitive ? 'Negociação/Crítica' : 'Direta/Básica'
        });
    }

    async reengage(req, res) {
        const clientId = req.clientId;
        const { contactId, promptGoal } = req.body;
        if (!contactId) return res.status(400).json({ error: 'contactId obrigatório' });

        const instructionPrompt = `[DIRETRIZ DE DISPARO ATIVO / REENGAJAMENTO]: O cliente parou de interagir ou a conversa esfriou. Analise a memória recente acima. Escreva uma ÚNICA mensagem curta, cativante e extremamente natural (estilo WhatsApp) para reabrir o diálogo baseada no assunto em que pararam.
Embutir este objetivo/isca: "${promptGoal || 'Oferecer condição especial para fechar hoje'}".
NÃO use saudações formais longas. Retorne apenas o texto da abordagem sugerida.`;

        try {
            const reply = await agentService.processMessage(clientId, contactId, instructionPrompt);
            res.json({ reply });
        } catch (error) {
            logger.error(`[${clientId}] Erro no reengajamento:`, error);
            res.status(500).json({ error: 'Erro ao processar isca de reengajamento' });
        }
    }
}

module.exports = new AgentController();
