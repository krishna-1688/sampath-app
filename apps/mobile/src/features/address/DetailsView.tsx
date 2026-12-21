import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ADDRESS_LABELS, colors, radii, tap, t, validateAddress, type AddressErrors, type AddressValue, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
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
}

export function DetailsView({ lang, villages, mainPhone, saving, error, onSave, initial }: DetailsViewProps) {
  const s = t(lang).addrDetails;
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

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <AppText variant="bodyStrong">{s.village}</AppText>
      <View style={styles.chips}>
        {villageList.map((v) => (
          <Pressable key={v} accessibilityRole="radio" accessibilityLabel={v} accessibilityState={{ checked: village === v }} onPress={() => setVillage(v)} style={[styles.chip, village === v && styles.chipOn]}>
            <AppText variant="body">{v}</AppText>
          </Pressable>
        ))}
      </View>
      <Err k="village" />
      <AppText variant="bodyStrong">{s.house}</AppText>
      <TextInput accessibilityLabel={s.house} value={house} onChangeText={setHouse} style={styles.input} />
      <AppText variant="bodyStrong">{s.landmark}</AppText>
      <TextInput accessibilityLabel={s.landmark} placeholder={s.landmarkHint} value={landmark} onChangeText={setLandmark} style={styles.input} />
      <Err k="landmark" />
      <AppText variant="bodyStrong">{s.label}</AppText>
      <View style={styles.chips}>
        {ADDRESS_LABELS.map((l) => (
          <Pressable key={l} accessibilityRole="radio" accessibilityLabel={labelName[l]} accessibilityState={{ checked: label === l }} onPress={() => setLabel(l)} style={[styles.chip, label === l && styles.chipOn]}>
            <AppText variant="body">{labelName[l]}</AppText>
          </Pressable>
        ))}
      </View>
      <Err k="label" />
      <AppText variant="bodyStrong">{s.altPhone}</AppText>
      <TextInput accessibilityLabel={s.altPhone} keyboardType="phone-pad" value={altPhone} onChangeText={setAltPhone} style={styles.input} />
      <Err k="altPhone" />
      {error ? <AppText variant="small" color={colors.kumkum}>{error}</AppText> : null}
      <Button label={s.save} onPress={submit} disabled={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 8, backgroundColor: colors.white },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: tap.min, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.chip, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.chipBg },
  chipOn: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  input: { minHeight: tap.min, borderWidth: 1, borderColor: colors.chipBorder, borderRadius: radii.image, paddingHorizontal: 12 },
});
