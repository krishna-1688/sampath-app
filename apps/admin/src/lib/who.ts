/** Parts that may be missing, joined without loose separators: a customer has no name until they type one. */
export const joined = (sep: string, ...parts: (string | null | undefined)[]): string => parts.filter(Boolean).join(sep);

/** "Picking #9 · Meena, Melur" from the template; without a name or village those places disappear. */
export const orderTitle = (template: string, id: number, name: string | null, village: string | null): string => {
  const who = joined(', ', name, village);
  return template.replace('{id}', String(id)).replace(who ? '{name}, {village}' : ' · {name}, {village}', who);
};
