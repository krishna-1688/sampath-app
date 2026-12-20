import type { discovery } from '@sampath/api';

export type DiscoveryService = ReturnType<typeof discovery>;
let service: DiscoveryService | null = null;

/** The Supabase-backed port is wired in at M5.5 (query layer); tests and the demo can inject a PGlite one. */
export const setDiscoveryService = (s: DiscoveryService | null) => void (service = s);
export const getDiscoveryService = (): DiscoveryService | null => service;
