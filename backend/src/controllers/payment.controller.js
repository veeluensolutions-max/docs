// src/controllers/payment.controller.js
const db = require('../database/db');
const logger = require('../utils/logger');

class PaymentController {
  async create(req, res) {
    const { type, amount, contact_id } = req.body;
    if (!type || !amount || !contact_id) {
      return res.status(400).json({ error: 'Campos "type", "amount" e "contact_id" são obrigatórios.' });
    }
    try {
      const [inserted] = await db('payments')
        .insert({
          client_id: req.clientId,
          contact_id,
          type,
          amount,
          status: 'PENDING',
          created_at: db.fn.now()
        })
        .returning('*');
      return res.status(201).json(inserted);
    } catch (err) {
      logger.error('[Payment] Create error:', err);
      return res.status(500).json({ error: 'Erro ao criar pagamento.' });
    }
  }

  async get(req, res) {
    const { id } = req.params;
    try {
      const payment = await db('payments')
        .where({ client_id: req.clientId, id })
        .first();
      if (!payment) return res.status(404).json({ error: 'Pagamento não encontrado.' });
      return res.json(payment);
    } catch (err) {
      logger.error('[Payment] Get error:', err);
      return res.status(500).json({ error: 'Erro ao buscar pagamento.' });
    }
  }

  async listByClient(req, res) {
    try {
      const payments = await db('payments')
        .where({ client_id: req.clientId })
        .orderBy('created_at', 'desc');
      return res.json(payments);
    } catch (err) {
      logger.error('[Payment] List error:', err);
      return res.status(500).json({ error: 'Erro ao listar pagamentos.' });
    }
  }

  async markAsPaid(req, res) {
    const { id } = req.params;
    try {
      const updated = await db('payments')
        .where({ id, client_id: req.clientId })
        .update({ status: 'PAID' });
      if (!updated) return res.status(404).json({ error: 'Pagamento não encontrado.' });
      const payment = await db('payments').where({ id }).first();
      return res.json(payment);
    } catch (err) {
      logger.error('[Payment] markAsPaid error:', err);
      return res.status(500).json({ error: 'Erro ao confirmar pagamento.' });
    }
  }
}

module.exports = new PaymentController();
