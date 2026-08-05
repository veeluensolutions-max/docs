const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(__dirname, '..', 'database.sqlite');
const db = new Database(dbPath);

const info = db.prepare("PRAGMA table_info(contacts)").all();
console.log('Columns in contacts table:');
console.log(info.map(c => `${c.name} (${c.type})`));
db.close();
