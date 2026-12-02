import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "./lib/supabase/env";

// Lapisan pertama: tolak pengunjung tanpa sesi dan perbarui cookie.
// Pemeriksaan tabel admins tetap dilakukan di server (requireAdmin) dan RLS.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = publicEnv();
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const c of list) request.cookies.set(c.name, c.value);
        response = NextResponse.next({ request });
        for (const c of list) response.cookies.set(c.name, c.value, c.options);
      },
    },
  });
  const { data } = await db.auth.getUser();
  const path = request.nextUrl.pathname;
  if (!data.user && path !== "/admin/login") {
    if (path.startsWith("/admin/export") || request.method !== "GET") {
      return NextResponse.json({ error: "Tidak berwenang" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
