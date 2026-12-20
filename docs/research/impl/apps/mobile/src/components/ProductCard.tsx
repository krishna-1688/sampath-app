import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickName, rupees, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { useCart } from '../lib/cart-store';

export function ProductCard({ item, note }: { item: Item; note?: string }) {
  const { t, i18n } = useTranslation();
  const v = item.variants.find(x => x.id === item.suggested_variant_id) ?? item.variants.find(x => x.available) ?? item.variants[0];
  const qty = useCart(s => (v ? s.qty(v.id) : 0));
  const change = useCart(s => s.change);
  if (!v) return null;
  const line = { variantId: v.id, productId: item.id };
  return (
    <View className={`w-32 rounded-2xl border border-stone-200 bg-white p-2 ${item.available ? '' : 'opacity-50'}`}>
      <Pressable onPress={() => router.push(`/product/${item.id}`)} accessibilityRole="button">
        <View className="aspect-square items-center justify-center rounded-xl bg-amber-100">
          <Text className="text-3xl font-bold text-amber-900">{pickName(item, 'ta').slice(0, 2)}</Text>
        </View>
        {v.off_pct > 0 && <Text className="absolute left-1 top-1 rounded bg-red-600 px-1.5 text-xs text-white">{v.off_pct}% off</Text>}
        <Text numberOfLines={2} className="mt-1 min-h-[34px] text-sm font-semibold">{pickName(item, i18n.language as Lang)}</Text>
        <Text className="text-xs text-stone-500">{v.size}{note ? ` · ${note}` : ''}</Text>
      </Pressable>
      <View className="mt-1 flex-row items-center justify-between">
        <View>
          <Text className="font-semibold">{rupees(v.price)}</Text>
          {v.mrp > v.price && <Text className="text-xs text-stone-500 line-through">{rupees(v.mrp)}</Text>}
        </View>
        {!v.available ? <Text className="text-xs text-red-600">{t('unavailable')}</Text>
          : qty === 0 ? (
            <Pressable onPress={() => change(line, 1, v.max_qty)} className="min-h-[40px] justify-center rounded-lg border border-rose-900 px-3">
              <Text className="font-semibold text-rose-900">{t('add')}</Text>
            </Pressable>
          ) : (
            <View className="min-h-[40px] flex-row items-center rounded-lg bg-rose-900">
              <Pressable onPress={() => change(line, -1)} className="px-2.5" accessibilityLabel="less"><Text className="text-lg text-white">−</Text></Pressable>
              <Text className="font-semibold text-white">{qty}</Text>
              <Pressable onPress={() => change(line, 1, v.max_qty)} className="px-2.5" accessibilityLabel="more"><Text className="text-lg text-white">+</Text></Pressable>
            </View>
          )}
      </View>
    </View>
  );
}
