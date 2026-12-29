"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { PESAN } from "@/lib/pesan";
import { Salah } from "./ui";

export const KATEGORI: [string, string][] = [["account", "Akun atau masuk"], ["schedule", "Jadwal tes"], ["during_test", "Kendala saat tes"], ["audio", "Audio tidak terdengar"], ["other", "Lainnya"]];

/** Formulir ke admin. Peserta yang sudah masuk hanya menulis kendalanya; halaman, soal, dan koneksi disertakan otomatis. */
export function FormAdmin({ masuk = true, kategori = "other", catatan, awal = "", ringkas, polos, email, onBatal }: { masuk?: boolean; kategori?: string; catatan?: string; awal?: string; ringkas?: boolean; polos?: boolean; email?: string; onBatal?: () => void }) {
  const [v, setV] = useState({ name: "", email: "", category: kategori, body: awal, website: "" });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; number: number; token: string | null } | null>(null);
  const janji = useApi<{ reply: string }>("/api/support/info").data?.reply;
  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (v.body.trim().length < 3) return setErr(PESAN.pesanAdmin);
    setBusy(true); setErr("");
    const body = `${v.body.trim()}${catatan ? `\n\n(${catatan})` : ""}`;
    try { setDone(await api("/api/support", { json: { ...v, body: body.length < 10 ? `Kendala: ${body}` : body, page: window.location.pathname }, silent: true })); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (done) return <div role="status" className="ei-cream !p-5"><b>Pesan Anda sudah terkirim, nomor {done.number}.</b><p className="mt-1">Balasannya masuk ke email Anda{janji ? `, ${janji}` : ""}.</p>{!ringkas && <Link className="ei-link" href={`/support/${done.id}${done.token ? `?t=${done.token}` : ""}`}>Lihat pesan Anda</Link>}</div>;
  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      {!masuk && <div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-1.5"><span className="ei-label">Nama Anda</span><input className="ei-field" autoComplete="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label><label className="flex flex-col gap-1.5"><span className="ei-label">Email</span><input type="email" className="ei-field" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></label></div>}
      {!ringkas && !polos && <label className="flex flex-col gap-1.5"><span className="ei-label">Tentang apa?</span><select className="ei-field" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>{KATEGORI.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
      <label className="flex flex-col gap-1.5"><span className="ei-label">{polos ? "Ceritakan kendala Anda" : "Apa kendalanya?"}</span><textarea className="ei-field" maxLength={3000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} placeholder={polos ? "Apa yang terjadi, dan di halaman mana?" : "Satu kalimat juga cukup"} /></label>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
      {catatan && <p className="ei-small">Kami sertakan otomatis: {catatan}. Jawaban Anda tidak ikut dikirim.</p>}
      {email && <p className="ei-small">Email akun Anda, <span className="break-all">{email}</span>, ikut dikirim agar admin mudah membantu.{janji ? ` Balasannya ${janji}.` : ""}</p>}
      <Salah teks={err} />
      <div className="flex flex-wrap gap-3"><button className="ei-btn-blue" disabled={busy}>{busy ? "Mengirim…" : "Kirim ke admin"}</button>{onBatal && <button type="button" className="ei-btn-line !min-h-[52px]" onClick={onBatal}>Batal</button>}</div>
    </form>
  );
}
