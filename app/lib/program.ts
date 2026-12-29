import type { Types } from "mongoose";
import { connectDB } from "./db";
import { getLevels, programRules } from "./config";
import { cycleState, placementNeeded } from "./cycles";
import { pendingEffectsFilter, releasedFilter, exemptFromDelay, isOrgHold } from "./attempt-release";
import { canStartTest, visibleTestFilter } from "./test-access";
import { seatsFor } from "./schedule-db";
import { scheduleGate, pickGated } from "./schedule";
import { activeEnrollment, endedEnrollment } from "./access";
import { deriveStatus, gapTo, stageOf, LABEL_STATUS } from "./program-status";
import { bestPlanDone, ensurePlan, latestScored, planView, topicRows } from "./practice";
import { currentRequest, deriveOfficial, LABEL_RESMI, lastSim, legacyRegistration } from "./official";
import { namaLevel, type Bagian } from "./istilah";
import { sisaHari } from "./tanggal";
import { featuresFor } from "./features";
import { User } from "@/models/User";
import { Attempt, Test, type AttemptDoc, type TestDoc } from "@/models/Test";
import { Institution } from "@/models/Institution";
import { Certificate } from "@/models/Itp";
import { PracticeSession } from "@/models/Practice";

const info = (t: Pick<TestDoc, "_id" | "name" | "sections" | "screenWatch" | "secureMode">) => ({
  id: String(t._id), name: t.name, screen: !!t.screenWatch, secure: !!t.secureMode,
  questions: t.sections.reduce((n, s) => n + s.questionIds.length, 0),
  minutes: Math.round(t.sections.reduce((n, s) => n + s.durationSec, 0) / 60),
  sections: t.sections.map((s) => ({ name: s.name as Bagian, minutes: Math.round(s.durationSec / 60), questions: s.questionIds.length })),
});

/** Ringkasan satu hasil: skor, level, bagian terkuat dan terlemah, topik terlemah. */
async function resultView(a: AttemptDoc) {
  const levels = await getLevels();
  const level = levels.find((l) => a.scoreEst != null && a.scoreEst >= l.scoreMin && a.scoreEst <= l.scoreMax);
  const secs = a.sectionScores.map((s) => ({ section: s.section as Bagian, raw: s.raw ?? 0, total: s.total ?? 0, scaled: s.scaled ?? 0 }));
  const by = [...secs].sort((x, y) => y.scaled - x.scaled);
  const rows = topicRows(a);
  return {
    id: String(a._id), kind: a.kind ?? "", score: a.scoreEst ?? 0, at: a.finishedAt ?? null, level: namaLevel(level?.name) || null,
    sections: secs, strongest: by[0]?.section ?? null, weakest: by.length > 1 ? by[by.length - 1].section : by[0]?.section ?? null,
    weakTopics: rows.slice(0, 5).map((t) => ({ section: t.section, topic: t.topic, name: t.name, correct: t.correct, total: t.total })),
  };
}

/** Syarat simulasi (A-14). Dipakai halaman dan diperiksa ulang oleh server saat simulasi dimulai. */
export async function simulationGate(user: { _id: Types.ObjectId; role: string; qaTester?: boolean | null }) {
  const need = (await programRules()).sessionsToUnlockSim;
  if (exemptFromDelay(user)) return { open: true, done: need, need };
  const [done, had] = await Promise.all([bestPlanDone(user._id), Attempt.exists({ userId: user._id, kind: "sim" })]);
  return { open: !!had || done >= need, done: Math.min(done, need), need };
}

export async function programFor(userId: Types.ObjectId | string, opts: { ended?: boolean } = {}) {
  await connectDB();
  const now = new Date();
  const u = await User.findById(userId).lean();
  if (!u) return null;
  const [rules, cs, enr, inst, held, latest, running, features] = await Promise.all([
    programRules(), cycleState(u.institutionId),
    opts.ended ? endedEnrollment(u._id) : activeEnrollment(u._id),
    u.institutionId ? Institution.findById(u.institutionId).select("name contactEmail").lean() : null,
    exemptFromDelay(u) ? null : Attempt.findOne({ userId: u._id, kind: "placement", status: "submitted", ...pendingEffectsFilter }).sort({ finishedAt: -1 }).select("releaseAt finishedAt sectionScores.total").lean(),
    latestScored(u._id),
    Attempt.find({ userId: u._id, status: "in_progress", kind: { $in: ["placement", "sim", "final", "practice"] } }).sort({ startedAt: -1 }).select("testId kind sectionIdx startedAt answers.qid").lean(),
    featuresFor(u),
  ]);

  // Tes awal: pilih yang memang dijadwalkan atau terbuka untuk peserta ini.
  const need = placementNeeded(u, cs);
  const run = running.find((a) => a.kind === "placement") ?? null;
  const retake = !!u.placementRetakeAllowed;
  const cands = (need || retake || run) && !held ? await Test.find({ kind: "placement", ...visibleTestFilter(u) }).sort({ testMode: -1, createdAt: 1 }).lean() : [];
  const seats = await seatsFor(u._id, cands.filter((t) => t.scheduled).map((t) => t._id));
  const runTest = run ? cands.find((t) => String(t._id) === String(run.testId)) ?? (await Test.findById(run.testId).lean()) : null;
  const picked = pickGated(cands.map((t) => ({ test: t, gate: scheduleGate(t, u, seats.get(String(t._id)) ?? null, now) })));
  const g = picked?.gate;
  const d = deriveStatus({ pending: !!held, placed: !need, inProgress: !!run, blocked: !!cs.blockedReason, seat: !g ? "none" : g.ok ? "open" : g.state === "upcoming" ? "upcoming" : "closed" });
  const pt = runTest ?? picked?.test ?? null;
  const placement = pt && (d.status === "waiting" || d.status === "ready" || d.missed || retake)
    ? { ...info(pt), opensAt: g?.window?.opensAt ?? null, closesAt: g?.window?.closesAt ?? null, attemptId: run ? String(run._id) : null, currentSection: run ? (pt.sections[run.sectionIdx ?? 0]?.name ?? null) : null, retake: retake && !need } : null;

  const result = latest && d.status === "done" ? await resultView(latest) : null;
  const plan = d.status === "done" && !opts.ended ? await ensurePlan(u._id, latest) : null;

  // Simulasi
  const simGate = await simulationGate(u);
  const [simTests, simAttempts] = d.status === "done" ? await Promise.all([
    Test.find({ kind: "sim", ...visibleTestFilter(u) }).sort({ createdAt: 1 }).lean(),
    Attempt.find({ userId: u._id, kind: "sim" }).sort({ finishedAt: 1, startedAt: 1 }).select("testId status scoreEst finishedAt sectionScores releaseAt").lean(),
  ]) : [[], []];
  const simSeats = await seatsFor(u._id, simTests.filter((t) => t.scheduled).map((t) => t._id));
  const usable = simTests.filter((t) => canStartTest(u, t, { blocked: cs.blockedReason, placementNeeded: need }).ok && scheduleGate(t, u, simSeats.get(String(t._id)) ?? null, now).ok);
  const tries = (id: unknown) => simAttempts.filter((a) => String(a.testId) === String(id)).length;
  // Bergiliran: simulasi yang paling jarang dikerjakan peserta ini didahulukan.
  const simTest = usable.filter((t) => !t.maxAttempts || tries(t._id) < t.maxAttempts).sort((a, b) => tries(a._id) - tries(b._id))[0] ?? null;
  const simRun = running.find((a) => a.kind === "sim") ?? null;
  const simScores = simAttempts.filter((a) => a.status === "submitted" && a.scoreEst != null && (!a.releaseAt || a.releaseAt <= now));
  const limited = rules.simMaxAttempts > 0 && simAttempts.length >= rules.simMaxAttempts;
  const simulation = {
    open: d.status === "done" && simGate.open, done: d.status === "done" ? simGate.done : 0, need: simGate.need, left: Math.max(0, simGate.need - (d.status === "done" ? simGate.done : 0)),
    test: simTest && !limited ? info(simTest) : null, limited, attemptId: simRun ? String(simRun._id) : null,
    last: simScores.length ? { id: String(simScores[simScores.length - 1]._id), score: simScores[simScores.length - 1].scoreEst!, at: simScores[simScores.length - 1].finishedAt ?? null } : null,
  };

  // Tes resmi
  const [req, last, legacy, cert] = await Promise.all([currentRequest(u._id), lastSim(u._id), legacyRegistration(u._id), Certificate.findOne({ userId: u._id, type: "itp" }).sort({ createdAt: -1 }).lean()]);
  const target = u.targetScore ?? null;
  const elig = { lastSim: last?.scoreEst ?? null, target, needsTarget: rules.officialNeedsTarget, simDone: !!last };
  let ost = deriveOfficial(req, elig, now);
  if (!req && legacy) ost = legacy.score != null ? "result" : legacy.date && legacy.date > now ? "booked" : "sent";
  const finalRun = running.find((a) => a.kind === "final") ?? null;
  const official = {
    status: ost, label: LABEL_RESMI[ost], needsTarget: rules.officialNeedsTarget, gap: gapTo(last?.scoreEst, target), lastSim: last?.scoreEst ?? null,
    opensAt: req?.opensAt ?? legacy?.date ?? null, closesAt: req?.closesAt ?? null, place: req?.place ?? legacy?.place ?? null, testId: req?.testId ? String(req.testId) : null, attemptId: finalRun ? String(finalRun._id) : null,
    when: req?.when ?? null, legacy: !req && !!legacy, retake: !!req?.retake, change: req?.change ? { when: req.change.when ?? "any", at: req.change.at ?? null } : null, askedAt: (req as { createdAt?: Date } | null)?.createdAt ?? null,
    canRetake: ost === "result" && !req && !!legacy ? false : ost === "result" && (!rules.officialNeedsTarget || !target || (last?.scoreEst ?? 0) >= target),
    score: req?.score?.total ? { total: req.score.total, listening: req.score.listening ?? 0, structure: req.score.structure ?? 0, reading: req.score.reading ?? 0 } : legacy?.score != null ? { total: legacy.score, listening: legacy.scores?.listening ?? 0, structure: legacy.scores?.structure ?? 0, reading: legacy.scores?.reading ?? 0 } : null,
  };

  // Tes awal dan simulasi yang sudah diumumkan, dari yang terlama: grafik progres dan selisih per bagian.
  const scores = await Attempt.find({ userId: u._id, status: "submitted", kind: { $in: ["placement", "sim"] }, scoreEst: { $ne: null }, ...releasedFilter() }).sort({ finishedAt: 1 }).select("kind scoreEst finishedAt sectionScores").lean();
  const saved = plan ? await PracticeSession.findOne({ userId: u._id, status: "active", "items.choice": { $exists: true } }).sort({ createdAt: -1 }).lean() : null;
  const score = official.score?.total ?? result?.score ?? (d.status === "done" ? u.currentScoreEst ?? null : null);
  return {
    now, status: d.status, label: LABEL_STATUS[d.status], paused: d.paused, missed: d.missed, periodClosed: d.periodClosed,
    stage: stageOf({ status: d.status, simOpen: simulation.open, official: ost }),
    name: u.name ?? "", email: u.email, firstName: u.givenName || (u.name ?? "").split(" ")[0] || "",
    institution: inst ? { name: inst.name } : null,
    access: { ended: !!opts.ended, startsAt: enr?.startsAt ?? null, endsAt: enr?.expiresAt ?? null, daysLeft: enr?.expiresAt && !opts.ended ? sisaHari(enr.expiresAt, now) : null, askedAt: u.extensionAskedAt ?? null },
    target, goal: u.goal ?? null, education: u.education ?? null,
    onboarding: { goal: u.onboarding?.goal ?? (u.goal ? "done" : null), target: u.onboarding?.target ?? (u.targetScore ? "done" : null), sample: u.onboarding?.sample ?? null },
    prep: { device: !!u.prep?.device, sample: !!u.prep?.sample, rules: !!u.prep?.rules },
    placement, pending: held ? { id: String(held._id), submittedAt: held.finishedAt ?? null, releaseAt: isOrgHold(held.releaseAt) ? null : held.releaseAt ?? null, questions: held.sectionScores.reduce((n, s) => n + (s.total ?? 0), 0) } : null,
    result, score, gap: gapTo(score, target),
    plan: planView(plan), savedSession: saved ? { id: String(saved._id), title: saved.title ?? "Latihan", left: saved.items.filter((i) => i.choice == null).length } : null,
    history: scores.map((a) => ({ id: String(a._id), kind: a.kind ?? "", score: a.scoreEst!, at: a.finishedAt ?? null, sections: a.sectionScores.map((s) => ({ section: s.section as Bagian, raw: s.raw ?? 0, total: s.total ?? 0, scaled: s.scaled ?? 0 })) })),
    simulation, official, certificate: cert ? { id: String(cert._id), number: cert.number } : null,
    features: { counselor: features.aiCounselor, coaching: features.coaching, learning: features.learning, externalResults: features.externalResults }, counselorBeforeResult: rules.counselorBeforeResult,
  };
}
export type Program = NonNullable<Awaited<ReturnType<typeof programFor>>>;
/** Bentuk yang diterima klien: tanggal menjadi teks. */
type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
export type ProgramJson = Json<Program>;
