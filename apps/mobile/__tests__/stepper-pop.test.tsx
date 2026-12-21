import { render, screen } from '@testing-library/react-native';
import { Stepper } from '../src/ui/Stepper';

const labels = { increase: '+', decrease: '-', max: 'max', value: (n: number) => `qty ${n}` };
// Smoothness pass: the number sits in an animated wrapper that pops when it changes.
describe('Stepper pop', () => {
  it('shows the new number inside the animated wrapper after a change', async () => {
    const { rerender } = await render(<Stepper value={1} max={5} onChange={jest.fn()} onRemove={jest.fn()} labels={labels} />);
    expect(screen.getByTestId('stepper-value')).toBeTruthy();
    await rerender(<Stepper value={2} max={5} onChange={jest.fn()} onRemove={jest.fn()} labels={labels} />);
    expect(screen.getByText('2')).toBeTruthy();
  });
});
