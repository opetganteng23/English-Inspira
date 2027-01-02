import { NextResponse } from "next/server";
import { z } from "zod";
import { zodMessage } from "@/lib/zod-message";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError, ACADEMIC_ROLES } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { ensureBaseline, recordQuestionVersion } from "@/lib/question-versions";
import { Question, QuestionGroup } from "@/models/Question";

export const dynamic = "force-dynamic";

const oid = z.string().regex(/^[0-9a-f]{24}$/);
const input = z.object({
  ids: z.array(oid).min(1, "Choose at least one question").max(200, "Maximum 200 questions at once"),
  action: z.enum(["publish", "draft", "archive", "set_group"]),
  groupId: oid.optional(),
});
const STATUS = { publish: "published", draft: "draft", archive: "archived" } as const;

/** Ubah status atau kaitkan bacaan/audio untuk banyak soal sekaligus. Yang tidak memenuhi syarat dilewati dan dilaporkan. Tidak ada hapus massal. */
export async function POST(req: Request) {
  try {
    const admin = await requireRole(ACADEMIC_ROLES);
    const b = input.parse(await req.json());
    await connectDB();
    const group = b.action === "set_group" ? await QuestionGroup.findById(b.groupId ?? null).select("section").lean() : null;
    if (b.action === "set_group" && !group) throw new HttpError(400, "Choose an audio or passage group");
    let done = 0;
    const skipped: { stem: string; reason: string }[] = [];
    for (const q of await Question.find({ _id: { $in: b.ids } })) {
      const why = group
        ? q.section !== group.section ? `It is a ${q.section} question, the group is ${group.section}` : String(q.groupId) === String(group._id) ? "Already in this group" : ""
        : q.status === STATUS[b.action as keyof typeof STATUS] ? `Already ${q.status}` : b.action === "publish" && !q.tags.length ? "It has no skill + topic tag" : "";
      if (why) { skipped.push({ stem: q.stem.slice(0, 120), reason: why }); continue; }
      await ensureBaseline(q._id, q.toObject());
      if (group) q.groupId = group._id; else q.status = STATUS[b.action as keyof typeof STATUS];
      await q.save();
      await recordQuestionVersion(q._id, q.toObject(), admin._id);
      await audit(admin._id, "question.update", String(q._id), { bulk: true, action: b.action });
      done++;
    }
    return NextResponse.json({ ok: true, done, skipped });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}
