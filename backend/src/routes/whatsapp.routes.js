const express = require('express');
const whatsappController = require('../controllers/whatsapp.controller');
const whatsappMessageController = require('../controllers/whatsappMessage.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/status', whatsappController.getStatus);
router.get('/qr', whatsappController.getQrCode);
router.post('/logout', whatsappController.logout);

// New endpoints
router.post('/send', whatsappMessageController.sendMessage);
router.post('/webhook', whatsappMessageController.webhook);

module.exports = router;
