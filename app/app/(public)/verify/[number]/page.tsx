import type { Metadata } from "next";
import Link from "next/link";
import { cekSertifikat } from "@/lib/verifikasi";
import { tglId } from "@/lib/tanggal";

export const dynamic = "force-dynamic";
type P = { params: { number: string } };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await cekSertifikat(params.number);
  const title = c?.resmi ? `Sertifikat EPTA ${c.nama}${c.skor ? `, skor ${c.skor}` : ""}` : c ? "Laporan hasil simulasi EPTA" : "Periksa sertifikat EPTA";
  const description = c?.resmi ? `Tes resmi EPTA, ${tglId(c.tanggal)}. Keasliannya bisa diperiksa di halaman ini.` : "Periksa keaslian dokumen dari English Inspira AI.";
  return { title: `${title} | English Inspira AI`, description, robots: { index: false }, openGraph: { title, description, siteName: "English Inspira AI", locale: "id_ID", type: "article" }, twitter: { card: "summary_large_image", title, description }, ...(process.env.APP_URL ? { metadataBase: new URL(process.env.APP_URL) } : {}) };
}

/** Halaman yang dilihat kampus atau perekrut, tanpa akun (L-14). */
export default async function Verifikasi({ params }: P) {
  const c = await cekSertifikat(params.number);
  const isi: [string, string][] = c ? [["Nama", c.nama], ["Tes", c.resmi ? "Tes resmi EPTA" : "Simulasi EPTA"], ...(c.skor ? [[c.resmi ? "Skor" : "Perkiraan skor", String(c.skor)] as [string, string]] : []), ["Tanggal tes", tglId(c.tanggal)], ...(c.berlaku ? [["Berlaku sampai", `${tglId(c.berlaku)}${c.habis ? " (sudah lewat)" : ""}`] as [string, string]] : []), ...(c.penerbit ? [["Penerbit", c.penerbit] as [string, string]] : []), [c.resmi ? "No. sertifikat" : "No. laporan", c.nomor]] : [];
  return (
    <main lang="id" className="min-h-dvh bg-white text-ei-navy">
      <div className="mx-auto flex max-w-[720px] flex-col gap-7 px-4 py-10 sm:px-6 sm:py-16">
        <p className="font-display text-lg font-bold">English Inspira AI</p>
        <div className="flex items-center gap-5">
          <span aria-hidden className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${c ? "bg-ei-gold" : "bg-ei-danger-tint text-ei-danger"}`}>{c ? <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4.5 4.5L19 7" /></svg> : <b className="text-3xl">!</b>}</span>
          <div><h1 className="ei-h1">{c ? (c.resmi ? "Sertifikat ini asli" : "Laporan ini asli") : "Sertifikat tidak ditemukan"}</h1><p className="ei-sub">{c?.habis ? "Datanya cocok dengan catatan kami, tetapi masa berlakunya sudah habis." : c ? "Datanya cocok dengan catatan kami." : `Nomor ${params.number.slice(0, 40)} tidak ada di catatan kami.`}</p></div>
        </div>
        {c ? <>
          <dl className="border-t border-ei-border">{isi.map(([k, v]) => <div key={k} className="grid grid-cols-[130px_1fr] gap-3 border-b border-ei-border py-3.5 sm:grid-cols-[170px_1fr]"><dt className="text-ei-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
          <p>{c.resmi ? "Cocokkan nama dan nomor ini dengan sertifikat yang Anda terima. Jika berbeda, sertifikat itu tidak sah." : "Ini laporan latihan dari simulasi, bukan sertifikat resmi. Skornya perkiraan, dan namanya disamarkan demi privasi."}</p>
        </> : <p>Periksa lagi nomornya, atau pindai ulang kode QR di sertifikat. Bila tetap tidak ditemukan, hubungi penerbitnya lewat <Link href="/support" className="font-semibold text-ei-blue underline">formulir bantuan</Link>.</p>}
      </div>
    </main>
  );
}
