"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { enterFullscreen } from "@/lib/fullscreen";
import { jenisTes, namaBagian } from "@/lib/istilah";
import { pesan } from "@/lib/pesan";
import { requestScreen, handOffScreen, screenSupported } from "@/components/ScreenGate";
import { CekIdentitas, type Identitas } from "@/components/ei/CekIdentitas";
import { diPonsel, nadaUji } from "@/components/ei/Persiapan";
import { Balik, Gagal, Judul, Memuat, Salah } from "@/components/ei/ui";

type T = { id: string; name: string; kind: string; testMode?: boolean; totalQuestions: number; totalSec: number; unlocked: boolean; reason: string | null; inProgressAttemptId: string | null; secure?: boolean; screenWatch?: boolean; sections?: { name: string }[] };

/** L-07 Persiapan: cek suara, bagikan layar, setujui aturan. Waktu belum berjalan di sini. */
export default function Page({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApi<{ tests: T[] }>("/api/tests");
  const t = data?.tests.find((x) => x.id === params.id);
  const [suara, setSuara] = useState<"belum" | "putar" | "ya" | "tidak">("belum");
  // Layar dibagikan SEBELUM waktu mulai, lalu diteruskan ke ruang tes supaya peserta tidak memilih dua kali.
  const [scr, setScr] = useState<{ state: "none" | "asking" | "ok" | "wrong" | "denied" | "unsupported"; why?: string }>({ state: "none" });
  const [setuju, setSetuju] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [tekan, setTekan] = useState(false);
  const [hp, setHp] = useState(false), [kirim, setKirim] = useState("");
  const [net, setNet] = useState<"cek" | "baik" | "lambat" | "putus">("cek");
  const mulai = useRef(false);
  // L-13: hanya tes resmi. Dibuka di halaman ini juga, supaya layar yang sudah dibagikan tetap tersambung.
  const [ident, setIdent] = useState<Identitas | null>(null), [identErr, setIdentErr] = useState(""), [cekId, setCekId] = useState(false);
  const resmi = t?.kind === "final" && !!t.unlocked;
  const muatId = useCallback(async () => { setIdentErr(""); try { setIdent(await api<Identitas>(`/api/identity?testId=${params.id}`, { silent: true })); } catch (e) { setIdentErr(pesan(e)); } }, [params.id]);
  useEffect(() => { if (resmi) void muatId(); }, [resmi, muatId]);
  useEffect(() => { setHp(diPonsel()); if (!screenSupported()) setScr({ state: "unsupported" }); return () => { if (!mulai.current) handOffScreen(null); }; }, []);
  const cekNet = useCallback(async () => {
    setNet("cek"); let ok = 0, ms = 0;
    for (let i = 0; i < 4; i++) { const t0 = performance.now(); try { const r = await fetch(`/api/health?c=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(5000) }); if (r.ok) { ok++; ms += performance.now() - t0; } } catch { /* dihitung gagal */ } }
    setNet(ok < 4 ? "putus" : ms / ok > 1200 ? "lambat" : "baik");
  }, []);
  useEffect(() => { void cekNet(); }, [cekNet]);
  async function bagikan() {
    setScr({ state: "asking" });
    const r = await requestScreen();
    if (!r.ok) return setScr(r.wrong ? { state: "wrong" } : { state: "denied", why: r.why });
    handOffScreen(r.stream);
    r.stream.getVideoTracks()[0]?.addEventListener("ended", () => { handOffScreen(null); setScr({ state: "none" }); });
    setScr({ state: "ok" });
  }
  if (!data) return loading ? <Memuat teks="Memuat persiapan tes" /> : <Gagal teks={error} ulang={reload} />;
  if (!t || !t.unlocked) return <><Judul t="Tes ini belum bisa dibuka" s={t?.reason ? pesan(t.reason) : "Tes ini tidak dijadwalkan untuk Anda, atau sudah selesai dikerjakan."} /><Balik href="/tests">Tes saya</Balik></>;
  const nama = t.testMode ? t.name : jenisTes(t.kind);
  if (hp && t.screenWatch) return (
    <section className="ei-hero on-dark flex flex-col items-start gap-4 p-6 sm:p-9">
      <h1 className="ei-hero-title">Lanjutkan dari laptop</h1>
      <p className="text-ei-on-navy">{nama} perlu layar yang lebih lebar dan berbagi layar, jadi belum bisa dikerjakan dari ponsel. Buka English Inspira AI di laptop atau PC dengan Chrome atau Edge, lalu masuk dengan akun yang sama.</p>
      {kirim === "ok" ? <p role="status" className="font-semibold text-ei-gold-light">✓ Tautan sudah terkirim ke email Anda</p> : <button type="button" className="ei-btn-gold" disabled={busy} onClick={async () => { setBusy(true); try { await api("/api/program/link", { json: { testId: t.id }, silent: true }); setKirim("ok"); } catch (e) { setKirim(pesan(e)); } finally { setBusy(false); } }}>Kirim tautan ke email saya</button>}
      {kirim && kirim !== "ok" && <p role="alert">{kirim}</p>}
      <Link href="/tests" className="ei-link-dark">Kembali ke Tes saya</Link>
    </section>
  );
  const layar = !t.screenWatch || scr.state === "ok" || scr.state === "unsupported";
  const perluId = resmi && (!ident || (ident.needed && !ident.done));
  const kurang = [perluId && "cek identitas", suara !== "ya" && "cek suara", !layar && "bagikan layar", !setuju && "setujui aturan"].filter(Boolean) as string[];
  async function begin() {
    if (kurang.length) return setTekan(true);
    setBusy(true); setErr("");
    try {
      const d = await api<{ attemptId: string }>(`/api/tests/${params.id}/start`, { json: {}, silent: true });
      mulai.current = true;
      await enterFullscreen().catch(() => {});
      router.push(`/test-room/${d.attemptId}`);
    } catch (e) { setErr(pesan(e)); setBusy(false); if (resmi) void muatId(); }
  }
  if (cekId && ident?.needed) return <CekIdentitas testId={params.id} d={ident} onUbah={setIdent} onTutup={() => { setCekId(false); window.scrollTo({ top: 0 }); }} />;
  const siap = <span className="shrink-0 font-semibold">✓ Siap</span>;
  const bagian = t.sections?.length ? t.sections.map((s) => namaBagian(s.name)).join(", ") : "Listening, Structure, Reading";
  return (
    <div className="flex max-w-[800px] flex-col gap-7">
      <div className="flex flex-col gap-2"><Balik href="/tests">Tes saya</Balik><Judul t="Siapkan tes Anda" s={`${nama}. ${t.totalQuestions} soal, sekitar ${Math.round(t.totalSec / 60)} menit: ${bagian}. Waktu belum berjalan di halaman ini.`} /></div>
      <ul>
        {resmi && (!ident || ident.needed) && <li className="ei-row"><span className="min-w-0 flex-1 basis-64"><b className="block font-semibold">Cek identitas</b><span className="ei-small" role="status">{identErr || (ident?.needed && ident.done ? "Identitas Anda sudah dicek." : "Foto KTP atau paspor, lalu foto wajah. Sekitar 1 menit.")}</span></span>{ident?.needed && ident.done ? siap : <button type="button" className="ei-btn-line" disabled={!ident && !identErr} onClick={() => { if (identErr) void muatId(); else { setTekan(false); setCekId(true); window.scrollTo({ top: 0 }); } }}>{identErr ? "Coba lagi" : "Mulai cek"}</button>}</li>}
        <li className="ei-row"><span className="min-w-0 flex-1 basis-64"><b className="block font-semibold">Cek suara</b><span className="ei-small" role="status">{suara === "tidak" ? "Naikkan volume, pasang ulang headset, lalu putar lagi." : suara === "ya" ? "Suara terdengar jelas." : "Pasang headset, lalu putar nada uji."}</span>{suara === "putar" && <span className="mt-2 flex flex-wrap items-center gap-2"><span className="font-semibold">Terdengar?</span><button type="button" className="ei-btn-line" onClick={() => setSuara("ya")}>Ya, terdengar</button><button type="button" className="ei-btn-line" onClick={() => setSuara("tidak")}>Belum</button></span>}</span>{suara === "ya" ? siap : <button type="button" className="ei-btn-line" onClick={() => { try { nadaUji(); setSuara("putar"); } catch { setSuara("tidak"); } }}>Putar nada</button>}</li>
        {t.screenWatch && scr.state !== "unsupported" && <li className="ei-row"><span className="min-w-0 flex-1 basis-64"><b className="block font-semibold">Bagikan layar</b><span className="ei-small" role="status">{scr.state === "ok" ? "Seluruh layar sudah dibagikan." : scr.state === "wrong" ? "Yang Anda pilih jendela atau tab. Coba lagi, lalu pilih “Seluruh layar”." : scr.state === "denied" ? "Belum berhasil. Pilih “Seluruh layar”, lalu Bagikan. Di Mac, izinkan perekaman layar untuk browser Anda. Laptop kantor bisa memblokirnya." : "Pilih “Seluruh layar”. Hanya dilihat pengawas selama tes, tidak direkam."}{scr.why ? ` (${scr.why})` : ""}</span></span>{scr.state === "ok" ? siap : <button type="button" className="ei-btn-line" disabled={scr.state === "asking"} onClick={() => void bagikan()}>{scr.state === "asking" ? "Menunggu…" : "Bagikan"}</button>}</li>}
        <li className="ei-row"><span className="min-w-0 flex-1 basis-64"><b className="block font-semibold">Setujui aturan</b><span className="ei-small block">{t.secure ? "Tes ini satu arah, dan audio hanya diputar sekali. " : "Audio hanya diputar sekali. "}Tetap di layar penuh. Keluar dari tab tes akan tercatat dan diperiksa admin.</span></span>{setuju ? siap : <button type="button" className="ei-btn-line" onClick={() => setSetuju(true)}>Saya setuju</button>}</li>
        <li className="ei-row"><span className="min-w-0 flex-1 basis-64"><b className="block font-semibold">Koneksi</b><span className="ei-small" role="status">{{ cek: "Memeriksa koneksi Anda…", baik: "Koneksi Anda stabil.", lambat: "Koneksi Anda lambat. Tes tetap bisa jalan, tetapi jaringan yang lebih cepat lebih baik.", putus: "Koneksi Anda putus-putus. Pindah ke jaringan lain sebelum mulai." }[net]}</span></span>{net === "baik" ? siap : <button type="button" className="ei-btn-line" disabled={net === "cek"} onClick={() => void cekNet()}>Cek lagi</button>}</li>
      </ul>
      <Salah teks={err} />
      <div className="flex flex-col items-start gap-3">
        {/* Tombol tetap bisa ditekan agar sistem menyebutkan langkah yang masih kurang. */}
        <button type="button" aria-disabled={kurang.length > 0 || busy} aria-describedby="kurang" className={`ei-btn min-h-[52px] px-8 ${kurang.length ? "bg-ei-track text-ei-navy" : "bg-ei-blue text-white hover:bg-ei-navy"}`} onClick={() => { if (!busy) void begin(); }}>{busy ? "Membuka tes…" : "Mulai tes"}</button>
        <p id="kurang" role={tekan ? "alert" : undefined} className={tekan && kurang.length ? "font-semibold" : "ei-sub"}>{kurang.length ? `Yang masih perlu: ${kurang.join(", ")}.` : "Semua siap. Waktu berjalan setelah Anda menekan Mulai tes."}</p>
      </div>
    </div>
  );
}
