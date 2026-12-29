"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { kapan, jamId } from "@/lib/tanggal";

type N = { id: string; title: string; body: string; href: string; read: boolean; at: string };

/** Pusat notifikasi. Bekerja dengan papan ketik; menutup dengan Esc dan mengembalikan fokus ke tombolnya. */
export function Notifikasi({ atas }: { atas?: boolean }) {
  const [items, setItems] = useState<N[]>([]);
  const [baru, setBaru] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const load = useCallback(async () => {
    try { const r = await fetch("/api/notifications", { cache: "no-store" }); if (!r.ok) return; const d = await r.json(); setItems(d.items); setBaru(d.unread); } catch { /* bukan fitur kritis */ }
  }, []);
  useEffect(() => {
    const lihat = () => btn.current?.offsetParent !== null; // dua lonceng (ponsel dan laptop): hanya yang tampak yang memuat
    if (lihat()) void load();
    const t = setInterval(() => { if (document.visibilityState === "visible" && lihat()) void load(); }, 60_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const luar = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", luar); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", luar); document.removeEventListener("keydown", esc); };
  }, [open]);
  async function dibaca() {
    setBaru(0); setItems((x) => x.map((n) => ({ ...n, read: true })));
    try { await fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) }); } catch { /* abaikan */ }
  }
  return (
    <div ref={box} className="relative">
      <button ref={btn} type="button" aria-expanded={open} aria-label={baru ? `Notifikasi, ${baru} belum dibaca` : "Notifikasi"} onClick={() => setOpen((o) => !o)} className="relative flex h-11 w-11 items-center justify-center rounded-xl text-ei-navy hover:bg-ei-track">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
        {baru > 0 && <span className="ei-num absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-ei-gold px-1 text-xs font-bold text-ei-navy">{baru > 9 ? "9+" : baru}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifikasi" className={`fixed z-40 flex flex-col overflow-hidden rounded-2xl border border-ei-border bg-white shadow-lg ${atas ? "bottom-4 left-[230px] max-h-[70dvh] w-[360px]" : "inset-x-3 top-[72px] max-h-[70dvh]"}`}>
          <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-ei-border px-4"><b className="font-display text-lg text-ei-navy">Notifikasi</b>{baru > 0 && <button type="button" className="ei-link text-[15px]" onClick={dibaca}>Tandai sudah dibaca</button>}</div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-2">
            {items.map((n) => {
              const isi = <><span className={`block text-base ${n.read ? "text-ei-navy" : "font-semibold text-ei-navy"}`}>{!n.read && <span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-ei-accent" />}{n.title}{!n.read && <span className="sr-only"> (belum dibaca)</span>}</span>{n.body && <span className="ei-small block">{n.body}</span>}<span className="block text-sm text-ei-muted">{kapan(n.at)}, {jamId(n.at)}</span></>;
              return <li key={n.id}>{n.href ? <Link href={n.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-ei-pale">{isi}</Link> : <div className="px-3 py-2.5">{isi}</div>}</li>;
            })}
            {!items.length && <li className="px-3 py-8 text-center text-base text-ei-muted">Belum ada notifikasi.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
