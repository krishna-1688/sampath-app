// Generates supabase/migrations/0004_order_transitions.sql from packages/shared/src/order-status.ts.
// Run: node scripts/gen-transitions-sql.ts   (Node 24 strips types). Test: order-status-sql.test.ts
import { TRANSITIONS } from '../packages/shared/src/order-status.ts';

export function transitionsSql(): string {
  const rows = TRANSITIONS.map(
    (t) => `  ('${t.from}', '${t.to}', array[${t.roles.map((r) => `'${r}'`).join(', ')}])`,
  ).join(',\n');
  return `-- GENERATED from packages/shared/src/order-status.ts by scripts/gen-transitions-sql.ts. Do not edit by hand.
create table public.order_transitions (
  from_status text not null,
  to_status   text not null,
  roles       text[] not null,
  primary key (from_status, to_status)
);
alter table public.order_transitions enable row level security;
create policy order_transitions_read on public.order_transitions for select to authenticated using (true);

insert into public.order_transitions (from_status, to_status, roles) values
${rows};
`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? '')) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL('../supabase/migrations/0004_order_transitions.sql', import.meta.url), transitionsSql());
  console.log('wrote supabase/migrations/0004_order_transitions.sql');
}
