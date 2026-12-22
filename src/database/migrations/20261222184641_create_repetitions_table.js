exports.up = function(knex) {
  return knex.schema.createTable('repetitions', function(table) {
    table.increments('id').primary();

    table.integer('user_word_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('user_words')
      .onDelete('CASCADE');

    table.timestamp('repeated_at').defaultTo(knex.fn.now());
    table.string('result').notNullable();
    table.timestamp('next_repeat_at');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('repetitions');
};