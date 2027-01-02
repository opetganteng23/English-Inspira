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
/** L-15 (Gambar 5.30): pengganti Beranda, Tes saya, Latihan, dan AI Counselor setelah masa akses berakhir. */
export function AksesBerakhir() {
  const { program: p } = useProgram();
  const m = useMinta();
  if (!p) return <Memuat />;
  return (
    <>
      <Judul model="toga" t="Akses Anda" />
      <Hero at={Math.max(0, p.stage - 1)} tag="Berakhir" title="Akses Anda sudah berakhir"
        text={m.asked ? `Permintaan perpanjangan sudah dikirim ke ${m.inst}. Kabarnya akan masuk ke email Anda.` : `Akses dari ${m.inst} berakhir${p.access.endsAt ? ` pada ${tglId(p.access.endsAt)}` : ""}. Minta perpanjangan untuk melanjutkan belajar.`}>
        {m.asked ? <p role="status" className="font-semibold text-ei-gold-light">Permintaan terkirim ✓</p> : <Actions><button className="ei-btn-gold" onClick={m.minta} disabled={m.busy}>{m.busy ? "Mengirim…" : "Minta perpanjangan"}</button></Actions>}
      </Hero>
      <Salah teks={m.err} />
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="flex flex-col gap-1"><h2 className="ei-h2">Masih bisa Anda buka</h2>
          <ul><Baris judul="Hasil tes" teks="Skor dan analisis Anda" href="/results" aksi="Buka" /><Baris judul="Sertifikat" teks={p.certificate ? `Nomor ${p.certificate.number}` : "Belum terbit"} href="/certificates" aksi="Buka" /><Baris judul="Profil" teks="Data dan keamanan akun" href="/profile" aksi="Buka" /></ul>
        </section>
        <section className="ei-cream flex flex-col gap-3 self-start"><h2 className="ei-h3">Terkunci sampai diperpanjang</h2>
          <ul className="list-disc space-y-1.5 pl-5"><li>Latihan dan simulasi</li><li>AI Counselor</li><li>Permintaan jadwal tes</li></ul>
          <p>Progres Anda tidak dihapus. Setelah diperpanjang, Anda melanjutkan dari titik yang sama.</p>
        </section>
      </div>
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
      <Judul model="toga" t="Akses Anda" s={`Akses Anda diberikan oleh ${m.inst}.`} />
      <Hero at={Math.max(0, p.stage - 1)} tag="Aktif" title={akhir ? `Aktif sampai ${tglId(akhir)}` : "Akses Anda aktif tanpa batas tanggal"} text={akhir ? `${teksSisa(sisaHari(akhir)).replace(/^./, (c) => c.toUpperCase())}. ${m.asked ? "Permintaan perpanjangan Anda sudah dikirim. Kabarnya akan masuk ke email Anda." : "Perlu waktu lebih lama? Kirim permintaan perpanjangan dari sini."}` : undefined}>
        {akhir && !m.asked && <Actions><button className="ei-btn-gold" onClick={m.minta} disabled={m.busy}>{m.busy ? "Mengirim…" : "Minta perpanjangan"}</button></Actions>}
      </Hero>
      <Salah teks={m.err} />
      <p className="ei-sub">Setelah masa akses berakhir, hasil tes, sertifikat, profil, dan bantuan tetap terbuka. Progres belajar Anda tidak dihapus.</p>
    </>
  );
}
