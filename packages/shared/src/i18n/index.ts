// Tamil is the default language. Product and category names come from the database in both languages.
import en from './en.json';
import ta from './ta.json';

export type Lang = 'ta' | 'en';
export const DEFAULT_LANG: Lang = 'ta';

export const pickName = (row: { name_ta?: string | null; name_en: string }, lang: Lang) =>
  lang === 'ta' && row.name_ta ? row.name_ta : row.name_en;
export const pickTitle = (row: { title_ta?: string | null; title_en?: string | null }, lang: Lang) =>
  (lang === 'ta' ? row.title_ta || row.title_en : row.title_en || row.title_ta) ?? '';

export const strings = { ta, en } as const;
export type Strings = typeof en;
export const t = (lang: Lang): Strings => strings[lang];
