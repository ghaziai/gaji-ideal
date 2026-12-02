// Membuktikan pengunjung anonim tidak bisa membuka halaman/API admin maupun data rahasia.
// Butuh .env.local dan aplikasi yang sedang berjalan: APP_URL=http://localhost:3000 npm run test:e2e
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

try {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
} catch {
  // tanpa .env.local, pakai variabel lingkungan
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const app = process.env.APP_URL ?? "http://localhost:3000";
const db = createClient(url, key, { auth: { persistSession: false } });

const SECRET = ["coefficients", "settings", "salary_data", "model_versions", "admins", "ump", "umk", "living_costs", "companies", "rate_limits"];

describe("RLS untuk anonim", () => {
  it("boleh membaca opsi dropdown", async () => {
    const { data, error } = await db.from("regions").select("id,name").eq("active", true);
    expect(error).toBeNull();
    expect(data).toHaveLength(38);
  });
  it.each(SECRET)("tidak bisa membaca %s", async (table) => {
    const { data, error } = await db.from(table).select("*").limit(1);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });
  it("tidak bisa membaca bobot skill", async () => {
    expect((await db.from("skills").select("weight").limit(1)).error).not.toBeNull();
  });
  it.each(["regions", "sectors", "skills", ...SECRET])("tidak bisa menulis ke %s", async (table) => {
    expect((await db.from(table).insert({ id: 999999 })).error).not.toBeNull();
    expect((await db.from(table).delete().eq(table === "admins" ? "user_id" : table === "rate_limits" ? "key_hash" : "id", "0")).error).not.toBeNull();
  });
  it.each([
    ["activate_model", { p_id: null }],
    ["hit_rate_limit", { p_key: "x", p_max: 1, p_window_seconds: 1 }],
  ])("tidak bisa memanggil %s", async (fn, args) => {
    expect((await db.rpc(fn as string, args)).error).not.toBeNull();
  });
});

describe("halaman dan API admin untuk anonim", () => {
  it.each(["/admin", "/admin/umk", "/admin/data-gaji", "/admin/koefisien", "/admin/model", "/admin/umk/baru"])("%s dialihkan ke login", async (path) => {
    const response = await fetch(app + path, { redirect: "manual" });
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/admin/login");
  });
  it.each(["/admin/export/data-gaji", "/admin/export/koefisien"])("%s ditolak 401", async (path) => {
    expect((await fetch(app + path, { redirect: "manual" })).status).toBe(401);
  });
  it("POST ke halaman admin ditolak 401", async () => {
    const response = await fetch(app + "/admin/umk", { method: "POST", headers: { "Next-Action": "abc" }, body: "[]" });
    expect(response.status).toBe(401);
  });
  it("cookie sesi palsu tetap ditolak", async () => {
    const response = await fetch(app + "/admin/export/umk", { redirect: "manual", headers: { cookie: "sb-palsu-auth-token=abc" } });
    expect(response.status).toBe(401);
  });
});
