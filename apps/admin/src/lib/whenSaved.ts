/** What a page's save handler gives back: a promise of "did it work", or nothing when the caller does not say. */
export type SaveResult = void | Promise<boolean>;

/** Clears or closes a form only when the server accepted it, so a refusal or a lost connection never throws away typing. */
export function whenSaved(r: SaveResult, done: () => void): void {
  if (r) void r.then((ok) => { if (ok) done(); });
  else done();
}
