exports.up = function(knex) {
  return knex.schema.createTable('languages', function(table) {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.string('code').notNullable().unique();
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('languages');
};