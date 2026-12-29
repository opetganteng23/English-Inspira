import { cache } from "react";
import { connectDB } from "./db";
import { maskName } from "./crypto";
import { CERT_NUMBER, kedaluwarsa } from "./certificates";
import { programRules } from "./config";
import { Certificate } from "@/models/Itp";
import { User } from "@/models/User";

/** Data yang boleh dilihat siapa pun (L-14): nama, jenis tes, tanggal, nomor, dan skor bila diizinkan pemiliknya. Halaman dan gambar pratinjau memakai fungsi yang sama. */
export const cekSertifikat = cache(async (number: string) => {
  if (!CERT_NUMBER.test(number)) return null;
  await connectDB();
  const c = await Certificate.findOne({ number }).lean();
  if (!c) return null;
  const d = (c.data ?? {}) as { name?: string; testDate?: Date | string; finishedAt?: Date | string; scores?: { total?: number } };
  const nama = d.name ?? (await User.findById(c.userId).select("name").lean())?.name ?? "", resmi = c.type === "itp";
  return { resmi, nomor: c.number, nama: resmi ? nama || "-" : nama ? maskName(nama) : "-", skor: c.showScore === false ? null : d.scores?.total ?? null, tanggal: d.testDate ?? d.finishedAt ?? c.issuedAt, penerbit: resmi ? c.issuer || (await programRules()).certificateIssuer || "English Inspira" : null, berlaku: c.validUntil ?? null, habis: kedaluwarsa(c.validUntil) };
});
