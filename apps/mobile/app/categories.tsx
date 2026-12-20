import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import type { HomeSection } from '@sampath/api';
import { HomeView } from '../src/features/home/HomeView';
import { useLang } from '../src/i18n';
import { getDiscoveryService } from '../src/discoveryService';

// All categories (design 8): the category grid from the home feed, nothing else.
export default function Categories() {
  const lang = useLang();
  const [sections, setSections] = useState<HomeSection[]>([]);
  useEffect(() => {
    getDiscoveryService()?.homeFeed().then((s) => setSections(s.filter((x) => x.kind === 'category_grid'))).catch(() => {});
  }, []);
  const noop = () => {};
  return (
    <HomeView sections={sections} lang={lang} signedIn={false} offline={false} qtyOf={() => 0}
      onOpenCategory={(id) => router.push(`/category/${id}` as never)} onOpenProduct={noop} onSearch={() => router.push('/search' as never)}
      onSendList={() => router.push('/list-photo' as never)} onAdd={noop} onChange={noop} onRemove={noop} onOpenSizes={noop} onNotify={noop} />
  );
}
