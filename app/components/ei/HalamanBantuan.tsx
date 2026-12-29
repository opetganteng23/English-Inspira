"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { BANTUAN, cariBantuan, jumlahKata, seringDitanyakan, TOPIK_BANTUAN, type ItemBantuan, type TopikBantuan } from "@/lib/bantuan";
import { FormAdmin } from "./Bantuan";
import { useProgram } from "./PesertaShell";

function Item({ b, buka, onBuka, onBelum }: { b: ItemBantuan; buka: boolean; onBuka: () => void; onBelum: () => void }) {
  const [ya, setYa] = useState(false);
  return (
    <li className="border-b border-ei-border" id={`b-${b.id}`}>
      <h3><button type="button" aria-expanded={buka} aria-controls={`isi-${b.id}`} onClick={onBuka} className="flex min-h-[60px] w-full items-center justify-between gap-4 py-3 text-left font-semibold hover:text-ei-blue">{b.tanya}<svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-transform motion-reduce:transition-none ${buka ? "rotate-180" : ""}`}><path d="M5 9l7 7 7-7" /></svg></button></h3>
      {buka && <div id={`isi-${b.id}`} className="mb-4 flex flex-col items-start gap-4 rounded-2xl bg-ei-pale p-5">
        <ol className="flex flex-col gap-3">{b.langkah.map((l, i) => <li key={i} className="flex gap-3.5">{b.langkah.length > 1 && <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ei-blue text-sm font-bold text-white">{i + 1}</span>}<span>{l}</span></li>)}</ol>
        {b.href && <Link href={b.href} className="ei-btn-blue !min-h-[48px]">{b.tombol}</Link>}
        <div className="flex flex-wrap items-center gap-x-5" role="status">{ya ? <span className="font-semibold">Senang bisa membantu.</span> : <><span className="ei-small">Apakah ini membantu?</span><button type="button" className="min-h-[44px] font-semibold text-ei-blue" onClick={() => setYa(true)}>Ya</button><button type="button" className="min-h-[44px] font-semibold text-ei-blue" onClick={onBelum}>Belum, hubungi admin</button></>}</div>
      </div>}
    </li>
  );
}

export function HalamanBantuan() {
  const { program: p } = useProgram();
  const [q, setQ] = useState(""), [tab, setTab] = useState<TopikBantuan>("sebelum"), [buka, setBuka] = useState<string | null>(null);
  const [form, setForm] = useState<{ kategori: string; awal: string; n: number }>({ kategori: "other", awal: "", n: 0 });
  const admin = useRef<HTMLElement>(null);
  const hasil = useMemo(() => (q.trim() ? cariBantuan(q) : null), [q]);
  const keAdmin = (kategori: string, awal: string) => { setForm((f) => ({ kategori, awal, n: f.n + 1 })); setTimeout(() => { admin.current?.scrollIntoView({ block: "center" }); admin.current?.querySelector("textarea")?.focus(); }, 60); };
  useEffect(() => {
    const s = new URLSearchParams(window.location.search), l = s.get("lapor");
    if (l) keAdmin(l, l === "schedule" ? "Jadwal tes saya sudah lewat. Saya ingin meminta jadwal baru." : s.get("tentang") === "coach" ? "Saya ingin meminta jadwal coach untuk membahas hasil saya." : "");
  }, []);
  useEffect(() => { if (p) setTab(p.status === "done" || p.status === "review" ? "setelah" : "sebelum"); }, [p?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // Hanya jumlah kata yang dicatat, tidak pernah isi pencariannya (Tabel 7.3).
  useEffect(() => { if (!hasil || hasil.length) return; const t = setTimeout(() => void api("/api/analitik", { json: { name: "help_no_result", jumlahKata: jumlahKata(q) }, silent: true }).catch(() => {}), 1500); return () => clearTimeout(t); }, [hasil, q]);
  const pilih = (id: string) => { const b = BANTUAN.find((x) => x.id === id)!; setQ(""); setTab(b.topik); setBuka(id); setTimeout(() => document.getElementById(`b-${id}`)?.scrollIntoView({ block: "nearest" }), 60); };
  const daftar = (isi: ItemBantuan[]) => <ul>{isi.map((b) => <Item key={b.id} b={b} buka={buka === b.id} onBuka={() => setBuka(buka === b.id ? null : b.id)} onBelum={() => keAdmin(b.kategori ?? "other", `${b.tanya}. Langkah di Bantuan sudah saya coba, tetapi belum berhasil.`)} />)}</ul>;
  return (
    <>
      <section className="on-dark flex flex-col gap-4 rounded-3xl bg-ei-navy p-6 text-white sm:p-9">
        <h1 className="ei-h1 !text-white">Ada yang bisa dibantu?</h1>
        <div className="flex max-w-[720px] gap-2"><input type="search" aria-label="Cari bantuan" className="ei-field !border-0" placeholder="Cari, misalnya: audio" value={q} onChange={(e) => { setQ(e.target.value); setBuka(null); }} />{q && <button type="button" className="ei-btn-dark" onClick={() => setQ("")}>Hapus</button>}</div>
        <div className="flex flex-wrap items-center gap-2"><span className="mr-1">Sering ditanyakan:</span>{seringDitanyakan(p?.status ?? null, p?.official.status).map((id) => <button key={id} type="button" className="min-h-[44px] rounded-full bg-ei-blue-soft px-4 font-medium text-ei-navy hover:bg-white" onClick={() => pilih(id)}>{BANTUAN.find((b) => b.id === id)!.singkat}</button>)}</div>
      </section>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section aria-live="polite" className="flex flex-col gap-3">
          {hasil ? (hasil.length ? <><p className="ei-sub">{hasil.length} jawaban untuk “{q.trim()}”</p>{daftar(hasil)}</> : <div className="flex flex-col items-start gap-3"><p>Belum ada jawaban untuk “{q.trim()}”. Coba kata lain, atau tanyakan ke admin.</p><div className="flex flex-wrap gap-2">{["audio", "jadwal", "sertifikat", "kata sandi"].map((k) => <button key={k} type="button" className="ei-btn-line" onClick={() => setQ(k)}>{k}</button>)}</div><button type="button" className="ei-link" onClick={() => keAdmin("other", q.trim())}>Kirim pertanyaan ini ke admin</button></div>)
            : <><div role="group" aria-label="Topik bantuan" className="!grid !grid-cols-2 gap-2 sm:!grid-cols-4">{TOPIK_BANTUAN.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} className="ei-seg !px-2" onClick={() => { setTab(k); setBuka(null); }}>{l}</button>)}</div><p className="ei-sub">Pilih pertanyaan untuk melihat solusinya.</p>{daftar(BANTUAN.filter((b) => b.topik === tab))}</>}
        </section>
        <section ref={admin} className="ei-cream flex flex-col gap-4"><h2 className="ei-h2">Tanya admin</h2><FormAdmin key={form.n} kategori={form.kategori} awal={form.awal} email={p?.email} polos /><Link href="/support" className="ei-link self-start">Lihat pesan saya sebelumnya</Link></section>
      </div>
    </>
  );
}
