"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { jamId, kapan, tglId, tglJam } from "@/lib/tanggal";
import { jenisTes, namaBagian, teksTarget } from "@/lib/istilah";
import type { ProgramJson } from "@/lib/program";
import { useProgram } from "./PesertaShell";
import { Mundur, keKalender } from "./Beranda";
import { AturanTes, Persiapan } from "./Persiapan";
import { Actions, BarBagian, Baris, Hero, Judul, Kunci } from "./ui";

type A = { id: string; kind: string; status: string; finishedAt: string | null; scoreEst: number | null };
type T = { id: string; name: string; kind: string; testMode?: boolean; totalQuestions: number; totalSec: number; unlocked: boolean; inProgressAttemptId: string | null };
const STANDAR = { questions: 140, minutes: 115, sections: [{ name: "listening", minutes: 35, questions: 50 }, { name: "structure", minutes: 25, questions: 40 }, { name: "reading", minutes: 55, questions: 50 }] };

function Ingatkan() {
  const me = useApi<{ emailPrefs?: { reminders: boolean } }>("/api/me");
  const [on, setOn] = useState<boolean | null>(null), [err, setErr] = useState("");
  const aktif = on ?? me.data?.emailPrefs?.reminders ?? false;
  if (aktif) return <p role="status" className="font-semibold text-ei-gold-light">✓ Kami akan mengingatkan Anda lewat email</p>;
  return <>{err && <p role="alert">{err}</p>}<button type="button" className="ei-btn-gold" onClick={async () => { try { await api("/api/me", { method: "PATCH", json: { emailPrefs: { reminders: true } }, silent: true }); setOn(true); } catch (e) { setErr((e as Error).message); } }}>Ingatkan saya</button></>;
}

function KartuTes({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const pl = p.placement, x = pl ?? STANDAR, s = p.simulation;
  const bar = (t: typeof STANDAR | NonNullable<ProgramJson["placement"]>) => <BarBagian sections={t.sections} soal={t.questions} menit={t.minutes} />;
  if (p.status === "waiting" && pl?.opensAt) return <Hero tag="Terjadwal" title="Tes awal EPTA" side={bar(pl)} text={`Dibuka ${kapan(pl.opensAt, p.now)} pukul ${jamId(pl.opensAt)}. Bisa dikerjakan sampai ${tglJam(pl.closesAt!)}.`}><Mundur sampai={pl.opensAt} now={p.now} onHabis={reload} /><Actions><Ingatkan /><button type="button" className="ei-btn-dark" onClick={() => keKalender(p)}>Tambah ke kalender</button></Actions></Hero>;
  if (p.status === "ready" && p.paused && pl) return <Hero tag="Dijeda" title="Tes awal EPTA" side={bar(pl)} text={`Jawaban Anda tersimpan${pl.currentSection ? ` sampai bagian ${namaBagian(pl.currentSection)}` : ""}. Waktu yang hilang karena koneksi dikembalikan sampai 10 menit per bagian.`}><Actions><Link href={`/test-room/${pl.attemptId}`} className="ei-btn-gold">Lanjutkan tes</Link></Actions></Hero>;
  if (p.status === "ready" && pl) return <Hero tag="Siap dimulai" title="Tes awal EPTA" side={bar(pl)} text={pl.closesAt ? `Bisa dikerjakan sampai ${tglJam(pl.closesAt)}. Waktu baru berjalan setelah Anda menekan Mulai tes.` : "Waktu baru berjalan setelah Anda menekan Mulai tes."}><Actions><Link href={`/tests/prepare/${pl.id}`} className="ei-btn-gold">Mulai tes awal</Link></Actions></Hero>;
  if (p.status === "review") return <Hero tag="Menunggu hasil" title="Tes awal EPTA" side={bar(STANDAR)} text={`Jawaban Anda sudah diterima${p.pending?.submittedAt ? ` ${tglJam(p.pending.submittedAt)}` : ""}. ${p.pending?.releaseAt ? `Hasilnya diumumkan ${tglJam(p.pending.releaseAt)}.` : "Hasilnya diumumkan oleh penyelenggara."}`}><Actions><Link href="/results" className="ei-btn-gold">Lihat status hasil</Link></Actions></Hero>;
  if (p.status === "done" && !s.open) return <Hero tag="Terkunci" title="Simulasi EPTA" side={bar(s.test ?? STANDAR)} text={`Terbuka setelah ${s.left} sesi latihan lagi. ${s.done} dari ${s.need} sesi sudah selesai.`}><Actions><Link href="/latihan" className="ei-btn-gold">Lanjutkan belajar</Link><Link href="/simulasi" className="ei-btn-dark">Tentang simulasi</Link></Actions></Hero>;
  if (p.status === "done" && p.official.status !== "locked") return <Hero tag={p.official.label} title="Tes resmi EPTA" side={bar(STANDAR)} text={p.official.opensAt ? `Jadwal Anda ${tglJam(p.official.opensAt)}${p.official.place ? ` di ${p.official.place}` : ""}.` : p.official.status === "result" ? "Skor resmi Anda sudah terbit." : "Skor simulasi Anda sudah mencapai target."}><Actions><Link href="/itp" className="ei-btn-gold">Buka Tes resmi</Link></Actions></Hero>;
  if (p.status === "done") return <Hero tag={s.attemptId ? "Dijeda" : "Terbuka"} title="Simulasi EPTA" side={bar(s.test ?? STANDAR)} text={s.attemptId ? "Jawaban Anda tersimpan. Lanjutkan dari posisi terakhir." : s.last ? `Skor terakhir ${s.last.score}. Simulasi bisa diulang.` : "Kerjakan seperti tes sungguhan. Perkiraan skornya langsung keluar."}><Actions><Link href="/simulasi" className="ei-btn-gold">{s.attemptId ? "Lanjutkan simulasi" : "Buka simulasi"}</Link></Actions></Hero>;
  return <Hero tag={p.missed ? "Terlewat" : "Menunggu jadwal"} title="Tes awal EPTA" side={bar(x)} text={p.missed ? "Jadwal Anda sudah lewat. Minta jadwal baru ke admin." : `${p.institution?.name ?? "Penyelenggara"} menentukan jadwalnya. Kami akan mengirim email begitu jadwalnya keluar.`}><Actions>{p.missed ? <Link href="/help?lapor=schedule" className="ei-btn-gold">Minta jadwal baru</Link> : <Link href="/contoh-soal" className="ei-btn-gold">Coba 3 contoh soal</Link>}</Actions></Hero>;
}

export function TesSaya({ p }: { p: ProgramJson }) {
  const hist = useApi<{ attempts: A[] }>("/api/attempts");
  const lain = useApi<{ tests: T[] }>("/api/tests");
  const s = p.simulation, o = p.official, sebelum = p.status === "new" || p.status === "waiting" || p.status === "ready";
  useEffect(() => { if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);
  const selesai = (hist.data?.attempts ?? []).filter((a) => ["placement", "sim", "final", "practice"].includes(a.kind) && a.status === "submitted");
  // Tes latihan lepas dan varian Test mode (akun penguji) tidak punya tempat di empat tahap, tetapi harus tetap bisa dibuka.
  const tambahan = (lain.data?.tests ?? []).filter((t) => t.unlocked && (t.kind === "practice" || t.testMode));
  return (
    <>
      <Judul model="laptop" t="Tes saya" s="Tes yang bisa dikerjakan, yang akan datang, dan yang sudah selesai." />
      <KartuTes p={p} />
      {sebelum ? <div className="grid items-start gap-8 lg:grid-cols-2"><Persiapan p={p} centang /><AturanTes satuArah={p.placement?.secure ?? true} /></div> : <AturanTes satuArah={p.placement?.secure ?? true} />}
      <section><h2 className="ei-h2 mb-1">Tes berikutnya</h2>
        <ul>
          {!(p.status === "done" && o.status === "locked") && !(p.status === "done" && s.open && o.status === "locked") && <Baris ikon={s.open ? undefined : <Kunci />} judul="Simulasi EPTA" teks={s.open ? (s.last ? `Skor terakhir ${s.last.score}. Bisa diulang.` : "Sudah terbuka.") : `Terbuka setelah ${s.need} sesi latihan selesai.`} status={s.open ? "Terbuka" : "Terkunci"} href="/simulasi" />}
          <Baris ikon={o.status === "locked" ? <Kunci /> : undefined} judul="Tes resmi EPTA" teks={o.status !== "locked" ? "Skor resmi dan sertifikat." : !o.needsTarget ? "Terbuka setelah satu simulasi selesai." : p.target ? `Terbuka saat skor simulasi mencapai target ${teksTarget(p.target)}.` : "Terbuka saat skor simulasi mencapai target Anda."} status={o.label} href="/itp" />
          {tambahan.map((t) => <Baris key={t.id} judul={t.name} teks={`${t.totalQuestions} soal, sekitar ${Math.round(t.totalSec / 60)} menit`} status={t.testMode ? "Mode uji" : undefined} href={t.inProgressAttemptId ? `/test-room/${t.inProgressAttemptId}` : `/tests/prepare/${t.id}`} aksi={t.inProgressAttemptId ? "Lanjutkan" : "Mulai"} />)}
        </ul>
      </section>
      <section><h2 className="ei-h2 mb-1">Riwayat tes</h2>
        {hist.error ? <p className="ei-err">{hist.error}</p> : hist.loading ? <p className="ei-sub">Memuat riwayat…</p> : selesai.length || o.score ? <ul>
          {o.score && <Baris judul="Tes resmi" teks={o.opensAt ? tglId(o.opensAt) : undefined} status={`Skor resmi ${o.score.total}`} href="/itp" />}
          {selesai.map((a) => <Baris key={a.id} judul={jenisTes(a.kind)} teks={a.finishedAt ? tglId(a.finishedAt) : undefined} status={a.scoreEst != null ? `Perkiraan skor ${a.scoreEst}` : "Menunggu hasil"} href={a.scoreEst != null ? `/results/${a.id}` : "/results"} />)}
        </ul> : <p className="ei-sub">Belum ada. Tes yang Anda selesaikan akan muncul di sini.</p>}
      </section>
    </>
  );
}
