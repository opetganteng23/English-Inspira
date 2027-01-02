"use client";

import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { Baris, Gagal, Judul, Memuat } from "@/components/ei/ui";

type M = { id: string; title: string; slug: string; summary?: string; kind: "rich" | "html"; tags: string[]; locked: boolean; progress: { score: number | null; completed: boolean } | null };

export default function Materi() {
  const { data, loading, error, reload } = useApi<{ materials: M[] }>("/api/materials");
  const [tag, setTag] = useState("");
  if (loading) return <Memuat />;
  const semua = data?.materials ?? [], tags = Array.from(new Set(semua.flatMap((m) => m.tags))), list = semua.filter((m) => !tag || m.tags.includes(tag));
  return (
    <>
      <Link href="/latihan" className="ei-link self-start">Kembali ke Latihan</Link>
      <Judul model="buku" t="Materi" s="Bacaan dan latihan interaktif untuk menguatkan topik Anda." />
      {error && <Gagal teks={error} ulang={reload} />}
      {tags.length > 0 && <div role="group" aria-label="Topik" className="flex flex-wrap gap-2">{["", ...tags].map((t) => <button key={t || "semua"} type="button" aria-pressed={tag === t} onClick={() => setTag(t)} className="ei-seg !rounded-full">{t || "Semua"}</button>)}</div>}
      {list.length ? <ul>{list.map((m) => <Baris key={m.id} judul={m.title} teks={`${m.kind === "html" ? "Latihan interaktif" : "Bacaan"}${m.summary ? `. ${m.summary}` : ""}`} status={m.progress?.completed ? (m.kind === "html" && m.progress.score != null ? `Nilai ${m.progress.score}` : "Selesai ✓") : undefined} href={`/materials/${m.slug}`} aksi={m.progress ? "Buka lagi" : "Mulai"} />)}</ul>
        : !error && <p className="ei-cream">Belum ada materi. Materi baru muncul di sini setelah diterbitkan program Anda.</p>}
    </>
  );
}
