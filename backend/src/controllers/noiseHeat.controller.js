// backend/src/controllers/noiseHeat.controller.js
const db = require('../database/db');
const logger = require('../utils/logger');
const { calculateCosts, simulatePricing } = require('../services/pricingEngine.service');

class NoiseHeatController {
  async listCompanies(req, res) {
    try {
      const companies = await db('companies').where({ active: true }).orderBy('id', 'asc');
      return res.json(companies);
    } catch (err) {
      logger.error('[NoiseHeat] listCompanies error:', err);
      return res.status(500).json({ error: 'Erro ao listar empresas.' });
    }
  }

  async updateCompany(req, res) {
    const { id } = req.params;
    const { default_tax_rate, default_variable_rate, cnpj } = req.body;
    try {
      const updates = {};
      if (default_tax_rate !== undefined) {
        const rate = Number(default_tax_rate);
        if (isNaN(rate) || rate < 0 || rate >= 1) {
          return res.status(400).json({ error: 'Alíquota tributária deve estar entre 0 e 0.99 (ex: 0.28 para 28%).' });
        }
        updates.default_tax_rate = rate;
      }
      if (default_variable_rate !== undefined) {
        const vRate = Number(default_variable_rate);
        if (isNaN(vRate) || vRate < 0 || vRate >= 1) {
          return res.status(400).json({ error: 'Despesa variável deve estar entre 0 e 0.99.' });
        }
        updates.default_variable_rate = vRate;
      }
      if (cnpj !== undefined) updates.cnpj = cnpj;

      const updated = await db('companies').where({ id }).update(updates);
      if (!updated) return res.status(404).json({ error: 'Empresa não encontrada.' });

      const company = await db('companies').where({ id }).first();
      return res.json(company);
    } catch (err) {
      logger.error('[NoiseHeat] updateCompany error:', err);
      return res.status(500).json({ error: 'Erro ao atualizar parâmetros da empresa.' });
    }
  }

  async simulate(req, res) {
    try {
      const {
        items = [],
        t = 0.28,
        v = 0,
        L = 1.5,
        m = 0.3,
        manualPrice = null,
        discountValue = 0,
        discountPercent = 0,
      } = req.body;

      const costs = calculateCosts(items);
      const simulation = simulatePricing({
        CT: costs.CT,
        CL: costs.CL,
        CI: costs.CI,
        t: Number(t),
        v: Number(v),
        L: Number(L),
        m: m !== null && m !== undefined ? Number(m) : null,
        manualPrice: manualPrice !== null && manualPrice !== undefined && manualPrice !== '' ? Number(manualPrice) : null,
        discountValue: Number(discountValue || 0),
        discountPercent: Number(discountPercent || 0),
      });

      return res.json({ costs, simulation });
    } catch (err) {
      return res.status(400).json({ error: err.message || 'Erro ao simular precificação.' });
    }
  }

  async listBudgets(req, res) {
    try {
      const query = db('noise_heat_budgets')
        .leftJoin('companies', 'noise_heat_budgets.company_id', 'companies.id')
        .select(
          'noise_heat_budgets.*',
          'companies.name as company_name',
          'companies.slug as company_slug',
          'companies.primary_color as company_primary_color',
          'companies.accent_color as company_accent_color'
        )
        .orderBy('noise_heat_budgets.created_at', 'desc');

      if (!req.user || req.user.role !== 'admin') {
        query.where('noise_heat_budgets.client_id', req.clientId);
      }

      const budgets = await query;
      return res.json(budgets);
    } catch (err) {
      logger.error('[NoiseHeat] listBudgets error:', err);
      return res.status(500).json({ error: 'Erro ao listar orçamentos de Ruído e Calor.' });
    }
  }

  async createBudget(req, res) {
    try {
      const {
        company_id,
        customer_name,
        customer_cnpj,
        unit_city,
        unit_uf,
        unit_address,
        segment,
        workers_count = 0,
        noise_dosimetries_count = 0,
        heat_evaluations_count = 0,
        field_days = 1,
        scope = {},
        mobilization_mode = 'onibus',
        items = [],
        tax_rate = 0.28,
        variable_rate = 0,
        markup_l = 1.5,
        target_margin_m = 0.3,
        manual_price = null,
        discount_value = 0,
        discount_percent = 0,
        status = 'rascunho',
      } = req.body;

      if (!customer_name) {
        return res.status(400).json({ error: 'Nome do cliente/unidade é obrigatório.' });
      }

      const costs = calculateCosts(items);
      const simulation = simulatePricing({
        CT: costs.CT,
        CL: costs.CL,
        CI: costs.CI,
        t: Number(tax_rate),
        v: Number(variable_rate),
        L: Number(markup_l),
        m: target_margin_m !== null && target_margin_m !== undefined ? Number(target_margin_m) : null,
        manualPrice: manual_price !== null && manual_price !== undefined && manual_price !== '' ? Number(manual_price) : null,
        discountValue: Number(discount_value || 0),
        discountPercent: Number(discount_percent || 0),
      });

      const activeResult =
        simulation.discounted ||
        simulation.manual ||
        simulation.targetMargin ||
        simulation.markupTotal;

      const code = `RC-${Date.now().toString().slice(-6)}`;

      const [inserted] = await db('noise_heat_budgets')
        .insert({
          code,
          version: 1,
          company_id: company_id || 1,
          client_id: req.clientId,
          status,
          customer_name,
          customer_cnpj: customer_cnpj || null,
          unit_city: unit_city || null,
          unit_uf: unit_uf || null,
          unit_address: unit_address || null,
          segment: segment || null,
          workers_count: Number(workers_count || 0),
          noise_dosimetries_count: Number(noise_dosimetries_count || 0),
          heat_evaluations_count: Number(heat_evaluations_count || 0),
          field_days: Number(field_days || 1),
          scope_json: JSON.stringify(scope),
          mobilization_mode,
          cost_items_json: JSON.stringify(costs.items),
          cost_ct: costs.CT,
          cost_cl: costs.CL,
          cost_ci: costs.CI,
          cost_total: costs.C,
          tax_rate: Number(tax_rate),
          variable_rate: Number(variable_rate),
          markup_l: Number(markup_l),
          target_margin_m: Number(target_margin_m || 0.3),
          recommended_price: simulation.targetMargin ? simulation.targetMargin.pv : simulation.markupTotal.pv,
          final_price: activeResult.pv,
          estimated_profit: activeResult.profit,
          estimated_margin: activeResult.margin || 0,
          simulation_json: JSON.stringify(simulation),
        })
        .returning('*');

      return res.status(201).json({ ...inserted, costs, simulation });
    } catch (err) {
      logger.error('[NoiseHeat] createBudget error:', err);
      return res.status(400).json({ error: err.message || 'Erro ao salvar orçamento.' });
    }
  }

  async getBudget(req, res) {
    const { id } = req.params;
    try {
      const budget = await db('noise_heat_budgets')
        .leftJoin('companies', 'noise_heat_budgets.company_id', 'companies.id')
        .select(
          'noise_heat_budgets.*',
          'companies.name as company_name',
          'companies.slug as company_slug',
          'companies.primary_color as company_primary_color',
          'companies.accent_color as company_accent_color'
        )
        .where('noise_heat_budgets.id', id)
        .first();

      if (!budget) return res.status(404).json({ error: 'Orçamento não encontrado.' });

      const evidences = await db('market_evidences')
        .where({ budget_id: id })
        .orderBy('created_at', 'desc');

      return res.json({ ...budget, evidences });
    } catch (err) {
      logger.error('[NoiseHeat] getBudget error:', err);
      return res.status(500).json({ error: 'Erro ao carregar orçamento.' });
    }
  }

  async addEvidence(req, res) {
    const { id } = req.params;
    const {
      source_name,
      source_url,
      city,
      uf,
      reference_date,
      scope_summary,
      unit_price,
      total_price,
      price_nature = 'estimado',
      comparability = 'media',
      exclude_from_stats = false,
      notes,
    } = req.body;

    if (!source_name) {
      return res.status(400).json({ error: 'Nome da fonte/fornecedor é obrigatório.' });
    }

    try {
      const [evidence] = await db('market_evidences')
        .insert({
          budget_id: id,
          source_name,
          source_url: source_url || null,
          city: city || null,
          uf: uf || null,
          reference_date: reference_date || null,
          scope_summary: scope_summary || null,
          unit_price: unit_price !== undefined && unit_price !== '' ? Number(unit_price) : null,
          total_price: total_price !== undefined && total_price !== '' ? Number(total_price) : null,
          price_nature,
          comparability,
          exclude_from_stats: Boolean(exclude_from_stats || price_nature === 'locacao'),
          notes: notes || null,
          created_by: req.clientId,
        })
        .returning('*');

      return res.status(201).json(evidence);
    } catch (err) {
      logger.error('[NoiseHeat] addEvidence error:', err);
      return res.status(500).json({ error: 'Erro ao registrar evidência de mercado.' });
    }
  }
}

module.exports = new NoiseHeatController();
