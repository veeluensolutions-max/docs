exports.up = async function(knex) {
  if (await knex.schema.hasTable('documents')) {
    await knex.schema.table('documents', table => {
      table.string('status').defaultTo('Rascunho');
      table.integer('is_template').defaultTo(0); // 0 = false, 1 = true
      table.string('public_token').unique().nullable();
      table.datetime('signed_at').nullable();
      table.string('signer_name').nullable();
      table.string('signer_email').nullable();
      table.string('signer_document').nullable();
      table.string('signer_ip').nullable();
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('documents')) {
    await knex.schema.table('documents', table => {
      table.dropColumn('status');
      table.dropColumn('is_template');
      table.dropColumn('public_token');
      table.dropColumn('signed_at');
      table.dropColumn('signer_name');
      table.dropColumn('signer_email');
      table.dropColumn('signer_document');
      table.dropColumn('signer_ip');
    });
  }
};
