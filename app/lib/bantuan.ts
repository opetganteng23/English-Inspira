import type { ProgramStatus } from "./program-status";

// Isi halaman Bantuan (buku handoff L-17). Judulnya memakai kata peserta, dan `kata` menampung istilah sehari-hari untuk pencarian.
export type TopikBantuan = "sebelum" | "saat" | "setelah" | "akun";
export const TOPIK_BANTUAN: [TopikBantuan, string][] = [["sebelum", "Sebelum tes"], ["saat", "Saat tes"], ["setelah", "Setelah tes"], ["akun", "Akun & data"]];
export type ItemBantuan = { id: string; topik: TopikBantuan; tanya: string; singkat: string; langkah: string[]; href?: string; tombol?: string; kata: string; kategori?: string };

export const BANTUAN: ItemBantuan[] = [
  { id: "mulai", topik: "sebelum", tanya: "Tombol Mulai tidak bisa ditekan", singkat: "Tombol Mulai", langkah: ["Buka halaman persiapan tes dan baca daftar yang belum selesai di atas tombol Mulai.", "Putar nada uji, lalu tandai bahwa suaranya terdengar.", "Centang persetujuan aturan. Bila tes memintanya, bagikan seluruh layar Anda.", "Tombol Mulai aktif setelah semuanya selesai dan jadwal tes sudah dibuka."], href: "/tests", tombol: "Buka Tes saya", kata: "start klik abu mati macet tidak aktif begin", kategori: "schedule" },
  { id: "layar", topik: "sebelum", tanya: "Berbagi layar gagal atau diblokir", singkat: "Berbagi layar", langkah: ["Pilih “Seluruh layar”, bukan jendela atau tab.", "Di Mac, buka Pengaturan Sistem, lalu Privasi & Keamanan, dan izinkan perekaman layar untuk browser Anda. Setelah itu, buka ulang browser.", "Laptop kantor kadang memblokir berbagi layar. Pakai laptop pribadi bila memungkinkan."], href: "/tests", tombol: "Buka Tes saya", kata: "share screen sharing mac izin layar penuh", kategori: "during_test" },
  { id: "perangkat", topik: "sebelum", tanya: "Perangkat apa yang saya butuhkan?", singkat: "Perangkat", langkah: ["Laptop atau PC dengan Chrome atau Edge versi terbaru. Tes tidak bisa dikerjakan di ponsel.", "Headset dan koneksi yang stabil.", "Jalankan Cek perangkat di Tes saya untuk memastikan semuanya siap."], href: "/tests#persiapan", tombol: "Cek perangkat", kata: "hp ponsel handphone tablet laptop komputer chrome edge browser headset", kategori: "other" },
  { id: "jadwal", topik: "sebelum", tanya: "Kapan tes saya dibuka?", singkat: "Jadwal tes", langkah: ["Jadwal tes ditentukan oleh penyelenggara atau institusi Anda.", "Begitu jadwalnya keluar, tanggal dan jamnya muncul di Beranda dan Tes saya. Kami juga mengirim email.", "Jadwal Anda sudah lewat? Minta jadwal baru lewat formulir di halaman ini."], href: "/tests", tombol: "Lihat jadwal", kata: "tanggal jam waktu telat terlewat lewat ganti jadwal reschedule", kategori: "schedule" },
  { id: "putus", topik: "saat", tanya: "Koneksi putus atau browser tertutup", singkat: "Koneksi putus", langkah: ["Masuk lagi, lalu buka Tes saya. Jawaban yang sudah tersimpan tidak hilang.", "Tekan “Lanjutkan tes”. Waktu yang hilang saat offline dikembalikan, sampai 10 menit per bagian."], href: "/tests", tombol: "Buka Tes saya", kata: "wifi wi-fi internet jaringan sinyal offline mati lampu crash keluar sendiri terputus putus", kategori: "during_test" },
  { id: "audio", topik: "saat", tanya: "Audio Listening tidak terdengar", singkat: "Audio tidak terdengar", langkah: ["Naikkan volume, lalu lepas dan pasang lagi headset Anda.", "Tekan “Ganti pemutar audio” di kartu audio. Audio lanjut dari posisi terakhir.", "Masih senyap? Buka Bantuan di dalam tes, lalu pilih Laporkan ke admin."], href: "/tests#persiapan", tombol: "Cek audio sekarang", kata: "suara sound bunyi senyap speaker headset earphone volume listening", kategori: "audio" },
  { id: "simpan", topik: "saat", tanya: "Muncul “Menyimpan jawaban…”", singkat: "Menyimpan jawaban", langkah: ["Koneksi Anda sedang lambat, dan jawaban masih dikirim.", "Tunggu sampai tulisannya hilang. Jangan refresh atau menutup halaman."], kata: "saving loading lama lemot lambat refresh nyangkut", kategori: "during_test" },
  { id: "kembali", topik: "saat", tanya: "Tidak bisa kembali ke soal sebelumnya", singkat: "Kembali ke soal", langkah: ["Tes ini satu arah. Setelah menekan Lanjut, soal sebelumnya tidak bisa dibuka lagi.", "Jawab setiap soal sebelum menekan Lanjut. Bila ragu, pilih jawaban yang paling mungkin."], kata: "back mundur ulang salah tekan next lanjut previous", kategori: "during_test" },
  { id: "hasil", topik: "setelah", tanya: "Kapan hasil saya keluar?", singkat: "Kapan hasil keluar", langkah: ["Hasil tes awal diumumkan oleh penyelenggara. Sampai saat itu, Hasil tes menampilkan bahwa jawaban Anda sudah diterima.", "Perkiraan skor simulasi langsung keluar setelah Anda selesai.", "Kami mengirim email begitu hasil tes awal atau skor resmi diumumkan."], href: "/results", tombol: "Buka Hasil tes", kata: "nilai score pengumuman belum keluar result lama", kategori: "other" },
  { id: "resmi", topik: "setelah", tanya: "Bagaimana mendapat skor resmi?", singkat: "Skor resmi", langkah: ["Selesaikan 6 sesi latihan untuk membuka simulasi.", "Selesaikan satu simulasi. Setelah itu, Anda bisa meminta jadwal tes resmi, dan tidak harus mencapai target dulu.", "Kerjakan tes resmi sesuai jadwal. Skor resmi terbit bersama sertifikatnya."], href: "/itp", tombol: "Buka Tes resmi", kata: "official resmi epta toefl daftar ujian asli kampus syarat", kategori: "schedule" },
  { id: "sertifikat", topik: "setelah", tanya: "Di mana sertifikat saya?", singkat: "Sertifikat", langkah: ["Buka Hasil tes, lalu Sertifikat. Sertifikat terbit otomatis setelah skor resmi diumumkan.", "Tes awal dan simulasi hanya memberi perkiraan skor, jadi tidak menghasilkan sertifikat."], href: "/certificates", tombol: "Buka Sertifikat", kata: "certificate ijazah bukti unduh download pdf hilang", kategori: "other" },
  { id: "linkedin", topik: "setelah", tanya: "Menambahkan sertifikat ke LinkedIn", singkat: "LinkedIn", langkah: ["Buka Sertifikat, lalu pilih Profil LinkedIn di bagian Bagikan.", "Tekan “Buka LinkedIn”. Datanya sudah terisi, Anda tinggal memeriksa dan menyimpannya di sana.", "Tidak ingin skor terlihat? Matikan “Tampilkan skor saya” sebelum membagikan."], href: "/certificates", tombol: "Buka Sertifikat", kata: "linkedin whatsapp wa share bagikan posting tautan link", kategori: "other" },
  { id: "simulasi", topik: "setelah", tanya: "Simulasi saya masih terkunci", singkat: "Simulasi terkunci", langkah: ["Simulasi terbuka setelah 6 sesi latihan selesai. Sisa sesinya tertulis di halaman Simulasi.", "Setiap sesi selesai saat semua soalnya sudah dijawab, walau ada yang keliru."], href: "/latihan", tombol: "Lanjutkan latihan", kata: "tryout try out latihan gembok kunci mock", kategori: "other" },
  { id: "sandi", topik: "akun", tanya: "Lupa kata sandi atau tidak bisa masuk", singkat: "Lupa kata sandi", langkah: ["Di halaman Masuk, pilih Kode email. Anda bisa masuk tanpa kata sandi.", "Ingin mengganti kata sandi? Pilih “Lupa kata sandi”, lalu ikuti tautan di email.", "Akun yang terkunci karena salah kata sandi terbuka lagi setelah kata sandinya diatur ulang."], href: "/profile", tombol: "Ubah kata sandi di Profil", kata: "lupa sandi password login masuk reset terkunci pin", kategori: "account" },
  { id: "kode", topik: "akun", tanya: "Email kode atau undangan tidak datang", singkat: "Kode email", langkah: ["Periksa folder spam, lalu tunggu satu menit.", "Pakai kode dari email terbaru. Kode berlaku 5 menit.", "Undangan bisa dikirim ulang oleh institusi Anda."], kata: "otp spam verifikasi inbox belum masuk undangan", kategori: "account" },
  { id: "nama", topik: "akun", tanya: "Nama saya salah ditulis", singkat: "Nama salah", langkah: ["Buka Profil, perbaiki namanya, lalu tekan Simpan. Tulis sesuai KTP atau paspor.", "Nama terkunci selama permintaan tes resmi berjalan. Bila perlu diperbaiki, tulis ke admin di halaman ini."], href: "/profile", tombol: "Buka Profil", kata: "ganti nama typo ejaan ktp paspor sertifikat", kategori: "account" },
  { id: "akses", topik: "akun", tanya: "Masa akses saya hampir habis", singkat: "Masa akses", langkah: ["Tanggal akhirnya tertulis di Beranda dan Profil.", "Buka Akses, lalu tekan Minta perpanjangan. Permintaan dikirim ke institusi Anda.", "Hasil tes, sertifikat, dan progres Anda tidak dihapus walaupun akses berakhir."], href: "/akses", tombol: "Buka Akses", kata: "perpanjang expired kadaluarsa kedaluwarsa langganan bayar aktif", kategori: "account" },
  { id: "data", topik: "akun", tanya: "Mengunduh atau menghapus data saya", singkat: "Data saya", langkah: ["Buka Profil, lalu tab Notifikasi & privasi.", "Pilih “Unduh data saya”, atau “Ajukan penghapusan data”. Penghapusan diproses oleh admin dan tidak bisa dibatalkan."], href: "/profile", tombol: "Buka Profil", kata: "hapus akun delete privasi pribadi kamera rekam foto", kategori: "account" },
];

/** Pertanyaan yang disarankan mengikuti status peserta (L-17). */
export function seringDitanyakan(status: ProgramStatus | null, resmi?: string): string[] {
  if (resmi && !["locked", "ready"].includes(resmi)) return resmi === "result" ? ["sertifikat", "linkedin", "nama"] : ["resmi", "nama", "putus"];
  if (status === "done") return ["resmi", "sertifikat", "simulasi"];
  if (status === "review") return ["hasil", "resmi", "sertifikat"];
  return ["mulai", "putus", "audio"];
}

const SAMBUNG = new Set("yang dan atau di ke dari ini itu saya aku anda tidak bisa gak ga nggak tak untuk dengan apa kapan bagaimana gimana kenapa ada nya kok".split(" "));
const kataDari = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter((k) => k.length > 1 && !SAMBUNG.has(k));
/** Cari dengan kata sehari-hari. Semua kata yang berarti harus cocok lebih dulu; bila tidak ada, minimal separuhnya. */
export function cariBantuan(q: string): ItemBantuan[] {
  const w = kataDari(q);
  if (!w.length) return [];
  const nilai = BANTUAN.map((b) => {
    const judul = kataDari(`${b.tanya} ${b.singkat}`), lain = kataDari(`${b.kata} ${b.langkah.join(" ")}`);
    const sama = (k: string, x: string) => x === k || (k.length > 2 && x.startsWith(k));
    let kena = 0, skor = 0;
    for (const k of w) { if (judul.some((x) => sama(k, x))) { kena++; skor += 3; } else if (lain.some((x) => sama(k, x))) { kena++; skor += 1; } }
    return { b, kena, skor };
  });
  const penuh = nilai.filter((x) => x.kena === w.length);
  return (penuh.length ? penuh : nilai.filter((x) => x.kena > w.length / 2)).sort((a, b) => b.skor - a.skor).slice(0, 6).map((x) => x.b);
}
export const jumlahKata = (q: string) => Math.max(1, Math.min(50, kataDari(q).length));
