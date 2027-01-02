import Image from "next/image";
import Link from "next/link";
import { Logo } from "./Logo";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo dark />
        <div className="flex items-center gap-2"><Link href="/sign-in" className="hidden min-h-[40px] items-center px-3 text-sm font-semibold text-navy hover:text-brand sm:inline-flex">Sign in</Link><Link href="/register" className="btn-solid !min-h-[40px] !px-4">Create account</Link></div>
      </div>
    </header>
  );
}

// Identitas perusahaan di footer. Email dan WhatsApp dari Settings menggantikan nilai ini bila diisi.
const SITUS = "https://inspiratekno.com";
const JELAJAHI: [string, string][] = [
  ["Tentang kami", `${SITUS}/tentangkami.html`],
  ["Inspira Teknologi", `${SITUS}/layananteknologi.html`],
  ["Inspira Innovation", `${SITUS}/layananinnovation.html`],
  ["Produk", `${SITUS}/produkkami.html`],
  ["Agenda", `${SITUS}/agenda.html`],
  ["Kontak", `${SITUS}/#kontak`],
];
const LUAR = { target: "_blank", rel: "noopener noreferrer" } as const;
const TAUT = "inline-flex min-h-[38px] items-center self-start text-white underline-offset-4 hover:underline";

/** Footer publik: satu rupa dengan situs Nusa Inspira Teknologi. */
export function PublicFooter({ email, whatsapp }: { email?: string; whatsapp?: string }) {
  const surel = email || "nusainspirateknologi@gmail.com", wa = whatsapp || "+62 851 1163 6633";
  return (
    <footer lang="id" className="on-dark bg-navy text-[15px] text-[#D5E3F0]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.9fr_1.1fr_1.5fr_1.4fr] lg:px-10">
        <div className="flex flex-col gap-5">
          <Image src="/brand/logo-nit-putih.png" alt="Nusa Inspira Teknologi, AILO incubated startup" width={520} height={176} className="h-12 w-auto self-start" />
          <p className="max-w-xs leading-relaxed">Membangun solusi melalui pendidikan, teknologi, dan inovasi yang relevan dan berdampak.</p>
        </div>
        <Kolom judul="Jelajahi">{JELAJAHI.map(([l, h]) => <a key={l} href={h} {...LUAR} className={TAUT}>{l}</a>)}</Kolom>
        <Kolom judul="Kantor">
          <address className="not-italic leading-relaxed">Gedung Bursa Efek Indonesia,<br />Tower 1, Level 3, Unit 304, SCBD<br />Jl. Jenderal Sudirman Kav. 52–53<br />Jakarta Selatan 12190</address>
          <a href="https://www.google.com/maps/search/?api=1&query=Gedung%20Bursa%20Efek%20Indonesia%2C%20Tower%201%2C%20Level%203%2C%20Unit%20304%2C%20SCBD" {...LUAR} className="mt-1 inline-flex min-h-[38px] items-center self-start text-white underline underline-offset-4">Buka di peta</a>
        </Kolom>
        <Kolom judul="Hubungi">
          <a href={`https://wa.me/${wa.replace(/\D/g, "").replace(/^0/, "62")}`} {...LUAR} className={TAUT}>WhatsApp {wa}</a>
          <a href={`mailto:${surel}`} className={`${TAUT} [overflow-wrap:anywhere]`}>{surel}</a>
          <a href="https://www.instagram.com/inspira.teknologi/" {...LUAR} className={TAUT}>Instagram</a>
        </Kolom>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 text-sm sm:px-6 lg:px-10">
          <p>© {new Date().getFullYear()} Nusa Inspira Teknologi</p>
          <nav aria-label="Legal" lang="en" className="flex flex-wrap gap-x-6"><Link href="/privacy" className={TAUT}>Privacy Policy</Link><Link href="/terms" className={TAUT}>Terms &amp; Conditions</Link></nav>
        </div>
      </div>
    </footer>
  );
}

function Kolom({ judul, children }: { judul: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-1"><h2 className="mb-1 font-semibold text-white">{judul}</h2>{children}</div>;
}
