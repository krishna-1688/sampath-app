import type { ReactNode } from 'react';
import { t, type Lang } from '@sampath/shared';

export type MenuKey =
  | 'board' | 'phoneOrder' | 'lists' | 'picking' | 'products' | 'suppliers'
  | 'slots' | 'zones' | 'customers' | 'riders' | 'banners' | 'reports';
export type StaffRole = 'owner' | 'picker' | 'billing';

// Order is the shop design's side menu (A1). ownerOnly items are hidden from picker and billing
// (ARCHITECTURE §7: only the owner changes prices, zones, roles, suppliers and settles cash).
// Which items staff may see is provisional: OQ-21.
export const MENU: { key: MenuKey; ownerOnly: boolean }[] = [
  { key: 'board', ownerOnly: false },
  { key: 'phoneOrder', ownerOnly: false },
  { key: 'lists', ownerOnly: false },
  { key: 'picking', ownerOnly: false },
  { key: 'products', ownerOnly: false },
  { key: 'suppliers', ownerOnly: true },
  { key: 'slots', ownerOnly: false },
  { key: 'zones', ownerOnly: true },
  { key: 'customers', ownerOnly: false },
  { key: 'riders', ownerOnly: true },
  { key: 'banners', ownerOnly: true },
  { key: 'reports', ownerOnly: true },
];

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
  const items = MENU.filter((m) => role === 'owner' || !m.ownerOnly);
  return (
    <div className="flex min-h-screen bg-page text-text">
      <nav aria-label="Main" style={{ width: 240 }} className="flex shrink-0 flex-col gap-1 bg-headerGreen p-3 text-white">
        <ul className="flex flex-col gap-1">
          {items.map((m) => {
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
