import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import type { Item } from '@sampath/api';
import { ProductView } from '../../src/features/product/ProductView';
import { slotText } from '../../src/features/home/SlotHeader';
import { useLang } from '../../src/i18n';
import { getDiscoveryService } from '../../src/discoveryService';

// Product page (design 12). Cart wiring arrives with M7.1, so add/stepper are inert until then.
export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const [item, setItem] = useState<Item | null>(null);
  const [similar, setSimilar] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string>('');

  useEffect(() => {
    const d = getDiscoveryService();
    if (!d || !id) return;
    void d.logView(id).catch(() => {});
    d.product(id).then((p) => {
      setItem(p);
      setSelected(p?.suggested_variant_id ?? p?.variants.find((v) => v.available)?.id ?? p?.variants[0]?.id ?? '');
    }).catch(() => {});
    d.similar(id).then(setSimilar).catch(() => {});
  }, [id]);

  if (!item) return null;
  const noop = () => {};
  return (
    <ProductView
      item={item}
      lang={lang}
      selectedId={selected}
      qty={0}
      similar={similar}
      arrives={slotText(new Date(), lang)}
      qtyOf={() => 0}
      onSelect={setSelected}
      onAdd={noop}
      onChange={noop}
      onRemove={noop}
      onOpenCart={() => router.push('/cart' as never)}
      onBack={() => router.back()}
      onOpenProduct={(pid) => router.push(`/product/${pid}` as never)}
      onOpenSizes={noop}
      onNotify={noop}
    />
  );
}
