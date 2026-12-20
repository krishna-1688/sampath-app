import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@sampath/shared';
import { AppText } from '../src/ui/Text';

const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

describe('AppText', () => {
  it('title variant uses Catamaran 800', async () => {
    await render(<AppText testID="t" variant="title">Sampath</AppText>);
    expect(styleOf('t').fontFamily).toBe('Catamaran_800ExtraBold');
  });
  it('body variant uses Hind Madurai 400', async () => {
    await render(<AppText testID="t" variant="body">பால்</AppText>);
    expect(styleOf('t').fontFamily).toBe('HindMadurai_400Regular');
  });
  it('strong body uses Hind Madurai 600', async () => {
    await render(<AppText testID="t" variant="bodyStrong">x</AppText>);
    expect(styleOf('t').fontFamily).toBe('HindMadurai_600SemiBold');
  });
  it('price variant uses Catamaran 800 with tabular numbers', async () => {
    await render(<AppText testID="t" variant="price">₹320</AppText>);
    const s = styleOf('t');
    expect(s.fontFamily).toBe('Catamaran_800ExtraBold');
    expect(s.fontVariant).toContain('tabular-nums');
  });
  it('defaults to body, token text colour, and does not clip Tamil (lineHeight set)', async () => {
    await render(<AppText testID="t">நல்லெண்ணெய் Gingelly oil</AppText>);
    const s = styleOf('t');
    expect(s.fontFamily).toBe('HindMadurai_400Regular');
    expect(s.color).toBe(colors.text);
    expect(s.lineHeight).toBeGreaterThan(s.fontSize);
  });
  it('lets the caller override colour', async () => {
    await render(<AppText testID="t" color={colors.textMuted}>x</AppText>);
    expect(styleOf('t').color).toBe(colors.textMuted);
  });
});
