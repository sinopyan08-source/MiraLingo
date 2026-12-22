exports.up = function(knex) {
  return knex.schema.createTable('user_words', function(table) {
    table.increments('id').primary();

    table.integer('user_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');

    table.integer('word_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('words')
      .onDelete('CASCADE');

    table.timestamp('added_at').defaultTo(knex.fn.now());

    table.string('status').notNullable().defaultTo('cart');

    table.unique(['user_id', 'word_id']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('user_words');
};