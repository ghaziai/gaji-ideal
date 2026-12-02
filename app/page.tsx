import { Kalkulator } from "@/components/form/kalkulator";
import { loadReference } from "@/lib/data/reference";
import { anonClient } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

export default async function Home() {
  const reference = await loadReference(anonClient()).catch((error: Error) => {
    console.error("opsi referensi:", error.message);
    return null;
  });
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Kalkulator Gaji Ideal Jawa Timur</h1>
        <p className="mt-1 text-muted-foreground">Perkiraan gaji bulanan berdasarkan UMK, posisi, dan profil Anda.</p>
      </header>
      {reference ? (
        <Kalkulator reference={reference} />
      ) : (
        <p role="alert" className="rounded-lg border p-4">Data referensi belum bisa dimuat. Coba beberapa saat lagi.</p>
      )}
    </main>
  );
}
