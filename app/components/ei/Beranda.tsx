"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { hitungMundur, jamId, kapan, tglId, tglJam, teksSisa } from "@/lib/tanggal";
import { TARGETS, TUJUAN, namaBagian, teksTarget } from "@/lib/istilah";
import { unduhIcs } from "@/lib/kalender";
import type { ProgramJson } from "@/lib/program";
import { useProgram } from "./PesertaShell";
import { Perjalanan } from "./Perjalanan";
import { CekPerangkat, Persiapan } from "./Persiapan";
import { Actions, Hero, Mountain, Salah } from "./ui";

/** Hitung mundur dari jam server, supaya jam perangkat yang keliru tidak membuka tes lebih awal. */
export function Mundur({ sampai, now, onHabis }: { sampai: string; now: string; onHabis?: () => void }) {
  const geser = useRef(+new Date(now) - Date.now());
  const [sisa, setSisa] = useState(+new Date(sampai) - +new Date(now));
  useEffect(() => { geser.current = +new Date(now) - Date.now(); }, [now]);
  const habis = useRef(onHabis); habis.current = onHabis;
  useEffect(() => {
    let done = false;
    const f = () => { const s = +new Date(sampai) - (Date.now() + geser.current); setSisa(s); if (s <= 0 && !done) { done = true; setTimeout(() => habis.current?.(), 1200); } };
    f(); const t = setInterval(f, 1000); return () => clearInterval(t);
  }, [sampai]);
  return <p className="flex flex-wrap items-baseline gap-x-4"><span role="timer" className="ei-num font-display text-[40px] font-bold leading-none text-ei-gold-light">{hitungMundur(sisa)}</span><span className="text-[15px] text-ei-on-navy">menuju tes dibuka</span></p>;
}
export const keKalender = (p: ProgramJson) => p.placement?.opensAt && unduhIcs({ id: p.placement.id, title: "Tes awal EPTA", opensAt: p.placement.opensAt, closesAt: p.placement.closesAt, minutes: p.placement.minutes + 15, note: "Kerjakan dari laptop dengan headset. Buka Tes saya di English Inspira AI.", url: `${window.location.origin}/tests` });

export function PilihTarget({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const [v, setV] = useState(p.target), [err, setErr] = useState("");
  useEffect(() => setV(p.target), [p.target]);
  async function pilih(t: number) { const old = v; setV(t); setErr(""); try { await api("/api/program/onboarding", { json: { target: t }, silent: true }); await reload(); } catch (e) { setV(old); setErr((e as Error).message); } }
  return (
    <div className="flex flex-col gap-1">
      <div role="group" aria-label="Target skor" className="flex flex-wrap items-center gap-1.5 sm:gap-2"><span className="mr-1 text-[15px] sm:text-base">Target skor</span>{TARGETS.map((t) => <button key={t} type="button" aria-pressed={v === t} className="ei-seg !px-2.5 sm:!px-3" onClick={() => pilih(t)}>{teksTarget(t)}</button>)}</div>
      {err && <p role="alert" className="ei-err">{err}</p>}
    </div>
  );
}

// ---------- L-04 ----------
function Mengenal({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const [ubah, setUbah] = useState<"goal" | "target" | null>(null);
  const [cek, setCek] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const o = p.onboarding;
  const step = ubah ?? (!o.goal ? "goal" : !o.target ? "target" : !o.sample ? "sample" : "siap");
  async function kirim(json: Record<string, unknown>) { setBusy(true); setErr(""); try { await api("/api/program/onboarding", { json, silent: true }); setUbah(null); await reload(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }
  const langkah: ["goal" | "target" | "sample", string][] = [["goal", "Tujuan"], ["target", "Target"], ["sample", "Contoh soal"]];
  const selesai = langkah.filter(([k]) => o[k]).length;
  const Judul = ({ t, s }: { t: string; s: string }) => <div className="flex flex-col gap-1.5"><h2 className="ei-hero-title">{t}</h2><p className="text-base text-ei-on-navy">{s}</p></div>;
  const pilihan = "flex min-h-[56px] items-center rounded-2xl bg-white px-4 text-left font-semibold text-ei-navy hover:bg-ei-pale disabled:opacity-70";
  if (cek) return <CekPerangkat onDone={reload} onClose={() => setCek(false)} />;
  return (
    <section className="ei-hero on-dark grid lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5 p-6 sm:p-9">
        <ol className="!grid !grid-cols-3 gap-2">{langkah.map(([k, l]) => {
          const isi = <><span aria-hidden className={`block h-1.5 ${o[k] ? "bg-ei-gold" : step === k ? "bg-white" : "bg-[#4a68a5]"}`} /><span className="mt-2.5 block text-[15px] font-semibold">{l}{o[k] === "done" ? " ✓" : o[k] === "skipped" ? " (dilewati)" : ""}</span></>;
          return <li key={k} aria-current={step === k ? "step" : undefined}>{o[k] ? (k === "sample" ? <Link href="/contoh-soal" className="block min-h-[44px]">{isi}</Link> : <button type="button" className="block min-h-[44px] w-full text-left" onClick={() => setUbah(k)}>{isi}</button>) : <span className="block min-h-[44px]">{isi}</span>}</li>;
        })}</ol>
        {step === "goal" && <><Judul t="Untuk apa Anda belajar?" s="Pilih satu. Bisa diubah kapan saja di Profil." />
          <div className="grid grid-cols-2 gap-2">{Object.entries(TUJUAN).map(([k, l]) => <button key={k} type="button" disabled={busy} aria-pressed={p.goal === k} className={`${pilihan} aria-pressed:bg-ei-gold`} onClick={() => kirim({ goal: k })}>{l}</button>)}</div>
          <button type="button" className="ei-link-dark self-start" disabled={busy} onClick={() => kirim({ skip: "goal" })}>Lewati dulu</button></>}
        {step === "target" && <><Judul t="Berapa skor yang Anda butuhkan?" s="Lihat syarat kampus, beasiswa, atau tempat kerja Anda." />
          <div className="!grid !grid-cols-2 gap-2 sm:!grid-cols-4">{TARGETS.map((t) => <button key={t} type="button" disabled={busy} aria-pressed={p.target === t} className={`${pilihan} justify-center text-xl aria-pressed:bg-ei-gold`} onClick={() => kirim({ target: t })}>{teksTarget(t)}</button>)}</div>
          <button type="button" className="ei-link-dark self-start" disabled={busy} onClick={() => kirim({ target: null })}>Belum tahu</button></>}
        {step === "sample" && <><Judul t="Coba 3 contoh soal" s="Sekitar 2 menit, satu soal dari tiap bagian. Tidak dinilai." />
          <Actions><Link href="/contoh-soal" className="ei-btn-gold">Mulai contoh soal</Link><button type="button" className="ei-btn-dark" disabled={busy} onClick={() => kirim({ skip: "sample" })}>Nanti saja</button></Actions></>}
        {step === "siap" && (p.prep.device ? <><Judul t={`Anda siap${p.firstName ? `, ${p.firstName}` : ""}!`} s="Semua persiapan sudah selesai. Ada yang ingin Anda tanyakan tentang tesnya?" /><Actions><Link href="/counselor" className="ei-btn-gold">Tanya AI Counselor</Link></Actions></>
          : <><Judul t={`Anda siap${p.firstName ? `, ${p.firstName}` : ""}!`} s="Sambil menunggu jadwal, pastikan perangkat Anda siap dipakai untuk tes." /><Actions><button type="button" className="ei-btn-gold" onClick={() => setCek(true)}>Cek perangkat</button></Actions></>)}
        {err && <p role="alert" className="font-semibold">{err}</p>}
      </div>
      <Mountain at={selesai / 3} className="h-[260px] w-full lg:h-full lg:min-h-[340px]" />
    </section>
  );
}

function TesAwalAnda({ p }: { p: ProgramJson }) {
  const inst = p.institution?.name ?? "Penyelenggara";
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="flex flex-col items-start gap-3">
        <h2 className="ei-h2">Tes awal Anda</h2>
        {p.periodClosed ? <p><b>Periode program sedang ditutup.</b> Tes dibuka lagi saat periode berikutnya dimulai. {inst} akan memberi tahu Anda.</p>
          : p.missed ? <><p><b>Jadwal tes awal Anda sudah lewat{p.placement?.closesAt ? `, ${tglId(p.placement.closesAt)}` : ""}.</b> Tidak apa-apa. Beri tahu admin supaya {inst} bisa menyiapkan jadwal baru.</p><Link href="/help?lapor=schedule" className="ei-btn-blue">Minta jadwal baru</Link></>
          : <p><b>Belum dijadwalkan.</b> {inst} menentukan jadwalnya. Kami akan mengirim email begitu jadwalnya keluar.</p>}
        <p className="ei-sub">140 soal, sekitar 115 menit, dikerjakan di laptop atau PC.</p>
        <Link href="/tests#aturan" className="ei-btn-line">Lihat isi dan aturan tes</Link>
      </section>
      <section className="ei-cream self-start"><h2 className="ei-h3 mb-2">Setelah tes awal, Anda mendapat</h2><ul className="flex list-disc flex-col gap-2 pl-5"><li>Perkiraan skor dan level Anda</li><li>Topik yang sudah kuat dan yang perlu dilatih</li><li>Rencana belajar menuju {p.target ? `target ${teksTarget(p.target)}` : "target Anda"}</li></ul></section>
    </div>
  );
}

// ---------- L-05 ----------
/** Isi kartu utama menurut status (Tabel 5.2). Satu komponen, isi berbeda. */
function KartuUtama({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const emas = (href: string, t: string) => <Link href={href} className="ei-btn-gold">{t}</Link>, garis = (href: string, t: string) => <Link href={href} className="ei-btn-dark">{t}</Link>;
  const at = p.stage - 1, pl = p.placement, o = p.official, s = p.simulation;
  if (p.status === "waiting" && pl?.opensAt) return <Hero at={at} tag="Terjadwal" title={`Tes awal dibuka ${kapan(pl.opensAt, p.now)}`} text={`Mulai pukul ${jamId(pl.opensAt)}. Anda bisa mengerjakannya sampai ${tglJam(pl.closesAt!)}.`}><Mundur sampai={pl.opensAt} now={p.now} onHabis={reload} /><Actions>{emas("/contoh-soal", "Coba 3 contoh soal")}<button type="button" className="ei-btn-dark" onClick={() => keKalender(p)}>Tambah ke kalender</button></Actions></Hero>;
  if (p.status === "ready" && p.paused && pl) return <Hero at={at} tag="Dijeda" title="Lanjutkan tes awal Anda" text={`Jawaban Anda tersimpan${pl.currentSection ? ` sampai bagian ${namaBagian(pl.currentSection)}` : ""}. Sambung lagi sekarang selagi masih ada waktu.`}><Actions>{emas(`/test-room/${pl.attemptId}`, "Lanjutkan tes")}</Actions></Hero>;
  if (p.status === "ready" && pl) return <Hero at={at} tag="Siap dimulai" title="Tes awal Anda siap dimulai" text={`${pl.questions} soal, sekitar ${pl.minutes} menit. Siapkan headset dan tempat yang tenang.${pl.closesAt ? ` Bisa dikerjakan sampai ${tglJam(pl.closesAt)}.` : ""}`}><Actions>{emas(`/tests/prepare/${pl.id}`, "Mulai tes awal")}</Actions></Hero>;
  if (p.status === "review") return <Hero at={at} tag="Menunggu hasil" title="Tes Anda sudah diterima" text={p.pending?.releaseAt ? `Hasilnya diumumkan ${tglJam(p.pending.releaseAt)}. Kami akan mengirim email.` : "Penyelenggara sedang memeriksa hasilnya. Kami akan mengirim email begitu hasilnya diumumkan."}><Actions>{emas("/latihan", "Latihan sambil menunggu")}{garis("/results", "Lihat status hasil")}</Actions></Hero>;
  if (o.status === "result" && o.score) return <Hero at={4} tag="Selesai" title={`Skor resmi Anda ${o.score.total}`} text={p.target && o.score.total < p.target ? `Tinggal ${p.target - o.score.total} poin lagi menuju ${teksTarget(p.target)}. Sertifikat Anda tetap terbit dan berlaku.` : "Selamat, target Anda tercapai. Sertifikatnya siap diunduh dan dibagikan."}><Actions>{emas("/certificates", "Lihat sertifikat")}{garis("/itp", "Rincian tes resmi")}</Actions></Hero>;
  if (o.status !== "locked") {
    const isi: Record<string, [string, string]> = {
      ready: ["Anda bisa minta jadwal tes resmi", o.lastSim != null && p.target && o.lastSim < p.target ? `Skor simulasi terakhir Anda ${o.lastSim}, ${p.target - o.lastSim} poin lagi menuju ${teksTarget(p.target)}. Anda boleh meminta tes resmi sekarang, atau berlatih dulu.` : `Skor simulasi terakhir Anda ${o.lastSim ?? "-"}${p.target ? " sudah mencapai target" : ""}. Pastikan nama Anda, lalu kirim permintaannya.`], asked: ["Permintaan jadwal Anda sudah dikirim", "Penyelenggara sedang menyiapkan jadwalnya. Kami akan mengirim email begitu terbit."],
      booked: [`Tes resmi Anda ${o.opensAt ? kapan(o.opensAt, p.now) : "sudah terjadwal"}`, o.opensAt ? `Mulai ${tglJam(o.opensAt)}${o.place ? ` di ${o.place}` : ""}.` : ""], day: ["Hari ini tes resmi Anda", o.opensAt ? `Dibuka ${jamId(o.opensAt)}${o.place ? ` di ${o.place}` : ""}. Siapkan identitas dan perangkat Anda.` : ""],
      missed: ["Jadwal tes resmi Anda terlewat", "Tidak apa-apa. Kirim permintaan baru dan pilih waktu yang lebih cocok."], sent: ["Jawaban tes resmi Anda sudah diterima", "Penyelenggara sedang menyiapkan skor resminya. Kami akan mengirim email begitu terbit."],
    };
    const [t, x] = isi[o.status] ?? ["Tes resmi", ""];
    return <Hero at={3} tag={o.label} title={t} text={x}><Actions>{emas("/itp", "Buka Tes resmi")}{o.status === "ready" && o.lastSim != null && p.target && o.lastSim < p.target ? garis("/latihan", "Buka Latihan") : null}</Actions></Hero>;
  }
  const lemah = p.result?.weakest, kuat = p.result?.strongest;
  if (s.open) return <Hero at={2} tag={s.last ? "Berlatih lagi" : "Terbuka"} title={s.attemptId ? "Lanjutkan simulasi Anda" : s.last ? `Skor simulasi terakhir Anda ${s.last.score}` : "Simulasi Anda sudah terbuka"} text={s.last && p.target && s.last.score < p.target ? `Tinggal ${p.target - s.last.score} poin lagi menuju ${teksTarget(p.target)}.${lemah ? ` Peluang naik terbesar ada di ${namaBagian(lemah)}.` : ""}` : !p.target ? "Pilih target skor di atas untuk melihat jaraknya." : "Kerjakan seperti tes sungguhan untuk mengukur kesiapan Anda."}><Actions>{emas("/simulasi", s.attemptId ? "Lanjutkan simulasi" : "Buka simulasi")}{garis("/latihan", "Buka Latihan")}</Actions></Hero>;
  return <Hero at={1} tag="Hasil keluar" title={p.result ? `Skor awal Anda ${p.result.score}` : p.score ? `Skor awal Anda ${p.score}` : "Hasil Anda sudah keluar"} text={<>{kuat && lemah && kuat !== lemah ? `${namaBagian(kuat)} adalah kekuatan Anda. ` : ""}{lemah ? `Mulai dari ${namaBagian(lemah)}, bagian dengan peluang naik terbesar.` : "Rencana belajar Anda sudah siap."}</>}><Actions>{emas("/latihan", lemah ? `Mulai latihan ${namaBagian(lemah)}` : "Mulai latihan")}{garis("/results", "Lihat hasil tes")}</Actions></Hero>;
}

function Jarak({ p }: { p: ProgramJson }) {
  const n = p.score, t = p.target;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="ei-h2">Jarak ke target</h2>
      {n == null ? <p className="ei-sub">Skor Anda belum tersedia.</p> : !t ? <p className="ei-sub">Skor terakhir Anda {n}. Pilih target skor di atas untuk melihat jaraknya.</p> : <>
        <p className="text-xl font-bold">{n >= t ? `Target ${teksTarget(t)} tercapai` : `${t - n} poin lagi menuju ${teksTarget(t)}`}</p>
        <div aria-hidden className="h-3.5 overflow-hidden rounded-full bg-ei-track"><div className="h-full rounded-full bg-ei-gold" style={{ width: `${Math.max(3, Math.min(100, ((n - 310) / (t - 310)) * 100))}%` }} /></div>
        <p className="ei-small">Skor terakhir {n}{p.official.score ? ", skor resmi." : ", perkiraan skor untuk belajar."}</p></>}
      {p.plan && <p className="text-base">Rencana minggu ini: <b>{p.plan.done} dari {p.plan.total} sesi selesai</b>. <Link href="/latihan" className="font-semibold text-ei-blue underline">Buka Latihan</Link></p>}
      {p.savedSession && <p className="text-base">Sesi {p.savedSession.title} tersimpan, {p.savedSession.left} soal lagi. <Link href={`/latihan/${p.savedSession.id}`} className="font-semibold text-ei-blue underline">Lanjutkan sesi</Link></p>}
    </section>
  );
}
function Saran({ p }: { p: ProgramJson }) {
  const topik = p.result?.weakTopics[0], next = p.plan?.sessions.find((x) => !x.done);
  const [t, l]: [string, [string, string]] = p.status === "waiting" ? ["Belum perlu belajar banyak. Kenali dulu bentuk soalnya supaya Anda lebih tenang saat tes.", ["/contoh-soal", "Latihan 3 soal"]]
    : p.status === "ready" ? ["Kerjakan soal yang Anda yakini dulu di setiap bagian, dan jangan biarkan satu soal pun kosong.", ["/tests#aturan", "Baca aturan tes"]]
    : p.status === "review" ? ["Sambil menunggu, satu soal sehari sudah cukup untuk menjaga ritme belajar Anda.", ["/latihan", "Coba satu soal"]]
    : topik && next ? [`${topik.name} paling banyak keliru: ${topik.correct} dari ${topik.total} benar. Satu sesi pendek hari ini sudah membantu.`, ["/latihan", "Mulai sesi berikutnya"]]
    : p.simulation.open ? ["Enam sesi Anda sudah selesai. Ulangi soal yang keliru, lalu ukur dengan simulasi.", ["/latihan", "Buka Latihan"]] : ["Mulai dari satu sesi pendek hari ini. Topiknya sudah dipilihkan untuk Anda.", ["/latihan", "Buka Latihan"]];
  return <section className="ei-cream flex flex-col items-start gap-3 self-start"><h2 className="ei-h3">Saran AI Counselor</h2><p>{t}</p><Link href={l[0]} className="ei-btn-blue !min-h-[48px]">{l[1]}</Link><Link href="/counselor" className="ei-link">Tanya AI Counselor</Link></section>;
}

export function Beranda({ p }: { p: ProgramJson }) {
  const baru = p.status === "new";
  const a = p.access;
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="ei-h1">Halo, {p.firstName || "peserta"}</h1>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="ei-sub">{baru && (a.daysLeft == null || a.daysLeft > 14) ? `Akun Anda${p.institution ? ` di ${p.institution.name}` : ""} sudah aktif.` : a.endsAt ? <>Akses Anda aktif sampai {tglId(a.endsAt)}, {teksSisa(a.daysLeft ?? 0)}. <Link href="/akses" className="ml-1 font-semibold text-ei-blue underline">Perpanjang</Link></> : "Akses Anda aktif."}</p>
          {!baru && <PilihTarget p={p} />}
        </div>
      </div>
      {p.periodClosed && !baru && <Salah teks="Periode program sedang ditutup. Tes dan simulasi dibuka lagi saat periode berikutnya dimulai. Latihan dan hasil Anda tetap terbuka." />}
      {baru ? <Mengenal p={p} /> : <KartuUtama p={p} />}
      <Perjalanan p={p} />
      {baru ? <TesAwalAnda p={p} /> : <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">{p.status === "waiting" || p.status === "ready" ? <Persiapan p={p} /> : <Jarak p={p} />}<Saran p={p} /></div>}
    </>
  );
}
