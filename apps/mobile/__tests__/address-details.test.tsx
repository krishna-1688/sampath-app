import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { DetailsView } from '../src/features/address/DetailsView';
import { OutsideView } from '../src/features/address/OutsideView';

const en = t('en').addrDetails;
const base = { lang: 'en' as const, villages: ['Melur', 'Pudhur'], mainPhone: '+919876543210', saving: false, onSave: jest.fn(), error: null as string | null };
const fill = async (landmark: string) => {
  await fireEvent.press(screen.getByRole('radio', { name: 'Melur' }));
  await fireEvent.press(screen.getByRole('radio', { name: en.home }));
  await fireEvent.changeText(screen.getByLabelText(en.landmark), landmark);
};

describe('DetailsView', () => {
  beforeEach(() => base.onSave.mockClear());
  it('saves a valid form with the trimmed values', async () => {
    await render(<DetailsView {...base} />);
    await fill('  near the temple ');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).toHaveBeenCalledWith({ label: 'home', village: 'Melur', house: '', landmark: 'near the temple', altPhone: undefined });
  });
  it('shows a landmark error and does not save when it is too short', async () => {
    await render(<DetailsView {...base} />);
    await fill('abc');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(en.errLandmarkShort)).toBeTruthy();
  });
  it('refuses a second phone equal to the main number', async () => {
    await render(<DetailsView {...base} />);
    await fill('near the temple');
    await fireEvent.changeText(screen.getByLabelText(en.altPhone), '9876543210');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(en.errPhoneSame)).toBeTruthy();
  });
  it('requires a village and a label', async () => {
    await render(<DetailsView {...base} />);
    await fireEvent.changeText(screen.getByLabelText(en.landmark), 'near the temple');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).not.toHaveBeenCalled();
    expect(screen.getByText(en.errVillage)).toBeTruthy();
    expect(screen.getByText(en.errLabel)).toBeTruthy();
  });
  it('does not save twice while saving', async () => {
    await render(<DetailsView {...base} saving />);
    await fill('near the temple');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).not.toHaveBeenCalled();
  });
  it('shows a server error', async () => {
    await render(<DetailsView {...base} error={en.errSave} />);
    expect(screen.getByText(en.errSave)).toBeTruthy();
  });
});

describe('OutsideView (design 6)', () => {
  const o = t('en').outsideArea;
  it('says we do not deliver there yet and offers to try another spot or go home', async () => {
    const onAgain = jest.fn(), onHome = jest.fn();
    await render(<OutsideView lang="en" km={14.2} onAgain={onAgain} onHome={onHome} />);
    expect(screen.getByText(o.title)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: o.again }));
    await fireEvent.press(screen.getByRole('button', { name: o.home }));
    expect(onAgain).toHaveBeenCalled();
    expect(onHome).toHaveBeenCalled();
  });
});
