exports.up = async function(knex) {
  // budget_calculations
  if (!await knex.schema.hasTable('budget_calculations')) {
    await knex.schema.createTable('budget_calculations', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('calculator_type').notNullable(); // e.g., 'solar'
      table.string('title').notNullable();
      table.string('status').notNullable().defaultTo('Rascunho'); // e.g., Rascunho, Finalizado, Aprovado
      table.double('internal_cost').notNullable().defaultTo(0);
      table.double('final_price').notNullable().defaultTo(0);
      table.double('profit_margin_percent').notNullable().defaultTo(0);
      table.string('created_by');
      table.datetime('created_at').defaultTo(knex.fn.now());
      table.datetime('updated_at');
    });
  }

  // solar_budget_calculations
  if (!await knex.schema.hasTable('solar_budget_calculations')) {
    await knex.schema.createTable('solar_budget_calculations', table => {
      table.increments('id').primary();
      table.integer('budget_calculation_id').unsigned().notNullable()
        .references('id').inTable('budget_calculations').onDelete('CASCADE');
      table.double('desired_system_kwp').notNullable().defaultTo(0);
      table.double('monthly_consumption_kwh').notNullable().defaultTo(0);
      table.double('compensation_percent').notNullable().defaultTo(100);
      table.string('module_brand').defaultTo('');
      table.string('module_model').defaultTo('');
      table.double('module_wp').notNullable().defaultTo(0);
      table.integer('module_count').notNullable().defaultTo(0);
      table.double('real_system_kwp').notNullable().defaultTo(0);
      table.double('estimated_monthly_generation_kwh').notNullable().defaultTo(0);
      table.string('inverter_type').defaultTo('');
      table.string('inverter_brand').defaultTo('');
      table.string('inverter_model').defaultTo('');
      table.double('inverter_kw').notNullable().defaultTo(0);
      table.integer('inverter_quantity').notNullable().defaultTo(0);
      table.string('structure_type').defaultTo('');
      table.double('direct_cost').notNullable().defaultTo(0);
      table.double('final_price').notNullable().defaultTo(0);
    });
  }

  // budget_calculation_items
  if (!await knex.schema.hasTable('budget_calculation_items')) {
    await knex.schema.createTable('budget_calculation_items', table => {
      table.increments('id').primary();
      table.integer('budget_calculation_id').unsigned().notNullable()
        .references('id').inTable('budget_calculations').onDelete('CASCADE');
      table.string('category').notNullable(); // e.g. Equipment, Material, Service, Labor
      table.string('item_name').notNullable();
      table.text('description').defaultTo('');
      table.string('unit').defaultTo('un');
      table.double('quantity').notNullable().defaultTo(1);
      table.double('unit_price').notNullable().defaultTo(0);
      table.double('total_price').notNullable().defaultTo(0);
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('budget_calculation_items')) {
    await knex.schema.dropTable('budget_calculation_items');
  }
  if (await knex.schema.hasTable('solar_budget_calculations')) {
    await knex.schema.dropTable('solar_budget_calculations');
  }
  if (await knex.schema.hasTable('budget_calculations')) {
    await knex.schema.dropTable('budget_calculations');
  }
};
