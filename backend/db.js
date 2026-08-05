const Database = require('better-sqlite3');
const path = require('path');

// Conecta ao banco de dados (cria o arquivo se não existir)
const dataDir = process.env.DATA_DIR || __dirname;
const dbPath = path.resolve(dataDir, 'database.sqlite');
const db = new Database(dbPath);

// Cria as tabelas se elas não existirem
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        role TEXT DEFAULT 'user', -- 'admin' ou 'user'
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS agent_configs (
        client_id TEXT PRIMARY KEY,
        nome TEXT,
        marca TEXT,
        produto TEXT,
        objetivo TEXT,
        estilo TEXT,
        roteiro TEXT,
        outros TEXT,
        avatar TEXT,
        voz TEXT
    );

    CREATE TABLE IF NOT EXISTS knowledge_base (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        nome_arquivo TEXT NOT NULL,
        texto TEXT NOT NULL,
        FOREIGN KEY (client_id) REFERENCES agent_configs(client_id)
    );

    CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        name TEXT,
        last_message TEXT,
        last_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_paused INTEGER DEFAULT 0,
        interest TEXT DEFAULT '',
        estimated_value REAL DEFAULT 0,
        UNIQUE(client_id, contact_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        sender TEXT NOT NULL, -- 'user' ou 'agent'
        text TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT
    );

    CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL,
        status TEXT DEFAULT 'PENDING',
        code TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
`);

try {
    db.exec("ALTER TABLE agent_configs ADD COLUMN avatar TEXT;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE agent_configs ADD COLUMN voz TEXT;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE contacts ADD COLUMN is_paused INTEGER DEFAULT 0;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE contacts ADD COLUMN status TEXT DEFAULT 'Novo';");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE contacts ADD COLUMN needs_attention INTEGER DEFAULT 0;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE contacts ADD COLUMN interest TEXT DEFAULT '';");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE contacts ADD COLUMN estimated_value REAL DEFAULT 0;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE agent_configs ADD COLUMN is_active INTEGER DEFAULT 1;");
} catch (e) { /* Coluna já existe */ }

try {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';");
} catch (e) {}

try {
    db.exec("ALTER TABLE users ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP;");
} catch (e) {}

try {
    db.exec("ALTER TABLE agent_configs ADD COLUMN instagram_token TEXT;");
} catch (e) {}

try {
    db.exec("ALTER TABLE agent_configs ADD COLUMN instagram_id TEXT;");
} catch (e) {}

// Verifica se existe o admin, se não, cria para manter o estado
const admin = db.prepare('SELECT * FROM users WHERE email = ?').get('admin@veeluen.ai');
if (!admin) {
    db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)').run('admin@veeluen.ai', 'admin123', 'admin');
    
    db.prepare(`
        INSERT INTO agent_configs (client_id, nome, marca, produto, objetivo, estilo, roteiro, outros, avatar, voz)
        VALUES (@client_id, @nome, @marca, @produto, @objetivo, @estilo, @roteiro, @outros, @avatar, @voz)
    `).run({
        client_id: 'admin@veeluen.ai',
        nome: "Charles",
        marca: "Veeluen",
        produto: "Serviços Ambientais",
        objetivo: "Triagem de clientes",
        estilo: "Profissional e Amigável",
        roteiro: "",
        outros: "",
        avatar: null,
        voz: "Padrão"
    });
}

module.exports = db;
