import { createClient, type SupabaseClient } from '@supabase/supabase-js';
let client: SupabaseClient | null = null;
export const isConfigured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export function supabaseBrowser() {
  if (!isConfigured()) return null;
  if (!client) client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  return client;
}
export async function authHeaders(): Promise<Record<string, string>> {
  const sb = supabaseBrowser(); if (!sb) return {};
  const { data } = await sb.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
export function guestKey() {
  let k = localStorage.getItem('sonora_guest_key');
  if (!k) { k = crypto.randomUUID() + crypto.randomUUID(); localStorage.setItem('sonora_guest_key', k); }
  return k;
}
export async function api(path: string, init: RequestInit = {}) {
  const headers = { 'Content-Type': 'application/json', 'x-guest-key': guestKey(), ...(await authHeaders()), ...(init.headers || {}) };
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
