import { normalisePhone } from '../phone';

export const LANDMARK_MIN = 5;
export const LANDMARK_MAX = 120;
export const ADDRESS_LABELS = ['home', 'parents', 'other'] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

export interface AddressForm { label: string; village: string; house?: string; landmark: string; altPhone?: string; phone?: string }
export interface AddressValue { label: AddressLabel; village: string; house: string; landmark: string; altPhone: string | undefined }
export type AddressErrors = Partial<Record<'label' | 'village' | 'landmark' | 'altPhone', string>>;

const joined = (house: string, landmark: string): string => [house, landmark].filter(Boolean).join(', ');
/** The line that is saved and that the rider reads: the server has no separate field for the house (OQ-59). */
export const landmarkLine = (v: Pick<AddressValue, 'house' | 'landmark'>): string => joined(v.house, v.landmark);

/** Checks the address-details form (design 5). `mainPhone` is the signed-in number in +91 form. */
export function validateAddress(f: AddressForm, mainPhone: string): { ok: true; value: AddressValue } | { ok: false; errors: AddressErrors } {
  const errors: AddressErrors = {};
  const label = ADDRESS_LABELS.find((l) => l === f.label);
  if (!label) errors.label = 'required';
  const village = f.village.trim();
  if (!village) errors.village = 'required';
  const landmark = f.landmark.trim();
  const house = f.house?.trim() ?? '';
  if (!landmark) errors.landmark = 'required';
  else if (landmark.length < LANDMARK_MIN) errors.landmark = 'too_short';
  else if (joined(house, landmark).length > LANDMARK_MAX) errors.landmark = 'too_long';
  let altPhone: string | undefined;
  if (f.altPhone?.trim()) {
    const n = normalisePhone(f.altPhone);
    if (!n) errors.altPhone = 'invalid';
    else if (n === mainPhone) errors.altPhone = 'same_as_main';
    else altPhone = n;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { label: label!, village, house, landmark, altPhone } };
}
