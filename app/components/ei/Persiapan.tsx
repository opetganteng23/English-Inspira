"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { ProgramJson } from "@/lib/program";
import { useProgram } from "./PesertaShell";

/** Nada uji singkat, dibuat di peramban supaya tidak bergantung pada unduhan. */
export function nadaUji() {
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const c = new C(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = 520; g.gain.value = 0.12; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 1.2);
  setTimeout(() => void c.close(), 1600);
}
export const diPonsel = () => typeof navigator !== "undefined" && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));

type Cek = { nama: string; ok: boolean | null; teks: string };
/** Cek perangkat: browser, koneksi, dan audio. Audio hanya bisa dipastikan oleh peserta. */
export function CekPerangkat({ onDone, onClose }: { onDone: () => Promise<void> | void; onClose: () => void }) {
  const [hasil, setHasil] = useState<Cek[]>([]);
  const [suara, setSuara] = useState<"belum" | "putar" | "ya" | "tidak">("belum");
  const [busy, setBusy] = useState(false);
  const judul = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    judul.current?.focus();
    const ua = navigator.userAgent, hp = diPonsel(), cocok = !hp && /Chrome\/|Edg\//.test(ua) && !/OPR\/|SamsungBrowser/.test(ua);
    const br: Cek = { nama: "Browser dan perangkat", ok: cocok, teks: cocok ? "Laptop atau PC dengan Chrome atau Edge. Siap dipakai." : hp ? "Ini ponsel atau tablet. Untuk mengerjakan tes, buka dari laptop atau PC." : "Pakai Chrome atau Edge versi terbaru agar tes berjalan lancar." };
    setHasil([br, { nama: "Koneksi", ok: null, teks: "Memeriksa…" }]);
    (async () => {
      const w: number[] = [];
      try { for (let i = 0; i < 3; i++) { const t = performance.now(); const r = await fetch(`/api/health?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) throw new Error(); w.push(performance.now() - t); } } catch { return setHasil([br, { nama: "Koneksi", ok: false, teks: "Koneksi terputus-putus. Pindah ke jaringan lain, lalu cek lagi." }]); }
      const m = w.sort((a, b) => a - b)[1];
      setHasil([br, { nama: "Koneksi", ok: m < 1500, teks: m < 1500 ? "Koneksi Anda stabil." : "Koneksi Anda lambat. Dekati router atau pakai jaringan lain saat tes." }]);
    })();
  }, []);
  async function selesai() { setBusy(true); try { await api("/api/program/onboarding", { json: { prep: "device" }, silent: true }); await onDone(); onClose(); } finally { setBusy(false); } }
  const tanda = (ok: boolean | null) => <span className={`shrink-0 text-[15px] font-semibold ${ok === false ? "text-ei-danger" : "text-ei-navy"}`}>{ok === null ? "Dicek" : ok ? "✓ Siap" : "Perlu dicek"}</span>;
  return (
    <section aria-label="Cek perangkat" className="ei-card flex flex-col gap-4">
      <h3 ref={judul} tabIndex={-1} className="ei-h3 outline-none">Cek perangkat</h3>
      <ul>
        {hasil.map((h) => <li key={h.nama} className="ei-row"><span className="min-w-0 flex-1"><b className="font-semibold">{h.nama}</b><span className="ei-small block">{h.teks}</span></span>{tanda(h.ok)}</li>)}
        <li className="ei-row"><span className="min-w-0 flex-1 basis-56"><b className="font-semibold">Audio</b><span className="ei-small block">{suara === "tidak" ? "Naikkan volume, pasang ulang headset, lalu putar lagi." : suara === "ya" ? "Suara terdengar jelas." : "Pasang headset, lalu putar nada uji."}</span></span>
          {suara === "ya" ? tanda(true) : <button type="button" className="ei-btn-line" onClick={() => { nadaUji(); setSuara("putar"); }}>Putar nada</button>}</li>
      </ul>
      {suara === "putar" && <div className="flex flex-wrap items-center gap-3"><span className="font-semibold">Apakah nadanya terdengar?</span><button type="button" className="ei-btn-line" onClick={() => setSuara("ya")}>Ya, terdengar</button><button type="button" className="ei-btn-line" onClick={() => setSuara("tidak")}>Belum</button></div>}
      <div className="flex flex-wrap gap-3"><button type="button" className="ei-btn-blue" disabled={busy || suara !== "ya"} onClick={selesai}>{suara === "ya" ? "Selesai" : "Putar nada dulu"}</button><button type="button" className="ei-btn-line" onClick={onClose}>Tutup</button></div>
    </section>
  );
}

const Kartu = ({ judul, teks, aksi, done, href, onClick }: { judul: string; teks: string; aksi: string; done: boolean; href?: string; onClick?: () => void }) => {
  const isi = <><span className="min-w-0 text-left"><b className="block font-semibold text-ei-navy">{judul}</b><span className="ei-small block">{teks}</span></span><span className="shrink-0 font-semibold text-ei-blue">{done ? "✓ Selesai" : aksi}</span></>;
  const c = "flex min-h-[72px] w-full items-center justify-between gap-4 rounded-2xl border border-ei-border bg-white px-5 py-3 hover:bg-ei-pale";
  return <li>{href ? <Link href={href} className={c}>{isi}</Link> : <button type="button" className={c} onClick={onClick}>{isi}</button>}</li>;
};

/** Tiga persiapan sebelum tes. Di Tes saya, "Baca aturan" menjadi kotak centang di samping aturannya. */
export function Persiapan({ p, centang }: { p: ProgramJson; centang?: boolean }) {
  const { reload } = useProgram();
  const [cek, setCek] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = [p.prep.device, p.prep.sample, p.prep.rules].filter(Boolean).length;
  async function aturan() { if (p.prep.rules) return; setBusy(true); try { await api("/api/program/onboarding", { json: { prep: "rules" }, silent: true }); await reload(); } finally { setBusy(false); } }
  return (
    <section id="persiapan" className="flex scroll-mt-6 flex-col gap-3">
      <div><h2 className="ei-h2">Persiapan Anda</h2><p className="ei-sub">{n} dari 3 selesai</p></div>
      {cek ? <CekPerangkat onDone={reload} onClose={() => setCek(false)} /> : (
        <ul className="flex flex-col gap-3">
          <Kartu judul="Cek perangkat" teks="Audio, browser, dan koneksi" aksi="Cek" done={p.prep.device} onClick={() => setCek(true)} />
          <Kartu judul="Coba contoh soal" teks="3 soal, sekitar 2 menit" aksi="Coba" done={p.prep.sample} href="/contoh-soal" />
          {centang ? <li><label className="flex min-h-[72px] cursor-pointer items-center gap-4 rounded-2xl border border-ei-border bg-white px-5 py-3"><input type="checkbox" className="ei-check" checked={p.prep.rules} disabled={p.prep.rules || busy} onChange={aturan} /><b className="font-semibold">Saya sudah membaca aturan tes</b></label></li>
            : <Kartu judul="Baca aturan tes" teks="Perangkat dan cara pengerjaan" aksi="Baca" done={p.prep.rules} href="/tests#aturan" />}
        </ul>
      )}
    </section>
  );
}

export function AturanTes({ satuArah = true }: { satuArah?: boolean }) {
  return (
    <section id="aturan" className="ei-cream scroll-mt-6">
      <h2 className="ei-h3 mb-3">Aturan tes</h2>
      <ul className="flex list-disc flex-col gap-3 pl-5 text-base">
        <li><b>Laptop atau PC</b> dengan Chrome atau Edge terbaru, bukan ponsel.</li>
        <li><b>Headset</b> dan koneksi stabil. Audio hanya diputar sekali.</li>
        <li><b>Layar penuh.</b> Anda membagikan layar bila diminta, dan keluar dari tab tes akan tercatat.</li>
        {satuArah ? <li><b>Satu arah.</b> Anda tidak bisa kembali ke soal sebelumnya.</li> : <li><b>Bagian berurutan.</b> Anda bisa kembali ke soal sebelumnya, tetapi tidak ke bagian yang sudah selesai.</li>}
        <li><b>Koneksi putus?</b> Jawaban tersimpan dan tes bisa dilanjutkan.</li>
      </ul>
    </section>
  );
}
