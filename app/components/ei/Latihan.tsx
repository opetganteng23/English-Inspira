"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { BAGIAN, HARI6, HARI6_LENGKAP, namaBagian, type Bagian } from "@/lib/istilah";
import type { ItemView, PlanView } from "@/lib/practice";
import type { ProgramJson } from "@/lib/program";
import { Actions, Baris, Gagal, Hero, Judul, Memuat, Salah } from "./ui";

export type Sesi = { id: string; kind: "plan" | "topic" | "sample" | "retry"; title: string; campur: boolean; section: Bagian | null; status: "active" | "done" | "replaced"; dayName: string | null; items: ItemView[]; correct: number; wrong: number };
type Isi = { plan: PlanView | null; topics: Record<Bagian, { topic: string; name: string; correct: number; total: number }[]>; retry: { ref: string; label: string; topic: string; section: string | null }[] };

function useMulai() {
  const router = useRouter();
  const [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const mulai = async (key: string, json: Record<string, unknown>) => {
    setBusy(key); setErr("");
    try { const s = await api<Sesi>("/api/practice", { json, silent: true }); router.push(`/latihan/${s.id}`); } catch (e) { setErr((e as Error).message); setBusy(""); }
  };
  return { busy, err, mulai };
}

/** Enam sesi sebagai anak tangga yang terisi emas satu per satu. */
export function Tangga({ plan }: { plan: PlanView }) {
  const next = plan.sessions.find((s) => !s.done)?.day;
  return (
    <div className="flex flex-col gap-4 text-white">
      <p className="font-semibold">{plan.done} dari {plan.total} sesi selesai</p>
      <ol className="flex items-end gap-2">
        {plan.sessions.map((s) => (
          <li key={s.day} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <span aria-hidden style={{ height: 38 + s.day * 14 }} className={`w-full rounded-xl border-2 ${s.done ? "border-ei-gold bg-ei-gold" : s.day === next ? "border-ei-gold" : "border-[#7a9cc4]"}`} />
            <span className={`text-[15px] ${s.day === next ? "font-bold text-ei-gold-light" : ""}`}><span aria-hidden>{HARI6[s.day]}</span><span className="sr-only">{HARI6_LENGKAP[s.day]}, {s.name}, {s.done ? "selesai" : "belum"}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HalamanLatihan({ p }: { p: ProgramJson }) {
  const belum = p.status !== "done";
  const { data, error, reload } = useApi<Isi>(belum ? null : "/api/practice");
  const [sec, setSec] = useState<Bagian | null>(null);
  const { busy, err, mulai } = useMulai();
  if (belum) return (
    <>
      <Judul model="bohlam" t="Latihan" s="Satu sesi pendek setiap hari, dari topik yang paling Anda butuhkan." />
      <Hero tag={p.status === "review" ? "Sambil menunggu hasil" : "Sebelum hasil keluar"} title="Coba satu soal dari tiap bagian" text="Latihan yang disusun khusus untuk Anda terbuka setelah hasil tes awal keluar. Sementara itu, kenali dulu bentuk soalnya.">
        <Actions><Link href="/contoh-soal" className="ei-btn-gold">Mulai 3 contoh soal</Link></Actions>
      </Hero>
      <Salah teks={err} />
      <section><h2 className="ei-h2 mb-1">Pilih satu bagian</h2>
        <ul>{BAGIAN.map((s) => <li key={s} className="ei-row"><span className="min-w-0"><b className="block font-semibold">{namaBagian(s)}</b><span className="ei-small">{{ listening: "Percakapan pendek dengan audio", structure: "Melengkapi kalimat", reading: "Satu bacaan pendek" }[s]}</span></span><button className="ei-btn-line" disabled={!!busy} onClick={() => mulai(s, { kind: "sample", section: s })}>{busy === s ? "Membuka…" : "Coba"}</button></li>)}</ul></section>
      <p className="ei-cream">Di sini tidak ada timer. Petunjuk bisa dibuka sebelum menjawab, dan pembahasannya langsung muncul.</p>
    </>
  );
  if (!data) return error ? <Gagal teks={error} ulang={reload} /> : <Memuat />;
  const plan = data.plan, next = plan?.sessions.find((s) => !s.done);
  const tab = sec ?? p.result?.weakest ?? "structure";
  return (
    <>
      <Judul model="bohlam" t="Latihan" s="Satu sesi pendek setiap hari, dari topik yang paling Anda butuhkan." />
      {plan && <Hero side={<Tangga plan={plan} />} tag={next ? undefined : "Enam sesi selesai"} title={next ? next.name : "Rencana minggu ini selesai"} text={next ? `Sesi ${HARI6_LENGKAP[next.day]}, sekitar ${next.minutes} menit, dengan petunjuk dan pembahasan.` : "Kerja bagus. Ukur kesiapan Anda dengan simulasi, atau pilih topik lain di bawah."}>
        <Actions>
          {p.savedSession ? <><Link href={`/latihan/${p.savedSession.id}`} className="ei-btn-gold">Lanjutkan sesi tersimpan</Link>{next && <button className="ei-btn-dark" disabled={!!busy} onClick={() => mulai("plan", { kind: "plan" })}>Mulai sesi baru</button>}</>
            : next ? <button className="ei-btn-gold" disabled={!!busy} onClick={() => mulai("plan", { kind: "plan" })}>{busy === "plan" ? "Membuka…" : "Mulai sesi ini"}</button> : <Link href="/simulasi" className="ei-btn-gold">Buka simulasi</Link>}
        </Actions>
        {p.savedSession && <p className="text-[15px] text-ei-on-navy">{p.savedSession.title} masih {p.savedSession.left} soal lagi. Memulai sesi baru akan menggantikannya.</p>}
      </Hero>}
      <Salah teks={err} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3">
          <div><h2 className="ei-h2">Pilih topik</h2><p className="ei-sub">Topik terlemah ada di urutan pertama.</p></div>
          <div role="group" aria-label="Bagian" className="!grid !grid-cols-3 gap-2">{BAGIAN.map((s) => <button key={s} type="button" aria-pressed={tab === s} className="ei-seg !px-2" onClick={() => setSec(s)}>{namaBagian(s)}</button>)}</div>
          <ul>{data.topics[tab].map((t, i) => <li key={t.topic} className="ei-row"><span className="min-w-0 flex-1"><b className="block font-semibold">{t.name}</b><span className="ei-small">{t.total ? `${t.correct} dari ${t.total} benar di tes` : "Belum ada datanya di tes"}</span></span><button className={i === 0 ? "ei-btn-blue !min-h-[48px]" : "ei-btn-line"} disabled={!!busy} aria-label={`Latihan ${t.name}`} onClick={() => mulai(t.topic, { kind: "topic", section: tab, topic: t.topic })}>{busy === t.topic ? "Membuka…" : "Latihan"}</button></li>)}</ul>
        </section>
        <section className="ei-cream flex flex-col items-start gap-3 self-start"><h2 className="ei-h3">Soal untuk diulang</h2>
          {data.retry.length ? <><p>{data.retry.length} soal menunggu dicoba lagi. Soal hilang dari daftar setelah dijawab benar.</p><ul className="flex w-full flex-col gap-2 text-[15px]">{data.retry.slice(0, 3).map((r) => <li key={r.ref} className="border-t border-[#e6d6b0] pt-2"><b className="block font-semibold">{r.topic}</b><span className="line-clamp-2" lang="en">{r.label}</span></li>)}</ul><button className="ei-btn-blue !min-h-[48px]" disabled={!!busy} onClick={() => mulai("retry", { kind: "retry" })}>Ulangi {Math.min(10, data.retry.length)} soal</button></>
            : <p>Belum ada. Soal yang keliru akan tersimpan di sini supaya bisa Anda coba lagi.</p>}
        </section>
      </div>
      {p.features.learning && <section className="flex flex-col gap-1"><h2 className="ei-h2">Materi dari program Anda</h2><ul><Baris judul="Kursus" teks="Unit belajar berurutan, dengan kuis di akhir unit." href="/learn" aksi="Buka" /><Baris judul="Materi" teks="Bacaan dan latihan interaktif per topik." href="/materials" aksi="Buka" /></ul></section>}
    </>
  );
}

/** Audio latihan: berkas dari bank soal, atau naskah yang dibacakan browser. Boleh diputar berkali-kali. */
function Suara({ audio }: { audio: NonNullable<ItemView["audio"]> }) {
  const [st, setSt] = useState<"siap" | "putar" | "gagal">("siap");
  const el = useRef<HTMLAudioElement>(null);
  useEffect(() => { const a = el.current; return () => { a?.pause(); if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); }; }, []);
  function putar() {
    if (audio.url) { const a = el.current!; if (st === "putar") { a.pause(); return setSt("siap"); } a.currentTime = 0; a.play().then(() => setSt("putar")).catch(() => setSt("gagal")); return; }
    if (typeof speechSynthesis === "undefined" || !audio.script) return setSt("gagal");
    speechSynthesis.cancel();
    if (st === "putar") return setSt("siap");
    const suara = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    const baris = audio.script.split("\n").filter(Boolean);
    baris.forEach((b, i) => {
      const u = new SpeechSynthesisUtterance(b.replace(/^(Man|Woman|Narrator|Speaker)\s*:\s*/i, "")); u.lang = "en-US"; u.rate = 0.95;
      if (suara.length) u.voice = suara[i % Math.min(2, suara.length)]; if (/^man/i.test(b)) u.pitch = 0.8;
      if (i === baris.length - 1) u.onend = () => setSt("siap"); u.onerror = (e) => { if (e.error !== "canceled" && e.error !== "interrupted") setSt("gagal"); };
      speechSynthesis.speak(u);
    });
    setSt("putar");
  }
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-ei-pale px-5 py-4">
      {audio.url && <audio ref={el} src={audio.url} preload="none" onEnded={() => setSt("siap")} onError={() => setSt((s) => (s === "putar" ? "gagal" : s))} />}
      <button type="button" className="ei-btn-blue !min-h-[48px]" onClick={putar}>{st === "putar" ? "Hentikan" : "Putar audio"}</button>
      <span role="status" className="text-[15px]">{st === "putar" ? "Audio sedang diputar" : st === "gagal" ? "Audio belum bisa diputar. Cek volume, lalu coba lagi, atau pakai Chrome." : "Di latihan, audio boleh diputar ulang."}</span>
    </div>
  );
}
const kalimat = (q: ItemView) => { const b = q.answer ? q.options[q.answer.key] : ""; return /_{2,}/.test(q.stem) ? q.stem.replace(/_{2,}/, b) : q.stem; };

export function PemainSesi({ awal, contoh }: { awal: Sesi; contoh?: boolean }) {
  const router = useRouter();
  const [s, setS] = useState(awal);
  const pertama = awal.items.findIndex((i) => !i.answer);
  const [i, setI] = useState(pertama < 0 ? awal.items.length : pertama);
  const [petunjuk, setPetunjuk] = useState(false);
  const [busy, setBusy] = useState<number | null>(null), [err, setErr] = useState("");
  const atas = useRef<HTMLHeadingElement>(null), alasan = useRef<HTMLDivElement>(null);
  const { busy: b2, err: e2, mulai } = useMulai();
  useEffect(() => { atas.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [i]);
  const q = s.items[i];
  const jawab = useCallback(async (c: number) => {
    if (!q || q.answer || busy != null) return;
    setBusy(c); setErr("");
    try { setS(await api<Sesi>(`/api/practice/${s.id}`, { json: { ref: q.ref, choice: c }, silent: true })); setTimeout(() => alasan.current?.focus(), 30); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }, [q, busy, s.id]);

  if (!q) {
    const n = s.items.length;
    return (
      <div className="flex max-w-[800px] flex-col gap-8">
        <section className="ei-hero on-dark flex flex-col items-start gap-4 p-6 sm:p-9">
          <p className="text-ei-on-navy">{s.title}</p>
          <h1 ref={atas} tabIndex={-1} className="font-display text-4xl font-bold outline-none">{s.correct} dari {n} benar</h1>
          <p className="text-lg">{s.wrong === 0 ? "Hebat, semuanya benar." : contoh ? "Bagus, sekarang Anda sudah mengenal bentuk soalnya." : s.correct ? "Bagus. Coba lagi yang keliru selagi pembahasannya masih segar." : "Tidak apa-apa, di sini memang tempatnya mencoba. Baca alasannya, lalu ulangi."}</p>
          {s.dayName && <p className="font-semibold text-ei-gold-light">Sesi {s.dayName} sudah dicentang di rencana Anda.</p>}
          <Actions>
            {contoh ? <><button className="ei-btn-gold" onClick={() => router.push("/home")}>Kembali ke Beranda</button><button className="ei-btn-dark" onClick={() => router.push("/counselor")}>Tanya AI Counselor</button></>
              : <>{s.wrong > 0 && s.kind !== "sample" ? <button className="ei-btn-gold" disabled={!!b2} onClick={() => mulai("retry", { kind: "retry" })}>Ulangi soal yang keliru</button> : null}<Link href="/latihan" className={s.wrong > 0 && s.kind !== "sample" ? "ei-btn-dark" : "ei-btn-gold"}>Kembali ke Latihan</Link></>}
          </Actions>
        </section>
        <Salah teks={e2} />
        <section><h2 className="ei-h2">Yang Anda pelajari</h2><ul>{s.items.map((x) => <li key={x.ref} className="ei-row !items-start !flex-nowrap"><span className="min-w-0"><span lang="en" className="font-medium">{kalimat(x)}</span>{!/_{2,}/.test(x.stem) && x.answer && <span lang="en" className="block font-semibold">{x.options[x.answer.key]}</span>}<span className="ei-small block">{x.answer?.explanation}</span></span><b className={`shrink-0 ${x.answer?.correct ? "text-ei-blue" : "text-ei-danger"}`}>{x.answer?.correct ? "Benar" : "Ulangi"}</b></li>)}</ul></section>
      </div>
    );
  }
  const a = q.answer, akhir = i === s.items.length - 1;
  return (
    <div className={`flex flex-col gap-5 ${q.passage ? "" : "max-w-[800px]"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 ref={atas} tabIndex={-1} className="text-xl font-bold outline-none">{contoh || s.kind === "retry" ? `${namaBagian(q.section)}: ${q.topic}` : s.title}</h1><p className="ei-sub">Soal {i + 1} dari {s.items.length}</p>{s.campur && s.section && <p className="ei-small">Soal khusus topik ini belum cukup, jadi sebagian diambil dari topik {namaBagian(s.section)} lain.</p>}</div><Link href={contoh ? "/home" : "/latihan"} className="ei-btn-line">{contoh ? "Keluar" : "Simpan & keluar"}</Link></div>
      <div aria-hidden className="flex gap-1.5">{s.items.map((x, n) => <span key={x.ref} className={`h-2 flex-1 rounded-full ${n <= i ? "bg-ei-gold" : "bg-ei-track"}`} />)}</div>
      <div className={q.passage ? "grid gap-6 lg:grid-cols-2" : ""}>
        {q.passage && <article lang="en" className="prose-ei max-h-[70dvh] overflow-y-auto rounded-2xl bg-ei-pale p-5 text-[17px] leading-relaxed" tabIndex={0} aria-label="Bacaan">{q.passage.title && <h2 className="!mt-0">{q.passage.title}</h2>}<div dangerouslySetInnerHTML={{ __html: q.passage.html }} /></article>}
        <div className="flex flex-col gap-4">
          {q.audio && <Suara key={q.ref} audio={q.audio} />}
          {q.assetIds.map((id) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={id} src={`/api/assets/${id}`} alt="Gambar pada soal" className="rounded-2xl" />)}
          <p lang="en" className="text-xl font-semibold leading-relaxed">{q.stem}</p>
          <ul className="flex flex-col gap-2.5" lang="en">{q.options.map((o, c) => {
            const benar = a?.key === c, salah = a && a.choice === c && !a.correct;
            return <li key={c}><button type="button" disabled={!!a || busy != null} onClick={() => jawab(c)} className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-5 py-3 text-left text-[17px] font-medium ${benar ? "border-ei-blue bg-ei-blue-soft" : salah ? "border-ei-danger bg-white" : "border-ei-border bg-white enabled:hover:border-ei-blue"} ${busy === c ? "bg-ei-pale" : ""}`}><span>{o}</span>{a && (benar || salah) && <b lang="id" className="shrink-0 text-[15px]">{benar ? (a.correct ? "Benar" : "Jawaban benar") : "Pilihan Anda"}</b>}</button></li>;
          })}</ul>
          <Salah teks={err} />
          {!a && (petunjuk ? <p role="status" className="ei-cream !p-5"><b>Petunjuk.</b> {q.hint}</p> : <button type="button" className="ei-link self-start" onClick={() => setPetunjuk(true)}>Lihat petunjuk</button>)}
          {a && <div ref={alasan} tabIndex={-1} className="ei-cream flex flex-col items-start gap-3 outline-none"><h2 className="ei-h3">{a.correct ? "Benar. Ini alasannya:" : "Belum tepat. Ini alasannya:"}</h2><p>{a.explanation || "Pembahasan untuk soal ini belum tersedia."}</p>
            {a.transcript && <details className="w-full"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-ei-blue underline">Baca transkrip</summary><p lang="en" className="whitespace-pre-line">{a.transcript}</p></details>}
            <button type="button" className="ei-btn-blue" onClick={() => { setPetunjuk(false); setI(i + 1); }}>{akhir ? "Lihat ringkasan" : "Soal berikutnya"}</button></div>}
        </div>
      </div>
    </div>
  );
}
