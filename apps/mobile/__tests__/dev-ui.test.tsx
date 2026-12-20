import { fireEvent, render, screen } from '@testing-library/react-native';
import DevUi from '../app/dev/ui';

describe('/dev/ui component gallery', () => {
  it('renders every component in Tamil first', async () => {
    await render(<DevUi />);
    expect(screen.getAllByText('பொன்னி பச்சரிசி').length).toBeGreaterThan(0);
    expect(screen.getByTestId('gallery-cartbar')).toBeTruthy();
    expect(screen.getByTestId('gallery-nav')).toBeTruthy();
    expect(screen.getByText('நல்லெண்ணெய் Gingelly oil')).toBeTruthy();
  });
  it('switches to English', async () => {
    await render(<DevUi />);
    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    expect(screen.getAllByText('ADD').length).toBeGreaterThan(0);
  });
});
