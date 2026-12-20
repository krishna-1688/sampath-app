import type { boardApi } from '@sampath/api';

export type BoardService = ReturnType<typeof boardApi>;
let service: BoardService | null = null;
export const setBoardService = (s: BoardService | null) => void (service = s);
export const getBoardService = (): BoardService | null => service;

/** Realtime on orders; returns the unsubscribe function. Wired in wire.ts. */
let subscribe: ((onChange: () => void) => () => void) | null = null;
export const setBoardSubscribe = (s: typeof subscribe) => void (subscribe = s);
export const getBoardSubscribe = () => subscribe;
