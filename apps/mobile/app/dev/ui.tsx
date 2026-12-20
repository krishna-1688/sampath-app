import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { colors, t, type Lang } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { AppText } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { Chip } from '../../src/ui/Chip';
import { Tag } from '../../src/ui/Tag';
import { Stepper } from '../../src/ui/Stepper';
import { ItemCard, type ItemCardLabels } from '../../src/ui/ItemCard';
import { Skeleton } from '../../src/ui/Skeleton';
import { EmptyState } from '../../src/ui/EmptyState';
import { CartBar } from '../../src/ui/CartBar';
import { BottomNav } from '../../src/ui/BottomNav';

// Hidden developer screen (Gate M1): every shared component in Tamil and English.
// Sample data only. TODO(M3): hide this route in production builds.
const variant = (o: Partial<Item['variants'][number]> = {}) => ({
  id: 'v1', size: '5 kg', price: 315, mrp: 350, available: true, max_qty: 10, off_pct: 10, ...o,
});
const rice: Item = {
  id: 'p1', name_ta: 'பொன்னி பச்சரிசி', name_en: 'Ponni raw rice', brand: null, category_id: 1,
  image: null, available: true, variants: [variant()],
};
const oil: Item = {
  id: 'p2', name_ta: 'நல்லெண்ணெய்', name_en: 'Gingelly oil', brand: null, category_id: 2, image: null, available: true,
  variants: [variant({ id: 'v2', size: '500 ml', price: 180, mrp: 195 }), variant({ id: 'v3', size: '1 L', price: 350, mrp: 380 })],
};
const gone: Item = { ...rice, id: 'p3', available: false, variants: [variant({ id: 'v4', available: false })] };

export default function DevUi() {
  const [lang, setLang] = useState<Lang>('ta');
  const [qty, setQty] = useState(1);
  const s = t(lang);
  const labels: ItemCardLabels = {
    add: s.add,
    notify: lang === 'ta' ? 'எனக்குச் சொல்லுங்கள்' : 'Notify me',
    unavailable: s.unavailable,
    off: (n) => `${n}% OFF`,
    sizes: lang === 'ta' ? 'அளவைத் தேர்வு செய்' : 'Choose size',
    stepper: {
      increase: lang === 'ta' ? 'ஒன்று கூட்டு' : 'Add one',
      decrease: lang === 'ta' ? 'ஒன்று குறை' : 'Remove one',
      max: lang === 'ta' ? 'அதிகபட்சம்' : 'Maximum reached',
      value: (n) => `${n}`,
    },
  };
  const noop = () => {};
  return (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="தமிழ்" selected={lang === 'ta'} onPress={() => setLang('ta')} />
        <Chip label="English" selected={lang === 'en'} onPress={() => setLang('en')} />
      </View>
      <AppText variant="title">Sampath</AppText>
      <AppText variant="section">{s.categories}</AppText>
      <AppText variant="body">நல்லெண்ணெய் Gingelly oil</AppText>
      <AppText variant="price">₹1,25,000</AppText>
      <Button label={s.checkout} onPress={noop} />
      <Button label={s.askShop} variant="secondary" onPress={noop} />
      <Button label={s.checkout} disabled onPress={noop} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Tag variant="offer" label="7% OFF" />
        <Tag variant="bestValue" label="BEST VALUE" />
        <Tag variant="free" label="FREE DELIVERY" />
        <Tag variant="full" label="FULL" />
        <Tag variant="swapped" label="SWAPPED" />
      </View>
      <Stepper value={qty} max={5} onChange={setQty} onRemove={() => setQty(1)} labels={labels.stepper} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <ItemCard item={rice} lang={lang} qty={qty} labels={labels} onPress={noop} onAdd={noop} onChange={(_, n) => setQty(n)} onRemove={noop} onOpenSizes={noop} onNotify={noop} />
        </View>
        <View style={{ flex: 1 }}>
          <ItemCard item={oil} lang={lang} qty={0} labels={labels} onPress={noop} onAdd={noop} onChange={noop} onRemove={noop} onOpenSizes={noop} onNotify={noop} />
        </View>
        <View style={{ flex: 1 }}>
          <ItemCard item={gone} lang={lang} qty={0} labels={labels} onPress={noop} onAdd={noop} onChange={noop} onRemove={noop} onOpenSizes={noop} onNotify={noop} />
        </View>
      </View>
      <Skeleton rows={2} />
      <EmptyState title={s.emptyCart} actionLabel={s.addMore} onAction={noop} />
      <View testID="gallery-cartbar">
        <CartBar
          itemCount={3}
          total={300}
          freeDeliveryGap={200}
          onOpenCart={noop}
          labels={{ items: (n) => `${n} ${lang === 'ta' ? 'பொருட்கள்' : 'items'}`, moreForFree: (a) => `${a} ${s.freeDeliveryGap}`, free: s.freeDelivery, viewCart: s.cart }}
        />
      </View>
      <View testID="gallery-nav">
        <BottomNav active="home" onSelect={noop} labels={{ home: s.home, categories: s.categories, orders: lang === 'ta' ? 'ஆர்டர்கள்' : 'Orders', account: lang === 'ta' ? 'கணக்கு' : 'Account', main: 'Main' }} />
      </View>
    </ScrollView>
  );
}
