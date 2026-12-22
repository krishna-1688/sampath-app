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
  it('a village that is not on the list can be typed', async () => {
    await render(<DetailsView {...base} villages={[]} />);
    await fireEvent.changeText(screen.getByLabelText(en.villageTitle), ' Siruvachur ');
    await fireEvent.press(screen.getByRole('radio', { name: en.home }));
    await fireEvent.changeText(screen.getByLabelText(en.landmark), 'near the temple');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(base.onSave).toHaveBeenCalledWith(expect.objectContaining({ village: 'Siruvachur' }));
  });
  it('a village button fills the box', async () => {
    await render(<DetailsView {...base} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Pudhur' }));
    expect(screen.getByLabelText(en.villageTitle).props.value).toBe('Pudhur');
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

// M14.7j (design 6): the chosen pin on top with Change, hints under the landmark, back.
describe('DetailsView matches design 6', () => {
  it('shows the pinned place with its zone line, and Change goes back to the pin', async () => {
    const onChangePin = jest.fn();
    await render(<DetailsView {...base} place="Amman Kovil Street, Melur" zoneLine="1.2 km · Zone A · Delivery ₹10" onChangePin={onChangePin} />);
    expect(screen.getByText('Amman Kovil Street, Melur')).toBeTruthy();
    expect(screen.getByText('1.2 km · Zone A · Delivery ₹10')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('en').cartPage.change }));
    expect(onChangePin).toHaveBeenCalled();
  });
  it('explains what makes a good landmark', async () => {
    await render(<DetailsView {...base} />);
    expect(screen.getByText(t('en').addrDetails.landmarkHelp)).toBeTruthy();
  });
});

// M14.7j (design 5): distance line when known, the "noted" card, call the shop, family hint.
describe('OutsideView matches design 5', () => {
  const o = t('en').outsideArea;
  it('says how far the pin is and offers a call to the shop', async () => {
    const onCall = jest.fn();
    await render(<OutsideView lang="en" km={12.6} onAgain={jest.fn()} onHome={jest.fn()} shopPhone="+910000000000" onCall={onCall} />);
    expect(screen.getByText(o.howFar.replace('{km}', '12.6'))).toBeTruthy();
    expect(screen.getByText(o.notedTitle)).toBeTruthy();
    expect(screen.getByText(o.family)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: o.call }));
    expect(onCall).toHaveBeenCalledWith('+910000000000');
  });
  it('without a distance it keeps the general line, and no call button without a phone', async () => {
    await render(<OutsideView lang="en" km={0} onAgain={jest.fn()} onHome={jest.fn()} />);
    expect(screen.getByText(o.body)).toBeTruthy();
    expect(screen.queryByRole('button', { name: o.call })).toBeNull();
  });
});
