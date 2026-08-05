const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new Database(dbPath);

try {
    const info = db.prepare("UPDATE users SET password = 'admin123' WHERE email = 'admin@veeluen.ai'").run();
    console.log("Password reset for admin. Changes:", info.changes);
    
    // As a bonus, let's fix the admin/users error if there is any issue with roles
    db.prepare("UPDATE users SET role = 'admin' WHERE email = 'admin@veeluen.ai'").run();
} catch (e) {
    console.error("Error:", e.message);
}
