exports.up = async function(knex) {
  if (!await knex.schema.hasTable('documents')) {
    await knex.schema.createTable('documents', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('title').notNullable();
      table.text('content').defaultTo('');
      table.datetime('created_at').defaultTo(knex.fn.now());
      table.datetime('updated_at');
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('documents')) {
    await knex.schema.dropTable('documents');
  }
};
