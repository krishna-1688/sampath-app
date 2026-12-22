import { setLang, useLang } from '../i18n';
import { LanguagePill } from './LanguagePill';

/** The language pill, wired to the app's language. */
export function LanguageSwitch() {
  const lang = useLang();
  return <LanguagePill lang={lang} onToggle={() => void setLang(lang === 'ta' ? 'en' : 'ta')} />;
}
