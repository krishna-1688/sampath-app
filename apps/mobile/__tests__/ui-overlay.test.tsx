import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { Sheet } from '../src/ui/Sheet';
import { Toast } from '../src/ui/Toast';
import { Skeleton } from '../src/ui/Skeleton';
import { EmptyState } from '../src/ui/EmptyState';

describe('Sheet', () => {
  it('shows its children when visible and nothing when hidden', async () => {
    const { rerender } = await render(<Sheet visible onClose={() => {}} title="Choose size"><Text>content</Text></Sheet>);
    expect(screen.getByText('content')).toBeTruthy();
    expect(screen.getByText('Choose size')).toBeTruthy();
    await rerender(<Sheet visible={false} onClose={() => {}} title="Choose size"><Text>content</Text></Sheet>);
    expect(screen.queryByText('content')).toBeNull();
  });
  it('closes on the Android back button', async () => {
    const onClose = jest.fn();
    await render(<Sheet visible onClose={onClose} title="t"><Text>c</Text></Sheet>);
    await fireEvent(screen.getByTestId('sheet'), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('closes when the dimmed area is tapped', async () => {
    const onClose = jest.fn();
    await render(<Sheet visible onClose={onClose} title="t"><Text>c</Text></Sheet>);
    await fireEvent.press(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toast', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('auto-hides after 3 seconds, not before', async () => {
    const onHide = jest.fn();
    await render(<Toast visible message="Added to cart" onHide={onHide} />);
    await act(async () => { jest.advanceTimersByTime(2900); });
    expect(onHide).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(200); });
    expect(onHide).toHaveBeenCalledTimes(1);
  });
  it('is announced to screen readers', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    await render(<Toast visible message="Added to cart" onHide={() => {}} />);
    expect(spy).toHaveBeenCalledWith('Added to cart');
    expect(screen.getByText('Added to cart')).toBeTruthy();
  });
  it('renders nothing when not visible and never fires onHide', async () => {
    const onHide = jest.fn();
    await render(<Toast visible={false} message="x" onHide={onHide} />);
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(screen.queryByText('x')).toBeNull();
    expect(onHide).not.toHaveBeenCalled();
  });
});

describe('Skeleton', () => {
  it('renders n rows', async () => {
    await render(<Skeleton rows={4} />);
    expect(screen.getAllByTestId('skeleton-row')).toHaveLength(4);
  });
  it('renders zero rows for 0', async () => {
    await render(<Skeleton rows={0} />);
    expect(screen.queryAllByTestId('skeleton-row')).toHaveLength(0);
  });
});

describe('EmptyState', () => {
  it('shows the title and an action that works', async () => {
    const onAction = jest.fn();
    await render(<EmptyState title="Your cart is empty" actionLabel="Browse" onAction={onAction} />);
    expect(screen.getByText('Your cart is empty')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Browse' }));
    expect(onAction).toHaveBeenCalled();
  });
  it('omits the action when none is given', async () => {
    await render(<EmptyState title="Nothing here" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
