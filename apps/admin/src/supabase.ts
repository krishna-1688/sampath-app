import { createClient } from '@supabase/supabase-js';

// Public URL and publishable key only (CLAUDE.md). Set in apps/admin/.env.local. Without them the screens show their error state.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
