import type { AccountApi } from '@sampath/api';

let service: AccountApi | null = null;

/** Account screen (design 25): wired with the other services; tests inject a fake. */
export const setAccountService = (s: AccountApi | null) => void (service = s);
export const getAccountService = (): AccountApi | null => service;
