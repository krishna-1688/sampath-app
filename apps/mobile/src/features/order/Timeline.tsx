import { StyleSheet, View } from 'react-native';
import { colors, t, type CustomerStep, type Lang, type Timeline as TimelineData } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';

/** "4:20 PM" in IST. */
export const hhmm = (iso: string | null) => {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toUpperCase()}`);
};

/** Design 17: vertical steps joined by a line; done steps ticked, the current one highlighted. */
export function Timeline({ lang, data, details = {} }: { lang: Lang; data: TimelineData; details?: Partial<Record<CustomerStep, string>> }) {
  const s = t(lang).orderPage;
  const names = s.step as Record<string, string>;
  return (
    <View>
      {data.steps.map((st, i) => {
        const last = i === data.steps.length - 1;
        const time = hhmm(st.at);
        const extra = details[st.step];
        const line = [time, extra].filter(Boolean).join(' · ');
        return (
          <View key={st.step} style={styles.row} accessible accessibilityLabel={st.state === 'current' ? `${names[st.step]}, ${i + 1}/5` : names[st.step]}>
            <View style={styles.rail}>
              <View style={[styles.dot, st.state === 'done' && styles.dotDone, st.state === 'current' && styles.dotNow]}>
                {st.state === 'done' ? <Icon name="check" size={14} color={colors.white} strokeWidth={3} /> : null}
                {st.state === 'current' ? <View style={styles.dotInner}><Icon name={st.step === 'out' ? 'truck' : 'clock'} size={12} color={colors.white} strokeWidth={2.4} /></View> : null}
              </View>
              {!last ? <View style={[styles.link, (st.state === 'done' || st.state === 'current') && data.steps[i + 1]?.state !== 'todo' && styles.linkOn]} /> : null}
            </View>
            <View style={[styles.text, last && styles.textLast]}>
              <AppText style={[styles.name, st.state === 'current' && styles.nameNow, st.state === 'todo' && styles.nameTodo]}>{names[st.step]}</AppText>
              {line ? <AppText style={styles.detail}>{line}</AppText> : null}
            </View>
          </View>
        );
      })}
      {data.terminal ? (
        <View style={styles.terminal}>
          <AppText variant="bodyStrong" color={colors.kumkum}>{data.terminal.kind === 'returned' ? s.returned : s.cancelled}</AppText>
          {data.terminal.reason ? <AppText variant="small">{`${s.reason}: ${data.terminal.reason}`}</AppText> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center', width: 28 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.chipBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.shopGreen, borderColor: colors.shopGreen },
  dotNow: { borderColor: colors.shopGreenTint, borderWidth: 4, backgroundColor: colors.shopGreen },
  dotInner: { alignItems: 'center', justifyContent: 'center' },
  link: { width: 2, flex: 1, minHeight: 18, backgroundColor: colors.chipBorder },
  linkOn: { backgroundColor: colors.shopGreen },
  text: { flex: 1, paddingBottom: 16, paddingTop: 2 },
  textLast: { paddingBottom: 0 },
  name: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20, color: colors.text },
  nameNow: { color: colors.shopGreen },
  nameTodo: { color: colors.textMuted },
  detail: { fontSize: 12, lineHeight: 17, color: colors.textMuted, marginTop: 2 },
  terminal: { backgroundColor: colors.page, borderRadius: 8, padding: 10, gap: 4, marginTop: 12 },
});
