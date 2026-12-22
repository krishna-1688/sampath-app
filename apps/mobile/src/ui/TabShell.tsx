import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { t } from '@sampath/shared';
import { BottomNav, type NavKey } from './BottomNav';
import { CartBar } from './CartBar';
import { useLang } from '../i18n';
import { useCart } from '../stores/cart';
import { useQuote } from '../features/cart/useQuote';
import { orderGap } from '../features/cart/orderGap';

const ROUTES: Record<NavKey, string> = { home: '/', categories: '/categories', orders: '/orders', account: '/account' };

/** Cart bar floating over the page (D-031), shown only while the cart has items. `aboveNav`: the bottom bar is under it. */
export function ShellCartBar({ aboveNav = false }: { aboveNav?: boolean }) {
  const insets = useSafeAreaInsets();
  const lang = useLang();
  const s = t(lang).shell.cart;
  const count = useCart((c) => c.cart.reduce((n, l) => n + l.qty, 0));
  const { quote } = useQuote();
  // Pictures come with the quote, in the order the cart holds the lines.
  const thumbs = (quote?.lines ?? []).map((l) => ({ id: l.variant_id, image: l.image ?? null, name: l.name_en }));
  const gap = quote?.zone ? orderGap(lang, quote) : null;
  return (
    <View pointerEvents="box-none" style={[styles.float, { bottom: aboveNav ? 0 : insets.bottom }]}>
    <CartBar
      thumbs={thumbs}
      itemCount={count}
      // The items without the delivery fee: what the minimum and free delivery are counted on, so the numbers in the bar add up.
      total={quote ? quote.subtotal - quote.promo_discount : null}
      freeDeliveryGap={quote?.zone ? quote.free_delivery_gap : null}
      below={gap?.title ? { title: gap.title, note: gap.note, progress: gap.progress } : null}
      labels={{
        items: (n) => (n === 1 ? s.oneItem : s.items.replace('{n}', String(n))),
        moreForFree: (amount) => s.moreForFree.replace('{amount}', amount),
        free: s.free,
        viewCart: s.view,
      }}
      onOpenCart={() => router.push('/cart' as never)}
    />
    </View>
  );
}

// M14.7a: the four main screens (Home, Categories, Orders, Account) share the bottom bar.
// `away`: shown on a screen that is not the tab itself (empty cart, design 14b), so every tab navigates.
export function TabShell({ active, cartBar = false, away = false, children }: { active: NavKey; cartBar?: boolean; away?: boolean; children: ReactNode }) {
  const lang = useLang();
  const n = t(lang).shell.nav;
  return (
    <View style={styles.shell}>
      <View style={styles.body}>
        {children}
        {cartBar ? <ShellCartBar aboveNav /> : null}
      </View>
      <BottomNav
        active={active}
        labels={{ main: n.main, home: n.home, categories: n.categories, orders: n.orders, account: n.account }}
        onSelect={(k) => {
          if (away || k !== active) router.navigate(ROUTES[k] as never);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  body: { flex: 1 },
  float: { position: 'absolute', left: 0, right: 0 },
});
