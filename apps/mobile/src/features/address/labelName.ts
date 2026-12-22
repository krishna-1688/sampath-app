import { t, type Lang } from '@sampath/shared';

/** "home" is how it is saved; the customer reads "Home" or "வீடு". A name that is not one of the three is shown as it is. */
export function labelName(lang: Lang, label: string): string {
  const d = t(lang).addrDetails;
  return ({ home: d.home, parents: d.parents, other: d.other } as Record<string, string>)[label] ?? label;
}
