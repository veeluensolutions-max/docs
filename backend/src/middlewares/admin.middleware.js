const logger = require('../utils/logger');

// Middleware para autorizar apenas usuários que tenham papel (role) administrativo.
const adminMiddleware = (req, res, next) => {
    logger.info(`[ADMIN CHECK] Verificando privilégios para o e-mail: ${req.clientId}`);
    
    if (req.user && req.user.role === 'admin') {
        logger.info(`[ADMIN CHECK] Acesso AUTORIZADO para: ${req.clientId}`);
        next();
    } else {
        const role = req.user ? req.user.role : 'NENHUMA';
        logger.warn(`[ADMIN CHECK] Acesso NEGADO para: ${req.clientId}. Papel encontrado: ${role}`);
        res.status(403).json({ error: 'Acesso negado: Somente administradores têm permissão para acessar esta tela.' });
    }
};

module.exports = adminMiddleware;
