// Pesan kesalahan untuk peserta (buku handoff Tabel 6.2 dan Tabel 4.7): sebutkan masalah dan jalan keluarnya.
// API dipakai bersama halaman staf yang tetap berbahasa Inggris, jadi terjemahannya dilakukan di sisi peserta, di satu tempat ini.
export const PESAN = {
  email: "Periksa lagi, contohnya nama@kampus.ac.id.",
  sandi: "Kata sandi perlu minimal 8 karakter.",
  kodeEmail: "Kode ini tidak cocok. Pakai kode dari email terbaru.",
  kodeInstitusi: "Kode ini tidak ditemukan. Periksa lagi, atau tanyakan ke institusi Anda.",
  namaDepan: "Isi nama depan Anda.",
  telepon: "Nomor harus 9 sampai 15 angka, misalnya 0812 5550 1234.",
  namaResmi: "Periksa nama Anda dulu, lalu centang kotak ini.",
  pesanAdmin: "Tulis dulu kendala Anda, satu kalimat juga cukup.",
  hapus: "Ketik HAPUS dulu untuk melanjutkan.",
  jaringan: "Koneksi terputus. Periksa internet Anda, lalu coba lagi.",
  umum: "Permintaan Anda belum berhasil. Coba lagi sebentar, atau buka Bantuan.",
} as const;

const PETA: [RegExp, string][] = [
  [/^Invalid email/i, PESAN.email],
  [/Password must be at least 8/i, PESAN.sandi],
  [/Password is too long/i, "Kata sandi terlalu panjang. Pakai paling banyak 128 karakter."],
  [/^Wrong email or password/i, "Email atau kata sandi belum cocok. Coba lagi, atau masuk dengan kode email."],
  [/^Account locked/i, "Akun dikunci sementara demi keamanan. Atur ulang kata sandi untuk membukanya."],
  [/Account deactivated/i, "Akun ini dinonaktifkan. Hubungi institusi Anda untuk mengaktifkannya lagi."],
  [/^Wrong code|code has expired or is locked/i, PESAN.kodeEmail],
  [/code is locked/i, "Kode ini sudah tidak berlaku. Kirim kode baru, lalu pakai yang terbaru."],
  [/Institution code not found|institution is inactive|contract has ended|Enter your institution code/i, PESAN.kodeInstitusi],
  [/no seats left|seats are full/i, "Kuota peserta di institusi ini sudah penuh. Hubungi institusi Anda."],
  [/already has an account/i, "Email ini sudah punya akun."],
  [/reset link is invalid/i, "Tautan ini sudah kedaluwarsa atau pernah dipakai. Minta tautan baru."],
  [/invitation is invalid/i, "Undangan ini sudah tidak berlaku. Minta institusi Anda mengirim yang baru."],
  [/security check first/i, "Selesaikan dulu pemeriksaan keamanan."],
  [/security check expired/i, "Pemeriksaan keamanan kedaluwarsa. Isi yang baru, lalu coba lagi."],
  [/security check failed/i, "Karakter pemeriksaan keamanan belum cocok. Coba dengan karakter yang baru."],
  [/access has ended/i, "Masa akses Anda sudah berakhir. Hubungi institusi Anda untuk memperpanjang."],
  [/Enter your given name/i, PESAN.namaDepan],
  [/Phone number must be|Invalid phone/i, PESAN.telepon],
  [/name is locked/i, "Nama Anda terkunci karena sudah dipakai untuk mendaftar tes resmi. Hubungi admin bila perlu diperbaiki."],
  [/Agree to the use of your data/i, "Centang persetujuan data untuk melanjutkan."],
  [/current password/i, "Kata sandi Anda sekarang belum cocok. Coba lagi."],
  [/in use|already registered/i, "Email itu sudah dipakai akun lain."],
  [/^Not signed in/i, "Sesi Anda sudah berakhir. Masuk lagi untuk melanjutkan."],
  [/placement test has already been taken/i, "Tes awal sudah Anda kerjakan. Mengulang perlu izin admin atau coach."],
  [/placement test is finished/i, "Tes awal Anda sudah diterima. Hasilnya sedang diproses."],
  [/Take the placement test first/i, "Terbuka setelah tes awal selesai."],
  [/not scheduled for you/i, "Tes ini tidak dijadwalkan untuk Anda."],
  [/session closed on/i, "Jadwal tes Anda sudah lewat. Hubungi admin lewat Bantuan untuk jadwal baru."],
  [/^Available on/i, "Tes ini belum dibuka. Lihat jadwalnya di Tes saya."],
  [/program period has ended/i, "Periode program Anda sudah berakhir."],
  [/period has not started/i, "Periode program Anda berikutnya belum dimulai."],
  [/test is for another level/i, "Tes ini untuk level lain."],
  [/maximum number of attempts|attempts? (limit|used)/i, "Batas percobaan untuk tes ini sudah tercapai."],
  [/^Finish every unit/i, "Selesaikan semua unit di kursus ini dulu."],
  [/^Finish .+ first to open/i, "Selesaikan kursus sebelumnya dulu."],
  [/(Course|Unit|Quiz|Section test|Material) not found/i, "Materi ini tidak ditemukan. Mungkin sudah tidak dibuka lagi."],
  [/Slot not (found|available)|slot is full/i, "Jadwal ini sudah penuh atau tidak dibuka lagi. Pilih jadwal lain."],
  [/slot is for another level/i, "Jadwal ini untuk level lain. Pilih jadwal lain."],
  [/Registration closes/i, "Pendaftaran untuk jadwal ini sudah ditutup. Pilih jadwal lain."],
  [/coaching quota/i, "Jatah coaching Anda belum tersedia atau sudah terpakai semua."],
  [/already have a session at the same time/i, "Anda sudah punya sesi lain pada waktu itu."],
  [/already registered for this slot/i, "Anda sudah terdaftar di jadwal ini."],
  [/Self-cancellation/i, "Batas waktu pembatalan sudah lewat. Hubungi coach atau admin lewat Bantuan."],
  [/booking is no longer active|Booking not found/i, "Pendaftaran ini sudah tidak aktif."],
  [/not a valid PDF/i, "Berkas ini bukan PDF. Pilih laporan skor berformat PDF."],
  [/Maximum 10 MB/i, "Berkasnya terlalu besar. Ukuran paling besar 10 MB."],
  [/Verify the scores/i, "Periksa dan konfirmasi skornya dulu."],
  [/Already analyzed/i, "Laporan ini sudah dianalisis. Unggah lagi bila ada skor yang perlu diperbaiki."],
  [/retention period/i, "Berkas aslinya sudah dihapus setelah masa simpan. Skornya tetap tersimpan."],
  [/feature is not available/i, "Fitur ini belum dibuka oleh institusi Anda."],
  [/under maintenance/i, "Situs sedang dipelihara. Coba lagi beberapa saat lagi."],
  [/not uploaded by you|Unsupported|too large/i, "Foto ini tidak bisa dipakai. Pilih foto JPG atau PNG yang lebih kecil."],
];

/** Terjemahkan pesan API untuk peserta. Pesan yang sudah berbahasa Indonesia dibiarkan. */
export function pesan(raw: unknown): string {
  const m = typeof raw === "string" ? raw : raw instanceof Error ? raw.message : "";
  if (!m) return PESAN.umum;
  if (/Failed to fetch|NetworkError|Load failed|timed? ?out|aborted/i.test(m)) return PESAN.jaringan;
  const wait = m.match(/try again in (\d+) minute/i);
  if (wait) return `Terlalu banyak percobaan. Coba lagi dalam ${wait[1]} menit.`;
  const starts = m.match(/access starts on (.+?)\. Please/i);
  if (starts) return "Masa akses Anda belum dimulai. Kami sudah mencatat jadwalnya, coba masuk lagi nanti.";
  for (const [re, id] of PETA) if (re.test(m)) return id;
  if (/\b(Anda|belum|sudah|tidak|coba|untuk|dulu)\b/.test(m)) return m;
  return PESAN.umum;
}

const PESERTA = /^\/(home|akses|contoh-soal|tests|test-room|results|latihan|counselor|simulasi|itp|certificates|profile|help|support|learn|coaching|materials|upload-result|consent|sign-in|register|forgot-password|reset-password)(\/|$)/;
/** Halaman peserta menurut alamatnya. /support juga dipakai coach dan admin institusi, tetapi teksnya satu untuk semua. */
export const halamanPeserta = (path: string) => PESERTA.test(path);
