import { NextResponse } from "next/server";
import { zodMessage } from "@/lib/zod-message";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireRole, GROUP_ROLES, handleError } from "@/lib/rbac";
import { sanitizePassage } from "@/lib/sanitize";
import { Audio } from "@/models/Audio";
import { QuestionGroup, Question } from "@/models/Question";
import { groupSchema } from "@/lib/admin-schemas";


export async function GET(req: Request) {
  try {
    const me = await requireRole(GROUP_ROLES);
    await connectDB();
    const section = new URL(req.url).searchParams.get("section");
    const groups = await QuestionGroup.find(section ? ({ section } as Record<string, unknown>) : {}).select("-passageHtml").sort({ createdAt: -1 }).limit(2000).lean();
    const [withText, audios] = await Promise.all([
      QuestionGroup.find({ passageHtml: { $nin: [null, ""] } }).distinct("_id"),
      Audio.find({ _id: { $in: groups.map((g) => g.audioId).filter((x): x is NonNullable<typeof x> => !!x) } }).select("title").lean(),
    ]);
    const texts = new Set(withText.map(String)), titles = new Map(audios.map((a) => [String(a._id), a.title]));
    const counts = await Question.aggregate([{ $match: { groupId: { $in: groups.map((g) => g._id) } } }, { $group: { _id: "$groupId", n: { $sum: 1 }, live: { $sum: { $cond: [{ $in: ["$status", ["draft", "review"]] }, 0, 1] } } } }]);
    const live = new Set(counts.filter((c) => c.live > 0).map((c) => String(c._id)));
    const n = new Map(counts.map((c) => [String(c._id), c.n]));
    return NextResponse.json({
      groups: groups.map((g) => ({ id: String(g._id), section: g.section, instruction: g.instruction, passageTitle: g.passageTitle, canDelete: me.role !== "content_editor", canEdit: me.role !== "content_editor" || !live.has(String(g._id)), hasPassage: texts.has(String(g._id)), audioTitle: g.audioId ? titles.get(String(g.audioId)) ?? null : null, audioId: g.audioId ? String(g.audioId) : null, questions: n.get(String(g._id)) ?? 0 })),
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireRole(GROUP_ROLES);
    const b = groupSchema.parse(await req.json());
    await connectDB();
    if (b.audioId && !(await Audio.exists({ _id: b.audioId }))) return NextResponse.json({ error: "Audio not found" }, { status: 400 });
    const g = await QuestionGroup.create({ ...b, audioId: b.audioId ?? undefined, passageHtml: b.passageHtml ? sanitizePassage(b.passageHtml) : undefined });
    return NextResponse.json({ id: String(g._id) }, { status: 201 });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}

export const dynamic = "force-dynamic";
