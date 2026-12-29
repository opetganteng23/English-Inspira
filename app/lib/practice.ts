import { isValidObjectId, type Types } from "mongoose";
import { connectDB } from "./db";
import { programRules } from "./config";
import { HttpError } from "./rbac";
import { releasedFilter } from "./attempt-release";
import { isLearningTopic } from "./topics";
import { topicName } from "./topic-names";
import { CONTOH_AWAL, contohById, contohUntuk, kunciTopik, TOPIK_BAWAAN } from "./contoh-soal";
import { BAGIAN, HARI6_LENGKAP, namaBagian, type Bagian } from "./istilah";
import { Attempt, Test, type AttemptDoc } from "@/models/Test";
import { Question, QuestionGroup } from "@/models/Question";
import { PracticePlan, PracticeRetry, PracticeSession, type PracticePlanDoc, type PracticeSessionDoc } from "@/models/Practice";
import { User } from "@/models/User";

// Latihan (buku handoff L-09): rencana enam sesi, tanpa timer, petunjuk sebelum menjawab, pembahasan sesudahnya.

const SECTION_OF: Record<string, Bagian> = { grammar: "structure", structure: "structure", listening: "listening", reading: "reading" };
export const sectionOfSkill = (skill?: string | null): Bagian | null => SECTION_OF[(skill ?? "").toLowerCase()] ?? null;

export type TopicRow = { section: Bagian; topic: string; name: string; correct: number; total: number };
/** Rincian topik satu hasil tes, dari yang terlemah. Label bagian (part-a/b/c) bukan topik. */
export function topicRows(a: Pick<AttemptDoc, "topicScores"> | null | undefined): TopicRow[] {
  return (a?.topicScores ?? [])
    .filter((t) => t.skill && t.topic && isLearningTopic({ skill: t.skill, topic: t.topic }) && !/^part-[abc]$/.test(t.topic))
    .map((t) => ({ section: sectionOfSkill(t.skill), topic: t.topic!, name: topicName(t.topic!), correct: t.correct ?? 0, total: t.total ?? 0 }))
    .filter((t): t is TopicRow => !!t.section && t.total > 0)
    .sort((x, y) => x.correct / x.total - y.correct / y.total || y.total - x.total);
}

export type PlanSession = { day: number; section: Bagian; topic: string; minutes: number; doneAt?: Date | null };
const MENIT: Record<number, [number, number]> = { 15: [5, 15], 30: [10, 20], 45: [15, 30] };
/** Enam sesi: dua topik terlemah bergantian lima hari, lalu satu sesi yang lebih panjang dari bagian lain (biasanya bacaan). */
export function buildSessions(rows: { section: Bagian; topic: string }[], perDay: number): PlanSession[] {
  const list = rows.length ? rows : TOPIK_BAWAAN.structure.slice(0, 2).map((topic) => ({ section: "structure" as Bagian, topic }));
  const a = list[0], b = list.find((r) => r.topic !== a.topic) ?? a;
  const long = list.find((r) => r.section === "reading" && r.topic !== a.topic && r.topic !== b.topic) ?? list.find((r) => r.section !== a.section && r.topic !== b.topic) ?? { section: "reading" as Bagian, topic: "inference" };
  const [short, lon] = MENIT[perDay] ?? MENIT[15];
  return [a, b, a, b, a, long].map((r, day) => ({ day, section: r.section, topic: r.topic, minutes: day === 5 ? lon : short }));
}
export const doneCount = (p: { sessions: { doneAt?: Date | null }[] } | null | undefined) => p?.sessions.filter((s) => s.doneAt).length ?? 0;

/** Hasil tes terakhir yang sudah diumumkan (tes awal, simulasi, atau tes resmi di aplikasi): dasar rencana dan urutan topik. */
export async function latestScored(userId: Types.ObjectId | string) {
  await connectDB();
  return Attempt.findOne({ userId, status: "submitted", kind: { $in: ["placement", "sim", "final"] }, ...releasedFilter() }).sort({ finishedAt: -1 }).lean();
}

/**
 * Rencana aktif peserta; dibuat dari hasil terbaru bila belum ada. Rencana yang sudah selesai diganti bila ada hasil baru
 * atau minggu sudah berganti. Rencana yang belum disentuh ikut diperbarui saat hasil baru keluar.
 */
export async function ensurePlan(userId: Types.ObjectId | string, latest?: AttemptDoc | null): Promise<PracticePlanDoc | null> {
  const last = latest === undefined ? await latestScored(userId) : latest;
  const cur = await PracticePlan.findOne({ userId, active: true }).sort({ createdAt: -1 }).lean();
  if (!cur && !last) {
    // Hasil dari luar aplikasi (PURE/OCE) tidak punya rincian topik, tetapi peserta tetap mendapat rencana.
    const u = await User.findById(userId).select("placementAttemptId").lean();
    if (!u?.placementAttemptId) return null;
  }
  const done = doneCount(cur), all = !!cur && done >= cur.sessions.length;
  const newer = !!cur && !!last && String(cur.basedOnAttemptId ?? "") !== String(last._id);
  const lastDone = cur ? Math.max(0, ...cur.sessions.map((s) => +(s.doneAt ?? 0))) : 0;
  const nextWeek = all && Date.now() - lastDone > 6 * 86_400_000;
  if (cur && !(newer && (all || done === 0)) && !nextWeek) return cur;
  const per = cur?.minutesPerDay ?? 15;
  const fresh = { minutesPerDay: per, sessions: buildSessions(topicRows(last), per), ...(last ? { basedOnAttemptId: last._id } : {}), remindMonday: cur?.remindMonday ?? true };
  if (cur && done === 0) {
    await PracticePlan.updateOne({ _id: cur._id }, { $set: fresh, $unset: { proposal: 1, previous: 1 } });
    return PracticePlan.findById(cur._id).lean();
  }
  if (cur) await PracticePlan.updateOne({ _id: cur._id }, { active: false });
  return (await PracticePlan.create({ userId, ...fresh })).toObject();
}

/** Rencana yang pernah diselesaikan cukup membuka simulasi sekali untuk seterusnya; sesudahnya simulasi tidak terkunci lagi. */
export async function bestPlanDone(userId: Types.ObjectId | string) {
  const all = await PracticePlan.find({ userId }).select("sessions.doneAt").lean();
  return all.reduce((m, p) => Math.max(m, doneCount(p)), 0);
}

// ---------- Soal ----------
/** Soal yang dipakai tes awal, simulasi, atau tes resmi tidak pernah muncul di Latihan, supaya isinya tidak bocor. */
async function reservedIds() {
  return Test.distinct("sections.questionIds", { kind: { $in: ["placement", "sim", "final"] } });
}
const shuffled = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

export async function pickItems(userId: Types.ObjectId | string, section: Bagian, topic: string, n: number): Promise<string[]> {
  const reserved = await reservedIds();
  const bank = await Question.find({ section, status: "published", _id: { $nin: reserved }, explanation: { $nin: [null, ""] }, "tags.topic": { $in: [topic, kunciTopik(topic)] } }).select("_id").limit(200).lean();
  const pool = [...bank.map((q) => `q:${q._id}`)];
  // Soal yang belum pernah dilihat didahulukan.
  const seen = new Set((await PracticeSession.find({ userId, topic }).sort({ createdAt: -1 }).limit(20).select("items.ref").lean()).flatMap((s) => s.items.map((i) => i.ref)));
  const order = (refs: string[]) => { const s = shuffled(refs); return [...s.filter((r) => !seen.has(r)), ...s.filter((r) => seen.has(r))]; };
  const out = order(pool).slice(0, n);
  if (out.length < n) out.push(...order(contohUntuk(section, topic).map((c) => `c:${c.id}`)).slice(0, n - out.length));
  return out;
}

export type ItemView = {
  ref: string; section: Bagian; topic: string; stem: string; options: string[]; hint: string;
  passage: { title: string; html: string } | null; audio: { url: string | null; script: string | null } | null; assetIds: string[];
  /** Hanya setelah dijawab. */
  answer?: { choice: number; correct: boolean; key: number; explanation: string; transcript: string | null };
};
type Loaded = Omit<ItemView, "answer"> & { key: number; explanation: string; transcript: string | null };
const HINT: Record<Bagian, string> = {
  listening: "Dengarkan kalimat pembicara terakhir. Jawabannya sering ada di sana dengan kata yang berbeda.",
  structure: "Cari subjek dan kata kerja utamanya dulu, baru lihat bagian yang kosong.",
  reading: "Baca pertanyaannya dulu, lalu cari kalimat yang menyebut hal yang sama.",
};
const escHtml = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function loadItems(refs: string[]): Promise<Map<string, Loaded>> {
  await connectDB();
  const out = new Map<string, Loaded>();
  for (const ref of refs) {
    const c = ref.startsWith("c:") ? contohById.get(ref.slice(2)) : undefined;
    if (c) out.set(ref, { ref, section: c.section, topic: c.topic, stem: c.stem, options: c.options, hint: c.petunjuk, passage: c.bacaan ? { title: c.bacaan.judul, html: c.bacaan.paragraf.map((p) => `<p>${escHtml(p)}</p>`).join("") } : null, audio: c.naskah ? { url: null, script: c.naskah } : null, assetIds: [], key: c.key, explanation: c.pembahasan, transcript: c.naskah ?? null });
  }
  const ids = refs.filter((r) => r.startsWith("q:")).map((r) => r.slice(2)).filter((x) => isValidObjectId(x));
  if (ids.length) {
    const qs = await Question.find({ _id: { $in: ids } }).lean();
    const groups = new Map((await QuestionGroup.find({ _id: { $in: qs.flatMap((q) => (q.groupId ? [q.groupId] : [])) } }).lean()).map((g) => [String(g._id), g]));
    const { Audio } = await import("@/models/Audio");
    const audios = new Map((await Audio.find({ _id: { $in: [...groups.values()].flatMap((g) => (g.audioId ? [g.audioId] : [])) } }).select("transcript").lean()).map((a) => [String(a._id), a as { transcript?: string | null }]));
    for (const q of qs) {
      const g = q.groupId ? groups.get(String(q.groupId)) : undefined, ref = `q:${q._id}`;
      out.set(ref, {
        ref, section: q.section as Bagian, topic: q.tags?.find((t) => isLearningTopic(t as never))?.topic ?? q.type, stem: q.stem, options: q.options as string[], hint: q.hint || HINT[q.section as Bagian],
        passage: g?.passageHtml ? { title: g.passageTitle ?? "", html: g.passageHtml } : null,
        audio: g?.audioId ? { url: `/api/practice/audio/${g.audioId}`, script: null } : null,
        assetIds: (q.assetIds ?? []).map(String), key: q.answerKey, explanation: q.explanation ?? "", transcript: g?.audioId ? audios.get(String(g.audioId))?.transcript ?? null : null,
      });
    }
  }
  return out;
}

export async function sessionView(s: PracticeSessionDoc) {
  const m = await loadItems(s.items.map((i) => i.ref));
  const items: ItemView[] = s.items.flatMap((i) => {
    const q = m.get(i.ref);
    if (!q) return [];
    const { key, explanation, transcript, ...pub } = q;
    return [{ ...pub, topic: topicName(pub.topic), ...(i.choice != null ? { answer: { choice: i.choice, correct: !!i.correct, key, explanation, transcript } } : {}) }];
  });
  const correct = items.filter((i) => i.answer?.correct).length;
  // Soal khusus topik ini belum cukup di bank soal, jadi diisi soal lain dari bagian yang sama. Halaman mengatakannya terus terang.
  const topik = s.topic ? kunciTopik(s.topic) : null, campur = !!topik && (s.kind === "plan" || s.kind === "topic") && [...m.values()].some((q) => kunciTopik(q.topic) !== topik);
  return { id: String(s._id), kind: s.kind, title: s.title ?? "Latihan", campur, section: (s.section ?? null) as Bagian | null, status: s.status, planDay: s.planDay ?? null, dayName: s.planDay != null ? HARI6_LENGKAP[s.planDay] : null, items, correct, wrong: items.filter((i) => i.answer && !i.answer.correct).length };
}

/** Mulai sesi. Sesi yang masih tersimpan digantikan (hanya satu sesi yang disimpan). */
export async function startSession(userId: Types.ObjectId, b: { kind: "plan" | "topic" | "sample" | "retry"; section?: Bagian; topic?: string; refs?: string[] }) {
  await connectDB();
  const rules = await programRules();
  let base: { kind: "plan" | "topic" | "sample" | "retry"; planDay?: number; section?: Bagian; topic?: string; title: string; refs: string[] };
  if (b.kind === "sample") {
    const refs = b.section ? contohUntuk(b.section, TOPIK_BAWAAN[b.section][0]).slice(0, 1).map((c) => `c:${c.id}`) : CONTOH_AWAL.map((x) => `c:${x}`);
    base = { kind: "sample", title: b.section ? `Contoh soal ${namaBagian(b.section)}` : "Contoh soal", refs, ...(b.section ? { section: b.section } : {}) };
  } else if (b.kind === "retry") {
    const rows = await PracticeRetry.find({ userId }).sort({ createdAt: 1 }).limit(10).lean();
    const refs = rows.map((r) => r.ref).filter((r) => !b.refs?.length || b.refs.includes(r));
    if (!refs.length) throw new HttpError(409, "Belum ada soal untuk diulang.");
    base = { kind: "retry", title: "Soal untuk diulang", refs };
  } else {
    const plan = await ensurePlan(userId);
    if (!plan) throw new HttpError(409, "Latihan sesuai kebutuhan Anda terbuka setelah hasil tes awal keluar.");
    const next = b.kind === "plan" ? plan.sessions.find((s) => !s.doneAt) : null;
    if (b.kind === "plan" && !next) throw new HttpError(409, "Keenam sesi minggu ini sudah selesai. Pilih topik lain untuk terus berlatih.");
    const section = (next?.section ?? b.section) as Bagian | undefined, topic = next?.topic ?? b.topic;
    if (!section || !topic || !BAGIAN.includes(section)) throw new HttpError(400, "Pilih topiknya dulu.");
    const n = rules.questionsPerSession * (b.kind === "plan" ? Math.max(1, Math.round((plan.minutesPerDay ?? 15) / 15)) : 1);
    base = { kind: b.kind, section, topic, title: topicName(topic), refs: await pickItems(userId, section, topic, n), ...(next ? { planDay: next.day } : {}) };
  }
  await PracticeSession.updateMany({ userId, status: "active" }, { status: "replaced" });
  const { refs, ...rest } = base;
  return (await PracticeSession.create({ userId, ...rest, items: refs.map((ref) => ({ ref })) })).toObject();
}

export async function mySession(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw new HttpError(404, "Sesi latihan ini tidak ditemukan.");
  await connectDB();
  const s = await PracticeSession.findOne({ _id: id, userId });
  if (!s) throw new HttpError(404, "Sesi latihan ini tidak ditemukan.");
  return s;
}

/** Jawab satu soal. Jawaban pertama yang dicatat; sesi selesai saat semua soal terjawab, walau ada yang keliru (A-13). */
export async function answerItem(userId: Types.ObjectId, id: string, ref: string, choice: number) {
  const s = await mySession(userId, id);
  if (s.status === "replaced") throw new HttpError(409, "Sesi ini sudah digantikan sesi yang lebih baru.");
  let finished = false;
  const item = s.items.find((i) => i.ref === ref);
  if (!item) throw new HttpError(404, "Soal ini tidak ada di sesi Anda.");
  if (item.choice == null) {
    const q = (await loadItems([ref])).get(ref);
    if (!q || choice < 0 || choice >= q.options.length) throw new HttpError(400, "Pilih salah satu jawaban dulu.");
    item.choice = choice; item.correct = choice === q.key; item.at = new Date();
    if (s.kind !== "sample") {
      if (item.correct) await PracticeRetry.deleteOne({ userId, ref });
      else await PracticeRetry.updateOne({ userId, ref }, { $setOnInsert: { section: q.section, topic: q.topic, label: q.stem.slice(0, 160) } }, { upsert: true });
    }
    if (s.items.every((i) => i.choice != null)) {
      s.status = "done"; s.finishedAt = new Date(); finished = true;
      if (s.kind === "plan" && s.planDay != null) await PracticePlan.updateOne({ userId, active: true, sessions: { $elemMatch: { day: s.planDay, topic: s.topic, doneAt: null } } }, { $set: { "sessions.$.doneAt": new Date() } });
      if (s.kind === "sample") await User.updateOne({ _id: userId }, { $set: { "onboarding.sample": "done", "prep.sample": new Date() } });
    }
    await s.save();
  }
  return { session: s.toObject(), finished };
}

type PlanChange = { action: "minutes"; minutes: 15 | 30 | 45 } | { action: "remind"; on: boolean } | { action: "accept" | "reject" | "undo" };
/** Sesi yang sudah selesai tidak pernah berubah; hanya sesi yang tersisa yang mengikuti pilihan baru. */
export const mergeSessions = (cur: PlanSession[], next: PlanSession[]) => cur.map((s, i) => (s.doneAt ? s : { ...(next[i] ?? s), day: s.day }));
export async function changePlan(userId: Types.ObjectId, c: PlanChange) {
  const cur = await ensurePlan(userId);
  if (!cur) throw new HttpError(409, "Rencana mingguan tersedia setelah hasil tes awal keluar.");
  const sessions = cur.sessions as PlanSession[];
  const snapshot = { minutesPerDay: cur.minutesPerDay ?? 15, sessions, at: new Date() };
  if (c.action === "remind") await PracticePlan.updateOne({ _id: cur._id }, { $set: { remindMonday: c.on } });
  else if (c.action === "minutes") {
    const [short, long] = MENIT[c.minutes];
    await PracticePlan.updateOne({ _id: cur._id }, { $set: { minutesPerDay: c.minutes, sessions: sessions.map((s) => (s.doneAt ? s : { ...s, minutes: s.day === 5 ? long : short })), previous: snapshot }, $unset: { proposal: 1 } });
  } else if (c.action === "reject") await PracticePlan.updateOne({ _id: cur._id }, { $unset: { proposal: 1 } });
  else if (c.action === "accept") {
    if (!cur.proposal) throw new HttpError(409, "Tidak ada usulan yang menunggu persetujuan.");
    await PracticePlan.updateOne({ _id: cur._id }, { $set: { minutesPerDay: cur.proposal.minutesPerDay ?? cur.minutesPerDay, sessions: mergeSessions(sessions, cur.proposal.sessions as PlanSession[]), previous: snapshot }, $unset: { proposal: 1 } });
  } else {
    if (!cur.previous) throw new HttpError(409, "Belum ada perubahan yang bisa dibatalkan.");
    await PracticePlan.updateOne({ _id: cur._id }, { $set: { minutesPerDay: cur.previous.minutesPerDay ?? 15, sessions: mergeSessions(sessions, cur.previous.sessions as PlanSession[]) }, $unset: { previous: 1, proposal: 1 } });
  }
  return planView(await PracticePlan.findById(cur._id).lean());
}

/** Simpan usulan AI Counselor. Rencana yang berjalan tidak berubah sebelum peserta menyetujuinya. Topik di luar hasil tes diabaikan. */
export async function proposePlan(userId: Types.ObjectId, p: { reason: string; minutesPerDay: 15 | 30 | 45; focus?: string[] }) {
  const cur = await ensurePlan(userId);
  if (!cur) return null;
  const [short, long] = MENIT[p.minutesPerDay];
  const rows = topicRows(await latestScored(userId)), focus = (p.focus ?? []).map((f) => rows.find((r) => r.topic === f || r.name === f)).filter((r): r is TopicRow => !!r);
  const base = focus.length ? buildSessions([...focus, ...rows.filter((r) => !focus.includes(r))], p.minutesPerDay) : (cur.sessions as PlanSession[]).map((s) => ({ day: s.day, section: s.section, topic: s.topic, minutes: s.day === 5 ? long : short }));
  await PracticePlan.updateOne({ _id: cur._id }, { $set: { proposal: { minutesPerDay: p.minutesPerDay, sessions: mergeSessions(cur.sessions as PlanSession[], base), reason: p.reason, at: new Date() } } });
  return planView(await PracticePlan.findById(cur._id).lean());
}

export const planView = (p: PracticePlanDoc | null) => p && ({
  id: String(p._id), minutesPerDay: p.minutesPerDay ?? 15, remindMonday: p.remindMonday !== false, done: doneCount(p), total: p.sessions.length,
  sessions: p.sessions.map((s) => ({ day: s.day, section: s.section as Bagian, topic: s.topic, name: topicName(s.topic), minutes: s.minutes ?? 5, done: !!s.doneAt })),
  proposal: p.proposal ? { reason: p.proposal.reason ?? "", minutesPerDay: p.proposal.minutesPerDay ?? p.minutesPerDay ?? 15, sessions: p.proposal.sessions.map((s) => ({ day: s.day, name: topicName(s.topic), minutes: s.minutes ?? 5, done: !!s.doneAt })) } : null,
  canUndo: !!p.previous,
});
export type PlanView = NonNullable<ReturnType<typeof planView>>;
