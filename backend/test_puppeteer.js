const puppeteer = require('puppeteer');

(async () => {
  try {
    console.log('Tentando iniciar o Puppeteer...');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    console.log('Puppeteer iniciado com sucesso!');
    await browser.close();
    console.log('Puppeteer fechado com sucesso.');
  } catch (err) {
    console.error('Erro ao iniciar Puppeteer:', err);
  }
})();
