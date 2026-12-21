import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import type { HomeSection } from '@sampath/api';
import { colors } from '@sampath/shared';
import { AppText } from '../src/ui/Text';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';
import { HomeView } from '../src/features/home/HomeView';
import { SlotHeader } from '../src/features/home/SlotHeader';
import { useLang } from '../src/i18n';
import { useSession } from '../src/auth/session';
import { useCart } from '../src/stores/cart';
import { SizeSheetHost } from '../src/features/product/SizeSheetHost';
import { makeCartHandlers } from '../src/stores/cartActions';
import { getDiscoveryService } from '../src/discoveryService';
import { rememberItems, useCached } from '../src/lib/query';

// Home (design 7). Works signed out (D-008): no address yet, so the header says "Set your location".
export default function Home() {
  const lang = useLang();
  const session = useSession();
  const feed = useCached<HomeSection[]>({ key: 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
  const sections = feed.data ?? [];
  const offline = feed.offline;

  const cart = useCart((c) => c.cart);
  const homeItems = sections.flatMap((sec) => (sec.kind === 'banner_carousel' || sec.kind === 'category_grid' || sec.kind === 'kit_rail' || sec.kind === 'list_photo_cta' ? [] : sec.items));
  useEffect(() => { void rememberItems(homeItems); }, [feed.data]);
  const handlers = makeCartHandlers((variantId) => {
    for (const sec of sections) {
      if (sec.kind === 'banner_carousel' || sec.kind === 'category_grid' || sec.kind === 'kit_rail' || sec.kind === 'list_photo_cta') continue;
      for (const it of sec.items) {
        const v = it.variants.find((x) => x.id === variantId);
        if (v) return { productId: it.id, maxQty: v.max_qty };
      }
    }
    return undefined;
  });
  return (
    <Screen top={colors.headerGreen}>
    <TabShell active="home" cartBar>
      <AppText variant="title" color={colors.white} style={styles.brand}>Sampath Super Market</AppText>
      <SlotHeader now={new Date()} lang={lang} address={null} />
      <SizeSheetHost items={homeItems} lang={lang} onAdd={handlers.onAdd} onChange={handlers.onChange} onRemove={handlers.onRemove}>
      {(sz) => (
      <HomeView
        sections={sections}
        lang={lang}
        signedIn={!!session && !session.expired}
        offline={offline}
        qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
        onOpenCategory={(id) => router.push(`/category/${id}` as never)}
        onOpenProduct={(id) => router.push(`/product/${id}` as never)}
        onSearch={() => router.push('/search' as never)}
        onSendList={() => router.push('/list-photo' as never)}
        onAdd={handlers.onAdd}
        onChange={handlers.onChange}
        onRemove={handlers.onRemove}
        onOpenSizes={sz.onOpenSizes}
        onNotify={sz.onNotify}
      />
      )}
      </SizeSheetHost>
    </TabShell>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  brand: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 12, fontSize: 19 },
});
