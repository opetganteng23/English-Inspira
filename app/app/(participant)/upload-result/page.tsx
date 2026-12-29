"use client";

import { askConfirm } from "@/components/Feedback";
import { useRef, useState } from "react";
import { useApi } from "@/lib/useApi";
import Link from "next/link";
import { api } from "@/lib/client";
import { pesan } from "@/lib/pesan";
import { tglId } from "@/lib/tanggal";
import { Judul, Memuat, Salah } from "@/components/ei/ui";

type Sc = { listening?: number; structure?: number; reading?: number; total?: number };
type Item = { id: string; filename: string; status: "uploaded" | "extracted" | "verified" | "analyzed"; template: string; parsed: Sc; verified: Sc; hasFile: boolean; createdAt: string };
type Detail = { analysis: { status: string; engine: string | null; narrative: { summary: string; narrative: string; suggestions: string[]; weaknesses: { topic: string; evidence: string }[]; strengths: { topic: string; evidence: string }[] } | null } | null };
const FIELDS = [["listening", "Listening (31-68)"], ["structure", "Structure (31-68)"], ["reading", "Reading (31-68)"], ["total", "Skor total (310-677, terisi sendiri bila ketiga bagian diisi)"]] as const;
const STATUS: Record<string, string> = { extracted: "Perlu diperiksa", uploaded: "Diproses", verified: "Sudah diperiksa", analyzed: "Sudah dianalisis" };

export default function UnggahHasil() {
  const { data, loading, error, reload } = useApi<{ imports: Item[] }>("/api/analytics/pdf");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function upload() {
    const f = file.current?.files?.[0];
    if (!f) return setErr("Pilih berkas PDF dulu.");
    setBusy(true); setErr("");
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch("/api/analytics/pdf", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(pesan(d.error));
      if (file.current) file.current.value = "";
      setOpen(d.id); reload();
    } catch (e) { setErr(pesan(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <Link href="/results" className="ei-link self-start">Kembali ke Hasil tes</Link>
      <Judul t="Skor dari tes lain" s="Unggah laporan skor PDF dari tes lain untuk mendapat analisis. Berkasnya tidak dikirim ke AI. Yang dianalisis hanya skor yang Anda konfirmasi." />
      <section className="ei-card flex flex-col items-start gap-3">
        <input ref={file} type="file" accept="application/pdf,.pdf" aria-label="Berkas PDF" className="ei-field !h-auto py-3" />
        <p className="ei-small">PDF, paling besar 10 MB. Bila hasil pindai tidak terbaca, Anda bisa mengisi skornya sendiri.</p>
        <Salah teks={err || error} />
        <button className="ei-btn-blue" disabled={busy} onClick={upload}>{busy ? "Mengunggah…" : "Unggah dan baca skor"}</button>
      </section>

      {loading && !data ? <Memuat /> : data?.imports.length === 0 ? <p className="ei-sub">Belum ada laporan yang diunggah.</p> : (
        <ul className="flex flex-col gap-3">
          {data?.imports.map((i) => (
            <li key={i.id} className="ei-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0"><b className="break-words font-semibold">{i.filename}</b><br /><span className="ei-small">{tglId(i.createdAt)}{i.hasFile ? "" : ". Berkas aslinya sudah dihapus setelah masa simpan."}</span></span>
                <span className="flex items-center gap-3"><span className="text-[15px] font-semibold text-ei-muted">{STATUS[i.status] ?? i.status}</span><button className="ei-btn-line" onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? "Tutup" : "Buka"}</button></span>
              </div>
              {open === i.id && <Panel item={i} onChanged={reload} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Panel({ item, onChanged }: { item: Item; onChanged: () => void }) {
  const init = item.status === "extracted" || item.status === "uploaded" ? item.parsed : item.verified;
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, init[k] != null ? String(init[k]) : ""])));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const det = useApi<Detail>(item.status === "analyzed" ? `/api/analytics/pdf/${item.id}` : null);
  const locked = item.status === "analyzed";

  const body = () => Object.fromEntries(FIELDS.filter(([k]) => v[k].trim() !== "").map(([k]) => [k, Number(v[k])]));
  async function verify() { setBusy(true); setErr(""); try { await api(`/api/analytics/pdf/${item.id}`, { method: "PATCH", json: body() }); onChanged(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }
  async function analyze() {
    setBusy(true); setErr("");
    try {
      await api(`/api/analytics/pdf/${item.id}/analyze`, { json: {} });
      for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 1000)); const d = await api<Detail>(`/api/analytics/pdf/${item.id}`); if (d.analysis?.status === "ready" || d.analysis?.status === "failed") break; }
      onChanged(); det.reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function remove() { if (!(await askConfirm("Berkas dan analisisnya akan dihapus.", { title: "Hapus laporan ini?", confirmLabel: "Hapus", cancelLabel: "Batal", danger: true }))) return; try { await api(`/api/analytics/pdf/${item.id}`, { method: "DELETE" }); onChanged(); } catch (e) { setErr((e as Error).message); } }

  const n = det.data?.analysis?.narrative;
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-ei-border pt-4">
      {!locked && <p className="">{Object.keys(item.parsed).length ? "Skor di bawah dibaca otomatis dan bisa keliru. Periksa dulu sebelum dianalisis." : "Skornya tidak terbaca otomatis. Isi dari laporan Anda."}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([k, label]) => (
          <label key={k} className="flex flex-col gap-1.5 ei-label">{label}
            <input className="ei-field" inputMode="numeric" disabled={locked} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></label>
        ))}
      </div>
      <Salah teks={err} />
      <div className="flex flex-wrap gap-2">
        {!locked && <button className="ei-btn-line !min-h-[52px]" disabled={busy} onClick={verify}>{item.status === "verified" ? "Simpan perbaikan" : "Skornya sudah benar"}</button>}
        {item.status === "verified" && <button className="ei-btn-blue" disabled={busy} onClick={analyze}>{busy ? "Menganalisis…" : "Analisis sekarang"}</button>}
        {item.hasFile && <a className="ei-btn-line !min-h-[52px]" href={`/api/analytics/pdf/${item.id}/file`}>Unduh PDF</a>}
        <button className="ei-btn-line !min-h-[52px] !text-ei-danger" onClick={remove}>Hapus</button>
      </div>
      {locked && det.data?.analysis?.status === "ready" && n && (
        <div className="rounded-2xl bg-ei-pale p-5">
          <p className="font-semibold">{n.summary}</p>
          <p className="mt-2">{n.narrative}</p>
          {n.strengths.length > 0 && <p className="mt-2"><b>Sudah kuat:</b> {n.strengths.map((x) => x.topic).join(", ")}</p>}
          {n.weaknesses.length > 0 && <p><b>Perlu dilatih:</b> {n.weaknesses.map((x) => x.topic).join(", ")}</p>}
          <ul className="mt-2 list-disc pl-5">{n.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
          <p className="ei-small mt-2">Analisis ini hanya memakai skor per bagian{det.data?.analysis?.engine === "template" ? ", disusun otomatis" : ", disusun AI dan bisa keliru"}.</p>
        </div>
      )}
      {locked && det.data?.analysis && det.data.analysis.status !== "ready" && <p className="ei-sub">{det.data.analysis.status === "failed" ? "Analisisnya belum berhasil. Coba lagi." : "Analisis sedang disiapkan."}</p>}
    </div>
  );
}
