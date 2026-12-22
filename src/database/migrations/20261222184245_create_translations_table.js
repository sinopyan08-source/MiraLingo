exports.up = function(knex) {
  return knex.schema.createTable('translations', function(table) {
    table.increments('id').primary();

    table.integer('word_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('words')
      .onDelete('CASCADE');

    table.integer('target_language_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('languages')
      .onDelete('RESTRICT');

    table.string('translation').notNullable();
    table.text('description');

    table.unique(['word_id', 'target_language_id']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('translations');
};