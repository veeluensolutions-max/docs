const express = require('express');
const systemController = require('../controllers/system.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/settings', systemController.getSettings);
router.post('/settings', systemController.updateSettings);
router.get('/stats', systemController.getStats);

module.exports = router;
