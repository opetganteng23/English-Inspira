"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { pesan } from "@/lib/pesan";
import { namaBagian } from "@/lib/istilah";
import { Salah } from "./ui";

export function Dialog({ judul, children, aksi, onTutup }: { judul: string; children: React.ReactNode; aksi: React.ReactNode; onTutup: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const dulu = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>("button, input")?.focus(); return () => dulu?.focus?.(); }, []);
  // Fokus tetap di dalam dialog selama dialog terbuka.
  const tab = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return onTutup();
    if (e.key !== "Tab") return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input, a[href], textarea, select") ?? []);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(10,34,87,0.55)] sm:items-center sm:p-4" onKeyDown={tab}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={judul} className="flex max-h-[90dvh] w-full max-w-[520px] flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-6 text-ei-navy sm:rounded-3xl sm:p-7">
        <h2 className="ei-h2">{judul}</h2><div>{children}</div><div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">{aksi}</div>
      </div>
    </div>
  );
}

export type JedaInfo = { sections: string[]; next: number; answered: number; total: number; startsAt: string };
/** Jeda di antara dua bagian. Waktu bagian berikutnya baru berjalan setelah tombol ditekan (paling lama 10 menit). */
export function Jeda({ id, j, onMulai }: { id: string; j: JedaInfo; onMulai: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus(); const t = setInterval(() => { if (Date.now() > +new Date(j.startsAt)) void onMulai(); void fetch(`/api/attempts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {}); }, 15_000); return () => clearInterval(t); }, [id, j.startsAt, onMulai]);
  async function mulai() { setBusy(true); setErr(""); try { await api(`/api/attempts/${id}/advance`, { json: { fromIdx: j.next }, silent: true }); await onMulai(); } catch (e) { setErr(pesan(e)); setBusy(false); } }
  const berikut = namaBagian(j.sections[j.next]);
  return (
    <main lang="id" className="flex min-h-dvh items-center justify-center bg-white px-4 py-10 text-ei-navy">
      <div className="flex w-full max-w-[730px] flex-col items-start gap-5">
        <h1 ref={h} tabIndex={-1} className="font-display text-[34px] font-bold outline-none">{namaBagian(j.sections[j.next - 1])} selesai</h1>
        <p className="text-lg"><b>{j.answered} dari {j.total}</b> soal terjawab dan tersimpan.</p>
        <ol className="grid w-full gap-2 sm:grid-cols-3">{j.sections.map((s, i) => <li key={s} className={`rounded-2xl border px-4 py-3 ${i < j.next ? "border-ei-border bg-ei-blue-soft" : i === j.next ? "border-ei-navy" : "border-ei-border"}`}><b className="block">{namaBagian(s)}</b><span className="text-[15px]">{i < j.next ? "Selesai" : i === j.next ? "Berikutnya" : "Nanti"}</span></li>)}</ol>
        <p className="ei-sub">Tarik napas sebentar. Waktu bagian berikutnya belum berjalan. Bagian ini dimulai otomatis setelah 10 menit.</p>
        <Salah teks={err} />
        <button type="button" className="ei-btn-blue" disabled={busy} onClick={mulai}>{busy ? "Membuka…" : `Lanjut ke ${berikut}`}</button>
      </div>
    </main>
  );
}

/** Penutup tes: kepastian bahwa jawaban diterima, lalu kapan hasilnya keluar. */
export function Selesai({ id, kind, held }: { id: string; kind: string; held: boolean }) {
  const router = useRouter();
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }, []);
  const langsung = kind !== "final" && !held;
  const teks = kind === "final" ? "Semua jawaban tes resmi Anda sudah terkirim. Kami akan mengirim email saat skor resminya terbit." : langsung ? "Semua jawaban Anda sudah terkirim. Perkiraan skornya sudah bisa dilihat." : "Semua jawaban Anda sudah terkirim. Kami akan mengirim email saat penyelenggara mengumumkan hasilnya.";
  return (
    <main lang="id" className="on-dark flex min-h-dvh flex-col items-center justify-center gap-5 bg-ei-navy px-5 py-10 text-center text-white">
      <span aria-hidden className="flex h-[104px] w-[104px] items-center justify-center rounded-full bg-ei-gold"><svg width="60" height="46" viewBox="0 0 60 46" fill="none"><path d="M5 25l17 16L55 5" stroke="#0B2259" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      <h1 ref={h} tabIndex={-1} className="font-display text-[34px] font-bold leading-tight outline-none sm:text-[38px]">Tes selesai, kerja bagus</h1>
      <p className="max-w-[500px] text-lg text-ei-on-navy">{teks}</p>
      <div className="flex flex-wrap justify-center gap-3">{langsung && <button type="button" className="ei-btn-gold" onClick={() => router.replace(`/results/${id}`)}>Lihat hasil</button>}<button type="button" className={langsung ? "ei-btn-dark !min-h-[52px]" : "ei-btn-gold"} onClick={() => router.replace("/home")}>Kembali ke Beranda</button></div>
    </main>
  );
}
