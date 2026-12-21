import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ADDRESS_LABELS, colors, radii, tap, t, validateAddress, type AddressErrors, type AddressValue, type Lang } from '@sampath/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { Button } from '../../ui/Button';

export interface DetailsViewProps {
  lang: Lang;
  villages: string[];
  mainPhone: string;
  saving: boolean;
  error: string | null;
  onSave: (v: AddressValue) => void;
  /** M6.5: editing a saved address starts from its words. */
  initial?: { label?: string; village?: string; landmark?: string; altPhone?: string | null };
  /** Design 6: the pin chosen on the map, with its distance / zone / fee line and a way back to move it. */
  place?: string | null;
  zoneLine?: string | null;
  onChangePin?: () => void;
  onBack?: () => void;
}

export function DetailsView({ lang, villages, mainPhone, saving, error, onSave, initial, place, zoneLine, onChangePin, onBack }: DetailsViewProps) {
  const all = t(lang);
  const s = all.addrDetails;
  const insets = useSafeAreaInsets();
  const [village, setVillage] = useState(initial?.village ?? '');
  const [label, setLabel] = useState(initial?.label ?? '');
  const [house, setHouse] = useState('');
  const [landmark, setLandmark] = useState(initial?.landmark ?? '');
  const [altPhone, setAltPhone] = useState(initial?.altPhone ?? '');
  // A saved village that is not in today's list stays choosable.
  const villageList = initial?.village && !villages.includes(initial.village) ? [initial.village, ...villages] : villages;
  const [errors, setErrors] = useState<AddressErrors>({});

  const msg = (k: keyof AddressErrors): string | null => {
    const e = errors[k];
    if (!e) return null;
    if (k === 'village') return s.errVillage;
    if (k === 'label') return s.errLabel;
    if (k === 'landmark') return e === 'too_short' ? s.errLandmarkShort : e === 'too_long' ? s.errLandmarkLong : s.errLandmarkRequired;
    return e === 'same_as_main' ? s.errPhoneSame : s.errPhoneInvalid;
  };
  const submit = () => {
    if (saving) return;
    const r = validateAddress({ label, village, house, landmark, altPhone }, mainPhone);
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    onSave(r.value);
  };
  const labelName: Record<string, string> = { home: s.home, parents: s.parents, other: s.other };
  const Err = ({ k }: { k: keyof AddressErrors }) => (msg(k) ? <AppText variant="small" color={colors.kumkum}>{msg(k)}</AppText> : null);

  const Title = ({ text, extra }: { text: string; extra?: string }) => (
    <AppText style={styles.fieldTitle}>{text}{extra ? <AppText style={styles.extra}>{` · ${extra}`}</AppText> : null}</AppText>
  );
  return (
    <View style={styles.page}>
      <View style={[styles.top, { paddingTop: insets.top }]}>
        <View style={styles.topRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={all.shell.back} onPress={onBack} style={styles.iconBtn}>
            <Icon name="back" size={22} strokeWidth={2.2} />
          </Pressable>
          <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        {place ? (
          <View style={styles.pinCard}>
            <View style={styles.mini}><Icon name="pin" size={26} color={colors.kumkum} strokeWidth={2.4} /></View>
            <View style={styles.flex}>
              <AppText style={styles.pinPlace}>{place}</AppText>
              {zoneLine ? <AppText style={styles.pinLine}>{zoneLine}</AppText> : null}
            </View>
            {onChangePin ? (
              <Pressable accessibilityRole="button" accessibilityLabel={all.cartPage.change} onPress={onChangePin} style={styles.change}>
                <AppText style={styles.link}>{all.cartPage.change}</AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <Title text={s.villageTitle} />
        <View style={styles.chips}>
          {villageList.map((v) => (
            <Pressable key={v} accessibilityRole="radio" accessibilityLabel={v} accessibilityState={{ checked: village === v }} onPress={() => setVillage(v)} style={[styles.chip, village === v && styles.chipOn]}>
              <AppText style={[styles.chipText, village === v && styles.chipTextOn]}>{v}</AppText>
            </Pressable>
          ))}
        </View>
        <Err k="village" />
        <Title text={s.houseTitle} extra={s.ifAny} />
        <TextInput accessibilityLabel={s.house} value={house} onChangeText={setHouse} style={styles.input} />
        <Title text={s.landmarkTitle} />
        <TextInput accessibilityLabel={s.landmark} placeholder={s.landmarkHint} placeholderTextColor={colors.textMuted} value={landmark} onChangeText={setLandmark} multiline style={[styles.input, styles.inputTall, landmark.length > 0 && styles.inputOn]} />
        <AppText style={styles.help}>{s.landmarkHelp}</AppText>
        <Err k="landmark" />
        <Title text={s.label} />
        <View style={styles.chips}>
          {ADDRESS_LABELS.map((l) => (
            <Pressable key={l} accessibilityRole="radio" accessibilityLabel={labelName[l]} accessibilityState={{ checked: label === l }} onPress={() => setLabel(l)} style={[styles.chip, label === l && styles.chipOn]}>
              <AppText style={[styles.chipText, label === l && styles.chipTextOn]}>{labelName[l]}</AppText>
            </Pressable>
          ))}
        </View>
        <Err k="label" />
        <Title text={s.phoneTitle} extra={s.optional} />
        <TextInput accessibilityLabel={s.altPhone} placeholder={s.altHint} placeholderTextColor={colors.textMuted} keyboardType="phone-pad" value={altPhone} onChangeText={setAltPhone} style={styles.input} />
        <Err k="altPhone" />
        {error ? <AppText variant="small" color={colors.kumkum}>{error}</AppText> : null}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
        <Button label={s.save} onPress={submit} disabled={saving} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  top: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 4 },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.title, fontSize: 19, lineHeight: 24 },
  screen: { padding: 16, gap: 8, paddingBottom: 24 },
  pinCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radii.surface, borderWidth: 1, borderColor: colors.divider, padding: 10, marginBottom: 8 },
  mini: { width: 76, height: 56, borderRadius: 10, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  pinPlace: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  pinLine: { fontSize: 12, lineHeight: 16, color: colors.textMuted },
  change: { minHeight: tap.min, justifyContent: 'center', paddingHorizontal: 6 },
  link: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen },
  fieldTitle: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, marginTop: 8 },
  extra: { fontSize: 13, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: tap.min, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radii.chip, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white },
  chipOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  chipText: { fontSize: 14, lineHeight: 19, color: colors.text },
  chipTextOn: { fontWeight: '700', color: colors.shopGreen },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.buttonSecondary, paddingHorizontal: 14, backgroundColor: colors.white, fontSize: 15, color: colors.text },
  inputTall: { minHeight: 72, paddingVertical: 12, textAlignVertical: 'top' },
  inputOn: { borderColor: colors.shopGreen, borderWidth: 1.5 },
  help: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
  foot: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider },
});
