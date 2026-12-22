import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet, Text } from 'react-native';
import { contrastRatio, t, tileTints } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { FONT } from '../src/ui/Text';
import { Header } from '../src/ui/Header';
import { Field } from '../src/ui/Field';
import { LanguageSwitch } from '../src/ui/LanguageSwitch';
import { AddButton, CONTROL_W } from '../src/ui/AddButton';
import { Stepper } from '../src/ui/Stepper';
import { CartBar } from '../src/ui/CartBar';
import { BottomNav } from '../src/ui/BottomNav';
import { ItemCard } from '../src/ui/ItemCard';
import { itemLabels } from '../src/ui/itemLabels';
import { cardQty } from '../src/ui/cardQty';
import { Button } from '../src/ui/Button';
import { BottomBar } from '../src/ui/BottomBar';
import { pictureEmoji, tintFor } from '../src/ui/picture-emoji';
import { getLang, resetLangForTests } from '../src/i18n';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('react-native-safe-area-context', () => {
  const real = jest.requireActual('react-native-safe-area-context/jest/mock');
  return { ...real.default, useSafeAreaInsets: () => ({ top: 24, bottom: 34, left: 0, right: 0 }) };
});

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);
const step = { increase: 'Add one', decrease: 'Remove one', max: 'Max', value: (n: number) => `${n}` };

describe('Header', () => {
  it('has a back button of at least 44 px, a title and a second line, below the status bar', async () => {
    const onBack = jest.fn();
    await render(<Header title="Bill" subtitle="Order 12" onBack={onBack} backLabel="Back" safeTop />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(flat('header-back').minHeight).toBeGreaterThanOrEqual(44);
    expect(flat('header-back').minWidth).toBeGreaterThanOrEqual(44);
    expect(screen.getByRole('header', { name: 'Bill' })).toBeTruthy();
    expect(screen.getByText('Order 12')).toBeTruthy();
    expect(flat('header').paddingTop).toBe(24);
  });
  it('adds no status-bar space inside a Screen, and has no back button without onBack', async () => {
    await render(<Header title="Run" />);
    expect(flat('header').paddingTop ?? 0).toBe(0);
    expect(screen.queryByTestId('header-back')).toBeNull();
  });
});

describe('Field', () => {
  it('uses our own font and shows focus', async () => {
    await render(<Field testID="f" accessibilityLabel="Name" value="" onChangeText={() => {}} />);
    expect(flat('f').fontFamily).toBe(FONT.bodyStrong);
    const before = flat('f').borderColor;
    await fireEvent(screen.getByTestId('f'), 'focus');
    expect(flat('f').borderColor).not.toBe(before);
  });
});

// Bug from the phone: the name was typed in another font than the number and the code.
describe('every typed value uses the shared field, and no style falls back to a system font', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const f = join(dir, n);
    return statSync(f).isDirectory() ? files(f) : /\.tsx$/.test(n) ? [f] : [];
  });
  const root = join(__dirname, '..');
  const all = [...files(join(root, 'app')), ...files(join(root, 'src'))];
  it('only Field.tsx renders a TextInput', () => {
    expect(all.filter((f) => /<TextInput/.test(readFileSync(f, 'utf8'))).map((f) => f.replace(root, '').replace(/\\/g, '/'))).toEqual(['/src/ui/Field.tsx']);
  });
  it('no fontWeight (Android drops the font file)', () => {
    expect(all.filter((f) => /fontWeight/.test(readFileSync(f, 'utf8'))).map((f) => f.replace(root, ''))).toEqual([]);
  });
});

describe('LanguageSwitch', () => {
  beforeEach(() => resetLangForTests());
  it('is one round pill with a thumb on the chosen language, and switches', async () => {
    await render(<LanguageSwitch />);
    expect(flat('lang-switch').borderRadius).toBe(999);
    expect(flat('lang-thumb').borderRadius).toBe(999);
    expect(screen.getByText('த')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    expect(getLang()).toBe('en');
  });
});

describe('ADD and the counter', () => {
  it('have the same width, so nothing jumps when ADD becomes the counter', async () => {
    await render(<><AddButton testID="a" label="ADD" accessibilityLabel="ADD" onPress={() => {}} /><Stepper testID="s" value={1} max={5} onChange={() => {}} onRemove={() => {}} labels={step} /></>);
    expect(flat('a').width).toBe(CONTROL_W);
    expect(flat('s').width).toBe(CONTROL_W);
    expect(flat('a').minHeight).toBeGreaterThanOrEqual(44);
  });
  const v = (id: string, size: string) => ({ id, size, price: 50, mrp: 55, available: true, max_qty: 5, off_pct: 9 });
  const two: Item = { id: 'p', name_ta: 'அ', name_en: 'Rice', brand: null, category_id: 1, image: null, available: true, variants: [v('a', '1 kg'), v('b', '5 kg')] };
  it('a product with several sizes counts all of them', () => {
    const qty = (id: string) => ({ a: 1, b: 2 })[id] ?? 0;
    expect(cardQty(two, qty)).toBe(3);
    expect(cardQty({ ...two, variants: [two.variants[0]!] }, qty)).toBe(1);
  });
  it('and shows that count on its button, which still opens the sizes', async () => {
    const onOpenSizes = jest.fn(), no = jest.fn();
    await render(<ItemCard item={two} lang="en" qty={3} labels={itemLabels('en')} onPress={no} onAdd={no} onChange={no} onRemove={no} onOpenSizes={onOpenSizes} onNotify={no} />);
    expect(screen.getByText('3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('add'));
    expect(onOpenSizes).toHaveBeenCalledWith('p');
  });
});

describe('CartBar', () => {
  const labels = { items: (n: number) => `${n} items`, moreForFree: (a: string) => `${a} more`, free: 'Free', viewCart: 'View cart' };
  const thumbs = ['a', 'b', 'c', 'd'].map((id) => ({ id, image: null, name: 'Rice' }));
  it('shows at most three product pictures', async () => {
    await render(<CartBar itemCount={4} total={300} freeDeliveryGap={10} labels={labels} onOpenCart={() => {}} thumbs={thumbs} />);
    expect(screen.getAllByTestId('cartbar-thumb', { includeHiddenElements: true })).toHaveLength(3);
  });
  it('is gone after the last item is taken out', async () => {
    jest.useFakeTimers();
    const r = await render(<CartBar itemCount={1} total={300} freeDeliveryGap={10} labels={labels} onOpenCart={() => {}} />);
    await r.rerender(<CartBar itemCount={0} total={0} freeDeliveryGap={10} labels={labels} onOpenCart={() => {}} />);
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(screen.queryByTestId('cartbar')).toBeNull();
    jest.useRealTimers();
  });
});

describe('BottomNav', () => {
  it('keeps clear of the phone\'s own navigation bar', async () => {
    await render(<BottomNav active="home" labels={{ main: 'm', home: 'h', categories: 'c', orders: 'o', account: 'a' }} onSelect={() => {}} />);
    expect(flat('bottom-nav').paddingBottom).toBe(34);
  });
});

describe('pictures before the photos arrive', () => {
  it.each([['Ponni raw rice', '🍚'], ['Toor dal', '🥣'], ['Gingelly oil', '🍶'], ['Aavin milk', '🥛'], ['Tomato', '🍅'], ['Fruits and vegetables', '🥬'], ['Something else', '🛒']])('%s', (name, e) => {
    expect(pictureEmoji(name)).toBe(e);
  });
  // Seen on the test phone: "Boiled" holds the letters of "oil", so rice was drawn as an oil bottle.
  it('matches whole words, not letters inside a word', () => {
    expect(pictureEmoji('Ponni Boiled Rice')).toBe('🍚');
    expect(pictureEmoji('Steamed Rice')).toBe('🍚');
    expect(pictureEmoji('Eggs')).toBe('🥚');
  });
  it('the same name always gets the same tint', () => {
    expect(tintFor('Rice')).toBe(tintFor('Rice'));
    expect(tileTints).toContain(tintFor('Rice'));
  });
});

it('strings used by the new header exist in both languages', () => {
  expect(t('ta').shell.back).toBeTruthy();
  expect(t('en').shell.back).toBeTruthy();
  expect(Text).toBeTruthy();
});

// Seen on the test phone: with the keyboard open Android counts the keyboard into the bottom inset, and the button floated far above it.
describe('BottomBar and the keyboard', () => {
  it('leaves the phone bar free, but adds no space while the keyboard is open', async () => {
    const on: Record<string, () => void> = {};
    const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => { on[name] = fn; return { remove: () => {} }; }) as never);
    await render(<BottomBar testID="bb">{null}</BottomBar>);
    expect(flat('bb').paddingBottom).toBe(34);
    await act(async () => on.keyboardDidShow!());
    expect(flat('bb').paddingBottom).toBe(12);
    await act(async () => on.keyboardDidHide!());
    expect(flat('bb').paddingBottom).toBe(34);
    spy.mockRestore();
  });
});

// "Add ₹27 more" on the cart button tells the customer what to do, so it must be readable while the button is off.
describe('Button that is off', () => {
  it('keeps its text readable', async () => {
    await render(<Button testID="b" label="Add more" onPress={() => {}} disabled />);
    const box = flat('b');
    expect(box.opacity ?? 1).toBe(1);
    expect(contrastRatio(StyleSheet.flatten(screen.getByText('Add more').props.style).color as string, box.backgroundColor as string)).toBeGreaterThanOrEqual(4.5);
  });
});
