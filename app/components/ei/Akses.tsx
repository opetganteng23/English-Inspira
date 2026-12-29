"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { sisaHari, teksSisa, tglId } from "@/lib/tanggal";
import { useProgram } from "./PesertaShell";
import { Actions, Baris, Hero, Judul, Memuat, Salah } from "./ui";

function useMinta() {
  const { program, reload } = useProgram();
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const asked = !!program?.access.askedAt && Date.now() - +new Date(program.access.askedAt) < 7 * 86_400_000;
  async function minta() {
    setBusy(true); setErr("");
    try { await api("/api/program/extend", { method: "POST", silent: true }); await reload(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return { asked, busy, err, minta, inst: program?.institution?.name ?? "institusi Anda" };
}
const MILIK = (
  <section className="flex flex-col gap-1"><h2 className="ei-h2">Tetap bisa dibuka</h2>
    <ul><Baris judul="Hasil tes" teks="Skor, pembahasan, dan laporan PDF Anda." href="/results" aksi="Buka" /><Baris judul="Sertifikat" teks="Unduh dan bagikan kapan saja." href="/certificates" aksi="Buka" /><Baris judul="Profil" teks="Data diri dan pengaturan akun." href="/profile" aksi="Buka" /><Baris judul="Bantuan" teks="Jawaban singkat dan jalan ke admin." href="/help" aksi="Buka" /></ul>
  </section>
);

/** L-15: pengganti Beranda, Tes saya, Latihan, dan AI Counselor setelah masa akses berakhir. */
export function AksesBerakhir() {
  const { program: p } = useProgram();
  const m = useMinta();
  if (!p) return <Memuat />;
  return (
    <>
      <Judul t="Akses" s={`Halo, ${p.firstName || "peserta"}.`} />
      <Hero as="h2" tag="Akses berakhir" title={p.access.endsAt ? `Masa akses Anda berakhir ${tglId(p.access.endsAt)}` : "Masa akses Anda sudah berakhir"}
        text={m.asked ? `Permintaan perpanjangan Anda sudah dikirim ke ${m.inst}. Kabarnya akan masuk ke email Anda.` : `Akses diberikan oleh ${m.inst}. Minta perpanjangan untuk membuka lagi tes, latihan, dan AI Counselor.`}>
        {!m.asked && <Actions><button className="ei-btn-gold" onClick={m.minta} disabled={m.busy}>{m.busy ? "Mengirim…" : "Minta perpanjangan"}</button></Actions>}
        {m.asked && <p role="status" className="font-semibold text-ei-gold-light">Permintaan terkirim</p>}
      </Hero>
      <Salah teks={m.err} />
      <p className="ei-cream text-base">Progres belajar Anda tidak dihapus. Begitu akses dibuka lagi, Anda melanjutkan dari tempat terakhir.</p>
      {MILIK}
    </>
  );
}

/** Halaman Akses selagi masih aktif: tanggal, sisa hari, dan permintaan perpanjangan. */
export function AksesAktif() {
  const { program: p } = useProgram();
  const m = useMinta();
  if (!p) return <Memuat />;
  const akhir = p.access.endsAt;
  return (
    <>
      <Judul t="Akses" s={`Akses Anda diberikan oleh ${m.inst}.`} />
      <Hero tag="Aktif" title={akhir ? `Aktif sampai ${tglId(akhir)}` : "Akses Anda aktif tanpa batas tanggal"} text={akhir ? `${teksSisa(sisaHari(akhir)).replace(/^./, (c) => c.toUpperCase())}. ${m.asked ? "Permintaan perpanjangan Anda sudah dikirim. Kabarnya akan masuk ke email Anda." : "Perlu waktu lebih lama? Kirim permintaan perpanjangan dari sini."}` : undefined}>
        {akhir && !m.asked && <Actions><button className="ei-btn-gold" onClick={m.minta} disabled={m.busy}>{m.busy ? "Mengirim…" : "Minta perpanjangan"}</button></Actions>}
      </Hero>
      <Salah teks={m.err} />
      <p className="ei-sub">Setelah masa akses berakhir, hasil tes, sertifikat, profil, dan bantuan tetap terbuka. Progres belajar Anda tidak dihapus.</p>
    </>
  );
}
