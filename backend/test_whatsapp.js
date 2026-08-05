const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

console.log('Iniciando teste do WhatsApp...');

const client = new Client({
    authStrategy: new LocalAuth({ clientId: 'test-client' }),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

client.on('qr', (qr) => {
    console.log('QR Code recebido!');
    qrcode.generate(qr, {small: true});
});

client.on('ready', () => {
    console.log('WhatsApp pronto!');
});

client.on('auth_failure', msg => {
    console.error('Falha na autenticação:', msg);
});

client.initialize().catch(err => {
    console.error('Erro ao inicializar:', err);
});
