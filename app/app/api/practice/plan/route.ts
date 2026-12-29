import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { changePlan } from "@/lib/practice";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("minutes"), minutes: z.union([z.literal(15), z.literal(30), z.literal(45)]) }),
  z.object({ action: z.literal("remind"), on: z.boolean() }),
  z.object({ action: z.enum(["accept", "reject", "undo"]) }),
]);
/** Ubah rencana mingguan. Usulan AI baru berlaku setelah "accept", dan "undo" mengembalikan rencana sebelumnya. */
export async function PATCH(req: Request) {
  try {
    const me = await requireRole(["participant", "admin"]);
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Pilihan ini tidak dikenali.");
    await connectDB();
    return NextResponse.json({ plan: await changePlan(me._id, p.data) });
  } catch (e) { return handleError(e); }
}
