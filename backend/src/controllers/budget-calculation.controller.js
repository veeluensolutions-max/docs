const db = require('../database/db');
const logger = require('../utils/logger');

class BudgetCalculationController {
  async list(req, res) {
    try {
      let calcs;
      if (req.user && req.user.role === 'admin') {
        calcs = await db('budget_calculations');
      } else {
        calcs = await db('budget_calculations').where({ client_id: req.clientId });
      }
      return res.json(calcs);
    } catch (err) {
      logger.error('[BudgetCalculation] List error:', err);
      return res.status(500).json({ error: 'Erro ao listar orçamentos.' });
    }
  }

  async get(req, res) {
    const { id } = req.params;
    try {
      const query = db('budget_calculations').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const calc = await query.first();
      
      if (!calc) return res.status(404).json({ error: 'Orçamento não encontrado.' });

      let solarDetail = null;
      if (calc.calculator_type === 'solar') {
        solarDetail = await db('solar_budget_calculations')
          .where({ budget_calculation_id: id })
          .first();
      }

      const items = await db('budget_calculation_items')
        .where({ budget_calculation_id: id });

      return res.json({
        ...calc,
        solarDetail,
        items
      });
    } catch (err) {
      logger.error('[BudgetCalculation] Get error:', err);
      return res.status(500).json({ error: 'Erro ao buscar orçamento.' });
    }
  }

  async create(req, res) {
    const {
      calculator_type,
      title,
      status,
      internal_cost,
      final_price,
      profit_margin_percent,
      solarDetail,
      items
    } = req.body;

    if (!calculator_type || !title) {
      return res.status(400).json({ error: 'Campos "calculator_type" e "title" são obrigatórios.' });
    }

    try {
      const result = await db.transaction(async trx => {
        // Insert main budget_calculation
        const [insertedId] = await trx('budget_calculations').insert({
          client_id: req.clientId,
          calculator_type,
          title,
          status: status || 'Rascunho',
          internal_cost: internal_cost || 0,
          final_price: final_price || 0,
          profit_margin_percent: profit_margin_percent || 0,
          created_at: trx.fn.now()
        });

        // Insert solar specifics if type is solar
        if (calculator_type === 'solar' && solarDetail) {
          await trx('solar_budget_calculations').insert({
            budget_calculation_id: insertedId,
            desired_system_kwp: solarDetail.desired_system_kwp || 0,
            monthly_consumption_kwh: solarDetail.monthly_consumption_kwh || 0,
            compensation_percent: solarDetail.compensation_percent || 100,
            module_brand: solarDetail.module_brand || '',
            module_model: solarDetail.module_model || '',
            module_wp: solarDetail.module_wp || 0,
            module_count: solarDetail.module_count || 0,
            real_system_kwp: solarDetail.real_system_kwp || 0,
            estimated_monthly_generation_kwh: solarDetail.estimated_monthly_generation_kwh || 0,
            inverter_type: solarDetail.inverter_type || '',
            inverter_brand: solarDetail.inverter_brand || '',
            inverter_model: solarDetail.inverter_model || '',
            inverter_kw: solarDetail.inverter_kw || 0,
            inverter_quantity: solarDetail.inverter_quantity || 0,
            structure_type: solarDetail.structure_type || '',
            direct_cost: solarDetail.direct_cost || 0,
            final_price: solarDetail.final_price || 0
          });
        }

        // Insert items list
        if (Array.isArray(items) && items.length > 0) {
          const itemsToInsert = items.map(item => ({
            budget_calculation_id: insertedId,
            category: item.category,
            item_name: item.item_name,
            description: item.description || '',
            unit: item.unit || 'un',
            quantity: item.quantity || 1,
            unit_price: item.unit_price || 0,
            total_price: item.total_price || 0
          }));
          await trx('budget_calculation_items').insert(itemsToInsert);
        }

        return insertedId;
      });

      // Criar notificação persistente
      try {
        const notificationService = require('../services/notification.service');
        await notificationService.createNotification(req.clientId, {
          title: 'Orçamento Gerado',
          message: `O orçamento "${title}" (${calculator_type}) foi gerado com sucesso.`,
          type: 'budget_created',
          reference_id: result ? String(result) : null
        });
      } catch (notifErr) {
        logger.error('[BudgetCalculation] Error creating notification:', notifErr);
      }

      return res.status(201).json({ id: result, success: true });
    } catch (err) {
      logger.error('[BudgetCalculation] Create error:', err);
      return res.status(500).json({ error: 'Erro ao criar orçamento.' });
    }
  }

  async update(req, res) {
    const { id } = req.params;
    const {
      status,
      title,
      internal_cost,
      final_price,
      profit_margin_percent,
      solarDetail,
      items
    } = req.body;

    try {
      await db.transaction(async trx => {
        const updates = { updated_at: trx.fn.now() };
        if (status !== undefined) updates.status = status;
        if (title !== undefined) updates.title = title;
        if (internal_cost !== undefined) updates.internal_cost = internal_cost;
        if (final_price !== undefined) updates.final_price = final_price;
        if (profit_margin_percent !== undefined) updates.profit_margin_percent = profit_margin_percent;

        // 1. Update main budget_calculation
        const query = trx('budget_calculations').where({ id });
        if (!req.user || req.user.role !== 'admin') {
          query.where({ client_id: req.clientId });
        }
        await query.update(updates);

        // 2. Update solar specs if provided
        if (solarDetail) {
          const solarUpdates = {};
          if (solarDetail.desired_system_kwp !== undefined) solarUpdates.desired_system_kwp = solarDetail.desired_system_kwp;
          if (solarDetail.monthly_consumption_kwh !== undefined) solarUpdates.monthly_consumption_kwh = solarDetail.monthly_consumption_kwh;
          if (solarDetail.compensation_percent !== undefined) solarUpdates.compensation_percent = solarDetail.compensation_percent;
          if (solarDetail.module_brand !== undefined) solarUpdates.module_brand = solarDetail.module_brand;
          if (solarDetail.module_model !== undefined) solarUpdates.module_model = solarDetail.module_model;
          if (solarDetail.module_wp !== undefined) solarUpdates.module_wp = solarDetail.module_wp;
          if (solarDetail.module_count !== undefined) solarUpdates.module_count = solarDetail.module_count;
          if (solarDetail.real_system_kwp !== undefined) solarUpdates.real_system_kwp = solarDetail.real_system_kwp;
          if (solarDetail.estimated_monthly_generation_kwh !== undefined) solarUpdates.estimated_monthly_generation_kwh = solarDetail.estimated_monthly_generation_kwh;
          if (solarDetail.inverter_type !== undefined) solarUpdates.inverter_type = solarDetail.inverter_type;
          if (solarDetail.inverter_brand !== undefined) solarUpdates.inverter_brand = solarDetail.inverter_brand;
          if (solarDetail.inverter_model !== undefined) solarUpdates.inverter_model = solarDetail.inverter_model;
          if (solarDetail.inverter_kw !== undefined) solarUpdates.inverter_kw = solarDetail.inverter_kw;
          if (solarDetail.inverter_quantity !== undefined) solarUpdates.inverter_quantity = solarDetail.inverter_quantity;
          if (solarDetail.structure_type !== undefined) solarUpdates.structure_type = solarDetail.structure_type;
          if (solarDetail.direct_cost !== undefined) solarUpdates.direct_cost = solarDetail.direct_cost;
          if (solarDetail.final_price !== undefined) solarUpdates.final_price = solarDetail.final_price;

          const existingSolar = await trx('solar_budget_calculations')
            .where({ budget_calculation_id: id })
            .first();

          if (existingSolar) {
            await trx('solar_budget_calculations')
              .where({ budget_calculation_id: id })
              .update(solarUpdates);
          } else {
            await trx('solar_budget_calculations').insert({
              budget_calculation_id: id,
              ...solarUpdates
            });
          }
        }

        // 3. Update items list if provided
        if (Array.isArray(items)) {
          await trx('budget_calculation_items')
            .where({ budget_calculation_id: id })
            .del();

          if (items.length > 0) {
            const itemsToInsert = items.map(item => ({
              budget_calculation_id: id,
              category: item.category || 'Equipment',
              item_name: item.item_name,
              description: item.description || '',
              unit: item.unit || 'un',
              quantity: item.quantity || 1,
              unit_price: item.unit_price || 0,
              total_price: item.total_price || 0
            }));
            await trx('budget_calculation_items').insert(itemsToInsert);
          }
        }
      });

      const queryUpdated = db('budget_calculations').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        queryUpdated.where({ client_id: req.clientId });
      }
      const updated = await queryUpdated.first();
      
      let solarDetailResult = null;
      if (updated.calculator_type === 'solar') {
        solarDetailResult = await db('solar_budget_calculations')
          .where({ budget_calculation_id: id })
          .first();
      }

      const itemsResult = await db('budget_calculation_items')
        .where({ budget_calculation_id: id });

      return res.json({
        ...updated,
        solarDetail: solarDetailResult,
        items: itemsResult
      });
    } catch (err) {
      logger.error('[BudgetCalculation] Update error:', err);
      return res.status(500).json({ error: 'Erro ao atualizar orçamento.' });
    }
  }

  async remove(req, res) {
    const { id } = req.params;
    try {
      const query = db('budget_calculations').where({ id });
      if (!req.user || req.user.role !== 'admin') {
        query.where({ client_id: req.clientId });
      }
      const deleted = await query.del();
      if (!deleted) return res.status(404).json({ error: 'Orçamento não encontrado.' });
      return res.json({ success: true });
    } catch (err) {
      logger.error('[BudgetCalculation] Delete error:', err);
      return res.status(500).json({ error: 'Erro ao remover orçamento.' });
    }
  }
}

module.exports = new BudgetCalculationController();
