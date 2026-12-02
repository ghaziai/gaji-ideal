import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/admin/tabs";
import { requireAdmin } from "@/lib/admin/server";
import { logout } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Gaji Ideal Jatim", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Dashboard Admin</h1>
        <form action={logout} className="flex items-center gap-2 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
          <Button type="submit" variant="outline" size="sm">Keluar</Button>
        </form>
      </header>
      <Tabs />
      <main className="min-w-0 py-4">{children}</main>
    </div>
  );
}
