"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SecureZone } from "@/components/SecureZone";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/client";
import { useActiveTime } from "@/lib/use-active-time";
import { Baris, Gagal, Judul, Memuat, Salah } from "@/components/ei/ui";

type U = {
  secure?: boolean;
  id: string; title: string; description: string; courseTitle: string; status: string; passScore: number;
  materials: { id: string; slug: string; title: string; kind: "rich" | "html"; summary: string; done: boolean; score: number | null }[];
  quiz: { name: string; questions: number; best: number | null; passed: boolean; inProgressAttemptId: string | null } | null;
};

export default function UnitPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { data, loading, error, reload } = useApi<U>(`/api/units/${params.id}`);
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useActiveTime("unit", data?.id ?? null);
  async function mulaiKuis() {
    setBusy(true); setErr("");
    try { const d = await api(`/api/units/${params.id}/quiz`, { json: {} }); router.push(`/test-room/${d.attemptId}`); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  if (loading) return <Memuat />;
  if (!data) return <><Link href="/learn" className="ei-link self-start">Kembali ke Kursus</Link><Gagal teks={error} ulang={reload} /></>;
  const semua = data.materials.every((m) => m.done), q = data.quiz;
  return (
    <SecureZone active={!!data.secure} allowBackHint="Tombol kembali di browser dimatikan di materi ini. Pakai tautan di halaman.">
      <div className="flex flex-col gap-8">
        <Link href="/learn" className="ei-link self-start">Kembali ke {data.courseTitle || "Kursus"}</Link>
        <Judul t={data.title} s={data.status === "completed" ? "Unit ini sudah selesai." : data.description || undefined} />
        <Salah teks={err} />
        <section className="flex flex-col gap-1"><h2 className="ei-h2">Materi</h2>
          {data.materials.length ? <ul>{data.materials.map((m) => <Baris key={m.id} judul={m.title} teks={`${m.kind === "html" ? "Latihan interaktif" : "Bacaan"}${m.summary ? `. ${m.summary}` : ""}`} status={m.done ? "Selesai ✓" : "Belum dibaca"} href={`/materials/${m.slug}`} aksi="Buka" />)}</ul> : <p className="ei-sub">Unit ini tidak punya materi wajib.</p>}
        </section>
        {q && <section className="ei-card flex flex-col items-start gap-3"><div><h2 className="ei-h2">Kuis unit{q.passed && " ✓"}</h2><p className="ei-sub">{q.questions} soal. Lulus dengan minimal {data.passScore}% benar.{q.best != null ? ` Hasil terbaik Anda ${q.best}%.` : ""}</p></div>
          {!q.passed && !semua && <p>Sebaiknya selesaikan materinya dulu.</p>}
          <button className="ei-btn-blue" disabled={busy} onClick={mulaiKuis}>{q.inProgressAttemptId ? "Lanjutkan kuis" : q.passed ? "Ulangi kuis" : "Mulai kuis"}</button></section>}
      </div>
    </SecureZone>
  );
}
