import PDFDocument from "pdfkit";
import path from "node:path";
import type { Hasil } from "./hasil";
import { jenisTes, namaBagian, teksTarget } from "./istilah";
import { tglId } from "./tanggal";

// Laporan hasil tes untuk peserta: bahasa Indonesia, isinya sama dengan halaman Hasil tes. Staf memakai lib/result-pdf.
const FONT = (w: string) => path.join(process.cwd(), "public", "fonts", `poppins-${w}.ttf`);
const NAVY = "#0a2257", BLUE = "#1f4c9c", GOLD = "#e3b04b", MUTED = "#43536d", TRACK = "#dfe7f4", CREAM = "#fbf1dc";

export function laporanPdf(h: Hasil, plan?: { name: string; minutes: number }[] | null) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `Laporan ${jenisTes(h.kind)} EPTA` } });
    doc.registerFont("R", FONT("400")); doc.registerFont("B", FONT("700"));
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c as Buffer)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    const X = 48, W = 499; let y = 48;
    const butuh = (n: number) => { if (y + n > 780) { doc.addPage(); y = 48; } };
    const teks = (t: string, o: { size?: number; bold?: boolean; color?: string; x?: number; w?: number; gap?: number } = {}) => {
      doc.font(o.bold ? "B" : "R").fontSize(o.size ?? 10.5);
      const w = o.w ?? W, tinggi = doc.heightOfString(t, { width: w }); butuh(tinggi);
      doc.fillColor(o.color ?? NAVY).text(t, o.x ?? X, y, { width: w }); y += tinggi + (o.gap ?? 6);
    };
    const bar = (n: number, d: number, warna = BLUE) => { doc.roundedRect(X, y, W, 7, 3.5).fill(TRACK); if (d && n) doc.roundedRect(X, y, Math.max(7, (W * n) / d), 7, 3.5).fill(warna); y += 13; };
    try {
      teks("English Inspira AI", { bold: true, size: 13, color: BLUE, gap: 14 });
      teks(`Laporan ${jenisTes(h.kind).toLowerCase()} EPTA`, { bold: true, size: 21, gap: 4 });
      teks([h.name, h.at ? tglId(h.at) : ""].filter(Boolean).join(", "), { color: MUTED, gap: 14 });
      doc.roundedRect(X, y, W, 104, 14).fill(NAVY); const atas = y;
      doc.font("B").fontSize(46).fillColor(GOLD).text(h.percent != null ? `${String(h.percent).replace(".", ",")}%` : String(h.score ?? "-"), X + 22, atas + 14, { width: 200, lineBreak: false });
      doc.font("R").fontSize(10).fillColor("#ffffff").text(h.percent != null ? `Batas lulus ${h.passScore}%` : h.level ? `Level ${h.level}` : "", X + 22, atas + 76, { width: 200 });
      const kanan = h.score == null ? "" : !h.target ? "Target belum dipilih" : h.score >= h.target ? `Target ${teksTarget(h.target)} tercapai` : `${h.target - h.score} poin lagi menuju ${teksTarget(h.target)}`;
      doc.font("B").fontSize(14).fillColor("#ffffff").text(kanan, X + 240, atas + 22, { width: 240 });
      doc.font("R").fontSize(9.5).text(h.kind === "final" ? "Ini skor resmi EPTA." : h.percent != null ? "" : "Ini perkiraan skor untuk belajar, bukan sertifikat resmi EPTA.", X + 240, doc.y + 4, { width: 240 });
      y = atas + 122;
      for (const s of h.sections) {
        butuh(96);
        teks(`${namaBagian(s.section)}: ${s.raw} dari ${s.total} benar`, { bold: true, size: 14, gap: 5 }); bar(s.raw, s.total);
        for (const t of s.topics) { butuh(16); doc.font("R").fontSize(10).fillColor(NAVY).text(t.name, X, y, { width: 380, lineBreak: false }).text(`${t.correct} dari ${t.total}`, X + 380, y, { width: 119, align: "right", lineBreak: false }); y += 16; }
        y += 4;
        const isi = `${s.penjelasan.text}${s.penjelasan.tips.length ? ` Yang bisa Anda lakukan: ${s.penjelasan.tips.join(" ")}` : ""}`;
        doc.font("R").fontSize(10); const tinggi = doc.heightOfString(isi, { width: W - 28 }) + 20; butuh(tinggi);
        doc.roundedRect(X, y, W, tinggi, 10).fill(CREAM); doc.fillColor(NAVY).text(isi, X + 14, y + 10, { width: W - 28 }); y += tinggi + 16;
      }
      if (plan?.length) { butuh(60); teks("Rencana minggu ini", { bold: true, size: 14 }); plan.forEach((s, i) => teks(`${i + 1}. ${s.name}, ${s.minutes} menit`, { gap: 2 })); y += 10; }
      teks(h.sections.some((s) => s.penjelasan.ai) ? "Penjelasan per bagian disusun AI dari pola jawaban Anda dan bisa keliru." : "Penjelasan per bagian disusun otomatis dari jawaban Anda.", { size: 9, color: MUTED });
      doc.end();
    } catch (e) { reject(e); }
  });
}
