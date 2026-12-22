import { createRoute } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { IndexPage } from './index';

/** Picking (D-030): the day's orders, each with a link to its picking screen. The page a picker lands on after login. */
export function PickQueuePage({ lang = 'ta' }: { lang?: Lang }) {
  return <IndexPage lang={lang} pickOnly />;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/pick', component: () => <PickQueuePage /> });
