"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { HARI6, HARI6_LENGKAP, jenisTes, namaBagian } from "@/lib/istilah";
import type { PlanView } from "@/lib/practice";
import type { ProgramJson } from "@/lib/program";
import { useProgram } from "./PesertaShell";
import { Judul, Salah } from "./ui";

type Pesan = { role: "user" | "assistant"; content: string; tip?: string | null; link?: string | null; mock?: boolean };
type Akses = { allowed: boolean; remaining: number; quota: number; reason: string | null };
const TAUTAN: Record<string, [string, string]> = { results: ["/results", "Lihat datanya di Hasil tes"], practice: ["/latihan", "Buka Latihan"], simulation: ["/simulasi", "Buka simulasi"], official: ["/itp", "Lihat syarat tes resmi"], tests: ["/tests", "Buka Tes saya"], samples: ["/contoh-soal", "Latihan 3 soal"] };

const Balon = ({ m }: { m: Pesan }) => m.role === "user"
  ? <li className="max-w-[88%] self-end whitespace-pre-line break-words rounded-3xl rounded-br-md bg-ei-blue px-5 py-3.5 text-white"><span className="sr-only">Anda: </span>{m.content}</li>
  : <li className="flex max-w-[92%] flex-col items-start gap-3 self-start rounded-3xl rounded-bl-md bg-ei-pale px-5 py-4"><span className="sr-only">AI Counselor: </span><p className="whitespace-pre-line">{m.content}</p>{m.tip && <p className="font-semibold">Coba ini: {m.tip[0].toLowerCase() + m.tip.slice(1)}</p>}
    {m.link && TAUTAN[m.link] && (m.link === "results" ? <><Link href="/results" className="ei-link">{TAUTAN.results[1]}</Link><Link href="/latihan" className="ei-btn-gold !min-h-[48px]">Mulai latihan</Link></> : <Link href={TAUTAN[m.link][0]} className="ei-btn-gold !min-h-[48px]">{TAUTAN[m.link][1]}</Link>)}
    {m.mock && <p className="ei-small">Jawaban otomatis dari data Anda, karena AI sedang tidak tersedia.</p>}</li>;

function Obrolan({ p, onRencana }: { p: ProgramJson; onRencana: () => Promise<void> }) {
  const r = p.result, belum = p.status !== "done", tutup = !p.features.counselor || (belum && !p.counselorBeforeResult);
  const daftar = useApi<{ access: Akses; threads: { id: string }[] }>(p.features.counselor ? "/api/counselor/threads" : null);
  const [id, setId] = useState<string | null>(null), [msgs, setMsgs] = useState<Pesan[]>([]), [akses, setAkses] = useState<Akses | null>(null);
  const [teks, setTeks] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [nilai, setNilai] = useState<boolean | null>(null);
  const wadah = useRef<HTMLOListElement>(null), isian = useRef<HTMLInputElement>(null);
  const terakhir = daftar.data?.threads[0]?.id;
  useEffect(() => { if (daftar.data) setAkses(daftar.data.access); }, [daftar.data]);
  useEffect(() => { if (!terakhir) return; setId(terakhir); void api<{ messages: Pesan[]; helpful: boolean | null }>(`/api/counselor/threads/${terakhir}`).then((t) => { setMsgs(t.messages); setNilai(t.helpful); }).catch(() => {}); }, [terakhir]);
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("tentang"); if (t && ["listening", "structure", "reading"].includes(t)) { setTeks(`Apa yang perlu saya perbaiki di ${namaBagian(t)}?`); isian.current?.focus(); } }, []);
  useEffect(() => { const w = wadah.current; w?.scrollTo({ top: w.scrollHeight }); }, [msgs, busy]);
  async function kirim(t: string) {
    const q = t.trim(); if (!q || busy) return;
    setBusy(true); setErr(""); setTeks(""); setNilai(null); setMsgs((m) => [...m, { role: "user", content: q }]);
    try {
      let tid = id;
      if (!tid) { tid = (await api<{ id: string }>("/api/counselor/threads", { json: {} })).id; setId(tid); }
      const x = await api<{ reply: string; tip?: string | null; link?: string | null; mock?: boolean; plan?: PlanView | null; access: Akses }>(`/api/counselor/threads/${tid}/messages`, { json: { content: q } });
      setMsgs((m) => [...m, { role: "assistant", content: x.reply, tip: x.tip, link: x.link, mock: x.mock }]); setAkses(x.access);
      if (x.plan) await onRencana();
    } catch (e) { setMsgs((m) => m.slice(0, -1)); setTeks(q); setErr((e as Error).message); } finally { setBusy(false); }
  }
  const halo = `Halo${p.firstName ? ` ${p.firstName}` : ""}`, kuat = r?.strongest && r.strongest !== r.weakest ? `, dan ${namaBagian(r.strongest)} adalah kekuatan Anda` : "";
  const buka = belum ? `${halo}. Saya belum punya hasil tes Anda, jadi belum bisa memberi saran pribadi. Untuk sekarang, saya bisa membantu Anda bersiap.` : r ? `${halo}, saya sudah membaca hasil ${jenisTes(r.kind).toLowerCase()} Anda. Skornya ${r.score}${kuat}.` : `${halo}. Rincian hasil tes Anda belum ada di sini, tetapi saya bisa membantu menyusun langkah berikutnya.`;
  const saran = belum ? ["Seperti apa bentuk tesnya?", "Apa yang perlu saya siapkan?", "Saya gugup sebelum tes"] : [msgs.length || !r?.weakest ? "Apa yang harus saya lakukan minggu ini?" : `Kenapa skor ${namaBagian(r.weakest)} saya rendah?`, "Saya hanya punya 30 menit sehari", "Berapa lama sampai target saya?"];
  const habis = akses && !akses.allowed;
  return (
    <section aria-label="Percakapan" className="flex flex-col self-start rounded-3xl border border-ei-border">
      <ol ref={wadah} aria-live="polite" className="flex max-h-[560px] flex-col gap-5 overflow-y-auto p-5 sm:p-7"><Balon m={{ role: "assistant", content: buka }} />{msgs.map((m, i) => <Balon key={i} m={m} />)}{busy && <li role="status" className="self-start rounded-3xl rounded-bl-md bg-ei-pale px-5 py-4 text-ei-muted">Membaca data Anda…</li>}</ol>
      {!busy && id && msgs.at(-1)?.role === "assistant" && <div className="flex flex-wrap items-center gap-x-4 px-5 pb-3 sm:px-7"><span className="ei-small">{nilai == null ? "Membantu?" : "Terima kasih atas masukannya."}</span>{nilai == null && ([[true, "Ya"], [false, "Kurang tepat"]] as const).map(([v, l]) => <button key={l} type="button" className="min-h-[44px] px-1 font-semibold text-ei-blue" onClick={() => { setNilai(v); void api(`/api/counselor/threads/${id}`, { method: "PATCH", json: { helpful: v }, silent: true }).catch(() => {}); }}>{l}</button>)}</div>}
      <div className="flex flex-col gap-4 border-t border-ei-border p-5 sm:p-7">
        {tutup ? <p>{p.features.counselor ? "AI Counselor terbuka setelah hasil tes awal Anda keluar." : "Percakapan dengan AI Counselor belum dibuka oleh penyelenggara. Rencana mingguan Anda tetap bisa dipakai, dan pertanyaan Anda bisa dikirim ke admin lewat Bantuan."}{!p.features.counselor && <Link href="/help" className="ei-link ml-1">Buka Bantuan</Link>}</p> : <>
          <div className="flex flex-wrap gap-2">{saran.map((s) => <button key={s} type="button" disabled={busy || !!habis} className="min-h-[44px] rounded-full border border-ei-blue px-4 py-2 text-left font-medium text-ei-blue hover:bg-ei-pale disabled:opacity-60" onClick={() => kirim(s)}>{s}</button>)}</div>
          <Salah teks={err || daftar.error || (habis ? akses!.reason ?? "" : "")} />
          <form className="flex gap-2 sm:gap-3" onSubmit={(e) => { e.preventDefault(); void kirim(teks); }}><input ref={isian} aria-label="Tulis pertanyaan Anda" className="ei-field" maxLength={1500} placeholder="Tulis pertanyaan Anda" value={teks} disabled={!!habis} onChange={(e) => setTeks(e.target.value)} /><button className="ei-btn-blue shrink-0" disabled={busy || !teks.trim() || !!habis}>{busy ? "Mengirim…" : "Kirim"}</button></form>
          <p className="ei-small">AI membaca skor dan jawaban Anda tanpa nama atau kontak. Jawabannya bisa keliru.{akses && akses.remaining <= 10 && akses.allowed ? ` Sisa ${akses.remaining} pertanyaan bulan ini.` : ""}</p></>}
      </div>
    </section>
  );
}

function Rencana({ plan }: { plan: PlanView }) {
  const { reload } = useProgram();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [info, setInfo] = useState("");
  async function ubah(json: Record<string, unknown>, ok: string) { setBusy(true); setErr(""); setInfo(""); try { await api("/api/practice/plan", { method: "PATCH", json, silent: true }); await reload(); setInfo(ok); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }
  const u = plan.proposal;
  return (
    <section className="ei-cream flex flex-col gap-4">
      <div><h2 className="ei-h2">Rencana minggu ini</h2><p>{plan.done} dari {plan.total} sesi selesai</p></div>
      {u && <div role="status" className="flex flex-col gap-3 rounded-2xl border border-ei-gold bg-white p-4"><b>Usulan AI Counselor</b><p>{u.reason} Waktunya {u.minutesPerDay} menit per hari.</p><ul className="text-[15px]">{u.sessions.filter((s) => !s.done).map((s) => <li key={s.day}><b className="inline-block w-12">{HARI6[s.day]}</b>{s.minutes} menit <span lang="en">{s.name}</span></li>)}</ul><div className="flex flex-wrap gap-2"><button className="ei-btn-blue !min-h-[48px]" disabled={busy} onClick={() => ubah({ action: "accept" }, "Rencana baru sudah dipakai.")}>Terapkan</button><button className="ei-btn-line" disabled={busy} onClick={() => ubah({ action: "reject" }, "Rencana Anda tidak berubah.")}>Tidak dulu</button></div></div>}
      <div className="flex flex-col gap-2"><span id="mnt" className="font-semibold">Waktu Anda per hari</span><div role="group" aria-labelledby="mnt" className="!grid !grid-cols-3 gap-2">{([15, 30, 45] as const).map((m) => <button key={m} type="button" disabled={busy} aria-pressed={plan.minutesPerDay === m} className="ei-seg !px-1" onClick={() => plan.minutesPerDay !== m && ubah({ action: "minutes", minutes: m }, `Rencana disesuaikan menjadi ${m} menit per hari.`)}>{m} menit</button>)}</div></div>
      {(info || plan.canUndo) && <div className="flex flex-wrap items-center gap-x-4" role="status">{info && <span className="text-[15px] font-semibold">{info}</span>}{plan.canUndo && <button type="button" className="ei-link" disabled={busy} onClick={() => ubah({ action: "undo" }, "Rencana kembali seperti sebelumnya.")}>Batalkan perubahan</button>}</div>}
      <Salah teks={err} />
      <ol className="border-t border-[#e0cfa5]">{plan.sessions.map((s) => <li key={s.day} className="flex min-h-[56px] items-center gap-3.5 border-b border-[#e0cfa5] py-2.5"><span role="img" aria-label={s.done ? "Selesai" : "Belum selesai"} className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border ${s.done ? "border-ei-blue bg-ei-blue text-white" : "border-ei-input bg-white"}`}>{s.done && "✓"}</span><b className="w-10 shrink-0 font-semibold"><span aria-hidden>{HARI6[s.day]}</span><span className="sr-only">{HARI6_LENGKAP[s.day]}</span></b><span className="min-w-0">{s.minutes} menit <span lang="en">{s.name}</span></span></li>)}</ol>
      <p className="ei-small">Centangnya terisi sendiri setelah sesi di <Link href="/latihan" className="font-semibold text-ei-blue underline">Latihan</Link> selesai.</p>
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 font-semibold">Ingatkan lewat email setiap Senin<input type="checkbox" className="ei-check" checked={plan.remindMonday} disabled={busy} onChange={(e) => ubah({ action: "remind", on: e.target.checked }, e.target.checked ? "Kami akan mengirim email setiap Senin." : "Pengingat Senin dimatikan.")} /></label>
    </section>
  );
}

export function HalamanCounselor({ p }: { p: ProgramJson }) {
  const { reload } = useProgram(), belum = p.status !== "done";
  return (
    <>
      <Judul model="robot" t="AI Counselor" s={belum ? "Membantu Anda bersiap, lalu menjelaskan hasil setelah tes." : "Menjelaskan hasil Anda dan menyusun langkah berikutnya."} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <Obrolan p={p} onRencana={reload} />
        <div className="flex flex-col gap-5">
          {p.plan ? <Rencana plan={p.plan} /> : <section className="ei-cream flex flex-col items-start gap-4"><h2 className="ei-h2">Setelah hasil keluar</h2><ul className="flex list-disc flex-col gap-2 pl-5"><li>Penjelasan di balik skor tiap bagian</li><li>Rencana yang menyesuaikan waktu Anda</li><li>Pemberitahuan saat Anda siap meminta jadwal tes resmi</li></ul><Link href="/contoh-soal" className="ei-btn-blue">Latihan 3 soal</Link></section>}
          {!belum && <section className="ei-card flex flex-col items-start gap-3 !p-6"><h2 className="ei-h3">Ingin bicara langsung?</h2><p className="ei-sub">Bahas hasil Anda bersama coach.</p><Link href={p.features.coaching ? "/coaching" : "/help?lapor=other&tentang=coach"} className="ei-btn-line">Minta jadwal coach</Link></section>}
        </div>
      </div>
    </>
  );
}
