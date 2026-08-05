exports.up = async function(knex) {
  if (await knex.schema.hasTable('documents')) {
    await knex.schema.table('documents', table => {
      table.text('signer_signature').nullable();
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('documents')) {
    await knex.schema.table('documents', table => {
      table.dropColumn('signer_signature');
    });
  }
};
