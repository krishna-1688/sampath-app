import type { ordersApi } from '@sampath/api';

export type OrdersService = ReturnType<typeof ordersApi>;
let service: OrdersService | null = null;

/** Wired to Supabase with the other services (M3.5 / M5.5); tests inject a fake. */
export const setOrdersService = (s: OrdersService | null) => void (service = s);
export const getOrdersService = (): OrdersService | null => service;

let realtime: ((onChange: () => void) => () => void) | null = null;
/** Realtime on `orders` filtered by user_id; wired with Supabase at M3.5/M5.5. Without it the list reloads on open and on retry. */
export const setOrdersRealtime = (s: typeof realtime) => void (realtime = s);
export const getOrdersRealtime = () => realtime;
