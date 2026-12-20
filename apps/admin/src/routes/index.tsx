import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';

// Placeholder (M0.7). The real Today board arrives in M9.
export function IndexPage() {
  return <h1 className="text-2xl font-semibold">Today board</h1>;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/', component: IndexPage });
