/**
 * Migração: Sistema Multiempresa de Orçamentos de Ruído & Calor (Engenharia de Custos)
 * Cria: companies, noise_heat_budgets, market_evidences
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  const hasCompanies = await knex.schema.hasTable('companies');
  if (!hasCompanies) {
    await knex.schema.createTable('companies', (table) => {
      table.increments('id').primary();
      table.string('slug').notNullable().unique();
      table.string('name').notNullable();
      table.string('cnpj').nullable();
      table.decimal('default_tax_rate', 6, 4).notNullable().defaultTo(0.28); // Ex: 0.28 = 28%
      table.decimal('default_variable_rate', 6, 4).notNullable().defaultTo(0.0);
      table.string('primary_color').notNullable().defaultTo('#0a192f');
      table.string('accent_color').notNullable().defaultTo('#d4a373');
      table.boolean('active').notNullable().defaultTo(true);
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });

    await knex('companies').insert([
      {
        slug: 'veeluen-solutions',
        name: 'Veeluen Solutions',
        default_tax_rate: 0.28,
        default_variable_rate: 0.0,
        primary_color: '#0a192f',
        accent_color: '#d4a373',
        active: true,
      },
      {
        slug: 'excelencia-ambiental',
        name: 'Excelência Ambiental',
        default_tax_rate: 0.28,
        default_variable_rate: 0.0,
        primary_color: '#0f3d2e',
        accent_color: '#10b981',
        active: true,
      },
    ]);
  }

  const hasBudgets = await knex.schema.hasTable('noise_heat_budgets');
  if (!hasBudgets) {
    await knex.schema.createTable('noise_heat_budgets', (table) => {
      table.increments('id').primary();
      table.string('code').notNullable();
      table.integer('version').notNullable().defaultTo(1);
      table.integer('parent_id').nullable();
      table.integer('company_id').unsigned().references('id').inTable('companies').onDelete('SET NULL');
      table.string('client_id').notNullable(); // autor (email do usuário)
      table.string('status').notNullable().defaultTo('rascunho');

      // Bloco Cliente / Unidade
      table.string('customer_name').notNullable();
      table.string('customer_cnpj').nullable();
      table.string('unit_city').nullable();
      table.string('unit_uf', 2).nullable();
      table.string('unit_address').nullable();
      table.string('segment').nullable();

      // Bloco Trabalhadores / Escopo Técnico (JSON)
      table.integer('workers_count').defaultTo(0);
      table.integer('noise_dosimetries_count').defaultTo(0);
      table.integer('heat_evaluations_count').defaultTo(0);
      table.integer('field_days').defaultTo(1);
      table.text('scope_json').nullable(); // GES, funções, normas, entregáveis, premissas

      // Bloco Custos & Cenários (JSON)
      table.string('mobilization_mode').defaultTo('onibus'); // onibus | aviao | carro | parceiro
      table.text('cost_items_json').nullable();
      table.decimal('cost_ct', 14, 2).defaultTo(0);
      table.decimal('cost_cl', 14, 2).defaultTo(0);
      table.decimal('cost_ci', 14, 2).defaultTo(0);
      table.decimal('cost_total', 14, 2).defaultTo(0);

      // Bloco Simulação & Preço
      table.decimal('tax_rate', 6, 4).defaultTo(0.28);
      table.decimal('variable_rate', 6, 4).defaultTo(0.0);
      table.decimal('markup_l', 8, 4).defaultTo(1.5);
      table.decimal('target_margin_m', 6, 4).defaultTo(0.3);
      table.decimal('recommended_price', 14, 2).defaultTo(0);
      table.decimal('final_price', 14, 2).defaultTo(0);
      table.decimal('estimated_profit', 14, 2).defaultTo(0);
      table.decimal('estimated_margin', 8, 4).defaultTo(0);
      table.text('simulation_json').nullable();

      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  const hasEvidences = await knex.schema.hasTable('market_evidences');
  if (!hasEvidences) {
    await knex.schema.createTable('market_evidences', (table) => {
      table.increments('id').primary();
      table.integer('budget_id').unsigned().references('id').inTable('noise_heat_budgets').onDelete('CASCADE');
      table.string('source_name').notNullable();
      table.string('source_url').nullable();
      table.string('city').nullable();
      table.string('uf', 2).nullable();
      table.string('reference_date').nullable();
      table.string('scope_summary').nullable();
      table.decimal('unit_price', 14, 2).nullable();
      table.decimal('total_price', 14, 2).nullable();
      table.string('price_nature').defaultTo('estimado'); // anuncio | cotacao | estimado | homologado | contratado | locacao
      table.string('comparability').defaultTo('media'); // alta | media | baixa
      table.boolean('exclude_from_stats').defaultTo(false);
      table.text('notes').nullable();
      table.string('created_by').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('market_evidences');
  await knex.schema.dropTableIfExists('noise_heat_budgets');
  await knex.schema.dropTableIfExists('companies');
};
