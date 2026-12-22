import type { MenuKey } from './guard';

/** Where each side-menu item goes. Items without a built screen yet are left out and do not navigate. */
export const MENU_PATH: Partial<Record<MenuKey, string>> = {
  board: '/', phoneOrder: '/orders/new', lists: '/lists', picking: '/pick', products: '/products', suppliers: '/suppliers', riders: '/riders', banners: '/banners',
};

/** Which menu item to highlight for a page address (sub-pages belong to their parent item). */
export function menuKeyForPath(path: string): MenuKey {
  if (path.startsWith('/orders/new')) return 'phoneOrder';
  if (path.startsWith('/lists')) return 'lists';
  if (path.startsWith('/products') || path.startsWith('/categories') || path.startsWith('/prices') || path.startsWith('/import')) return 'products';
  if (path.startsWith('/suppliers')) return 'suppliers';
  if (path.startsWith('/riders')) return 'riders';
  if (path.startsWith('/banners') || path.startsWith('/synonyms') || path.startsWith('/requests')) return 'banners';
  if (path.startsWith('/pick') || path.startsWith('/stock')) return 'picking';
  return 'board';
}
