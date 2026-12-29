import type { Types } from "mongoose";
import { connectDB } from "./db";
import { programRules } from "./config";
import { HttpError } from "./rbac";
import { audit } from "./audit";
import { notify, notifyAdmins } from "./notify";
import { enqueueMail } from "./mailq";
import { hariKe, tglHari, jamId } from "./tanggal";
import { activeEnrollment } from "./access";
import { OfficialRequest, type OfficialDoc } from "@/models/Official";
import { User } from "@/models/User";
import { ItpRegistration, ItpSession, Certificate } from "@/models/Itp";
import { Attempt, Test } from "@/models/Test";
import { releasedFilter } from "./attempt-release";

// Status tes resmi (buku handoff Tabel 3.3). Diturunkan di satu tempat ini; halaman tidak menghitungnya sendiri.
export type OfficialStatus = "locked" | "ready" | "asked" | "booked" | "day" | "missed" | "sent" | "result";
export const LABEL_RESMI: Record<OfficialStatus, string> = { locked: "Terkunci", ready: "Bisa diminta", asked: "Menunggu jadwal", booked: "Terjadwal", day: "Hari ini", missed: "Terlewat", sent: "Menunggu skor", result: "Selesai" };
/** Perpindahan yang diperbolehkan. Di luar daftar ini ditolak server. */
export const ALLOWED: Record<OfficialStatus, OfficialStatus[]> = { locked: ["ready"], ready: ["asked"], asked: ["booked", "ready"], booked: ["day", "missed", "booked"], day: ["sent", "missed", "booked"], missed: ["asked"], sent: ["result"], result: ["ready"] };

type Req = Pick<OfficialDoc, "status" | "opensAt" | "closesAt"> & { attemptId?: unknown };
export function deriveOfficial(req: Req | null, x: { lastSim: number | null; target: number | null; needsTarget: boolean; simDone: boolean }, now = new Date()): OfficialStatus {
  if (req && req.status !== "cancelled") {
    if (req.status === "asked") return "asked";
    if (req.status === "sent") return "sent";
    if (req.status === "result") return "result";
    if (req.attemptId) return "day"; // sudah mulai mengerjakan: tidak pernah menjadi "terlewat"
    if (req.closesAt && now > req.closesAt) return "missed";
    if (req.opensAt && (now >= req.opensAt || hariKe(req.opensAt) === hariKe(now))) return "day";
    return "booked";
  }
  return eligible(x) ? "ready" : "locked";
}
/** Satu simulasi selesai. Bila `officialNeedsTarget` menyala, skornya juga harus mencapai target yang tersimpan sekarang (A-16; dimatikan OPET 30 Des 2026). */
export function eligible(x: { lastSim: number | null; target: number | null; needsTarget: boolean; simDone: boolean }) {
  if (!x.simDone || x.lastSim == null) return false;
  return !x.needsTarget || x.target == null || x.lastSim >= x.target;
}

export async function lastSim(userId: Types.ObjectId | string) {
  return Attempt.findOne({ userId, status: "submitted", kind: "sim", ...releasedFilter() }).sort({ finishedAt: -1 }).select("scoreEst finishedAt sectionScores topicScores").lean();
}

/** Permintaan terbaru peserta. Skor resmi dari alur lama (sesi EPTA di lokasi) ikut terbaca sebagai "result"/"booked". */
export async function currentRequest(userId: Types.ObjectId | string) {
  await connectDB();
  const r = await OfficialRequest.findOne({ userId, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).lean();
  return r;
}
/** Pendaftaran lewat alur lama (menu "Official EPTA Test"), agar peserta yang sudah terdaftar tidak kehilangan jadwalnya. */
export async function legacyRegistration(userId: Types.ObjectId | string) {
  const g = await ItpRegistration.findOne({ userId, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).lean();
  if (!g) return null;
  const s = await ItpSession.findById(g.sessionId).lean();
  const cert = g.certificateId ? await Certificate.findById(g.certificateId).select("number").lean() : null;
  return { status: g.status, date: s?.date ?? null, place: s?.place ?? null, score: g.score?.total ?? null, scores: g.score ?? null, certNumber: cert?.number ?? null, fullName: g.fullName };
}

/** Minta jadwal (6.2): syarat diperiksa berurutan dan berhenti pada syarat pertama yang tidak terpenuhi. */
export async function requestOfficial(userId: Types.ObjectId, b: { nameConfirmed: boolean; when: "weekday" | "weekend" | "any"; reason?: string }) {
  await connectDB();
  if (!(await activeEnrollment(userId))) throw new HttpError(403, "Masa akses Anda sudah berakhir. Minta perpanjangan dulu ke institusi Anda.", "access_ended");
  const [user, rules, sim, cur] = await Promise.all([User.findById(userId).lean(), programRules(), lastSim(userId), currentRequest(userId)]);
  if (!user) throw new HttpError(401, "Not signed in");
  const elig = { lastSim: sim?.scoreEst ?? null, target: user.targetScore ?? null, needsTarget: rules.officialNeedsTarget, simDone: !!sim };
  const st = deriveOfficial(cur, elig);
  const retake = st === "result", missed = st === "missed";
  if (!retake && !missed && st !== "ready" && st !== "locked") throw new HttpError(409, "Permintaan Anda sebelumnya masih berjalan. Lihat statusnya di halaman Tes resmi.");
  if (!missed && !eligible(elig)) {
    if (!sim) throw new HttpError(403, `Selesaikan satu simulasi dulu. Tes resmi terbuka ${rules.officialNeedsTarget ? "saat skor simulasi mencapai target Anda" : "setelah itu"}.`);
    throw new HttpError(403, `Skor simulasi terakhir Anda ${sim.scoreEst}, tinggal ${Math.max(1, (user.targetScore ?? 0) - (sim.scoreEst ?? 0))} poin lagi menuju ${user.targetScore}.`);
  }
  if (!b.nameConfirmed) throw new HttpError(400, "Periksa nama Anda dulu, lalu centang kotak ini.");
  if (!user.name?.trim()) throw new HttpError(400, "Isi nama Anda di Profil dulu. Nama itu dicetak di sertifikat.");
  if (missed && cur) await OfficialRequest.updateOne({ _id: cur._id }, { $set: { status: "cancelled" }, $push: { history: { at: new Date(), from: "missed", to: "asked", note: "Peserta meminta jadwal baru" } } });
  const r = await OfficialRequest.create({ userId, institutionId: user.institutionId, status: "asked", retake, fullName: user.name, nameConfirmedAt: new Date(), when: b.when, reason: b.reason || undefined, simScore: sim?.scoreEst, target: user.targetScore, history: [{ at: new Date(), from: missed ? "missed" : retake ? "result" : "ready", to: "asked", by: userId }] });
  await audit(userId, "official.request", String(r._id), { retake, missed });
  await notifyAdmins("official_request", { title: `Official test request${retake ? " (retake)" : missed ? " (after a missed schedule)" : ""}: ${user.name}`, body: `Preferred time: ${b.when}. Simulation score ${sim?.scoreEst ?? "-"}, target ${user.targetScore ?? "-"}.`, href: "/admin/official-requests" });
  return r.toObject();
}

export async function cancelOfficial(userId: Types.ObjectId) {
  const cur = await currentRequest(userId);
  if (!cur || cur.status !== "asked") throw new HttpError(409, "Permintaan ini sudah dijadwalkan, jadi tidak bisa dibatalkan dari sini. Hubungi admin lewat Bantuan.");
  await OfficialRequest.updateOne({ _id: cur._id, status: "asked" }, { $set: { status: "cancelled" }, $push: { history: { at: new Date(), from: "asked", to: "ready", by: userId } } });
  await audit(userId, "official.cancel", String(cur._id));
}

/** Ganti jadwal: hanya permintaan. Jadwal lama tetap berlaku sampai penyelenggara menerbitkan yang baru. */
export async function askChange(userId: Types.ObjectId, b: { when: "weekday" | "weekend" | "any"; reason?: string }) {
  const cur = await currentRequest(userId);
  if (!cur || cur.status !== "booked" || (cur.closesAt && cur.closesAt < new Date())) throw new HttpError(409, "Belum ada jadwal yang bisa diganti.");
  await OfficialRequest.updateOne({ _id: cur._id }, { $set: { change: { when: b.when, reason: b.reason || undefined, at: new Date() } } });
  await notifyAdmins("official_change", { title: `Schedule change requested: ${cur.fullName}`, body: b.reason || `Preferred time: ${b.when}`, href: "/admin/official-requests" });
}

/**
 * Tes akhir (kind "final") hanya dibuka oleh jadwal tes resmi milik peserta itu, atau oleh jadwal kursi yang dibuat admin.
 * Dipakai daftar tes dan diperiksa ulang saat tes dimulai.
 */
export async function officialGate(user: { _id: Types.ObjectId; role: string; qaTester?: boolean | null }, test: { _id: unknown; scheduled?: boolean | null }) {
  if (user.role !== "participant" || user.qaTester || test.scheduled) return { ok: true as const, req: null };
  const r = await currentRequest(user._id);
  if (!r || r.status !== "booked" || String(r.testId) !== String(test._id)) return { ok: false as const, reason: "Tes resmi terbuka setelah penyelenggara menerbitkan jadwal Anda.", req: null };
  const now = new Date();
  if (r.opensAt && now < r.opensAt) return { ok: false as const, reason: `Tes resmi Anda dibuka ${tglHari(r.opensAt)}, ${jamId(r.opensAt)}.`, req: r };
  if (r.closesAt && now > r.closesAt && !r.attemptId) return { ok: false as const, reason: "Jadwal tes resmi Anda sudah lewat. Minta jadwal baru di halaman Tes resmi.", req: r };
  return { ok: true as const, req: r };
}

// ---------- Penyelenggara ----------
export async function bookOfficial(id: string, admin: Types.ObjectId, b: { opensAt: Date; closesAt: Date; place?: string; testId?: string | null }) {
  await connectDB();
  const r = await OfficialRequest.findById(id);
  if (!r) throw new HttpError(404, "Request not found");
  if ((r.status !== "asked" && r.status !== "booked") || r.attemptId) throw new HttpError(409, "Only open requests can be scheduled");
  if (b.closesAt <= b.opensAt) throw new HttpError(400, "The closing time must be after the opening time");
  if (!b.testId && !b.place?.trim()) throw new HttpError(400, "Choose a test in the app, or fill in the venue");
  if (b.testId && !(await Test.exists({ _id: b.testId, kind: "final", active: true }))) throw new HttpError(400, "Choose an active test of kind Final");
  const again = r.status === "booked";
  r.history.push({ at: new Date(), from: r.status, to: "booked", by: admin });
  r.set({ status: "booked", opensAt: b.opensAt, closesAt: b.closesAt, place: b.place?.trim() || undefined, testId: b.testId || undefined, change: undefined });
  await r.save();
  const u = await User.findById(r.userId).select("email").lean();
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/itp`;
  if (u) await enqueueMail(u.email, "official_schedule", { opensAt: b.opensAt, closesAt: b.closesAt, place: b.place ?? "", inApp: !!b.testId, changed: again, link }, { priority: 2 });
  await notify(r.userId, "official_schedule", { title: again ? "Jadwal tes resmi Anda berubah" : "Jadwal tes resmi Anda sudah terbit", body: `${tglHari(b.opensAt)}, ${jamId(b.opensAt)}`, href: "/itp" });
  await audit(admin, "official.book", id, { opensAt: b.opensAt, again });
  return r;
}

/** Kejadian "jawaban dikirim": dipanggil saat percobaan tes resmi selesai, atau oleh penyelenggara untuk tes di lokasi. */
export async function markSent(filter: { _id?: string; attemptId?: Types.ObjectId | string }, by?: Types.ObjectId) {
  await connectDB();
  const r = await OfficialRequest.findOneAndUpdate({ ...filter, status: "booked" } as never, { $set: { status: "sent", sentAt: new Date() }, $push: { history: { at: new Date(), from: "booked", to: "sent", ...(by ? { by } : {}) } } }, { returnDocument: "after" });
  return r;
}

export async function publishOfficial(id: string, admin: Types.ObjectId, s: { listening: number; structure: number; reading: number }) {
  await connectDB();
  const { itpTotal, validSectionScore, issueOfficialCertificate } = await import("./certificates");
  if (![s.listening, s.structure, s.reading].every(validSectionScore)) throw new HttpError(400, "Section scores must be whole numbers from 31 to 68");
  const r = await OfficialRequest.findById(id);
  if (!r) throw new HttpError(404, "Request not found");
  if (r.status !== "sent" && r.status !== "result") throw new HttpError(409, "Mark the test as taken before publishing a score");
  const first = r.status === "sent";
  const total = itpTotal(s.listening, s.structure, s.reading);
  const cert = await issueOfficialCertificate({ _id: r._id, userId: r.userId, fullName: r.fullName }, { ...s, total }, r.sentAt ?? r.opensAt ?? new Date());
  r.history.push({ at: new Date(), from: r.status, to: "result", by: admin });
  r.set({ status: "result", score: { ...s, total }, scoredAt: new Date(), certificateId: cert._id });
  await r.save();
  if (first) {
    const u = await User.findById(r.userId).select("email").lean();
    if (u) await enqueueMail(u.email, "official_result", { link: `${process.env.APP_URL ?? "http://localhost:3000"}/certificates` }, { priority: 2 });
    await notify(r.userId, "official_result", { title: "Skor resmi dan sertifikat Anda sudah terbit", href: "/certificates" }, String(r._id));
  }
  await audit(admin, "official.publish", id, { total });
  return r;
}
