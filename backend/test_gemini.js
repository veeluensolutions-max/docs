const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
require("dotenv").config();

async function run() {
    const apiKey = process.env.GEMINI_API_KEY || "AIzaSyBnEOB3E2JNL3u1Z6nxA1F8KMQfYvIqnLs";
    console.log("Chave de API do Gemini sendo testada:", apiKey.substring(0, 10) + "...");
    
    const results = [];
    results.push(`Testando com a chave: ${apiKey.substring(0, 10)}...`);

    const modelsToTest = [
        "gemini-2.5-flash",
        "gemini-2.0-flash-latest",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-3-flash-preview",
        "gemini-3.5-flash-preview"
    ];

    const genAI = new GoogleGenerativeAI(apiKey);

    for (const modelName of modelsToTest) {
        console.log(`Testando modelo ${modelName}...`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("ping");
            const response = await result.response;
            const text = response.text();
            console.log(`✅ Sucesso com ${modelName}: ${text.trim()}`);
            results.push(`✅ ${modelName}: SUCESSO (Resposta: "${text.trim()}")`);
        } catch (error) {
            console.error(`❌ Erro com ${modelName}:`, error.message);
            results.push(`❌ ${modelName}: ERRO - ${error.message}`);
        }
    }

    fs.writeFileSync("gemini_test_result.log", results.join("\n"));
    console.log("\nResultados salvos em 'gemini_test_result.log'.");
}

run();
