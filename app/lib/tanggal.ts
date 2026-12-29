// Tanggal dan waktu untuk peserta: bahasa Indonesia, zona WIB. Halaman admin tetap memakai `tgl`/`fmtWib` berbahasa Inggris.
const TZ = "Asia/Jakarta";
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
type T = Date | string | number;

/** Bagian-bagian waktu menurut WIB, tidak bergantung zona perangkat. WIB = UTC+7 tanpa waktu musim panas. */
const wib = (d: T) => { const x = new Date(+new Date(d) + 7 * 3_600_000); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), w: x.getUTCDay(), h: x.getUTCHours(), min: x.getUTCMinutes() }; };
const two = (n: number) => String(n).padStart(2, "0");
/** Nomor hari menurut WIB: selisihnya = beda hari kalender. */
export const hariKe = (d: T) => Math.floor((+new Date(d) + 7 * 3_600_000) / 86_400_000);

export const tglId = (d: T) => { const x = wib(d); return `${x.d} ${BLN[x.m]} ${x.y}`; };
export const tglHari = (d: T) => `${HARI[wib(d).w]}, ${tglId(d)}`;
export const jamId = (d: T) => { const x = wib(d); return `${two(x.h)}.${two(x.min)} WIB`; };
export const tglJam = (d: T) => `${tglHari(d)}, ${jamId(d)}`;

/** "malam ini", "hari ini", "besok", atau nama hari dan tanggalnya. */
export function kapan(d: T, now: T = Date.now()) {
  const beda = hariKe(d) - hariKe(now), h = wib(d).h;
  if (beda === 0) return h >= 18 ? "malam ini" : "hari ini";
  if (beda === 1) return "besok";
  return tglHari(d);
}
/** Sisa hari kalender (WIB); 0 = berakhir hari ini. */
export const sisaHari = (d: T, now: T = Date.now()) => Math.max(0, hariKe(d) - hariKe(now));
export const teksSisa = (n: number) => (n <= 0 ? "berakhir hari ini" : `${n} hari lagi`);

/** Hitung mundur jj:mm:dd; lewat dari 48 jam ditulis dalam hari agar tetap mudah dibaca. */
export function hitungMundur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 48 * 3600) return `${Math.floor(s / 86_400)} hari`;
  return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}
export { TZ };
