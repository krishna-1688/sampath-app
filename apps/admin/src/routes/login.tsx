import { useState } from 'react';
import { isValidOtp, normalisePhone, t, type Lang } from '@sampath/shared';

export interface LoginPageProps {
  lang: Lang;
  sendCode: (phone: string) => Promise<string>;
  verifyCode: (phone: string, code: string) => Promise<unknown>;
  onSignedIn: () => void;
}

export function LoginPage({ lang, sendCode, verifyCode, onSignedIn }: LoginPageProps) {
  const a = t(lang).auth;
  const [raw, setRaw] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phone = normalisePhone(raw);

  async function send() {
    if (!phone || busy) return;
    setBusy(true);
    setError(null);
    try {
      setSent(await sendCode(phone));
    } catch {
      setError(a.phone.failed);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!sent || !isValidOtp(code) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verifyCode(sent, code);
      onSignedIn();
    } catch {
      setError(a.otp.wrongCode);
    } finally {
      setBusy(false);
    }
  }

  const btn = 'min-h-tap rounded-button bg-shopGreen px-4 font-semibold text-white disabled:opacity-50';
  const input = 'min-h-tap w-full rounded-image border border-chipBorder px-3 text-body';
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-3 p-6">
      <h1 className="text-title font-extrabold">{sent ? a.otp.title : a.phone.title}</h1>
      {sent ? (
        <>
          <label className="font-semibold" htmlFor="code">{a.otp.codeLabel}</label>
          <input id="code" aria-label={a.otp.codeLabel} inputMode="numeric" maxLength={6} className={input} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <button type="button" className={btn} disabled={!isValidOtp(code) || busy} onClick={() => void confirm()}>{a.otp.confirm}</button>
        </>
      ) : (
        <>
          <label className="font-semibold" htmlFor="phone">{a.phone.label}</label>
          <input id="phone" aria-label={a.phone.label} type="tel" inputMode="numeric" className={input} value={raw}
            onChange={(e) => setRaw(e.target.value)} />
          <p className="text-small text-textMuted">{a.phone.hint}</p>
          <button type="button" className={btn} disabled={!phone || busy} onClick={() => void send()}>{a.phone.send}</button>
        </>
      )}
      {error ? <p role="alert" className="text-small text-kumkum">{error}</p> : null}
    </main>
  );
}
