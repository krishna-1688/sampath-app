import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/react';
import { initAdminTelemetry, adminTelemetry, resetAdminTelemetryForTests } from './telemetry';

vi.mock('@sentry/react', () => ({ init: vi.fn(), captureException: vi.fn() }));
afterEach(() => { resetAdminTelemetryForTests(); vi.clearAllMocks(); });

describe('admin telemetry (M14.2)', () => {
  it('is off in tests even with a DSN', () => {
    initAdminTelemetry({ sentryDsn: 'https://k@o1.ingest.sentry.io/2', env: process.env as Record<string, string> });
    adminTelemetry.captureError(new Error('x'));
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
  it('without a DSN nothing starts', () => {
    initAdminTelemetry({ sentryDsn: '', env: { NODE_ENV: 'production' } });
    expect(Sentry.init).not.toHaveBeenCalled();
  });
  it('with a DSN Sentry starts with no personal data, and errors reach it', () => {
    initAdminTelemetry({ sentryDsn: 'https://k@o1.ingest.sentry.io/2', env: { NODE_ENV: 'production' } });
    const o = (Sentry.init as unknown as { mock: { calls: [{ dataCollection: { userInfo: boolean; cookies: boolean }; beforeSend: (e: unknown) => { user?: unknown; message?: string } }][] } }).mock.calls[0]![0];
    expect(o.dataCollection).toMatchObject({ userInfo: false, cookies: false });
    expect(o.beforeSend({ user: { id: 'u' }, message: 'customer 9876543210' })).toEqual({ message: 'customer [phone]' });
    adminTelemetry.captureError(new Error('boom'));
    expect(Sentry.captureException).toHaveBeenCalled();
  });
});
