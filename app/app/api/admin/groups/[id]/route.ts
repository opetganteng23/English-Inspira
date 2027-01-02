import { NextResponse } from "next/server";
import { zodMessage } from "@/lib/zod-message";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, GROUP_ROLES, ACADEMIC_ROLES, handleError, HttpError } from "@/lib/rbac";
import { sanitizePassage } from "@/lib/sanitize";
import { Audio } from "@/models/Audio";
import { QuestionGroup, Question } from "@/models/Question";
import { groupSchema } from "@/lib/admin-schemas";

async function find(id: string) {
  if (!isValidObjectId(id)) throw new HttpError(404, "Group not found");
  await connectDB();
  const g = await QuestionGroup.findById(id);
  if (!g) throw new HttpError(404, "Group not found");
  return g;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireRole(GROUP_ROLES);
    return NextResponse.json((await find(params.id)).toObject());
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(GROUP_ROLES);
    const g = await find(params.id);
    // Editor tidak boleh mengubah isi soal terbit, termasuk lewat bacaan atau audionya.
    if (me.role === "content_editor" && (await Question.exists({ groupId: g._id, status: { $nin: ["draft", "review"] } }))) throw new HttpError(403, "Published questions use this audio or passage. Ask an academic admin to change it.");
    const b = groupSchema.parse(await req.json());
    if (b.audioId && !(await Audio.exists({ _id: b.audioId }))) throw new HttpError(400, "Audio not found");
    if (b.section !== g.section && (await Question.exists({ groupId: g._id }))) throw new HttpError(409, "The category cannot be changed while questions use this group");
    g.set({ ...b, audioId: b.audioId ?? undefined, passageHtml: b.passageHtml ? sanitizePassage(b.passageHtml) : undefined });
    await g.save();
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireRole(ACADEMIC_ROLES);
    const g = await find(params.id);
    if (await Question.exists({ groupId: g._id })) throw new HttpError(409, "The group is still used by questions");
    await g.deleteOne();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
