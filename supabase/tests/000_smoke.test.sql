begin;
select plan(2);

select has_extension('pgtap', 'pgtap is installed');
select ok(
  exists (select 1 from pg_available_extensions where name = 'pg_trgm'),
  'pg_trgm is available'
);

select * from finish();
rollback;
