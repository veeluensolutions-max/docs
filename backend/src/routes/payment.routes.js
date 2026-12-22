// src/routes/payment.routes.js
const express = require('express');
const paymentController = require('../controllers/payment.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const rateLimiter = require('../middlewares/rateLimiter');

const router = express.Router();
router.use(authMiddleware);
router.use(rateLimiter);

router.post('/', paymentController.create);
router.get('/:id', paymentController.get);
router.get('/', paymentController.listByClient);
router.patch('/:id/pay', paymentController.markAsPaid);

module.exports = router;
