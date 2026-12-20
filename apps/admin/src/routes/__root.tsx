import { createRootRoute, Outlet } from '@tanstack/react-router';
import { Shell } from '../components/Shell';

// TODO(M3): role, user name and language come from the signed-in session; navigation from the router (M9+).
export const Route = createRootRoute({
  component: () => (
    <Shell role="owner" userName="—" lang="ta" active="board" onNavigate={() => {}}>
      <Outlet />
    </Shell>
  ),
});
