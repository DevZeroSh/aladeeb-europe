import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { z } from "zod";

// Deliberately limited to the migration-backed operations exposed by this adapter.
// Generate the full schema from the target project after applying the migration.
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          locale: string;
          suspended: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          locale?: string;
          suspended?: boolean;
          created_at?: string;
        };
        Update: { display_name?: string; locale?: string; suspended?: boolean };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      reserve_order: {
        Args: { p_order: string; p_warehouse: string };
        Returns: undefined;
      };
      settle_order: {
        Args: { p_order: string; p_capture: boolean };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

const url = () => z.string().url().parse(process.env.NEXT_PUBLIC_SUPABASE_URL);
export async function supabaseSession() {
  const jar = await cookies();
  const key = z
    .string()
    .min(1)
    .parse(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return createServerClient<Database>(url(), key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) =>
        values.forEach(({ name, value, options }) =>
          jar.set(name, value, options),
        ),
    },
  });
}
export async function verifiedProfile() {
  const client = await supabaseSession();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  const result = await client
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  if (result.error) throw result.error;
  return result.data.suspended ? null : result.data;
}
export async function signInWithSupabase(email: string, password: string) {
  const client = await supabaseSession();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const profile = await verifiedProfile();
  if (!profile) {
    await client.auth.signOut({ scope: "local" });
    throw new Error("Account unavailable");
  }
  return profile;
}
export async function signOutOfSupabase() {
  const client = await supabaseSession();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw error;
}
function service() {
  return createClient<Database>(
    url(),
    z.string().min(1).parse(process.env.SUPABASE_SECRET_KEY),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
export async function reserveOrder(orderId: string, warehouse: string) {
  const { error } = await service().rpc("reserve_order", {
    p_order: orderId,
    p_warehouse: warehouse,
  });
  if (error) throw error;
}
export async function settleOrder(orderId: string, capture: boolean) {
  const { error } = await service().rpc("settle_order", {
    p_order: orderId,
    p_capture: capture,
  });
  if (error) throw error;
}
export async function storeProcessedImage(webp: Buffer) {
  const key = randomUUID() + ".webp";
  const bucket = service().storage.from("store-images");
  const { error } = await bucket.upload(key, webp, {
    contentType: "image/webp",
    upsert: false,
  });
  if (error) throw error;
  return bucket.getPublicUrl(key).data.publicUrl;
}
export async function readPrivateDocument(path: string) {
  const client = await supabaseSession();
  const { data, error } = await client.storage
    .from("business-private")
    .createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}
