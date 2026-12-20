import type { boardApi, pickApi, staffApi, stockApi } from '@sampath/api';

export type BoardService = ReturnType<typeof boardApi>;
let service: BoardService | null = null;
export const setBoardService = (s: BoardService | null) => void (service = s);
export const getBoardService = (): BoardService | null => service;

/** Realtime on orders; returns the unsubscribe function. Wired in wire.ts. */
let subscribe: ((onChange: () => void) => () => void) | null = null;
export const setBoardSubscribe = (s: typeof subscribe) => void (subscribe = s);
export const getBoardSubscribe = () => subscribe;

export type StaffService = ReturnType<typeof staffApi>;
let staff: StaffService | null = null;
export const setStaffService = (s: StaffService | null) => void (staff = s);
export const getStaffService = (): StaffService | null => staff;

export type PickService = ReturnType<typeof pickApi>;
let pick: PickService | null = null;
export const setPickService = (s: PickService | null) => void (pick = s);
export const getPickService = (): PickService | null => pick;

export type StockService = ReturnType<typeof stockApi>;
let stock: StockService | null = null;
export const setStockService = (s: StockService | null) => void (stock = s);
export const getStockService = (): StockService | null => stock;
