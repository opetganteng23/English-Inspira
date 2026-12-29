import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { ensurePlan, latestScored, planView, sessionView, startSession, topicRows } from "@/lib/practice";
import { TOPIK_BAWAAN } from "@/lib/contoh-soal";
import { topicName } from "@/lib/topic-names";
import { BAGIAN } from "@/lib/istilah";
import { PracticeRetry } from "@/models/Practice";

export const dynamic = "force-dynamic";

/** Isi halaman Latihan: rencana, topik per bagian dari yang terlemah, dan soal untuk diulang. */
export async function GET() {
  try {
    const me = await requireRole(["participant", "admin"]);
    await connectDB();
    const last = await latestScored(me._id);
    const [plan, retry] = await Promise.all([ensurePlan(me._id, last), PracticeRetry.find({ userId: me._id }).sort({ createdAt: -1 }).limit(50).lean()]);
    const rows = topicRows(last);
    return NextResponse.json({
      plan: planView(plan),
      topics: Object.fromEntries(BAGIAN.map((s) => {
        const mine = rows.filter((r) => r.section === s).map((r) => ({ topic: r.topic, name: r.name, correct: r.correct, total: r.total }));
        return [s, mine.length ? mine.slice(0, 12) : TOPIK_BAWAAN[s].map((t) => ({ topic: t, name: topicName(t), correct: 0, total: 0 }))];
      })),
      retry: retry.map((r) => ({ ref: r.ref, label: r.label ?? "", topic: topicName(r.topic ?? ""), section: r.section ?? null })),
    });
  } catch (e) { return handleError(e); }
}

const schema = z.object({ kind: z.enum(["plan", "topic", "sample", "retry"]), section: z.enum(BAGIAN).optional(), topic: z.string().trim().min(1).max(80).optional() });
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant", "admin"]);
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Pilih latihannya dulu.");
    const s = await startSession(me._id, p.data);
    if (!s.items.length) throw new HttpError(409, "Soal untuk topik ini belum tersedia. Coba topik lain dulu.");
    return NextResponse.json(await sessionView(s), { status: 201 });
  } catch (e) { return handleError(e); }
}
