const db = require('./db');

try {
    console.log('[ADMIN] Tentando buscar usuários do banco...');
    const users = db.prepare('SELECT * FROM users').all();
    
    const whatsappClients = new Map();
    
    // Para cada usuário, vamos ver o status do WhatsApp se estiver online
    const usersWithStatus = users.map(u => {
        const state = whatsappClients.get(u.email);
        return { 
            id: u.id,
            email: u.email,
            role: u.role || 'user',
            created_at: u.created_at || new Date().toISOString(),
            whatsappStatus: state ? state.status : 'OFFLINE' 
        };
    });
    console.log(`[ADMIN] Sucesso! Listando ${usersWithStatus.length} usuários.`);
    console.log(usersWithStatus);
} catch (error) {
    console.error('[ADMIN ERROR] Falha crítica na consulta SQL:', error);
}
