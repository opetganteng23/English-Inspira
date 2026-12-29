import { NextResponse } from "next/server";
import { zodMessage } from "@/lib/zod-message";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { counselorAccess } from "@/lib/counselor-access";
import { buildCounselorContext } from "@/lib/analysis";
import { proposePlan } from "@/lib/practice";
import { programRules } from "@/lib/config";
import { counselorReply, detectDistress, DISTRESS_NOTICE } from "@/lib/ai";
import { CounselorThread } from "@/models/Counselor";
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { requireFeature } from "@/lib/features";

const perMinute = new RateLimiterMemory({ points: 6, duration: 60 });
const schema = z.object({ content: z.string().trim().min(1, "Tulis dulu pertanyaan Anda.").max(1500, "Pertanyaan paling panjang 1.500 huruf.") });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    await requireFeature("aiCounselor");
    const user = await requireRole(["participant", "admin"]);
    const { content } = schema.parse(await req.json());
    try { await perMinute.consume(String(user._id)); } catch (e) { if (e instanceof RateLimiterRes) throw new HttpError(429, "Tunggu sebentar sebelum bertanya lagi."); throw e; }
    if (!isValidObjectId(params.id)) throw new HttpError(404, "Conversation not found");
    await connectDB();
    const thread = await CounselorThread.findOne({ _id: params.id, userId: user._id });
    if (!thread) throw new HttpError(404, "Conversation not found");

    // Kuota dicek dari entitlement/jatah gratis, bukan dari klien.
    const access = await counselorAccess(user._id);
    if (!access.allowed) throw new HttpError(429, access.reason ?? "Jatah pertanyaan bulan ini sudah habis.");

    const now = new Date();
    thread.messages.push({ role: "user", content, at: now } as never);

    // Tanda stres berat: tampilkan info bantuan profesional, tandai untuk admin, tanpa memanggil AI.
    if (detectDistress(content)) {
      thread.messages.push({ role: "assistant", content: DISTRESS_NOTICE, at: new Date() } as never);
      thread.flagged = true; thread.reviewed = false;
      await thread.save();
      return NextResponse.json({ reply: DISTRESS_NOTICE, actionPlan: [], access: await counselorAccess(user._id) });
    }

    const history = thread.messages.slice(0, -1).map((m) => ({ role: m.role as "user" | "assistant", content: m.content ?? "" }));
    const ctx = await buildCounselorContext(user._id);
    if (!ctx.attempts.length && !(await programRules()).counselorBeforeResult) throw new HttpError(403, "AI Counselor terbuka setelah hasil tes awal Anda keluar.");
    const { result, mock } = await counselorReply(ctx, history, content);

    thread.messages.push({ role: "assistant", content: result.reply, at: new Date(), mock, tip: result.tip, link: result.link } as never);
    // Usulan rencana disimpan terpisah; rencana yang berjalan tidak berubah sebelum peserta setuju.
    const plan = result.planProposal && ctx.attempts.length ? await proposePlan(user._id, result.planProposal) : null;
    if ((thread.title === "Percakapan baru" || thread.title === "New conversation")) thread.title = content.slice(0, 40);
    await thread.save();
    return NextResponse.json({
      reply: result.reply, tip: result.tip ?? null, link: result.link ?? null, mock, plan,
      actionPlan: thread.actionPlan.map((p) => ({ id: String(p._id), text: p.text, done: p.done, dueAt: p.dueAt ?? null })),
      access: await counselorAccess(user._id),
    });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}
