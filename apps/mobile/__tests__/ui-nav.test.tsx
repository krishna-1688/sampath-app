import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@sampath/shared';
import { CartBar, type CartBarLabels } from '../src/ui/CartBar';
import { BottomNav, type NavLabels } from '../src/ui/BottomNav';

const barLabels: CartBarLabels = {
  items: (n) => `${n} items`,
  moreForFree: (amt) => `${amt} more for free delivery`,
  free: 'Free delivery unlocked',
  viewCart: 'View cart',
};

describe('CartBar', () => {
  it('is hidden when the cart is empty', async () => {
    await render(<CartBar itemCount={0} total={0} freeDeliveryGap={0} labels={barLabels} onOpenCart={() => {}} />);
    expect(screen.queryByTestId('cartbar')).toBeNull();
  });
  it('shows the count, the total and the amount left for free delivery', async () => {
    await render(<CartBar itemCount={3} total={300} freeDeliveryGap={200} labels={barLabels} onOpenCart={() => {}} />);
    expect(screen.getByText('3 items · ₹300')).toBeTruthy();
    expect(screen.getByText('₹200 more for free delivery')).toBeTruthy();
  });
  it('says Free delivery when nothing is left to add', async () => {
    await render(<CartBar itemCount={2} total={600} freeDeliveryGap={0} labels={barLabels} onOpenCart={() => {}} />);
    expect(screen.getByText('Free delivery unlocked')).toBeTruthy();
    expect(screen.queryByText(/more for free/)).toBeNull();
  });
  it('opens the cart when tapped', async () => {
    const onOpenCart = jest.fn();
    await render(<CartBar itemCount={1} total={50} freeDeliveryGap={0} labels={barLabels} onOpenCart={onOpenCart} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onOpenCart).toHaveBeenCalledTimes(1);
  });
  it('fills the progress line in proportion to what is already in the cart', async () => {
    await render(<CartBar itemCount={1} total={300} freeDeliveryGap={100} labels={barLabels} onOpenCart={() => {}} />);
    expect(StyleSheet.flatten(screen.getByTestId('cartbar-progress').props.style).width).toBe('75%');
  });
  it('progress is full when free delivery is unlocked and never exceeds 100%', async () => {
    await render(<CartBar itemCount={1} total={900} freeDeliveryGap={0} labels={barLabels} onOpenCart={() => {}} />);
    expect(StyleSheet.flatten(screen.getByTestId('cartbar-progress').props.style).width).toBe('100%');
  });
  it('treats a negative gap as unlocked', async () => {
    await render(<CartBar itemCount={1} total={900} freeDeliveryGap={-5} labels={barLabels} onOpenCart={() => {}} />);
    expect(screen.getByText('Free delivery unlocked')).toBeTruthy();
  });
});

const navLabels: NavLabels = { home: 'Home', categories: 'Categories', orders: 'Orders', account: 'Account', main: 'Main' };

describe('BottomNav', () => {
  it('shows the four tabs from the design', async () => {
    await render(<BottomNav active="home" labels={navLabels} onSelect={() => {}} />);
    for (const l of ['Home', 'Categories', 'Orders', 'Account']) expect(screen.getByRole('button', { name: l })).toBeTruthy();
  });
  it('marks only the active tab as selected', async () => {
    await render(<BottomNav active="orders" labels={navLabels} onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Orders' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('button', { name: 'Home' }).props.accessibilityState).toMatchObject({ selected: false });
  });
  it('calls onSelect with the tab key', async () => {
    const onSelect = jest.fn();
    await render(<BottomNav active="home" labels={navLabels} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Categories' }));
    expect(onSelect).toHaveBeenCalledWith('categories');
  });
  it('tabs are at least 44 high and use the muted colour when inactive', async () => {
    await render(<BottomNav active="home" labels={navLabels} onSelect={() => {}} />);
    expect(StyleSheet.flatten(screen.getByTestId('tab-orders').props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(StyleSheet.flatten(screen.getByTestId('tab-label-orders').props.style).color).toBe(colors.textMuted);
    expect(StyleSheet.flatten(screen.getByTestId('tab-label-home').props.style).color).toBe(colors.shopGreen);
  });
});
