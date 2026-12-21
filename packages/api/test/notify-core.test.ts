// M13.2: what the notify function sends, to whom, in which language (pure core, no network).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { strings } from '@sampath/shared';
import { buildMessages, deliver, type ClaimItem } from '../../../supabase/functions/notify/core';
import texts from '../../../supabase/functions/notify/texts.json';

const item = (over: Partial<ClaimItem> = {}, rec: Partial<ClaimItem['recipients'][number]> = {}): ClaimItem => ({
  outbox_id: 1, kind: 'placed', order: { id: 42, kind: 'items', total: 1283, slot_day: '2027-01-05', slot_part: 'morning' }, today: '2027-01-04', changes: 0, rider_name: null,
  recipients: [{ user_id: 'u1', role: 'customer', lang: 'ta', tokens: ['T1'], ...rec }], ...over });

describe('texts.json is a copy of the shared notify texts', () => {
  it('matches packages/shared exactly (regenerate it when the texts change)', () => {
    expect(texts.ta).toEqual(strings.ta.notify);
    expect(texts.en).toEqual(strings.en.notify);
    expect(readFileSync(new URL('../../../supabase/functions/notify/texts.json', import.meta.url), 'utf8').length).toBeGreaterThan(100);
  });
});

describe('buildMessages', () => {
  it('writes the message in the user\'s language, filling order and slot', () => {
    const [ta] = buildMessages(item(), texts);
    expect(ta).toMatchObject({ to: 'T1', title: texts.ta.placed.title, data: { orderId: 42, kind: 'placed' } });
    expect(ta!.body).toBe(texts.ta.placed.body.replace('{{order}}', '42').replace('{{slot}}', `${texts.ta.tomorrow} ${texts.ta.morning}`));
    const [en] = buildMessages(item({}, { lang: 'en' }), texts);
    expect(en!.title).toBe(texts.en.placed.title);
  });
  it('unknown language falls back to Tamil', () => {
    expect(buildMessages(item({}, { lang: 'hi' }), texts)[0]!.title).toBe(texts.ta.placed.title);
  });
  it('says today / tomorrow / the date, and evening', () => {
    const slot = (day: string, part: string) => buildMessages(item({ order: { id: 1, kind: 'items', total: 1, slot_day: day, slot_part: part } }, { lang: 'en' }), texts)[0]!.body;
    expect(slot('2027-01-04', 'evening')).toContain('today evening');
    expect(slot('2027-01-05', 'morning')).toContain('tomorrow morning');
    expect(slot('2027-01-09', 'morning')).toContain('09-01 morning');
  });
  it('packed uses the "changes" text only when something changed', () => {
    expect(buildMessages(item({ kind: 'packed', changes: 0 }), texts)[0]!.title).toBe(texts.ta.packed.title);
    expect(buildMessages(item({ kind: 'packed', changes: 2 }), texts)[0]!.title).toBe(texts.ta.packedChanges.title);
  });
  it('priced and delivered show the total in rupees', () => {
    expect(buildMessages(item({ kind: 'priced' }, { lang: 'en' }), texts)[0]!.body).toContain('₹1,283');
    expect(buildMessages(item({ kind: 'delivered', order: { id: 7, kind: 'items', total: 99.5, slot_day: null, slot_part: null } }, { lang: 'en' }), texts)[0]!.body).toContain('₹99.50');
  });
  it('out names the rider, or a fallback when the name is missing', () => {
    expect(buildMessages(item({ kind: 'out', rider_name: 'Murugan' }, { lang: 'en' }), texts)[0]!.body).toContain('Murugan');
    expect(buildMessages(item({ kind: 'out', rider_name: null }, { lang: 'en' }), texts)[0]!.body).toContain(texts.en.riderFallback);
  });
  it('run assigned goes only to a rider, every other event only to the customer', () => {
    expect(buildMessages(item({ kind: 'run_assigned' }, { role: 'rider' }), texts)).toHaveLength(1);
    expect(buildMessages(item({ kind: 'run_assigned' }, { role: 'customer' }), texts)).toHaveLength(0);
    expect(buildMessages(item({ kind: 'delivered' }, { role: 'rider' }), texts)).toHaveLength(0);
  });
  it('no token means no message; two recipients sharing a token get one', () => {
    expect(buildMessages(item({}, { tokens: [] }), texts)).toEqual([]);
    const two = item({ recipients: [{ user_id: 'a', role: 'customer', lang: 'ta', tokens: ['X', 'Y'] }, { user_id: 'b', role: 'customer', lang: 'ta', tokens: ['Y'] }] });
    expect(buildMessages(two, texts).map((m) => m.to)).toEqual(['X', 'Y']);
  });
  it('an unknown event sends nothing', () => {
    expect(buildMessages(item({ kind: 'picking' }), texts)).toEqual([]);
  });
});

describe('deliver', () => {
  const ok = { status: 'ok' as const };
  it('sends everything and counts it; no tokens means no call at all', async () => {
    const send = vi.fn(async (m: unknown[]) => m.map(() => ok));
    const dropTokens = vi.fn();
    expect(await deliver([item(), item({ outbox_id: 2 }, { tokens: ['T2'] })], texts, { send, dropTokens })).toEqual({ sent: 2, failed: 0, dropped: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    send.mockClear();
    expect(await deliver([item({}, { tokens: [] })], texts, { send, dropTokens })).toEqual({ sent: 0, failed: 0, dropped: 0 });
    expect(send).not.toHaveBeenCalled();
  });
  it('an Expo error on one token does not stop the others, and a dead token is deleted', async () => {
    const send = vi.fn(async () => [ok, { status: 'error' as const, message: 'x', details: { error: 'DeviceNotRegistered' } }, ok]);
    const dropTokens = vi.fn();
    const r = await deliver([item({}, { tokens: ['A', 'B', 'C'] })], texts, { send, dropTokens });
    expect(r).toEqual({ sent: 2, failed: 1, dropped: 1 });
    expect(dropTokens).toHaveBeenCalledWith(['B']);
  });
  it('other errors are counted but the token is kept', async () => {
    const send = async () => [{ status: 'error' as const, message: 'busy', details: { error: 'MessageRateExceeded' } }];
    const dropTokens = vi.fn();
    expect(await deliver([item()], texts, { send, dropTokens })).toEqual({ sent: 0, failed: 1, dropped: 0 });
    expect(dropTokens).not.toHaveBeenCalled();
  });
  it('a whole request failing counts those messages as failed and carries on with the next chunk', async () => {
    const many = item({}, { tokens: Array.from({ length: 5 }, (_, i) => `T${i}`) });
    const send = vi.fn().mockRejectedValueOnce(new Error('net')).mockImplementation(async (m: unknown[]) => m.map(() => ok));
    const r = await deliver([many], texts, { send, dropTokens: vi.fn() }, 3);
    expect(send).toHaveBeenCalledTimes(2);
    expect(r).toEqual({ sent: 2, failed: 3, dropped: 0 });
  });
});

describe('monthly reminder (M13.4)', () => {
  const base = (lang: string): ClaimItem => ({ outbox_id: 9, kind: 'monthly_reminder', order: null, list_name: 'January list', today: '2027-02-05', changes: 0, rider_name: null,
    recipients: [{ user_id: 'u1', role: 'customer', lang, tokens: ['T1'] }] });
  it('tells the customer, naming the list, in their language', () => {
    const [m] = buildMessages(base('en'), texts);
    expect(m).toMatchObject({ to: 'T1', title: texts.en.monthlyReminder.title, data: { orderId: null, kind: 'monthly_reminder' } });
    expect(m!.body).toContain('January list');
    expect(buildMessages(base('ta'), texts)[0]!.title).toBe(texts.ta.monthlyReminder.title);
  });
  it('never goes to a rider', () => {
    const it2 = base('en'); it2.recipients[0]!.role = 'rider';
    expect(buildMessages(it2, texts)).toEqual([]);
  });
});
