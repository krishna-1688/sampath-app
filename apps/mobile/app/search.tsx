import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SearchView } from '../src/features/search/SearchView';
import { useSuggest } from '../src/features/search/useSuggest';
import { addRecent, clearRecents, loadRecents } from '../src/features/search/recents';
import { useLang } from '../src/i18n';

// Search with suggestions (design 10). Results are the next screen (M5.3b).
export default function SearchScreen() {
  const lang = useLang();
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<string[]>([]);
  const { data, error } = useSuggest(query);

  useEffect(() => {
    void loadRecents().then(setRecents);
  }, []);

  const submit = (q: string) => {
    if (!q.trim()) return;
    void addRecent(q).then(setRecents);
    router.push({ pathname: '/search-results', params: { q: q.trim() } } as never);
  };
  return (
    <SearchView lang={lang} query={query} onQuery={setQuery} recents={recents} suggestions={data} error={error}
      onSubmit={submit} onOpenProduct={(id) => router.push(`/product/${id}` as never)}
      onOpenCategory={(id) => router.push(`/category/${id}` as never)} onBack={() => router.back()}
      onClearRecents={() => void clearRecents().then(() => setRecents([]))} />
  );
}
