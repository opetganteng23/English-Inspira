import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireRole, handleError } from "@/lib/rbac";
import { OfficialRequest, OFFICIAL_STORED } from "@/models/Official";
import { Test, Attempt } from "@/models/Test";
import { User } from "@/models/User";
import { Institution } from "@/models/Institution";
import { Certificate } from "@/models/Itp";

export const dynamic = "force-dynamic";

/** Permintaan tes resmi untuk penyelenggara. */
export async function GET(req: Request) {
  try {
    await requireRole(["admin"]);
    await connectDB();
    const s = new URL(req.url).searchParams.get("status") ?? "";
    const filter = (OFFICIAL_STORED as readonly string[]).includes(s) ? { status: s } : { status: { $ne: "cancelled" } };
    const rows = await OfficialRequest.find(filter as never).sort({ updatedAt: -1 }).limit(300).lean();
    const [users, insts, tests, certs, attempts, counts] = await Promise.all([
      User.find({ _id: { $in: rows.map((r) => r.userId) } }).select("email").lean(), Institution.find({ _id: { $in: rows.map((r) => r.institutionId).filter(Boolean) } } as never).select("name").lean(),
      Test.find({ kind: "final", active: true }).select("name").sort({ name: 1 }).lean(), Certificate.find({ _id: { $in: rows.map((r) => r.certificateId).filter(Boolean) } } as never).select("number").lean(),
      Attempt.find({ _id: { $in: rows.map((r) => r.attemptId).filter(Boolean) } } as never).select("sectionScores status").lean(),
      OfficialRequest.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    const by = <T extends { _id: unknown }>(l: T[]) => new Map(l.map((x) => [String(x._id), x]));
    const u = by(users), i = by(insts), c = by(certs), a = by(attempts), t = by(tests);
    return NextResponse.json({
      tests: tests.map((x) => ({ id: String(x._id), name: x.name })), counts: Object.fromEntries(counts.map((x) => [x._id, x.n])),
      requests: rows.map((r) => ({
        id: String(r._id), userId: String(r.userId), name: r.fullName, email: u.get(String(r.userId))?.email ?? "(deleted)", institution: i.get(String(r.institutionId))?.name ?? null, status: r.status, retake: !!r.retake,
        when: r.when, reason: r.reason ?? null, simScore: r.simScore ?? null, target: r.target ?? null, askedAt: (r as { createdAt?: Date }).createdAt ?? null, opensAt: r.opensAt ?? null, closesAt: r.closesAt ?? null, place: r.place ?? null,
        testId: r.testId ? String(r.testId) : null, testName: t.get(String(r.testId))?.name ?? null, change: r.change ?? null, started: !!r.attemptId, score: r.score?.total ? r.score : null, certificate: c.get(String(r.certificateId))?.number ?? null,
        // Hasil hitungan aplikasi, sebagai pembanding saat penyelenggara mengisi skor resmi.
        computed: a.get(String(r.attemptId))?.status === "submitted" ? Object.fromEntries((a.get(String(r.attemptId))!.sectionScores ?? []).map((x) => [x.section, x.scaled])) : null,
      })),
    });
  } catch (e) { return handleError(e); }
}
