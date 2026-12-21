import { describe, expect, it } from 'vitest';
import { MENU_KEYS } from './guard';
import { MENU_PATH, menuKeyForPath } from './paths';

describe('menu paths', () => {
  it('maps the built screens to their routes', () => {
    expect(MENU_PATH.board).toBe('/');
    expect(MENU_PATH.phoneOrder).toBe('/orders/new');
    expect(MENU_PATH.lists).toBe('/lists');
    expect(MENU_PATH.products).toBe('/products');
    expect(MENU_PATH.suppliers).toBe('/suppliers');
    expect(MENU_PATH.banners).toBe('/banners');
  });
  it('only maps real menu keys', () => {
    for (const k of Object.keys(MENU_PATH)) expect(MENU_KEYS).toContain(k);
  });
  it('finds the highlighted menu item from a page address, including sub-pages', () => {
    expect(menuKeyForPath('/')).toBe('board');
    expect(menuKeyForPath('/products/abc')).toBe('products');
    expect(menuKeyForPath('/categories')).toBe('products');
    expect(menuKeyForPath('/prices')).toBe('products');
    expect(menuKeyForPath('/import')).toBe('products');
    expect(menuKeyForPath('/lists/12')).toBe('lists');
    expect(menuKeyForPath('/orders/new')).toBe('phoneOrder');
    expect(menuKeyForPath('/stock')).toBe('picking');
    expect(menuKeyForPath('/pick/7')).toBe('picking');
    expect(menuKeyForPath('/banners')).toBe('banners');
    expect(menuKeyForPath('/synonyms')).toBe('banners');
    expect(menuKeyForPath('/requests')).toBe('banners');
    expect(menuKeyForPath('/unknown')).toBe('board');
  });
});
