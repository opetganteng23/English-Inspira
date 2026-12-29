// Satu akun contoh untuk SETIAP status di buku handoff (Tabel 3.2 dan 3.3), untuk memeriksa layar peserta. HANYA untuk database pengembangan di komputer sendiri.
// Jalankan: MONGODB_URI=mongodb://127.0.0.1:27017/ei npx tsx scripts/seed-status.ts   (kata sandi semua akun: contoh-1234)
delete process.env.MAIL_USER; delete process.env.MAIL_APP_PASSWORD;
export {}; // modul sendiri, supaya namanya tidak bentrok dengan skrip lain
const DAY = 86_400_000, uri = process.env.MONGODB_URI ?? "";
if (process.env.NODE_ENV === "production" || !/^mongodb:\/\/(127\.0\.0\.1|localhost)/.test(uri)) { console.error("Hanya untuk database lokal (127.0.0.1)."); process.exit(1); }

(async () => {
  const mongoose = (await import("mongoose")).default;
  const { connectDB } = await import("../lib/db");
  const { seedTests } = await import("../lib/seed");
  const { getParam, getLevels } = await import("../lib/config");
  const { gradeAttempt } = await import("../lib/scoring");
  const { computeTopicScores } = await import("../lib/topics");
  const { applyPlacement } = await import("../lib/placement");
  const { hashPassword } = await import("../lib/password");
  const { ensurePlan } = await import("../lib/practice");
  const { HOLD_UNTIL } = await import("../lib/attempt-release");
  const { publishOfficial } = await import("../lib/official");
  const { User } = await import("../models/User");
  const { Institution } = await import("../models/Institution");
  const { Enrollment } = await import("../models/Access");
  const { Test, Attempt } = await import("../models/Test");
  const { TestSeat, TestSession } = await import("../models/Schedule");
  const { Question } = await import("../models/Question");
  const { PracticePlan } = await import("../models/Practice");
  const { OfficialRequest } = await import("../models/Official");
  const { Certificate } = await import("../models/Itp");
  const { Setting } = await import("../models/Settings");
  const { FEATURE_DEFAULTS } = await import("../lib/features");

  await connectDB(); await getLevels(); await seedTests();
  const now = Date.now(), pass = await hashPassword("contoh-1234"), conv = await getParam("score_conversion");
  const inst = (await Institution.findOne({ code: "STATUS" })) ?? (await Institution.create({ name: "Institusi Contoh", code: "STATUS", seats: 50, contractStart: new Date(now - 90 * DAY), contractEnd: new Date(now + 60 * DAY) }));
  const pl = (await Test.findOneAndUpdate({ kind: "placement" }, { scheduled: true }, { returnDocument: "after" }))!, sim = (await Test.findOne({ kind: "sim" }))!;
  const final = (await Test.findOne({ kind: "final" })) ?? (await Test.create({ name: "Tes resmi EPTA (contoh)", kind: "final", sections: pl.sections, secureMode: true, maxAttempts: 0 }));
  const qs = await Question.find({ _id: { $in: pl.sections.flatMap((s) => s.questionIds) } }).lean(), byId = new Map(qs.map((q) => [String(q._id), q]));

  // Semua modul dinyalakan dan satu akun admin dibuat, supaya setiap layar bisa dicoba.
  await Setting.updateOne({ key: "features" }, { value: { ...Object.fromEntries(Object.keys(FEATURE_DEFAULTS).map((k) => [k, true])), programCycles: false } }, { upsert: true });
  await Institution.updateOne({ _id: inst._id }, { $set: { "modules.learning": true, "modules.coaching": true } });
  await User.updateOne({ email: "admin@status.local" }, { $set: { name: "Admin Contoh", givenName: "Admin", surname: "Contoh", role: "admin", status: "active", consentAt: new Date(), emailVerifiedAt: new Date(), passwordHash: pass } }, { upsert: true });

  async function orang(k: string, end = 30) {
    const email = `${k}@status.local`, old = await User.findOne({ email });
    if (old) for (const M of [Attempt, TestSeat, PracticePlan, OfficialRequest, Certificate, Enrollment, User] as unknown as { deleteMany(f: object): Promise<unknown> }[]) await M.deleteMany({ $or: [{ userId: old._id }, { _id: old._id }] });
    const u = await User.create({ email, name: "Raka Pratama", givenName: "Raka", surname: "Pratama", role: "participant", institutionId: inst._id, status: "active", consentAt: new Date(now - 40 * DAY), emailVerifiedAt: new Date(), passwordHash: pass, ...(k === "baru" ? {} : { targetScore: 550, goal: "scholarship" }) });
    await Enrollment.create({ userId: u._id, institutionId: inst._id, startsAt: new Date(now - 60 * DAY), expiresAt: new Date(now + end * DAY) });
    return u;
  }
  type U = Awaited<ReturnType<typeof orang>>;
  async function kursi(u: U, a: number, b: number) { const s = await TestSession.create({ testId: pl._id, label: "Contoh", opensAt: new Date(now + a), closesAt: new Date(now + b), capacity: 5 }); await TestSeat.create({ testId: pl._id, sessionId: s._id, userId: u._id }); }
  async function tes(u: U, t: typeof pl, benar: number[], hari: number, tahan?: boolean) {
    const answers = t.sections.flatMap((s, si) => s.questionIds.map((id, i) => { const q = byId.get(String(id))!, r = i < benar[si]; return { qid: id, choice: r ? q.answerKey : (q.answerKey + 1) % q.options.length, changes: 0, timeSpentSec: 30 }; }));
    const start = new Date(now - hari * DAY), keys = new Map(qs.map((q) => [String(q._id), q.answerKey] as const)), m = new Map(answers.map((a) => [String(a.qid), a.choice as number | undefined] as const));
    const g = gradeAttempt(conv, t.sections.map((s) => ({ name: s.name as never, questionIds: s.questionIds.map(String) })), keys, m);
    const a = await Attempt.create({ userId: u._id, institutionId: inst._id, testId: t._id, kind: t.kind, startedAt: start, sectionStartedAt: start, sectionIdx: 2, answers, ...g, topicScores: computeTopicScores(qs, m, keys), status: "submitted", finishedAt: new Date(+start + 6_900_000), ...(tahan ? { releaseAt: HOLD_UNTIL } : {}) });
    if (t.kind === "placement" && !tahan) await applyPlacement(a);
    return a;
  }
  async function belajar(u: U, n: number) { const p = await ensurePlan(u._id); if (p) await PracticePlan.updateOne({ _id: p._id }, { $set: Object.fromEntries(Array.from({ length: n }, (_, i) => [`sessions.${i}.doneAt`, new Date()])) }); }
  const minta = (u: U, x: object) => OfficialRequest.create({ userId: u._id, institutionId: inst._id, fullName: String(u.name), nameConfirmedAt: new Date(), when: "any", simScore: 556, target: 550, ...x });
  const lulus = async (u: U) => { await tes(u, pl, [7, 5, 6], 40); await belajar(u, 6); await tes(u, sim, [10, 8, 9], 20); await tes(u, sim, [14, 11, 14], 8); };

  await orang("baru");
  await kursi(await orang("terjadwal"), 2 * 3_600_000, DAY);
  await kursi(await orang("siap"), -3_600_000, DAY);
  await kursi(await orang("terlewat"), -3 * DAY, -2 * DAY);
  { const u = await orang("menunggu"); await kursi(u, -DAY, DAY); await tes(u, pl, [7, 5, 6], 0.1, true); }
  { const u = await orang("hasil"); await tes(u, pl, [10, 5, 7], 3); }
  { const u = await orang("belajar"); await tes(u, pl, [10, 5, 7], 3); await belajar(u, 3); }
  { const u = await orang("simulasi"); await tes(u, pl, [7, 5, 6], 9); await belajar(u, 6); }
  { const u = await orang("simulasi1"); await tes(u, pl, [7, 5, 6], 9); await belajar(u, 6); await tes(u, sim, [10, 7, 9], 2); }
  await lulus(await orang("tercapai"));
  { const u = await orang("diminta"); await lulus(u); await minta(u, { status: "asked" }); }
  { const u = await orang("dijadwalkan"); await lulus(u); await minta(u, { status: "booked", opensAt: new Date(now + 6 * DAY), closesAt: new Date(now + 6 * DAY + 4 * 3_600_000), testId: final._id }); }
  { const u = await orang("harini"); await lulus(u); await minta(u, { status: "booked", opensAt: new Date(now - 600_000), closesAt: new Date(now + 4 * 3_600_000), testId: final._id }); }
  { const u = await orang("resmi-terlewat"); await lulus(u); await minta(u, { status: "booked", opensAt: new Date(now - 2 * DAY), closesAt: new Date(now - DAY), testId: final._id }); }
  { const u = await orang("terkirim"); await lulus(u); await minta(u, { status: "sent", sentAt: new Date() }); }
  for (const [k, s] of [["resmi", { listening: 57, structure: 55, reading: 57 }], ["resmi-bawah", { listening: 55, structure: 51, reading: 55 }]] as const) { const u = await orang(k); await lulus(u); const r = await minta(u, { status: "sent", sentAt: new Date(now - 2 * DAY) }); await publishOfficial(String((r as unknown as { _id: unknown })._id), u._id, s); }
  { const u = await orang("berakhir", -2); await tes(u, pl, [10, 5, 7], 30); }
  console.log("Selesai. Masuk dengan <status>@status.local, misalnya baru@status.local atau resmi@status.local.");
  await new Promise((r) => setTimeout(r, 1500)); // beri waktu antrean email selesai
  await mongoose.disconnect(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
