import type { Bagian } from "@/lib/istilah";
import { namaBagian, teksTarget } from "@/lib/istilah";

export type Titik = { id: string; label: string; score: number };
/** Beri nama tiap hasil: Tes awal, Simulasi 1, Simulasi 2, dan seterusnya. */
export function namaiHasil<T extends { id: string; kind: string; score: number }>(h: T[]): (T & Titik)[] {
  let s = 0;
  return h.map((x) => ({ ...x, label: x.kind === "sim" ? `Simulasi ${++s}` : "Tes awal" }));
}

/** Progres skor: titik biru, titik terakhir emas, garis target putus-putus. Angkanya selalu tertulis, juga sebagai daftar untuk pembaca layar. */
export function GrafikSkor({ titik, target }: { titik: Titik[]; target: number | null }) {
  const a = titik.slice(-6), W = 540, H = 250, kiri = 40, kanan = 92, atas = 34, bawah = 38;
  const nilai = [...a.map((t) => t.score), ...(target ? [target] : [])];
  const min = Math.max(310, Math.min(...nilai) - 40), max = Math.min(677, Math.max(...nilai) + 30);
  const x = (i: number) => (a.length === 1 ? kiri : kiri + (i * (W - kiri - kanan)) / (a.length - 1)), y = (v: number) => atas + (1 - (v - min) / Math.max(1, max - min)) * (H - atas - bawah);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
        <line x1="0" x2={W} y1={H - bawah + 6} y2={H - bawah + 6} stroke="var(--color-border)" />
        {target && <><line x1="0" x2={W - kanan + 14} y1={y(target)} y2={y(target)} stroke="var(--color-navy)" strokeWidth="1.5" strokeDasharray="4 4" /><text x={W} y={y(target) + 5} textAnchor="end" fontSize="14" fontWeight="600" fill="var(--color-muted)">Target {teksTarget(target)}</text></>}
        <polyline points={a.map((t, i) => `${x(i)},${y(t.score)}`).join(" ")} fill="none" stroke="var(--color-blue)" strokeWidth="2" />
        {a.map((t, i) => { const akhir = i === a.length - 1, dekat = target != null && t.score < target && y(t.score) - y(target) < 34; /* angka di bawah titik bila di atasnya menimpa garis target */ return <g key={t.id}><circle cx={x(i)} cy={y(t.score)} r="8" fill={akhir ? "var(--color-gold)" : "var(--color-blue)"} stroke="#fff" strokeWidth="2" /><text x={x(i)} y={y(t.score) + (dekat ? 27 : -15)} textAnchor="middle" fontSize={akhir ? 18 : 15} fontWeight="700" fill="var(--color-navy)" stroke="#fff" strokeWidth="4" paintOrder="stroke">{t.score}</text><text x={x(i)} y={H - 10} textAnchor="middle" fontSize="13" fill="var(--color-muted)">{a.length > 4 ? t.label.replace("Simulasi", "Sim.") : t.label}</text></g>; })}
      </svg>
      <figcaption className="sr-only">{a.map((t) => `${t.label} ${t.score}`).join(", ")}{target ? `. Target ${target}` : ""}</figcaption>
    </figure>
  );
}

export const Bar = ({ nilai, dari, aksen }: { nilai: number; dari: number; aksen?: boolean }) => <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-ei-track"><div className={`h-full rounded-full ${aksen ? "bg-ei-accent" : "bg-ei-blue"}`} style={{ width: `${dari ? Math.round((nilai / dari) * 100) : 0}%` }} /></div>;

type S = { section: Bagian; raw: number; total: number; scaled: number };
/** Per bagian dengan selisih dari hasil pembanding. */
export function PerBagian({ sections, awal, dasar = "tes awal", fokus }: { sections: S[]; awal?: S[] | null; dasar?: string; fokus?: Bagian | null }) {
  return (
    <ul>{sections.map((s) => {
      const b = awal?.find((x) => x.section === s.section && x.total === s.total), d = b ? s.raw - b.raw : null;
      const ket = [d != null ? (d === 0 ? `Sama dengan ${dasar}` : `${d > 0 ? "+" : "−"}${Math.abs(d)} dari ${dasar}`) : "", fokus === s.section ? "fokus berikutnya" : ""].filter(Boolean).join(" · ");
      return <li key={s.section} className="flex flex-col gap-2 border-b border-ei-border py-3.5 first:pt-0"><div className="flex justify-between gap-3"><b className="font-semibold">{namaBagian(s.section)}</b><span className="ei-num">{s.raw} dari {s.total} benar</span></div><Bar nilai={s.raw} dari={s.total} />{ket && <p className="ei-small first-letter:uppercase">{ket}</p>}</li>;
    })}</ul>
  );
}
