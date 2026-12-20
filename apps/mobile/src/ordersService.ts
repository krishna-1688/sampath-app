import type { ordersApi } from '@sampath/api';

export type OrdersService = ReturnType<typeof ordersApi>;
let service: OrdersService | null = null;

/** Wired to Supabase with the other services (M3.5 / M5.5); tests inject a fake. */
export const setOrdersService = (s: OrdersService | null) => void (service = s);
export const getOrdersService = (): OrdersService | null => service;
