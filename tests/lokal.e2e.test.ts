// Uji ujung-ke-ujung terhadap Supabase LOKAL (menolak berjalan terhadap server lain).
// Butuh NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, dan APP_URL.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const app = process.env.APP_URL ?? "http://localhost:3002";
const local = url.startsWith("http://127.0.0.1");
const options = { auth: { persistSession: false } };

describe.skipIf(!local)("alur lengkap (lokal)", () => {
  let service: SupabaseClient;
  let admin: SupabaseClient;
  let user: SupabaseClient;
  const userIds: string[] = [];
  let input: Record<string, unknown>;
  let umk: { id: number; amount: number };

  const account = async (isAdmin: boolean) => {
    const email = `${randomUUID()}@uji.test`;
    const password = randomUUID();
    const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
    userIds.push(created.data.user!.id);
    if (isAdmin) await service.from("admins").insert({ user_id: created.data.user!.id });
    const client = createClient(url, publishable, options);
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
    return client;
  };

  const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.1`;
  const post = (body: unknown, from = ip()) =>
    fetch(app + "/api/hitung", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": from },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const calculate = async (patch: Record<string, unknown> = {}) => {
    const response = await post({ ...input, ...patch });
    expect(response.status).toBe(200);
    return response.json();
  };

  beforeAll(async () => {
    service = createClient(url, secret, options);
    admin = await account(true);
    user = await account(false);
    const one = async (table: string, column: string, value: string) =>
      (await service.from(table).select("*").eq(column, value).single()).data!;
    const region = await one("regions", "name", "Kota Surabaya");
    const position = (await service.from("positions").select("*").order("id").limit(1).single()).data!;
    const level = (await service.from("job_levels").select("*").order("ordinal").limit(1).single()).data!;
    const experience = (await service.from("experience_levels").select("*").order("ordinal").limit(1).single()).data!;
    const education = (await service.from("education_levels").select("*").order("ordinal").limit(1).single()).data!;
    input = {
      regionId: region.id, sectorId: position.sector_ids[0], positionId: position.id, jobLevelId: level.id,
      experienceId: experience.id, educationId: education.id, studyProgramId: null, size: "besar",
      scope: "nasional", isStartup: false, workType: "onsite", hardSkillIds: [], softSkillIds: [],
    };
    umk = (await service.from("umk").select("id,amount").match({ region_id: region.id, year: 2026 }).single()).data!;
  });

  afterAll(async () => {
    for (const id of userIds) await service.auth.admin.deleteUser(id);
  });

  it("publik mendapat hasil tanpa login", async () => {
    const result = await calculate();
    expect(result.method).toBe("Rumus dasar");
    expect(result.confidence).toBe("rendah");
    expect(result.umk).toMatchObject({ year: 2026, amount: Number(umk.amount) });
    expect(result.livingCost.amount).toBe(2905004);
    expect(result.low).toBeLessThanOrEqual(result.ideal);
    expect(result.ideal).toBeGreaterThanOrEqual(Number(umk.amount));
  });

  it("menolak input di luar referensi, teks bebas, dan JSON rusak", async () => {
    expect((await post({ ...input, regionId: 999999 })).status).toBe(400);
    expect((await post({ ...input, catatan: "bebas" })).status).toBe(400);
    expect((await post({ ...input, size: "raksasa" })).status).toBe(400);
    expect((await post("{rusak")).status).toBe(400);
    expect((await post("x".repeat(5000))).status).toBe(413);
  });

  it("membatasi 20 permintaan per menit per IP", async () => {
    const from = ip();
    const statuses: number[] = [];
    for (let i = 0; i < 22; i++) statuses.push((await post(input, from)).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(20)).toEqual([429, 429]);
  });

  it("akun bukan admin tidak melihat atau mengubah data rahasia", async () => {
    expect((await user.from("coefficients").select("*")).data).toEqual([]);
    expect((await user.from("umk").update({ amount: 1 }).eq("id", umk.id).select()).data).toEqual([]);
    expect((await user.from("admins").insert({ user_id: userIds[1] })).error).not.toBeNull();
    expect((await user.rpc("activate_model", { p_id: null })).error).not.toBeNull();
  });

  it("perubahan UMK dan koefisien oleh admin langsung mengubah hasil", async () => {
    const before = await calculate();
    const key = { factor: "posisi", option_key: String(input.positionId) };
    const coefficient = (await admin.from("coefficients").select("value").match(key).single()).data!;
    try {
      await admin.from("umk").update({ amount: Number(umk.amount) * 2 }).eq("id", umk.id).throwOnError();
      const doubled = await calculate();
      expect(doubled.ideal / before.ideal).toBeCloseTo(2, 2);
      await admin.from("coefficients").update({ value: Number(coefficient.value) * 1.5 }).match(key).throwOnError();
      expect((await calculate()).ideal / doubled.ideal).toBeCloseTo(1.5, 2);
    } finally {
      await admin.from("umk").update({ amount: umk.amount }).eq("id", umk.id).throwOnError();
      await admin.from("coefficients").update({ value: coefficient.value }).match(key).throwOnError();
    }
  });

  it("UMK menjadi batas bawah untuk besar, tidak untuk mikro", async () => {
    const key = { factor: "posisi", option_key: String(input.positionId) };
    const coefficient = (await admin.from("coefficients").select("value").match(key).single()).data!;
    try {
      await admin.from("coefficients").update({ value: 0.2 }).match(key).throwOnError();
      expect((await calculate()).ideal).toBe(Number(umk.amount));
      expect((await calculate({ size: "mikro" })).ideal).toBeLessThan(Number(umk.amount));
    } finally {
      await admin.from("coefficients").update({ value: coefficient.value }).match(key).throwOnError();
    }
  });

  it("database menolak aktivasi model bila syarat belum terpenuhi", async () => {
    const row = { weights: {}, feature_schema: {}, row_count: 1000, metrics: { mae: 1, baselineMae: 2 } };
    const inserted = await admin.from("model_versions").insert(row).select("id").single();
    expect(inserted.error).toBeNull();
    const activation = await admin.rpc("activate_model", { p_id: inserted.data!.id });
    expect(activation.error?.message).toContain("minimum");
    expect((await admin.from("model_versions").insert({ ...row, is_active: true })).error).not.toBeNull();
    await service.from("model_versions").delete().eq("id", inserted.data!.id);
  });
});
