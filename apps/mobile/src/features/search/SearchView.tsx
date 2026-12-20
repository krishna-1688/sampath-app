import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, pickName, radii, rupees, t, tap, type Lang } from '@sampath/shared';
import type { Suggest } from '@sampath/api';
import { AppText } from '../../ui/Text';

export interface SearchViewProps {
  lang: Lang;
  query: string;
  onQuery: (q: string) => void;
  recents: string[];
  suggestions: Suggest | null;
  error: boolean;
  onSubmit: (q: string) => void;
  onOpenProduct: (id: string) => void;
  onOpenCategory: (id: number) => void;
  onBack: () => void;
  onClearRecents: () => void;
}

export function SearchView(p: SearchViewProps) {
  const s = t(p.lang).searchPage;
  const row = (key: string, label: string, onPress: () => void, hint?: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={hint ? `${label} ${hint}` : label} onPress={onPress} style={styles.row}>
      <AppText variant="body">{label}</AppText>
      {hint ? <AppText variant="small" color={colors.textMuted}>{hint}</AppText> : null}
    </Pressable>
  );
  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={p.onBack} style={styles.back}>
          <AppText variant="title">‹</AppText>
        </Pressable>
        <TextInput accessibilityLabel={s.placeholder} placeholder={s.placeholder} value={p.query} onChangeText={p.onQuery}
          onSubmitEditing={() => p.onSubmit(p.query)} returnKeyType="search" autoFocus style={styles.input} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled">
        {!p.query.trim() ? (
          p.recents.length > 0 ? (
            <View style={styles.pad}>
              <View style={styles.head}>
                <AppText variant="section" accessibilityRole="header">{s.recent}</AppText>
                <Pressable accessibilityRole="button" accessibilityLabel={s.clear} onPress={p.onClearRecents} style={styles.back}>
                  <AppText variant="small" color={colors.shopGreen}>{s.clear}</AppText>
                </Pressable>
              </View>
              {p.recents.map((r) => row(r, r, () => p.onSubmit(r)))}
            </View>
          ) : null
        ) : (
          <View style={styles.pad}>
            {p.error ? <AppText variant="small" color={colors.kumkum}>{s.failed}</AppText> : null}
            {p.suggestions?.queries.map((q) => row(`q-${q}`, q, () => p.onSubmit(q)))}
            {p.suggestions?.categories.map((c) => row(`c-${c.id}`, pickName(c, p.lang), () => p.onOpenCategory(c.id), s.categories))}
            {p.suggestions?.products.map((x) => row(`p-${x.id}`, pickName(x, p.lang), () => p.onOpenProduct(x.id), x.from_price != null ? rupees(x.from_price) : undefined))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  back: { minWidth: tap.min, minHeight: tap.min, justifyContent: 'center', alignItems: 'center' },
  input: { flex: 1, minHeight: tap.min, borderRadius: radii.button, borderWidth: 1, borderColor: colors.chipBorder, paddingHorizontal: 14, fontSize: 16, color: colors.text },
  pad: { paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { minHeight: tap.min, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
});
