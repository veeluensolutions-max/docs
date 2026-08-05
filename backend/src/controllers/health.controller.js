// src/controllers/health.controller.js
const logger = require('../utils/logger');
const db = require('../database/db');

class HealthController {
  async getHealth(req, res) {
    try {
      // simple DB ping
      await db.raw('SELECT 1');
      return res.json({ status: 'OK', uptime: process.uptime(), db: 'connected' });
    } catch (err) {
      logger.error('[Health] DB ping failed:', err);
      return res.status(500).json({ status: 'ERROR', error: 'Database connection failed' });
    }
  }
}

module.exports = new HealthController();
