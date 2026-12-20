// Phone and OTP helpers shared by the app and the admin. No network code here.

/** Seconds before "send again" works. Design 3 shows a countdown but not its length: OQ-23. */
export const RESEND_SECONDS = 30;

/** Returns "+91XXXXXXXXXX" for an Indian mobile number, or null. Mobile numbers start with 6, 7, 8 or 9. */
export function normalisePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) return null;
  let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (cleaned.startsWith('+') && !digits.startsWith('91')) return null;
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** "+91 98421 56730" for display. */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

export const isValidOtp = (code: string): boolean => /^\d{6}$/.test(code);

export const canResend = (sentAtMs: number, nowMs: number): boolean => nowMs - sentAtMs >= RESEND_SECONDS * 1000;

/** Whole seconds left before resend is allowed (RESEND_SECONDS .. 0). */
export function resendIn(sentAtMs: number, nowMs: number): number {
  const left = RESEND_SECONDS - Math.floor((nowMs - sentAtMs) / 1000);
  return Math.max(0, Math.min(RESEND_SECONDS, left));
}

export const NAME_MIN = 2;
export const NAME_MAX = 40;

/** Trimmed name when it is 2-40 characters, else null. */
export function normaliseName(raw: string): string | null {
  const n = raw.trim().replace(/\s+/g, ' ');
  return n.length >= NAME_MIN && n.length <= NAME_MAX ? n : null;
}
