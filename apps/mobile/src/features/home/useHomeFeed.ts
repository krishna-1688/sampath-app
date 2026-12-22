import type { HomeSection } from '@sampath/api';
import { useSession } from '../../auth/session';
import { getDiscoveryService } from '../../discoveryService';
import { useCached } from '../../lib/query';

/** The home feed, saved per customer: it holds "buy again", which the next person on this phone must not see. */
export function useHomeFeed() {
  const session = useSession();
  const who = session && !session.expired ? session.phone ?? 'signed-in' : null;
  return useCached<HomeSection[]>({ key: who ? `home:${who}` : 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
}
