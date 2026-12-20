import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors, tags } from '@sampath/shared';
import { Button } from '../src/ui/Button';
import { Chip } from '../src/ui/Chip';
import { Tag } from '../src/ui/Tag';
import { Stepper } from '../src/ui/Stepper';

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);
const labels = { increase: 'Add one', decrease: 'Remove one', max: 'Maximum reached', value: (n: number) => `${n} in cart` };

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button testID="b" label="Place order" onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('disabled is not pressable and reports disabled state', async () => {
    const onPress = jest.fn();
    await render(<Button testID="b" label="Place order" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('has the button role and a label', async () => {
    await render(<Button testID="b" label="Place order" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Place order' })).toBeTruthy();
  });
  it('is at least 44 high in both variants and uses token colours', async () => {
    await render(
      <>
        <Button testID="p" label="a" onPress={() => {}} />
        <Button testID="s" variant="secondary" label="b" onPress={() => {}} />
      </>,
    );
    expect(flat('p').minHeight).toBeGreaterThanOrEqual(44);
    expect(flat('s').minHeight).toBeGreaterThanOrEqual(44);
    expect(flat('p').backgroundColor).toBe(colors.shopGreen);
    expect(flat('s').backgroundColor).toBe(colors.white);
  });
});

describe('Chip', () => {
  it('is round, tappable, and reflects selection', async () => {
    const onPress = jest.fn();
    await render(<Chip testID="c" label="On offer" selected onPress={onPress} />);
    expect(flat('c').borderRadius).toBe(999);
    expect(flat('c').minHeight).toBeGreaterThanOrEqual(44);
    expect(screen.getByTestId('c').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByTestId('c'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Tag variants use the right token colours', () => {
  it('offer is kumkum with white text', async () => {
    await render(<Tag testID="t" variant="offer" label="7% OFF" />);
    expect(flat('t').backgroundColor).toBe(colors.kumkum);
  });
  it('best value is turmeric', async () => {
    await render(<Tag testID="t" variant="bestValue" label="BEST VALUE" />);
    expect(flat('t').backgroundColor).toBe(colors.turmeric);
  });
  it.each([['free', tags.free], ['full', tags.full], ['swapped', tags.swapped]] as const)('%s', async (v, t) => {
    await render(<Tag testID="t" variant={v} label="X" />);
    expect(flat('t').backgroundColor).toBe(t.bg);
  });
});

describe('Stepper', () => {
  it('+ calls onChange(n+1)', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={2} max={5} onChange={onChange} onRemove={() => {}} labels={labels} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add one' }));
    expect(onChange).toHaveBeenCalledWith(3);
  });
  it('− above 1 calls onChange(n-1)', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={2} max={5} onChange={onChange} onRemove={() => {}} labels={labels} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove one' }));
    expect(onChange).toHaveBeenCalledWith(1);
  });
  it('− at 1 calls onRemove, not onChange', async () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();
    await render(<Stepper value={1} max={5} onChange={onChange} onRemove={onRemove} labels={labels} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove one' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('+ at max is disabled and announces the maximum', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={5} max={5} onChange={onChange} onRemove={() => {}} labels={labels} />);
    const plus = screen.getByRole('button', { name: 'Maximum reached' });
    expect(plus.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(plus);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('never shows a value below 0', async () => {
    await render(<Stepper value={-3} max={5} onChange={() => {}} onRemove={() => {}} labels={labels} />);
    expect(screen.getByText('0')).toBeTruthy();
  });
  it('buttons are at least 44 high', async () => {
    await render(<Stepper testID="s" value={1} max={5} onChange={() => {}} onRemove={() => {}} labels={labels} />);
    expect(flat('s').minHeight).toBeGreaterThanOrEqual(44);
  });
});
