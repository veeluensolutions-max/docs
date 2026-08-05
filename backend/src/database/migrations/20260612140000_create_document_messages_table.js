exports.up = async function(knex) {
  if (!await knex.schema.hasTable('document_messages')) {
    await knex.schema.createTable('document_messages', table => {
      table.increments('id').primary();
      table.integer('document_id')
        .notNullable()
        .references('id')
        .inTable('documents')
        .onDelete('CASCADE');
      table.string('sender_type').notNullable(); // 'client' or 'seller'
      table.string('sender_name').notNullable();
      table.text('message').notNullable();
      table.datetime('created_at').defaultTo(knex.fn.now());
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('document_messages')) {
    await knex.schema.dropTable('document_messages');
  }
};
