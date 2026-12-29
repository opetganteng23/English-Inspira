import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { connectDB } from "@/lib/db";
import { visibleTestFilter } from "@/lib/test-access";
import { officialGate } from "@/lib/official";
import { askIdentityHelp, identityNeeded, identityState, savePhoto } from "@/lib/identity";
import { Attempt, Test } from "@/models/Test";

export const dynamic = "force-dynamic";
const oid = z.string().regex(/^[0-9a-f]{24}$/);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("photo"), testId: oid, step: z.enum(["doc", "face"]), docType: z.enum(["ktp", "passport"]).default("ktp"), consent: z.literal(true), image: z.string().min(100).max(700_000) }),
  z.object({ action: z.literal("help"), testId: oid }),
]);
async function tesnya(user: Parameters<typeof visibleTestFilter>[0], id: string) {
  await connectDB();
  const t = await Test.findOne({ _id: id, ...visibleTestFilter(user) }).select("name kind scheduled").lean();
  if (!t) throw new HttpError(404, "Test not found");
  return t;
}

/** L-13: keadaan cek identitas untuk satu tes. */
export async function GET(req: Request) {
  try {
    const me = await requireRole(["participant"]);
    const id = oid.safeParse(new URL(req.url).searchParams.get("testId"));
    if (!id.success) throw new HttpError(404, "Test not found");
    return NextResponse.json(await identityState(me, await tesnya(me, id.data)), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return handleError(e); }
}

/** Simpan satu foto, atau minta bantuan petugas. Hanya sebelum tes dimulai dan selama jadwalnya terbuka. */
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant"]);
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Foto belum lengkap. Ambil fotonya sekali lagi.");
    const b = p.data, t = await tesnya(me, b.testId);
    if (!(await identityNeeded(me, t))) throw new HttpError(409, "Tes ini tidak memerlukan cek identitas.");
    if (await Attempt.exists({ userId: me._id, testId: t._id, status: "in_progress" })) throw new HttpError(409, "Tes Anda sudah dimulai, jadi cek identitas tidak perlu diulang.");
    const g = await officialGate(me, t);
    if (!g.ok) throw new HttpError(403, g.reason);
    if (b.action === "help") await askIdentityHelp(me, t);
    else await savePhoto(me, t, b);
    return NextResponse.json(await identityState(me, t));
  } catch (e) { return handleError(e); }
}
