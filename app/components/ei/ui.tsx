"use client";

import Link from "next/link";
import { forwardRef, useId, useState } from "react";
import { Model, type NamaModel } from "@/components/tiga/Tiga";

// Komponen dasar sisi peserta (buku handoff Bab 4). Satu komponen menerima data berbeda; jangan membuat salinan per layar.

/** Gunung sebagai penanda progres (4.6). `at` 0 = kaki gunung, 4 = puncak. Hanya hiasan, posisinya selalu juga ditulis sebagai teks. */
const TITIK: [number, number][] = [[172, 507], [326, 451], [313, 374], [378, 288], [367, 150]];
export function Mountain({ at = 0, className = "" }: { at?: number; className?: string }) {
  const [siap, setSiap] = useState(false), n = Math.max(0, Math.min(4, at));
  return (
    <div aria-hidden className={`relative overflow-hidden ${className.includes("absolute") ? "!absolute" : ""} ${className}`}>
      {/* Gambar datar tampil lebih dulu, dan tetap dipakai bila perangkat tidak mendukung 3D. */}
      {!siap && <GunungDatar n={n} className="absolute inset-0 h-full w-full" />}
      <Model model="gunung" at={n} saatSiap={() => setSiap(true)} className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${siap ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
function GunungDatar({ n, className }: { n: number; className: string }) {
  const a = TITIK[Math.floor(n)], b = TITIK[Math.ceil(n)], f = n % 1;
  const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
  return (
    <svg viewBox="0 0 620 620" preserveAspectRatio="xMidYMax meet" aria-hidden className={className}>
      {/* Gambar selalu utuh; langit, bukit, dan tanah dilanjutkan melewati bingkai supaya memenuhi ruang yang lebih lebar. */}
      <rect x="-3000" y="-3000" width="6620" height="3620" fill="#14426f" />
      <path d="M-3000 311H1V471H-3000Z M619 285H3620V471H619Z" fill="#2f6da8" />
      <circle cx="475" cy="148" r="79" fill="var(--color-gold)" />
      <path d="M0 311 C60 262 150 250 225 304 L225 470 L0 470Z M440 236 C500 236 560 254 620 285 L620 470 L420 470Z" fill="#2f6da8" />
      <path d="M367 130 C290 165 215 330 130 460 L440 470 C425 350 395 220 367 130Z" fill="#6ca4d6" />
      <path d="M367 130 C400 145 430 190 470 250 C520 325 575 405 652 470 L425 470 C435 370 395 230 367 130Z" fill="#4583bd" />
      <path d="M0 435 C90 415 180 432 260 446 C330 458 400 455 440 451 C500 446 560 462 620 458 L620 620 L0 620Z" fill="var(--color-navy)" />
      <path d="M-3000 435H1V620H-3000Z M619 458H3620V620H619Z" fill="var(--color-navy)" />
      <path d="M367 53 L367 140" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <path d="M371 56 L433 76 L371 97Z" fill="var(--color-accent)" />
      <path d="M367 140 L369 235 C372 262 386 275 377 292 C366 316 322 340 312 362 C307 382 340 408 337 430 C334 450 300 478 214 507" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeDasharray="1 24" />
      <g className="ei-dot" style={{ transform: `translate(${x}px, ${y}px)` }}><circle r="25" fill="#fff" /><circle r="18" fill="var(--color-accent)" /></g>
    </svg>
  );
}

export const Tag = ({ children }: { children: React.ReactNode }) => <span className="ei-tag">{children}</span>;

/** Kartu utama biru tua: label status, judul, penjelasan, satu aksi utama, dan gambar atau isi lain di kanan. */
export function Hero({ tag, title, text, children, side, at, as: H = "h2" }: { tag?: React.ReactNode; title: React.ReactNode; text?: React.ReactNode; children?: React.ReactNode; side?: React.ReactNode; at?: number; as?: "h1" | "h2" }) {
  return (
    <section className={`ei-hero on-dark grid ${side || at != null ? "lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]" : ""}`}>
      <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-9">
        {tag && <Tag>{tag}</Tag>}
        <div className="flex w-full flex-col gap-2"><H className="ei-hero-title">{title}</H>{text && <div className="max-w-[60ch] text-base leading-relaxed text-ei-on-navy">{text}</div>}</div>
        {children}
      </div>
      {side ? <div className="flex flex-col justify-center p-6 pt-0 sm:p-9 lg:pl-0">{side}</div> : at != null ? <Mountain at={at} className="h-[260px] w-full lg:h-full lg:min-h-[340px]" /> : null}
    </section>
  );
}
export const Actions = ({ children }: { children: React.ReactNode }) => <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">{children}</div>;

/** Isian dengan label di atas, petunjuk, dan pesan kesalahan di bawahnya. */
type FieldProps = { label: React.ReactNode; hint?: React.ReactNode; error?: string; aside?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>;
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, aside, id, className = "", ...p }, ref) {
  const auto = useId(), fid = id ?? auto, note = `${fid}-n`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3"><label htmlFor={fid} className="ei-label">{label}</label>{aside}</div>
      <input ref={ref} id={fid} className={`ei-field ${className}`} aria-invalid={!!error || undefined} aria-describedby={error || hint ? note : undefined} {...p} />
      {error ? <p id={note} className="ei-err">{error}</p> : hint ? <p id={note} className="ei-small">{hint}</p> : null}
    </div>
  );
});
export const PasswordField = forwardRef<HTMLInputElement, FieldProps>(function PasswordField({ label, hint, error, aside, id, ...p }, ref) {
  const [show, setShow] = useState(false);
  const auto = useId(), fid = id ?? auto, note = `${fid}-n`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3"><label htmlFor={fid} className="ei-label">{label}</label>{aside}</div>
      <div className="relative">
        <input ref={ref} id={fid} type={show ? "text" : "password"} className="ei-field pr-24" aria-invalid={!!error || undefined} aria-describedby={error || hint ? note : undefined} {...p} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={show ? "Sembunyikan kata sandi" : "Lihat kata sandi"} className="absolute inset-y-[1px] right-[1px] w-[84px] rounded-r-[13px] bg-ei-pale text-[15px] font-semibold text-ei-blue hover:bg-ei-track">{show ? "Tutup" : "Lihat"}</button>
      </div>
      {error ? <p id={note} className="ei-err">{error}</p> : hint ? <p id={note} className="ei-small">{hint}</p> : null}
    </div>
  );
});

/** Judul halaman. `model` menaruh pulau 3D kecil di sampingnya. */
export const Judul = ({ t, s, model }: { t: React.ReactNode; s?: React.ReactNode; model?: NamaModel }) => {
  const isi = <div className="flex min-w-0 flex-col gap-1.5"><h1 className="ei-h1">{t}</h1>{s && <p className="ei-sub">{s}</p>}</div>;
  return model ? <div data-hover className="flex items-center justify-between gap-4">{isi}<Model model={model} className="h-[92px] w-[104px] shrink-0 sm:-my-5 sm:h-[150px] sm:w-[190px]" /></div> : isi;
};
export const Memuat = ({ teks = "Memuat halaman Anda" }: { teks?: string }) => (
  <div role="status" className="flex flex-col gap-5"><span className="sr-only">{teks}</span><div className="h-10 w-56 animate-pulse rounded-xl bg-ei-pale motion-reduce:animate-none" /><div className="h-64 animate-pulse rounded-3xl bg-ei-pale motion-reduce:animate-none" /><div className="h-28 animate-pulse rounded-3xl bg-ei-pale motion-reduce:animate-none" /></div>
);
export const Gagal = ({ teks, ulang }: { teks: string; ulang?: () => void }) => (
  <div role="alert" className="ei-note-err flex flex-col items-start gap-3"><p>{teks}</p>{ulang && <button className="ei-btn-line" onClick={ulang}>Coba lagi</button>}</div>
);
export const Salah = ({ teks }: { teks: string }) => (teks ? <p role="alert" className="ei-note-err">{teks}</p> : null);

export const Kunci = () => (
  <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ei-pale text-ei-blue"><svg width="20" height="22" viewBox="0 0 20 22" fill="currentColor"><rect x="1" y="9" width="18" height="13" rx="3" /><path d="M5 10V6a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" strokeWidth="2.6" /></svg></span>
);
/** Baris daftar: penjelasan dan tombolnya selalu pada baris yang sama. */
export function Baris({ judul, teks, status, href, aksi = "Lihat", ikon }: { judul: React.ReactNode; teks?: React.ReactNode; status?: React.ReactNode; href?: string; aksi?: string; ikon?: React.ReactNode }) {
  return (
    <li className="ei-row">
      <span className="flex min-w-0 flex-1 basis-60 items-center gap-4">{ikon}<span className="min-w-0"><b className="block text-base font-semibold text-ei-navy">{judul}</b>{teks && <span className="ei-small block">{teks}</span>}</span></span>
      <span className="flex items-center gap-4">{status && <span className="text-[15px] font-semibold text-ei-muted">{status}</span>}{href && <Link href={href} className="ei-btn-line">{aksi}</Link>}</span>
    </li>
  );
}
/** Pembagian waktu tes per bagian (L-06). */
const WARNA = ["var(--color-gold)", "var(--color-sky)", "var(--color-cream)"];
export function BarBagian({ sections, soal, menit }: { sections: { name: string; minutes: number; questions: number }[]; soal: number; menit: number }) {
  return (
    <div className="flex flex-col gap-4 text-white">
      <p className="text-base"><b className="text-[22px] font-bold">{soal} soal</b> · sekitar {menit} menit</p>
      <div className="flex gap-1.5" aria-hidden>{sections.map((s, i) => <span key={s.name} className="h-3 rounded-full" style={{ background: WARNA[i % 3], flexGrow: Math.max(1, s.minutes), flexBasis: 0 }} />)}</div>
      <ul className="flex flex-col gap-2.5">{sections.map((s, i) => <li key={s.name} className="flex flex-wrap items-center justify-between gap-x-3"><span className="flex items-center gap-2.5 font-semibold capitalize"><span aria-hidden className="h-3 w-3 rounded-full" style={{ background: WARNA[i % 3] }} />{s.name}</span><span className="text-[15px] text-ei-on-navy">{s.questions} soal · {s.minutes} menit</span></li>)}</ul>
    </div>
  );
}
export const Balik = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="ei-link self-start">Kembali ke {children}</Link>;
