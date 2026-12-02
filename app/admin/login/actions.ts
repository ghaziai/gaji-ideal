"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionClient } from "@/lib/supabase/clients";

const schema = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });
// pesan sama untuk semua kegagalan agar tidak membocorkan akun mana yang ada
const FAILED = { error: "Email atau kata sandi salah, atau akun bukan admin." };

export async function login(_state: { error: string }, form: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return FAILED;
  const db = await sessionClient();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return FAILED;
  const { data: admin } = await db.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) {
    await db.auth.signOut();
    return FAILED;
  }
  redirect("/admin");
}
