const whatsappService = require('../services/whatsapp.service');
const logger = require('../utils/logger');

class WhatsAppController {
    getStatus(req, res) {
        const state = whatsappService.getStatus(req.clientId);
        logger.info(`[API] Status ${req.clientId}: ${state ? state.status : 'NOT_FOUND'}`);

        if (!state) {
            whatsappService.initWhatsAppClient(req.clientId);
            return res.json({ status: 'STARTING' });
        }
        
        res.json({ status: state.status });
    }

    getQrCode(req, res) {
        let state = whatsappService.getStatus(req.clientId);
        // If no client exists, start initialization
        if (!state) {
            whatsappService.initWhatsAppClient(req.clientId);
            return res.status(202).json({ message: 'Initializing WhatsApp client, QR code will be generated shortly.' });
        }
        // If QR is ready, return it
        if (state.status === 'QR_READY' && state.qr) {
            return res.json({ qr: state.qr });
        }
        // Otherwise, inform client to wait
        return res.status(404).json({ message: 'QR Code not available yet', status: state.status });
    }

    async logout(req, res) {
        const success = await whatsappService.logout(req.clientId);
        if (success) {
            res.json({ success: true });
        } else {
            res.status(404).json({ message: 'Nenhuma conexão ativa encontrada' });
        }
    }
}

module.exports = new WhatsAppController();
