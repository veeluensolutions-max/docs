const authService = require('../services/auth.service');
const logger = require('../utils/logger');

class AuthController {
    async register(req, res) {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'Email e senha obrigatórios' });
        
        try {
            const user = await authService.register(email, password);
            res.json({ status: 'ok', email: user.email });
        } catch (error) {
            if (error.message === 'Email já cadastrado') {
                return res.status(400).json({ error: error.message });
            }
            logger.error('Erro no registro:', error);
            res.status(500).json({ error: 'Erro interno no servidor' });
        }
    }

    async login(req, res) {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'Email e senha obrigatórios' });

        try {
            const user = await authService.login(email, password);
            res.json({ status: 'ok', email: user.email, role: user.role });
        } catch (error) {
            if (error.message === 'Credenciais inválidas') {
                return res.status(401).json({ error: error.message });
            }
            logger.error('Erro no login:', error);
            res.status(500).json({ error: 'Erro interno no servidor' });
        }
    }

    async changePassword(req, res) {
        const clientId = req.clientId; // Vem do authMiddleware
        const { newPassword } = req.body;
        
        if (!newPassword) return res.status(400).json({ error: 'Nova senha é obrigatória' });
        
        try {
            await authService.changePassword(clientId, newPassword);
            res.json({ status: 'ok', message: 'Senha atualizada com sucesso' });
        } catch (error) {
            if (error.message === 'Usuário não encontrado') {
                return res.status(404).json({ error: error.message });
            }
            logger.error('Erro ao atualizar senha:', error);
            res.status(500).json({ error: 'Erro ao atualizar senha' });
        }
    }
}

module.exports = new AuthController();
