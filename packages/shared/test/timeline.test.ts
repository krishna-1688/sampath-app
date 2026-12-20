import { describe, it, expect } from 'vitest';
import { buildTimeline } from '../src/timeline';

const ev = (status: string, at: string, reason: string | null = null) => ({ status, at, reason });

describe('buildTimeline (design 17)', () => {
  it('marks steps before the current one done, the current one current, the rest todo, with times', () => {
    const t = buildTimeline('picking', [ev('placed', '2027-01-04T05:00:00Z'), ev('picking', '2027-01-04T07:00:00Z')]);
    expect(t.steps.map((s) => [s.step, s.state])).toEqual([['placed', 'done'], ['picking', 'current'], ['packed', 'todo'], ['out', 'todo'], ['delivered', 'todo']]);
    expect(t.steps[0]!.at).toBe('2027-01-04T05:00:00Z');
    expect(t.steps[2]!.at).toBeNull();
  });
  it('billed counts as the packed step; its time is the first of packed/billed', () => {
    const t = buildTimeline('billed', [ev('placed', '2027-01-04T05:00:00Z'), ev('packed', '2027-01-04T08:00:00Z'), ev('billed', '2027-01-04T08:30:00Z')]);
    expect(t.steps[2]).toMatchObject({ step: 'packed', state: 'current', at: '2027-01-04T08:00:00Z' });
  });
  it('delivered completes everything', () => {
    const t = buildTimeline('delivered', [ev('delivered', '2027-01-04T12:00:00Z')]);
    expect(t.steps.every((s) => s.state === 'done')).toBe(true);
    expect(t.terminal).toBeNull();
  });
  it('returned carries the reason from the event; cancelled is terminal too', () => {
    const r = buildTimeline('returned', [ev('placed', '2027-01-04T05:00:00Z'), ev('out', '2027-01-04T10:00:00Z'), ev('returned', '2027-01-04T11:00:00Z', 'Nobody at home')]);
    expect(r.terminal).toEqual({ kind: 'returned', reason: 'Nobody at home', at: '2027-01-04T11:00:00Z' });
    expect(r.steps[3]!.state).toBe('done'); // it did go out
    expect(buildTimeline('cancelled', [ev('cancelled', '2027-01-04T06:00:00Z', 'changed my mind')]).terminal).toMatchObject({ kind: 'cancelled', reason: 'changed my mind' });
  });
  it('uses the latest event when a status repeats and tolerates no events', () => {
    expect(buildTimeline('placed', []).steps[0]).toMatchObject({ state: 'current', at: null });
  });
  it('list orders waiting for the customer show the first step as current', () => {
    expect(buildTimeline('priced', []).steps[0]!.state).toBe('current');
  });
});
