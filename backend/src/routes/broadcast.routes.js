const express = require('express');
const broadcastController = require('../controllers/broadcast.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/status', broadcastController.getStatus);
router.post('/send', broadcastController.startBroadcast);
router.post('/cancel', broadcastController.cancelBroadcast);

module.exports = router;
