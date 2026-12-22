exports.up = function(knex) {
  return knex.schema.createTable('user_subscriptions', function(table) {
    table.increments('id').primary();

    table.integer('user_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');

    table.integer('plan_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('subscription_plans')
      .onDelete('RESTRICT');

    table.timestamp('started_at').notNullable();
    table.timestamp('expires_at').notNullable();
    table.string('status').notNullable().defaultTo('active');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('user_subscriptions');
};