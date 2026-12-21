import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { t } from '@sampath/shared';
import { BottomNav, type NavKey } from './BottomNav';
import { CartBar } from './CartBar';
import { useLang } from '../i18n';
import { useCart } from '../stores/cart';
import { useQuote } from '../features/cart/useQuote';

const ROUTES: Record<NavKey, string> = { home: '/', categories: '/categories', orders: '/orders', account: '/account' };

/** Cart bar over the bottom bar (designs 7, 8, 9: component "cart bar"). Shown only while the cart has items. */
export function ShellCartBar() {
  const lang = useLang();
  const s = t(lang).shell.cart;
  const count = useCart((c) => c.cart.reduce((n, l) => n + l.qty, 0));
  const { quote } = useQuote();
  if (count === 0) return null;
  return (
    <CartBar
      itemCount={count}
      total={quote ? quote.total : null}
      freeDeliveryGap={quote?.zone ? quote.free_delivery_gap : null}
      labels={{
        items: (n) => (n === 1 ? s.oneItem : s.items.replace('{n}', String(n))),
        moreForFree: (amount) => s.moreForFree.replace('{amount}', amount),
        free: s.free,
        viewCart: s.view,
      }}
      onOpenCart={() => router.push('/cart' as never)}
    />
  );
}

// M14.7a: the four main screens (Home, Categories, Orders, Account) share the bottom bar.
// `away`: shown on a screen that is not the tab itself (empty cart, design 14b), so every tab navigates.
export function TabShell({ active, cartBar = false, away = false, children }: { active: NavKey; cartBar?: boolean; away?: boolean; children: ReactNode }) {
  const lang = useLang();
  const n = t(lang).shell.nav;
  return (
    <View style={styles.shell}>
      <View style={styles.body}>{children}</View>
      {cartBar ? <ShellCartBar /> : null}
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
});
