import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { zodMessage } from "@/lib/zod-message";
import { audit } from "@/lib/audit";
import { bukaFoto, waiveIdentity } from "@/lib/identity";
import { IdentityCheck } from "@/models/Identity";

export const dynamic = "force-dynamic";
const schema = z.object({ note: z.string().trim().min(3, "Write how you confirmed this person's identity").max(300) });

/** Buka kedua foto. Setiap kali dibuka tercatat di audit. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["admin"]);
    if (!isValidObjectId(params.id)) throw new HttpError(404, "Identity check not found");
    await connectDB();
    const c = await IdentityCheck.findById(params.id).lean();
    if (!c) throw new HttpError(404, "Identity check not found");
    await audit(me._id, "pii.identity_view", params.id);
    return NextResponse.json({ doc: c.doc?.enc ? bukaFoto(c.doc) : null, face: c.face?.enc ? bukaFoto(c.face) : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) { return handleError(e); }
}

/** Izinkan mulai tanpa foto, setelah petugas memastikan identitasnya dengan cara lain. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireRole(["admin"]);
    if (!isValidObjectId(params.id)) throw new HttpError(404, "Identity check not found");
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, zodMessage(p.error));
    await waiveIdentity(params.id, me._id, p.data.note);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
