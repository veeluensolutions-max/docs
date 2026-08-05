const db = require('../src/database/db');
const bcrypt = require('bcryptjs');

(async () => {
  const email = 'admin@veeluen.ai';
  const existing = await db('users').where({ email }).first();
  if (existing) {
    console.log('Admin user already exists');
    process.exit(0);
  }
  const password = 'admin123'; // Change as needed
  const hashed = await bcrypt.hash(password, 10);
  await db('users').insert({ email, password: hashed, role: 'admin' });
  console.log('Admin user created with email:', email);
  process.exit(0);
})();
