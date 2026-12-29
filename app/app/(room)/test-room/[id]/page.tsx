"use client";

import { ScreenGate } from "@/components/ScreenGate";
import { enterFullscreen, isFullscreen, onFullscreenChange } from "@/lib/fullscreen";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { SecureZone } from "@/components/SecureZone";
import { GroupAudio } from "@/components/TestAudio";
import { BantuanTes } from "@/components/ei/BantuanTes";
import { Jeda, Selesai, Dialog, type JedaInfo } from "@/components/ei/RuangTes";
import { namaBagian } from "@/lib/istilah";
import { pesan } from "@/lib/pesan";

type Q = { id: string; groupId: string | null; stem: string; options: string[]; assetIds?: string[] };
type G = { id: string; instruction?: string; passageTitle?: string; passageHtml?: string; audio: { id: string; finished: boolean } | null };
type State = {
  status: "in_progress" | "submitted"; testName: string;
  section: { index: number; total: number; name: string };
  kind?: string; secure?: boolean; screenWatch?: boolean; reached?: number; idleTimeoutSec?: number; remainingSec: number; groups: G[]; questions: Q[]; answers: { qid: string; choice: number | null; flagged: boolean; timeSpentSec?: number }[];
};

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** ScreenGate dipasang di luar layar soal supaya layar yang dibagikan tidak berhenti saat jeda antarbagian. */
export default function Ruang({ params }: { params: { id: string } }) {
  const [watch, setWatch] = useState(false);
  const credit = useRef<(sec: number) => void>(() => {});
  return <>{watch && <ScreenGate attemptId={params.id} onCredit={(s) => credit.current(s)} />}<IsiRuang params={params} setWatch={setWatch} credit={credit} /></>;
}

function IsiRuang({ params, setWatch, credit }: { params: { id: string }; setWatch: (b: boolean) => void; credit: React.MutableRefObject<(sec: number) => void> }) {
  const router = useRouter();
  const [st, setSt] = useState<State | null>(null);
  const [jeda, setJeda] = useState<JedaInfo | null>(null); // layar jeda di antara dua bagian
  const [akhir, setAkhir] = useState<{ kind: string; held: boolean } | null>(null); // tes sudah terkirim
  const [sembunyi, setSembunyi] = useState(false), [besar, setBesar] = useState(false), [bantuan, setBantuan] = useState(false), [keluar, setKeluar] = useState(false);
  // Keluar dari layar penuh dicatat, jadi peserta perlu jalan kembali yang terlihat (laptop saja).
  const [penuh, setPenuh] = useState(true);
  useEffect(() => { const cek = () => setPenuh(isFullscreen()); cek(); return onFullscreenChange(cek); }, []);
  const [lewati, setLewati] = useState(false); // konfirmasi melewati soal kosong (tes satu arah)
  useEffect(() => { try { setSembunyi(localStorage.getItem("ei-waktu") === "0"); setBesar(localStorage.getItem("ei-teks") === "1"); } catch { /* penyimpanan tidak tersedia */ } }, []);
  const ingat = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } };
  const [noticeSeen, setNoticeSeen] = useState<Set<string>>(new Set()); // pemberitahuan mode satu arah per bagian sudah ditutup
  const [ack, setAck] = useState(false); // centang "saya mengerti soal kosong dinilai salah" sebelum menutup bagian
  const advancing = useRef(false);
  const [err, setErr] = useState("");
  const [cur, setCur] = useState(0);
  const [ans, setAns] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [left, setLeft] = useState(0);
  credit.current = (sec) => setLeft((l) => l + sec);
  const [saved, setSaved] = useState<"ok" | "saving" | "fail">("ok");
  // Koneksi: online / slow (respons > 3 dtk) / offline. Saat offline soal ditutup dan timer di layar berhenti;
  // server mengembalikan waktu yang hilang saat tersambung lagi (lib/conn creditGap, maks 10 menit per bagian).
  const [net, setNetState] = useState<"online" | "slow" | "offline">("online");
  const netRef = useRef<"online" | "slow" | "offline">("online");
  const setNet = (n: "online" | "slow" | "offline") => { netRef.current = n; setNetState(n); };
  const [rtt, setRtt] = useState<number | null>(null); // waktu respons server terakhir (ms), ditampilkan di samping timer
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);
  const passageBox = useRef<HTMLElement>(null);
  // Pindah nomor soal: area soal dan teks bacaan kembali ke paling atas (QA: posisi gulir tidak boleh tertinggal).
  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
    passageBox.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [cur]);

  const dirty = useRef<Set<string>>(new Set());
  const pendingFlags = useRef<{ kind: string; qid: string | null }[]>([]);
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);
  const curQid = useRef<string | null>(null); // soal yang sedang tampil: dicatat bersama setiap kejadian proctoring
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const ansRef = useRef(ans); ansRef.current = ans;
  // Cadangan jawaban yang belum terkirim, di browser peserta: dikirim ulang setelah koneksi kembali atau setelah refresh.
  const PENDING = `ei-pending:${params.id}`;
  const readPending = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(PENDING) ?? "{}"); } catch { return {}; } };
  const writePending = (p: Record<string, number>) => { try { if (Object.keys(p).length) localStorage.setItem(PENDING, JSON.stringify(p)); else localStorage.removeItem(PENDING); } catch { /* penyimpanan tidak tersedia */ } };
  const [navBusy, setNavBusy] = useState(false);
  const [navWarn, setNavWarn] = useState(false);
  const flagRef = useRef(flagged); flagRef.current = flagged;
  // Waktu per soal: akumulasi detik saat soal tampil (dipakai analisis AI).
  const spent = useRef<Record<string, number>>({});
  const viewSince = useRef<{ qid: string; at: number } | null>(null);
  // Mode aman: nomor terjauh yang sudah dicapai; nomor sebelumnya terkunci (juga ditegakkan server).
  const reachedRef = useRef(0);
  const reachedDirty = useRef(false);

  // Waktu aktif saja (MTS §13.1): detik dihitung per 1 dtk hanya bila tab terlihat dan ada interaksi dalam `idleTimeoutSec`
  // terakhir, atau audio sedang diputar. Waktu diam tidak dihitung ke soal.
  const lastInput = useRef(Date.now());
  const idleSec = useRef(60);
  const stopView = useCallback(() => { viewSince.current = null; }, []);
  useEffect(() => {
    const touch = () => { lastInput.current = Date.now(); };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"];
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const tick = setInterval(() => {
      const v = viewSince.current;
      if (!v || document.visibilityState !== "visible") return;
      const audioOn = document.body.dataset.audioPlaying === "1" || Array.from(document.querySelectorAll("audio")).some((a) => !a.paused && !a.ended);
      if (audioOn || Date.now() - lastInput.current <= idleSec.current * 1000) spent.current[v.qid] = (spent.current[v.qid] ?? 0) + 1;
    }, 1000);
    return () => { clearInterval(tick); evs.forEach((e) => window.removeEventListener(e, touch)); };
  }, []);

  const opened = useRef(false);
  const load = useCallback(async () => {
    try {
      // ?open=1 hanya pada pemuatan pertama halaman: dipakai server untuk menghitung berapa kali tes dibuka (bukan tiap ganti bagian).
      const d: State & { kind?: string; held?: boolean } = await api(`/api/attempts/${params.id}${opened.current ? "" : "?open=1"}`);
      opened.current = true;
      if (d.status === "submitted") {
        setWatch(false);
        if (["placement", "sim", "final"].includes(d.kind ?? "")) { setSt(null); setJeda(null); return setAkhir({ kind: d.kind!, held: !!d.held }); }
        return router.replace(`/results/${params.id}`);
      }
      setWatch(!!d.screenWatch);
      if ((d.status as string) === "break") { setSt(null); return setJeda(d as unknown as JedaInfo); }
      setJeda(null);
      if (typeof d.idleTimeoutSec === "number") idleSec.current = d.idleTimeoutSec;
      reachedRef.current = d.secure ? d.reached ?? 0 : 0; reachedDirty.current = false;
      // Setelah refresh, kembali ke soal terakhir yang dibuka (disimpan per section di browser); bila tidak ada, ke soal pertama yang belum dijawab.
      const answered = new Set(d.answers.filter((x) => x.choice != null).map((x) => x.qid));
      let start = 0;
      if (d.secure) start = reachedRef.current;
      else {
        let saved = NaN;
        try { saved = Number(localStorage.getItem(`ei-pos:${params.id}:${d.section.index}`) ?? NaN); /* tanpa ?? NaN, null terbaca 0 dan peserta selalu kembali ke soal 1 */ } catch { /* penyimpanan tidak tersedia */ }
        const firstOpen = d.questions.findIndex((x) => !answered.has(x.id));
        start = Number.isInteger(saved) && saved >= 0 && saved < d.questions.length ? saved : firstOpen < 0 ? d.questions.length - 1 : firstOpen;
      }
      setSt(d); setCur(start); setLeft(d.remainingSec); setConfirm(false); spent.current = {};
      for (const a of d.answers) if (a.timeSpentSec) spent.current[a.qid] = a.timeSpentSec;
      const fromServer = Object.fromEntries(d.answers.filter((a) => a.choice != null).map((a) => [a.qid, a.choice as number]));
      const pend = readPending(), inSection = new Set(d.questions.map((x) => x.id)), resend: Record<string, number> = {};
      for (const [qid, c] of Object.entries(pend)) { if (fromServer[qid] == null && inSection.has(qid)) resend[qid] = c; else if (fromServer[qid] != null || !inSection.has(qid)) delete pend[qid]; }
      writePending(pend);
      setAns({ ...fromServer, ...resend });
      if (Object.keys(resend).length) { Object.keys(resend).forEach((qid) => dirty.current.add(qid)); setTimeout(() => void flushRef.current?.(), 300); }
      setFlagged(Object.fromEntries(d.answers.map((a) => [a.qid, a.flagged])));
    } catch (e) { setErr(pesan(e)); }
  }, [params.id, router, setWatch]);
  useEffect(() => { load(); }, [load]);

  // Simpan nomor soal yang sedang dibuka agar refresh tidak mengembalikan ke soal 1.
  useEffect(() => {
    if (!st || st.secure) return;
    try { localStorage.setItem(`ei-pos:${params.id}:${st.section.index}`, String(cur)); } catch { /* penyimpanan tidak tersedia */ }
  }, [st, cur, params.id]);

  // Lacak soal yang sedang tampil.
  useEffect(() => {
    if (!st) return;
    stopView();
    viewSince.current = { qid: st.questions[cur].id, at: Date.now() };
    return stopView;
  }, [st, cur, stopView]);

  // Simpanan dikirim berurutan: kiriman berikutnya menunggu yang sebelumnya selesai (tidak saling menyalip di server).
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const flushNow = useCallback(async () => {
    stopView();
    if (st) viewSince.current = { qid: st.questions[cur]?.id, at: Date.now() };
    if (!dirty.current.size && !pendingFlags.current.length && !reachedDirty.current) return true;
    const sendReached = reachedDirty.current; reachedDirty.current = false;
    const ids = Array.from(dirty.current); dirty.current.clear();
    const flags = pendingFlags.current.splice(0);
    const sentAns: Record<string, number | null> = {};
    setSaved("saving");
    const t0 = Date.now();
    try {
      await api(`/api/attempts/${params.id}`, {
        method: "PATCH",
        // Simpanan yang menggantung (jaringan tersendat) dulu membuat "Saving…" tidak pernah selesai dan peserta me-reload. Batasi 15 dtk lalu coba ulang.
        signal: AbortSignal.timeout(15_000),
        json: {
          answers: ids.map((qid) => ({ qid, choice: (sentAns[qid] = ansRef.current[qid] ?? null), flagged: !!flagRef.current[qid], timeSpentSec: Math.min(3600, Math.round(spent.current[qid] ?? 0)) })),
          flags,
          // bagian asal simpanan: server menolak posisi soal dari bagian sebelumnya yang tiba terlambat setelah pindah bagian
          ...(sendReached ? { reached: reachedRef.current, section: st?.section.index } : {}),
        },
      });
      const p = readPending(); for (const qid of ids) if (p[qid] === sentAns[qid]) delete p[qid]; writePending(p);
      setSaved("ok"); setRtt(Date.now() - t0); setNet(Date.now() - t0 > 3000 ? "slow" : "online"); return true;
    } catch (e) {
      if ((e as { status?: number }).status === 409) { setSaved("ok"); await load(); return false; } // tanpa setSaved, "Saving…" tertahan selamanya // section habis di server
      if (!(e as { status?: number }).status) setNet("offline"); // tidak ada respons sama sekali: jaringan putus
      ids.forEach((i) => dirty.current.add(i)); flags.forEach((f) => pendingFlags.current.push(f)); if (sendReached) reachedDirty.current = true; setSaved("fail"); return false;
    }
  }, [params.id, load, stopView, st, cur]);
  const flush = useCallback(async () => {
    const run = saving.current.catch(() => {}).then(() => flushNow()) as Promise<boolean>;
    saving.current = run;
    return run;
  }, [flushNow]); // eslint-disable-line react-hooks/exhaustive-deps
  flushRef.current = flush;
  useEffect(() => { const on = () => void flushRef.current?.(); window.addEventListener("online", on); return () => window.removeEventListener("online", on); }, []);

  const queue = (qid: string) => { dirty.current.add(qid); clearTimeout(timer.current); timer.current = setTimeout(flush, 600); };

  // Hitung mundur lokal; sumber kebenaran tetap server (disinkronkan lewat load()).
  useEffect(() => {
    if (!st) return;
    const iv = setInterval(() => { if (netRef.current !== "offline") setLeft((s) => Math.max(0, s - 1)); }, 1000);
    return () => clearInterval(iv);
  }, [st]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (st && left === 0) void next(true); }, [left]);

  // Heartbeat tiap 30 detik: admin bisa melihat siapa yang masih tersambung, dan jeda koneksi tercatat untuk proctoring.
  const beat = useCallback(async () => {
    const t0 = Date.now();
    try {
      const r = await fetch(`/api/attempts/${params.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(10_000) });
      const wasOffline = netRef.current === "offline";
      const ms = Date.now() - t0;
      setRtt(ms); setNet(ms > 3000 ? "slow" : "online");
      if (wasOffline && r.ok) { await flushRef.current?.(); await load(); } // jawaban tertunda terkirim, lalu waktu disinkronkan (termasuk waktu yang dikembalikan)
    } catch { setNet("offline"); }
  }, [params.id, load]);
  useEffect(() => {
    if (!st) return;
    void beat(); // ukur sekali saat ruang tes dibuka
    const iv = setInterval(() => void beat(), net === "offline" ? 5_000 : 15_000);
    return () => clearInterval(iv);
  }, [st, beat, net]);
  useEffect(() => {
    const off = () => setNet("offline");
    const on = () => void beat();
    window.addEventListener("offline", off); window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, [beat]);

  // Coba ulang simpan bila gagal (jaringan putus), dan peringatkan sebelum menutup halaman.
  useEffect(() => {
    if (saved !== "fail") return;
    const iv = setInterval(flush, 5000);
    return () => clearInterval(iv);
  }, [saved, flush]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current.size || advancing.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // Simpan/pindah bagian yang lewat 1 dtk: tampilkan pemberitahuan jelas agar peserta tidak mengira macet lalu me-reload.
  const working = navBusy || busy || saved === "saving" || saved === "fail";
  const [showWorking, setShowWorking] = useState(false);
  useEffect(() => {
    if (!working) { setShowWorking(false); return; }
    const t = setTimeout(() => setShowWorking(true), 1000);
    return () => clearTimeout(t);
  }, [working]);

  // Proctoring ringan: hanya mencatat, tanpa kamera/mikrofon.
  useEffect(() => {
    const add = (k: string) => { pendingFlags.current.push({ kind: k, qid: curQid.current }); clearTimeout(timer.current); timer.current = setTimeout(flush, 500); };
    const vis = () => document.hidden && add("tab_hidden");
    const fs = () => !isFullscreen() && add("fullscreen_exit");
    const paste = () => add("paste");
    document.addEventListener("visibilitychange", vis); const offFs = onFullscreenChange(fs); document.addEventListener("paste", paste);
    return () => { document.removeEventListener("visibilitychange", vis); offFs(); document.removeEventListener("paste", paste); };
  }, [flush]);

  async function next(auto = false) {
    if (busy || advancing.current) return; // ref: klik ganda dalam satu render tidak lolos
    advancing.current = true; setBusy(true);
    const fromIdx = st?.section.index;
    await flush();
    try {
      const d = await api(`/api/attempts/${params.id}/advance`, { json: { fromIdx }, signal: AbortSignal.timeout(30_000) });
      setBusy(false); advancing.current = false;
      void d;
      await load();
    } catch (e) {
      setBusy(false); advancing.current = false;
      // Koneksi putus/terlalu lama: server mungkin sudah memproses. Muat ulang keadaan (hasil / bagian berikut / tetap di sini), jangan layar galat.
      if (!auto && (e as { status?: number }).status) setErr(pesan(e)); else await load();
    }
  }

  if (err) return <Center><div className="max-w-sm text-center"><p role="alert">{err}</p><button className="ei-btn-blue mt-4" onClick={() => { setErr(""); load(); }}>Coba lagi</button></div></Center>;
  if (akhir) return <Selesai id={params.id} {...akhir} />;
  if (jeda) return <Jeda id={params.id} j={jeda} onMulai={load} />;
  if (!st) return <Center><p role="status">Membuka tes…</p></Center>;

  const q = st.questions[cur];
  curQid.current = q?.id ?? null;
  const group = st.groups.find((g) => g.id === q.groupId);
  const last = st.section.index + 1 >= st.section.total;
  const nama = namaBagian(st.section.name);
  const N = st.questions.length;
  const choose = (i: number) => { if (net === "offline") return; setAns((a) => ({ ...a, [q.id]: i })); writePending({ ...readPending(), [q.id]: i }); setSaved("saving"); queue(q.id); };
  const toggleFlag = () => { setFlagged((f) => ({ ...f, [q.id]: !f[q.id] })); queue(q.id); };
  const answered = Object.keys(ans).filter((id) => st.questions.some((x) => x.id === id)).length;
  const openConfirm = () => { setAck(false); setConfirm(true); };
  const secure = !!st.secure;
  const noticeKey = `ei-oneway:${params.id}:${st.section.index}`;
  const showNotice = secure && st.section.index === 0 && !noticeSeen.has(noticeKey) && (() => { try { return !sessionStorage.getItem(noticeKey); } catch { return true; } })();
  const closeNotice = () => { try { sessionStorage.setItem(noticeKey, "1"); } catch { /* */ } setNoticeSeen((x) => new Set(x).add(noticeKey)); };
  // Pindah soal. Mode aman: hanya maju; soal yang dilewati terkunci, jawaban yang tertunda disimpan sekarang.
  const goNext = async () => {
    if (navBusy || net === "offline") return;
    if (!secure && !dirty.current.size) return goTo(cur + 1);
    setNavBusy(true);
    // Soal dilewati tanpa memilih: tetap dikirim (pilihan kosong) agar tercatat sengaja dilewati, bukan jawaban yang hilang.
    const here = st.questions[cur]?.id;
    if (secure && here && ansRef.current[here] == null) dirty.current.add(here);
    let ok = false;
    try { ok = await flush(); } finally { setNavBusy(false); }
    // Mode aman: jangan maju sebelum jawaban soal ini tersimpan, karena soal yang dilewati terkunci. Simpanan dicoba ulang otomatis.
    if (secure && !ok) return setNavWarn(true);
    setNavWarn(false);
    goTo(cur + 1);
  };
  const goTo = (i: number) => {
    if (i < 0 || i >= N) return;
    if (secure) {
      if (i < reachedRef.current) return;
      if (i > reachedRef.current) { reachedRef.current = i; reachedDirty.current = true; void flush(); }
    }
    setCur(i);
  };
  // Tombol Lanjut: soal kosong di tes satu arah minta konfirmasi dulu; soal terakhir membuka ringkasan bagian.
  const lanjut = () => { if (cur === N - 1) return openConfirm(); if (ans[q.id] == null) return setLewati(true); void goNext(); };
  const firstOpen = st.questions.findIndex((x, i) => ans[x.id] == null && (!secure || i >= reachedRef.current));
  const unanswered = N - answered;
  const offline = net === "offline";
  const status = offline ? "Menunggu koneksi. Jawaban terakhir dikirim setelah tersambung." : saved === "fail" ? "Menyimpan jawaban. Koneksi Anda lambat, jangan tutup halaman ini." : saved === "saving" || navBusy ? "Menyimpan jawaban" : ans[q.id] == null ? "Pilih satu jawaban" : "Tersimpan";
  const huruf = besar ? "text-xl" : "text-[17px]";
  const hdr = "inline-flex min-h-[44px] items-center rounded-[14px] border border-ei-input px-3.5 text-[15px] font-medium text-white hover:bg-white/10";

  const soal = (
    <section className="flex min-w-0 flex-col gap-5">
      {group && <GroupAudio kind={st.kind} attemptId={params.id} group={group} />}
      <h1 lang="en" className={`font-semibold leading-relaxed ${besar ? "text-2xl" : "text-xl"}`}><span className="sr-only">Soal {cur + 1}. </span>{q.stem}</h1>
      {q.assetIds?.map((a) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={a} src={`/api/assets/${a}`} alt="Gambar pada soal" className="max-h-72 self-start rounded-2xl border border-ei-border" />
      ))}
      <div role="radiogroup" aria-label="Pilihan jawaban" lang="en" className="flex flex-col gap-2.5">
        {q.options.map((o, i) => {
          const on = ans[q.id] === i;
          return (
            <label key={i} className={`flex min-h-[56px] cursor-pointer items-center gap-3.5 rounded-2xl border-2 px-4 py-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ei-blue ${huruf} ${on ? "border-ei-blue bg-ei-blue-soft" : "border-ei-input bg-white hover:bg-ei-pale"} ${offline ? "cursor-not-allowed" : ""}`}>
              <input type="radio" name={q.id} className="h-[22px] w-[22px] shrink-0 accent-[var(--color-blue)]" checked={on} disabled={offline} onChange={() => choose(i)} />
              <b aria-hidden>{"ABCDEF"[i]}</b><span className="min-w-0">{o}</span>
            </label>
          );
        })}
      </div>
      {!secure && <div className="flex flex-wrap items-center gap-x-5"><button type="button" className="ei-link" aria-pressed={!!flagged[q.id]} onClick={toggleFlag}>{flagged[q.id] ? "Hapus tanda" : "Tandai soal ini"}</button><button type="button" className="ei-link" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}>Daftar soal ({answered} dari {N} terjawab)</button></div>}
      {!secure && navOpen && <div className="!grid !grid-cols-6 gap-2 sm:!grid-cols-10">{st.questions.map((x, i) => <button key={x.id} type="button" aria-current={i === cur} aria-label={`Soal ${i + 1}${ans[x.id] != null ? ", terjawab" : ""}${flagged[x.id] ? ", ditandai" : ""}`} onClick={() => { goTo(i); setNavOpen(false); }} className={`h-11 rounded-xl border text-[15px] font-semibold ${i === cur ? "border-ei-navy ring-2 ring-ei-navy" : "border-ei-border"} ${flagged[x.id] ? "bg-ei-cream" : ans[x.id] != null ? "bg-ei-blue-soft" : "bg-white"}`}>{i + 1}</button>)}</div>}
    </section>
  );

  return (
    <SecureZone active={secure}>
      <div className="flex h-dvh flex-col overflow-clip bg-white text-ei-navy" lang="id">
        <header className="on-dark z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-ei-navy px-4 py-2.5 text-white sm:px-8">
          <div className="min-w-0"><p className="text-lg font-bold leading-snug">{nama}</p><p className="text-[15px] text-ei-on-navy">Soal {cur + 1} dari {N}</p></div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {(!sembunyi || left < 300) && <p className="mr-1 text-right leading-tight" ><span role="timer" aria-label={`Sisa waktu ${mmss(left)}`} className={`ei-num block font-display text-2xl font-bold ${left < 300 ? "text-ei-gold-light" : ""}`}>{mmss(left)}</span><span className="text-sm text-ei-on-navy">{offline ? "waktu dijeda" : "sisa waktu"}</span></p>}
            <button type="button" className={hdr} aria-pressed={sembunyi} onClick={() => { setSembunyi(!sembunyi); ingat("ei-waktu", sembunyi ? "1" : "0"); }}>{sembunyi ? "Tampilkan waktu" : "Sembunyikan waktu"}</button>
            <button type="button" className={hdr} aria-pressed={besar} onClick={() => { setBesar(!besar); ingat("ei-teks", besar ? "0" : "1"); }}>{besar ? "Perkecil teks" : "Perbesar teks"}</button>
            {!penuh && <span className="hidden md:block"><button type="button" className={hdr} onClick={() => void enterFullscreen()}>Layar penuh</button></span>}
            <button type="button" className={`${hdr} font-semibold`} aria-expanded={bantuan} onClick={() => setBantuan(!bantuan)}>Bantuan</button>
            <button type="button" className={hdr} onClick={() => setKeluar(true)}>Keluar</button>
          </div>
        </header>
        <div role="progressbar" aria-label="Soal yang sudah dibuka di bagian ini" aria-valuemin={0} aria-valuemax={N} aria-valuenow={cur + 1} className="h-1.5 shrink-0 bg-ei-track"><div className="h-full bg-ei-gold" style={{ width: `${((cur + 1) / N) * 100}%` }} /></div>
        {offline && <div role="alert" className="shrink-0 bg-ei-danger-tint px-4 py-3 sm:px-8"><b>Koneksi terputus. Jangan tutup halaman ini.</b> Jawaban Anda aman dan waktu dijeda. Kami sedang mencoba menyambung kembali; waktu yang hilang dikembalikan sampai 10 menit per bagian. <button type="button" className="min-h-[44px] font-semibold underline" onClick={() => void beat()}>Coba sekarang</button></div>}
        {!offline && left > 0 && left < 300 && <p role="status" className="shrink-0 bg-ei-cream px-4 py-2.5 sm:px-8"><b>Waktu tersisa kurang dari 5 menit.</b> Jawab dulu soal yang Anda yakini.</p>}
        {bantuan && <BantuanTes soal={`${nama}, soal ${cur + 1} dari ${N}`} koneksi={offline ? "terputus" : net === "slow" ? "lambat" : `tersambung${rtt != null ? ` (${rtt} ms)` : ""}`} onTutup={() => setBantuan(false)} />}

        <main ref={scrollArea} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {group?.passageHtml ? (
            <div className="mx-auto grid w-full max-w-[1240px] gap-6 px-4 py-6 sm:px-8 lg:h-full lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
              <article ref={passageBox} tabIndex={0} aria-label="Bacaan" lang="en" className={`prose-ei max-h-[45dvh] overflow-y-auto rounded-2xl bg-ei-pale p-6 leading-relaxed lg:max-h-none ${huruf}`}>
                {group.passageTitle && <h2 className="!mt-0 font-bold">{group.passageTitle}</h2>}
                {/* passageHtml disanitasi di server saat disimpan */}
                <div dangerouslySetInnerHTML={{ __html: group.passageHtml }} />
              </article>
              <div className="min-w-0 lg:overflow-y-auto lg:pr-1">{soal}</div>
            </div>
          ) : <div className="mx-auto w-full max-w-[720px] px-4 py-6">{soal}</div>}
        </main>

        <footer className="z-20 flex shrink-0 items-center justify-between gap-4 border-t border-ei-border bg-white px-4 py-3 sm:px-8">
          <p role="status" aria-live="polite" className="min-w-0 font-medium">{navWarn && saved !== "ok" ? "Jawaban belum tersimpan. Kami mencoba lagi otomatis, lalu tekan Lanjut." : showWorking && busy ? "Mengirim jawaban Anda. Jangan tutup halaman ini." : status}</p>
          <div className="flex shrink-0 gap-2">
            {!secure && <button type="button" className="ei-btn-line !min-h-[52px]" disabled={cur === 0} onClick={() => goTo(cur - 1)}>Sebelumnya</button>}
            <button type="button" aria-disabled={offline || navBusy || busy} className={`ei-btn min-h-[52px] min-w-[120px] ${ans[q.id] == null || offline ? "bg-ei-track text-ei-navy" : "bg-ei-blue text-white hover:bg-ei-navy"} ${offline ? "cursor-not-allowed" : ""}`} onClick={() => { if (!offline && !navBusy && !busy) lanjut(); }}>{cur === N - 1 ? (last ? "Kirim tes" : `Selesaikan ${nama}`) : "Lanjut"}</button>
          </div>
        </footer>

        {lewati && <Dialog judul="Lanjut tanpa menjawab?" onTutup={() => setLewati(false)} aksi={<><button type="button" className="ei-btn-blue" autoFocus onClick={() => setLewati(false)}>Jawab dulu</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={() => { setLewati(false); void goNext(); }}>Lewati soal ini</button></>}>Anda belum memilih jawaban. {secure ? "Soal ini tidak bisa dibuka lagi setelah Anda melanjutkan." : "Anda masih bisa kembali ke soal ini selama bagian ini belum selesai."}</Dialog>}
        {keluar && <Dialog judul="Keluar dari tes?" onTutup={() => setKeluar(false)} aksi={<><button type="button" className="ei-btn-blue" autoFocus onClick={() => setKeluar(false)}>Tetap mengerjakan</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={async () => { await flush(); dirty.current.clear(); router.push(st.kind === "quiz" || st.kind === "section" ? "/learn" : "/tests"); }}>Simpan dan keluar</button></>}>Jawaban Anda tersimpan dan tes bisa dilanjutkan dari Tes saya. Waktu yang terpakai selama Anda pergi dikembalikan paling banyak 10 menit per bagian, jadi segera kembali.</Dialog>}
        {showNotice && !confirm && <Dialog judul="Tes ini satu arah" onTutup={closeNotice} aksi={<button type="button" className="ei-btn-blue" autoFocus onClick={closeNotice}>Mengerti, mulai</button>}><ul className="flex list-disc flex-col gap-2 pl-5"><li>Anda tidak bisa kembali ke soal sebelumnya.</li><li>Pilih jawaban dulu sebelum menekan Lanjut. Soal kosong dihitung salah.</li>{st.section.name === "listening" && <li>Setiap audio hanya diputar satu kali.</li>}<li>Di antara dua bagian ada jeda sebentar.</li></ul></Dialog>}
        {confirm && <Dialog judul={last ? "Kirim tes Anda?" : `Selesaikan ${nama}?`} onTutup={() => setConfirm(false)} aksi={<>
          {unanswered > 0 && firstOpen >= 0 ? <><button type="button" className="ei-btn-blue" onClick={() => { if (!secure) goTo(firstOpen); setConfirm(false); }}>{secure ? "Kembali ke soal ini" : "Jawab yang kosong"}</button><button type="button" className="ei-btn-line !min-h-[52px]" disabled={busy || !ack} onClick={() => next()}>{busy ? "Mengirim…" : last ? "Tetap kirim" : "Tetap selesaikan"}</button></>
            : <><button type="button" className="ei-btn-blue" disabled={busy || (unanswered > 0 && !ack)} onClick={() => next()}>{busy ? "Mengirim…" : last ? "Kirim tes" : "Selesaikan bagian"}</button><button type="button" className="ei-btn-line !min-h-[52px]" onClick={() => setConfirm(false)}>Batal</button></>}</>}>
          <p>{unanswered > 0 ? <><b>{answered} dari {N} soal terjawab.</b> {unanswered} soal kosong dihitung salah. </> : <><b>Semua {N} soal sudah terjawab.</b> </>}{last ? "Setelah dikirim, jawaban tidak bisa diubah." : "Anda tidak bisa kembali ke bagian ini."}</p>
          {unanswered > 0 && <label className="mt-3 flex min-h-[44px] items-center gap-3"><input type="checkbox" className="ei-check" checked={ack} onChange={(e) => setAck(e.target.checked)} />Saya mengerti {unanswered} soal akan dikirim kosong</label>}
        </Dialog>}
      </div>
    </SecureZone>
  );
}

const Center = ({ children }: { children: React.ReactNode }) => <div lang="id" className="flex min-h-dvh items-center justify-center bg-white p-6 text-ei-navy">{children}</div>;
