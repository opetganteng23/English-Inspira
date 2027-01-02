"use client";

import Link from "next/link";
import { namaBagian, teksTarget } from "@/lib/istilah";
import type { ProgramJson } from "@/lib/program";
import { GrafikSkor, namaiHasil, PerBagian } from "./Grafik";
import { Actions, Balik, BarBagian, Hero, Judul } from "./ui";

const STANDAR = { questions: 140, minutes: 115, sections: [{ name: "listening", minutes: 35, questions: 50 }, { name: "structure", minutes: 25, questions: 40 }, { name: "reading", minutes: 55, questions: 50 }] };
const LAPTOP = <p className="text-[15px] text-ei-on-navy">Simulasi hanya bisa dikerjakan di laptop atau PC.</p>;

function Bedanya({ p }: { p: ProgramJson }) {
  const t = p.simulation.test ?? STANDAR;
  const isi: [string, string][] = [["Latihan", "3 soal per sesi, tanpa timer. Pembahasan langsung muncul."], ["Simulasi", `${t.questions} soal dengan timer, seperti tes resmi. Anda mendapat perkiraan skor dan bisa mengulang.`], ["Tes resmi", `Satu-satunya yang menghasilkan skor resmi EPTA. Terbuka ${p.official.needsTarget ? "saat skor simulasi mencapai target" : "setelah satu simulasi selesai"}.`]];
  return <section><h2 className="ei-h2 mb-1">Apa bedanya?</h2><dl>{isi.map(([a, b]) => <div key={a} className="grid gap-1 border-b border-ei-border py-3.5 sm:grid-cols-[150px_1fr]"><dt className="font-semibold">{a}</dt><dd>{b}</dd></div>)}</dl></section>;
}

export function HalamanSimulasi({ p }: { p: ProgramJson }) {
  const s = p.simulation, t = s.test ?? STANDAR, bar = <BarBagian sections={t.sections} soal={t.questions} menit={t.minutes} />;
  const kepala = <><Balik href="/tests">Tes saya</Balik><Judul model="target" t="Simulasi EPTA" s="Tes penuh untuk mengukur kesiapan Anda sebelum tes resmi." /></>;
  const mulai = s.attemptId ? `/test-room/${s.attemptId}` : s.test ? `/tests/prepare/${s.test.id}` : null;
  const kosong = s.limited ? "Batas percobaan simulasi Anda sudah tercapai. Hubungi admin lewat Bantuan bila Anda membutuhkannya lagi." : "Belum ada simulasi yang bisa dimulai sekarang. Kami akan menampilkannya di sini begitu penyelenggara membukanya.";

  if (p.status !== "done") return <>{kepala}<Hero tag="Terkunci" title="Terbuka setelah tes awal dan 6 sesi latihan" side={bar} text="Tes awal menentukan rencana latihan Anda. Simulasi terbuka setelah enam sesi latihan pertama selesai."><Actions><Link href="/tests" className="ei-btn-gold">Lihat tes awal Anda</Link></Actions></Hero><Bedanya p={p} /></>;
  if (!s.open) return <>{kepala}
    <Hero tag="Terkunci" title={`${s.left} sesi latihan lagi`} side={bar} text={`Simulasi terbuka setelah ${s.need} sesi latihan selesai.`}>
      <div className="flex w-full flex-col gap-2"><div aria-hidden className="flex max-w-[460px] gap-1.5">{Array.from({ length: s.need }, (_, i) => <span key={i} className={`h-3 flex-1 rounded-full ${i < s.done ? "bg-ei-gold" : "bg-[#37608c]"}`} />)}</div><p className="text-[15px]">{s.done} dari {s.need} sesi selesai</p></div>
      <Actions><Link href="/latihan" className="ei-btn-gold">Lanjutkan latihan</Link></Actions>
    </Hero><Bedanya p={p} /></>;

  const h = namaiHasil(p.history), sims = h.filter((x) => x.kind === "sim"), last = sims.at(-1);
  if (s.attemptId || !last) return <>{kepala}
    <Hero tag={s.attemptId ? "Dijeda" : "Terbuka"} title={s.attemptId ? "Lanjutkan simulasi Anda" : "Anda siap mencoba simulasi pertama"} side={bar} text={s.attemptId ? "Jawaban Anda tersimpan. Sambung lagi dari posisi terakhir." : mulai ? `Sediakan sekitar ${t.minutes} menit di tempat yang tenang. Perkiraan skor keluar setelah selesai.` : kosong}>
      <Actions>{mulai ? <Link href={mulai} className="ei-btn-gold">{s.attemptId ? "Lanjutkan simulasi" : "Mulai simulasi"}</Link> : <Link href="/latihan" className="ei-btn-gold">Buka Latihan</Link>}</Actions>{LAPTOP}
    </Hero><Bedanya p={p} /></>;

  const i = h.findIndex((x) => x.id === last.id), prev = i > 0 ? h[i - 1] : null, awal = h.find((x) => x.kind === "placement"), d = prev ? last.score - prev.score : null;
  const capai = !!p.target && last.score >= p.target, resmi = p.official.status !== "locked";
  const lemah = [...last.sections].sort((a, b) => a.scaled - b.scaled)[0]?.section ?? null;
  const dariMana = prev ? (prev.kind === "sim" ? prev.label.toLowerCase() : "tes awal") : "";
  const lagi = mulai ? <Link href={mulai} className="ei-btn-dark">Simulasi lagi</Link> : null;
  return (
    <>
      {kepala}
      <Hero at={2 + (p.target ? Math.max(0, Math.min(1, (last.score - 310) / (p.target - 310))) : 0.5)} tag={`${last.label} selesai`} title={<span className="ei-num text-[56px] font-extrabold leading-none text-ei-gold-light">{last.score}</span>}
        text={<>{d == null ? "perkiraan skor" : d > 0 ? `perkiraan skor, naik ${d} poin dari ${dariMana}` : d < 0 ? `perkiraan skor, turun ${-d} poin dari ${dariMana}` : `perkiraan skor, sama dengan ${dariMana}`}
          <span className="mt-2 block font-display text-2xl font-bold text-white">{!p.target ? "Pilih target untuk melihat jaraknya" : capai ? `Target ${teksTarget(p.target)} tercapai!` : `${p.target - last.score} poin lagi menuju ${teksTarget(p.target)}`}</span>
          <span className="mt-1 block">{capai ? "Anda siap meminta jadwal tes resmi." : lemah ? `Kuatkan ${namaBagian(lemah)} dulu, lalu ukur lagi.${p.official.status === "ready" ? " Bila sudah siap, Anda juga boleh langsung meminta tes resmi." : ""}` : ""}</span></>}>
        <Actions>{resmi ? <Link href="/itp" className="ei-btn-gold">{p.official.status === "ready" ? "Minta jadwal tes resmi" : "Buka Tes resmi"}</Link> : !p.target ? <Link href="/profile" className="ei-btn-gold">Pilih target</Link> : <Link href="/latihan" className="ei-btn-gold">Latihan {namaBagian(lemah)}</Link>}{lagi}</Actions>
        {lagi ? LAPTOP : s.limited && <p className="text-[15px] text-ei-on-navy">{kosong}</p>}
      </Hero>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3"><h2 className="ei-h2">Progres skor Anda</h2><GrafikSkor titik={h} target={p.target} /></section>
        <section className="flex flex-col gap-3"><h2 className="ei-h2">Per bagian</h2><PerBagian sections={last.sections} awal={awal?.sections} fokus={capai ? null : lemah} /><Link href={`/results/${last.id}`} className="ei-link self-start">Lihat rincian topiknya</Link></section>
      </div>
      <section className="ei-cream flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        {capai ? <><div><h2 className="ei-h3">Sebelum tes resmi</h2><p>Periksa penulisan nama Anda di Profil, karena nama itu dicetak di sertifikat.</p></div><Link href="/profile" className="ei-btn-line shrink-0">Periksa nama</Link></>
          : <><div><h2 className="ei-h3">Sebelum simulasi berikutnya</h2><p>Selesaikan beberapa sesi latihan dulu supaya progres Anda terlihat. Tidak perlu mengulang simulasi setiap hari.</p></div><Link href="/latihan" className="ei-btn-line shrink-0">Buka Latihan</Link></>}
      </section>
      <Bedanya p={p} />
    </>
  );
}
