"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TABS } from "@/lib/admin/entities";

export function Tabs() {
  const slug = usePathname().split("/")[2] ?? "";
  return (
    <nav aria-label="Menu admin" className="flex gap-1 overflow-x-auto border-b pb-2">
      {TABS.map((t) => {
        const active = t.slugs.includes(slug);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={`shrink-0 rounded-lg px-3 py-2 text-sm ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
