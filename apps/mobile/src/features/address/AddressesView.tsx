import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { SavedAddress } from '@sampath/api';
import { colors, radii, rupees, shadows, tap, t, type AddressValue, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { BottomBar } from '../../ui/BottomBar';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { Skeleton } from '../../ui/Skeleton';
import { DetailsView } from './DetailsView';

export interface AddressesViewProps {
  lang: Lang;
  villages: string[];
  mainPhone: string;
  addresses: SavedAddress[];
  loading: boolean;
  /** 'load', 'save' or a server code such as 'address_in_use'. */
  error: string | null;
  busy: boolean;
  onMakeDefault: (id: string) => void;
  onDelete: (id: string) => void;
  /** Resolves to false when it was not saved: the form then stays open with what was typed. */
  onSave: (id: string, v: AddressValue) => void | Promise<boolean>;
  onAdd: () => void;
  onRetry: () => void;
  onBack?: () => void;
}

/** M6.5 (design 25, Account → addresses): list, edit, delete and choose the default. */
export function AddressesView(p: AddressesViewProps) {
  const s = t(p.lang).addresses;
  const d = t(p.lang).addrDetails;
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [confirm, setConfirm] = useState<SavedAddress | null>(null);
  const labelName = (l: string) => ({ home: d.home, parents: d.parents, other: d.other } as Record<string, string>)[l] ?? l;
  const errText = p.error === 'load' ? s.errLoad : p.error === 'address_in_use' ? s.inUse : p.error === 'bad_landmark' ? d.errLandmarkShort : p.error ? s.errSave : null;

  if (editing) {
    return (
      <View style={styles.fill}>
        <DetailsView lang={p.lang} villages={p.villages} mainPhone={p.mainPhone} saving={p.busy} error={errText}
          initial={{ label: editing.label, village: editing.village, landmark: editing.landmark, altPhone: editing.alt_phone ?? '' }}
          onBack={() => setEditing(null)}
          onSave={(v) => {
            const r = p.onSave(editing.id, v);
            if (r) void r.then((ok) => { if (ok) setEditing(null); });
            else setEditing(null);
          }} />
        <AppText variant="small" color={colors.textMuted} style={styles.hint}>{s.moveHint}</AppText>
      </View>
    );
  }
  return (
    <View style={styles.page}>
    <Header safeTop title={s.title} onBack={p.onBack} backLabel={t(p.lang).shell.back} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen}>
      <AppText variant="small" color={colors.textMuted}>{s.checkoutHint}</AppText>
      {errText ? <AppText variant="small" color={colors.kumkum} accessibilityRole="alert">{errText}</AppText> : null}
      {p.error === 'load' ? <Button label={s.retry} variant="secondary" onPress={p.onRetry} /> : null}
      {!p.loading && p.addresses.length === 0 && p.error !== 'load' ? <EmptyState icon="pin" title={s.empty} /> : null}
      {p.loading && p.addresses.length === 0 ? <Skeleton rows={3} rowHeight={130} /> : null}
      {[...p.addresses].sort((x, y) => Number(!!y.is_default) - Number(!!x.is_default)).map((a) => {
        const name = labelName(a.label);
        return (
          <View key={a.id} style={[styles.card, a.is_default && styles.cardDefault]}>
            <View style={styles.row}>
              <View style={styles.icon}><Icon name={a.label === 'home' ? 'home' : a.label === 'parents' ? 'people' : 'pin'} size={20} color={colors.shopGreen} /></View>
              <AppText style={styles.name}>{name}</AppText>
              {a.is_default ? <View style={styles.badge}><AppText color={colors.white} style={styles.badgeText}>{s.default}</AppText></View> : null}
            </View>
            <AppText variant="body">{a.landmark}, {a.village}</AppText>
            <AppText variant="small" color={colors.textMuted}>{s.feeLine.replace('{zone}', a.zone).replace('{fee}', rupees(a.fee))}</AppText>
            <View style={styles.actions}>
              {!a.is_default ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`${s.makeDefault} ${name}`} disabled={p.busy} onPress={() => p.onMakeDefault(a.id)} style={styles.action}>
                  <AppText variant="bodyStrong" color={colors.shopGreen}>{s.makeDefault}</AppText>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`${s.edit} ${name}`} disabled={p.busy} onPress={() => setEditing(a)} style={styles.action}>
                <AppText variant="bodyStrong">{s.edit}</AppText>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${s.delete} ${name}`} disabled={p.busy} onPress={() => setConfirm(a)} style={styles.action}>
                <AppText variant="bodyStrong" color={colors.kumkum}>{s.delete}</AppText>
              </Pressable>
            </View>
          </View>
        );
      })}
    </ScrollView>
      <BottomBar><Button icon="plus" label={s.add} onPress={p.onAdd} /></BottomBar>
      <Sheet visible={confirm !== null} onClose={() => setConfirm(null)} title={s.confirmTitle}>
        <View style={styles.sheetBody}>
          {confirm ? <AppText variant="body">{labelName(confirm.label)}: {confirm.landmark}, {confirm.village}</AppText> : null}
          <Button label={s.confirmYes} onPress={() => { if (confirm) p.onDelete(confirm.id); setConfirm(null); }} />
          <Button label={s.confirmNo} variant="secondary" onPress={() => setConfirm(null)} />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.white },
  hint: { paddingHorizontal: 16, paddingBottom: 16 },
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { flex: 1 },
  screen: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.white, borderRadius: radii.surface, padding: 16, paddingBottom: 6, gap: 4, boxShadow: shadows.card },
  cardDefault: { borderColor: colors.shopGreen },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { flex: 1, fontFamily: FONT.title, fontSize: 16, lineHeight: 23 },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  badge: { backgroundColor: colors.shopGreen, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  badgeText: { fontFamily: FONT.bodyStrong, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  action: { minHeight: tap.min, minWidth: tap.min, justifyContent: 'center', paddingHorizontal: 8 },
  sheetBody: { gap: 10, paddingTop: 8 },
});
