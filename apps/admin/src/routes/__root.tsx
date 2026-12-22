import { useState } from 'react';
import { createRootRoute, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { Gated } from '../components/Gated';
import { getAuthService, setSession, useSession } from '../auth/session';
import type { MenuKey } from '../auth/guard';
import { MENU_PATH, menuKeyForPath } from '../auth/paths';
import { setLang, useLang } from '../lang';

// TODO(M3.1): the name comes from the session claims; until then the menu shows the role.
function Root() {
  const session = useSession();
  const lang = useLang();
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [fallback, setFallback] = useState<MenuKey>('board');
  const active = menuKeyForPath(path) === 'board' && path !== '/' ? fallback : menuKeyForPath(path);
  const go = (k: MenuKey) => { setFallback(k); const to = MENU_PATH[k]; if (to) void navigate({ to }); };
  return (
    <Gated
      session={session}
      lang={lang}
      onLang={setLang}
      userName=""
      active={active}
      onNavigate={go}
      sendCode={(p) => getAuthService().sendCode(p)}
      verifyCode={(p, c) => getAuthService().verifyCode(p, c)}
      onSignedIn={() => {}}
      onSignOut={() => {
        void getAuthService().signOut().finally(() => setSession(null));
      }}
    >
      <Outlet />
    </Gated>
  );
}

export const Route = createRootRoute({ component: Root });
