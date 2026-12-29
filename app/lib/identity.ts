import type { Types } from "mongoose";
import { connectDB } from "./db";
import { programRules } from "./config";
import { encryptField, decryptField } from "./crypto";
import { sniffImage } from "./files";
import { HttpError } from "./rbac";
import { audit } from "./audit";
import { notify, notifyAdmins } from "./notify";
import { IdentityCheck, type IdentityDoc } from "@/models/Identity";
import { User } from "@/models/User";

// Cek identitas sebelum tes resmi (buku handoff L-13): dua foto, sebelum waktu tes berjalan. Melanjutkan tes yang terhenti tidak mengulanginya.
const HARI = 86_400_000;
/** Cek berlaku sehari: foto harus diambil menjelang tes, bukan jauh sebelumnya. Izin petugas berlaku sampai dipakai. */
const BERLAKU = HARI;
export const MAX_FOTO = 500 * 1024;
export const KURANG = "Cek identitas belum selesai. Ambil foto identitas dan foto wajah Anda dulu, lalu tekan Mulai tes.";

type Peserta = { _id: Types.ObjectId; role: string; qaTester?: boolean | null };
type Tes = { _id: unknown; kind?: string | null };
type Cek = Pick<IdentityDoc, "doneAt" | "waivedAt"> | null;

export const identityDone = (c: Cek, now = new Date()) => !!c && (!!c.waivedAt || (!!c.doneAt && +now - +c.doneAt < BERLAKU));
export async function identityNeeded(user: Peserta, test: Tes) {
  return test.kind === "final" && user.role === "participant" && !user.qaTester && (await programRules()).identityCheck;
}
const kini = (userId: Types.ObjectId, testId: unknown) => IdentityCheck.findOne({ userId, testId: testId as Types.ObjectId, attemptId: null });

/** Dipanggil saat tes dimulai. Mengembalikan id cek yang dipakai, atau null bila tes ini tidak memerlukannya. */
export async function requireIdentity(user: Peserta, test: Tes) {
  if (!(await identityNeeded(user, test))) return null;
  const c = await kini(user._id, test._id).select("doneAt waivedAt").lean();
  if (!identityDone(c)) throw new HttpError(403, KURANG, "identity_needed");
  return c!._id;
}
export const attachIdentity = (id: Types.ObjectId, attemptId: Types.ObjectId) => IdentityCheck.updateOne({ _id: id }, { $set: { attemptId } });

export async function identityState(user: Peserta, test: Tes) {
  await connectDB();
  if (!(await identityNeeded(user, test))) return { needed: false as const };
  const [c, r, u] = await Promise.all([kini(user._id, test._id).select("-doc.enc -face.enc").lean(), programRules(), User.findById(user._id).select("name").lean()]);
  const segar = (d?: Date | null) => !!d && Date.now() - +d < BERLAKU;
  return { needed: true as const, done: identityDone(c), waived: !!c?.waivedAt, doc: segar(c?.doc?.at), face: segar(c?.face?.at), docType: c?.docType ?? "ktp", consent: !!c?.consentAt, helpAt: c?.helpAt ?? null, name: u?.name ?? "", days: r.identityRetentionDays };
}

export async function savePhoto(user: Peserta, test: Tes, b: { step: "doc" | "face"; docType: "ktp" | "passport"; image: string }) {
  const buf = Buffer.from(b.image, "base64"), mime = sniffImage(buf);
  if (!mime || mime === "image/gif") throw new HttpError(415, "Foto ini tidak bisa dibaca. Ambil fotonya sekali lagi.");
  if (buf.length > MAX_FOTO) throw new HttpError(413, "Ukuran foto terlalu besar. Ambil fotonya sekali lagi.");
  const now = new Date(), isi = { enc: encryptField(buf.toString("base64")), mime, at: now };
  await connectDB();
  const c = await IdentityCheck.findOneAndUpdate({ userId: user._id, testId: test._id, attemptId: null } as never, { $set: { [b.step]: isi, consentAt: now, ...(b.step === "doc" ? { docType: b.docType } : {}) }, $unset: { purgedAt: 1 } }, { upsert: true, returnDocument: "after" });
  const ok = (d?: Date | null) => !!d && +now - +d < BERLAKU;
  const done = ok(c!.doc?.at) && ok(c!.face?.at);
  await IdentityCheck.updateOne({ _id: c!._id }, done ? { $set: { doneAt: now } } : { $unset: { doneAt: 1 } });
  if (done) await audit(user._id, "identity.done", String(c!._id));
}

/** Peserta tidak bisa memotret (kamera rusak, KTP tidak terbaca, kebutuhan akses). Petugas bisa mengizinkan mulai tanpa foto. */
export async function askIdentityHelp(user: Peserta, test: Tes & { name?: string }) {
  await connectDB();
  const old = await kini(user._id, test._id).select("helpAt waivedAt").lean();
  if (old?.waivedAt || (old?.helpAt && Date.now() - +old.helpAt < 5 * 60_000)) return; // jangan membanjiri petugas
  const c = await IdentityCheck.findOneAndUpdate({ userId: user._id, testId: test._id, attemptId: null } as never, { $set: { helpAt: new Date() } }, { upsert: true, returnDocument: "after" });
  const u = await User.findById(user._id).select("name email").lean();
  await notifyAdmins("identity_help", { title: `Identity check help: ${u?.name || u?.email}`, body: `The participant cannot take the photos for ${test.name ?? "the official test"}. Contact them, then allow the test without photos if their identity is confirmed.`, href: "/admin/official-requests#identity" });
  await audit(user._id, "identity.help", String(c!._id));
}

// ---------- Petugas ----------
export async function waiveIdentity(id: string, admin: Types.ObjectId, note: string) {
  await connectDB();
  const c = await IdentityCheck.findOneAndUpdate({ _id: id, attemptId: null }, { $set: { waivedAt: new Date(), waivedBy: admin, waivedNote: note } }, { returnDocument: "after" });
  if (!c) throw new HttpError(409, "This test has already started, or the request no longer exists");
  await notify(c.userId, "identity_ok", { title: "Petugas sudah mengonfirmasi identitas Anda", body: "Anda bisa memulai tes resmi.", href: `/tests/prepare/${c.testId}` });
  await audit(admin, "identity.waive", id, { note });
}
export const bukaFoto = (f: { enc?: string | null; mime?: string | null }) => `data:${f.mime};base64,${decryptField(f.enc!)}`;

/** Job harian: hapus isi foto setelah masa simpannya. Catatan bahwa cek pernah dilakukan tetap ada. */
export async function purgeIdentityPhotos(now = new Date()) {
  await connectDB();
  const batas = new Date(+now - (await programRules()).identityRetentionDays * HARI);
  let n = 0;
  for (const k of ["doc", "face"] as const) n += (await IdentityCheck.updateMany({ [`${k}.at`]: { $lt: batas } } as never, { $unset: { [k]: 1 }, $set: { purgedAt: now } })).modifiedCount;
  return n;
}
