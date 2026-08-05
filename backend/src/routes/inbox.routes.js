const express = require('express');
const inboxController = require('../controllers/inbox.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/contacts', inboxController.getContacts);
router.get('/messages/:contactId', inboxController.getMessages);
router.post('/toggle-pause', inboxController.togglePause);
router.post('/status', inboxController.updateStatus);
router.post('/create-mock', inboxController.createMock);
router.post('/send-manual', inboxController.sendManual);
router.get('/summary/:contactId', inboxController.getSummary);

module.exports = router;
