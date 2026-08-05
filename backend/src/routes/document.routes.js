// src/routes/document.routes.js
const express = require('express');
const documentController = require('../controllers/document.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

// Public endpoints (no auth required)
router.get('/public/:token', documentController.getPublic);
router.post('/public/:token/sign', documentController.signPublic);
router.get('/public/:token/pdf', documentController.pdfPublic);
router.get('/public/:token/render', documentController.renderPublic);
router.get('/public/:token/messages', documentController.getMessagesPublic);
router.post('/public/:token/messages', documentController.createMessagePublic);

router.use(authMiddleware);

router.get('/', documentController.list);
router.get('/:id', documentController.get);
router.get('/:id/pdf', documentController.pdf);
router.get('/:id/render', documentController.render);
router.get('/:id/messages', documentController.getMessages);
router.post('/:id/messages', documentController.createMessage);
router.post('/:id/ai-helper', documentController.aiHelper);
router.post('/:id/send-whatsapp', documentController.sendWhatsApp);
router.post('/', documentController.create);
router.put('/:id', documentController.update);
router.delete('/:id', documentController.remove);

module.exports = router;
