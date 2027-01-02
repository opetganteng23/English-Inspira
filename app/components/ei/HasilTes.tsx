"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/useApi";
import { tglId, tglJam } from "@/lib/tanggal";
import { jenisTes, namaBagian, teksTarget, type Bagian } from "@/lib/istilah";
import type { ProgramJson } from "@/lib/program";
import type { Hasil } from "@/lib/hasil";
import { Model } from "@/components/tiga/Tiga";
import { Bar, GrafikSkor, namaiHasil } from "./Grafik";
import { GrafikRinci } from "./GrafikRinci";
import { useProgram } from "./PesertaShell";
import { Actions, Balik, Baris, Gagal, Hero, Judul, Memuat, Tag } from "./ui";

type H = Omit<Hasil, "at"> & { at: string | null };
type A = { id: string; name: string; kind: string; status: string; finishedAt: string | null; scoreEst: number | null; percent?: number | null; availableAt?: string | null };

/** Pertanyaan tentang sertifikat selalu dijawab di baris paling atas (L-08). */
function BarisSertifikat({ p }: { p: ProgramJson | null }) {
  const ada = !!p?.certificate;
  return (
    <section className="ei-cream flex flex-col items-start justify-between gap-4 !py-5 sm:flex-row sm:items-center">
      <div><h2 className="ei-h3">{ada ? "Sertifikat resmi Anda sudah terbit" : "Sertifikat resmi belum terbit"}</h2><p className="text-[15px]">{ada ? `Nomor ${p!.certificate!.number}. Siap diunduh dan dibagikan.` : "Terbit di sini setelah skor tes resmi EPTA keluar."}</p></div>
      <Link href="/certificates" className="ei-btn-line shrink-0">{ada ? "Buka sertifikat" : "Cara mendapatkannya"}</Link>
    </section>
  );
}

const kalimatBagian = (h: H) => {
  const k = h.strongest, l = h.weakest;
  if (!k || !l || k === l) return "Ketiga bagian Anda seimbang. Pilih bagian di bawah untuk melihat topiknya.";
  return `${namaBagian(k)} adalah kekuatan Anda. Peluang naik terbesar ada di ${namaBagian(l)}.`;
};

function KartuSkor({ h }: { h: H }) {
  const pos = (n: number) => `${Math.max(0, Math.min(100, ((n - 310) / 367) * 100))}%`;
  const t = h.target, resmi = h.kind === "final";
  return (
    <section className="ei-hero on-dark flex flex-col gap-7 p-6 sm:p-9">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
        <div><p className="text-ei-on-navy">{jenisTes(h.kind)} EPTA{h.at ? `, ${tglId(h.at)}` : ""}</p><p className="flex flex-wrap items-baseline gap-x-4"><span className="ei-num font-display text-[68px] font-extrabold leading-[1.1] text-ei-gold-light sm:text-[84px]">{h.score}</span>{h.level && <span className="text-lg font-semibold">Level {h.level}</span>}</p></div>
        <div className="flex flex-col gap-1.5"><p className="font-display text-2xl font-bold">{h.score == null || !t ? "Pilih target skor Anda" : h.score >= t ? `Target ${teksTarget(t)} tercapai` : `${t - h.score} poin lagi menuju ${teksTarget(t)}`}</p><p className="text-ei-on-navy">{kalimatBagian(h)}{!t && <> <Link href="/profile" className="font-semibold text-white underline">Pilih target di Profil</Link></>}</p></div>
      </div>
      <div>
        <div aria-hidden className="relative pt-7">
          {t && <span className="absolute top-0 whitespace-nowrap text-sm font-semibold" style={{ left: pos(t), transform: `translateX(${t >= 620 ? "-90%" : "-50%"})` }}>Target {teksTarget(t)}</span>}
          <div className="h-3 overflow-hidden rounded-full bg-[#37608c]"><div className="h-full rounded-full bg-ei-gold" style={{ width: pos(h.score ?? 310) }} /></div>
          {t && <span className="absolute top-[22px] h-[22px] w-1 rounded bg-white" style={{ left: `calc(${pos(t)} - 2px)` }} />}
        </div>
        <p className="mt-1.5 flex justify-between text-sm text-ei-on-navy" aria-label="Skala skor 310 sampai 677"><span>310</span><span>677</span></p>
      </div>
      <p className="text-[15px] text-ei-on-navy">{resmi ? "Ini skor resmi EPTA." : "Ini perkiraan skor untuk belajar, bukan sertifikat resmi EPTA."}</p>
    </section>
  );
}

function PerBagianTopik({ h, counselor }: { h: H; counselor: boolean }) {
  const [sec, setSec] = useState<Bagian | null>(h.weakest);
  const s = h.sections.find((x) => x.section === sec) ?? h.sections[0];
  if (!s) return null;
  const label = (x: Bagian) => (h.sections.length < 2 ? "" : x === h.strongest ? "Kekuatan" : x === h.weakest ? "Fokus" : "Berkembang");
  return (
    <section className="flex flex-col gap-5">
      <div><h2 className="ei-h2">Hasil per bagian</h2><p className="ei-sub">Pilih bagian untuk melihat topiknya.</p></div>
      <div role="group" aria-label="Bagian tes" className={`grid gap-3 ${h.sections.length > 1 ? "sm:grid-cols-3" : ""}`}>
        {h.sections.map((x) => <button key={x.section} type="button" aria-pressed={x === s} onClick={() => setSec(x.section)} className={`flex min-h-[96px] flex-col gap-2 rounded-2xl border-2 px-4 py-4 text-left ${x === s ? "border-ei-blue bg-ei-pale" : "border-ei-border bg-white hover:bg-ei-pale"}`}><Model kecil model={x.section === "listening" ? "headphone" : x.section === "reading" ? "buku" : "dokumen"} className="-mb-1 h-[84px] w-full" /><span className="flex w-full items-baseline justify-between gap-2"><b className="font-display text-lg font-bold">{namaBagian(x.section)}</b><span className="text-sm font-semibold">{label(x.section)}</span></span><span className="w-full"><Bar nilai={x.raw} dari={x.total} /></span><span className="ei-num text-[15px]">{x.raw} dari {x.total} benar</span></button>)}
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]" aria-live="polite">
        <div className="flex flex-col gap-4"><h3 className="ei-h3">Topik {namaBagian(s.section)}</h3>
          {s.topics.length ? <ul className="flex flex-col gap-4">{s.topics.map((t, i) => { const lemah = i === 0 && t.correct < t.total; return <li key={t.topic} className="flex flex-col gap-1.5"><span className="flex justify-between gap-3"><span className={lemah ? "font-bold" : ""} lang="en">{t.name}</span><span className="ei-num shrink-0" lang="id">{t.correct} dari {t.total}</span></span><Bar nilai={t.correct} dari={t.total} aksen={lemah} /></li>; })}</ul> : <p className="ei-sub">Rincian topik untuk bagian ini belum tersedia.</p>}
        </div>
        <section className="ei-cream flex flex-col items-start gap-3 self-start"><h3 className="ei-h3">{s.penjelasan.ai ? "Analisis AI" : "Penjelasan"}: {namaBagian(s.section)}</h3><p>{s.penjelasan.text}</p>
          {s.penjelasan.tips.length > 0 && <p><b>Yang bisa Anda lakukan:</b> {s.penjelasan.tips.map((t) => t.replace(/[.\s]+$/, "")).join(". ")}.</p>}
          {counselor && <Link href={`/counselor?tentang=${s.section}`} className="ei-link">Tanya AI Counselor tentang {namaBagian(s.section)}</Link>}
          <p className="ei-small">{s.penjelasan.ai ? "Disusun AI dari pola jawaban Anda dan bisa keliru." : h.analyzing ? "Disusun otomatis dari jawaban Anda. Analisis AI sedang disiapkan." : "Disusun otomatis dari jawaban Anda."}</p>
        </section>
      </div>
    </section>
  );
}

function RencanaRingkas({ p }: { p: ProgramJson }) {
  const plan = p.plan;
  if (!plan) return null;
  const baris = [...new Map(plan.sessions.map((s) => [s.topic, s])).values()].map((s) => { const semua = plan.sessions.filter((x) => x.topic === s.topic); return { ...s, n: semua.length, selesai: semua.filter((x) => x.done).length }; });
  return (
    <section><h2 className="ei-h2">Rencana minggu ini</h2><p className="ei-sub">{plan.done} dari {plan.total} sesi selesai</p>
      <ul className="mt-1">{baris.map((s) => { const beres = s.selesai === s.n; return <li key={s.topic} className="ei-row !justify-start"><span role="img" aria-label={beres ? "Selesai" : "Belum selesai"} className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border ${beres ? "border-ei-blue bg-ei-blue text-white" : "border-ei-input"}`}>{beres && "✓"}</span><span className="min-w-0"><b className="block font-semibold">Latihan <span lang="en">{s.name}</span></b><span className="ei-small">{s.minutes} menit{s.n > 1 ? `, ${s.n} kali minggu ini` : ""}{s.selesai > 0 && !beres ? `, ${s.selesai} sudah selesai` : ""}</span></span></li>; })}</ul>
    </section>
  );
}

/** Satu hasil lengkap. `utuh` = halaman Hasil tes utama, dengan rencana dan riwayat. */
function IsiHasil({ h, p, utuh }: { h: H; p: ProgramJson | null; utuh?: boolean }) {
  const counselor = !!p && !p.access.ended;
  if (h.percent != null) return (
    <>
      <Hero tag={jenisTes(h.kind)} title={`${String(h.percent).replace(".", ",")}% benar`} text={h.passed ? "Anda sudah mencapai batas lulus unit ini." : `Batas lulusnya ${h.passScore}%. Pelajari lagi topik yang keliru, lalu ulangi saat Anda siap.`}><Actions><Link href="/learn" className="ei-btn-gold">Kembali ke materi</Link></Actions></Hero>
      <PerBagianTopik h={h} counselor={counselor} />
    </>
  );
  return (
    <>
      <KartuSkor h={h} />
      <PerBagianTopik key={h.id} h={h} counselor={counselor} />
      <GrafikRinci key={`g${h.id}`} id={h.id} riwayat={p?.history ?? []} />
      {utuh && p && !p.access.ended && <RencanaRingkas p={p} />}
      <Actions>
        {p && !p.access.ended && <Link href="/latihan" className="ei-btn-blue">Mulai latihan{h.weakest ? ` ${namaBagian(h.weakest)}` : ""}</Link>}
        <a href={`/api/attempts/${h.id}/pdf`} download className="ei-btn-line !min-h-[52px]">Unduh laporan PDF</a>
      </Actions>
    </>
  );
}

function Riwayat({ p, kini }: { p: ProgramJson; kini?: string }) {
  const { data, error } = useApi<{ attempts: A[] }>("/api/attempts");
  const t = namaiHasil(p.history);
  const lain = (data?.attempts ?? []).filter((a) => a.status === "submitted" && a.id !== kini && (a.scoreEst != null || a.percent != null) && !a.availableAt);
  return (
    <section className="flex flex-col gap-3"><h2 className="ei-h2">Riwayat dan progres</h2>
      {t.length > 1 ? <div className="max-w-[640px]"><GrafikSkor titik={t} target={p.target} /></div> : <p className="ei-sub">Ini hasil pertama Anda. Grafik progres muncul setelah tes berikutnya.</p>}
      {error && <p className="ei-err">{error}</p>}
      {lain.length > 0 && <ul>{lain.map((a) => <Baris key={a.id} judul={t.find((x) => x.id === a.id)?.label ?? jenisTes(a.kind)} teks={a.finishedAt ? tglId(a.finishedAt) : undefined} status={a.percent != null ? `${a.percent}% benar` : a.kind === "final" ? `Skor resmi ${a.scoreEst}` : `Perkiraan skor ${a.scoreEst}`} href={`/results/${a.id}`} />)}</ul>}
      {p.features.externalResults && <Link href="/upload-result" className="ei-link self-start">Unggah skor dari tes lain</Link>}
    </section>
  );
}

function useHasil(id: string | null) {
  const r = useApi<H>(id ? `/api/attempts/${id}/hasil` : null), { data, reload } = r;
  // Analisis AI selesai sekitar satu menit setelah tes; diperiksa lagi beberapa kali, lalu berhenti.
  const n = useRef(0);
  useEffect(() => { if (!data?.analyzing || n.current >= 5) return; const t = setTimeout(() => { n.current += 1; void reload(); }, 15_000); return () => clearTimeout(t); }, [data, reload]);
  return r;
}

export function HasilUtama({ p }: { p: ProgramJson }) {
  const id = p.result?.id ?? p.history.at(-1)?.id ?? null;
  const { data, error, reload } = useHasil(id);
  if (p.pending) return (
    <>
      <Judul model="grafik" t="Hasil tes" /><BarisSertifikat p={p} />
      <Hero tag="Menunggu hasil" title={p.pending.releaseAt ? `Hasil diumumkan ${tglJam(p.pending.releaseAt)}` : "Hasil Anda sedang diperiksa"} text={`Tes awal Anda sudah diterima${p.pending.submittedAt ? ` ${tglJam(p.pending.submittedAt)}` : ""}. ${p.institution?.name ?? "Penyelenggara"} mengumumkan hasilnya, lalu kami mengirim email. Anda tidak perlu membuka halaman ini berulang kali.`}><Actions><Link href="/latihan" className="ei-btn-gold">Latihan sambil menunggu</Link></Actions></Hero>
      <section><h2 className="ei-h2 mb-3">Yang akan Anda terima</h2><ul className="flex list-disc flex-col gap-2 pl-5"><li>Perkiraan skor dan level Anda</li><li>Hasil Listening, Structure, dan Reading, sampai ke topiknya</li><li>Rencana latihan untuk minggu pertama</li></ul></section>
      {p.history.length > 0 && <Riwayat p={p} />}
    </>
  );
  if (!id) return (
    <>
      <Judul model="grafik" t="Hasil tes" /><BarisSertifikat p={p} />
      {p.score != null ? <Hero tag="Hasil dicatat" title={`Skor Anda ${p.score}`} text="Hasil ini dicatat oleh penyelenggara. Rincian per bagian dan topik muncul setelah Anda mengerjakan tes di sini."><Actions><Link href="/latihan" className="ei-btn-gold">Buka Latihan</Link></Actions></Hero>
        : <Hero tag="Belum ada hasil" title="Hasil Anda muncul di sini setelah tes awal" text={p.status === "ready" ? "Tes awal Anda sudah siap dimulai." : p.status === "waiting" && p.placement?.opensAt ? `Tes awal Anda dibuka ${tglJam(p.placement.opensAt)}.` : `${p.institution?.name ?? "Penyelenggara"} sedang menentukan jadwal tes awal Anda.`}><Actions><Link href="/tests" className="ei-btn-gold">Buka Tes saya</Link></Actions></Hero>}
    </>
  );
  return (
    <>
      <Judul model="grafik" t="Hasil tes" /><BarisSertifikat p={p} />
      {error ? <Gagal teks={error} ulang={reload} /> : !data ? <Memuat teks="Memuat hasil Anda" /> : <IsiHasil h={data} p={p} utuh />}
      <Riwayat p={p} kini={id} />
    </>
  );
}

export function HasilSatu({ id }: { id: string }) {
  const { program: p } = useProgram();
  const r = useApi<H>(`/api/attempts/${id}/hasil`);
  const label = p ? namaiHasil(p.history).find((x) => x.id === id)?.label : null;
  return (
    <>
      <Balik href="/results">Hasil tes</Balik>
      <Judul t={label ?? jenisTes(r.data?.kind)} />
      {r.error ? <div className="flex flex-col items-start gap-3"><Tag>Belum tersedia</Tag><Gagal teks={r.error} ulang={r.reload} /></div> : !r.data ? <Memuat teks="Memuat hasil Anda" /> : <IsiHasil h={r.data} p={p} />}
    </>
  );
}
