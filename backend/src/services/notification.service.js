const db = require('../database/db');
const logger = require('../utils/logger');

class NotificationService {
  async createNotification(clientId, { title, message, type, reference_id }) {
    try {
      if (!clientId) {
        logger.warn('[NotificationService] client_id está vazio, ignorando criação de notificação');
        return null;
      }

      const [id] = await db('notifications').insert({
        client_id: clientId,
        title,
        message,
        type,
        reference_id: reference_id ? String(reference_id) : null,
        is_read: 0,
        created_at: db.fn.now()
      });
      
      const inserted = await db('notifications').where({ id }).first();
      
      if (global.io) {
        logger.info(`[Notification] Emitindo notificação em tempo real para: ${clientId}`);
        global.io.to(clientId).emit('notification', inserted);
      }
      return inserted;
    } catch (err) {
      logger.error('[NotificationService] Erro ao criar notificação:', err);
      return null;
    }
  }
}

module.exports = new NotificationService();
