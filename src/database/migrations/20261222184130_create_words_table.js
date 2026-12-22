exports.up = function(knex) {
  return knex.schema.createTable('words', function(table) {
    table.increments('id').primary();

    table.integer('language_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('languages')
      .onDelete('RESTRICT');

    table.integer('category_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('categories')
      .onDelete('RESTRICT');

    table.string('word').notNullable();
    table.string('transcription');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('words');
};