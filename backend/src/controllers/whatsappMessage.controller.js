const whatsappService = require('../services/whatsapp.service');
const logger = require('../utils/logger');

class WhatsAppMessageController {
    /**
     * Send a WhatsApp message to a given number.
     * Expected body: { to: string, text: string }
     */
    async sendMessage(req, res) {
        const { to, text } = req.body;
        if (!to || !text) {
            return res.status(400).json({ error: 'Parâmetros "to" e "text" são obrigatórios.' });
        }
        const clientState = whatsappService.getStatus(req.clientId);
        if (!clientState || clientState.status !== 'CONNECTED') {
            return res.status(503).json({ error: 'Cliente WhatsApp não está conectado.' });
        }
        
        let formattedTo = to;
        if (!formattedTo.includes('@')) {
            const cleanPhone = formattedTo.replace(/\D/g, '');
            const finalPhone = cleanPhone.length === 11 && !cleanPhone.startsWith('55') ? '55' + cleanPhone : cleanPhone;
            formattedTo = `${finalPhone}@c.us`;
        }

        try {
            await clientState.client.sendMessage(formattedTo, text);
            logger.info(`[API] Mensagem enviada para ${formattedTo} (client ${req.clientId})`);
            // opcional: salvar no DB como mensagem enviada
            await whatsappService.saveMessage(req.clientId, formattedTo, 'agent', text);
            return res.json({ success: true, to: formattedTo, text });
        } catch (err) {
            logger.error(`[API] Falha ao enviar mensagem para ${to}:`, err);
            return res.status(500).json({ error: 'Erro ao enviar mensagem.' });
        }
    }

    /**
     * Endpoint para receber webhook de eventos externos (ex.: integração com outras plataformas).
     * Por enquanto apenas registra o payload e devolve 200 OK.
     */
    async webhook(req, res) {
        logger.info(`[API] Recebido webhook WhatsApp (client ${req.clientId}):`, req.body);
        // Implementar lógica conforme necessidade futura.
        return res.json({ received: true });
    }
}

module.exports = new WhatsAppMessageController();
