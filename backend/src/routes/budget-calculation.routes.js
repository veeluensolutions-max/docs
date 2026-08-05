const express = require('express');
const budgetCalculationController = require('../controllers/budget-calculation.controller');
const authMiddleware = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authMiddleware);

router.get('/', budgetCalculationController.list);
router.get('/:id', budgetCalculationController.get);
router.post('/', budgetCalculationController.create);
router.put('/:id', budgetCalculationController.update);
router.delete('/:id', budgetCalculationController.remove);

module.exports = router;
