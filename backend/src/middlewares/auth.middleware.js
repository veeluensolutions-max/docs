const db = require('../database/db');
const logger = require('../utils/logger');

// O Frontend atualmente envia o x-client-id nos headers.
// Este middleware verifica se esse client_id existe no banco.
const authMiddleware = async (req, res, next) => {
    const clientId = req.headers['x-client-id'];
    
    if (!clientId) {
        return res.status(401).json({ error: 'x-client-id header is missing' });
    }

    try {
        const user = await db('users').where({ email: clientId }).first();
        
        if (!user && clientId !== 'default_user') {
            // Verifica também na agent_configs caso seja apenas um id de cliente.
            const config = await db('agent_configs').where({ client_id: clientId }).first();
            if (!config) {
                 return res.status(401).json({ error: 'Unauthorized: Client not found' });
            }
        }
        
        req.clientId = clientId;
        req.user = user;
        next();
    } catch (error) {
        logger.error('Error in auth middleware:', error);
        res.status(500).json({ error: 'Internal Server Error during authentication' });
    }
};

module.exports = authMiddleware;
