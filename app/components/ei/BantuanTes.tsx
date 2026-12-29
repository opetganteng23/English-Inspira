"use client";

import { useEffect, useRef, useState } from "react";
import { FormAdmin } from "./Bantuan";

const JAWAB: [string, string][] = [
  ["Audio tidak terdengar", "Naikkan volume dan pasang ulang headset. Lalu tekan Ganti pemutar audio di kartu audio. Audio lanjut dari posisi terakhir."],
  ["Koneksi terputus", "Jangan tutup halaman. Jawaban Anda aman, dan waktu dijeda sampai tersambung lagi. Coba jaringan lain atau hotspot."],
  ["Salah menekan Lanjut", "Tes ini satu arah, jadi soal sebelumnya tidak bisa dibuka. Fokus ke soal yang sekarang."],
];
/** Panel Bantuan saat tes: di atas soal, tidak menutupinya. Waktu tetap berjalan. */
export function BantuanTes({ soal, koneksi, onTutup }: { soal: string; koneksi: string; onTutup: () => void }) {
  const [lapor, setLapor] = useState(false);
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus(); }, []);
  return (
    <section aria-label="Bantuan saat tes" className="max-h-[55dvh] shrink-0 overflow-y-auto border-b border-ei-border bg-ei-pale px-4 py-5 sm:px-8">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-4">
        <div className="flex items-start justify-between gap-4"><div><h2 ref={h} tabIndex={-1} className="ei-h3 outline-none">Bantuan saat tes</h2><p className="ei-small">Waktu tes tetap berjalan. Jawaban Anda tersimpan.</p></div><button type="button" className="ei-btn-line" onClick={onTutup}>Tutup</button></div>
        <div className="grid gap-5 md:grid-cols-3">{JAWAB.map(([t, x]) => <div key={t}><h3 className="font-semibold">{t}</h3><p className="text-[15px]">{x}</p></div>)}</div>
        {lapor ? <div className="max-w-[640px]"><FormAdmin kategori="during_test" ringkas catatan={`${soal}, koneksi ${koneksi}`} onBatal={() => setLapor(false)} /></div> : <button type="button" className="ei-btn-line self-start" onClick={() => setLapor(true)}>Laporkan ke admin</button>}
      </div>
    </section>
  );
}
