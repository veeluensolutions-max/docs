const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new Database(dbPath, { readonly: true });

try {
    const users = db.prepare('SELECT id, email, password, role FROM users').all();
    console.log(JSON.stringify(users, null, 2));
} catch (err) {
    console.error('Error:', err.message);
} finally {
    db.close();
}
