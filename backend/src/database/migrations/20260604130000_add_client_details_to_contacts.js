exports.up = async function(knex) {
  if (await knex.schema.hasTable('contacts')) {
    await knex.schema.table('contacts', table => {
      table.string('email').defaultTo('');
      table.string('phone').defaultTo('');
      table.string('contact_person').defaultTo('');
      table.string('segment').defaultTo('');
    });
  }
};

exports.down = async function(knex) {
  if (await knex.schema.hasTable('contacts')) {
    await knex.schema.table('contacts', table => {
      table.dropColumn('email');
      table.dropColumn('phone');
      table.dropColumn('contact_person');
      table.dropColumn('segment');
    });
  }
};
