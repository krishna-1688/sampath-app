import { createRoute } from '@tanstack/react-router';
import { t, type Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { IndexPage } from './index';
import { useLang } from '../lang';

/** Picking (D-030): the day's orders, each with a link to its picking screen. The page a picker lands on after login. */
export function PickQueuePage({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  return (
    <>
      <nav className="mb-2 flex justify-end">
        <a href="/stock" className="flex min-h-tap items-center rounded-button border border-shopGreen px-3 font-semibold text-shopGreen">{t(lang).admin.stockPage.title}</a>
      </nav>
      <IndexPage lang={lang} pickOnly />
    </>
  );
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/pick', component: () => <PickQueuePage /> });
