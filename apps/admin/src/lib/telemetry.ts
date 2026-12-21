import * as Sentry from '@sentry/react';
import { createTelemetry, isTestEnv, scrubErrorEvent, type Telemetry } from '@sampath/shared';

// M14.2: crash reports from the shop admin (Sentry). Off in tests and off until VITE_SENTRY_DSN is set (.env.local, never committed).
// The four funnel events happen in the customer app; the admin sends none.

let current: Telemetry = createTelemetry({ enabled: false, sinks: [] });
export const adminTelemetry: Telemetry = {
  track: (event, props) => current.track(event, props),
  captureError: (err, context) => current.captureError(err, context),
};

export function initAdminTelemetry(c: { sentryDsn: string; env: Record<string, string | undefined> } = {
  sentryDsn: (import.meta.env.VITE_SENTRY_DSN as string | undefined) ?? '', env: { NODE_ENV: import.meta.env.MODE },
}): void {
  if (isTestEnv(c.env) || !c.sentryDsn) return;
  Sentry.init({ dsn: c.sentryDsn, tracesSampleRate: 0,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, httpBodies: [] }, beforeSend: (e) => scrubErrorEvent(e as never) as never });
  current = createTelemetry({ enabled: true, sinks: [{ event: () => undefined, error: (err, context) => { Sentry.captureException(err, context ? { tags: context } : undefined); } }] });
}

export function resetAdminTelemetryForTests(): void {
  current = createTelemetry({ enabled: false, sinks: [] });
}
