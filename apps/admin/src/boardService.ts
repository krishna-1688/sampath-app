import type { boardApi, cashApi, listsApi, pickApi, staffApi, stockApi } from '@sampath/api';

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

export type ListsService = ReturnType<typeof listsApi>;
let lists: ListsService | null = null;
export const setListsService = (s: ListsService | null) => void (lists = s);
export const getListsService = (): ListsService | null => lists;

/** Signed address for a private list photo (staff may read every folder). */
let signer: ((path: string) => Promise<string>) | null = null;
export const setPhotoSigner = (f: typeof signer) => void (signer = f);
export const getPhotoSigner = () => signer;

import type { CatalogueApi } from '@sampath/api';
import type { UploadPorts } from './lib/upload';
let catalogue: CatalogueApi | null = null;
export const setCatalogueService = (s: CatalogueApi | null) => void (catalogue = s);
export const getCatalogueService = (): CatalogueApi | null => catalogue;
/** Resize + sign + PUT for product photos; set in wire.ts (the real browser and Supabase functions). */
let uploads: UploadPorts | null = null;
export const setUploadPorts = (p: UploadPorts | null) => void (uploads = p);
export const getUploadPorts = (): UploadPorts | null => uploads;

import type { MerchApi } from '@sampath/api';
let merch: MerchApi | null = null;
export const setMerchService = (s: MerchApi | null) => void (merch = s);
export const getMerchService = (): MerchApi | null => merch;

export type CashService = ReturnType<typeof cashApi>;
let cash: CashService | null = null;
export const setCashService = (s: CashService | null) => void (cash = s);
export const getCashService = (): CashService | null => cash;
