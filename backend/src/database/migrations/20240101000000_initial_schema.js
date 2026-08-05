exports.up = async function(knex) {
  // users
  if (!await knex.schema.hasTable('users')) {
    await knex.schema.createTable('users', table => {
      table.increments('id').primary();
      table.string('email').unique();
      table.string('password');
      table.string('role').defaultTo('user');
      table.datetime('created_at').defaultTo(knex.fn.now());
    });
  }

  // agent_configs
  if (!await knex.schema.hasTable('agent_configs')) {
    await knex.schema.createTable('agent_configs', table => {
      table.string('client_id').primary();
      table.string('nome');
      table.string('marca');
      table.string('produto');
      table.text('objetivo');
      table.string('estilo');
      table.text('roteiro');
      table.text('outros');
      table.string('avatar');
      table.string('voz');
      table.integer('is_active').defaultTo(1);
      table.string('instagram_token');
      table.string('instagram_id');
    });
  }

  // knowledge_base
  if (!await knex.schema.hasTable('knowledge_base')) {
    await knex.schema.createTable('knowledge_base', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('nome_arquivo').notNullable();
      table.text('texto').notNullable();
      table.foreign('client_id').references('agent_configs.client_id');
    });
  }

  // contacts
  if (!await knex.schema.hasTable('contacts')) {
    await knex.schema.createTable('contacts', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('contact_id').notNullable();
      table.string('name');
      table.text('last_message');
      table.datetime('last_update').defaultTo(knex.fn.now());
      table.integer('is_paused').defaultTo(0);
      table.string('interest').defaultTo('');
      table.decimal('estimated_value', 10, 2).defaultTo(0);
      table.string('status').defaultTo('Novo');
      table.integer('needs_attention').defaultTo(0);
      table.unique(['client_id', 'contact_id']);
    });
  }

  // messages
  if (!await knex.schema.hasTable('messages')) {
    await knex.schema.createTable('messages', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('contact_id').notNullable();
      table.string('sender').notNullable();
      table.text('text').notNullable();
      table.datetime('timestamp').defaultTo(knex.fn.now());
    });
  }

  // system_settings
  if (!await knex.schema.hasTable('system_settings')) {
    await knex.schema.createTable('system_settings', table => {
      table.string('key').primary();
      table.text('value');
    });
  }

  // payments
  if (!await knex.schema.hasTable('payments')) {
    await knex.schema.createTable('payments', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('contact_id').notNullable();
      table.string('type').notNullable();
      table.decimal('amount', 10, 2);
      table.string('status').defaultTo('PENDING');
      table.string('code');
      table.datetime('created_at').defaultTo(knex.fn.now());
    });
  }
};

exports.down = async function(knex) {
  // Por segurança, não vamos dropar as tabelas no down da migração inicial
  // pois há dados em produção do sqlite anterior.
};
