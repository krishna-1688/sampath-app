import { createRootRoute, Outlet } from '@tanstack/react-router';

export const Route = createRootRoute({
  component: () => (
    <main className="p-4">
      <Outlet />
    </main>
  ),
});
