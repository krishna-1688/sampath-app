import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, t, tags, tap, type Lang } from '@sampath/shared';
import type { SlotOption } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';

/** "Only N places left" shows at N or below (OQ-30). Above it we show the plain count: no fake pressure. */
export const LOW_PLACES = 3;

type Part = 'morning' | 'evening';
export interface SlotChoice { day: string; part: Part }

const addDays = (ymd: string, n: number) => new Date(new Date(`${ymd}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** "Today, 4 – 7 PM" / "Tomorrow, 10 AM – 1 PM"; other days show the date. */
export function slotLabelText(s: Pick<SlotOption, 'day' | 'part'>, today: string, lang: Lang): string {
  const c = t(lang).slotSheet;
  const tomorrow = addDays(today, 1);
  const day = s.day === today ? c.today : s.day === tomorrow ? c.tomorrow : s.day;
  return `${day}, ${s.part === 'morning' ? c.morning : c.evening}`;
}

/** Day header (design 15): "TODAY · THU 17 DEC", "TOMORROW · FRI 18 DEC", "SAT 19 DEC". */
export function dayHeader(day: string, today: string, lang: Lang): string {
  const c = t(lang).slotSheet;
  const d = new Date(`${day}T00:00:00Z`);
  const date = `${c.weekdays.split(' ')[d.getUTCDay()]} ${d.getUTCDate()} ${c.months.split(' ')[d.getUTCMonth()]}`;
  const lead = day === today ? c.today : day === addDays(today, 1) ? c.tomorrow : null;
  return (lead ? `${lead} · ${date}` : date).toUpperCase();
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
  /** The button at the bottom: keep the chosen slot (or the earliest when none is chosen). */
  onConfirm?: (c: SlotChoice | null) => void;
  /** "1 PM" while today's evening can still be ordered; null after the cut-off. */
  cutoff?: string | null;
}

export function SlotSheet({ visible, lang, today, slots, selected, onSelect, onClose, onConfirm, cutoff }: SlotSheetProps) {
  const c = t(lang).slotSheet;
  const insets = useSafeAreaInsets();
  const earliest = slots.find((s) => s.earliest && !s.full && !s.closed) ?? slots.find((s) => !s.full && !s.closed) ?? null;
  const chosen = selected ?? (earliest ? { day: earliest.day, part: earliest.part } : null);
  const days = [...new Set(slots.map((s) => s.day))];
  const deliverLabel = chosen ? c.deliver.replace('{slot}', slotLabelText(chosen, today, lang)) : c.confirm;

  return (
    <Modal testID="sheet" visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable testID="sheet-backdrop" accessibilityLabel={c.heading} style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <AppText accessibilityRole="header" style={styles.title}>{c.heading}</AppText>
            {cutoff ? <AppText style={styles.sub}>{c.sameEvening.replace('{time}', cutoff)}</AppText> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t(lang).sizeSheet.close} onPress={onClose} style={styles.close}>
            <Icon name="close" size={22} strokeWidth={2.4} />
          </Pressable>
        </View>
        <ScrollView style={styles.list} contentContainerStyle={styles.listBody}>
          {days.length === 0 ? <AppText style={styles.none}>{c.noneOpen}</AppText> : null}
          {days.map((day) => (
            <View key={day} style={styles.group}>
              <AppText style={styles.dayHead}>{dayHeader(day, today, lang)}</AppText>
              {slots.filter((s) => s.day === day).map((s) => {
                const blocked = s.full || s.closed;
                const on = !blocked && chosen?.day === s.day && chosen.part === s.part;
                const fastest = !blocked && earliest?.day === s.day && earliest.part === s.part;
                const count = s.left <= LOW_PLACES ? c.onlyLeft.replace('{n}', String(s.left)) : c.left.replace('{n}', String(s.left));
                const note = s.closed ? null : s.full ? c.noPlaces : s.earliest ? `${c.earliest} · ${count}` : count;
                const time = s.part === 'morning' ? c.morning : c.evening;
                return (
                  <Pressable
                    key={`${s.day}-${s.part}`}
                    accessibilityRole="radio"
                    accessibilityLabel={`${slotLabelText(s, today, lang)} · ${s.closed ? c.closed : s.full ? c.full : count}`}
                    accessibilityState={{ checked: on, disabled: blocked }}
                    disabled={blocked}
                    onPress={() => onSelect({ day: s.day, part: s.part })}
                    style={[styles.row, on && styles.rowOn, blocked && styles.rowOff]}
                  >
                    <View style={[styles.radio, on && styles.radioOn, blocked && styles.radioOff]}>{on ? <View style={styles.dot} /> : null}</View>
                    <View style={styles.flex}>
                      <AppText style={[styles.slot, blocked && styles.muted]}>{time}</AppText>
                      {note ? <AppText style={styles.note}>{note}</AppText> : null}
                    </View>
                    {fastest ? <View style={[styles.tag, { backgroundColor: tags.free.bg }]}><AppText style={[styles.tagText, { color: tags.free.fg }]}>{c.fastest}</AppText></View> : null}
                    {s.full && !s.closed ? <View style={[styles.tag, { backgroundColor: tags.full.bg }]}><AppText style={[styles.tagText, { color: tags.full.fg }]}>{c.full}</AppText></View> : null}
                    {s.closed ? <View style={[styles.tag, { backgroundColor: tags.full.bg }]}><AppText style={[styles.tagText, { color: tags.full.fg }]}>{c.closed}</AppText></View> : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
          <Button label={deliverLabel} disabled={!chosen} onPress={() => (onConfirm ? onConfirm(chosen) : onClose())} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  flex: { flex: 1 },
  sheet: { marginTop: 'auto', backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  title: { fontFamily: FONT.title, fontSize: 20, lineHeight: 26 },
  sub: { fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 4 },
  close: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center', marginRight: -10, marginTop: -8 },
  list: { flexGrow: 0 },
  listBody: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  group: { gap: 10 },
  dayHead: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, letterSpacing: 0.6, color: colors.textMuted, marginTop: 10 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radii.image, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  rowOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  rowOff: { backgroundColor: colors.page, borderColor: colors.divider },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.textChip, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.shopGreen },
  radioOff: { borderColor: colors.chipBorder },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.shopGreen },
  slot: { fontFamily: FONT.title, fontSize: 16, lineHeight: 21 },
  muted: { color: colors.textMuted },
  note: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  tag: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 15, letterSpacing: 0.5 },
  none: { fontSize: 14, lineHeight: 20, color: colors.textMuted, paddingVertical: 16 },
  foot: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
});
