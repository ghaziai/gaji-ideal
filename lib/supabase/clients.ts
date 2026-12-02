import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publicEnv, serviceKey } from "./env";

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Pengunjung anonim: hanya opsi referensi (dibatasi RLS). */
export const anonClient = () => createClient(publicEnv().url, publicEnv().key, noSession);

/** Service role: hanya dipakai server untuk perhitungan publik. */
export const serviceClient = () => createClient(publicEnv().url, serviceKey(), noSession);

/** Sesi admin (cookie); semua akses tetap melewati RLS. */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient(publicEnv().url, publicEnv().key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // dipanggil dari Server Component; cookie diperbarui oleh proxy.ts
        }
      },
    },
  });
}
