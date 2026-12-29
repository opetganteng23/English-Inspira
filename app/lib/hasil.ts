import { connectDB } from "./db";
import { getLevels, getParam } from "./config";
import { isPartialKind, percentOf } from "./attempt-kinds";
import { releasedFilter } from "./attempt-release";
import { topicRows } from "./practice";
import { penjelasanBagian, type Penjelasan } from "./analisis-id";
import { BAGIAN, namaLevel, type Bagian } from "./istilah";
import { Attempt, type AttemptDoc } from "@/models/Test";
import { User } from "@/models/User";

/** Isi halaman Hasil tes peserta (L-08): skor, bagian, topik, dan penjelasan. Tanpa teks soal, kunci, atau pembahasan. Halaman staf memakai lib/attempt-result. */
export async function hasilPeserta(a: AttemptDoc) {
  await connectDB();
  const partial = isPartialKind(a.kind);
  const [levels, pass, u, before] = await Promise.all([
    getLevels(), partial ? getParam("unit_pass_score") : null, User.findById(a.userId).select("targetScore name").lean(),
    partial ? null : Attempt.findOne({ userId: a.userId, status: "submitted", kind: { $in: ["placement", "sim"] }, finishedAt: { $lt: a.finishedAt ?? new Date() }, _id: { $ne: a._id }, ...releasedFilter() }).sort({ finishedAt: -1 }).select("kind scoreEst sectionScores").lean(),
  ]);
  const rows = topicRows(a), ai = (a.aiAnalysis ?? null) as { status?: string; indonesian?: Partial<Record<Bagian, { text: string; tips: string[] }>> } | null;
  const sections = BAGIAN.flatMap((s) => {
    const x = a.sectionScores.find((y) => y.section === s);
    if (!x) return [];
    const topics = rows.filter((t) => t.section === s).map(({ section: _s, ...t }) => { void _s; return t; });
    const v = ai?.indonesian?.[s], old = before?.sectionScores.find((y) => y.section === s);
    const penjelasan: Penjelasan = v?.text ? { text: v.text, tips: v.tips ?? [], ai: true } : penjelasanBagian(s, topics, x.raw ?? 0, x.total ?? 0);
    return [{ section: s, raw: x.raw ?? 0, total: x.total ?? 0, scaled: x.scaled ?? 0, topics, penjelasan, before: old && old.total === x.total ? old.raw ?? null : null }];
  });
  const by = [...sections].sort((x, y) => y.scaled - x.scaled || y.raw / (y.total || 1) - x.raw / (x.total || 1));
  const lv = partial || a.scoreEst == null ? null : levels.find((l) => a.scoreEst! >= l.scoreMin && a.scoreEst! <= l.scoreMax);
  const percent = partial ? percentOf(a.sectionScores) : null;
  return {
    id: String(a._id), kind: a.kind ?? "", at: a.finishedAt ?? null, score: partial ? null : a.scoreEst ?? null, level: namaLevel(lv?.name) || null, target: u?.targetScore ?? null, name: u?.name ?? "",
    percent, passScore: pass, passed: percent != null && pass != null ? percent >= pass : null,
    sections, strongest: by[0]?.section ?? null, weakest: by.length ? by[by.length - 1].section : null, before: before?.scoreEst != null ? { kind: before.kind ?? "", score: before.scoreEst } : null,
    analyzing: !ai || ai.status === "pending" || !ai.status,
  };
}
export type Hasil = Awaited<ReturnType<typeof hasilPeserta>>;
