import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { MyAccount, SavedAddress } from '@sampath/api';
import { colors, formatPhone, radii, shadows, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Header } from '../../ui/Header';
import { Skeleton } from '../../ui/Skeleton';
import { Icon, type IconName } from '../../ui/Icon';
import { labelName } from '../address/labelName';

export interface AccountViewProps {
  lang: Lang;
  /** null when signed out. */
  account: MyAccount | null;
  addresses: SavedAddress[];
  now: Date;
  onEdit: () => void;
  onMonthly: () => void;
  onAddresses: () => void;
  onAddAddress: () => void;
  onLanguage: () => void;
  onCall: (phone: string) => void;
  onSignOut: () => void;
  onSignIn: () => void;
  onBack?: () => void;
  /** Signed in, but the account did not arrive yet / could not be loaded: not the same as signed out. */
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}

/** Next day-of-month the monthly reminder falls on (this month if still ahead, else next month). */
export function nextReminder(day: number, now: Date): { day: number; month: number } {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const today = ist.getUTCDate(), month = ist.getUTCMonth();
  return { day, month: day >= today ? month : (month + 1) % 12 };
}

function Row({ icon, title, line, onPress, accent, iconFilled, chevron = true }: { icon: IconName; title: string; line?: string; onPress: () => void; accent?: boolean; iconFilled?: boolean; chevron?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.rowIcon, iconFilled && { backgroundColor: colors.shopGreen }]}>
        <Icon name={icon} size={20} color={iconFilled ? colors.white : colors.shopGreen} />
      </View>
      <View style={styles.rowText}>
        <AppText style={[styles.rowTitle, accent && { color: colors.shopGreen, fontFamily: FONT.title }]}>{title}</AppText>
        {line ? <AppText variant="small" color={colors.textMuted}>{line}</AppText> : null}
      </View>
      {chevron ? <Icon name="chevronRight" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <AppText accessibilityRole="header" style={styles.groupTitle}>{title}</AppText>
      <View style={styles.card}>{children}</View>
    </>
  );
}

// Account (design 25). Rows the database has nothing for yet (out-of-stock default, message settings,
// "How delivery works", Edit name) are left out until Krishna decides them: OQ-49.
export function AccountView(p: AccountViewProps) {
  const all = t(p.lang);
  const s = all.account;
  const a = p.account;
  const months = s.months.split(/[ |]/);

  const top = <Header tone="green" title={all.shell.nav.account} onBack={p.onBack} backLabel={all.shell.back} />;

  if (!a && (p.loading || p.failed)) {
    return (
      <View style={styles.page}>
        {top}
        {p.loading ? <View style={styles.wait}><Skeleton rows={5} rowHeight={76} /></View> : <EmptyState icon="people" title={all.results.askFailed} actionLabel={all.cartPage.retry} onAction={p.onRetry} />}
      </View>
    );
  }
  if (!a) {
    return (
      <View style={styles.page}>
      {top}
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.signedOut}>
          <View style={styles.hello}><Icon name="people" size={34} color={colors.shopGreen} strokeWidth={1.8} /></View>
          <AppText style={styles.signTitle}>{s.signedOutTitle}</AppText>
          <AppText color={colors.textMuted}>{s.signedOutLine}</AppText>
          <Button label={s.signIn} onPress={p.onSignIn} />
        </View>
        <Group title={s.settings}>
          <Row icon="globe" title={s.language} line={p.lang === 'ta' ? s.languageTa : s.languageEn} onPress={p.onLanguage} />
        </Group>
      </ScrollView>
      </View>
    );
  }

  const phone = a.phone ? formatPhone(a.phone) : '';
  const since = a.since ? s.since.replace('{month}', months[Number(a.since.slice(5, 7)) - 1]!) : null;
  const sub = [phone, since].filter(Boolean).join(' · ');
  const initial = (a.name ?? '').trim().charAt(0).toUpperCase() || '?';
  const reminder = a.monthly?.remind_day ? nextReminder(a.monthly.remind_day, p.now) : null;

  return (
    <View style={styles.page}>
    {top}
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.avatar}><AppText style={styles.avatarText}>{initial}</AppText></View>
        <View style={{ flex: 1 }}>
          <AppText accessibilityRole="header" style={styles.name} color={colors.white}>{a.name ?? phone}</AppText>
          <AppText style={styles.sub} color={colors.onGreenMuted}>{a.name ? sub : since ?? ''}</AppText>
        </View>
      </View>

      <View style={styles.body}>
        <Pressable accessibilityRole="button" onPress={p.onMonthly} style={styles.monthly}>
          <Icon name="list" size={30} color={colors.creamInk} strokeWidth={1.5} />
          <View style={{ flex: 1 }}>
            <AppText style={styles.monthlyTitle}>{a.monthly ? s.monthly : s.monthlyNone}</AppText>
            <AppText variant="small" color={colors.textMuted}>
              {a.monthly
                ? reminder
                  ? s.monthlyLine.replace('{n}', String(a.monthly.items)).replace('{day}', String(reminder.day)).replace('{month}', months[reminder.month]!)
                  : s.monthlyNoDay.replace('{n}', String(a.monthly.items))
                : s.monthlyNoneLine}
            </AppText>
          </View>
          <View style={styles.smallBtn}><AppText style={styles.smallBtnText}>{a.monthly ? s.sendNow : s.monthlySet}</AppText></View>
        </Pressable>

        <Group title={s.addresses}>
          {p.addresses.map((ad, i) => (
            <View key={ad.id} style={i > 0 && styles.divider}>
              <Row icon={i === 0 ? 'home' : 'people'} title={labelName(p.lang, ad.label ?? '')} line={s.addressLine.replace('{place}', [ad.landmark, ad.village].filter(Boolean).join(', ')).replace('{zone}', ad.zone ?? '')} onPress={p.onAddresses} />
            </View>
          ))}
          <View style={p.addresses.length > 0 && styles.divider}>
            <Row icon="plus" title={s.addAddress} accent chevron={false} onPress={p.onAddAddress} />
          </View>
        </Group>

        <Group title={s.settings}>
          <Row icon="globe" title={s.language} line={p.lang === 'ta' ? s.languageTa : s.languageEn} onPress={p.onLanguage} />
        </Group>

        {a.shop_phone ? (
          <Group title={s.help}>
            <Row icon="phone" iconFilled title={s.callShop} line={s.callShopLine} onPress={() => p.onCall(a.shop_phone!)} />
          </Group>
        ) : null}

        <Pressable accessibilityRole="button" onPress={p.onSignOut} style={styles.signOut}>
          <AppText style={styles.signOutText}>{s.signOut}</AppText>
        </Pressable>
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  wait: { padding: 16 },
  hello: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  signTitle: { fontFamily: FONT.title, fontSize: 21, lineHeight: 29 },
  header: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 22, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT.title, fontSize: 24, lineHeight: 33, color: colors.headerGreen },
  name: { fontFamily: FONT.title, fontSize: 22, lineHeight: 30 },
  sub: { fontSize: 14, lineHeight: 20 },
  body: { padding: 16, gap: 12 },
  monthly: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radii.card, backgroundColor: colors.cream },
  monthlyTitle: { fontFamily: FONT.title, fontSize: 16, lineHeight: 22 },
  smallBtn: { minHeight: 44, paddingHorizontal: 12, borderRadius: radii.add, backgroundColor: colors.shopGreen, justifyContent: 'center' },
  smallBtnText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.white },
  groupTitle: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, letterSpacing: 0.96, color: colors.textMuted, paddingHorizontal: 4, paddingTop: 6 },
  card: { backgroundColor: colors.white, borderRadius: radii.surface, boxShadow: shadows.card, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 60 },
  pressed: { backgroundColor: colors.iconBg },
  rowIcon: { width: 40, height: 40, borderRadius: radii.buttonSecondary, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: FONT.bodyStrong, fontSize: 15, lineHeight: 20 },
  signOut: { minHeight: 50, borderRadius: radii.button, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21, color: colors.danger },
  signedOut: { backgroundColor: colors.white, borderRadius: radii.surface, padding: 20, gap: 12, boxShadow: shadows.card },
});
