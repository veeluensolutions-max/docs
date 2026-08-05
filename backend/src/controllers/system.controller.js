const db = require('../database/db');
const logger = require('../utils/logger');

class SystemController {
    async getSettings(req, res) {
        try {
            const rows = await db('system_settings').select('*');
            const settings = {};
            rows.forEach(row => settings[row.key] = row.value);
            res.json(settings);
        } catch (err) {
            logger.error('Erro getSettings:', err);
            res.status(500).json({ error: err.message });
        }
    }

    async updateSettings(req, res) {
        const settings = req.body;
        try {
            for (const [key, value] of Object.entries(settings)) {
                const existing = await db('system_settings').where({ key }).first();
                if (existing) {
                    await db('system_settings').where({ key }).update({ value });
                } else {
                    await db('system_settings').insert({ key, value });
                }
            }
            res.json({ success: true });
        } catch (err) {
            logger.error('Erro updateSettings:', err);
            res.status(500).json({ error: err.message });
        }
    }

    async getStatsData(clientId) {
        const totalContactsObj = await db('contacts').count('* as count').where({ client_id: clientId }).first();
        const totalContacts = totalContactsObj ? totalContactsObj.count : 0;
        
        const activeConversationsObj = await db('messages')
            .countDistinct('contact_id as count')
            .where({ client_id: clientId })
            .andWhere('timestamp', '>', db.raw("datetime('now', '-1 day')"))
            .first();
        const activeConversations = activeConversationsObj ? activeConversationsObj.count : 0;
        
        const totalRequestsObj = await db('messages')
            .count('* as count')
            .where({ client_id: clientId, sender: 'user' })
            .first();
        const totalRequests = totalRequestsObj ? totalRequestsObj.count : 0;
        
        const weeklyActivity = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            const countObj = await db('messages')
                .count('* as count')
                .where({ client_id: clientId })
                .andWhere(db.raw('date(timestamp)'), dateStr)
                .first();
            weeklyActivity.push(countObj ? countObj.count : 0);
        }

        return {
            totalContacts,
            activeConversations,
            requests: totalRequests,
            weeklyActivity
        };
    }

    async getStats(req, res) {
        try {
            const stats = await this.getStatsData(req.clientId);
            res.json(stats);
        } catch (error) {
            logger.error('Erro ao buscar estatísticas:', error);
            res.status(500).json({ error: 'Erro interno ao processar estatísticas' });
        }
    }
}

module.exports = new SystemController();
