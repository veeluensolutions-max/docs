// src/routes/contact.routes.js
const express = require('express');
const contactController = require('../controllers/contact.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authMiddleware);

router.get('/', contactController.list);
router.get('/:id', contactController.get);
router.post('/', contactController.create);
router.put('/:id', contactController.update);
router.delete('/:id', contactController.remove);

module.exports = router;
