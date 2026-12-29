import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

export function getSupabaseUrl(): string | null {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || null;
}

export function getSupabasePublishableKey(): string | null {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    null
  );
}

/**
 * Public Supabase client using the publishable key (safe with RLS).
 * Never uses service_role credentials.
 */
export function getSupabasePublicClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  if (!url || !key) return null;
  if (!publicClient) {
    publicClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publicClient;
}

/**
 * Server-only admin client (requires SUPABASE_SERVICE_ROLE_KEY in server env).
 * Never import or call this from Client Components.
 */
export function getSupabaseServerAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") return null;
  const url = getSupabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  if (!adminClient) {
    adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export async function probeSupabaseConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  url: string | null;
  pgvectorReady: boolean;
  documentCount: number;
  adminConfigured: boolean;
  error?: string;
}> {
  const url = getSupabaseUrl();
  const adminConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const client = getSupabasePublicClient();

  if (!url || !client) {
    return {
      configured: false,
      connected: false,
      url: null,
      pgvectorReady: false,
      documentCount: 0,
      adminConfigured,
    };
  }

  try {
    const { count, error } = await client
      .from("AgronomyDocument")
      .select("id", { count: "exact", head: true });

    if (error) {
      return {
        configured: true,
        connected: false,
        url,
        pgvectorReady: false,
        documentCount: 0,
        adminConfigured,
        error: error.message,
      };
    }

    return {
      configured: true,
      connected: true,
      url,
      pgvectorReady: (count ?? 0) > 0,
      documentCount: count ?? 0,
      adminConfigured,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      url,
      pgvectorReady: false,
      documentCount: 0,
      adminConfigured,
      error: (err as Error).message,
    };
  }
}
