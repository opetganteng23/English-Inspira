// Status program peserta (buku handoff Tabel 3.2): satu nilai yang mengendalikan Beranda, Tes saya, Hasil tes, Latihan, Counselor, dan Bantuan.
// Berkas ini murni (tanpa database) supaya aturannya bisa diuji; datanya dikumpulkan lib/program.
export type ProgramStatus = "new" | "waiting" | "ready" | "review" | "done";
export const LABEL_STATUS: Record<ProgramStatus, string> = { new: "Menunggu jadwal", waiting: "Terjadwal", ready: "Siap dimulai", review: "Menunggu hasil", done: "Selesai" };

export type Facts = {
  /** Tes awal sudah dikirim tetapi hasilnya belum diumumkan. */
  pending: boolean;
  /** Tes awal periode ini sudah ada hasilnya. */
  placed: boolean;
  inProgress: boolean;
  /** Tidak ada periode program yang aktif. */
  blocked: boolean;
  seat: "none" | "upcoming" | "open" | "closed";
};
export type Derived = { status: ProgramStatus; paused: boolean; missed: boolean; periodClosed: boolean };

export function deriveStatus(f: Facts): Derived {
  const base = { paused: false, missed: false, periodClosed: f.blocked };
  if (f.pending) return { ...base, status: "review" };
  if (f.placed) return { ...base, status: "done" };
  if (f.inProgress) return { ...base, status: "ready", paused: true };
  if (f.blocked) return { ...base, status: "new" };
  if (f.seat === "open") return { ...base, status: "ready" };
  if (f.seat === "upcoming") return { ...base, status: "waiting" };
  return { ...base, status: "new", missed: f.seat === "closed" };
}

/** Tahap perjalanan 1-4 (Gambar 3.2). */
export function stageOf(x: { status: ProgramStatus; simOpen: boolean; official: string }): 1 | 2 | 3 | 4 {
  if (x.status !== "done") return 1;
  if (x.official !== "locked") return 4;
  return x.simOpen ? 3 : 2;
}

/** Jarak ke target; null bila target belum dipilih atau skor belum ada. */
export const gapTo = (score: number | null | undefined, target: number | null | undefined) => (score == null || !target ? null : Math.max(0, target - score));
