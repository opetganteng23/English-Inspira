"use client";

import Link from "next/link";
import { useState } from "react";
import { Model, type NamaModel } from "@/components/tiga/Tiga";
import type { ProgramJson } from "@/lib/program";

/** Empat tahap (Gambar 3.2). Tiap tahap bisa dipilih untuk membaca syarat atau hasilnya; tahap terkunci selalu menyebut syaratnya. */
export function Perjalanan({ p }: { p: ProgramJson }) {
  const s = p.simulation, o = p.official, t = p.target;
  const tahap: { nama: string; ket: string; teks: string; link?: [string, string] }[] = [
    { nama: "Tes awal", ket: p.status === "done" ? "Selesai" : p.status === "review" ? "Menunggu hasil" : "Sekarang", teks: p.status === "done" ? (p.result ? "Tes awal sudah menentukan level dan rencana belajar Anda." : "Hasil Anda sudah dicatat.") : "Tes awal menentukan level dan rencana belajar Anda.", ...(p.status === "done" ? { link: ["/results", "Lihat hasil"] as [string, string] } : {}) },
    { nama: "Belajar", ket: p.status !== "done" ? "Terkunci" : p.stage === 2 ? "Sekarang" : "Selesai", teks: p.status !== "done" ? "Terbuka setelah hasil tes awal keluar." : p.plan ? `${p.plan.done} dari ${p.plan.total} sesi minggu ini selesai. Setelah ${s.need} sesi, simulasi terbuka.` : "Enam sesi pendek dari topik yang paling Anda butuhkan.", ...(p.status === "done" ? { link: ["/latihan", "Buka Latihan"] as [string, string] } : {}) },
    { nama: "Simulasi", ket: !s.open ? "Terkunci" : p.stage === 3 ? "Sekarang" : "Selesai", teks: !s.open ? (p.status === "done" ? `Terbuka setelah ${s.left} sesi latihan lagi.` : `Terbuka setelah ${s.need} sesi latihan selesai.`) : s.last ? `Skor simulasi terakhir Anda ${s.last.score}. Skor di bawah target itu wajar; berlatih lagi, lalu ulangi.` : "Tes penuh untuk mengukur kesiapan Anda sebelum tes resmi.", ...(s.open ? { link: ["/simulasi", "Buka simulasi"] as [string, string] } : {}) },
    { nama: "Tes resmi", ket: o.status === "locked" ? "Terkunci" : o.status === "result" ? "Selesai" : p.stage === 4 ? "Sekarang" : o.label, teks: o.status === "locked" ? (!o.needsTarget ? "Terbuka setelah satu simulasi selesai." : t ? `Terbuka saat skor simulasi mencapai target ${t}.` : "Terbuka setelah Anda memilih target dan skor simulasi mencapainya.") : `Status: ${o.label}.`, ...(o.status !== "locked" ? { link: ["/itp", "Buka Tes resmi"] as [string, string] } : {}) },
  ];
  const MODEL: NamaModel[] = ["laptop", "buku", "target", "medali"];
  const [i, setI] = useState<number | null>(null);
  const pilih = i ?? p.stage - 1, k = tahap[pilih];
  return (
    <section className="flex flex-col gap-4">
      <h2 className="ei-h2">Perjalanan Anda</h2>
      <ol className="!grid !grid-cols-2 gap-1.5 min-[350px]:!grid-cols-4 sm:gap-2">
        {tahap.map((x, n) => {
          const kini = n === p.stage - 1, selesai = x.ket === "Selesai";
          return <li key={x.nama}><button type="button" aria-pressed={pilih === n} aria-current={kini ? "step" : undefined} onClick={() => setI(n)} data-hover className={`flex min-h-[80px] w-full flex-col items-center justify-center rounded-2xl border-2 px-1 pb-3 pt-1 text-ei-navy transition-transform duration-300 hover:-translate-y-1 motion-reduce:transform-none ${kini ? "border-ei-navy bg-ei-gold" : selesai ? "border-ei-blue bg-ei-pale" : "border-ei-border bg-white"} ${pilih === n && !kini ? "!border-ei-navy" : ""}`}><Model kecil model={MODEL[n]} className="h-[64px] w-full sm:h-[92px]" /><b className="text-[15px] font-semibold leading-tight sm:text-base">{x.nama}</b><span className="text-[13px] sm:text-sm">{selesai && <span aria-hidden>✓ </span>}{x.ket}</span></button></li>;
        })}
      </ol>
      <p aria-live="polite" className="ei-sub">{k.teks}{k.link && <> <Link href={k.link[0]} className="font-semibold text-ei-blue underline">{k.link[1]}</Link></>}</p>
    </section>
  );
}
