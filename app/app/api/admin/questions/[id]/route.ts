import { registerQuestionType } from "@/lib/question-types";
import { recordQuestionVersion, ensureBaseline } from "@/lib/question-versions";
import { NextResponse } from "next/server";
import { zodMessage } from "@/lib/zod-message";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError, CONTENT_ROLES, ACADEMIC_ROLES } from "@/lib/rbac";
import { Question } from "@/models/Question";
import { Test } from "@/models/Test";
import { AuditLog } from "@/models/AuditLog";
import { questionSchema } from "@/lib/admin-schemas";
import { assertEditorMay, testsUsing } from "@/lib/question-admin";

async function find(id: string) {
  if (!isValidObjectId(id)) throw new HttpError(404, "Question not found");
  await connectDB();
  const q = await Question.findById(id);
  if (!q) throw new HttpError(404, "Question not found");
  return q;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireRole(CONTENT_ROLES);
    const q = await find(params.id);
    return NextResponse.json({ ...q.toObject(), usedIn: await testsUsing(q._id) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireRole(CONTENT_ROLES);
    const q = await find(params.id);
    const body = questionSchema.parse(await req.json());
    assertEditorMay(admin.role, q.status, body.status);
    // Ubah kunci/pilihan pada soal yang sudah dipakai tes mengubah skor lama; dicatat di audit.
    const used = await Test.exists({ "sections.questionIds": q._id });
    await ensureBaseline(q._id, q.toObject());
    q.set({ ...body, groupId: body.groupId ?? undefined });
    await q.save();
    await registerQuestionType(q.section, q.type);
    const ver = await recordQuestionVersion(q._id, q.toObject(), admin._id);
    await AuditLog.create({ actorId: admin._id, action: "question.update", target: String(q._id), meta: { usedInTest: !!used, version: ver?.version, changed: ver?.changed } });
    return NextResponse.json({ ok: true, usedInTest: !!used });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireRole(ACADEMIC_ROLES);
    const q = await find(params.id);
    const used = await testsUsing(q._id);
    if (used.length) throw new HttpError(409, `This question is used in ${used.map((t) => `"${t.name}"`).join(", ")}. Remove it from the test first, or archive the question so it cannot be added to new tests.`);
    await q.deleteOne();
    await AuditLog.create({ actorId: admin._id, action: "question.delete", target: params.id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
