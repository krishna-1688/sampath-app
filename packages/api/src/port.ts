// Ports and adapters: screens call the discovery module, the module calls an RpcPort.
// In the app the port is supabase-js (PostgREST -> the same SQL functions); in tests and the browser demo it is PGlite.
export interface RpcPort {
  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T>;
}

export class RpcError extends Error {
  constructor(public fn: string, message: string, public code?: string, public detail?: string) { super(`${fn}: ${message}`); }
}

export interface RpcCall { fn: string; args: Record<string, unknown>; ms: number; ok: boolean }

/** Wraps a port to report every call (the demo's "under the hood" panel, latency logging). */
export function withTiming(port: RpcPort, onCall: (c: RpcCall) => void, now: () => number = () => performance.now()): RpcPort {
  return {
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const t0 = now();
      try { const r = await port.rpc<T>(fn, args); onCall({ fn, args, ms: now() - t0, ok: true }); return r; }
      catch (e) { onCall({ fn, args, ms: now() - t0, ok: false }); throw e; }
    },
  };
}
