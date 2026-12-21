// M14.2: crash reports and the four funnel events, the same rules for the phone app and the shop admin.
// Privacy: every event has an allow-list of fields, and any value that looks like a phone number is dropped, so a phone
// number or a name can never leave the device in an event. Error reports lose the user and request, and phone numbers in
// their text become [phone].

export const FUNNEL_EVENTS = ['view_product', 'add_to_cart', 'place_order', 'submit_list'] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
export type EventProps = Record<string, string | number | boolean>;

const ALLOWED: Record<FunnelEvent, readonly string[]> = {
  view_product: ['product_id'],
  add_to_cart: ['product_id', 'variant_id', 'qty'],
  place_order: ['order_id', 'items', 'total', 'slot_part', 'pay_mode', 'kind', 'moved'],
  submit_list: ['order_id', 'photos'],
};

// 10+ digits, allowing spaces, dashes and a leading +: an Indian mobile number in any common spelling.
// Not inside a longer word or id (a UUID's digit groups are not a phone number).
const PHONE = /(?<![\w-])\+?\d(?:[\s-]?\d){9,}(?![\w-])/g;
const hasPhone = (s: string) => new RegExp(PHONE.source).test(s);
export const scrubText = (s: string): string => s.replace(PHONE, '[phone]');

export function cleanProps(event: FunnelEvent, props: Record<string, unknown>): EventProps {
  const out: EventProps = {};
  for (const k of ALLOWED[event]) {
    const v = props[k];
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string' && !hasPhone(v)) out[k] = v;
  }
  return out;
}

export interface TelemetrySink {
  event(name: FunnelEvent, props: EventProps): void;
  error(err: unknown, context?: Record<string, string>): void;
}
export interface Telemetry {
  track(event: FunnelEvent, props?: Record<string, unknown>): void;
  captureError(err: unknown, context?: Record<string, string>): void;
}

export function createTelemetry({ enabled, sinks }: { enabled: boolean; sinks: (TelemetrySink | null | undefined)[] }): Telemetry {
  const live = enabled ? sinks.filter((s): s is TelemetrySink => !!s) : [];
  const each = (fn: (s: TelemetrySink) => void) => { for (const s of live) { try { fn(s); } catch { /* telemetry must never break the app */ } } };
  return {
    track(event, props = {}) {
      if (!(FUNNEL_EVENTS as readonly string[]).includes(event)) return;
      const clean = cleanProps(event, props);
      each((s) => s.event(event, clean));
    },
    captureError(err, context) { each((s) => s.error(err, context)); },
  };
}

/** True under Jest or Vitest: telemetry is off in tests. */
export const isTestEnv = (env: Record<string, string | undefined>): boolean => !!(env.JEST_WORKER_ID || env.VITEST || env.NODE_ENV === 'test');

/** Shape of the parts of a Sentry event this app touches. */
export interface ErrorEventLike {
  message?: string; user?: unknown; request?: unknown;
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: { message?: string }[];
}
/** Sentry `beforeSend` / `beforeBreadcrumb` helper: no user, no request, no phone numbers. */
export function scrubErrorEvent<T extends ErrorEventLike>(e: T): T {
  const out = { ...e };
  delete out.user;
  delete out.request;
  if (out.message) out.message = scrubText(out.message);
  if (out.exception?.values) out.exception = { ...out.exception, values: out.exception.values.map((v) => (v.value ? { ...v, value: scrubText(v.value) } : v)) };
  if (out.breadcrumbs) out.breadcrumbs = out.breadcrumbs.map((b) => (b.message ? { ...b, message: scrubText(b.message) } : b));
  return out;
}

/** Analytics through PostHog's public capture endpoint (no SDK; OQ-48). Null when no key is configured. */
export function posthogSink(o: { key: string; host: string; distinctId: string; app: 'mobile' | 'admin'; fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<unknown> }): TelemetrySink | null {
  if (!o.key || !o.host) return null;
  const url = `${o.host.replace(/\/+$/, '')}/capture/`;
  return {
    event(name, props) {
      void o.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ api_key: o.key, event: name, distinct_id: o.distinctId, properties: { ...props, app: o.app } }) }).catch(() => undefined);
    },
    error() { /* crashes go to Sentry */ },
  };
}
