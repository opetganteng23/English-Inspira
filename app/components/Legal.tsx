import { PublicHeader, PublicFooter } from "./PublicShell";
import { publicInfo } from "@/lib/public-info";

/** Kerangka halaman hukum. Isi adalah DRAF operasional yang wajib ditinjau konsultan hukum sebelum rilis publik. */
export async function Legal({ title, children, inggris }: { title: string; children: React.ReactNode; inggris: React.ReactNode }) {
  const info = await publicInfo();
  return (
    <>
      <PublicHeader />
      <main lang="id" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="rounded-lg bg-accent-tint p-3 text-sm text-accent-dark"><b>Draf.</b> Dokumen ini belum ditinjau konsultan hukum. Jangan diterbitkan sebagai ketentuan akhir.</p>
        <h1 className="page-title mt-6">{title}</h1>
        <div className="prose-ei mt-6 text-base">{children}</div>
        <details lang="en" className="mt-8 border-t border-line pt-4"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-brand">English version</summary><div className="prose-ei mt-4 text-base">{inggris}</div></details>
        <p className="mt-8 text-sm text-ink-soft">Ada pertanyaan? {info.supportEmail ? <a className="text-brand" href={`mailto:${info.supportEmail}`}>{info.supportEmail}</a> : "Hubungi admin lewat Bantuan."}</p>
      </main>
      <PublicFooter email={info.supportEmail} whatsapp={info.supportWhatsapp} />
    </>
  );
}
