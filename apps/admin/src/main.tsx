import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { Route as rootRoute } from './routes/__root';
import { Route as indexRoute } from './routes/index';
import { Route as pickRoute } from './routes/pick.$id';
import { Route as pickQueueRoute } from './routes/pick.index';
import { Route as stockRoute } from './routes/stock.route';
import { Route as orderRoute } from './routes/orders.$id';
import { Route as newOrderRoute } from './routes/orders.new.route';
import { ListDetailRouteDef, ListsIndexRoute } from './routes/lists.route';
import { CategoriesRouteDef, ImportRouteDef, PricesRouteDef, ProductFormRouteDef, ProductsIndexRoute, SuppliersRouteDef } from './routes/catalogue.route';
import { BannersRouteDef, RequestsRouteDef, SynonymsRouteDef } from './routes/merch.route';
import { Route as ridersRoute } from './routes/riders.route';
import { supabase } from './supabase';
import { wireAdmin } from './wire';
import { initAdminTelemetry } from './lib/telemetry';
import './index.css';

initAdminTelemetry();   // M14.2: no-op until VITE_SENTRY_DSN is set
if (supabase) void wireAdmin(supabase as never);

const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, pickQueueRoute, pickRoute, stockRoute, ridersRoute, newOrderRoute, orderRoute, ListsIndexRoute, ListDetailRouteDef, ProductsIndexRoute, ProductFormRouteDef, CategoriesRouteDef, SuppliersRouteDef, PricesRouteDef, ImportRouteDef, BannersRouteDef, SynonymsRouteDef, RequestsRouteDef]) });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}
