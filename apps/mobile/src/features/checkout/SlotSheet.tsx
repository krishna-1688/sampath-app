import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, t, tap, type Lang } from '@sampath/shared';
import type { SlotOption } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Sheet } from '../../ui/Sheet';

/** "Only N places left" shows at N or below (OQ-30). Above it we show the plain count: no fake pressure. */
export const LOW_PLACES = 3;

type Part = 'morning' | 'evening';
export interface SlotChoice { day: string; part: Part }

/** "Today, 4 – 7 PM" / "Tomorrow, 10 AM – 1 PM"; other days show the date. */
export function slotLabelText(s: Pick<SlotOption, 'day' | 'part'>, today: string, lang: Lang): string {
  const c = t(lang).slotSheet;
  const tomorrow = new Date(new Date(`${today}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
  const day = s.day === today ? c.today : s.day === tomorrow ? c.tomorrow : s.day;
  return `${day}, ${s.part === 'morning' ? c.morning : c.evening}`;
}

export interface SlotSheetProps {
  visible: boolean;
  lang: Lang;
  /** Today's date in IST, "YYYY-MM-DD". */
  today: string;
  slots: SlotOption[];
  selected: SlotChoice | null;
  onSelect: (c: SlotChoice) => void;
  onClose: () => void;
}

export function SlotSheet({ visible, lang, today, slots, selected, onSelect, onClose }: SlotSheetProps) {
  const c = t(lang).slotSheet;
  return (
    <Sheet visible={visible} onClose={onClose} title={c.title}>
      <View style={styles.list}>
        {slots.map((s) => {
          const blocked = s.full || s.closed;
          const on = selected?.day === s.day && selected.part === s.part;
          const note = s.closed ? c.closed : s.full ? c.full : s.left <= LOW_PLACES ? c.onlyLeft.replace('{n}', String(s.left)) : c.left.replace('{n}', String(s.left));
          const label = `${slotLabelText(s, today, lang)} · ${note}`;
          return (
            <Pressable
              key={`${s.day}-${s.part}`}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: on, disabled: blocked }}
              disabled={blocked}
              onPress={() => onSelect({ day: s.day, part: s.part })}
              style={[styles.row, on ? styles.on : styles.off, blocked && styles.dim]}
            >
              <AppText variant="bodyStrong">{slotLabelText(s, today, lang)}</AppText>
              <AppText variant="small" color={blocked ? colors.kumkum : colors.textMuted}>
                {s.earliest && !blocked ? `${c.earliest} · ${note}` : note}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { minHeight: tap.min + 12, borderRadius: radii.image, padding: 12, justifyContent: 'center', gap: 2 },
  on: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  off: { borderWidth: 1, borderColor: colors.chipBorder },
  dim: { opacity: 0.6 },
});
