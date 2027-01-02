"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { jamId, tglId } from "@/lib/tanggal";
import { FormAdmin, KATEGORI } from "@/components/ei/Bantuan";
import { Balik, Baris, Gagal, Judul, Memuat, Salah } from "@/components/ei/ui";

const STATUS: Record<string, string> = { new: "Terkirim", in_progress: "Sedang ditangani", waiting: "Menunggu balasan Anda", resolved: "Selesai" };
const kategori = (k: string) => KATEGORI.find(([x]) => x === k)?.[1] ?? "Pesan";

/** Pesan ke admin untuk peserta dan pengunjung yang belum masuk. Staf memakai versi berbahasa Inggris di halaman yang sama. */
export function PesanPeserta({ masuk }: { masuk: boolean }) {
  const { data } = useApi<{ tickets: { id: string; number: number; categoryKey: string; status: string; preview: string; unread: boolean }[] }>(masuk ? "/api/support" : null);
  return (
    <div className="flex flex-col gap-8">
      <Judul model="percakapan" t="Tanya admin" s={masuk ? "Balasan masuk ke halaman ini dan ke email Anda." : "Kami membalas lewat email, lengkap dengan tautan untuk melihat pesan Anda."} />
      <section className="ei-card"><FormAdmin masuk={masuk} kategori={masuk ? "other" : "account"} /></section>
      {!!data?.tickets.length && <section><h2 className="ei-h2 mb-1">Pesan saya</h2><ul>{data.tickets.map((t) => <Baris key={t.id} judul={`${kategori(t.categoryKey)}, nomor ${t.number}`} teks={t.preview} status={t.unread ? "Ada balasan baru" : STATUS[t.status]} href={`/support/${t.id}`} />)}</ul></section>}
    </div>
  );
}

type T = { number: number; categoryKey: string; status: string; createdAt: string; messages: { from: "user" | "staff"; byName: string | null; body: string; at: string }[]; whatsapp: { number: string; afterMin: number } | null };
export function SatuPesan({ id, masuk }: { id: string; masuk: boolean }) {
  const token = useSearchParams().get("t"), q = token ? `?t=${encodeURIComponent(token)}` : "";
  const url = `/api/support/${id}${q}`;
  const { data, error, reload, setData } = useApi<T>(url);
  // Balasan admin muncul sendiri tanpa memuat ulang halaman.
  useEffect(() => { const iv = setInterval(() => { if (!document.hidden) api<T>(url, { silent: true }).then(setData).catch(() => {}); }, 10_000); return () => clearInterval(iv); }, [url, setData]);
  const [teks, setTeks] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function kirim(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(""); try { await api(`/api/support/${id}${q}`, { json: { body: teks }, silent: true }); setTeks(""); await reload(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } }
  if (!data) return error ? <Gagal teks={error} ulang={reload} /> : <Memuat teks="Memuat pesan Anda" />;
  return (
    <div className="flex flex-col gap-6">
      {masuk && <Balik href="/support">pesan saya</Balik>}
      <Judul t={kategori(data.categoryKey)} s={`Nomor ${data.number}, ${tglId(data.createdAt)}. ${STATUS[data.status]}.`} />
      {data.whatsapp && <div className="ei-cream flex flex-col items-start gap-3"><p>Belum ada balasan setelah {data.whatsapp.afterMin} menit. Bila Anda sedang mengerjakan tes, hubungi kami lewat WhatsApp dan sebutkan nomor {data.number}.</p><a className="ei-btn-blue" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${data.whatsapp.number}?text=${encodeURIComponent(`Pesan nomor ${data.number}`)}`}>Buka WhatsApp</a></div>}
      <ol className="flex flex-col gap-4">{data.messages.map((m, i) => <li key={i} className={`max-w-[88%] rounded-3xl px-5 py-3.5 ${m.from === "staff" ? "self-start rounded-bl-md bg-ei-pale" : "self-end rounded-br-md bg-ei-blue text-white"}`}><p className="text-sm font-semibold">{m.from === "staff" ? m.byName || "Admin" : "Anda"}, {tglId(m.at)} {jamId(m.at)}</p><p className="mt-1 whitespace-pre-line break-words">{m.body}</p></li>)}</ol>
      <form onSubmit={kirim} className="ei-card flex flex-col gap-4"><label className="flex flex-col gap-1.5"><span className="ei-label">{data.status === "resolved" ? "Masih ada kendala? Balas untuk membukanya lagi" : "Balasan Anda"}</span><textarea className="ei-field" maxLength={4000} value={teks} onChange={(e) => setTeks(e.target.value)} /></label><Salah teks={err} /><button className="ei-btn-blue self-start" disabled={busy || !teks.trim()}>{busy ? "Mengirim…" : "Kirim balasan"}</button></form>
    </div>
  );
}
