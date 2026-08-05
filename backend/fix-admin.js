const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

try {
    const dbPath = path.resolve(__dirname, 'database.sqlite');
    const db = new Database(dbPath);
    let log = '';

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get('admin@veeluen.ai');
    if (user) {
        log += 'User exists. Resetting password...\n';
        const info = db.prepare("UPDATE users SET password = 'admin123', role = 'admin' WHERE email = 'admin@veeluen.ai'").run();
        log += 'Changes: ' + info.changes + '\n';
    } else {
        log += 'User does not exist. Creating...\n';
        db.prepare("INSERT INTO users (email, password, role) VALUES (?, ?, ?)").run('admin@veeluen.ai', 'admin123', 'admin');
        log += 'User created.\n';
    }

    fs.writeFileSync(path.resolve(__dirname, 'admin-fix.log'), log);
} catch (e) {
    fs.writeFileSync(path.resolve(__dirname, 'admin-fix.log'), 'Error: ' + e.message);
}
