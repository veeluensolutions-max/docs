const db = require('../database/db');
const bcrypt = require('bcryptjs');

class AuthService {
    async register(email, password) {
        // Verifica se usuário existe
        const existingUser = await db('users').where({ email }).first();
        if (existingUser) {
            throw new Error('Email já cadastrado');
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        
        const [id] = await db('users').insert({
            email,
            password: hashedPassword,
            role: 'user'
        }).returning('id');

        return { id, email };
    }

    async login(email, password) {
        const user = await db('users').where({ email }).first();
        if (!user) {
            throw new Error('Credenciais inválidas');
        }

        // Verifica se a senha armazenada é hash ou texto puro (legado)
        let isMatch = false;
        if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
            isMatch = await bcrypt.compare(password, user.password);
        } else {
            // Compara texto puro e converte para hash para os próximos logins (migração transparente)
            isMatch = password === user.password;
            if (isMatch) {
                const hashedPassword = await bcrypt.hash(password, 10);
                await db('users').where({ email }).update({ password: hashedPassword });
            }
        }

        if (!isMatch) {
            throw new Error('Credenciais inválidas');
        }

        return { email: user.email, role: user.role };
    }

    async changePassword(email, newPassword) {
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const result = await db('users').where({ email }).update({ password: hashedPassword });
        
        if (result === 0) {
            throw new Error('Usuário não encontrado');
        }
        return true;
    }
}

module.exports = new AuthService();
