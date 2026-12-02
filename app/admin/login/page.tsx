import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin/server";
import { LoginForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Masuk Admin", robots: { index: false } };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-sm content-center px-4">
      <LoginForm />
    </main>
  );
}
