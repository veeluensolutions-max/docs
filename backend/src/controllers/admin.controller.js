const db = require('../database/db');
const logger = require('../utils/logger');
const whatsappService = require('../services/whatsapp.service');
const bcrypt = require('bcryptjs');

class AdminController {
    // Lista todos os usuários cadastrados e anexa seus respectivos status de WhatsApp
    async getUsers(req, res) {
        try {
            logger.info('[ADMIN] Tentando buscar usuários do banco...');
            const users = await db('users').select('id', 'email', 'role');
            
            // Mapeia e junta o estado em tempo real da conexão de bot do WhatsApp
            const usersWithStatus = users.map(u => {
                const state = whatsappService.getStatus(u.email);
                return { 
                    id: u.id,
                    email: u.email,
                    role: u.role || 'user',
                    created_at: new Date().toISOString(),
                    whatsappStatus: state ? state.status : 'OFFLINE' 
                };
            });
            
            logger.info(`[ADMIN] Sucesso! Listando ${usersWithStatus.length} usuários.`);
            res.json(usersWithStatus);
        } catch (error) {
            logger.error('[ADMIN ERROR] Falha crítica ao buscar usuários:', error);
            res.status(500).json({ error: 'Erro ao listar usuários', details: error.message });
        }
    }

    // Cria um novo inquilino / usuário com senha segura criptografada em bcrypt
    async createUser(req, res) {
        const { email, password, role } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email e senha são obrigatórios' });
        }
        
        try {
            // Verifica se o usuário já existe
            const existingUser = await db('users').where({ email }).first();
            if (existingUser) {
                return res.status(400).json({ error: 'Este email já está cadastrado.' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            
            await db('users').insert({
                email,
                password: hashedPassword,
                role: role || 'user'
            });
            
            logger.info(`[ADMIN] Novo usuário criado com sucesso: ${email} (${role || 'user'})`);
            res.json({ status: 'ok', message: 'Usuário criado com sucesso' });
        } catch (error) {
            logger.error('[ADMIN ERROR] Erro ao criar usuário:', error);
            res.status(500).json({ error: 'Erro interno ao criar usuário' });
        }
    }

    // Remove inquilino e todo o seu histórico/sessão de WhatsApp em transação atômica
    async deleteUser(req, res) {
        const { id } = req.params;
        const adminEmail = req.clientId;

        try {
            // Busca o email do usuário antes de deletar
            const user = await db('users').where({ id }).first();
            
            if (!user) {
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }

            // Impede auto-exclusão e exclusão da conta master principal
            if (user.email === 'admin@veeluen.ai' || user.email === adminEmail) {
                return res.status(403).json({ error: 'Não é possível excluir a própria conta master.' });
            }

            logger.info(`[ADMIN] Iniciando deleção total para o inquilino: ${user.email}`);

            // 1. Tenta desconectar e destruir a sessão do WhatsApp se estiver ativa
            try {
                const state = whatsappService.getStatus(user.email);
                if (state) {
                    logger.info(`[ADMIN] Desconectando e encerrando WhatsApp de ${user.email}...`);
                    await whatsappService.logout(user.email);
                }
            } catch (wsErr) {
                logger.error(`[ADMIN] Erro ao desligar instância do WhatsApp de ${user.email}:`, wsErr);
            }

            // 2. Remove todos os dados vinculados nas tabelas em transação segura
            await db.transaction(async trx => {
                logger.info(`[ADMIN] Apagando tabelas filhas para ${user.email}...`);
                await trx('messages').where({ client_id: user.email }).del();
                await trx('contacts').where({ client_id: user.email }).del();
                await trx('knowledge_base').where({ client_id: user.email }).del();
                await trx('agent_configs').where({ client_id: user.email }).del();
                
                logger.info(`[ADMIN] Apagando usuário ${user.email} da tabela principal...`);
                await trx('users').where({ id }).del();
            });

            logger.info(`[ADMIN] Usuário ${user.email} e todos os seus dados foram apagados.`);
            res.json({ status: 'ok', message: 'Usuário e dados removidos com sucesso' });
        } catch (error) {
            logger.error('[ADMIN ERROR] Erro ao excluir usuário:', error);
            res.status(500).json({ error: 'Erro interno ao excluir usuário' });
        }
    }
}

module.exports = new AdminController();
