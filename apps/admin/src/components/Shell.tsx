import type { ReactNode } from 'react';
import { t, type Lang } from '@sampath/shared';

import { menuFor, MENU_KEYS, type MenuKey, type StaffRole } from '../auth/guard';
import { MENU_PATH } from '../auth/paths';
import { joined } from '../lib/who';
export type { MenuKey, StaffRole };

/** Every item, in the design order (A1). What each role sees is decided in auth/guard.ts. */
export const MENU: { key: MenuKey }[] = MENU_KEYS.map((key) => ({ key }));


/** Each language in its own words, so it can be found from the other one. */
const LANGS: { key: Lang; name: string }[] = [{ key: 'en', name: t('en').language.englishName }, { key: 'ta', name: t('en').language.tamilName }];

export interface ShellProps {
  role: StaffRole;
  userName: string;
  lang: Lang;
  active: MenuKey;
  badges?: Partial<Record<MenuKey, number>>;
  onNavigate: (key: MenuKey) => void;
  onLang?: (lang: Lang) => void;
  onSignOut?: () => void;
  children: ReactNode;
}

export function Shell({ role, userName, lang, active, badges = {}, onNavigate, onLang, onSignOut, children }: ShellProps) {
  const s = t(lang).admin;
  const items = menuFor(role);
  return (
    <div className="flex min-h-screen bg-page text-text">
      <nav aria-label="Main" style={{ width: 240 }} className="flex shrink-0 flex-col gap-1 bg-headerGreen p-3 text-white">
        <ul className="flex flex-col gap-1">
          {items.map((key) => {
            const m = { key };
            const count = badges[m.key] ?? 0;
            const on = m.key === active;
            const soon = !MENU_PATH[m.key]; // no page yet: say so instead of a button that does nothing
            return (
              <li key={m.key}>
                <button
                  type="button"
                  disabled={soon}
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onNavigate(m.key)}
                  className={`flex min-h-tap w-full items-center justify-between rounded-image px-3 text-left text-body ${on ? 'bg-shopGreen font-semibold' : soon ? 'text-white/60' : 'hover:bg-shopGreen/50'}`}
                >
                  <span>{s.menu[m.key]}</span>
                  {soon ? <span className="text-caption">{s.soon}</span> : null}
                  {count > 0 ? <span className="rounded-chip bg-turmeric px-2 text-caption font-semibold text-text">{count}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-2 px-3 pt-4">
          {onLang ? (
            <div className="flex rounded-chip bg-shopGreen/60 p-1">
              {LANGS.map((l) => (
                <button key={l.key} type="button" lang={l.key} aria-pressed={lang === l.key} onClick={() => onLang(l.key)}
                  className={`min-h-tap flex-1 rounded-chip px-2 text-small font-semibold ${lang === l.key ? 'bg-white text-headerGreen' : 'text-white'}`}>{l.name}</button>
              ))}
            </div>
          ) : null}
          <p className="text-small text-white/80">{`${s.signedInAs} ${joined(' · ', userName, s.roles[role])}`}</p>
          {onSignOut ? <button type="button" onClick={onSignOut} className="min-h-tap rounded-button border border-white/60 px-3 text-small font-semibold text-white">{s.signOut}</button> : null}
        </div>
      </nav>
      <main className="min-w-0 flex-1 p-4">{children}</main>
    </div>
  );
}
