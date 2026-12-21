// Pure logic of cleanup-lists (M11.7), kept free of Deno and Supabase imports so it can be tested with Vitest.
export interface DueRow { id: string; path: string }
export interface CleanupDeps {
  due(): Promise<DueRow[]>;
  /** Deletes the files; returns the paths that could not be deleted. Throws if storage is down. */
  removeFiles(paths: string[]): Promise<{ failed: string[] }>;
  /** Deletes the rows; returns how many went. */
  done(ids: string[]): Promise<number>;
}
export interface CleanupResult { found: number; removed: number; failed: number }

/** Files first, rows only after their file is gone. A row whose file could not be deleted stays for the next run. */
export async function runCleanup(d: CleanupDeps, batch = 100): Promise<CleanupResult> {
  const rows = await d.due();
  const out: CleanupResult = { found: rows.length, removed: 0, failed: 0 };
  for (let i = 0; i < rows.length; i += batch) {
    const part = rows.slice(i, i + batch);
    try {
      const { failed } = await d.removeFiles(part.map((r) => r.path));
      const bad = new Set(failed);
      const ok = part.filter((r) => !bad.has(r.path));
      if (ok.length > 0) out.removed += await d.done(ok.map((r) => r.id));
      out.failed += part.length - ok.length;
    } catch {
      out.failed += part.length;
    }
  }
  return out;
}
