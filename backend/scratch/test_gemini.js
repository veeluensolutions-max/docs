const { GoogleGenerativeAI } = require("@google/generative-ai");

async function test() {
    // Chave inserida manualmente para eliminar erro de carregamento do .env
    const key = "AIzaSyBnEOB3E2JNL3u1Z6nxA1F8KMQfYvIqnLs";
    console.log("Testando chave diretamente no código...");
    
    try {
        const genAI = new GoogleGenerativeAI(key);
        // Testando o modelo solicitado
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        console.log("Enviando pergunta para gemini-2.5-flash...");
        const result = await model.generateContent("Olá, responda apenas 'CONECTADO' se estiver funcionando.");
        const response = await result.response;
        console.log("RESPOSTA DO GOOGLE:", response.text());
        console.log("✅ SUCESSO! O modelo 2.5 Flash está ativo.");
    } catch (error) {
        console.error("❌ ERRO NA API:");
        console.error("Mensagem:", error.message);
        console.error("Status:", error.status || "N/A");
    }
}

test();
