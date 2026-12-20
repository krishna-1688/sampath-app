import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transitionsSql } from '../../../scripts/gen-transitions-sql';

const file = fileURLToPath(new URL('../../../supabase/migrations/0004_order_transitions.sql', import.meta.url));

describe('SQL copy of the transition table', () => {
  it('the migration is exactly what the TypeScript table generates', () => {
    expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(transitionsSql());
  });
});
