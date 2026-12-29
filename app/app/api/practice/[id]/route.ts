import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { answerItem, mySession, sessionView } from "@/lib/practice";
import { logEvent } from "@/lib/peristiwa";
import { topicName } from "@/lib/topic-names";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["participant", "admin"]);
    return NextResponse.json(await sessionView((await mySession(me._id, params.id)).toObject()));
  } catch (e) { return handleError(e); }
}

const schema = z.object({ ref: z.string().min(3).max(60), choice: z.number().int().min(0).max(9) });
/** Jawab satu soal. Kunci dan pembahasan baru dikirim setelah ini. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["participant", "admin"]);
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Pilih salah satu jawaban dulu.");
    const { session, finished } = await answerItem(me._id, params.id, p.data.ref, p.data.choice);
    const v = await sessionView(session);
    if (finished) {
      if (session.kind === "sample") { await logEvent(me, "onboarding_step_done", { langkah: "contoh soal", dilewati: false }); await logEvent(me, "prep_item_done", { jenis: "contoh soal" }); }
      else await logEvent(me, "practice_completed", { topik: topicName(session.topic ?? "campuran"), benar: v.correct, total: v.items.length });
    }
    return NextResponse.json(v);
  } catch (e) { return handleError(e); }
}
