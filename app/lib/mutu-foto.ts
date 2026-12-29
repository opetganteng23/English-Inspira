// Perkiraan mutu foto di perangkat peserta (L-13): terang, pantulan cahaya, dan ketajaman. Bukan pengenalan teks atau wajah;
// tidak ada data yang dikirim ke layanan lain, dan keputusan akhir tetap pada petugas.
export type Mutu = "baik" | "gelap" | "silau" | "buram";

export function nilaiFoto(px: Uint8ClampedArray, w: number, h: number, dokumen: boolean): Mutu {
  const n = w * h, g = new Float32Array(n);
  let jumlah = 0, putih = 0;
  for (let i = 0; i < n; i++) { const v = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; g[i] = v; jumlah += v; if (v >= 252) putih++; }
  if (jumlah / n < 40) return "gelap";
  if (dokumen && putih / n > 0.25) return "silau";
  let s = 0, s2 = 0, m = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; s2 += l * l; m++; }
  return s2 / m - (s / m) ** 2 < (dokumen ? 60 : 6) ? "buram" : "baik";
}
