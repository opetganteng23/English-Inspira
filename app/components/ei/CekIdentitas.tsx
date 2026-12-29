"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { pesan } from "@/lib/pesan";
import { nilaiFoto, type Mutu } from "@/lib/mutu-foto";
import { Judul, Salah } from "./ui";

export type Identitas = { needed: false } | { needed: true; done: boolean; waived: boolean; doc: boolean; face: boolean; docType: "ktp" | "passport"; consent: boolean; helpAt: string | null; name: string; days: number };
type Perlu = Extract<Identitas, { needed: true }>;
type Langkah = "doc" | "face";
type Mode = "awal" | "membuka" | "hidup" | "periksa" | "buruk" | "kamera";
const TANPA_KAMERA: Record<string, [string, string]> = {
  NotAllowedError: ["Kamera belum diizinkan", "Klik ikon kamera atau gembok di samping alamat situs, pilih Izinkan, lalu coba lagi."],
  NotFoundError: ["Kamera tidak ditemukan", "Pasang atau nyalakan kamera laptop Anda, lalu coba lagi."],
  NotReadableError: ["Kamera sedang dipakai", "Tutup aplikasi lain yang memakai kamera, misalnya Zoom atau Meet, lalu coba lagi."],
};

/** L-13 Cek identitas: foto KTP atau paspor, lalu foto wajah. Tampil di dalam halaman persiapan supaya layar yang sudah dibagikan tidak terputus. */
export function CekIdentitas({ testId, d, onUbah, onTutup }: { testId: string; d: Perlu; onUbah: (d: Identitas) => void; onTutup: () => void }) {
  const [langkah, setLangkah] = useState<Langkah>(d.doc && !d.face ? "face" : "doc");
  const [mode, setMode] = useState<Mode>("awal");
  const [jenis, setJenis] = useState<"ktp" | "passport">(d.docType);
  const [foto, setFoto] = useState(""), [mutu, setMutu] = useState<Mutu>("baik"), [gagal, setGagal] = useState(0);
  const [kam, setKam] = useState("NotAllowedError"), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [bantu, setBantu] = useState(!!d.helpAt);
  const video = useRef<HTMLVideoElement>(null), aliran = useRef<MediaStream | null>(null), judul = useRef<HTMLHeadingElement>(null), hidup = useRef(true);
  const doc = langkah === "doc", nama = jenis === "ktp" ? "KTP" : "paspor";

  const matikan = useCallback(() => { aliran.current?.getTracks().forEach((t) => t.stop()); aliran.current = null; }, []);
  useEffect(() => { hidup.current = true; return () => { hidup.current = false; matikan(); }; }, [matikan]);
  useEffect(() => { if (d.done) matikan(); }, [d.done, matikan]);
  useEffect(() => { if (mode === "hidup" && video.current && aliran.current) { video.current.srcObject = aliran.current; void video.current.play().catch(() => {}); } }, [mode, langkah]);
  useEffect(() => { judul.current?.focus(); }, [mode, langkah, d.done]);
  // Menunggu izin petugas: periksa berkala, tanpa perlu memuat ulang halaman.
  useEffect(() => {
    if (!bantu || d.done) return;
    const t = setInterval(() => { void api<Identitas>(`/api/identity?testId=${testId}`, { silent: true }).then((x) => { if (x.needed && x.done) onUbah(x); }).catch(() => {}); }, 15_000);
    return () => clearInterval(t);
  }, [bantu, d.done, testId, onUbah]);

  async function nyalakan() {
    setErr(""); setFoto("");
    if (aliran.current?.getVideoTracks()[0]?.readyState === "live") return setMode("hidup");
    setMode("membuka");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: "user" } });
      if (!hidup.current) return s.getTracks().forEach((t) => t.stop());
      aliran.current = s;
      s.getVideoTracks()[0]?.addEventListener("ended", () => { aliran.current = null; if (hidup.current) { setKam("NotReadableError"); setMode("kamera"); } });
      setMode("hidup");
    } catch (e) { if (!hidup.current) return; const n = (e as Error).name; setKam(n in TANPA_KAMERA ? n : n === "OverconstrainedError" ? "NotFoundError" : n === "SecurityError" ? "NotAllowedError" : "NotReadableError"); setMode("kamera"); }
  }
  function ambil() {
    const v = video.current;
    if (!v?.videoWidth) return setErr("Kamera masih bersiap. Tunggu sebentar, lalu coba lagi.");
    setErr("");
    const k = Math.min(1, 1280 / v.videoWidth), c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    // Mutu dinilai pada bagian tengah, tempat bingkai berada.
    const s = document.createElement("canvas"); s.width = 320; s.height = 200;
    const g = s.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, c.width * 0.15, c.height * 0.12, c.width * 0.7, c.height * 0.76, 0, 0, 320, 200);
    const m = nilaiFoto(g.getImageData(0, 0, 320, 200).data, 320, 200, doc);
    let q = 0.88, url = c.toDataURL("image/jpeg", q);
    while (url.length > 640_000 && q > 0.4) { q -= 0.12; url = c.toDataURL("image/jpeg", q); }
    setFoto(url); setMutu(m); setMode(m === "baik" ? "periksa" : "buruk"); if (m !== "baik") setGagal((n) => n + 1);
  }
  async function pakai() {
    setBusy(true); setErr("");
    try {
      const x = await api<Identitas>("/api/identity", { json: { action: "photo", testId, step: langkah, docType: jenis, consent: true, image: foto.slice(foto.indexOf(",") + 1) }, silent: true });
      onUbah(x); setFoto(""); setGagal(0);
      if (doc) { setLangkah("face"); setMode("hidup"); if (!aliran.current) void nyalakan(); }
    } catch (e) { setErr(pesan(e)); } finally { setBusy(false); }
  }
  async function bantuan() {
    setBusy(true); setErr("");
    try { onUbah(await api<Identitas>("/api/identity", { json: { action: "help", testId }, silent: true })); setBantu(true); } catch (e) { setErr(pesan(e)); } finally { setBusy(false); }
  }

  const kini = d.done ? 2 : doc ? 0 : 1, siku = mode === "buruk" ? "border-ei-accent" : "border-white";
  const H = ({ children }: { children: React.ReactNode }) => <h2 ref={judul} tabIndex={-1} className="ei-h2 outline-none">{children}</h2>;
  const minta = bantu ? null : <button type="button" className="ei-btn-line !min-h-[52px]" disabled={busy} onClick={() => void bantuan()}>Minta bantuan petugas</button>;
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2"><button type="button" className="ei-link self-start" onClick={onTutup}>Kembali ke persiapan</button><Judul t="Cek identitas" s="Dua foto, sekitar 1 menit. Waktu tes belum berjalan." /></div>
      <ol className="!grid !grid-cols-3 gap-3">{["Foto identitas", "Foto wajah", "Selesai"].map((l, i) => <li key={l} aria-current={i === kini ? "step" : undefined}><span aria-hidden className={`mb-2.5 block h-1.5 ${i < kini ? "bg-ei-blue" : i === kini ? "bg-ei-gold" : "bg-ei-track"}`} /><b className="font-semibold">{l}{i < kini && <> <span aria-label="selesai">✓</span></>}</b></li>)}</ol>
      {d.done ? (
        <section className="ei-card flex flex-col items-start gap-4"><H>Identitas Anda sudah dicek</H><p>{d.waived ? "Petugas sudah mengonfirmasi identitas Anda. Anda bisa melanjutkan ke tes." : `Kedua foto sudah tersimpan dan terkunci. Foto dihapus otomatis setelah ${d.days} hari.`}</p><button type="button" className="ei-btn-blue" onClick={onTutup}>Kembali ke persiapan</button></section>
      ) : (
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="relative aspect-[8/5] overflow-hidden rounded-3xl bg-ei-navy">
            {mode === "hidup" && <video ref={video} muted playsInline aria-label="Tampilan kamera Anda" className={`h-full w-full object-cover ${doc ? "" : "-scale-x-100"}`} />}
            {foto && (mode === "periksa" || mode === "buruk") && /* eslint-disable-next-line @next/next/no-img-element */ <img src={foto} alt={doc ? `Foto ${nama} yang baru diambil` : "Foto wajah yang baru diambil"} className={`h-full w-full object-cover ${doc ? "" : "-scale-x-100"} ${mode === "buruk" ? "opacity-50" : ""}`} />}
            {(mode === "awal" || mode === "membuka" || mode === "kamera") && <Contoh doc={doc} />}
            <span aria-hidden className={`pointer-events-none absolute inset-y-[12%] ${doc ? "inset-x-[12%]" : "inset-x-[28%]"}`}>{["left-0 top-0 rounded-tl-2xl border-l-[6px] border-t-[6px]", "right-0 top-0 rounded-tr-2xl border-r-[6px] border-t-[6px]", "bottom-0 left-0 rounded-bl-2xl border-b-[6px] border-l-[6px]", "bottom-0 right-0 rounded-br-2xl border-b-[6px] border-r-[6px]"].map((k) => <span key={k} className={`absolute h-11 w-11 ${k} ${siku}`} />)}</span>
          </div>
          <div className="flex flex-col items-start gap-4">
            {mode === "buruk" ? <>
              <H>{doc ? `Foto ${nama} belum terbaca` : "Wajah Anda belum terlihat jelas"}</H>
              <p>{doc ? `${mutu === "gelap" ? "Fotonya terlalu gelap. Pindah ke tempat yang lebih terang" : `Biasanya karena pantulan cahaya atau kamera bergerak. Miringkan sedikit ${nama} Anda`}, lalu coba lagi.` : "Biasanya karena ruangan gelap atau kamera bergerak. Hadapkan wajah ke arah cahaya, lalu coba lagi."}</p>
              <div className="flex flex-wrap gap-3"><button type="button" className="ei-btn-blue" onClick={() => void nyalakan()}>Foto ulang</button>{minta}</div>
              {/* Penilaian mutu hanya perkiraan; setelah dua kali, peserta boleh tetap mengirim dan petugas yang menilai. */}
              {gagal >= 2 && <button type="button" className="ei-link" disabled={busy} onClick={() => void pakai()}>Menurut saya fotonya jelas, pakai foto ini</button>}
              <p className="ei-small">Jatah waktu tes Anda tidak berkurang.</p>
            </> : mode === "periksa" ? <>
              <H>{doc ? "Apakah tulisannya terbaca?" : "Apakah wajah Anda terlihat jelas?"}</H>
              <p>{doc ? `Pastikan nama ${d.name} dan fotonya terlihat jelas.` : "Pastikan seluruh wajah terlihat, tanpa masker atau kacamata hitam."}</p>
              <div className="flex flex-wrap gap-3"><button type="button" className="ei-btn-blue" disabled={busy} onClick={() => void pakai()}>{busy ? "Menyimpan…" : "Pakai foto ini"}</button><button type="button" className="ei-btn-line !min-h-[52px]" disabled={busy} onClick={() => void nyalakan()}>Foto ulang</button></div>
            </> : mode === "kamera" ? <>
              <H>{TANPA_KAMERA[kam][0]}</H><p>{TANPA_KAMERA[kam][1]}</p>
              <div className="flex flex-wrap gap-3"><button type="button" className="ei-btn-blue" onClick={() => void nyalakan()}>Coba lagi</button>{minta}</div>
              <p className="ei-small">Jatah waktu tes Anda tidak berkurang.</p>
            </> : <>
              <H>{doc ? `Foto ${nama} Anda` : "Foto wajah Anda"}</H>
              {doc && <div role="group" aria-label="Jenis identitas" className="flex gap-2">{([["ktp", "KTP"], ["passport", "Paspor"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={jenis === k} className="ei-seg" onClick={() => setJenis(k)}>{l}</button>)}</div>}
              <p>{doc ? `Letakkan di dalam bingkai, di tempat terang. Pastikan namanya ${d.name}.` : "Hadapkan wajah ke kamera, di dalam bingkai. Lepas masker dan kacamata hitam."}</p>
              {mode === "hidup" ? <button type="button" className="ei-btn-blue" onClick={ambil}>Ambil foto</button> : <button type="button" className="ei-btn-blue" disabled={mode === "membuka"} onClick={() => void nyalakan()}>{mode === "membuka" ? "Menunggu izin kamera…" : "Setuju dan nyalakan kamera"}</button>}
              <p className="ei-small">Foto hanya dipakai untuk mencocokkan identitas Anda di tes resmi.{mode !== "hidup" && <> Dengan melanjutkan, Anda setuju kedua foto disimpan terkunci, hanya dibuka petugas, dan dihapus otomatis setelah {d.days} hari. <a className="font-semibold text-ei-blue underline underline-offset-2" href="/privacy" target="_blank" rel="noreferrer">Kebijakan Privasi</a></>}</p>
              {mode === "awal" && !bantu && <button type="button" className="ei-link" disabled={busy} onClick={() => void bantuan()}>Tidak bisa memotret? Minta bantuan petugas</button>}
            </>}
            {bantu && <p role="status" className="ei-cream w-full">Petugas sudah diberi tahu dan akan memeriksa identitas Anda dengan cara lain. Halaman ini berubah sendiri setelah Anda diizinkan. Anda juga masih bisa mencoba mengambil foto.</p>}
            <Salah teks={err} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Gambar contoh sebelum kamera menyala. */
function Contoh({ doc }: { doc: boolean }) {
  return (
    <svg viewBox="0 0 640 400" aria-hidden className="h-full w-full">
      {doc ? <><rect x="120" y="83" width="400" height="234" rx="18" fill="#dfe8fb" /><rect x="149" y="123" width="104" height="130" rx="12" fill="#7097db" /><circle cx="201" cy="168" r="24" fill="#0a2256" /><path d="M161 253c2-64 78-64 80 0z" fill="#0a2256" /><rect x="282" y="125" width="200" height="19" rx="9.5" fill="#1f4e9e" /><g fill="#8fa9d8"><rect x="282" y="163" width="158" height="13" rx="6.5" /><rect x="282" y="192" width="182" height="13" rx="6.5" /><rect x="282" y="221" width="128" height="13" rx="6.5" /></g></>
        : <g fill="#7097db"><circle cx="320" cy="165" r="62" /><path d="M208 352c6-146 218-146 224 0z" /></g>}
    </svg>
  );
}
