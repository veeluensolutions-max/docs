const db = require('./db');

try {
    const users = db.prepare('SELECT * FROM users').all();
    console.log('Users found:', users.length);
    console.log(users);
} catch (e) {
    console.error('Error fetching users:', e.message);
}
