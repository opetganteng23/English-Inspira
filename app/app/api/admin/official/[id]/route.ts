import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { zodMessage } from "@/lib/zod-message";
import { audit } from "@/lib/audit";
import { bookOfficial, markSent, publishOfficial } from "@/lib/official";

const score = z.number().int().min(31).max(68);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("book"), opensAt: z.coerce.date(), closesAt: z.coerce.date(), place: z.string().trim().max(200).optional(), testId: z.string().regex(/^[0-9a-f]{24}$/).nullable().optional() }),
  z.object({ action: z.literal("taken") }),
  z.object({ action: z.literal("publish"), listening: score, structure: score, reading: score }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["admin"]);
    if (!isValidObjectId(params.id)) throw new HttpError(404, "Request not found");
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, zodMessage(p.error));
    const b = p.data;
    if (b.action === "book") await bookOfficial(params.id, me._id, b);
    else if (b.action === "publish") await publishOfficial(params.id, me._id, b);
    else { if (!(await markSent({ _id: params.id }, me._id))) throw new HttpError(409, "Only a scheduled test can be marked as taken"); await audit(me._id, "official.taken", params.id); }
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
