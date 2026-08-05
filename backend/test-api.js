const http = require('http');
const fs = require('fs');

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/admin/users',
  method: 'GET',
  headers: {
    'x-client-id': 'admin@veeluen.ai'
  }
};

const req = http.request(options, res => {
  let body = '';
  res.on('data', d => { body += d; });
  res.on('end', () => {
    const out = `Status: ${res.statusCode}\nBody: ${body}\n`;
    fs.writeFileSync('api-debug.txt', out);
    console.log(out);
  });
});

req.on('error', e => {
  fs.writeFileSync('api-debug.txt', `Error: ${e.message}\n`);
  console.error(e);
});
req.end();
