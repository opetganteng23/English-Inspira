import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireRole, handleError } from "@/lib/rbac";
import { programRules } from "@/lib/config";
import { IdentityCheck } from "@/models/Identity";
import { Test } from "@/models/Test";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** Cek identitas terbaru untuk petugas, tanpa isi foto. */
export async function GET() {
  try {
    await requireRole(["admin"]);
    await connectDB();
    const rows = await IdentityCheck.find({}).select("-doc.enc -face.enc").sort({ updatedAt: -1 }).limit(100).lean();
    const [users, tests, rules] = await Promise.all([User.find({ _id: { $in: rows.map((r) => r.userId) } }).select("name email").lean(), Test.find({ _id: { $in: rows.map((r) => r.testId) } }).select("name").lean(), programRules()]);
    const u = new Map(users.map((x) => [String(x._id), x])), t = new Map(tests.map((x) => [String(x._id), x.name]));
    return NextResponse.json({
      days: rules.identityRetentionDays, required: rules.identityCheck,
      checks: rows.map((r) => ({ id: String(r._id), userId: String(r.userId), name: u.get(String(r.userId))?.name || "(no name)", email: u.get(String(r.userId))?.email ?? "", test: t.get(String(r.testId)) ?? "(deleted)", docType: r.docType ?? null, doc: r.doc?.at ?? null, face: r.face?.at ?? null, doneAt: r.doneAt ?? null, helpAt: r.helpAt ?? null, waivedAt: r.waivedAt ?? null, note: r.waivedNote ?? null, purgedAt: r.purgedAt ?? null, started: !!r.attemptId })),
    });
  } catch (e) { return handleError(e); }
}
