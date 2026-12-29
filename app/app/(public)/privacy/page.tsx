import { Legal } from "@/components/Legal";
import { publicInfo } from "@/lib/public-info";

export const metadata = { title: "Kebijakan Privasi | English Inspira AI" };
export const dynamic = "force-dynamic";

export default async function Privasi() {
  const info = await publicInfo();
  return (
    <Legal title="Kebijakan Privasi" inggris={<>
        <h2>Data we collect</h2>
        <p>Email, name, phone number, institution, level and scores, test history and answers, learning activity, conversations with the AI Counselor, and coaching session notes. For official EPTA test registration: national ID/passport number, date of birth, gender, ID card/passport photo, and a passport photo.</p>
        <h2>Purpose of use</h2>
        <p>Running the test and analysis services, giving study advice, setting your level and coaching quota, reporting group results to your institution, registering official tests, and sending service notifications by email.</p>
        <h2>Protection of sensitive data</h2>
        <p>National ID numbers are encrypted in the database. Identity photos can only be opened by the owner and authorized admins, and every admin access is recorded. We do not record your camera or microphone during tests; we only record activity such as switching tabs.</p>
        <h2>Third parties</h2>
        <p>Questions to the AI Counselor are processed by an AI model provider; the data sent is limited to the context needed to answer. Official identity data (national ID, photos) is never sent to the AI provider.</p>
        <h2>Retention</h2>
        <p>Identity documents are kept for at most {info.idRetentionDays} days after the related test is finished, unless the law requires otherwise.</p>
        <h2>Your rights</h2>
        <p>You can download all your personal data and request data deletion from the Profile menu. The admin processes requests through a recorded procedure.</p>
      </>}>
      <h2>Data yang kami kumpulkan</h2>
      <p>Email, nama, nomor telepon, institusi, level dan skor, riwayat tes beserta jawabannya, aktivitas belajar, percakapan dengan AI Counselor, dan catatan sesi coaching. Untuk pendaftaran tes resmi EPTA: nomor KTP atau paspor, tanggal lahir, jenis kelamin, foto KTP atau paspor, dan pasfoto.</p>
      <h2>Tujuan penggunaan</h2>
      <p>Menjalankan layanan tes dan analisis, memberi saran belajar, menentukan level dan jatah coaching, melaporkan hasil kelompok ke institusi Anda, mendaftarkan tes resmi, dan mengirim pemberitahuan layanan lewat email.</p>
      <h2>Perlindungan data sensitif</h2>
      <p>Nomor identitas dienkripsi di basis data. Foto identitas hanya bisa dibuka oleh pemiliknya dan admin yang berwenang, dan setiap akses admin tercatat. Kami tidak merekam kamera atau mikrofon Anda selama tes. Yang dicatat hanya aktivitas seperti berpindah tab.</p>
      <h2>Pihak ketiga</h2>
      <p>Pertanyaan ke AI Counselor diproses oleh penyedia model AI. Data yang dikirim dibatasi pada konteks yang dibutuhkan untuk menjawab. Data identitas resmi (nomor identitas dan foto) tidak pernah dikirim ke penyedia AI.</p>
      <h2>Masa simpan</h2>
      <p>Dokumen identitas disimpan paling lama {info.idRetentionDays} hari setelah tes terkait selesai, kecuali hukum mewajibkan lain.</p>
      <h2>Hak Anda</h2>
      <p>Anda bisa mengunduh semua data pribadi Anda dan mengajukan penghapusan data dari menu Profil. Admin memproses permintaan itu melalui prosedur yang tercatat.</p>
    </Legal>
  );
}
