import { RpcError, type RpcPort } from '../port';

// Structural type so this package does not depend on supabase-js itself; pass the real client in.
interface SupabaseLike {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string; details?: string | null } | null }>;
}

export function supabaseAdapter(client: SupabaseLike): RpcPort {
  return {
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      // PostgREST treats a missing key as "use the default", so drop undefined values.
      const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
      const { data, error } = await client.rpc(fn, clean);
      if (error) throw new RpcError(fn, error.message, error.code, error.details ?? undefined);
      return data as T;
    },
  };
}
