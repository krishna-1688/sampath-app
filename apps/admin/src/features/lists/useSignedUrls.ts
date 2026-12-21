import { useCallback, useEffect, useRef, useState } from 'react';

/** Signed addresses for private photos. A path that cannot be signed gives '' so the page shows nothing instead of a broken link. */
export function useSignedUrls(paths: string[], sign: ((path: string) => Promise<string>) | null) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const done = useRef(new Set<string>());
  const key = paths.join('|');
  useEffect(() => {
    if (!sign) return;
    let live = true;
    for (const p of paths) {
      if (done.current.has(p)) continue;
      done.current.add(p);
      sign(p).catch(() => '').then((u) => { if (live) setUrls((x) => ({ ...x, [p]: u })); });
    }
    return () => { live = false; };
  }, [key, sign]);
  return useCallback((p: string) => urls[p] ?? '', [urls]);
}
