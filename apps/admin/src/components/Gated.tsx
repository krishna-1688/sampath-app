import { useEffect, type ReactNode } from 'react';
import { t, type Lang } from '@sampath/shared';
import { adminGate, canOpen, type AdminSession, type MenuKey } from '../auth/guard';
import { LoginPage } from '../routes/login';
import { Shell } from './Shell';

export interface GatedProps {
  session: AdminSession | null;
  lang: Lang;
  onLang?: (lang: Lang) => void;
  userName: string;
  active: MenuKey;
  onNavigate: (key: MenuKey) => void;
  sendCode: (phone: string) => Promise<string>;
  verifyCode: (phone: string, code: string) => Promise<unknown>;
  onSignedIn: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

function Notice({ title, signOut, onSignOut }: { title: string; signOut: string; onSignOut: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-3 p-6">
      <h1 className="text-title font-extrabold">{title}</h1>
      <button type="button" className="min-h-tap rounded-button border border-shopGreen px-4 font-semibold text-shopGreen" onClick={onSignOut}>
        {signOut}
      </button>
    </main>
  );
}

/** One place that decides what a visitor sees: login, not-allowed, blocked, or the shell with the page. */
export function Gated({ session, lang, onLang, userName, active, onNavigate, sendCode, verifyCode, onSignedIn, onSignOut, children }: GatedProps) {
  const gate = adminGate(session);
  const s = t(lang).admin;
  const allowedHere = gate.kind === 'allow' && canOpen(gate.role, active);

  useEffect(() => {
    if (gate.kind === 'allow' && !allowedHere) onNavigate(gate.home);
  }, [gate, allowedHere, onNavigate]);

  if (gate.kind === 'login') return <LoginPage lang={lang} sendCode={sendCode} verifyCode={verifyCode} onSignedIn={onSignedIn} />;
  if (gate.kind === 'denied') return <Notice title={s.deniedTitle} signOut={s.signOut} onSignOut={onSignOut} />;
  if (gate.kind === 'blocked') return <Notice title={s.blockedTitle} signOut={s.signOut} onSignOut={onSignOut} />;
  return (
    <Shell role={gate.role} userName={userName} lang={lang} onLang={onLang} onSignOut={onSignOut} active={active} onNavigate={onNavigate}>
      {allowedHere ? children : null}
    </Shell>
  );
}
