import type { ReactNode } from 'react';
import { t, type Lang } from '@sampath/shared';

import { menuFor, MENU_KEYS, type MenuKey, type StaffRole } from '../auth/guard';
export type { MenuKey, StaffRole };

/** Every item, in the design order (A1). What each role sees is decided in auth/guard.ts. */
export const MENU: { key: MenuKey }[] = MENU_KEYS.map((key) => ({ key }));


export interface ShellProps {
  role: StaffRole;
  userName: string;
  lang: Lang;
  active: MenuKey;
  badges?: Partial<Record<MenuKey, number>>;
  onNavigate: (key: MenuKey) => void;
  children: ReactNode;
}

export function Shell({ role, userName, lang, active, badges = {}, onNavigate, children }: ShellProps) {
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
            return (
              <li key={m.key}>
                <button
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onNavigate(m.key)}
                  className={`flex min-h-tap w-full items-center justify-between rounded-image px-3 text-left text-body ${on ? 'bg-shopGreen font-semibold' : 'hover:bg-shopGreen/50'}`}
                >
                  <span>{s.menu[m.key]}</span>
                  {count > 0 ? <span className="rounded-chip bg-turmeric px-2 text-caption font-semibold text-text">{count}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-auto px-3 pt-4 text-small text-white/80">{`${s.signedInAs} ${userName} · ${s.roles[role]}`}</p>
      </nav>
      <main className="min-w-0 flex-1 p-4">{children}</main>
    </div>
  );
}
