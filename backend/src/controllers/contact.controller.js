// src/controllers/contact.controller.js
const db = require('../database/db');
const logger = require('../utils/logger');

class ContactController {
  async list(req, res) {
    try {
      let contacts;
      if (req.user && req.user.role === 'admin') {
        contacts = await db('contacts');
      } else {
        contacts = await db('contacts').where({ client_id: req.clientId });
      }
      return res.json(contacts);
    } catch (err) {
      logger.error('[Contact] List error:', err);
      return res.status(500).json({ error: 'Erro ao listar contatos.' });
    }
  }

  async get(req, res) {
    const { id } = req.params;
    try {
      const query = db('contacts').where({ contact_id: id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const contact = await query.first();
      if (!contact) return res.status(404).json({ error: 'Contato não encontrado.' });
      return res.json(contact);
    } catch (err) {
      logger.error('[Contact] Get error:', err);
      return res.status(500).json({ error: 'Erro ao buscar contato.' });
    }
  }

  async create(req, res) {
    const { contact_id, name, status, email, phone, contact_person, segment } = req.body;
    if (!contact_id || !name) {
      return res.status(400).json({ error: 'Campos "contact_id" e "name" são obrigatórios.' });
    }
    try {
      const [inserted] = await db('contacts').insert({
        client_id: req.clientId,
        contact_id,
        name,
        status: status || 'Em Atendimento',
        email: email || '',
        phone: phone || '',
        contact_person: contact_person || '',
        segment: segment || '',
        last_message: '',
        last_update: db.fn.now()
      }).returning('*');
      return res.status(201).json(inserted);
    } catch (err) {
      logger.error('[Contact] Create error:', err);
      return res.status(500).json({ error: 'Erro ao criar contato.' });
    }
  }

  async update(req, res) {
    const { id } = req.params;
    const updates = req.body;
    try {
      const query = db('contacts').where({ contact_id: id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const affected = await query.update({ ...updates, last_update: db.fn.now() });
      if (!affected) return res.status(404).json({ error: 'Contato não encontrado.' });
      
      const queryUpdated = db('contacts').where({ contact_id: id });
      if (!req.user || req.user.role !== 'admin') {
        queryUpdated.where({ client_id: req.clientId });
      }
      const updated = await queryUpdated.first();
      return res.json(updated);
    } catch (err) {
      logger.error('[Contact] Update error:', err);
      return res.status(500).json({ error: 'Erro ao atualizar contato.' });
    }
  }

  async remove(req, res) {
    const { id } = req.params;
    try {
      const query = db('contacts').where({ contact_id: id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const deleted = await query.del();
      if (!deleted) return res.status(404).json({ error: 'Contato não encontrado.' });
      return res.json({ success: true });
    } catch (err) {
      logger.error('[Contact] Delete error:', err);
      return res.status(500).json({ error: 'Erro ao remover contato.' });
    }
  }
}

module.exports = new ContactController();
