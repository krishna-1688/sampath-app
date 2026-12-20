import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { pickName, rupees, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { api } from '../../src/lib/api';
import { useCart } from '../../src/lib/cart-store';
import { ProductCard } from '../../src/components/ProductCard';

export default function Product() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const item = useQuery({ queryKey: ['product', id], queryFn: () => api.product(id) });
  const similar = useQuery({ queryKey: ['similar', id], queryFn: () => api.similar(id) });
  const together = useQuery({ queryKey: ['together', id], queryFn: () => api.boughtTogether(id) });
  useEffect(() => { api.logView(id).catch(() => {}); }, [id]); // signed-out users have no history; ignore
  const [variantId, setVariantId] = useState<string>();
  const change = useCart(s => s.change);
  const i = item.data;
  const v = i?.variants.find(x => x.id === variantId) ?? i?.variants.find(x => x.available) ?? i?.variants[0];
  const qty = useCart(s => (v ? s.qty(v.id) : 0));
  if (!i || !v) return null;

  return (
    <ScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 16 }}>
      <View className="mx-auto aspect-square w-56 rounded-2xl bg-amber-100" />
      <Text className="mt-3 text-center text-2xl font-bold">{pickName(i, lang)}</Text>
      <Text className="text-center text-stone-500">{lang === 'ta' ? i.name_en : i.name_ta}{i.brand ? ` · ${i.brand}` : ''}</Text>
      <View className="mt-3 flex-row flex-wrap justify-center gap-2">
        {i.variants.map(x => (
          <Pressable key={x.id} disabled={!x.available} onPress={() => setVariantId(x.id)}
            className={`min-w-[84px] rounded-xl border p-2 ${x.id === v.id ? 'border-rose-900 bg-amber-50' : 'border-stone-200'} ${x.available ? '' : 'opacity-40'}`}>
            <Text className="font-semibold">{x.size}</Text><Text>{rupees(x.price)}</Text>
            {x.off_pct > 0 && <Text className="text-xs text-red-600">{x.off_pct}% off</Text>}
          </Pressable>
        ))}
      </View>
      <View className="mt-4 flex-row items-center justify-between rounded-2xl border border-stone-200 p-3">
        <Text className="text-lg font-semibold">{rupees(v.price)}{v.mrp > v.price ? <Text className="text-sm text-stone-500 line-through"> {rupees(v.mrp)}</Text> : null}</Text>
        <Pressable disabled={!v.available} onPress={() => change({ variantId: v.id, productId: i.id }, 1, v.max_qty)}
          className="min-h-[48px] justify-center rounded-xl bg-rose-900 px-5">
          <Text className="font-semibold text-white">{v.available ? (qty ? `${t('add')} (${qty})` : t('add')) : t('unavailable')}</Text>
        </Pressable>
      </View>
      <Rail title={t('together')} items={together.data} />
      <Rail title={t('similar')} items={similar.data} />
    </ScrollView>
  );
}

function Rail({ title, items }: { title: string; items?: Item[] }) {
  if (!items?.length) return null;
  return (
    <View className="mt-5">
      <Text className="mb-2 text-xl font-bold">{title}</Text>
      <FlatList horizontal data={items} keyExtractor={x => x.id} ItemSeparatorComponent={() => <View className="w-2" />}
        renderItem={({ item }) => <ProductCard item={item} />} showsHorizontalScrollIndicator={false} />
    </View>
  );
}
