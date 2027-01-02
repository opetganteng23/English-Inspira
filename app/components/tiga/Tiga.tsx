"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Jembatan React ke mesin 3D (components/tiga/mesin.js). Mesin dimuat setelah halaman tampil; tanpa WebGL2 kanvasnya kosong
// dan semua keterangan tetap ada sebagai teks biasa. Semua kanvas hanya hiasan (aria-hidden).

export type NamaModel = "buku" | "headphone" | "percakapan" | "kalender" | "laptop" | "grafik" | "toga" | "bohlam" | "target" | "roket" | "dokumen" | "medali" | "piala" | "robot" | "perisai" | "koper" | "gedung" | "globe" | "pencari";

// ---------- Jeda animasi: satu pilihan untuk semua halaman, diingat di browser ----------
const KUNCI = "ei-gerak";
const dengar = new Set<() => void>();
const baca = () => { try { return localStorage.getItem(KUNCI) !== "0"; } catch { return true; } };
const langgan = (f: () => void) => { dengar.add(f); return () => { dengar.delete(f); }; };
export function useGerak() {
  const on = useSyncExternalStore(langgan, baca, () => true);
  const ubah = useCallback((v: boolean) => { try { localStorage.setItem(KUNCI, v ? "1" : "0"); } catch { /* abaikan */ } void mesin().then((m) => m.aturGerak(v)); dengar.forEach((f) => f()); }, []);
  return [on, ubah] as const;
}
let janji: Promise<typeof import("./mesin.js")> | null = null;
const mesin = () => (janji ??= import("./mesin.js").then((m) => { m.aturGerak(baca()); return m; }));

/** Tombol jeda untuk semua gerak 3D. Disembunyikan bila perangkat sudah meminta gerak dikurangi. */
export function JedaGerak({ teks, className = "" }: { teks: [jeda: string, putar: string]; className?: string }) {
  const [on, ubah] = useGerak();
  return (
    <button type="button" onClick={() => ubah(!on)} className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] font-semibold motion-reduce:hidden ${className}`}>
      <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden><path d={on ? "M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" : "M6 3.5v13l10-6.5z"} /></svg>{on ? teks[0] : teks[1]}
    </button>
  );
}

type Kendali = { pilih(i: number): void; ke(x: number): void; lepas(): void };
type Props = { model: NamaModel | "menara" | "gunung"; lapis?: string; aktif?: number; at?: number; kecil?: boolean; className?: string; saatSiap?: () => void };
/** Satu model 3D. Ukurannya dari className. Bisa diputar dengan menyeret, kecuali `kecil`. */
export function Model({ model, lapis = "", aktif = 0, at = 0, kecil = false, className = "", saatSiap }: Props) {
  const ref = useRef<HTMLCanvasElement>(null), k = useRef<Kendali | null>(null), kini = useRef({ aktif, at, saatSiap });
  kini.current = { aktif, at, saatSiap };
  useEffect(() => {
    let batal = false;
    void mesin().then((m) => {
      if (batal || !ref.current) return;
      k.current = m.pasang(ref.current, { model, lapis, kecil, at: kini.current.at, saatSiap: () => kini.current.saatSiap?.() });
      k.current?.pilih(kini.current.aktif);
    }).catch(() => { /* tanpa 3D halaman tetap lengkap */ });
    return () => { batal = true; k.current?.lepas(); k.current = null; };
  }, [model, lapis, kecil]);
  useEffect(() => { k.current?.pilih(aktif); }, [aktif]);
  useEffect(() => { k.current?.ke(at); }, [at]);
  return <canvas ref={ref} aria-hidden className={`block ${kecil ? "pointer-events-none" : "cursor-grab touch-pan-y active:cursor-grabbing"} ${className}`} />;
}

/** Kepulauan di hero: pulau tengah, jembatan, dan satu pulau per tujuan. Labelnya tautan biasa. */
export function Kepulauan({ pulau, gelap, children }: { pulau: { label: string; href: string; model: NamaModel }[]; gelap: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [ada, setAda] = useState(true), daftar = pulau.map((p) => p.model).join();
  useEffect(() => {
    let batal = false, lepas: (() => void) | null = null;
    void mesin().then((m) => { if (batal || !ref.current) return; lepas = m.kepulauan(ref.current, daftar.split(",")); setAda(!!lepas); }).catch(() => setAda(false));
    return () => { batal = true; lepas?.(); };
  }, [daftar]);
  return (
    <div ref={ref} className={`relative ${ada ? "pb-[420px] sm:pb-[520px] lg:min-h-[680px] lg:pb-0" : ""}`}>
      <canvas aria-hidden className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing ${ada ? "" : "hidden"}`} />
      <div className="pointer-events-none relative z-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">{children}</div>
      <div className={ada ? "tags" : "tags relative z-10 mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pb-10 sm:px-6 lg:px-10"}>
        {pulau.map((p) => <a key={p.label} href={p.href} className={`z-10 rounded-md px-3 py-1.5 text-sm font-semibold shadow-md transition-[opacity,background-color] duration-500 ${ada ? "absolute left-0 top-0 whitespace-nowrap opacity-0 focus-visible:!opacity-100" : ""} ${gelap ? "bg-white text-navy hover:bg-[#FFE3C2]" : "bg-navy text-white hover:bg-brand"}`}>{p.label}</a>)}
      </div>
    </div>
  );
}
