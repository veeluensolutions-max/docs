const { GoogleGenerativeAI } = require("@google/generative-ai");
const db = require('../database/db');
const logger = require('../utils/logger');

class AgentService {
    async getHistoryFromDB(clientId, contactId) {
        try {
            const rows = await db('messages')
                .select('sender', 'text')
                .where({ client_id: clientId, contact_id: contactId })
                .orderBy('timestamp', 'desc')
                .limit(8);
            
            return rows.reverse().map(row => ({
                role: row.sender === 'user' ? 'user' : 'model',
                parts: [{ text: row.text }]
            }));
        } catch (error) {
            logger.error('Erro ao buscar histórico do DB:', error);
            return [];
        }
    }

    async getConfig(clientId) {
        let config = await db('agent_configs').where({ client_id: clientId }).first();
        
        if (!config) {
            config = {
                client_id: clientId,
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
            await db('agent_configs').insert(config);
        }
        
        config.conhecimentos = await db('knowledge_base')
            .select('nome_arquivo as nome', 'texto')
            .where({ client_id: clientId });
        
        return config;
    }

    async updateConfig(clientId, newConfig) {
        logger.info(`[${clientId}] Recebendo atualização de configuração...`);
        const current = await this.getConfig(clientId);
        
        const updated = { ...current, ...newConfig };
        // Remove 'conhecimentos' para não tentar dar update numa coluna inexistente
        delete updated.conhecimentos;
        
        await db('agent_configs').where({ client_id: clientId }).update(updated);
        logger.info(`[${clientId}] Configurações salvas no DB.`);
        return updated;
    }

    async addConhecimento(clientId, nome, texto) {
        await db('knowledge_base').insert({
            client_id: clientId,
            nome_arquivo: nome,
            texto: texto
        });
    }

    async removeConhecimento(clientId, nome) {
        await db('knowledge_base').where({ client_id: clientId, nome_arquivo: nome }).del();
    }

    async getSystemPrompt(clientId) {
        const config = await this.getConfig(clientId);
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
    }

    async processMessage(clientId, contactId, incomingMsg, mediaParts = []) {
        const apiKey = process.env.GEMINI_API_KEY;
        const genAI = new GoogleGenerativeAI(apiKey);
        
        if (!genAI) {
            logger.error("ERRO CRÍTICO: Falha ao criar instância do GoogleGenerativeAI");
            return "⚠️ Erro: Falha na inicialização da IA.";
        }

        const history = await this.getHistoryFromDB(clientId, contactId);

        let finalHistory = history;
        if (history.length > 0 && history[history.length - 1].role === 'user' && history[history.length - 1].parts[0].text === incomingMsg) {
            finalHistory = history.slice(0, -1);
        }

        let sanitizedHistory = [];
        let expectedRole = 'user';
        for (const item of finalHistory) {
            if (item.role === expectedRole) {
                sanitizedHistory.push(item);
                expectedRole = expectedRole === 'user' ? 'model' : 'user';
            }
        }

        const modelsToTry = ["gemini-2.5-flash", "gemini-1.5-flash-latest", "gemini-2.0-flash", "gemini-1.5-pro-latest"];
        let lastError = null;

        for (const modelName of modelsToTry) {
            try {
                logger.info(`[IA] Tentando processar via ${modelName}...`);
                const systemPrompt = await this.getSystemPrompt(clientId);
                
                const modelConfig = { 
                    model: modelName,
                    systemInstruction: systemPrompt,
                    generationConfig: { maxOutputTokens: 1000, temperature: 0.7 }
                };

                const model = genAI.getGenerativeModel(modelConfig);
                
                const lastUserMsg = { role: 'user', parts: [{ text: incomingMsg }, ...mediaParts] };
                const contents = [...sanitizedHistory, lastUserMsg];

                const result = await model.generateContent({
                    contents: contents,
                    generationConfig: modelConfig.generationConfig
                });

                const response = await result.response;
                let text = response.text();

                if (text.includes('[HANDOFF]')) {
                    text = text.replace(/\[HANDOFF\]/g, '').trim();
                    logger.warn(`[IA ALERT] Transferência humana solicitada para ${contactId}.`);
                    await db('contacts').where({ client_id: clientId, contact_id: contactId }).update({ is_paused: 1, needs_attention: 1 });
                }

                const statusMatch = text.match(/\[(?:CRM\s+)?STATUS:\s*([^\]]+)\]?/i);
                if (statusMatch) {
                    const newStatus = statusMatch[1].replace(']', '').trim();
                    await db('contacts').where({ client_id: clientId, contact_id: contactId }).update({ status: newStatus });
                }

                const interestMatch = text.match(/\[(?:CRM\s+)?INTERESSE:\s*([^\]]+)\]?/i);
                if (interestMatch) {
                    const interest = interestMatch[1].replace(']', '').trim();
                    await db('contacts').where({ client_id: clientId, contact_id: contactId }).update({ interest: interest });
                }

                const valueMatch = text.match(/\[(?:CRM\s+)?VALOR:\s*([^\]]+)\]?/i);
                if (valueMatch) {
                    const rawVal = valueMatch[1].replace(']', '').trim();
                    const numericVal = parseFloat(rawVal.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.'));
                    await db('contacts').where({ client_id: clientId, contact_id: contactId }).update({ estimated_value: isNaN(numericVal) ? 0 : numericVal });
                }

                const paymentMatch = text.match(/\[GERAR_PAGAMENTO:\s*(pix|boleto)(?:,\s*([\d.]+))?\]/i);
                if (paymentMatch) {
                    const type = paymentMatch[1].toLowerCase();
                    const amountVal = paymentMatch[2] ? parseFloat(paymentMatch[2]) : 0;
                    
                    let finalAmount = amountVal;
                    if (!finalAmount) {
                        const contact = await db('contacts').select('estimated_value').where({ client_id: clientId, contact_id: contactId }).first();
                        finalAmount = contact?.estimated_value || 150.00;
                    }
                    
                    let paymentCode = '';
                    let paymentDetails = '';
                    
                    if (type === 'pix') {
                        const randomHash = Math.random().toString(36).substring(2, 17).toUpperCase();
                        paymentCode = `00020101021226830014br.gov.bcb.pix...${randomHash}`;
                        paymentDetails = `\n\n✅ *Pix Gerado!*\nValor: R$ ${finalAmount}\nCódigo:\n${paymentCode}`;
                    } else {
                        const randomBoletoNum = Math.floor(Math.random() * 90000) + 10000;
                        paymentCode = `34191.79001...${randomBoletoNum}`;
                        paymentDetails = `\n\n📄 *Boleto Gerado!*\nCódigo:\n${paymentCode}`;
                    }
                    
                    await db('payments').insert({
                        client_id: clientId, contact_id: contactId, type, amount: finalAmount, status: 'PENDING', code: paymentCode
                    });
                    
                    text = text.replace(/\[GERAR_PAGAMENTO:.*?\]/gi, '').trim() + paymentDetails;
                }

                text = text.replace(/\[(?:CRM\s+)?STATUS.*?(\]|$)/gi, '').trim();
                text = text.replace(/\[(?:CRM\s+)?INTERESSE.*?(\]|$)/gi, '').trim();
                text = text.replace(/\[(?:CRM\s+)?VALOR.*?(\]|$)/gi, '').trim();
                text = text.replace(/\[GERAR_PAGAMENTO.*?(\]|$)/gi, '').trim();

                return text;

            } catch (error) {
                lastError = error;
                logger.error(`[IA CRITICAL DIAGNOSTIC] Erro no modelo ${modelName}:`, error);
            }
        }

        logger.error(`[IA CRITICAL ERROR] Todos os modelos falharam. Último erro:`, lastError);
        return "Desculpe-me pelo inconveniente, mas meu sistema de atendimento teve uma breve pausa. Poderia repetir o que precisa, por favor?";
    }

    async testConnection() {
        const apiKey = process.env.GEMINI_API_KEY;
        const genAI = new GoogleGenerativeAI(apiKey);
        if (!genAI) return { success: false, error: "API Key não configurada no .env" };
        try {
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
            await model.generateContent("ping");
            return { success: true, model: "gemini-2.5-flash" };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = new AgentService();
