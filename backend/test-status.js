const fetch = require('node-fetch');

async function test() {
    const email = "teste@teste.com"; // New user email

    console.log(`Buscando status para ${email}...`);
    const res = await fetch('http://localhost:3001/api/status', {
        headers: { 'x-client-id': email }
    });
    const data = await res.json();
    console.log("Status Response:", data);

    console.log("Aguardando 10 segundos...");
    await new Promise(r => setTimeout(r, 10000));

    console.log(`Buscando estado interno do servidor...`);
    const stateRes = await fetch('http://localhost:3001/api/debug/state');
    const stateData = await stateRes.json();
    console.log("Debug State:", JSON.stringify(stateData, null, 2));
}

test().catch(console.error);
