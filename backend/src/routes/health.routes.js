// src/routes/health.routes.js
const express = require('express');
const healthController = require('../controllers/health.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authMiddleware);
router.get('/', healthController.getHealth);

module.exports = router;
