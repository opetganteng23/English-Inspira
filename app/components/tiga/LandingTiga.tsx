"use client";

import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/LandingFx";
import { Model, useGerak, type NamaModel } from "./Tiga";

/** Cara kerja sebagai menara: tiap lapis satu langkah, lapis yang dijelaskan menyala dan lapis di atasnya terangkat. Maju sendiri sampai pengunjung memilih. */
export function MenaraLangkah({ steps }: { steps: { t: string; d: string }[] }) {
  const [i, setI] = useState(0), [auto, setAuto] = useState(true), [gerak] = useGerak(), ref = useRef<HTMLDivElement>(null), lihat = useRef(false);
  useEffect(() => {
    if (!auto || !gerak || !ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => { lihat.current = e.isIntersecting; }, { threshold: 0.35 });
    io.observe(ref.current);
    const iv = setInterval(() => { if (lihat.current && !document.hidden) setI((x) => (x + 1) % steps.length); }, 4200);
    return () => { io.disconnect(); clearInterval(iv); };
  }, [auto, gerak, steps.length]);
  return (
    <div ref={ref} data-hover className="on-dark panggung grid overflow-hidden rounded-3xl text-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <Model model="menara" lapis="langkah,grafik,figur,puncak" aktif={i} className="h-[320px] w-full sm:h-[420px] lg:h-[540px]" />
      <ol className="flex flex-col justify-center gap-2 p-5 pt-0 sm:p-8 lg:py-10 lg:pl-0 lg:pr-10">
        {steps.map((s, n) => (
          <li key={s.t}>
            <button type="button" aria-expanded={i === n} aria-controls={`langkah-${n}`} onClick={() => { setAuto(false); setI(n); }} className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors duration-300 ${i === n ? "bg-white/15" : "hover:bg-white/10"}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold transition-colors duration-300 ${i === n ? "bg-[#FF921C] text-navy" : "bg-white/15 text-white"}`}>{n + 1}</span>
              <span className="text-lg font-semibold sm:text-xl">{s.t}</span>
            </button>
            <div id={`langkah-${n}`} className={`grid transition-[grid-template-rows,opacity] duration-500 motion-reduce:transition-none ${i === n ? "!grid-rows-[1fr] opacity-100" : "invisible !grid-rows-[0fr] opacity-0"}`}><p className="overflow-hidden pl-[72px] pr-4 text-[15px] leading-relaxed text-[#D5E3F0]">{s.d}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Kartu dengan pulau 3D di atasnya. */
export function KartuPulau({ model, children, delay = 0, tinggi = "h-[170px]", className = "" }: { model: NamaModel; children: React.ReactNode; delay?: number; tinggi?: string; className?: string }) {
  return (
    <Reveal delay={delay} className="h-full"><div data-hover className={`kartu-3d flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
      <Model model={model} className={`w-full bg-gradient-to-b from-[#BBDCF4] to-[#E4EEF8] ${tinggi}`} />
      <div className="flex flex-1 flex-col gap-2.5 p-6">{children}</div>
    </div></Reveal>
  );
}

const BAGIAN: { model: NamaModel; t: string; q: string; m: number; d: string }[] = [
  { model: "headphone", t: "Listening", q: "50 questions", m: 35, d: "You hear short conversations and talks once, then choose the answer. It shows how well you catch the main point and the details." },
  { model: "dokumen", t: "Structure & Written Expression", q: "40 questions", m: 25, d: "You complete sentences and find the part that is wrong. It shows which grammar patterns you already control." },
  { model: "buku", t: "Reading", q: "50 questions", m: 55, d: "You read passages and answer questions about them. It shows how you find ideas, details, and word meanings under time." },
];
/** Tiga bagian tes dalam wujud 3D, dengan batang waktu yang terisi saat terlihat. */
export function TigaBagian() {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {BAGIAN.map((b, i) => (
        <KartuPulau key={b.t} model={b.model} delay={i * 110} tinggi="h-[230px]">
          <h3 className="font-display text-xl font-extrabold text-navy">{b.t}</h3>
          <p className="text-[15px] leading-relaxed text-ink-soft">{b.d}</p>
          <div className="mt-auto flex flex-col gap-2 pt-3">
            <p className="flex justify-between text-sm font-semibold text-navy"><span>{b.q}</span><span>{b.m === 35 ? "about " : ""}{b.m} min</span></p>
            <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-[#DAE6F1]"><div className="isi-waktu h-full rounded-full bg-[#FF921C]" style={{ width: `${(b.m / 55) * 100}%` }} /></div>
          </div>
        </KartuPulau>
      ))}
    </div>
  );
}
