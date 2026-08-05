const db = require('../database/db');
const logger = require('../utils/logger');

class NotificationController {
  async list(req, res) {
    try {
      const notifications = await db('notifications')
        .where({ client_id: req.clientId })
        .orderBy('created_at', 'desc')
        .limit(50);
        
      return res.json(notifications);
    } catch (err) {
      logger.error('[NotificationController] List error:', err);
      return res.status(500).json({ error: 'Erro ao buscar notificações.' });
    }
  }

  async markAsRead(req, res) {
    const { id } = req.params;
    try {
      const affected = await db('notifications')
        .where({ id, client_id: req.clientId })
        .update({ is_read: 1 });
        
      if (!affected) {
        return res.status(404).json({ error: 'Notificação não encontrada.' });
      }
      
      const updated = await db('notifications').where({ id }).first();
      return res.json(updated);
    } catch (err) {
      logger.error('[NotificationController] markAsRead error:', err);
      return res.status(500).json({ error: 'Erro ao marcar notificação como lida.' });
    }
  }

  async markAllAsRead(req, res) {
    try {
      await db('notifications')
        .where({ client_id: req.clientId, is_read: 0 })
        .update({ is_read: 1 });
        
      return res.json({ success: true, message: 'Todas as notificações foram marcadas como lidas.' });
    } catch (err) {
      logger.error('[NotificationController] markAllAsRead error:', err);
      return res.status(500).json({ error: 'Erro ao marcar todas as notificações como lidas.' });
    }
  }
}

module.exports = new NotificationController();
