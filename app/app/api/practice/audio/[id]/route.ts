import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { signAudioToken } from "@/lib/audio-store";
import { PracticeSession } from "@/models/Practice";
import { Question, QuestionGroup } from "@/models/Question";

export const dynamic = "force-dynamic";

/** Audio latihan: hanya untuk audio yang soalnya ada di sesi latihan peserta ini. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["participant", "admin"]);
    if (!isValidObjectId(params.id)) throw new HttpError(404, "Audio not found");
    await connectDB();
    const s = await PracticeSession.find({ userId: me._id, status: { $in: ["active", "done"] } }).sort({ createdAt: -1 }).limit(5).select("items.ref").lean();
    const ids = s.flatMap((x) => x.items.map((i) => i.ref)).filter((r) => r.startsWith("q:")).map((r) => r.slice(2));
    const groups = await QuestionGroup.find({ audioId: params.id }).select("_id").lean();
    if (!ids.length || !groups.length || !(await Question.exists({ _id: { $in: ids }, groupId: { $in: groups.map((g) => g._id) } }))) throw new HttpError(404, "Audio not found");
    return new NextResponse(null, { status: 307, headers: { Location: `/api/audio/${params.id}?token=${await signAudioToken(params.id, "practice")}`, "Cache-Control": "no-store" } });
  } catch (e) { return handleError(e); }
}
