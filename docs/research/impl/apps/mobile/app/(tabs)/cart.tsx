import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { nextSlot, pickName, pickTitle, rupees, slotLabel, type Lang } from '@sampath/shared';
import { api } from '../../src/lib/api';
import { useCart } from '../../src/lib/cart-store';
import { ProductCard } from '../../src/components/ProductCard';

export default function CartScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const cart = useCart(s => s.cart);
  const change = useCart(s => s.change);
  const key = JSON.stringify(cart);
  // The server prices the cart; the phone never decides a price (same function place_order will call).
  const quote = useQuery({ queryKey: ['quote', key], queryFn: () => api.quote(cart), enabled: cart.length > 0, placeholderData: p => p });
  const q = quote.data;
  const fillers = useQuery({ queryKey: ['fillers', key, q?.free_delivery_gap], queryFn: () => api.fillers(q!.free_delivery_gap, cart, 6), enabled: !!q && q.free_delivery_gap > 0 });
  const more = useQuery({ queryKey: ['cart_suggestions', key], queryFn: () => api.cartSuggestions(cart, 8), enabled: cart.length > 0 });
  const slot = nextSlot(new Date());

  if (!cart.length) return (
    <View className="flex-1 items-center justify-center bg-white">
      <Text className="text-lg font-semibold">{t('emptyCart')}</Text>
      <Pressable onPress={() => router.push('/')} className="mt-3 min-h-[48px] justify-center rounded-xl bg-rose-900 px-5"><Text className="text-white">{t('home')}</Text></Pressable>
    </View>
  );
  if (!q) return null;
  const paid = q.subtotal - q.promo_discount;
  const pct = Math.min(100, (paid / Math.max(paid + q.free_delivery_gap, 1)) * 100);

  return (
    <ScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 12, paddingBottom: 40 }}>
      <View className="overflow-hidden rounded-xl bg-amber-50 p-3">
        <Text>{q.free_delivery_gap > 0 ? `${t('freeDeliveryGap')}: ${rupees(q.free_delivery_gap)}` : `${t('freeDelivery')} ✓`}</Text>
        <View className="absolute bottom-0 left-0 h-1 bg-green-700" style={{ width: `${pct}%` }} />
      </View>
      {!!fillers.data?.length && <Rail title={t('freeDeliveryGap')} data={fillers.data} />}

      {q.lines.map(l => (
        <View key={l.variant_id} className={`flex-row items-center gap-3 border-b border-stone-100 py-2 ${l.available ? '' : 'opacity-60'}`}>
          <View className="flex-1">
            <Text className="font-semibold">{pickName(l, lang)}</Text>
            <Text className="text-xs text-stone-500">{l.size}{l.issue === 'unavailable' ? ` · ${t('unavailable')}` : l.issue === 'max_qty' ? ` · max ${l.qty}` : ''}</Text>
          </View>
          <View className="flex-row items-center rounded-lg bg-rose-900">
            <Pressable onPress={() => change({ variantId: l.variant_id, productId: l.product_id }, -1)} className="px-3 py-2"><Text className="text-white">−</Text></Pressable>
            <Text className="text-white">{l.asked_qty}</Text>
            <Pressable onPress={() => change({ variantId: l.variant_id, productId: l.product_id }, 1)} className="px-3 py-2"><Text className="text-white">+</Text></Pressable>
          </View>
          <Text className="w-16 text-right font-semibold">{rupees(l.line_total)}</Text>
        </View>
      ))}

      {q.nudges.map(n => (
        <Text key={n.promo_id} className="mt-2 rounded-lg border-l-4 border-red-600 bg-amber-50 p-2">
          {n.kind === 'add_qty' ? `+${n.qty}` : `+${rupees(n.amount!)}`} → {pickTitle(n, lang)}
        </Text>
      ))}
      {!!more.data?.length && <Rail title={t('youMayNeed')} data={more.data} />}

      <View className="mt-4 rounded-2xl border border-stone-200 p-3">
        <Row k={t('subtotal')} v={rupees(q.subtotal)} />
        {q.savings_vs_mrp > 0 && <Row k={t('savings')} v={`−${rupees(q.savings_vs_mrp)}`} />}
        {q.promotions.map(p => <Row key={p.id} k={pickTitle(p, lang)} v={`−${rupees(p.amount)}`} />)}
        <Row k={t('deliveryFee')} v={q.delivery_fee ? rupees(q.delivery_fee) : t('freeDelivery')} />
        <Row k={t('total')} v={rupees(q.total)} bold />
        <Text className="mt-2 text-stone-500">{slot.day === 'today' ? t('slotToday') : t('slotTomorrow')} {slotLabel(slot)} · {t('cod')}</Text>
        {q.below_min && <Text className="mt-1 text-red-600">{t('minOrder')} {rupees(q.min_order)}</Text>}
        <Pressable disabled={q.below_min} onPress={() => router.push('/checkout')} className={`mt-3 min-h-[52px] items-center justify-center rounded-xl bg-rose-900 ${q.below_min ? 'opacity-40' : ''}`}>
          <Text className="font-semibold text-white">{t('checkout')} · {rupees(q.total)}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <View className="flex-row justify-between py-1"><Text className={bold ? 'font-semibold' : ''}>{k}</Text><Text className={bold ? 'font-semibold' : ''}>{v}</Text></View>
);
const Rail = ({ title, data }: { title: string; data: import('@sampath/api').Item[] }) => (
  <View className="mt-4"><Text className="mb-2 text-lg font-bold">{title}</Text>
    <FlatList horizontal data={data} keyExtractor={x => x.id} renderItem={({ item }) => <ProductCard item={item} />}
      ItemSeparatorComponent={() => <View className="w-2" />} showsHorizontalScrollIndicator={false} /></View>
);
