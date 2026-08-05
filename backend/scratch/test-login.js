const authService = require('../src/services/auth.service');

async function run() {
  try {
    const result = await authService.login('admin@veeluen.ai', 'admin123');
    console.log('Login successful:', result);
  } catch (err) {
    console.error('Login failed:', err.message);
  }
}

run();
