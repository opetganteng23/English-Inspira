import { namaBagian, type Bagian } from "./istilah";
import { kunciTopik } from "./contoh-soal";

// Penjelasan per bagian untuk halaman Hasil tes (buku handoff L-08) tanpa AI: dipakai selama analisis AI belum siap, gagal, atau hanya berbahasa Inggris.
// Isinya selalu dari angka peserta sendiri, dan halaman menyebutnya sebagai penjelasan otomatis, bukan hasil AI.

/** [pola kekeliruan, yang bisa dilakukan] per topik. */
const TOPIK: Record<string, [string, string]> = {
  "subject-verb": ["Kesalahan di topik ini biasanya muncul saat subjek dan kata kerja berjauhan dalam kalimat.", "Cari subjek utamanya dulu, baru pilih bentuk kata kerja."],
  "adj-clause": ["Bagian ini menguji penghubung seperti who, which, dan that serta kata kerja sesudahnya.", "Tandai kata benda yang dijelaskan, lalu pastikan klausanya punya kata kerja sendiri."],
  "noun-adverb-clause": ["Yang sering terlewat adalah kata penghubung di awal klausa.", "Hitung kata kerjanya: dua kata kerja berarti perlu satu penghubung."],
  tense: ["Keterangan waktu di dalam kalimat menentukan bentuk kata kerjanya.", "Garis bawahi keterangan waktu sebelum melihat pilihan jawaban."],
  "verb-form": ["Bentuk kata kerja mengikuti kata bantu atau kata kerja sebelumnya.", "Lihat kata tepat sebelum bagian yang kosong, lalu cocokkan bentuknya."],
  "infinitive-gerund": ["Beberapa kata kerja diikuti to, beberapa diikuti bentuk -ing.", "Catat pasangan yang keliru, lalu ulangi lima pasangan setiap hari."],
  "word-form": ["Pilihannya sering berasal dari kata yang sama dengan bentuk berbeda.", "Tentukan dulu yang dibutuhkan: kata benda, kata kerja, kata sifat, atau kata keterangan."],
  parallelism: ["Bagian yang dihubungkan dengan and, or, atau but perlu berbentuk sama.", "Bandingkan bentuk kata sebelum dan sesudah kata penghubung."],
  inversion: ["Kalimat yang diawali kata negatif atau keterangan tempat membalik urutan subjek dan kata kerjanya.", "Bila kalimat dimulai dengan never, rarely, atau not only, cari kata kerja sebelum subjek."],
  suggestion: ["Saran dalam percakapan jarang diucapkan secara langsung.", "Dengarkan why don't you, how about, dan maybe you should di kalimat terakhir."],
  detail: ["Rincian di soal sering ditulis dengan kata yang berbeda dari sumbernya.", "Baca pertanyaannya dulu, lalu cari angka, nama, atau waktu yang ditanyakan."],
  "main-idea": ["Pilihan yang keliru biasanya benar tetapi terlalu sempit.", "Baca kalimat pertama tiap paragraf, lalu pilih jawaban yang mencakup semuanya."],
  inference: ["Jawabannya tidak tertulis langsung, tetapi selalu punya bukti.", "Tunjuk satu kalimat yang mendukung pilihan Anda sebelum menjawab."],
  implication: ["Maksud pembicara sering tersirat dari nada dan kalimat terakhirnya.", "Tanyakan pada diri sendiri: apa yang sebenarnya ingin ia sampaikan?"],
  vocabulary: ["Arti kata ditentukan oleh kalimat di sekitarnya, bukan arti yang paling umum.", "Ganti kata itu dengan tiap pilihan, lalu baca ulang kalimatnya."],
  reference: ["Kata ganti biasanya merujuk ke kata benda tepat sebelumnya.", "Ganti kata ganti itu dengan pilihan jawaban dan periksa maknanya."],
  "negative-fact": ["Soal NOT dan EXCEPT meminta satu pilihan yang tidak disebut.", "Coret pilihan yang Anda temukan di bacaan. Sisanya adalah jawabannya."],
  idiom: ["Ungkapan tidak bisa diartikan kata per kata.", "Kumpulkan lima ungkapan dari soal yang keliru, lalu buat contoh kalimatnya."],
  "phrasal-verb": ["Arti kata kerja berubah karena kata kecil di belakangnya.", "Pelajari kata kerja bersama pasangannya, bukan sendiri-sendiri."],
};
const BAGIAN_UMUM: Record<Bagian, [string, string]> = {
  listening: ["Jawaban sering ada di kalimat pembicara terakhir, dengan kata yang berbeda.", "Baca pilihan jawaban sebelum audio mulai, lalu dengarkan maknanya, bukan kata per kata."],
  structure: ["Soal bagian ini bisa dijawab dari susunan kalimat tanpa mengerti semua katanya.", "Temukan subjek dan kata kerja utama sebelum melihat pilihan jawaban."],
  reading: ["Waktu di bagian ini sering habis untuk membaca terlalu rinci di awal.", "Baca pertanyaannya dulu, lalu cari bagian bacaan yang membahas hal yang sama."],
};

export type Penjelasan = { text: string; tips: string[]; ai: boolean };
export function penjelasanBagian(section: Bagian, topics: { topic: string; name: string; correct: number; total: number }[], raw: number, total: number): Penjelasan {
  const t = topics[0], [pola, saran] = (t && (TOPIK[t.topic] ?? TOPIK[kunciTopik(t.topic)])) || BAGIAN_UMUM[section];
  const kuat = total > 0 && raw / total >= 0.7;
  const awal = !t ? "" : t.correct === t.total ? `Semua topik ${namaBagian(section)} Anda sudah kuat. ` : `${kuat ? "Bagian ini sudah kuat. Yang masih bisa naik adalah" : "Topik yang paling perlu dilatih adalah"} ${t.name}, dengan ${t.correct} dari ${t.total} benar. `;
  return { text: awal + pola, tips: [saran], ai: false };
}
