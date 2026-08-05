const express = require('express');
const multer = require('multer');
const agentController = require('../controllers/agent.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(authMiddleware);

router.get('/config', agentController.getConfig);
router.post('/config', agentController.updateConfig);
router.post('/upload', upload.single('file'), agentController.uploadKnowledge);
router.post('/url', agentController.importUrl);
router.delete('/knowledge/:name', agentController.removeKnowledge);
router.get('/verify', agentController.verifyConnection);
router.get('/models', agentController.getModels);
router.post('/test', agentController.testAgent);
router.post('/reengage', agentController.reengage);

module.exports = router;
