// Satu makna memakai satu kata (buku handoff Tabel 4.8). Pakai daftar ini di semua layar peserta; jangan menulis istilahnya ulang.
export const JENIS: Record<string, string> = { placement: "Tes awal", sim: "Simulasi", final: "Tes resmi", practice: "Latihan", quiz: "Kuis", section: "Tes per bagian", itp: "Tes resmi", pdf: "Hasil luar" };
export const jenisTes = (kind?: string | null) => JENIS[kind ?? ""] ?? "Tes";

export const BAGIAN = ["listening", "structure", "reading"] as const;
export type Bagian = (typeof BAGIAN)[number];
export const namaBagian = (s?: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : "");

const LEVEL: Record<string, string> = { basic: "Dasar", intermediate: "Menengah", advanced: "Lanjut" };
/** Nama level bawaan diterjemahkan; nama yang diganti admin tampil apa adanya. */
export const namaLevel = (n?: string | null) => (n ? LEVEL[n.toLowerCase()] ?? n : "");

export const TUJUAN: Record<string, string> = { graduation: "Syarat kelulusan", scholarship: "Beasiswa atau S2", career: "Pekerjaan atau CPNS", other: "Lainnya" };
export const PENDIDIKAN: Record<string, string> = { sma: "SMA atau SMK", d3: "D3", s1: "S1", s2: "S2 atau S3" };
export const TARGETS = [450, 500, 550, 600] as const;
export const teksTarget = (t: number) => (t === 600 ? "600+" : String(t));

/** Nama topik tetap berbahasa Inggris (4.9), tetapi ditulis rapi: "subject-verb" menjadi "Subject-verb". */
export const namaTopik = (t?: string | null) => { const x = (t ?? "").replace(/_/g, " ").trim(); return x ? x[0].toUpperCase() + x.slice(1) : ""; };
export const HARI6 = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;
export const HARI6_LENGKAP = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;
