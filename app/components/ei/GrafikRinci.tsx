"use client";

import { useState } from "react";
import { useApi } from "@/lib/useApi";
import { BAGIAN, namaBagian, type Bagian } from "@/lib/istilah";
import type { Insights } from "@/lib/insights";
import type { ProgramJson } from "@/lib/program";
import { SKILL, topicName } from "@/lib/topic-names";
import { Donut, OutcomeBars, RadarChart, SpeedScatter, ThirdsBars } from "@/components/Charts";
import { namaiHasil } from "./Grafik";

type Sec = { section: string; scaled: number };
type R = { partial?: boolean; sectionScores: Sec[]; previous?: { name: string; sectionScores: Sec[] } | null; insights?: Insights | null };
type Titik = { id: string; label: string; v: number };

const TAB = [["tren", "Tren per bagian"], ["profil", "Profil skor"], ["jawaban", "Cara menjawab"], ["waktu", "Kecepatan"]] as const;
const CEPAT = { judul: "Kecepatan dan ketepatan", detik: "detik", persen: "persen", sumbu: "Rata-rata detik per soal (makin ke kanan makin lambat)", sudut: ["cepat, tepat", "lambat, tepat", "cepat, sering keliru", "lambat, sering keliru"], rinci: (s: number, a: number, n: number) => `rata-rata ${s} detik, ${a}% benar, ${n} soal` };
const ARTI: Record<string, string> = { concept: "lambat dan sering keliru, pelajari lagi konsepnya", rushed: "cepat tetapi sering keliru, kerjakan lebih pelan", slow: "tepat tetapi lambat, latih dengan waktu", solid: "cepat dan tepat" };

/** Tren satu bagian, skala 31 sampai 68 yang sama di ketiga grafik supaya bisa dibandingkan. */
function TrenBagian({ nama, titik }: { nama: string; titik: Titik[] }) {
  const a = titik.slice(-6), W = 300, H = 170, x = (i: number) => (a.length === 1 ? W / 2 : 34 + (i * (W - 68)) / (a.length - 1)), y = (v: number) => 28 + (1 - (v - 31) / 37) * 104;
  const beda = a.length > 1 ? a[a.length - 1].v - a[0].v : null;
  return (
    <figure className="rounded-2xl border border-ei-border px-4 py-4">
      <figcaption className="flex items-baseline justify-between gap-2"><b className="font-display text-lg font-bold">{nama}</b>{beda != null && <span className="ei-num text-[15px] font-semibold">{beda === 0 ? "Tetap" : beda > 0 ? `Naik ${beda}` : `Turun ${-beda}`}</span>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Tren ${nama}: ${a.map((t) => `${t.label} ${t.v}`).join(", ")}`} className="h-auto w-full">
        {[31, 50, 68].map((v) => <g key={v}><line x1="22" x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-border)" /><text x="0" y={y(v) + 4} fontSize="12" fill="var(--color-muted)">{v}</text></g>)}
        <polyline points={a.map((t, i) => `${x(i)},${y(t.v)}`).join(" ")} fill="none" stroke="var(--color-blue)" strokeWidth="2.5" />
        {a.map((t, i) => <g key={t.id}><circle cx={x(i)} cy={y(t.v)} r="6" fill={i === a.length - 1 ? "var(--color-gold)" : "var(--color-blue)"} stroke="#fff" strokeWidth="2" /><text x={x(i)} y={y(t.v) - 11} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-navy)" stroke="#fff" strokeWidth="4" paintOrder="stroke">{t.v}</text><text x={x(i)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--color-muted)">{t.label.replace("Simulasi", a.length > 4 ? "S" : "Sim.")}</text></g>)}
      </svg>
    </figure>
  );
}

/** Grafik lengkap di Hasil tes: semua grafik laporan staf, dibagi per tab supaya halaman tetap ringkas. */
export function GrafikRinci({ id, riwayat }: { id: string; riwayat: ProgramJson["history"] }) {
  const { data: r, error, reload } = useApi<R>(`/api/attempts/${id}/result`), [tab, setTab] = useState<(typeof TAB)[number][0]>("tren");
  const hist = namaiHasil(riwayat), ins = r?.insights, nilai = (l: Sec[]) => BAGIAN.map((b) => l.find((x) => x.section === b)?.scaled ?? 31), nama = (s: string) => namaBagian(s as Bagian);
  const penuh = r?.sectionScores.length === 3, lalu = r?.previous?.sectionScores.length === 3 ? r.previous : null, o = ins?.outcome.total;
  const belum = <p className="ei-sub">Data untuk grafik ini belum cukup.</p>;
  return (
    <section className="flex flex-col gap-5">
      <div><h2 className="ei-h2">Grafik lengkap</h2><p className="ei-sub">Pilih grafik untuk melihat perkembangan dan cara Anda menjawab.</p></div>
      <div role="group" aria-label="Pilihan grafik" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TAB.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-[48px] rounded-xl border px-3 text-[15px] font-semibold ${tab === k ? "border-ei-navy bg-ei-navy text-white" : "border-ei-input bg-white text-ei-navy hover:bg-ei-pale"}`}>{t}</button>)}
      </div>
      <div aria-live="polite" className="flex flex-col gap-5">
        {tab === "tren" ? (hist.length ? <>
          <div className="grid gap-4 md:grid-cols-3">{BAGIAN.map((b) => <TrenBagian key={b} nama={namaBagian(b)} titik={hist.flatMap((x) => { const s = x.sections.find((y) => y.section === b); return s ? [{ id: x.id, label: x.label, v: s.scaled }] : []; })} />)}</div>
          <p className="ei-small">Skor tiap bagian memakai skala 31 sampai 68.{hist.length < 2 && " Garis tren muncul setelah tes berikutnya."}</p></> : belum)
        : error ? <div className="flex flex-col items-start gap-3"><p className="ei-err">{error}</p><button type="button" onClick={reload} className="ei-btn-line">Coba lagi</button></div>
        : !r ? <p className="ei-sub" role="status">Memuat grafik</p>
        : tab === "profil" ? (penuh ? <div className="grid items-center gap-6 sm:grid-cols-[340px_1fr]">
          <RadarChart axes={BAGIAN.map(namaBagian)} now={nilai(r.sectionScores)} previous={lalu ? nilai(lalu.sectionScores) : null} teks={["Profil skor", "di tiap bagian"]} />
          <ul className="flex flex-col gap-3"><li><i aria-hidden className="mr-3 inline-block h-3 w-7 rounded bg-ei-blue align-middle" />Hasil ini</li>{lalu && <li><i aria-hidden className="mr-3 inline-block h-0.5 w-7 bg-[#9AA8BC] align-middle" />Hasil sebelumnya</li>}<li className="ei-small">Makin dekat ke tepi luar, makin baik. Bentuk yang seimbang berarti kemampuan Anda merata.</li></ul>
        </div> : belum)
        : tab === "jawaban" ? (ins && o ? <>
          <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-center">
            <div className="flex items-center gap-5"><Donut centerLabel="soal" kosong="Belum ada data." parts={[{ label: "Benar", value: o.correct, color: "#1E8E5A" }, { label: "Salah", value: o.wrong, color: "#C0392B" }, { label: "Kosong", value: o.blank, color: "#9AA8BC" }]} />
              <ul className="flex flex-col gap-1.5">{([["#1E8E5A", o.correct, "benar"], ["#C0392B", o.wrong, "salah"], ["#9AA8BC", o.blank, "kosong"]] as const).map(([c, n, t]) => <li key={t}><i aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: c }} /><b className="ei-num">{n}</b> {t}</li>)}</ul></div>
            <OutcomeBars teks={["benar", "salah", "kosong"]} rows={ins.outcome.sections.map((x) => ({ label: nama(x.section), correct: x.correct, wrong: x.wrong, blank: x.blank }))} />
          </div>
          {ins.stamina.length > 0 && <div className="flex flex-col gap-3"><div><h3 className="ei-h3">Ketepatan dari awal sampai akhir bagian</h3><p className="ei-sub">Batang yang menurun berarti fokus atau waktu Anda berkurang menjelang akhir.</p></div><ThirdsBars names={["Awal", "Tengah", "Akhir"]} ket={["ketepatan", "persen"]} rows={ins.stamina.map((x) => ({ label: nama(x.section), thirds: x.thirds }))} /></div>}
          {ins.changes && <p>{ins.changes.changed === 0 ? "Anda tidak mengganti jawaban." : `Anda mengganti ${ins.changes.changed} jawaban: ${ins.changes.toRight} menjadi benar, ${ins.changes.toWrong} menjadi salah, dan ${ins.changes.stillWrong} tetap salah.`}</p>}
        </> : belum)
        : ins && (ins.quadrants.length > 0 || ins.time) ? <>
          {ins.time && <dl className="grid gap-3 sm:grid-cols-3">{ins.time.sections.map((x) => <div key={x.section} className="rounded-2xl bg-ei-pale px-4 py-3"><dt>{nama(x.section)}</dt><dd><b className="ei-num font-display text-2xl font-bold">{x.avgSec}</b> detik per soal</dd></div>)}</dl>}
          {ins.quadrants.length > 0 ? <>
            <p className="ei-sub">Tiap titik adalah satu jenis soal. Garis putus-putus menandai waktu tengah dan ketepatan 70%.<span className="sm:hidden"> Geser grafik ke samping untuk melihat semuanya.</span></p>
            <div role="region" aria-label="Grafik kecepatan dan ketepatan" tabIndex={0} className="overflow-x-auto"><div className="min-w-[560px] max-w-[760px]"><SpeedScatter teks={CEPAT} points={ins.quadrants.map((q) => ({ ...q, label: `${topicName(q.topic)} (${SKILL[q.skill] ?? q.skill})` }))} /></div></div>
            <ol className="grid gap-x-8 gap-y-2 md:grid-cols-2">{ins.quadrants.map((q, i) => <li key={`${q.skill}|${q.topic}`}><b className="ei-num mr-2">{i + 1}.</b><b lang="en">{topicName(q.topic)} ({SKILL[q.skill] ?? q.skill})</b>: {ARTI[q.kind] ?? ""} ({q.avgSec} detik, {q.accuracy}%)</li>)}</ol>
          </> : <p className="ei-sub">Grafik per jenis soal muncul bila ada jenis soal dengan minimal 3 soal.</p>}
        </> : belum}
      </div>
    </section>
  );
}
