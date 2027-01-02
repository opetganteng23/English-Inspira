"use client";

import Link from "next/link";
import { useState } from "react";
import { askConfirm } from "@/components/Feedback";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/client";
import { tglJam } from "@/lib/tanggal";
import { Gagal, Judul, Memuat, Salah } from "@/components/ei/ui";

type Open = { id: string; title: string; coach: string; startsAt: string; endsAt: string; mode: "online" | "offline"; room: string; left: number };
type Bk = { id: string; status: string; startsAt: string | null; endsAt: string | null; mode: string; meetingUrl: string; room: string; coach: string; quotaCharged: boolean; note: string; canCancel: boolean };
type D = { quota: { total: number; used: number; bookable: number } | null; rules: { registerBeforeHours: number; cancelBeforeHours: number }; open: Open[]; bookings: Bk[] };
const ST: Record<string, string> = { booked: "Terjadwal", present: "Hadir", absent: "Tidak hadir", excused: "Izin", cancelled: "Dibatalkan" };
const tempat = (m: string, room: string) => (m === "online" ? "Online" : `Tatap muka${room ? `, ${room}` : ""}`);

export default function Coaching() {
  const { data, loading, error, reload } = useApi<D>("/api/coaching");
  const [err, setErr] = useState(""), [busy, setBusy] = useState("");
  const run = async (key: string, fn: () => Promise<unknown>) => { setBusy(key); setErr(""); try { await fn(); await reload(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } };

  const kepala = <><Link href="/counselor" className="ei-link self-start">Kembali ke AI Counselor</Link><Judul model="percakapan" t="Jadwal coach" s="Bahas hasil Anda langsung bersama coach dari institusi Anda." /></>;
  if (loading && !data) return <Memuat />;
  if (!data) return <>{kepala}<Gagal teks={error} ulang={reload} /></>;
  const nanti = data.bookings.filter((b) => b.status === "booked"), lalu = data.bookings.filter((b) => b.status !== "booked" && b.status !== "cancelled"), q = data.quota;
  if (!q) return <>{kepala}<section className="ei-cream flex flex-col items-start gap-3"><p>Jatah coaching Anda tersedia setelah hasil tes awal keluar.</p><Link href="/tests" className="ei-btn-line">Buka Tes saya</Link></section></>;
  return (
    <>
      {kepala}
      <Salah teks={err} />
      <p className="ei-cream !py-5"><b>{q.bookable} sesi lagi bisa Anda pilih.</b> {q.used} dari {q.total} sudah terpakai. Jatah terpakai saat Anda hadir, atau tidak hadir tanpa kabar.</p>
      <section className="flex flex-col gap-1"><h2 className="ei-h2">Sesi Anda</h2>
        {nanti.length ? <ul>{nanti.map((b) => (
          <li key={b.id} className="ei-row">
            <span className="min-w-0 flex-1 basis-60"><b className="block font-semibold">{b.startsAt ? tglJam(b.startsAt) : "Waktu menyusul"}</b><span className="ei-small block">{b.coach}, {tempat(b.mode, b.room)}</span>{!b.canCancel && <span className="ei-small block">Pembatalan ditutup {data.rules.cancelBeforeHours} jam sebelum sesi. Hubungi coach bila berhalangan.</span>}</span>
            <span className="flex flex-wrap gap-2">{b.mode === "online" && b.meetingUrl && <a className="ei-btn-blue !min-h-[48px]" href={b.meetingUrl} target="_blank" rel="noopener noreferrer">Buka tautan sesi</a>}{b.canCancel && <button className="ei-btn-line" disabled={busy === b.id} onClick={() => void askConfirm("Jatah Anda tidak berkurang.", { title: "Batalkan sesi ini?", confirmLabel: "Batalkan sesi", cancelLabel: "Kembali", danger: true }).then((ok) => { if (ok) void run(b.id, () => api(`/api/coaching/bookings/${b.id}/cancel`, { json: {} })); })}>Batalkan</button>}</span>
          </li>))}</ul> : <p className="ei-sub">Belum ada sesi terjadwal. Pilih jadwal di bawah.</p>}
      </section>
      <section className="flex flex-col gap-1"><h2 className="ei-h2">Jadwal yang tersedia</h2><p className="ei-sub">Pendaftaran ditutup {data.rules.registerBeforeHours} jam sebelum sesi.</p>
        {data.open.length ? <ul>{data.open.map((s) => (
          <li key={s.id} className="ei-row"><span className="min-w-0 flex-1 basis-60"><b className="block font-semibold">{tglJam(s.startsAt)}</b><span className="ei-small block">{s.coach}{s.title ? `, ${s.title}` : ""}. {tempat(s.mode, s.room)}, {s.left} tempat lagi</span></span>
            <button className="ei-btn-blue !min-h-[48px]" disabled={busy === s.id || q.bookable <= 0} aria-label={`Pilih jadwal ${tglJam(s.startsAt)}`} onClick={() => void run(s.id, () => api("/api/coaching/book", { json: { slotId: s.id } }))}>{busy === s.id ? "Memilih…" : "Pilih"}</button></li>))}</ul> : <p className="mt-2">Belum ada jadwal terbuka. Coach Anda akan menerbitkannya di sini.</p>}
        {q.bookable <= 0 && data.open.length > 0 && <p className="ei-small">Jatah Anda sudah habis, termasuk sesi yang sudah terjadwal.</p>}
      </section>
      {lalu.length > 0 && <section className="flex flex-col gap-1"><h2 className="ei-h2">Riwayat sesi</h2><ul>{lalu.map((b) => (
        <li key={b.id} className="border-b border-ei-border py-3.5"><div className="flex flex-wrap justify-between gap-3"><span><b className="font-semibold">{b.startsAt ? tglJam(b.startsAt) : "-"}</b><span className="ei-small block">{b.coach}</span></span><span className="text-[15px] font-semibold text-ei-muted">{ST[b.status] ?? b.status}</span></div>{b.note && <p className="mt-2 rounded-2xl bg-ei-pale px-4 py-3"><b>Catatan coach:</b> {b.note}</p>}</li>))}</ul></section>}
    </>
  );
}
