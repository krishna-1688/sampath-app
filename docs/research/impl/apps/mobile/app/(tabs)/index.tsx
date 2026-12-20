import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { nextSlot, pickName, pickTitle, slotLabel, type Lang } from '@sampath/shared';
import type { HomeSection } from '@sampath/api';
import { api } from '../../src/lib/api';
import { ProductCard } from '../../src/components/ProductCard';

// The server decides the sections and their order (home_feed); the app only knows how to draw each kind.
export default function Home() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const feed = useQuery({ queryKey: ['home_feed'], queryFn: () => api.homeFeed(), staleTime: 5 * 60_000 });
  const slot = nextSlot(new Date());
  return (
    <View className="flex-1 bg-white">
      <View className="bg-rose-900 px-4 pb-3 pt-2">
        <Text className="text-amber-200">{slot.day === 'today' ? t('slotToday') : t('slotTomorrow')} {slotLabel(slot)}</Text>
        <Pressable onPress={() => router.push('/search')} className="mt-2 min-h-[44px] justify-center rounded-xl bg-white px-3">
          <Text className="text-stone-500">{t('searchHint')}</Text>
        </Pressable>
      </View>
      <FlashList
        data={feed.data ?? []}
        keyExtractor={s => String(s.id)}
        estimatedItemSize={220}
        onRefresh={feed.refetch}
        refreshing={feed.isRefetching}
        renderItem={({ item }) => <Section s={item} lang={lang} />}
        contentContainerStyle={{ padding: 12 }}
      />
    </View>
  );
}

function Section({ s, lang }: { s: HomeSection; lang: Lang }) {
  const title = pickTitle(s, lang);
  switch (s.kind) {
    case 'banner_carousel':
      return (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} className="mb-3">
          {s.items.map((b, i) => (
            <Pressable key={i} onPress={() => openLink(b.link)} className="mr-3 h-32 w-80 justify-between rounded-2xl bg-rose-800 p-4">
              <Text className="text-2xl font-bold text-white">{pickTitle(b, lang)}</Text>
              {b.sponsor && <Text className="text-xs text-white/80">Ad · {b.sponsor}</Text>}
            </Pressable>
          ))}
        </ScrollView>
      );
    case 'list_photo_cta':
      return (
        <Pressable onPress={() => router.push('/list-photo')} className="mb-3 rounded-2xl border-2 border-dashed border-rose-900 bg-amber-50 p-3">
          <Text className="text-base font-semibold text-rose-900">{title}</Text>
        </Pressable>
      );
    case 'category_grid':
      return (
        <View className="mb-3">
          <Text className="mb-2 text-xl font-bold">{title}</Text>
          <View className="flex-row flex-wrap gap-2">
            {s.items.map(c => (
              <Pressable key={c.id} onPress={() => router.push(`/category/${c.id}`)} className="w-[31%] items-center">
                <View className="aspect-square w-full rounded-xl bg-amber-100" />
                <Text numberOfLines={2} className="text-center text-xs">{pickName(c, lang)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
    case 'kit_rail':
      return null;
    default:
      return (
        <View className="mb-3">
          <Text className="mb-2 text-xl font-bold">{title}</Text>
          <FlatList horizontal data={s.items} keyExtractor={i => i.id} showsHorizontalScrollIndicator={false}
            ItemSeparatorComponent={() => <View className="w-2" />}
            renderItem={({ item }) => <ProductCard item={item} note={s.kind === 'buy_again' ? `${item.times}×` : undefined} />} />
        </View>
      );
  }
}

function openLink(link: string) {
  const [kind, id] = link.split(':');
  if (kind === 'category') router.push(`/category/${id}`);
  if (kind === 'kit') router.push(`/kit/${id}`);
}
