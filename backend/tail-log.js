const fs = require('fs');
const logContent = fs.readFileSync('logs/error.log', 'utf8');
const lines = logContent.split('\n');
const lastLines = lines.slice(-50);
console.log(lastLines.join('\n'));
