"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { tglId } from "@/lib/tanggal";
import type { ProgramJson } from "@/lib/program";
import { useProgram } from "./PesertaShell";
import { Actions, Balik, Gagal, Hero, Judul, Memuat, Salah } from "./ui";

export type Sert = { id: string; type: "itp" | "sim_report"; number: string; issuedAt: string; issuer: string; validUntil: string | null; showScore: boolean; verifyUrl: string; officialFile: { name: string } | null; data: { name?: string; testDate?: string; scores?: { listening?: number; structure?: number; reading?: number; total?: number } } };
export const useSertifikat = () => useApi<{ certificates: Sert[] }>("/api/certificates");

export function KartuSertifikat({ c }: { c: Sert }) {
  return (
    <div className="flex flex-col gap-5 rounded-3xl border-[5px] border-ei-gold bg-[#fffdf6] p-6 sm:p-8">
      <p className="font-display text-lg font-bold">English Inspira AI</p>
      <div><p className="ei-small">Diberikan kepada</p><p className="break-words font-display text-[26px] font-bold leading-tight">{c.data.name}</p></div>
      <div><p>Skor resmi EPTA <b className="ei-num font-display text-[26px]">{c.data.scores?.total ?? "-"}</b></p><p className="ei-small">Tes tanggal {tglId(c.data.testDate ?? c.issuedAt)} · <span className="inline-block">No. {c.number}</span></p><p className="ei-small">Diterbitkan oleh {c.issuer}{c.validUntil ? `, berlaku sampai ${tglId(c.validUntil)}` : ""}</p></div>
    </div>
  );
}

const CARA = [["profil", "Profil LinkedIn"], ["post", "Postingan LinkedIn"], ["wa", "WhatsApp"], ["salin", "Salin tautan"]] as const;
type Cara = (typeof CARA)[number][0];
const TUJUAN: Record<Cara, string> = { profil: "profil", post: "postingan", wa: "WhatsApp", salin: "tautan" };

function Bagikan({ c }: { c: Sert }) {
  const [cara, setCara] = useState<Cara>("profil");
  const [skor, setSkor] = useState(c.showScore), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const [teks, setTeks] = useState<string | null>(null);
  const tautan = useRef<HTMLInputElement>(null), n = c.data.scores?.total;
  const [url, setUrl] = useState(c.verifyUrl);
  useEffect(() => setUrl(`${window.location.origin}${c.verifyUrl}`), [c.verifyUrl]);
  const bawaan = `Saya baru menyelesaikan tes resmi EPTA${skor && n ? ` dengan skor ${n}` : ""}. Terima kasih untuk semua yang mendukung proses belajar saya.`;
  const isi = teks ?? bawaan, terbit = new Date(c.data.testDate ?? c.issuedAt), habis = c.validUntil ? new Date(c.validUntil) : null, nama = `Tes resmi EPTA${skor && n ? `, skor ${n}` : ""}`;
  async function ubah(v: boolean) {
    setSkor(v); setErr(""); setTeks(null); // teks ditulis ulang supaya skor tidak tertinggal di dalamnya
    try { await api(`/api/certificates/${c.id}`, { method: "PATCH", json: { showScore: v }, silent: true }); } catch (e) { setSkor(!v); setErr((e as Error).message); }
  }
  const catat = () => void api("/api/analitik", { json: { name: "certificate_shared", tujuan: TUJUAN[cara] }, silent: true }).catch(() => {});
  async function salin(t: string) { try { await navigator.clipboard.writeText(t); return true; } catch { tautan.current?.focus(); tautan.current?.select(); return false; } }
  const buka = (u: string) => { window.open(u, "_blank", "noopener,noreferrer"); };
  async function jalan() {
    setOk(""); setErr(""); catat();
    if (cara === "profil") { buka(`https://www.linkedin.com/profile/add?${new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: nama, organizationName: c.issuer, issueYear: String(terbit.getFullYear()), issueMonth: String(terbit.getMonth() + 1), certUrl: url, certId: c.number, ...(habis ? { expirationYear: String(habis.getFullYear()), expirationMonth: String(habis.getMonth() + 1) } : {}) })}`); setOk("LinkedIn dibuka di tab baru. Bila tidak muncul, izinkan pop-up atau isi datanya dari daftar di atas."); }
    else if (cara === "post") { const s = await salin(isi); buka(`https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`); setOk(s ? "Teks sudah disalin. Tempelkan di LinkedIn." : "LinkedIn dibuka. Salin teks di atas secara manual, lalu tempelkan di sana."); }
    else if (cara === "wa") { buka(`https://wa.me/?${new URLSearchParams({ text: `${isi} ${url}` })}`); setOk("WhatsApp dibuka di tab baru. Pilih sendiri penerimanya."); }
    else if (await salin(url)) setOk("Tautan sudah disalin."); else setErr("Tautan belum tersalin. Salin langsung dari kolom di atas.");
  }
  const daftar: [string, string][] = [["Nama", nama], ["Penerbit", c.issuer], ["Tanggal terbit", tglId(terbit).split(" ").slice(1).join(" ")], ...(habis ? [["Berlaku sampai", tglId(habis).split(" ").slice(1).join(" ")] as [string, string]] : []), ["ID kredensial", c.number], ["URL kredensial", url]];
  return (
    <section className="ei-card flex flex-col gap-5">
      <h2 className="ei-h2">Bagikan</h2>
      <div role="group" aria-label="Cara membagikan" className="!grid !grid-cols-2 gap-2">{CARA.map(([k, l]) => <button key={k} type="button" aria-pressed={cara === k} className="ei-seg !justify-start !px-3 text-left" onClick={() => { setCara(k); setOk(""); setErr(""); }}>{l}</button>)}</div>
      <label className="flex cursor-pointer items-center justify-between gap-4"><span><b className="block font-semibold">Tampilkan skor saya</b><span className="ei-small">Berlaku untuk tautan dan teks. PDF selalu memuat skor.</span></span><input type="checkbox" className="ei-check" checked={skor} onChange={(e) => ubah(e.target.checked)} /></label>
      {cara === "profil" && <><p>Masuk ke bagian “Lisensi & sertifikasi” di profil Anda. Datanya sudah kami isi, Anda tinggal menyimpannya.</p><dl className="border-t border-ei-border">{daftar.map(([k, v]) => <div key={k} className="grid grid-cols-[110px_1fr] gap-3 border-b border-ei-border py-2.5 text-[15px]"><dt className="text-ei-muted">{k}</dt><dd className="break-all font-semibold">{v}</dd></div>)}</dl></>}
      {(cara === "post" || cara === "wa") && <><p>{cara === "post" ? "Teksnya boleh diubah. Kami menyalinnya otomatis, Anda tinggal menempelkannya di LinkedIn." : "Teksnya boleh diubah. Anda memilih penerimanya di WhatsApp."}</p><label className="flex flex-col gap-1.5"><span className="ei-label">Teks Anda</span><textarea className="ei-field" value={isi} maxLength={1200} onChange={(e) => setTeks(e.target.value)} /></label></>}
      {cara !== "profil" && <label className="flex flex-col gap-1.5"><span className="ei-small">{cara === "salin" ? "Tautan untuk memeriksa sertifikat Anda" : "Tautan ikut dikirim"}</span><input ref={tautan} readOnly className="ei-field !text-[15px]" value={url} onFocus={(e) => e.target.select()} /></label>}
      <Salah teks={err} />{ok && <p role="status" className="rounded-2xl bg-ei-pale px-4 py-3">{ok}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><button type="button" className="ei-btn-blue" onClick={jalan}>{cara === "salin" ? "Salin tautan" : cara === "wa" ? "Buka WhatsApp" : "Buka LinkedIn"}</button><a href={c.verifyUrl} target="_blank" rel="noreferrer" className="ei-link">Lihat tampilan untuk penerima</a></div>
      {cara !== "salin" && <p className="ei-small">Tidak ada yang terkirim sebelum Anda menyetujuinya di {cara === "wa" ? "WhatsApp" : "LinkedIn"}.</p>}
    </section>
  );
}

function BelumTerbit({ p }: { p: ProgramJson | null }) {
  const kini = p?.official.status === "locked" || !p ? 0 : 1;
  const l: [string, string][] = [[p?.official.needsTarget ? "Capai target di simulasi" : "Selesaikan satu simulasi", "Terbuka setelah 6 sesi latihan selesai"], ["Kerjakan tes resmi", "Minta jadwalnya di halaman Tes resmi"], ["Unduh dan bagikan", "PDF, LinkedIn, WhatsApp, atau tautan"]];
  return (
    <>
      <Judul model="medali" t="Sertifikat" s="Nanti sertifikat Anda tersimpan di halaman ini." />
      <Hero at={p ? p.stage - 1 : 0} tag="Belum terbit" title="Sertifikat terbit bersama skor resmi" text="Tes awal dan simulasi hanya memberi perkiraan skor, jadi belum menghasilkan sertifikat."><Actions><Link href="/itp" className="ei-btn-gold">Lihat syarat tes resmi</Link></Actions></Hero>
      <section><h2 className="ei-h2 mb-3">Cara mendapatkannya</h2><ol className="grid gap-4 sm:grid-cols-3">{l.map(([a, b], i) => <li key={a} aria-current={i === kini ? "step" : undefined}><span aria-hidden className={`mb-2.5 block h-1.5 ${i < kini ? "bg-ei-blue" : i === kini ? "bg-ei-gold" : "bg-ei-track"}`} /><b className="block font-semibold">{a}{i < kini ? " ✓" : ""}</b><span className="ei-small">{b}</span></li>)}</ol></section>
    </>
  );
}

export function HalamanSertifikat() {
  const { program: p } = useProgram();
  const { data, error, reload } = useSertifikat();
  const [i, setI] = useState(0);
  const kepala = <Balik href="/results">Hasil tes</Balik>;
  if (!data) return <>{kepala}{error ? <Gagal teks={error} ulang={reload} /> : <Memuat teks="Memuat sertifikat Anda" />}</>;
  const resmi = data.certificates.filter((c) => c.type === "itp"), c = resmi[i];
  if (!c) return <>{kepala}<BelumTerbit p={p} /></>;
  return (
    <>
      {kepala}<Judul model="medali" t="Sertifikat" s="Bukti skor resmi EPTA Anda. Tersimpan di sini dan bisa diunduh kapan saja." />
      {resmi.length > 1 && <div role="group" aria-label="Pilih sertifikat" className="flex flex-wrap gap-2">{resmi.map((x, n) => <button key={x.id} type="button" aria-pressed={n === i} className="ei-seg" onClick={() => setI(n)}>{tglId(x.data.testDate ?? x.issuedAt)}, skor {x.data.scores?.total}</button>)}</div>}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="flex flex-col items-start gap-4"><div className="w-full"><KartuSertifikat c={c} /></div>
          <div className="flex flex-wrap gap-3"><a className="ei-btn-blue" href={`/api/certificates/${c.id}/pdf?download=1`} download>Unduh PDF</a>{c.officialFile && <a className="ei-btn-line !min-h-[52px]" href={`/api/certificates/${c.id}/official?download=1`} download>Unduh berkas penyelenggara</a>}</div>
          <p className="ei-small">Nama salah? <Link href="/help?lapor=other" className="font-semibold text-ei-blue underline">Hubungi admin lewat Bantuan</Link> sebelum membagikannya.</p></div>
        <Bagikan key={c.id} c={c} />
      </div>
    </>
  );
}
