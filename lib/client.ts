"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";
import { createLocalStore } from "./store/local";
import { createSupabaseStore } from "./store/supabase";
import type { Store } from "./store/types";

let client: SupabaseClient | null = null;
let store: Store | null = null;

export const isDemo = supabaseConfig() === null;

export function getSupabase(): SupabaseClient | null {
  const config = supabaseConfig();
  if (!config) return null;
  client ??= createClient(config.url, config.anonKey, { auth: { flowType: "pkce" } });
  return client;
}

export function getStore(): Store {
  if (!store) {
    const supabase = getSupabase();
    store = supabase ? createSupabaseStore(supabase) : createLocalStore(window.localStorage);
  }
  return store;
}

/** Calls our own API, attaching the Supabase session when there is one. */
export async function api<T>(path: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers);
  const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(path, { ...init, headers });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status}).`);
  return body as T;
}
