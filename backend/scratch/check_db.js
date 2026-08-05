const db = require('../db');
try {
    const tableInfo = db.prepare("PRAGMA table_info(contacts);").all();
    console.log("SCHEMA:", tableInfo);
    
    // Test the insert statement directly
    const stmt = db.prepare(`
        INSERT INTO contacts (client_id, contact_id, name, status, interest, estimated_value, is_paused, last_message, last_update)
        VALUES ('admin@veeluen.ai', 'test_mock@c.us', 'Test Name', 'Qualificado', 'Test Interest', 1000, 1, 'Last message', CURRENT_TIMESTAMP)
        ON CONFLICT(client_id, contact_id) DO UPDATE SET
            name = excluded.name,
            status = excluded.status,
            interest = excluded.interest,
            estimated_value = excluded.estimated_value,
            is_paused = 1,
            last_message = excluded.last_message,
            last_update = CURRENT_TIMESTAMP
    `);
    stmt.run();
    console.log("TEST INSERT SUCCESSFUL!");
} catch (err) {
    console.error("TEST INSERT FAILED:", err);
}
process.exit(0);
