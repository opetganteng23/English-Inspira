"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { hariKe, jamId, tglJam } from "@/lib/tanggal";
import { namaBagian, teksTarget, type Bagian } from "@/lib/istilah";
import { PESAN } from "@/lib/pesan";
import { unduhIcs } from "@/lib/kalender";
import type { ProgramJson } from "@/lib/program";
import { askConfirm } from "@/components/Feedback";
import { Bar } from "./Grafik";
import { KartuSertifikat, useSertifikat } from "./Sertifikat";
import { useProgram } from "./PesertaShell";
import { AturanTes, CekPerangkat } from "./Persiapan";
import { Actions, Balik, Hero, Judul, Salah } from "./ui";

type Waktu = "weekday" | "weekend" | "any";
const WAKTU: [Waktu, string][] = [["weekday", "Hari kerja"], ["weekend", "Akhir pekan"], ["any", "Kapan saja"]];
const ALASAN = ["Sakit", "Jadwal bentrok", "Kendala teknis", "Lainnya"];
const teksWaktu = (w: string | null) => (WAKTU.find(([k]) => k === w)?.[1] ?? "Kapan saja").toLowerCase();

function Alurnya({ s }: { s: ProgramJson["official"]["status"] }) {
  const kini = { locked: -1, ready: 0, missed: 0, asked: 1, booked: 2, day: 2, sent: 3, result: 4 }[s];
  const l: [string, string][] = [["Minta jadwal", "Pastikan nama Anda benar"], ["Terima jadwal", "Lewat email dan halaman ini"], ["Kerjakan tes", "140 soal, sekitar 115 menit"], ["Skor resmi", "Lengkap dengan sertifikat"]];
  return <section><h2 className="ei-h2 mb-3">Alurnya</h2><ol className="!grid !grid-cols-2 gap-x-3 gap-y-5 lg:!grid-cols-4">{l.map(([a, b], i) => <li key={a} aria-current={i === kini ? "step" : undefined}><span aria-hidden className={`mb-2.5 block h-1.5 ${i < kini ? "bg-ei-blue" : i === kini ? "bg-ei-gold" : "bg-ei-track"}`} /><b className="block font-semibold">{a}{i < kini && <> <span aria-label="selesai">✓</span></>}</b><span className="ei-small">{b}</span></li>)}</ol></section>;
}

function PilihWaktu({ v, set }: { v: Waktu; set: (w: Waktu) => void }) {
  return <div className="flex flex-col gap-2"><span className="ei-label" id="waktu">Waktu yang cocok</span><div role="group" aria-labelledby="waktu" className="flex flex-wrap gap-2">{WAKTU.map(([k, l]) => <button key={k} type="button" aria-pressed={v === k} className="ei-seg" onClick={() => set(k)}>{l}</button>)}</div></div>;
}

/** Formulir minta jadwal, minta tes ulang, dan minta jadwal baru setelah terlewat (alasan boleh kosong). */
function FormJadwal({ p, judul, alasan }: { p: ProgramJson; judul: string; alasan?: boolean }) {
  const { reload } = useProgram();
  const [ya, setYa] = useState(!!alasan), [when, setWhen] = useState<Waktu>("any"), [why, setWhy] = useState("");
  const [err, setErr] = useState(""), [salahNama, setSalahNama] = useState(false), [busy, setBusy] = useState(false);
  async function kirim(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!ya) return setSalahNama(true);
    setBusy(true);
    try { await api("/api/official", { json: { action: "request", nameConfirmed: ya, when, reason: why || undefined }, silent: true }); await reload(); window.scrollTo({ top: 0 }); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <form id="minta" onSubmit={kirim} noValidate className="ei-card flex scroll-mt-6 flex-col gap-5">
      <h2 className="ei-h2">{judul}</h2>
      {!alasan && <>
      <div><p className="ei-label">Nama di sertifikat</p><p className="break-words font-display text-xl font-bold">{p.name || "Belum diisi"}</p><Link href="/profile" className="ei-link">Ubah nama di Profil</Link></div>
      <div className="flex flex-col gap-1.5"><label className={`flex min-h-[56px] cursor-pointer items-center gap-3.5 rounded-[14px] border-2 px-4 py-2 sm:self-start sm:pr-8 ${salahNama ? "border-ei-danger" : "border-ei-input"}`}><input type="checkbox" className="ei-check" checked={ya} aria-invalid={salahNama || undefined} aria-describedby={salahNama ? "nama-err" : undefined} onChange={(e) => { setYa(e.target.checked); setSalahNama(false); }} />Nama ini sama dengan KTP atau paspor saya</label>{salahNama && <p id="nama-err" role="alert" className="ei-err">{PESAN.namaResmi}</p>}</div>
      </>}
      {alasan && <div className="flex flex-col gap-2"><span className="ei-label" id="alasan">Apa yang terjadi? (opsional)</span><div role="group" aria-labelledby="alasan" className="flex flex-wrap gap-2">{ALASAN.map((a) => <button key={a} type="button" aria-pressed={why === a} className="ei-seg" onClick={() => setWhy(why === a ? "" : a)}>{a}</button>)}</div></div>}
      <PilihWaktu v={when} set={setWhen} />
      <Salah teks={err} />
      <button className="ei-btn-blue self-start" disabled={busy}>{busy ? "Mengirim…" : "Kirim permintaan"}</button>
      {alasan && <p className="ei-small">Penyelenggara menentukan jadwal pengganti dan mengirimnya lewat email.</p>}
    </form>
  );
}

function GantiJadwal({ onTutup }: { onTutup: () => void }) {
  const { reload } = useProgram();
  const [when, setWhen] = useState<Waktu>("any"), [why, setWhy] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function kirim(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(""); try { await api("/api/official", { json: { action: "change", when, reason: why || undefined }, silent: true }); await reload(); onTutup(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } }
  return <form onSubmit={kirim} className="ei-card flex flex-col gap-5"><div><h2 className="ei-h2">Minta ganti jadwal</h2><p className="ei-sub">Jadwal Anda sekarang tetap berlaku sampai penyelenggara menerbitkan yang baru.</p></div><PilihWaktu v={when} set={setWhen} /><label className="flex flex-col gap-1.5"><span className="ei-label">Alasan (opsional)</span><input className="ei-field" maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} /></label><Salah teks={err} /><div className="flex flex-wrap gap-3"><button className="ei-btn-blue" disabled={busy}>{busy ? "Mengirim…" : "Kirim permintaan"}</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={onTutup}>Batal</button></div></form>;
}

function PersiapanResmi({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const kunci = `ei-ktp-${p.official.opensAt ?? ""}`;
  const [ktp, setKtp] = useState(false), [cek, setCek] = useState(false), [aturan, setAturan] = useState(false);
  useEffect(() => { try { setKtp(localStorage.getItem(kunci) === "1"); } catch { /* penyimpanan diblokir */ } }, [kunci]);
  const app = !!p.official.testId;
  const isi = [{ j: "KTP atau paspor", t: `Namanya sama: ${p.name}`, a: "Sudah ada", d: ktp, on: () => { setKtp(true); try { localStorage.setItem(kunci, "1"); } catch { /* cukup untuk halaman ini */ } } },
    ...(app ? [{ j: "Cek perangkat", t: "Audio, browser, dan koneksi", a: "Cek", d: p.prep.device, on: () => setCek(true) }] : []),
    { j: "Baca aturan tes", t: "Aturannya sama dengan simulasi", a: aturan ? "Sudah baca" : "Baca", d: p.prep.rules, on: async () => { if (!aturan) return setAturan(true); await api("/api/program/onboarding", { json: { prep: "rules" }, silent: true }).catch(() => {}); setAturan(false); await reload(); } }];
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <section className="flex flex-col gap-3"><div><h2 className="ei-h2">Persiapan Anda</h2><p className="ei-sub">{isi.filter((x) => x.d).length} dari {isi.length} selesai</p></div>
        {cek ? <CekPerangkat onDone={reload} onClose={() => setCek(false)} /> : <ul className="flex flex-col gap-3">{isi.map((x) => <li key={x.j}><button type="button" disabled={x.d} onClick={x.on} className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-2xl border border-ei-border bg-white px-5 py-3 text-left enabled:hover:bg-ei-pale"><span className="min-w-0"><b className="block font-semibold">{x.j}</b><span className="ei-small block break-words">{x.t}</span></span><span className="shrink-0 font-semibold text-ei-blue">{x.d ? "✓ Selesai" : x.a}</span></button></li>)}</ul>}
        {aturan && <AturanTes />}
      </section>
      <section className="ei-cream"><h2 className="ei-h3 mb-3">Yang berbeda dari simulasi</h2><ul className="flex list-disc flex-col gap-3 pl-5"><li><b>Nama harus sama dengan identitas.</b> Siapkan KTP atau paspor asli.{p.official.testId ? " Anda memotretnya, lalu wajah Anda, sebelum tes dimulai." : ""}</li><li><b>Skornya resmi.</b> Hasilnya tercantum di sertifikat.</li><li><b>Hasil tidak langsung keluar.</b> Kami mengirim email saat skor diumumkan.</li></ul><p className="mt-3">Bentuk soal, jumlah soal, dan waktunya sama dengan simulasi.</p></section>
    </div>
  );
}

function Selesai({ p }: { p: ProgramJson }) {
  const { data } = useSertifikat(), s = p.official.score!;
  const c = data?.certificates.find((x) => x.type === "itp"), awal = p.history.find((h) => h.kind === "placement")?.sections;
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section className="flex flex-col items-start gap-4"><h2 className="ei-h2">Sertifikat Anda</h2>{c ? <><div className="w-full"><KartuSertifikat c={c} /></div><div className="flex flex-wrap gap-3"><a className="ei-btn-blue" href={`/api/certificates/${c.id}/pdf?download=1`} download>Unduh PDF</a><Link href="/certificates" className="ei-btn-line !min-h-[52px]">Bagikan atau tambah ke LinkedIn</Link></div><p className="ei-small">Sertifikat ini selalu tersimpan di Hasil tes.</p></> : <p className="ei-sub">Sertifikat Anda sedang disiapkan.</p>}</section>
      <section className="flex flex-col gap-3"><h2 className="ei-h2">Per bagian</h2><ul>{(["listening", "structure", "reading"] as Bagian[]).map((b) => { const d = awal?.find((x) => x.section === b), n = d ? s[b] - d.scaled : null; return <li key={b} className="flex flex-col gap-2 border-b border-ei-border py-3.5 first:pt-0"><div className="flex justify-between gap-3"><b className="font-semibold">{namaBagian(b)}</b><span className="ei-num">Skor {s[b]} dari 68</span></div><Bar nilai={s[b]} dari={68} />{n != null && <p className="ei-small">{n === 0 ? "Sama dengan tes awal" : `${n > 0 ? "+" : "−"}${Math.abs(n)} dari tes awal`}</p>}</li>; })}</ul></section>
    </div>
  );
}

export function HalamanTesResmi({ p }: { p: ProgramJson }) {
  const { reload } = useProgram();
  const o = p.official, [ganti, setGanti] = useState(false), [ulang, setUlang] = useState(false), [err, setErr] = useState("");
  const kepala = <><Balik href="/tests">Tes saya</Balik><Judul model="kalender" t="Tes resmi EPTA" s="Langkah terakhir, dengan skor resmi dan sertifikat." /></>;
  const t = p.target, last = o.lastSim;
  async function batal() {
    if (!(await askConfirm("Anda bisa mengirim permintaan baru kapan saja.", { title: "Batalkan permintaan jadwal?", confirmLabel: "Batalkan permintaan", cancelLabel: "Kembali", danger: false }))) return;
    try { await api("/api/official", { json: { action: "cancel" }, silent: true }); await reload(); } catch (e) { setErr((e as Error).message); }
  }
  const kalender = () => o.opensAt && unduhIcs({ id: `resmi-${o.opensAt}`, title: "Tes resmi EPTA", opensAt: o.opensAt, closesAt: o.closesAt, minutes: 130, note: o.place ? `Tempat: ${o.place}` : "Kerjakan dari laptop dengan headset.", url: `${window.location.origin}/itp` });
  const buka = !!o.opensAt && +new Date(p.now) >= +new Date(o.opensAt);
  const tombolMulai = o.testId && buka ? <Link href={o.attemptId ? `/test-room/${o.attemptId}` : `/tests/prepare/${o.testId}`} className="ei-btn-gold">{o.attemptId ? "Lanjutkan tes resmi" : "Mulai tes resmi"}</Link> : null;
  const di = o.testId ? "Kerjakan di laptop atau PC, di tempat yang tenang. Sediakan sekitar 115 menit." : o.place ? `Datang ke ${o.place}. Sediakan sekitar 115 menit.` : "Sediakan sekitar 115 menit.";
  let hero: React.ReactNode, bawah: React.ReactNode = null;
  switch (o.status) {
    case "locked": {
      const [judul, teks, l]: [string, string, [string, string]] = last == null ? [o.needsTarget ? "Terbuka setelah simulasi mencapai target" : "Terbuka setelah satu simulasi", !o.needsTarget ? "Selesaikan satu simulasi dulu supaya Anda tahu perkiraan skor Anda." : t ? `Kerjakan simulasi dulu. Tes resmi terbuka saat skornya mencapai ${teksTarget(t)}.` : "Pilih target Anda di Profil, lalu ukur dengan simulasi.", p.simulation.open ? ["/simulasi", "Buka simulasi"] : p.status === "done" ? ["/latihan", "Lanjutkan latihan"] : ["/tests", "Lihat Tes saya"]]
        : !t ? ["Pilih target skor Anda dulu", `Skor simulasi terakhir Anda ${last}.`, ["/profile", "Pilih target"]] : [`${t - last} poin lagi untuk membuka tes resmi`, `Skor simulasi terakhir Anda ${last}, dan target Anda ${teksTarget(t)}.`, ["/simulasi", "Buka simulasi"]];
      hero = <Hero at={p.stage - 1} tag="Terkunci" title={judul} text={teks}><Actions><Link href={l[0]} className="ei-btn-gold">{l[1]}</Link></Actions></Hero>; break;
    }
    case "ready": hero = <Hero at={3} tag="Bisa diminta" title={t && last != null && last < t ? "Anda bisa meminta tes resmi" : "Anda siap untuk tes resmi!"} text={`Skor simulasi Anda ${last}${!t || last == null ? "" : last >= t ? `, sudah mencapai target ${teksTarget(t)}` : `, ${t - last} poin lagi menuju target ${teksTarget(t)}. Anda sudah boleh meminta tes resmi, atau berlatih dulu`}. Isi permintaan singkat di bawah.`} />; bawah = <FormJadwal p={p} judul="Minta jadwal tes" />; break;
    case "asked": hero = <Hero at={3} tag="Menunggu jadwal" title="Permintaan Anda sudah terkirim" text={<>Penyelenggara akan mengirim jadwalnya ke <span className="[overflow-wrap:anywhere]">{p.email}</span>. Waktu pilihan Anda: {teksWaktu(o.when)}.</>}><button type="button" className="ei-btn-dark" onClick={batal}>Batalkan permintaan</button></Hero>; break;
    case "booked": case "day": {
      const h = o.opensAt ? hariKe(o.opensAt) - hariKe(p.now) : 0;
      hero = <Hero at={3} tag={o.label} title={o.status === "day" ? "Hari ini tes resmi Anda" : h <= 1 ? "Besok" : `${h} hari lagi`} text={<>{o.opensAt && <span className="block font-display text-xl font-bold text-ei-gold-light">{tglJam(o.opensAt)}</span>}<span className="mt-1.5 block">{di}{o.closesAt && o.testId ? ` Bisa dimulai sampai ${jamId(o.closesAt)}.` : ""}</span></>}>
        <Actions>{tombolMulai ?? <button type="button" className="ei-btn-gold" onClick={kalender}>Tambah ke kalender</button>}{!o.legacy && !o.attemptId && !o.change && <button type="button" className="ei-btn-dark" onClick={() => setGanti(true)}>Minta ganti jadwal</button>}</Actions>
        {o.change && <p role="status" className="text-[15px]">Permintaan ganti jadwal Anda sudah terkirim. Jadwal ini tetap berlaku sampai yang baru terbit.</p>}
      </Hero>;
      bawah = <>{ganti && <GantiJadwal onTutup={() => setGanti(false)} />}<PersiapanResmi p={p} /></>; break;
    }
    case "missed": hero = <Hero at={3} tag="Terlewat" title="Jadwal tes Anda terlewat" text={`Tes ${o.opensAt ? tglJam(o.opensAt) : "ini"} belum Anda kerjakan. Skor simulasi dan progres Anda tetap aman. Minta jadwal baru di bawah.`} />; bawah = <FormJadwal p={p} judul="Minta jadwal baru" alasan />; break;
    case "sent": hero = <Hero at={3.5} tag="Menunggu skor" title="Jawaban Anda sudah diterima" text="Penyelenggara sedang memeriksa hasilnya. Kami mengirim email begitu skor resmi dan sertifikat Anda terbit."><Actions><Link href="/results" className="ei-btn-gold">Buka Hasil tes</Link></Actions></Hero>; break;
    case "result": {
      const s = o.score, capai = !!s && (!t || s.total >= t), lemah = s ? (["listening", "structure", "reading"] as Bagian[]).sort((a, b) => s[a] - s[b])[0] : null, nama = p.firstName ? `, ${p.firstName}` : "";
      hero = <Hero at={capai ? 4 : 3.7} tag="Selesai" title={<span className="ei-num text-[56px] font-extrabold leading-none text-ei-gold-light">{s?.total}</span>} text={<>skor resmi EPTA<span className="mt-2 block font-display text-2xl font-bold text-white">{capai ? (t ? `Target ${teksTarget(t)} tercapai. Selamat${nama}!` : `Selamat${nama}!`) : `Kerja bagus${nama}!`}</span><span className="mt-1 block">{!s || !t ? "Skor Anda resmi dan sertifikatnya sudah terbit." : capai ? (s.total > t ? `${s.total - t} poin di atas target Anda.` : "Tepat di target Anda.") : `Skor Anda resmi dan sertifikatnya sudah terbit. Tinggal ${t - s.total} poin lagi menuju ${teksTarget(t)}. Kuatkan ${namaBagian(lemah)} dulu, lalu coba lagi.`}</span></>}>
        {!capai && !p.access.ended && <Actions><Link href="/latihan" className="ei-btn-gold">Latihan {namaBagian(lemah)}</Link>{o.canRetake && !ulang && <button type="button" className="ei-btn-dark" onClick={() => setUlang(true)}>Minta tes ulang</button>}</Actions>}
      </Hero>;
      bawah = <>{ulang && <FormJadwal p={p} judul="Minta tes ulang" />}{s && <Selesai p={p} />}</>; break;
    }
  }
  return <>{kepala}{hero}<Salah teks={err} /><Alurnya s={o.status} />{bawah}</>;
}
