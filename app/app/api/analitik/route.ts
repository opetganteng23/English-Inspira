import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, handleError } from "@/lib/rbac";
import { logEvent } from "@/lib/peristiwa";

// Event yang hanya diketahui peramban. Selebihnya dicatat server di tempat kejadiannya.
const schema = z.discriminatedUnion("name", [
  z.object({ name: z.literal("certificate_shared"), tujuan: z.enum(["profil", "postingan", "WhatsApp", "tautan"]) }),
  z.object({ name: z.literal("help_no_result"), jumlahKata: z.number().int().min(1).max(50) }),
]);
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant", "admin"], { allowEnded: true });
    const { name, ...props } = schema.parse(await req.json());
    await logEvent(me, name, props);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
