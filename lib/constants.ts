export const SIZES = ["mikro", "kecil", "menengah", "besar"] as const;
export const SCOPES = ["lokal", "nasional", "multinasional"] as const;
export const WORK_TYPES = ["onsite", "hybrid", "remote"] as const;
export const MAX_SOFT_SKILLS = 5;

export type Size = (typeof SIZES)[number];
export type Scope = (typeof SCOPES)[number];
export type WorkType = (typeof WORK_TYPES)[number];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

/** Tanggal hari ini (WIB) dalam format YYYY-MM-DD. */
export const todayJakarta = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
