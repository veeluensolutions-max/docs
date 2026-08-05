exports.up = async function(knex) {
  if (!await knex.schema.hasTable('notifications')) {
    await knex.schema.createTable('notifications', table => {
      table.increments('id').primary();
      table.string('client_id').notNullable();
      table.string('title').notNullable();
      table.text('message').notNullable();
      table.string('type').notNullable();
      table.string('reference_id');
      table.integer('is_read').defaultTo(0);
      table.datetime('created_at').defaultTo(knex.fn.now());
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('notifications')) {
    await knex.schema.dropTable('notifications');
  }
};
