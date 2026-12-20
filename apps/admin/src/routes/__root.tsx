import { useState } from 'react';
import { createRootRoute, Outlet } from '@tanstack/react-router';
import { Gated } from '../components/Gated';
import { getAuthService, setSession, useSession } from '../auth/session';
import type { MenuKey } from '../auth/guard';

// TODO(M9): menu navigation moves to real routes; role and name come from the session claims (M3.1).
function Root() {
  const session = useSession();
  const [active, setActive] = useState<MenuKey>('board');
  return (
    <Gated
      session={session}
      lang="ta"
      userName="—"
      active={active}
      onNavigate={setActive}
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
