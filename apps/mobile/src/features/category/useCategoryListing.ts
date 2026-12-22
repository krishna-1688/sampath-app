import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item, SortKey } from '@sampath/api';
import { getDiscoveryService } from '../../discoveryService';

export const PAGE = 20;

/** Sold-out items stay visible, after everything that can be bought (order otherwise kept). */
export const sortSoldOutLast = (items: Item[]): Item[] => [...items.filter((i) => i.available), ...items.filter((i) => !i.available)];

export function useCategoryListing(categoryId: number, sort: SortKey) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const offset = useRef(0);
  const done = useRef(false);
  const busy = useRef(false);
  const gen = useRef(0);

  const loadMore = useCallback(async () => {
    const d = getDiscoveryService();
    if (!d || busy.current || done.current) return;
    busy.current = true;
    const mine = gen.current;
    setLoading(true);
    try {
      const page = await d.category(categoryId, sort, PAGE, offset.current);
      if (mine !== gen.current) return; // sort or category changed meanwhile
      offset.current += page.length;
      if (page.length < PAGE) done.current = true;
      setItems((prev) => [...prev, ...page]);
      setError(false);
    } catch {
      if (mine === gen.current) setError(true);
    } finally {
      if (mine === gen.current) { setLoading(false); busy.current = false; } // an old answer must not unlock the new list
    }
  }, [categoryId, sort]);

  useEffect(() => {
    gen.current += 1;
    offset.current = 0;
    done.current = false;
    busy.current = false;
    setItems([]);
    void loadMore();
  }, [loadMore]);

  return { items: sortSoldOutLast(items), loading, error, loadMore };
}
