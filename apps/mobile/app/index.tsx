import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import type { HomeSection } from '@sampath/api';
import { colors } from '@sampath/shared';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';
import { HomeView } from '../src/features/home/HomeView';
import { setLang, useLang } from '../src/i18n';
import { useShopPhone } from '../src/features/shop/useShopPhone';
import { getAddressService } from '../src/addressService';
import { getAccountService } from '../src/accountService';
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
  const signedIn = !!session && !session.expired;
  const shopPhone = useShopPhone();
  const [address, setAddress] = useState<{ label: string; line: string } | null>(null);
  const [initial, setInitial] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn) { setAddress(null); setInitial(null); return; }
    let live = true;
    void getAddressService()?.mine().then((list) => {
      const a = list.find((x) => x.is_default) ?? list[0];
      if (live) setAddress(a ? { label: a.label, line: [a.landmark, a.village].filter(Boolean).join(', ') } : null);
    }).catch(() => undefined);
    void getAccountService()?.me().then((me) => { if (live) setInitial(me.name ? me.name.trim().charAt(0).toUpperCase() : null); }).catch(() => undefined);
    return () => { live = false; };
  }, [signedIn]);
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
      <SizeSheetHost items={homeItems} lang={lang} onAdd={handlers.onAdd} onChange={handlers.onChange} onRemove={handlers.onRemove}>
      {(sz) => (
      <HomeView
        sections={sections}
        lang={lang}
        signedIn={signedIn}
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
        now={new Date()}
        address={address}
        initial={initial}
        shopPhone={shopPhone}
        onSetLocation={() => router.push((signedIn ? '/account/addresses' : '/address/pin') as never)}
        onToggleLang={() => void setLang(lang === 'ta' ? 'en' : 'ta')}
        onOpenAccount={() => router.navigate('/account' as never)}
        onSeeAllCategories={() => router.navigate('/categories' as never)}
        onPastOrders={() => router.navigate('/orders' as never)}
        onOpenBanner={(link) => router.push(link as never)}
        onCall={(phone) => void Linking.openURL(`tel:${phone}`)}
      />
      )}
      </SizeSheetHost>
    </TabShell>
    </Screen>
  );
}
