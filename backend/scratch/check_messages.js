const db = require('../db');
try {
    const messages = db.prepare("SELECT * FROM messages ORDER BY timestamp DESC LIMIT 10").all();
    console.log("LAST 10 MESSAGES:");
    console.log(JSON.stringify(messages, null, 2));
} catch (err) {
    console.error("Error reading database:", err);
}
process.exit(0);
