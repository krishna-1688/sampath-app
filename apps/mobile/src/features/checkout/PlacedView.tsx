import { StyleSheet, View } from 'react-native';
import { colors, radii, rupees, t, type Lang } from '@sampath/shared';
import type { PlacedOrder } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { slotLabelText } from './SlotSheet';

export interface PlacedViewProps {
  lang: Lang;
  order: PlacedOrder;
  today: string;
  payMode: 'cash' | 'upi';
  missingRule: 'call' | 'replace' | 'remove';
  onTrack: () => void;
  onHome: () => void;
}

export function PlacedView({ lang, order, today, onTrack, onHome }: PlacedViewProps) {
  const s = t(lang).placed;
  return (
    <View style={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <View style={styles.card}>
        <AppText variant="small" color={colors.textMuted}>{s.number}</AppText>
        <AppText variant="price" style={styles.big}>#{order.order_id}</AppText>
        <AppText variant="bodyStrong">{s.arrives} {slotLabelText({ day: order.slot_day, part: order.slot_part }, today, lang)}</AppText>
        <View style={styles.row}>
          <AppText variant="body">{s.toPay}</AppText>
          <AppText variant="price">{rupees(order.total)}</AppText>
        </View>
      </View>
      <AppText variant="small" color={colors.textMuted}>{s.untilPicking}</AppText>
      <Button label={s.track} onPress={onTrack} />
      <Button label={s.home} variant="secondary" onPress={onHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 14, justifyContent: 'center' },
  card: { backgroundColor: colors.shopGreenTint, borderRadius: radii.surface, padding: 16, gap: 6 },
  big: { fontSize: 28 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
});
