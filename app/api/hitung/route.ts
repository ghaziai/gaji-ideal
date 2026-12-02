import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { todayJakarta } from "@/lib/constants";
import { loadContext } from "@/lib/data/context";
import { loadReference } from "@/lib/data/reference";
import { compute } from "@/lib/engine/compute";
import { anonClient, serviceClient } from "@/lib/supabase/clients";
import { serviceKey } from "@/lib/supabase/env";
import { checkReferences, hitungSchema } from "@/lib/validation/hitung";

const LIMIT = 20;
const WINDOW_SECONDS = 60;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// Input pengunjung tidak disimpan dan tidak dicatat ke log.
export async function POST(request: Request) {
  try {
    const db = serviceClient();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "lokal";
    const key = createHash("sha256").update(`${serviceKey()}:${ip}`).digest("hex");
    const limit = await db.rpc("hit_rate_limit", { p_key: key, p_max: LIMIT, p_window_seconds: WINDOW_SECONDS });
    if (limit.error) throw new Error(limit.error.message);
    if (!limit.data) return fail("Terlalu banyak permintaan. Coba lagi dalam satu menit.", 429);

    const text = await request.text();
    if (text.length > 4000) return fail("Permintaan terlalu besar", 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return fail("Format permintaan tidak valid", 400);
    }
    const parsed = hitungSchema.safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Input tidak valid", 400);

    const invalid = checkReferences(parsed.data, await loadReference(anonClient()));
    if (invalid) return fail(invalid, 400);

    const { hardSkillIds, softSkillIds, studyProgramId, ...rest } = parsed.data;
    void studyProgramId; // jurusan hanya informasi, tidak memengaruhi hasil
    const input = { ...rest, skillIds: [...hardSkillIds, ...softSkillIds] };
    return NextResponse.json(compute(input, await loadContext(db, input, todayJakarta())), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("hitung:", error instanceof Error ? error.message : error);
    return fail("Perhitungan sedang tidak tersedia. Coba beberapa saat lagi.", 500);
  }
}
