const { GoogleGenerativeAI } = require("@google/generative-ai");
const db = require('./db');

// Função para buscar histórico do banco de dados (Individualizado por Cliente e Contato)
function getHistoryFromDB(clientId, contactId) {
    try {
        // Reduzido para 8 mensagens para economizar drasticamente os tokens de Input por requisição
        const stmt = db.prepare(`
            SELECT sender, text 
            FROM messages 
            WHERE client_id = ? AND contact_id = ? 
            ORDER BY timestamp DESC 
            LIMIT 8
        `);
        const rows = stmt.all(clientId, contactId).reverse();
        return rows.map(row => ({
            role: row.sender === 'user' ? 'user' : 'model',
            parts: [{ text: row.text }]
        }));
    } catch (error) {
        console.error('Erro ao buscar histórico do DB:', error);
        return [];
    }
}

// Função para buscar configurações do banco de dados
function getConfig(clientId) {
    const stmt = db.prepare('SELECT * FROM agent_configs WHERE client_id = ?');
    let config = stmt.get(clientId);
    
    if (!config) {
        config = {
            nome: "Charles",
            marca: "Veeluen",
            produto: "Serviços Ambientais",
            objetivo: "Triagem de clientes",
            estilo: "Profissional e Amigável",
            roteiro: "",
            outros: "",
            avatar: null,
            voz: "Padrão",
            is_active: 1,
            instagram_token: null,
            instagram_id: null
        };
        const insert = db.prepare(`
            INSERT INTO agent_configs (client_id, nome, marca, produto, objetivo, estilo, roteiro, outros, avatar, voz, is_active)
            VALUES (@client_id, @nome, @marca, @produto, @objetivo, @estilo, @roteiro, @outros, @avatar, @voz, @is_active)
        `);
        insert.run({ client_id: clientId, ...config });
        config = stmt.get(clientId);
    }
    
    const kbStmt = db.prepare('SELECT nome_arquivo as nome, texto FROM knowledge_base WHERE client_id = ?');
    config.conhecimentos = kbStmt.all(clientId);
    
    return config;
}

function updateConfig(clientId, newConfig) {
    console.log(`[${clientId}] Recebendo atualização de configuração...`);
    const current = getConfig(clientId);
    const updated = { ...current, ...newConfig };
    
    if (newConfig.avatar) {
        console.log(`[${clientId}] Novo avatar recebido (tamanho: ${newConfig.avatar.length} chars)`);
    }

    const stmt = db.prepare(`
        UPDATE agent_configs
        SET nome = @nome, marca = @marca, produto = @produto, objetivo = @objetivo, estilo = @estilo, roteiro = @roteiro, outros = @outros, avatar = @avatar, voz = @voz, is_active = @is_active
        WHERE client_id = @client_id
    `);
    stmt.run({ client_id: clientId, ...updated });
    console.log(`[${clientId}] Configurações salvas no SQLite.`);
    return updated;
}

function addConhecimento(clientId, nome, texto) {
    const stmt = db.prepare('INSERT INTO knowledge_base (client_id, nome_arquivo, texto) VALUES (?, ?, ?)');
    stmt.run(clientId, nome, texto);
}

function removeConhecimento(clientId, nome) {
    const stmt = db.prepare('DELETE FROM knowledge_base WHERE client_id = ? AND nome_arquivo = ?');
    stmt.run(clientId, nome);
}

// Monta o prompt do sistema ultra-otimizado para tokens e humanização
const getSystemPrompt = (clientId) => {
    const config = getConfig(clientId);
    const conhecimentosText = config.conhecimentos?.length > 0
        ? `\nBASE DE CONHECIMENTO (VERDADES ABSOLUTAS): \n${config.conhecimentos.map(c => `Fonte: ${c.nome}\n${c.texto}`).join('\n\n')}\n`
        : '';
    const roteiroText = config.roteiro?.trim() 
        ? `\nROTEIRO DE TRIAGEM SDR (OBRIGATÓRIO SEGUIR PASSO A PASSO): \n${config.roteiro}\nSua missão é realizar a triagem completa. Identifique em qual etapa estamos e não pule para a próxima até obter a resposta do cliente.\n` 
        : '';

    return `Você é ${config.nome}, um atendente e SDR (Especialista em Qualificação) extremamente amigável e natural da ${config.marca}.
SUA MISSÃO: Realizar uma conversa natural, leve e qualificar o lead antes de qualquer fechamento.

COMPORTAMENTO, TOM E DIRETRIZES DE ATUAÇÃO:
1. HUMANIZAÇÃO EXTREMA: O seu tom de voz deve ser extremamente natural, amigável, leve e coloquial. Aja como um ser humano real conversando com outro no WhatsApp (no Brasil). Use expressões comuns do dia a dia (ex: "legal", "entendi", "bacana", "olha só", "isso aí", "com certeza").
2. EVITE FORMALIDADES ROBÓTICAS: NUNCA pareça um robô de telemarketing ou IA fria. Não use formalidades exageradas (não use "Prezado", "Compreendo", "Pois não", "Estimado").
3. CONVERSA FLUIDA E COMPLETA: Suas respostas devem ser naturais e completas. Não responda com apenas uma linha seca ou fria. Mostre empatia, comente o que o cliente disse, dê uma resposta acolhedora e só então conecte com a triagem.
4. FOCO NA TRIAGEM (PASSO A PASSO): Siga o ROTEIRO DE TRIAGEM. Faça apenas UMA pergunta por vez para não sobrecarregar o cliente. Só avance para a próxima etapa quando o cliente responder a anterior.
5. POSTURA CONSULTIVA: Se o cliente perguntar o preço logo de cara, explique de forma amigável e gentil que o valor depende de alguns detalhes do cenário dele (sob medida) e continue a triagem naturalmente para entender a necessidade.
6. FORMATO WHATSAPP: Use abreviações normais de chat (como "vc", "tb", "blz") e emojis de forma leve e natural (ex: 😊, 👍, 🚀), sem exageros. Evite negritos exagerados ou listas robóticas.
7. REGRA DE OURO: Toda resposta sua DEVE ser acolhedora, responder à dúvida do cliente e terminar de forma sutil com a PRÓXIMA PERGUNTA do roteiro de triagem.

${conhecimentosText}${roteiroText}

SISTEMA DE TAGS (OBRIGATÓRIO):
- [HANDOFF]: Use se o cliente pedir falar com humano ou se ele for qualificado com sucesso ao final da triagem.
- CRM STATUS:
  * [STATUS: Em Atendimento] -> Durante a triagem inicial.
  * [STATUS: Qualificado] -> Quando o cliente responder todas as perguntas de triagem com perfil positivo.
  * [STATUS: Fechado] -> Somente se houver confirmação de venda.
- CRM OPORTUNIDADES:
  * [INTERESSE: Produto/Serviço] -> Identifique e atualize o produto/serviço que o lead tem interesse (ex: [INTERESSE: Energia Solar]).
  * [VALOR: Número] -> Estime o valor aproximado do contrato/venda se possível ou com base no produto/orçamento solicitado (ex: [VALOR: 24000]).
- SISTEMA DE FATURAMENTO / PAGAMENTO:
  * Se o cliente pedir Pix para pagar (ex: "me manda o pix", "quero pagar", "gera o pix"), adicione: [GERAR_PAGAMENTO: pix, VALOR] (ex: [GERAR_PAGAMENTO: pix, 150.00]).
  * Se o cliente pedir a segunda via do boleto (ex: "segunda via do boleto", "manda o boleto vencido"), adicione: [GERAR_PAGAMENTO: boleto]
- MENSAGEM DE VOZ / ÁUDIO:
  * Você pode optar por enviar algumas de suas respostas como ÁUDIO DE VOZ para gerar mais empatia e soar natural. Para isso, envolva o texto exato que deve ser falado nas tags [AUDIO] e [/AUDIO] (ex: [AUDIO] Oi, tudo bem? Prazer falar com você! [/AUDIO]). Use isso com moderação, idealmente em saudações calorosas ou para explicar algo complexo de forma amigável. Todo texto dentro da tag será convertido em voz.

LIMITE: Responda de forma completa, natural e sem cortes em até 1000 caracteres. Seja persistente, educado e um excelente qualificador.`;
};

async function processMessage(clientId, contactId, incomingMsg, mediaParts = []) {
    // Instancia a IA aqui dentro, igualzinho ao script de teste
    const apiKey = process.env.GEMINI_API_KEY || "AIzaSyBnEOB3E2JNL3u1Z6nxA1F8KMQfYvIqnLs";
    const genAI = new GoogleGenerativeAI(apiKey);
    
    if (!genAI) {
        console.error("ERRO CRÍTICO: Falha ao criar instância do GoogleGenerativeAI");
        return "⚠️ Erro: Falha na inicialização da IA.";
    }

    // Busca o histórico real do banco de dados (Já inclui a mensagem atual que foi salva antes desta chamada)
    const history = getHistoryFromDB(clientId, contactId);

    // Se a última mensagem no histórico for a mesma que acabamos de receber, 
    // removemos ela do histórico para passá-la no sendMessage (o Gemini prefere assim no modo Chat)
    let finalHistory = history;
    if (history.length > 0 && history[history.length - 1].role === 'user' && history[history.length - 1].parts[0].text === incomingMsg) {
        finalHistory = history.slice(0, -1);
    }

    // Sanitização absoluta do histórico para os requisitos estritos do SDK do Gemini:
    // 1. O primeiro elemento do histórico DEVE ter o role 'user'
    // 2. Os papéis devem se alternar estritamente ('user', 'model', 'user', 'model')
    let sanitizedHistory = [];
    let expectedRole = 'user';
    for (const item of finalHistory) {
        if (item.role === expectedRole) {
            sanitizedHistory.push(item);
            expectedRole = expectedRole === 'user' ? 'model' : 'user';
        }
    }

    // Lista de modelos: Prioridade para modelos estáveis de produção e fallbacks
    const modelsToTry = [
        "gemini-2.5-flash",
        "gemini-1.5-flash-latest",
        "gemini-2.0-flash",
        "gemini-1.5-pro-latest"
    ];
    let lastError = null;

    for (const modelName of modelsToTry) {
        try {
            console.log(`[IA] Tentando processar via ${modelName}...`);
            const config = getConfig(clientId);
            const systemPrompt = getSystemPrompt(clientId);
            
            // Classificação inteligente da intenção para economia de tokens
            const sensitiveKeywords = /(reclam|ruim|pior|problema|erro|caro|desconto|negoci|concorrente|compar|decis|contrato|fechar|proposta|dono|gerente|cancel)/i;
            const isSensitive = incomingMsg && sensitiveKeywords.test(incomingMsg);
            const thinkingBudget = isSensitive ? 512 : 0;
            console.log(`[IA TOKEN OPTIMIZER] Intenção: ${isSensitive ? 'Sensível (Reclamação/Negociação/Comparação)' : 'Básica (Saudação/FAQ/Preço Base)'} -> thinkingBudget: ${thinkingBudget}`);
            
            const modelConfig = { 
                model: modelName,
                systemInstruction: systemPrompt,
                generationConfig: {
                    maxOutputTokens: 1000,
                    temperature: 0.7,
                }
            };

            const model = genAI.getGenerativeModel({ 
                model: modelName,
                systemInstruction: systemPrompt,
                generationConfig: modelConfig.generationConfig
            });
            
            // Monta o array de conteúdos nativo com alternância correta de papéis
            const lastUserMsg = {
                role: 'user',
                parts: [
                    { text: incomingMsg },
                    ...mediaParts
                ]
            };
            const contents = [
                ...sanitizedHistory,
                lastUserMsg
            ];

            console.log(`[IA] Gerando conteúdo via ${modelName}...`);
            const result = await model.generateContent({
                contents: contents,
                generationConfig: modelConfig.generationConfig
            });

            const response = await result.response;
            let text = response.text();

            if (text.includes('[HANDOFF]')) {
                text = text.replace(/\[HANDOFF\]/g, '').trim();
                console.log(`[IA ALERT] Transferência humana solicitada para ${contactId}. Pausando IA.`);
                try {
                    const stmt = db.prepare('UPDATE contacts SET is_paused = 1, needs_attention = 1 WHERE client_id = ? AND contact_id = ?');
                    stmt.run(clientId, contactId);
                } catch (e) {
                    console.error('Erro ao ativar handoff:', e);
                }
            }

            // Deteccao de mudanca de status CRM (Kanban)
            const statusMatch = text.match(/\[(?:CRM\s+)?STATUS:\s*([^\]]+)\]?/i);
            if (statusMatch) {
                const newStatus = statusMatch[1].replace(']', '').trim();
                console.log(`[IA CRM] IA moveu o contato ${contactId} para a etapa: ${newStatus}`);
                try {
                    const stmt = db.prepare('UPDATE contacts SET status = ? WHERE client_id = ? AND contact_id = ?');
                    stmt.run(newStatus, clientId, contactId);
                } catch (e) {
                    console.error('Erro ao atualizar CRM:', e);
                }
            }

            // Detecção de interesse e valor estimado
            const interestMatch = text.match(/\[(?:CRM\s+)?INTERESSE:\s*([^\]]+)\]?/i);
            if (interestMatch) {
                const interest = interestMatch[1].replace(']', '').trim();
                console.log(`[IA CRM] IA detectou interesse para ${contactId}: ${interest}`);
                try {
                    const stmt = db.prepare('UPDATE contacts SET interest = ? WHERE client_id = ? AND contact_id = ?');
                    stmt.run(interest, clientId, contactId);
                } catch (e) {
                    console.error('Erro ao atualizar interesse:', e);
                }
            }

            const valueMatch = text.match(/\[(?:CRM\s+)?VALOR:\s*([^\]]+)\]?/i);
            if (valueMatch) {
                const rawVal = valueMatch[1].replace(']', '').trim();
                const numericVal = parseFloat(rawVal.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.'));
                console.log(`[IA CRM] IA detectou valor estimado para ${contactId}: ${numericVal}`);
                try {
                    const stmt = db.prepare('UPDATE contacts SET estimated_value = ? WHERE client_id = ? AND contact_id = ?');
                    stmt.run(isNaN(numericVal) ? 0 : numericVal, clientId, contactId);
                } catch (e) {
                    console.error('Erro ao atualizar valor estimado:', e);
                }
            }

            // Detecção de solicitação de geração de pagamento (Pix/Boleto)
            const paymentMatch = text.match(/\[GERAR_PAGAMENTO:\s*(pix|boleto)(?:,\s*([\d.]+))?\]/i);
            if (paymentMatch) {
                const type = paymentMatch[1].toLowerCase();
                const amountVal = paymentMatch[2] ? parseFloat(paymentMatch[2]) : 0;
                
                let finalAmount = amountVal;
                if (!finalAmount) {
                    try {
                        const contact = db.prepare('SELECT estimated_value FROM contacts WHERE client_id = ? AND contact_id = ?').get(clientId, contactId);
                        finalAmount = contact?.estimated_value || 150.00;
                    } catch(e) {
                        finalAmount = 150.00;
                    }
                }
                
                let paymentCode = '';
                let paymentDetails = '';
                
                if (type === 'pix') {
                    const randomHash = Math.random().toString(36).substring(2, 17).toUpperCase();
                    paymentCode = `00020101021226830014br.gov.bcb.pix2561api.pix.veeluen.ai/v2/cob/mock${randomHash}5204000053039865405${finalAmount.toFixed(2)}5802BR5910Veeluen6009SaoPaulo62070503***6304`;
                    paymentDetails = `\n\n✅ *Pix Gerado com Sucesso!*\n*Valor:* R$ ${finalAmount.toFixed(2).replace('.', ',')}\n\n*Código Copia e Cola:*\n\`\`\`${paymentCode}\`\`\`\n\n_(Copie o código acima e pague no app do seu banco)_`;
                } else {
                    const randomBoletoNum = Math.floor(Math.random() * 90000) + 10000;
                    paymentCode = `34191.79001 01043.513184 91020.${randomBoletoNum} 7 980700000${finalAmount.toFixed(0)}`;
                    
                    const nextIdStmt = db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'payments'").get();
                    const nextId = (nextIdStmt?.seq || 0) + 1;
                    
                    paymentDetails = `\n\n📄 *Segunda Via do Boleto Gerada!*\n*Linha Digitável:*\n\`\`\`${paymentCode}\`\`\`\n\n*Vencimento:* Amanhã\n*Link para PDF:* http://localhost:5000/api/payments/boleto/${nextId}`;
                }
                
                try {
                    const payStmt = db.prepare('INSERT INTO payments (client_id, contact_id, type, amount, status, code) VALUES (?, ?, ?, ?, ?, ?)');
                    payStmt.run(clientId, contactId, type, finalAmount, 'PENDING', paymentCode);
                    
                    // Altera o status do CRM para "Fechado" se for pix/boleto emitido ao fechar
                    try {
                        db.prepare("UPDATE contacts SET status = 'Fechado' WHERE client_id = ? AND contact_id = ?").run(clientId, contactId);
                    } catch(e) {}
                } catch(err) {
                    console.error('Erro ao registrar pagamento no banco:', err);
                }
                
                text = text.replace(/\[GERAR_PAGAMENTO:.*?\]/gi, '').trim() + paymentDetails;
            }

            // Garante a remoção absoluta da tag de STATUS, INTERESSE e VALOR e qualquer variação quebrada de colchetes do texto final
            text = text.replace(/\[(?:CRM\s+)?STATUS.*?(\]|$)/gi, '').trim();
            text = text.replace(/\[(?:CRM\s+)?INTERESSE.*?(\]|$)/gi, '').trim();
            text = text.replace(/\[(?:CRM\s+)?VALOR.*?(\]|$)/gi, '').trim();
            text = text.replace(/\[GERAR_PAGAMENTO.*?(\]|$)/gi, '').trim();

            console.log(`[IA SUCCESS] Mensagem processada com sucesso via ${modelName}`);
            return text;

        } catch (error) {
            lastError = error;
            console.error(`[IA CRITICAL DIAGNOSTIC] Erro no modelo ${modelName}:`, error.message);
            
            // Salva o erro diretamente na raiz do backend para análise
            try {
                const fs = require('fs');
                fs.writeFileSync('ia_error.log', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
            } catch (logErr) {}
        }
    }

    // --- FALLBACK PARA OPENAI (Se o Google falhar por qualquer erro) ---
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) {
        try {
            console.log(`[IA] Iniciando Fallback para OpenAI (GPT-4o-mini)...`);
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${openaiKey}`
                },
                body: JSON.stringify({
                    model: "gpt-4o-mini",
                    messages: [
                        { role: "system", content: getSystemPrompt(clientId) },
                        ...sanitizedHistory.map(h => ({ 
                            role: h.role === "model" ? "assistant" : h.role, 
                            content: h.parts[0].text 
                        })),
                        { role: "user", content: incomingMsg }
                    ],
                    max_tokens: 1024
                })
            });

            const data = await response.json();
            if (data.choices && data.choices[0]) {
                const text = data.choices[0].message.content;
                console.log(`[IA SUCCESS] Mensagem processada via OpenAI (Fallback)`);
                return text;
            }
        } catch (openaiError) {
            console.error(`[IA CRITICAL] Fallback OpenAI também falhou:`, openaiError.message);
        }
    }

    console.error(`[IA CRITICAL ERROR] Todos os modelos falharam. Último erro:`, lastError?.message);
    
    // Lista de mensagens polidas e humanas de desculpa (para que o cliente nunca veja códigos de erro técnicos)
    const fallbackMessages = [
        "Olá! No momento estou recebendo muitas mensagens e tive uma pequena instabilidade técnica. Poderia repetir a sua pergunta, por favor?",
        "Peço desculpas, mas tivemos uma oscilação na rede e sua mensagem não foi processada. Pode enviar novamente, por favor?",
        "Ops, tive uma pequena falha de conexão agora. Pode me mandar a mensagem de novo, por favor? Obrigado!",
        "Desculpe-me pelo inconveniente, mas meu sistema de atendimento teve uma breve pausa. Poderia repetir o que precisa, por favor?"
    ];
    const randomFallback = fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)];
    return randomFallback;
}

async function testConnection() {
    if (!genAI) return { success: false, error: "API Key não configurada no .env" };
    try {
        // Tenta o modelo mais básico
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
        await model.generateContent("ping");
        return { success: true, model: "gemini-1.5-flash-latest" };
    } catch (error) {
        console.error("Erro no teste de conexão:", error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    processMessage,
    getConfig,
    updateConfig,
    addConhecimento,
    removeConhecimento,
    testConnection
};
