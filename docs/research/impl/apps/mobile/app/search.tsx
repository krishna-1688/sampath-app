import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { pickName, rupees, type Lang } from '@sampath/shared';
import { api } from '../src/lib/api';
import { ProductCard } from '../src/components/ProductCard';

const useDebounced = <T,>(v: T, ms: number) => {
  const [d, setD] = useState(v);
  useEffect(() => { const h = setTimeout(() => setD(v), ms); return () => clearTimeout(h); }, [v, ms]);
  return d;
};

export default function Search() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState('');
  const typed = useDebounced(text, 150);
  const suggest = useQuery({ queryKey: ['suggest', typed], queryFn: () => api.suggest(typed), enabled: !!typed.trim() && typed !== submitted });
  const results = useQuery({ queryKey: ['search', submitted], queryFn: () => api.search(submitted), enabled: !!submitted.trim() });
  const ask = useMutation({ mutationFn: (q: string) => api.requestProduct(q) });
  const r = results.data;

  return (
    <View className="flex-1 bg-white p-3">
      <TextInput autoFocus value={text} onChangeText={setText} onSubmitEditing={() => setSubmitted(text)} returnKeyType="search"
        placeholder={t('searchHint')} className="min-h-[48px] rounded-xl border border-stone-300 px-3 text-base" />

      {suggest.data && text !== submitted && (
        <View className="mt-1 rounded-xl border border-stone-200">
          {suggest.data.queries.map(q => <Row key={q} label={`⌕ ${q}`} onPress={() => { setText(q); setSubmitted(q); }} />)}
          {suggest.data.categories.map(c => <Row key={c.id} label={pickName(c, lang)} hint={t('categories')} onPress={() => router.push(`/category/${c.id}`)} />)}
          {suggest.data.products.map(p => <Row key={p.id} label={pickName(p, lang)} hint={p.from_price != null ? rupees(p.from_price) : ''} onPress={() => router.push(`/product/${p.id}`)} />)}
        </View>
      )}

      {r?.corrected && <Text className="my-2 text-stone-600">{t('showingFor')} <Text className="font-semibold">{r.showing_for}</Text></Text>}

      {r?.can_request ? (
        <View className="items-center py-10">
          <Text className="text-lg font-semibold">{t('noResults')}</Text>
          <Pressable disabled={ask.isSuccess} onPress={() => ask.mutate(submitted)} className="mt-3 min-h-[48px] justify-center rounded-xl bg-rose-900 px-5">
            <Text className="font-semibold text-white">{ask.isSuccess ? t('asked') : t('askShop')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlashList data={r?.items ?? []} numColumns={3} estimatedItemSize={230} keyExtractor={i => i.id}
          renderItem={({ item }) => <View className="p-1"><ProductCard item={item} /></View>} />
      )}
    </View>
  );
}

function Row({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="min-h-[44px] flex-row items-center justify-between border-b border-stone-100 px-3">
      <Text>{label}</Text>{hint ? <Text className="text-xs text-stone-500">{hint}</Text> : null}
    </Pressable>
  );
}
