// Grafik SVG ringan: responsif lewat viewBox, aksesibel lewat <title>/aria-label. Warna dari token merek.

export function LineChart({ points, target, min = 310, max = 677, label = "Score progress" }: { points: { label: string; value: number }[]; target?: number | null; min?: number; max?: number; label?: string }) {
  const W = 600, H = 228, P = { l: 40, r: 16, t: 24, b: 34 }, M = 38; // M: jarak titik pertama dan terakhir dari tepi, supaya tulisannya muat
  if (!points.length) return <p className="py-8 text-center text-sm text-ink-soft">No test results yet.</p>;
  const lo = Math.min(min, ...points.map((p) => p.value), target ?? min), hi = Math.max(max, ...points.map((p) => p.value), target ?? max);
  const x = (i: number) => points.length === 1 ? (P.l + W - P.r) / 2 : P.l + M + (i * (W - P.l - P.r - 2 * M)) / (points.length - 1);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const tiap = Math.ceil(points.length / 6), akhir = points[points.length - 1].value; // banyak tes: nama ditulis selang-seling
  const bawah = !!target && akhir >= target && y(target) - y(akhir) < 26; // skor terakhir tepat di atas garis target: tulisan target pindah ke bawah garis
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}${target ? `, target ${target}` : ""}`} className="h-auto w-full">
      {ticks.map((t) => (<g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#DCE3ED" /><text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#4B5A70">{t}</text></g>))}
      {target ? (<g><line x1={P.l} x2={W - P.r} y1={y(target)} y2={y(target)} stroke="#D9A02F" strokeDasharray="5 4" strokeWidth="1.5" /><text x={W - P.r} y={y(target) + (bawah ? 14 : -5)} textAnchor="end" fontSize="11" fontWeight="600" fill="#8A5A00">Target {target}</text></g>) : null}
      <path d={path} fill="none" stroke="#0F5596" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (<g key={i}><circle cx={x(i)} cy={y(p.value)} r="5" fill="#0F5596" stroke="#fff" strokeWidth="2"><title>{`${p.label}: ${p.value}`}</title></circle><text x={x(i)} y={y(p.value) - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B2F55">{p.value}</text>{(points.length - 1 - i) % tiap === 0 && <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="10.5" fill="#4B5A70">{p.label.length > 14 ? p.label.slice(0, 13).trimEnd() + "…" : p.label}</text>}</g>))}
    </svg>
  );
}

/** Batang horizontal berlabel. `max` default = nilai terbesar. */
export function HBars({ rows, max, unit = "", color = "#0F5596" }: { rows: { label: string; value: number; sub?: string }[]; max?: number; unit?: string; color?: string }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-soft">No data yet.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium text-navy">{r.label}</span><span className="shrink-0 font-semibold text-navy">{r.value.toLocaleString("en-GB")}{unit}{r.sub ? <span className="ml-1 font-normal text-ink-soft">{r.sub}</span> : null}</span></div>
          <div className="h-2.5 rounded-full bg-canvas" role="presentation"><div className="h-2.5 rounded-full" style={{ width: `${Math.max(2, (r.value / m) * 100)}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "ok" | "warn" }) {
  return (
    <div className="card !p-4">
      <p className="text-xs font-semibold tracking-wide text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-navy sm:text-3xl">{value}</p>
      {sub != null && <p className={`mt-1 text-sm ${tone === "ok" ? "text-success" : tone === "warn" ? "text-accent-dark" : "text-ink-soft"}`}>{sub}</p>}
    </div>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) { return <p className="py-6 text-ink-soft" role="status">{text}</p>; }
export function ErrorNote({ text }: { text: string }) { return text ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{text}</p> : null; }
export function Empty({ children }: { children: React.ReactNode }) { return <div className="card py-10 text-center text-ink-soft">{children}</div>; }

/** Donat proporsi. Segmen bernilai 0 tidak digambar; tengah menampilkan total. */
export function Donut({ parts, centerLabel, kosong = "No data yet." }: { parts: { label: string; value: number; color: string }[]; centerLabel?: string; kosong?: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  if (!total) return <p className="py-6 text-center text-sm text-ink-soft">{kosong}</p>;
  return (
    <svg viewBox="0 0 140 140" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")} className="h-40 w-40 shrink-0">
      <g transform="rotate(-90 70 70)">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#EEF2F7" strokeWidth="18" />
        {parts.filter((p) => p.value > 0).map((p) => { const len = (p.value / total) * C; const el = <circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off}><title>{`${p.label}: ${p.value}`}</title></circle>; off += len; return el; })}
      </g>
      <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0B2F55">{total}</text>
      <text x="70" y="85" textAnchor="middle" fontSize="10" fill="#4B5A70">{centerLabel ?? "questions"}</text>
    </svg>
  );
}

/** Batang bertumpuk benar/salah/kosong per section (agregat; tidak menampilkan hasil per soal). */
export function OutcomeBars({ rows, teks = ["correct", "wrong", "blank"] }: { rows: { label: string; correct: number; wrong: number; blank: number }[]; teks?: [benar: string, salah: string, kosong: string] }) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => {
        const t = Math.max(1, r.correct + r.wrong + r.blank);
        return (
          <div key={r.label}>
            <p className="mb-1 flex justify-between text-xs"><span className="font-semibold text-navy">{r.label}</span><span className="text-ink-soft">{r.correct} {teks[0]} · {r.wrong} {teks[1]} · {r.blank} {teks[2]}</span></p>
            <div className="flex h-3 overflow-hidden rounded-full bg-canvas" role="img" aria-label={`${r.label}: ${r.correct} ${teks[0]}, ${r.wrong} ${teks[1]}, ${r.blank} ${teks[2]}`}>
              <span style={{ width: `${(r.correct / t) * 100}%`, background: "#1E8E5A" }} /><span style={{ width: `${(r.wrong / t) * 100}%`, background: "#C0392B" }} /><span style={{ width: `${(r.blank / t) * 100}%`, background: "#9AA8BC" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const TEKS_CEPAT = { judul: "Speed versus accuracy", detik: "seconds", persen: "percent", sumbu: "Average seconds per question (slower to the right)", sudut: ["fast, accurate", "slow, accurate", "fast, often wrong", "slow, often wrong"], rinci: (s: number, a: number, n: number) => `${s}s average, ${a}% correct, ${n} questions` };
/** Kecepatan vs akurasi: sumbu X = rata-rata detik per soal, sumbu Y = akurasi. Garis bantu: median waktu dan 70%. */
export function SpeedScatter({ points, teks = TEKS_CEPAT }: { points: { label: string; avgSec: number; accuracy: number; n: number; kind: string }[]; teks?: typeof TEKS_CEPAT }) {
  const W = 600, H = 284, P = { l: 44, r: 16, t: 34, b: 48 };
  if (!points.length) return null;
  const maxX = Math.max(10, ...points.map((p) => p.avgSec)) * 1.1;
  const x = (v: number) => P.l + (v / maxX) * (W - P.l - P.r), y = (v: number) => P.t + (1 - v / 100) * (H - P.t - P.b);
  // Titik yang bertumpuk digeser ke samping supaya setiap nomor terbaca.
  const letak: { x: number; y: number }[] = [];
  for (const p of points) {
    const cy = y(p.accuracy), x0 = x(p.avgSec); let cx = x0;
    for (let k = 1; k < 20 && letak.some((q) => Math.hypot(q.x - cx, q.y - cy) < 19); k++) { const c = x0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 20; if (c > P.l + 10 && c < W - P.r - 8) cx = c; }
    letak.push({ x: cx, y: cy });
  }
  const color: Record<string, string> = { solid: "#1E8E5A", slow: "#D9A02F", rushed: "#E07B39", concept: "#C0392B" };
  const sorted = [...points].map((p) => p.avgSec).sort((a, b) => a - b), m = sorted.length >> 1, mid = sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${teks.judul}: ${points.map((p) => `${p.label} ${p.avgSec} ${teks.detik}, ${p.accuracy} ${teks.persen}`).join("; ")}`} className="h-auto w-full">
      {[0, 50, 100].map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#DCE3ED" /><text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#4B5A70">{t}%</text></g>)}
      <line x1={P.l} x2={W - P.r} y1={y(70)} y2={y(70)} stroke="#9AA8BC" strokeDasharray="4 4" />
      <line x1={x(mid)} x2={x(mid)} y1={P.t} y2={H - P.b} stroke="#9AA8BC" strokeDasharray="4 4" />
      {points.map((p, i) => <g key={p.label}><circle cx={letak[i].x} cy={letak[i].y} r="10" fill={color[p.kind] ?? "#0F5596"} fillOpacity=".9" stroke="#fff" strokeWidth="1.5"><title>{`${p.label}: ${teks.rinci(p.avgSec, p.accuracy, p.n)}`}</title></circle><text x={letak[i].x} y={letak[i].y + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" pointerEvents="none">{i + 1}</text></g>)}
      <text x={(P.l + W - P.r) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#4B5A70">{teks.sumbu}</text>
      <text x={P.l + 4} y={12} fontSize="10" fill="#4B5A70">{teks.sudut[0]}</text>
      <text x={W - P.r - 4} y={12} textAnchor="end" fontSize="10" fill="#4B5A70">{teks.sudut[1]}</text>
      <text x={P.l + 4} y={H - P.b + 18} fontSize="10" fill="#4B5A70">{teks.sudut[2]}</text>
      <text x={W - P.r - 4} y={H - P.b + 18} textAnchor="end" fontSize="10" fill="#4B5A70">{teks.sudut[3]}</text>
    </svg>
  );
}

/** Tiga batang per section: akurasi di awal, tengah, akhir. */
export function ThirdsBars({ rows, names = ["Start", "Middle", "End"], ket = ["accuracy", "percent"] }: { rows: { label: string; thirds: number[] }[]; names?: string[]; ket?: string[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {rows.map((r) => (
        <div key={r.label}>
          <p className="mb-1 text-xs font-semibold text-navy">{r.label}</p>
          <svg viewBox="0 -8 150 94" role="img" aria-label={`${r.label} ${ket[0]}: ${r.thirds.map((v, i) => `${names[i]} ${v} ${ket[1]}`).join(", ")}`} className="h-auto w-full">
            {r.thirds.map((v, i) => <g key={i}><rect x={10 + i * 46} y={65 - v * 0.55} width="34" height={Math.max(1, v * 0.55)} rx="3" fill="#0F5596"><title>{`${names[i]}: ${v}%`}</title></rect><text x={27 + i * 46} y={60 - v * 0.55} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0B2F55">{v}%</text><text x={27 + i * 46} y="80" textAnchor="middle" fontSize="9" fill="#4B5A70">{names[i]}</text></g>)}
          </svg>
        </div>
      ))}
    </div>
  );
}

/** Radar 3 sumbu (skala section 31-68): skor ini, tes sebelumnya (opsional), dan target level berikutnya (opsional). */
export function RadarChart({ axes, now, previous, target, min = 31, max = 68, teks = ["Score profile", "in each section"] }: { axes: string[]; now: number[]; previous?: number[] | null; target?: number | null; min?: number; max?: number; teks?: [judul: string, ket: string] }) {
  const W = 320, H = 222, cx = W / 2, cy = 130, R = 112;
  const ang = (i: number) => (-90 + (360 / axes.length) * i) * (Math.PI / 180);
  const pt = (i: number, v: number) => { const r = (Math.max(min, Math.min(max, v)) - min) / (max - min) * R; return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))] as const; };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");
  const rings = [40, 50, 60];
  const tgt = target != null ? axes.map(() => target) : null;
  return (
    <svg viewBox={`0 -8 ${W} ${H}`} role="img" aria-label={`${teks[0]}: ${axes.map((a, i) => `${a} ${now[i]}`).join(", ")}${target != null ? `, target ${target} ${teks[1]}` : ""}`} className="h-auto w-full min-w-[260px] max-w-[340px]">
      {rings.map((v) => <g key={v}><polygon points={poly(axes.map(() => v))} fill="none" stroke="#DCE3ED" /><text x={cx + 3} y={cy - ((v - min) / (max - min)) * R - 2} fontSize="9" fill="#4B5A70">{v}</text></g>)}
      {axes.map((a, i) => { const [x, y] = pt(i, max); return <g key={a}><line x1={cx} y1={cy} x2={x} y2={y} stroke="#DCE3ED" /><text x={x} y={y < cy ? y - 12 : y + 22} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0B2F55">{a} <tspan fontWeight="800">{now[i]}</tspan></text></g>; })}
      {tgt && <polygon points={poly(tgt)} fill="none" stroke="#D9A02F" strokeWidth="1.5" strokeDasharray="5 4" />}
      {previous && <polygon points={poly(previous)} fill="none" stroke="#9AA8BC" strokeWidth="1.5" />}
      <polygon points={poly(now)} fill="#0F5596" fillOpacity=".25" stroke="#0F5596" strokeWidth="2.5" strokeLinejoin="round" />
      {now.map((v, i) => { const [x, y] = pt(i, v); return <g key={i}><circle cx={x} cy={y} r="4" fill="#0F5596" stroke="#fff" strokeWidth="1.5"><title>{`${axes[i]}: ${v}`}</title></circle></g>; })}
    </svg>
  );
}
