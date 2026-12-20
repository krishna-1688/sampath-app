import { StyleSheet, View } from 'react-native';
import { colors, t, type Lang, type Timeline as TimelineData } from '@sampath/shared';
import { AppText } from '../../ui/Text';

const hhmm = (iso: string | null) => {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
};

export function Timeline({ lang, data }: { lang: Lang; data: TimelineData }) {
  const s = t(lang).orderPage;
  const names = s.step as Record<string, string>;
  return (
    <View style={styles.wrap}>
      {data.steps.map((st, i) => (
        <View key={st.step} style={styles.row} accessible accessibilityLabel={st.state === 'current' ? `${names[st.step]}, ${i + 1}/5` : names[st.step]}>
          <View style={[styles.dot, st.state === 'done' && styles.dotDone, st.state === 'current' && styles.dotNow]} />
          <AppText variant={st.state === 'current' ? 'bodyStrong' : 'body'} color={st.state === 'todo' ? colors.textMuted : colors.text}>{names[st.step]}</AppText>
          <AppText variant="small" color={colors.textMuted} style={styles.time}>{hhmm(st.at)}</AppText>
        </View>
      ))}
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
  wrap: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.chipBorder, backgroundColor: colors.white },
  dotDone: { backgroundColor: colors.shopGreen, borderColor: colors.shopGreen },
  dotNow: { borderColor: colors.shopGreen, backgroundColor: colors.turmeric },
  time: { marginLeft: 'auto' },
  terminal: { backgroundColor: colors.page, borderRadius: 8, padding: 10, gap: 4 },
});
