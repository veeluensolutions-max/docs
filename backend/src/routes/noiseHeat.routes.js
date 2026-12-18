// backend/src/routes/noiseHeat.routes.js
const express = require('express');
const noiseHeatController = require('../controllers/noiseHeat.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/companies', noiseHeatController.listCompanies);
router.put('/companies/:id', noiseHeatController.updateCompany);
router.post('/simulate', noiseHeatController.simulate);
router.get('/budgets', noiseHeatController.listBudgets);
router.post('/budgets', noiseHeatController.createBudget);
router.get('/budgets/:id', noiseHeatController.getBudget);
router.post('/budgets/:id/evidences', noiseHeatController.addEvidence);

module.exports = router;
