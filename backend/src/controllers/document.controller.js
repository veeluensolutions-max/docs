// src/controllers/document.controller.js
const db = require('../database/db');
const logger = require('../utils/logger');
const crypto = require('crypto');

class DocumentController {
  async list(req, res) {
    try {
      let docs;
      if (req.user && req.user.role === 'admin') {
        docs = await db('documents');
      } else {
        docs = await db('documents').where({ client_id: req.clientId });
      }
      return res.json(docs);
    } catch (err) {
      logger.error('[Document] List error:', err);
      return res.status(500).json({ error: 'Erro ao listar documentos.' });
    }
  }

  async get(req, res) {
    const { id } = req.params;
    try {
      const query = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const doc = await query.first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      // Auto-repara o token público nulo para documentos antigos
      if (!doc.public_token) {
        const public_token = crypto.randomUUID();
        await db('documents').where({ id: doc.id }).update({ public_token });
        doc.public_token = public_token;
      }

      return res.json(doc);
    } catch (err) {
      logger.error('[Document] Get error:', err);
      return res.status(500).json({ error: 'Erro ao buscar documento.' });
    }
  }

  async create(req, res) {
    const { title, content, is_template, status, client_id } = req.body;
    if (!title) return res.status(400).json({ error: 'Campo "title" é obrigatório.' });
    try {
      const public_token = crypto.randomUUID();
      const targetClientId = (req.user && req.user.role === 'admin' && client_id) ? client_id : req.clientId;
      const [inserted] = await db('documents')
        .insert({
          client_id: targetClientId,
          title,
          content: content || '',
          status: status || 'Rascunho',
          is_template: is_template ? 1 : 0,
          public_token,
          created_at: db.fn.now()
        })
        .returning('*');
      // Emit socket event to the client (salesperson) if global.io is available
      if (global.io && targetClientId) {
        global.io.to(targetClientId).emit('document_created', {
          id: inserted.id,
          title: inserted.title,
          status: inserted.status
        });
      }
      
      // Criar notificação persistente
      try {
        const notificationService = require('../services/notification.service');
        await notificationService.createNotification(targetClientId, {
          title: 'Proposta Criada',
          message: `A proposta "${inserted.title || title}" foi criada com sucesso.`,
          type: 'document_created',
          reference_id: inserted.id ? String(inserted.id) : null
        });
      } catch (notifErr) {
        logger.error('[Document] Error creating notification on create:', notifErr);
      }

      return res.status(201).json(inserted);
    } catch (err) {
      logger.error('[Document] Create error:', err);
      return res.status(500).json({ error: 'Erro ao criar documento.' });
    }
  }

  async update(req, res) {
    const { id } = req.params;
    const { title, content, status, is_template } = req.body;
    
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (content !== undefined) updates.content = content;
    if (status !== undefined) updates.status = status;
    if (is_template !== undefined) updates.is_template = is_template ? 1 : 0;

    try {
      const query = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const affected = await query.update({ ...updates, updated_at: db.fn.now() });
      if (!affected) return res.status(404).json({ error: 'Documento não encontrado.' });
      
      const queryUpdated = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        queryUpdated.where({ client_id: req.clientId });
      }
      const updated = await queryUpdated.first();
      return res.json(updated);
    } catch (err) {
      logger.error('[Document] Update error:', err);
      return res.status(500).json({ error: 'Erro ao atualizar documento.' });
    }
  }

  async remove(req, res) {
    const { id } = req.params;
    try {
      const query = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const deleted = await query.del();
      if (!deleted) return res.status(404).json({ error: 'Documento não encontrado.' });
      return res.json({ success: true });
    } catch (err) {
      logger.error('[Document] Delete error:', err);
      return res.status(500).json({ error: 'Erro ao remover documento.' });
    }
  }

  async getPublic(req, res) {
    const { token } = req.params;
    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado ou link inválido.' });

      // Rastreamento de visualização (incrementa views_count e atualiza last_viewed_at)
      const previousViews = Number(doc.views_count || 0);
      const nextViews = previousViews + 1;
      const lastViewedMs = doc.last_viewed_at ? new Date(doc.last_viewed_at).getTime() : 0;
      const shouldNotify = !lastViewedMs || (Date.now() - lastViewedMs > 2 * 60 * 1000);

      try {
        await db('documents')
          .where({ id: doc.id })
          .update({
            views_count: nextViews,
            last_viewed_at: db.fn.now()
          });

        if (shouldNotify && doc.client_id) {
          const notificationService = require('../services/notification.service');
          await notificationService.createNotification(doc.client_id, {
            title: 'Proposta Visualizada',
            message: `O cliente abriu a proposta "${doc.title}" (${nextViews} ${nextViews === 1 ? 'visualização' : 'visualizações'}).`,
            type: 'document_viewed',
            reference_id: String(doc.id)
          });

          if (global.io) {
            global.io.to(doc.client_id).emit('document_viewed', {
              id: doc.id,
              title: doc.title,
              views_count: nextViews,
              last_viewed_at: new Date().toISOString()
            });
          }
        }
      } catch (trackErr) {
        logger.error('[Document] View tracking error:', trackErr);
      }

      // Retorna apenas campos seguros e necessários para exibição pública
      return res.json({
        id: doc.id,
        title: doc.title,
        content: doc.content,
        status: doc.status,
        views_count: nextViews,
        signed_at: doc.signed_at,
        signer_name: doc.signer_name,
        signer_email: doc.signer_email,
        signer_document: doc.signer_document,
        signer_ip: doc.signer_ip,
        signer_signature: doc.signer_signature
      });
    } catch (err) {
      logger.error('[Document] getPublic error:', err);
      return res.status(500).json({ error: 'Erro ao buscar documento público.' });
    }
  }

  async signPublic(req, res) {
    const { token } = req.params;
    const { name, email, document, signature } = req.body;

    if (!name || !email || !document) {
      return res.status(400).json({ error: 'Nome, E-mail e Documento (CPF/CNPJ) são obrigatórios para assinatura.' });
    }

    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      if (doc.status === 'Aceito') {
        return res.status(400).json({ error: 'Este documento já foi assinado/aceito.' });
      }

      const clientIp = (req.headers && req.headers['x-forwarded-for']) || req.socket?.remoteAddress || req.ip;

      await db('documents')
        .where({ public_token: token })
        .update({
          status: 'Aceito',
          signed_at: db.fn.now(),
          signer_name: name,
          signer_email: email,
          signer_document: document,
          signer_signature: signature,
          signer_ip: clientIp,
          updated_at: db.fn.now()
        });

      const updated = await db('documents').where({ public_token: token }).first();

      // Dispara evento socket para notificar o painel administrativo
      if (global.io && doc.client_id) {
        global.io.to(doc.client_id).emit('document_signed', {
          id: doc.id,
          title: doc.title,
          signer_name: name,
          status: 'Aceito'
        });
      }

      // Criar notificação persistente
      try {
        const notificationService = require('../services/notification.service');
        await notificationService.createNotification(doc.client_id, {
          title: 'Proposta Assinada',
          message: `A proposta "${doc.title}" foi assinada/aceita por ${name}.`,
          type: 'document_signed',
          reference_id: doc.id ? String(doc.id) : null
        });
      } catch (notifErr) {
        logger.error('[Document] Error creating notification on sign:', notifErr);
      }

      // Integração automática com Financeiro: gera lançamento pendente em payments
      try {
        let parsedAmount = 0;
        let contactLabel = name;
        try {
          const parsedContent = JSON.parse(doc.content || '{}');
          if (parsedContent.client) contactLabel = parsedContent.client;
          const items = parsedContent?.details?.items || parsedContent?.items || [];
          if (Array.isArray(items) && items.length > 0) {
            parsedAmount = items.reduce((acc, it) => acc + Number(it.total || 0), 0);
          } else if (parsedContent.value) {
            const cleanNum = String(parsedContent.value).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
            parsedAmount = Number(cleanNum) || 0;
          }
        } catch {}

        if (parsedAmount > 0 && doc.client_id) {
          await db('payments').insert({
            client_id: doc.client_id,
            contact_id: contactLabel,
            type: `Proposta Aprovada (#${doc.id})`,
            amount: Math.round(parsedAmount * 100) / 100,
            status: 'PENDING',
            created_at: db.fn.now()
          });
          logger.info(`[Document] Lançamento financeiro criado automaticamente para proposta #${doc.id} (R$ ${parsedAmount})`);
        }
      } catch (payErr) {
        logger.error('[Document] Erro ao criar lançamento financeiro automático:', payErr);
      }

      return res.json({
        success: true,
        message: 'Documento assinado com sucesso!',
        document: {
          id: updated.id,
          title: updated.title,
          status: updated.status,
          signed_at: updated.signed_at,
          signer_name: updated.signer_name
        }
      });
    } catch (err) {
      logger.error('[Document] signPublic error:', err);
      return res.status(500).json({ error: 'Erro ao assinar documento.' });
    }
  }

  async pdf(req, res) {
    const { id } = req.params;
    const { contactId } = req.query;
    try {
      const doc = await db('documents')
        .where({ client_id: req.clientId, id })
        .first();
      
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      let content = doc.content;
      if (contactId) {
        const contact = await db('contacts')
          .where({ client_id: req.clientId })
          .where(builder => builder.where({ id: contactId }).orWhere({ contact_id: contactId }))
          .first();
        if (contact) {
          const { replacePlaceholders } = require('../utils/placeholder');
          content = replacePlaceholders(content, contact);
        }
      }

      const pdfGenerator = require('../utils/pdf');
      const pdfBuffer = await pdfGenerator.generatePDF(doc.title, content, doc);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(doc.title)}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err) {
      logger.error('[Document] Private PDF export error:', err);
      return res.status(500).json({ error: 'Erro ao gerar PDF do documento.' });
    }
  }

  async pdfPublic(req, res) {
    const { token } = req.params;
    const { contactId } = req.query;
    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      let content = doc.content;
      if (contactId) {
        const contact = await db('contacts')
          .where({ client_id: doc.client_id })
          .where(builder => builder.where({ id: contactId }).orWhere({ contact_id: contactId }))
          .first();
        if (contact) {
          const { replacePlaceholders } = require('../utils/placeholder');
          content = replacePlaceholders(content, contact);
        }
      }

      const pdfGenerator = require('../utils/pdf');
      const pdfBuffer = await pdfGenerator.generatePDF(doc.title, content, doc);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(doc.title)}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err) {
      logger.error('[Document] Public PDF export error:', err);
      return res.status(500).json({ error: 'Erro ao gerar PDF público do documento.' });
    }
  }

  async aiHelper(req, res) {
    const { id } = req.params;
    const { instruction, text } = req.body;

    if (!instruction) {
      return res.status(400).json({ error: 'O campo "instruction" é obrigatório.' });
    }

    try {
      const doc = await db('documents')
        .where({ client_id: req.clientId, id })
        .first();

      if (!doc) {
        return res.status(404).json({ error: 'Documento não encontrado.' });
      }

      const sourceText = text !== undefined ? text : doc.content;
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: 'GEMINI_API_KEY não configurada no .env' });
      }

      const { GoogleGenerativeAI } = require('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(apiKey);
      
      const prompt = `Você é um assistente de redação profissional e copiloto de criação de propostas/contratos na plataforma Veeluen.
Sua missão é reescrever, refinar, expandir ou corrigir o texto de entrada baseado estritamente na instrução fornecida pelo usuário.

DIRETRIZES:
1. Responda APENAS com o texto modificado/gerado. Não adicione saudações, explicações, observações nem aspas ao redor do texto retornado.
2. Mantenha a formatação HTML se o texto de entrada possuir tags HTML, ou retorne em formato HTML limpo (usando tags como <p>, <ul>, <li>, <strong>, etc.) se apropriado para propostas comerciais.
3. Se a instrução pedir para expandir, adicione argumentos persuasivos e claros pertinentes a propostas de negócios.

TEXTO DE ENTRADA:
"""
${sourceText}
"""

INSTRUÇÃO DO USUÁRIO:
"${instruction}"`;

      const modelsToTry = ['gemini-2.5-flash', 'gemini-1.5-flash-latest', 'gemini-1.5-pro-latest', 'gemini-2.0-flash'];
      let lastError = null;
      let responseText = '';

      for (const modelName of modelsToTry) {
        try {
          const model = genAI.getGenerativeModel({ model: modelName });
          const result = await model.generateContent(prompt);
          const response = await result.response;
          responseText = response.text().trim();
          break;
        } catch (e) {
          lastError = e;
          logger.warn(`[Document] AI helper failed with model ${modelName}: ${e.message}`);
        }
      }

      if (!responseText && lastError) {
        throw lastError;
      }

      return res.json({ text: responseText });
    } catch (err) {
      logger.error('[Document] AI helper error:', err);
      return res.status(500).json({ error: 'Erro ao processar instrução de IA.' });
    }
  }

  async render(req, res) {
    const { id } = req.params;
    const { contactId } = req.query;
    try {
      const doc = await db('documents')
        .where({ client_id: req.clientId, id })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      let renderedContent = doc.content;
      if (contactId) {
        const contact = await db('contacts')
          .where({ client_id: req.clientId })
          .where(builder => builder.where({ id: contactId }).orWhere({ contact_id: contactId }))
          .first();
        if (contact) {
          const { replacePlaceholders } = require('../utils/placeholder');
          renderedContent = replacePlaceholders(renderedContent, contact);
        }
      } else {
        const { replacePlaceholders } = require('../utils/placeholder');
        renderedContent = replacePlaceholders(renderedContent, null);
      }

      return res.json({
        ...doc,
        content: renderedContent
      });
    } catch (err) {
      logger.error('[Document] Render error:', err);
      return res.status(500).json({ error: 'Erro ao renderizar placeholders.' });
    }
  }

  async renderPublic(req, res) {
    const { token } = req.params;
    const { contactId } = req.query;
    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      let renderedContent = doc.content;
      if (contactId) {
        const contact = await db('contacts')
          .where({ client_id: doc.client_id })
          .where(builder => builder.where({ id: contactId }).orWhere({ contact_id: contactId }))
          .first();
        if (contact) {
          const { replacePlaceholders } = require('../utils/placeholder');
          renderedContent = replacePlaceholders(renderedContent, contact);
        }
      } else {
        const { replacePlaceholders } = require('../utils/placeholder');
        renderedContent = replacePlaceholders(renderedContent, null);
      }

      return res.json({
        id: doc.id,
        title: doc.title,
        content: renderedContent,
        status: doc.status,
        signed_at: doc.signed_at,
        signer_name: doc.signer_name,
        signer_email: doc.signer_email,
        signer_document: doc.signer_document
      });
    } catch (err) {
      logger.error('[Document] Render public error:', err);
      return res.status(500).json({ error: 'Erro ao renderizar placeholders públicos.' });
    }
  }

  async getMessagesPublic(req, res) {
    const { token } = req.params;
    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      const messages = await db('document_messages')
        .where({ document_id: doc.id })
        .orderBy('created_at', 'asc');

      return res.json(messages);
    } catch (err) {
      logger.error('[Document] getMessagesPublic error:', err);
      return res.status(500).json({ error: 'Erro ao buscar mensagens da proposta.' });
    }
  }

  async createMessagePublic(req, res) {
    const { token } = req.params;
    const { sender_name, message } = req.body;

    if (!sender_name || !message) {
      return res.status(400).json({ error: 'Nome e mensagem são obrigatórios.' });
    }

    try {
      const doc = await db('documents')
        .where({ public_token: token })
        .first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      const [id] = await db('document_messages').insert({
        document_id: doc.id,
        sender_type: 'client',
        sender_name,
        message,
        created_at: db.fn.now()
      });

      const inserted = await db('document_messages').where({ id }).first();

      // Envia notificação em tempo real via socket para o vendedor
      if (global.io && doc.client_id) {
        global.io.to(doc.client_id).emit('document_message', {
          ...inserted,
          document_title: doc.title
        });
      }

      // Salva notificação persistente
      try {
        const notificationService = require('../services/notification.service');
        await notificationService.createNotification(doc.client_id, {
          title: 'Mensagem de Negociação',
          message: `O cliente "${sender_name}" enviou uma mensagem na proposta "${doc.title}": "${message.length > 50 ? message.substring(0, 50) + '...' : message}"`,
          type: 'document_message',
          reference_id: doc.id ? String(doc.id) : null
        });
      } catch (notifErr) {
        logger.error('[Document] Error creating message notification:', notifErr);
      }

      return res.status(201).json(inserted);
    } catch (err) {
      logger.error('[Document] createMessagePublic error:', err);
      return res.status(500).json({ error: 'Erro ao enviar mensagem.' });
    }
  }

  async getMessages(req, res) {
    const { id } = req.params;
    try {
      const query = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const doc = await query.first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      const messages = await db('document_messages')
        .where({ document_id: id })
        .orderBy('created_at', 'asc');

      return res.json(messages);
    } catch (err) {
      logger.error('[Document] getMessages error:', err);
      return res.status(500).json({ error: 'Erro ao buscar mensagens.' });
    }
  }

  async createMessage(req, res) {
    const { id } = req.params;
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Mensagem é obrigatória.' });
    }

    try {
      const query = db('documents').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const doc = await query.first();
      if (!doc) return res.status(404).json({ error: 'Documento não encontrado.' });

      const name = req.clientId ? (req.clientId.split('@')[0].charAt(0).toUpperCase() + req.clientId.split('@')[0].slice(1)) : 'Vendedor';

      const [msgId] = await db('document_messages').insert({
        document_id: id,
        sender_type: 'seller',
        sender_name: name,
        message,
        created_at: db.fn.now()
      });

      const inserted = await db('document_messages').where({ id: msgId }).first();

      // Envia via socket
      if (global.io && doc.client_id) {
        global.io.to(doc.client_id).emit('document_message', {
          ...inserted,
          document_title: doc.title
        });
      }

      return res.status(201).json(inserted);
    } catch (err) {
      logger.error('[Document] createMessage error:', err);
      return res.status(500).json({ error: 'Erro ao responder mensagem.' });
    }
  }

  async sendWhatsApp(req, res) {
    const { id } = req.params;
    const { to, text, sendPdf } = req.body;

    if (!to || !text) {
      return res.status(400).json({ error: 'Os campos "to" (telefone) e "text" (mensagem) são obrigatórios.' });
    }

    try {
      // 1. Busca o documento no banco de dados
      const doc = await db('documents')
        .where({ client_id: req.clientId, id })
        .first();

      if (!doc) {
        return res.status(404).json({ error: 'Documento não encontrado.' });
      }

      // 2. Verifica se o WhatsApp está conectado
      const whatsappService = require('../services/whatsapp.service');
      const clientState = whatsappService.getStatus(req.clientId);
      if (!clientState || clientState.status !== 'CONNECTED') {
        return res.status(503).json({ error: 'O WhatsApp não está conectado. Conecte-o primeiro na aba QR Code.' });
      }

      const client = clientState.client;

      // 3. Formata o número de telefone de destino para o WhatsApp
      let formattedTo = to.replace(/\D/g, '');
      const finalPhone = formattedTo.length === 11 && !formattedTo.startsWith('55') ? '55' + formattedTo : formattedTo;
      formattedTo = `${finalPhone}@c.us`;

      // 4. Envia a mensagem de texto pelo WhatsApp
      await client.sendMessage(formattedTo, text);
      await whatsappService.saveMessage(req.clientId, formattedTo, 'agent', text);

      // 5. Se sendPdf for true, gera o PDF e envia
      if (sendPdf) {
        let content = doc.content;
        
        // Verifica se há contactId para aplicar placeholders no PDF
        const { contactId } = req.query;
        if (contactId) {
          const contact = await db('contacts')
            .where({ client_id: req.clientId })
            .where(builder => builder.where({ id: contactId }).orWhere({ contact_id: contactId }))
            .first();
          if (contact) {
            const { replacePlaceholders } = require('../utils/placeholder');
            content = replacePlaceholders(content, contact);
          }
        }

        const pdfGenerator = require('../utils/pdf');
        const pdfBuffer = await pdfGenerator.generatePDF(doc.title, content, doc);

        const { MessageMedia } = require('whatsapp-web.js');
        const media = new MessageMedia(
          'application/pdf',
          pdfBuffer.toString('base64'),
          `${doc.title}.pdf`
        );

        await client.sendMessage(formattedTo, media);
        await whatsappService.saveMessage(req.clientId, formattedTo, 'agent', `📎 Documento PDF enviado: ${doc.title}.pdf`);
      }

      // 6. Atualiza o status do documento para "Enviada" se for um "Rascunho"
      if (doc.status === 'Rascunho') {
        await db('documents')
          .where({ client_id: req.clientId, id })
          .update({ status: 'Enviada', updated_at: db.fn.now() });
      }

      return res.json({ success: true, message: 'Proposta enviada com sucesso via WhatsApp!' });
    } catch (err) {
      logger.error('[Document] Send WhatsApp error:', err);
      return res.status(500).json({ error: 'Erro ao enviar proposta pelo WhatsApp.' });
    }
  }
}

module.exports = new DocumentController();
