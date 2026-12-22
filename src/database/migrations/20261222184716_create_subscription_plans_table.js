exports.up = function(knex) {
  return knex.schema.createTable('subscription_plans', function(table) {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.text('description');
    table.integer('duration_days').notNullable();
    table.string('price_display').notNullable();
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('subscription_plans');
};