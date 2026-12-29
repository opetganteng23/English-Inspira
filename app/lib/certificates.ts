import { connectDB } from "./db";
import { Certificate } from "@/models/Itp";
import { Attempt, Test } from "@/models/Test";
import { programRules } from "./config";
import { nextSeq } from "@/models/Settings";
import type { Types } from "mongoose";
import { randomInt } from "node:crypto";

/** Skor total ITP dari 3 skor section (skala 31-68): rata-rata x 10, dibatasi 310-677. */
export const itpTotal = (l: number, s: number, r: number) => Math.min(677, Math.max(310, Math.round(((l + s + r) / 3) * 10)));
export const validSectionScore = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 31 && n <= 68;

// Tanpa 0/O, 1/I/L, dan U/V agar mudah disalin dari cetakan.
const ABJAD = "23456789ABCDEFGHJKMNPQRSTWXYZ";
const acak = (n: number) => Array.from({ length: n }, () => ABJAD[randomInt(ABJAD.length)]).join("");
/** Nomor sertifikat yang dikenali: baru (acak) dan lama (berurutan, sudah terlanjur dicetak). */
export const CERT_NUMBER = /^EPTA-(?:(?:ITP|OFC|RPT)-\d{4}-\d{4,6}|OFC-\d{4}-[2-9A-HJKMNP-TW-Z]{5}-[2-9A-HJKMNP-TW-Z]{5})$/;

/**
 * Nomor sertifikat resmi acak dan tidak bisa ditebak (buku handoff 8.2): 29^10 kemungkinan per tahun.
 * Nomor berurutan memungkinkan orang membuka sertifikat orang lain dengan mengganti angka terakhir.
 */
export async function certificateNumber(type: "itp" | "sim_report") {
  const y = new Date().getFullYear();
  if (type === "itp") return `EPTA-OFC-${y}-${acak(5)}-${acak(5)}`;
  const seq = await nextSeq(`cert-${type}-${y}`);
  return `EPTA-RPT-${y}-${String(seq).padStart(6, "0")}`;
}

/** Berlaku sampai tanggal yang sama (WIB), sekian tahun setelah tanggal tes. 29 Februari menjadi 28 Februari. 0 tahun = tanpa batas. */
export function berlakuSampai(testDate: Date, years: number) {
  if (!years) return undefined;
  const w = new Date(+testDate + 7 * 3_600_000), y = w.getUTCFullYear() + years, m = w.getUTCMonth(), akhir = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(w.getUTCDate(), akhir), 23, 59, 59) - 7 * 3_600_000);
}
export const kedaluwarsa = (validUntil?: Date | string | null, now = new Date()) => !!validUntil && now > new Date(validUntil);
async function penerbitan(testDate: Date) { const r = await programRules(); return { issuer: r.certificateIssuer || undefined, validUntil: berlakuSampai(testDate, r.certificateYears) }; }

/** Terbitkan/ perbarui sertifikat ITP resmi. Idempoten per registrasi. */
export async function issueItpCertificate(reg: { _id: Types.ObjectId; userId: Types.ObjectId; fullName: string; sessionId: Types.ObjectId }, score: { listening: number; structure: number; reading: number; total: number }, sessionDate: Date) {
  await connectDB();
  const data = { name: reg.fullName, scores: score, testDate: sessionDate };
  const existing = await Certificate.findOne({ registrationId: reg._id });
  if (existing) { existing.data = data; await existing.save(); return existing; }
  return Certificate.create({ userId: reg.userId, type: "itp", number: await certificateNumber("itp"), data, ...(await penerbitan(sessionDate)), registrationId: reg._id });
}

/** Sertifikat dari alur tes resmi baru (L-12). Idempoten per permintaan. A-19: terbit juga bila skor di bawah target. */
export async function issueOfficialCertificate(req: { _id: Types.ObjectId; userId: Types.ObjectId; fullName: string }, score: { listening: number; structure: number; reading: number; total: number }, testDate: Date) {
  await connectDB();
  const data = { name: req.fullName, scores: score, testDate };
  const existing = await Certificate.findOne({ officialRequestId: req._id });
  if (existing) { existing.data = data; await existing.save(); return existing; }
  return Certificate.create({ userId: req.userId, type: "itp", number: await certificateNumber("itp"), data, ...(await penerbitan(testDate)), officialRequestId: req._id });
}

/** Laporan hasil tes simulasi (bukan sertifikat resmi). Idempoten per attempt. */
export async function ensureSimReport(attemptId: Types.ObjectId | string) {
  await connectDB();
  const a = await Attempt.findById(attemptId).lean();
  if (!a || a.status !== "submitted" || a.kind === "trial") return null;
  const hit = await Certificate.findOne({ attemptId: a._id });
  if (hit) return hit;
  const test = await Test.findById(a.testId).select("name").lean();
  const sc = (n: string) => a.sectionScores.find((s) => s.section === n)?.scaled ?? null;
  try {
    return await Certificate.create({
      userId: a.userId, type: "sim_report", number: await certificateNumber("sim_report"), attemptId: a._id,
      data: { testName: test?.name, scores: { listening: sc("listening"), structure: sc("structure"), reading: sc("reading"), total: a.scoreEst }, finishedAt: a.finishedAt },
    });
  } catch { return Certificate.findOne({ attemptId: a._id }); } // balapan: sudah dibuat proses lain
}
