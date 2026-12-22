import { ScrollView, StyleSheet, View } from 'react-native';
import type { SavedList } from '@sampath/api';
import { colors, radii, shadows, t, type Lang } from '@sampath/shared';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export interface MonthlyListViewProps {
  lang: Lang;
  lists: SavedList[];
  /** Id of the list being sent right now. */
  busy: string | null;
  error: string | null;
  sentOrderId: number | null;
  onSend: (id: string) => void;
  onRemove: (id: string) => void;
  onDay: (id: string, day: number | null) => void;
  onViewOrder: (id: number) => void;
  onBack?: () => void;
}

/** Design 25: my saved monthly lists. */
export function MonthlyListView(p: MonthlyListViewProps) {
  const s = t(p.lang).monthly;
  const err = t(p.lang).listSend.err as Record<string, string>;
  return (
    <View style={styles.page}>
    <Header safeTop title={s.title} onBack={p.onBack} backLabel={t(p.lang).shell.back} />
    <ScrollView contentContainerStyle={styles.screen}>
      {p.lists.length === 0 ? <EmptyState icon="list" title={s.empty} /> : null}
      {p.error ? <AppText variant="bodyStrong" color={colors.kumkum}>{err[p.error] ?? err.unknown}</AppText> : null}
      {p.sentOrderId !== null ? <Button label={s.viewOrder} onPress={() => p.onViewOrder(p.sentOrderId!)} /> : null}
      {p.lists.map((l) => (
        <View key={l.id} style={styles.card}>
          <AppText variant="section">{l.name}</AppText>
          <AppText variant="body" color={colors.textMuted}>{s.photos.replace('{n}', String(l.paths.length))}</AppText>
          <AppText variant="small" color={colors.textMuted}>{l.remind_day ? s.remindOn.replace('{d}', String(l.remind_day)) : s.noReminder}</AppText>
          <Button label={p.busy === l.id ? s.sending : s.sendNow} onPress={() => p.onSend(l.id)} disabled={p.busy !== null} />
          <Button label={s.remove} variant="secondary" onPress={() => p.onRemove(l.id)} disabled={p.busy !== null} />
        </View>
      ))}
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  screen: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 16, gap: 8, boxShadow: shadows.card },
});
