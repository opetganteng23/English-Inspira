"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { SecureZone } from "@/components/SecureZone";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/client";
import { MaterialFrame } from "@/components/MaterialFrame";
import { RichViewer } from "@/components/RichViewer";
import { useActiveTime } from "@/lib/use-active-time";
import { Gagal, Judul, Memuat } from "@/components/ei/ui";

type Mat = { secure?: boolean; id: string; title: string; summary?: string; kind: "rich" | "html"; tags: string[]; contentHtml?: string; htmlDoc?: { html: string; css: string; js: string }; progress: { score: number | null; completed: boolean; attempts: number } | null };

export default function MateriViewer({ params }: { params: { slug: string } }) {
  const { data, loading, error, reload } = useApi<Mat>(`/api/materials/${params.slug}`);
  const [kabar, setKabar] = useState("");
  useActiveTime("material", data?.id ?? null);
  // Skor dari materi diteruskan induk ke API; materi sendiri tidak pernah memanggil API.
  const onProgress = useCallback(async (score: number, answers: unknown, final: boolean) => {
    try { await api(`/api/materials/${params.slug}/progress`, { json: { score, answers, final } }); if (final) setKabar(answers == null ? "Materi ini ditandai selesai." : `Nilai ${Math.round(score)} tersimpan.`); }
    catch (e) { setKabar((e as Error).message); }
    setTimeout(() => setKabar(""), 4000);
  }, [params.slug]);
  if (loading) return <Memuat />;
  const balik = <Link href="/materials" className="ei-link self-start">Kembali ke Materi</Link>;
  if (!data) return <>{balik}<Gagal teks={error} ulang={reload} /></>;
  return (
    <SecureZone active={!!data.secure} allowBackHint="Tombol kembali di browser dimatikan di materi ini. Pakai tautan di halaman.">
      <div className="flex flex-col gap-6">
        {balik}
        <Judul t={data.title} s={data.summary} />
        {data.progress?.completed && data.kind === "html" && <p className="ei-small">Nilai terakhir {data.progress.score}, sudah dikerjakan {data.progress.attempts} kali.</p>}
        <p role="status" className={kabar ? "rounded-2xl bg-ei-pale px-4 py-3" : "sr-only"}>{kabar}</p>
        {data.kind === "html" && data.htmlDoc ? <MaterialFrame doc={data.htmlDoc} onProgress={onProgress} />
          : <><article className="ei-card"><RichViewer html={data.contentHtml ?? ""} materialId={data.id} /></article><button className="ei-btn-blue self-start" onClick={() => onProgress(100, null, true)}>{data.progress?.completed ? "Tandai selesai lagi" : "Tandai selesai"}</button></>}
      </div>
    </SecureZone>
  );
}
