"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ProgramJson } from "@/lib/program";
import { askConfirm } from "@/components/Feedback";
import { JedaGerak } from "@/components/tiga/Tiga";
import { Notifikasi } from "./Notifikasi";
import { AksesBerakhir } from "./Akses";
import { Gagal, Memuat } from "./ui";

// Kerangka sisi peserta (buku handoff 3.1): enam menu, halaman turunan menyalakan induknya, dan Bantuan di samping nama produk.
const MENU: { href: string; label: string; juga?: string[] }[] = [
  { href: "/home", label: "Beranda", juga: ["/akses"] },
  { href: "/tests", label: "Tes saya", juga: ["/simulasi", "/itp"] },
  { href: "/results", label: "Hasil tes", juga: ["/certificates", "/upload-result"] },
  { href: "/latihan", label: "Latihan", juga: ["/learn", "/materials"] },
  { href: "/counselor", label: "Counselor", juga: ["/coaching"] },
  { href: "/profile", label: "Profil" },
];
/** Setelah akses berakhir, halaman ini diganti halaman Akses (A-21). */
const TERTUTUP = ["/home", "/tests", "/latihan", "/counselor", "/simulasi", "/itp", "/learn", "/materials", "/coaching", "/upload-result", "/akses"];
const di = (path: string, h: string) => path === h || path.startsWith(`${h}/`);

type Ctx = { program: ProgramJson | null; error: string; reload: () => Promise<void> };
const ProgramCtx = createContext<Ctx>({ program: null, error: "", reload: async () => {} });
/** Status program dari server; semua halaman membaca objek yang sama. */
export const useProgram = () => useContext(ProgramCtx);

export function PesertaShell({ ended, preview, children }: { ended: boolean; preview?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [program, setProgram] = useState<ProgramJson | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try {
      const r = await fetch("/api/program", { cache: "no-store" });
      if (r.status === 401) { window.location.href = "/sign-in"; return; }
      if (!r.ok) throw new Error();
      setProgram(await r.json()); setError("");
    } catch { setError("Data Anda belum termuat. Periksa koneksi, lalu coba lagi."); }
  }, []);
  // Dimuat ulang setiap pindah halaman dan saat peserta kembali ke tab ini, sehingga perubahan status tampil di semua halaman.
  useEffect(() => { void reload(); }, [reload, path]);
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [reload]);
  const aktif = MENU.find((m) => di(path, m.href) || m.juga?.some((j) => di(path, j)))?.href;
  async function keluar() {
    if (!(await askConfirm("Jawaban dan progres Anda sudah tersimpan.", { title: "Keluar dari akun?", confirmLabel: "Keluar", cancelLabel: "Batal", danger: false }))) return;
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/sign-in"); router.refresh();
  }
  const bantuan = <Link href="/help" aria-current={di(path, "/help") ? "page" : undefined} className={`inline-flex min-h-[44px] items-center rounded-[14px] border border-ei-navy px-4 text-[15px] font-medium ${di(path, "/help") ? "bg-ei-navy text-white" : "bg-white text-ei-navy hover:bg-ei-track"}`}>Bantuan</Link>;
  return (
    <ProgramCtx.Provider value={{ program, error, reload }}>
      <div lang="id" className="min-h-dvh bg-white text-ei-navy md:flex">
        <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold">Langsung ke isi</a>
        <aside className="bg-ei-pale md:sticky md:top-0 md:flex md:h-dvh md:w-[220px] md:shrink-0 md:flex-col md:overflow-y-auto">
          <div className="flex items-center justify-between gap-2 px-4 py-3 md:py-5">
            <Link href="/home" className="font-display text-lg font-bold leading-tight text-ei-navy max-md:max-w-[110px] md:max-w-[96px] md:text-base">English Inspira AI</Link>
            <span className="flex items-center gap-1"><span className="md:hidden"><Notifikasi /></span>{bantuan}</span>
          </div>
          <nav aria-label="Menu utama" className="px-4 pb-3 md:pb-0">
            <ul className="!grid !grid-cols-3 gap-1.5 md:!grid-cols-1 md:gap-2">
              {MENU.map((m) => <li key={m.href}><Link href={m.href} aria-current={aktif === m.href ? "page" : undefined} className={`flex min-h-[48px] items-center justify-center rounded-xl px-3 text-[15px] font-semibold md:justify-start ${aktif === m.href ? "bg-ei-blue text-white" : "text-ei-navy hover:bg-ei-track"}`}>{m.label}</Link></li>)}
            </ul>
          </nav>
          <div className="mt-auto hidden px-4 pt-4 md:block"><JedaGerak teks={["Jeda animasi", "Putar animasi"]} className="text-ei-muted hover:bg-ei-track hover:text-ei-navy" /></div>
          <div className="hidden items-center justify-between gap-2 px-4 pb-4 md:flex"><button type="button" onClick={keluar} className="min-h-[44px] rounded-lg px-3 text-[15px] font-semibold text-ei-muted hover:bg-ei-track hover:text-ei-navy">Keluar</button><Notifikasi atas /></div>
        </aside>
        <main id="isi" className="min-w-0 flex-1">
          {preview && <p className="bg-ei-cream px-5 py-2 text-[15px] text-ei-navy">Anda melihat halaman peserta sebagai admin. <Link href="/admin" className="font-semibold underline">Kembali ke admin</Link></p>}
          <div className="ei-masuk mx-auto flex w-full max-w-[1060px] flex-col gap-8 px-4 py-7 sm:px-9 sm:py-9">
            {ended && TERTUTUP.some((t) => di(path, t)) ? (program ? <AksesBerakhir /> : error ? <Gagal teks={error} ulang={reload} /> : <Memuat />) : children}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-8 md:hidden"><button type="button" onClick={keluar} className="ei-link">Keluar dari akun</button><JedaGerak teks={["Jeda animasi", "Putar animasi"]} className="text-ei-muted" /></div>
        </main>
      </div>
    </ProgramCtx.Provider>
  );
}

/** Bungkus halaman yang membutuhkan status program. */
export function DenganProgram({ children }: { children: (p: ProgramJson, reload: () => Promise<void>) => React.ReactNode }) {
  const { program, error, reload } = useProgram();
  if (program) return <>{children(program, reload)}</>;
  return error ? <Gagal teks={error} ulang={reload} /> : <Memuat />;
}
