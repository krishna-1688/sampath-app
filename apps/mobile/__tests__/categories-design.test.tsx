import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { CategoriesView } from '../src/features/categories/CategoriesView';

jest.mock('expo-image', () => ({ Image: 'Image' }));

const cats = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, name_ta: `வகை${i + 1}`, name_en: `Cat ${i + 1}`, image: null }));

// M14.7d (design 8): All categories.
describe('Categories (design 8)', () => {
  it('has the title with the other-language line, and a search box', async () => {
    const onSearch = jest.fn();
    await render(<CategoriesView lang="en" categories={cats} offline={false} onOpen={jest.fn()} onSearch={onSearch} />);
    expect(screen.getByText(t('en').categoriesPage.title)).toBeTruthy();
    expect(screen.getByText(`· ${t('ta').categoriesPage.title}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('search', { name: t('en').categoriesPage.search }));
    expect(onSearch).toHaveBeenCalled();
  });
  it('shows every category as a tile (no cap like Home) and opens it', async () => {
    const onOpen = jest.fn();
    await render(<CategoriesView lang="en" categories={cats} offline={false} onOpen={onOpen} onSearch={jest.fn()} />);
    expect(screen.getByText('Cat 11')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cat 3' }));
    expect(onOpen).toHaveBeenCalledWith(3);
  });
  it('speaks Tamil by default names', async () => {
    await render(<CategoriesView lang="ta" categories={cats} offline={false} onOpen={jest.fn()} onSearch={jest.fn()} />);
    expect(screen.getByText('வகை1')).toBeTruthy();
    expect(screen.getByText(`· ${t('en').categoriesPage.title}`)).toBeTruthy();
  });
  it('says so when offline', async () => {
    await render(<CategoriesView lang="en" categories={cats} offline onOpen={jest.fn()} onSearch={jest.fn()} />);
    expect(screen.getByText(t('en').homePage.offline)).toBeTruthy();
  });
});
