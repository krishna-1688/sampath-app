import { createTelemetry, isTestEnv, posthogSink, scrubErrorEvent, type Telemetry, type TelemetrySink } from '@sampath/shared';

// M14.2: crash reports (Sentry) and the four funnel events (PostHog, OQ-48). Off in tests and off until the keys are set:
// EXPO_PUBLIC_SENTRY_DSN, EXPO_PUBLIC_POSTHOG_KEY, EXPO_PUBLIC_POSTHOG_HOST (in .env.local / EAS env, never committed).

export interface TelemetryConfig {
  sentryDsn: string;
  posthogKey: string;
  posthogHost: string;
  env: Record<string, string | undefined>;
  fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<unknown>;
  /** An anonymous id for this install; never the user id or phone. */
  installId: () => Promise<string>;
  /** The Sentry SDK (passed in so this file has no native imports; see telemetryNative.ts). */
  sentry: Pick<typeof import('@sentry/react-native'), 'init' | 'captureException'>;
}

let current: Telemetry = createTelemetry({ enabled: false, sinks: [] });

/** The app-wide handle. Methods forward to whatever initTelemetry set up (a no-op before that). */
export const telemetry: Telemetry = {
  track: (event, props) => current.track(event, props),
  captureError: (err, context) => current.captureError(err, context),
};

export async function initTelemetry(c: TelemetryConfig): Promise<void> {
  if (isTestEnv(c.env)) return;
  let sentry: TelemetrySink | null = null;
  if (c.sentryDsn) {
    const Sentry = c.sentry;
    Sentry.init({
      dsn: c.sentryDsn, sendDefaultPii: false, tracesSampleRate: 0,
      beforeSend: (e) => scrubErrorEvent(e as never) as never,
      beforeBreadcrumb: (b) => (b.message ? { ...b, message: scrubErrorEvent({ message: b.message }).message } : b),
    });
    sentry = { event: () => undefined, error: (err, context) => { Sentry.captureException(err, context ? { tags: context } : undefined); } };
  }
  const analytics = c.posthogKey ? posthogSink({ key: c.posthogKey, host: c.posthogHost, distinctId: await c.installId(), app: 'mobile', fetch: c.fetch }) : null;
  current = createTelemetry({ enabled: true, sinks: [sentry, analytics] });
}

export function resetTelemetryForTests(): void {
  current = createTelemetry({ enabled: false, sinks: [] });
}
