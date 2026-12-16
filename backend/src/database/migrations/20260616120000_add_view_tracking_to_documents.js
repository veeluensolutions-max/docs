/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  const hasViewsCount = await knex.schema.hasColumn('documents', 'views_count');
  const hasLastViewedAt = await knex.schema.hasColumn('documents', 'last_viewed_at');

  await knex.schema.alterTable('documents', (table) => {
    if (!hasViewsCount) {
      table.integer('views_count').notNullable().defaultTo(0);
    }
    if (!hasLastViewedAt) {
      table.timestamp('last_viewed_at').nullable();
    }
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  await knex.schema.alterTable('documents', (table) => {
    table.dropColumn('views_count');
    table.dropColumn('last_viewed_at');
  });
};
