import type { Bagian } from "./istilah";

// Soal latihan bawaan: dipakai untuk "3 contoh soal" (L-04) dan sebagai cadangan Latihan (L-09) bila bank soal belum punya soal latihan
// yang terpisah dari soal tes. Bukan soal resmi EPTA. Ditulis untuk aplikasi ini dan perlu ditinjau tim akademik.
export type ContohSoal = {
  id: string; section: Bagian; topic: string; stem: string; options: string[]; key: number; petunjuk: string; pembahasan: string;
  /** Teks yang dibacakan browser (Listening). Setelah dijawab tampil sebagai transkrip. */
  naskah?: string;
  bacaan?: { judul: string; paragraf: string[] };
};

const TREES = "Good morning, everyone. Today I want to talk about trees in the city. Trees do more than make a street look pleasant. Their leaves block sunlight, and the water they release cools the air around them. On a hot afternoon, a street with large trees can be several degrees cooler than a street without any. That is why many cities now plant trees near schools and bus stops first.";
const MANGROVE = { judul: "Mangrove forests", paragraf: [
  "Mangrove forests grow where rivers meet the sea. Their tangled roots slow the movement of water, so mud and sand settle around them instead of washing away. Over time, this process can build new land along the coast.",
  "The same roots shelter young fish from larger predators. Many species that are caught in open water spend their first months among mangroves, which means that a village fishing far offshore may still depend on a forest it rarely visits.",
] };
const LETTERS = { judul: "Letters by rail", paragraf: [
  "Before the railway reached the northern towns, a letter from the capital took nine days to arrive. After 1862 it took two. Merchants were the first to notice the change: prices that had once differed from town to town began to move together.",
  "Not everyone welcomed the speed. Innkeepers along the old coach road lost most of their trade within a few years, and several villages that had grown up around the inns were gradually abandoned.",
] };

export const CONTOH: ContohSoal[] = [
  // Structure: subject-verb agreement
  { id: "sv1", section: "structure", topic: "subject-verb", stem: "The list of required books ___ posted near the entrance.", options: ["are", "were", "is", "have been"], key: 2, petunjuk: "Cari subjek utamanya dulu. Kata benda setelah “of” bukan subjek.", pembahasan: "Subjeknya “the list”, bukan “books”. Karena tunggal, kata kerjanya “is”." },
  { id: "sv2", section: "structure", topic: "subject-verb", stem: "Neither the students nor the lecturer ___ aware of the schedule change.", options: ["were", "was", "are", "have been"], key: 1, petunjuk: "Pada “neither … nor”, perhatikan subjek yang paling dekat dengan kata kerja.", pembahasan: "Dengan “neither … nor”, kata kerja mengikuti subjek terdekat. “The lecturer” tunggal, jadi “was”." },
  { id: "sv3", section: "structure", topic: "subject-verb", stem: "Each of the participants ___ a separate headset.", options: ["need", "are needing", "needs", "have needed"], key: 2, petunjuk: "“Each” dihitung satu per satu.", pembahasan: "“Each” selalu tunggal, walaupun diikuti “participants”. Jadi “needs”." },
  // Structure: relative clause
  { id: "rc1", section: "structure", topic: "adj-clause", stem: "The researcher ___ article won the prize teaches in Bandung.", options: ["who", "whose", "which", "whom"], key: 1, petunjuk: "Lihat hubungan antara “researcher” dan “article”. Siapa pemilik artikelnya?", pembahasan: "Artikel itu milik si peneliti, jadi dipakai “whose” untuk menyatakan kepemilikan." },
  { id: "rc2", section: "structure", topic: "adj-clause", stem: "The bridge ___ connects the two islands was finished last year.", options: ["that", "where", "it", "what"], key: 0, petunjuk: "Bagian yang kosong menjadi subjek dari “connects”.", pembahasan: "“That” menggantikan “the bridge” sekaligus menjadi subjek “connects”. “Where” tidak bisa menjadi subjek." },
  { id: "rc3", section: "structure", topic: "adj-clause", stem: "Students ___ submitted their forms late were asked to wait.", options: ["whom", "which", "who", "whose"], key: 2, petunjuk: "Kata yang diterangkan adalah orang, dan ia yang melakukan “submitted”.", pembahasan: "“Who” dipakai untuk orang yang menjadi pelaku. “Whom” hanya untuk objek." },
  // Structure: tenses
  { id: "tn1", section: "structure", topic: "tense", stem: "By the time the guests arrived, the committee ___ the room.", options: ["prepares", "had prepared", "has prepared", "is preparing"], key: 1, petunjuk: "Ada dua kejadian di masa lalu. Mana yang selesai lebih dulu?", pembahasan: "Persiapan selesai sebelum tamu datang. Kejadian yang lebih dulu selesai memakai past perfect, “had prepared”." },
  { id: "tn2", section: "structure", topic: "tense", stem: "The museum ___ open to the public since 1998.", options: ["is", "was", "has been", "had been"], key: 2, petunjuk: "Perhatikan kata “since”.", pembahasan: "“Since 1998” menunjukkan keadaan yang dimulai dulu dan masih berlaku sekarang, jadi “has been”." },
  { id: "tn3", section: "structure", topic: "tense", stem: "Water ___ at 100 degrees Celsius at sea level.", options: ["boils", "is boiling", "boiled", "has boiled"], key: 0, petunjuk: "Ini fakta umum, bukan kejadian yang sedang berlangsung.", pembahasan: "Fakta umum memakai simple present. Subjek “water” tunggal, jadi “boils”." },
  // Structure: word form
  { id: "wf1", section: "structure", topic: "word-form", stem: "The committee made a ___ decision after hearing both sides.", options: ["care", "carefully", "careful", "caring for"], key: 2, petunjuk: "Kata yang kosong menerangkan “decision”.", pembahasan: "Sebelum kata benda “decision” diperlukan kata sifat, yaitu “careful”." },
  { id: "wf2", section: "structure", topic: "word-form", stem: "Prices have risen ___ over the last ten years.", options: ["steady", "steadily", "steadiness", "steadied"], key: 1, petunjuk: "Kata yang kosong menerangkan kata kerja “have risen”.", pembahasan: "Kata kerja diterangkan oleh kata keterangan, jadi “steadily”." },
  { id: "wf3", section: "structure", topic: "word-form", stem: "Her ___ of the problem helped the team finish early.", options: ["understand", "understood", "understandable", "understanding"], key: 3, petunjuk: "Setelah “her” dan sebelum “of”, jenis kata apa yang dibutuhkan?", pembahasan: "Setelah “her” diperlukan kata benda. Pilihan yang berupa kata benda adalah “understanding”." },
  // Listening: percakapan pendek
  { id: "sg1", section: "listening", topic: "suggestion", naskah: "Man: I missed the biology lecture yesterday, and the quiz is on Friday. Woman: You can borrow my notes if you like. They are quite complete.", stem: "What does the woman suggest the man do?", options: ["Borrow her lecture notes", "Speak to the professor", "Drop the course", "Buy a used textbook"], key: 0, petunjuk: "Jawabannya biasanya ada pada kalimat pembicara kedua.", pembahasan: "Perempuan itu berkata “You can borrow my notes”. Itu saran untuk meminjam catatannya." },
  { id: "sg2", section: "listening", topic: "suggestion", naskah: "Woman: The library closes in ten minutes and I still have three chapters to read. Man: Why not check the book out and finish it at home?", stem: "What does the man suggest?", options: ["Coming back tomorrow morning", "Reading only one chapter", "Taking the book home", "Asking the library to stay open"], key: 2, petunjuk: "“Why not …?” dipakai untuk memberi saran.", pembahasan: "“Check the book out” berarti meminjam buku dari perpustakaan, lalu membacanya di rumah." },
  { id: "sg3", section: "listening", topic: "suggestion", naskah: "Man: My laptop keeps shutting down while I am writing my report. Woman: The computer center can look at it for free. I would go before the weekend.", stem: "What does the woman think the man should do?", options: ["Write the report by hand", "Have the laptop checked", "Buy a new laptop", "Wait until the weekend"], key: 1, petunjuk: "Dengarkan apa yang akan ia lakukan bila berada di posisi laki-laki itu.", pembahasan: "Ia menyebut computer center bisa memeriksa laptopnya gratis dan menyarankan pergi sebelum akhir pekan." },
  // Listening: short talks
  { id: "st1", section: "listening", topic: "detail", naskah: TREES, stem: "According to the speaker, what do trees do in cities?", options: ["Raise the temperature", "Block public roads", "Cool the streets", "Attract more traffic"], key: 2, petunjuk: "Kalimat pertama biasanya menyebut topik. Pakai itu sebagai pegangan.", pembahasan: "Pembicara menjelaskan bahwa daun menahan sinar matahari dan air yang dilepas pohon mendinginkan udara." },
  { id: "st2", section: "listening", topic: "detail", naskah: TREES, stem: "Where do many cities plant trees first?", options: ["Along the river", "Near schools and bus stops", "Around shopping centers", "In private gardens"], key: 1, petunjuk: "Informasi tempat ada di bagian akhir.", pembahasan: "Kalimat terakhir menyebut “near schools and bus stops first”." },
  { id: "st3", section: "listening", topic: "detail", naskah: TREES, stem: "What does the speaker say about streets with large trees?", options: ["They are quieter at night", "They cost less to repair", "They can be several degrees cooler", "They are cleaned more often"], key: 2, petunjuk: "Dengarkan perbandingan antara dua jalan.", pembahasan: "Pembicara membandingkan jalan yang berpohon dan yang tidak: yang berpohon bisa beberapa derajat lebih sejuk." },
  // Reading: ide pokok
  { id: "mi1", section: "reading", topic: "main-idea", bacaan: MANGROVE, stem: "What is the passage mainly about?", options: ["How fish migrate to open water", "Why mangroves matter to coasts and people", "How to build ponds near the sea", "Where rivers carry the most sand"], key: 1, petunjuk: "Cari gagasan yang mencakup kedua paragraf, bukan satu rincian saja.", pembahasan: "Paragraf pertama membahas pantai, paragraf kedua membahas ikan dan desa. Yang mencakup keduanya adalah pentingnya mangrove." },
  { id: "mi2", section: "reading", topic: "main-idea", bacaan: LETTERS, stem: "What is the main topic of the passage?", options: ["The design of early trains", "How a railway changed trade and towns", "Why merchants wrote letters", "The history of village inns"], key: 1, petunjuk: "Paragraf pertama menyebut yang diuntungkan, paragraf kedua yang dirugikan. Apa penyebabnya?", pembahasan: "Kedua paragraf membahas akibat kereta api: perdagangan berubah, dan desa di jalur lama ditinggalkan." },
  { id: "mi3", section: "reading", topic: "main-idea", bacaan: MANGROVE, stem: "What does the first paragraph mainly explain?", options: ["How mangrove roots help build land", "Why rivers carry sand", "How mud harms the coast", "When mangroves first appeared"], key: 0, petunjuk: "Lihat kalimat terakhir paragraf itu.", pembahasan: "Akar memperlambat air, lumpur mengendap, lalu terbentuk daratan baru." },
  // Reading: inference
  { id: "in1", section: "reading", topic: "inference", bacaan: MANGROVE, stem: "What can be inferred about villages that fish far offshore?", options: ["They catch fish that once lived among mangroves", "They have cut down the nearest forest", "They no longer need the coast", "They fish only in the rainy season"], key: 0, petunjuk: "Hubungkan tempat ikan muda tumbuh dengan tempat ikan ditangkap.", pembahasan: "Ikan muda hidup di mangrove sebelum ke laut lepas, jadi desa yang jauh pun bergantung pada mangrove." },
  { id: "in2", section: "reading", topic: "inference", bacaan: LETTERS, stem: "Why did prices probably begin to move together after 1862?", options: ["Merchants received news faster", "The government fixed prices", "Fewer goods were produced", "The inns lowered their rates"], key: 0, petunjuk: "Apa yang tiba lebih cepat setelah ada kereta api?", pembahasan: "Surat tiba dalam dua hari, bukan sembilan. Pedagang di tiap kota jadi cepat mengetahui harga di tempat lain." },
  { id: "in3", section: "reading", topic: "inference", bacaan: LETTERS, stem: "What is implied about the abandoned villages?", options: ["They were destroyed by the railway", "They depended on travelers who used the inns", "They were built after 1862", "They were moved to the capital"], key: 1, petunjuk: "Desa itu tumbuh di sekitar apa?", pembahasan: "Desa-desa itu tumbuh di sekitar penginapan. Ketika pelancong berhenti lewat, desanya ikut ditinggalkan." },
];

export const contohById = new Map(CONTOH.map((c) => [c.id, c]));
/** Tiga contoh soal: satu dari tiap bagian (L-04). */
export const CONTOH_AWAL = ["sg1", "sv1", "mi1"];

const ALIAS: Record<string, string> = { "sv-agreement": "subject-verb", agreement: "subject-verb", "relative-clause": "adj-clause", tenses: "tense", "verb-form": "tense", implication: "suggestion", purpose: "main-idea" };
export const kunciTopik = (t: string) => ALIAS[t] ?? t;
/** Soal bawaan untuk satu topik; bila topiknya tidak ada, topik lain dari bagian yang sama. */
export function contohUntuk(section: Bagian, topic: string) {
  const hit = CONTOH.filter((c) => c.section === section && c.topic === kunciTopik(topic));
  return hit.length ? hit : CONTOH.filter((c) => c.section === section);
}
export const TOPIK_BAWAAN: Record<Bagian, string[]> = { listening: ["suggestion", "detail"], structure: ["subject-verb", "adj-clause", "tense", "word-form"], reading: ["main-idea", "inference"] };
