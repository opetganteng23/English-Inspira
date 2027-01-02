"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { tglId } from "@/lib/tanggal";
import { Baris, Gagal, Judul, Memuat, Salah } from "@/components/ei/ui";

type Unit = { id: string; title: string; description: string; moduleId: string | null; status: "not_started" | "in_progress" | "completed"; done: number; total: number; locked: boolean; opensAt: string | null };
type SectionTest = { name: string; questions: number; best: number | null; passed: boolean; attempts: number; required: boolean; state: "locked" | "available" | "in_progress"; inProgressAttemptId: string | null };
const BAGIAN: Record<string, string> = { listening_a: "Listening Part A", listening_b: "Listening Part B", listening_c: "Listening Part C", structure: "Structure", written_expression: "Written Expression", reading: "Reading" };
type Course = { part?: string | null; sectionTest?: SectionTest | null; level?: string | null; previewOnly?: boolean; inactive?: boolean; id: string; title: string; description: string; cover: string | null; locked: boolean; missing: string[]; modules: { id: string; title: string; description: string }[]; units: Unit[]; completed: number };
const ST = { not_started: "Belum dimulai", in_progress: "Berjalan", completed: "Selesai ✓" } as const;

export default function Kursus() {
  const { data, loading, error, reload } = useApi<{ needsPlacement: boolean; preview?: boolean; courses: Course[] }>("/api/courses");
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null), [busy, setBusy] = useState(false), [startErr, setStartErr] = useState("");
  async function mulaiUjian(courseId: string) {
    setBusy(true); setStartErr("");
    try { const d = await api<{ attemptId: string }>(`/api/courses/${courseId}/section-test`, { json: {} }); router.push(`/test-room/${d.attemptId}`); }
    catch (e) { setStartErr((e as Error).message); setBusy(false); }
  }
  if (loading) return <Memuat />;
  const courses = data?.courses ?? [];
  // Bawaan: kursus yang sedang berjalan, lalu yang belum selesai, lalu yang pertama.
  const kini = courses.find((c) => c.id === picked) ?? courses.find((c) => c.units.some((u) => u.status === "in_progress")) ?? courses.find((c) => c.completed < c.units.length) ?? courses[0];
  const uji = kini?.sectionTest;
  return (
    <>
      <Link href="/latihan" className="ei-link self-start">Kembali ke Latihan</Link>
      <Judul model="buku" t="Kursus" s="Pilih kursus untuk level Anda. Unit selesai setelah materinya dibaca dan kuisnya lulus." />
      {error && <Gagal teks={error} ulang={reload} />}
      {data?.preview && <p role="note" className="ei-cream !py-4"><b>Mode pratinjau.</b> Anda melihat kursus semua level tanpa syarat. Peserta hanya melihat kursus untuk levelnya.</p>}
      {data?.needsPlacement && <section className="ei-cream flex flex-col items-start gap-3"><p>Kursus terbuka setelah hasil tes awal Anda keluar.</p><Link href="/tests" className="ei-btn-line">Buka Tes saya</Link></section>}
      {data && !data.needsPlacement && !courses.length && <p className="ei-cream">Belum ada kursus untuk level Anda. Kursus muncul di sini setelah diterbitkan program Anda.</p>}
      {courses.length > 0 && <ul className="!grid gap-3 sm:!grid-cols-2" aria-label="Daftar kursus">{courses.map((c) => {
        const pct = c.units.length ? Math.round((c.completed / c.units.length) * 100) : 0, on = kini?.id === c.id;
        return <li key={c.id}><button type="button" onClick={() => setPicked(c.id)} aria-pressed={on} className={`flex h-full w-full flex-col gap-2 rounded-2xl border-2 p-5 text-left ${on ? "border-ei-blue bg-ei-pale" : "border-ei-border bg-white hover:bg-ei-pale"}`}>
          {c.cover && <img src={c.cover} alt="" className="mb-1 h-28 w-full rounded-xl object-cover" />}
          <span className="flex items-center justify-between gap-3 text-[15px] text-ei-muted"><span>{c.part ? BAGIAN[c.part] ?? c.part : `${c.units.length} unit`}</span><b className="font-semibold">{c.locked ? "Terkunci" : pct === 100 ? "Selesai ✓" : pct > 0 ? "Berjalan" : "Belum dimulai"}</b></span>
          {data?.preview && (c.level || c.previewOnly || c.inactive) && <span className="ei-small">{[c.level, c.previewOnly && "hanya pratinjau", c.inactive && "tidak aktif"].filter(Boolean).join(", ")}</span>}
          <b className="font-display text-lg font-bold leading-snug">{c.title}</b>
          {c.locked ? <span className="ei-small">Terbuka setelah {c.missing.join(", ")} selesai.</span> : c.description && <span className="ei-small line-clamp-2">{c.description}</span>}
          <span className="mt-auto flex items-center gap-3 pt-1"><span aria-hidden className="h-2.5 flex-1 overflow-hidden rounded-full bg-ei-track"><span className="block h-full rounded-full bg-ei-blue" style={{ width: `${pct}%` }} /></span><span className="ei-num text-[15px] font-semibold">{c.completed} dari {c.units.length} unit</span></span>
        </button></li>;
      })}</ul>}
      {kini && <section aria-label={`Unit di ${kini.title}`} className="flex flex-col gap-4">
        <h2 className="ei-h2">{kini.title}</h2>
        {kini.locked && <p className="ei-cream !py-4">Kursus ini terkunci. Selesaikan {kini.missing.join(", ")} dulu.</p>}
        {[{ id: null as string | null, title: "", description: "" }, ...kini.modules].map((m) => {
          const us = kini.units.filter((u) => (u.moduleId ?? null) === m.id);
          if (!us.length) return null;
          return <div key={m.id ?? "tanpa"}>{m.id && <><h3 className="ei-h3">{m.title}</h3>{m.description && <p className="ei-small">{m.description}</p>}</>}
            <ul>{us.map((u) => {
              const no = kini.units.indexOf(u) + 1, off = kini.locked || u.locked;
              return <Baris key={u.id} judul={`${no}. ${u.title}`} teks={off ? (kini.locked ? "Terbuka setelah kursus sebelumnya selesai" : u.opensAt ? `Terbuka ${tglId(u.opensAt)}` : "Terbuka setelah Anda memulai kursus") : `${u.done} dari ${u.total} bagian selesai${u.description ? `. ${u.description}` : ""}`} status={off ? "Terkunci" : ST[u.status]} href={off ? undefined : `/learn/${u.id}`} aksi={u.status === "not_started" ? "Mulai" : u.status === "in_progress" ? "Lanjutkan" : "Buka"} />;
            })}</ul></div>;
        })}
        {!kini.units.length && <p className="ei-sub">Belum ada unit di kursus ini.</p>}
        {uji && <section className="ei-card flex flex-col items-start gap-3" aria-label="Tes akhir kursus"><div><h3 className="ei-h3">{uji.name}{uji.passed && " ✓"}</h3><p className="ei-sub">{uji.questions} soal, dikerjakan di akhir kursus.{uji.best != null ? ` Hasil terbaik Anda ${uji.best}%.` : ""}{uji.required ? " Perlu lulus untuk membuka kursus berikutnya." : ""}</p></div>
          {uji.state === "locked" ? <p>Selesaikan semua unit dulu untuk membuka tes ini.</p> : <button className="ei-btn-blue" disabled={busy} onClick={() => mulaiUjian(kini.id)}>{uji.state === "in_progress" ? "Lanjutkan tes" : uji.attempts > 0 ? "Ulangi tes" : "Mulai tes"}</button>}
          <Salah teks={startErr} /></section>}
      </section>}
    </>
  );
}
