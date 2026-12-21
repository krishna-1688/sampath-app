import { useCallback, type ReactNode } from 'react';
import { router } from 'expo-router';
import type { Item } from '@sampath/api';
import type { Lang } from '@sampath/shared';
import { useSession } from '../../auth/session';
import { useCart } from '../../stores/cart';
import { getDiscoveryService } from '../../discoveryService';
import { SizeSheet } from './SizeSheet';
import { useSizeSheet } from './useSizeSheet';

export interface SizeSheetHostProps {
  items: Item[];
  lang: Lang;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  children: (h: { onOpenSizes: (productId: string) => void; onNotify: (productId: string) => void }) => ReactNode;
}

/** Wraps a listing: gives its cards working "Choose size" and "Notify me", and shows the size sheet. */
export function SizeSheetHost(p: SizeSheetHostProps) {
  const session = useSession();
  const cart = useCart((c) => c.cart);
  const find = useCallback((id: string) => p.items.find((i) => i.id === id), [p.items]);
  const sheet = useSizeSheet({
    api: getDiscoveryService(),
    signedIn: !!session && !session.expired,
    onNeedLogin: () => router.push('/(auth)/phone' as never),
    find,
  });
  // A card's Notify me names the product; ask for its first sold-out size.
  const notifyProduct = (productId: string) => {
    const it = find(productId);
    const v = it?.variants.find((x) => !x.available) ?? it?.variants[0];
    if (v) void sheet.notify(v.id);
  };
  return (
    <>
      {p.children({ onOpenSizes: sheet.openSizes, onNotify: notifyProduct })}
      {sheet.item ? (
        <SizeSheet item={sheet.item} lang={p.lang} qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0} notified={sheet.notified} error={sheet.error}
          onAdd={p.onAdd} onChange={p.onChange} onRemove={p.onRemove} onNotify={(v) => void sheet.notify(v)} onClose={sheet.close} />
      ) : null}
    </>
  );
}
