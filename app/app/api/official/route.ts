import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { requestOfficial, cancelOfficial, askChange } from "@/lib/official";
import { logEvent } from "@/lib/peristiwa";
import { WHEN } from "@/models/Official";

const schema = z.object({ action: z.enum(["request", "cancel", "change"]), nameConfirmed: z.boolean().default(false), when: z.enum(WHEN).default("any"), reason: z.string().trim().max(500).optional() });

/** Tes resmi milik peserta: minta jadwal, batalkan, atau minta ganti jadwal (L-12). */
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant"]);
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Periksa lagi isian Anda, lalu coba kirim ulang.");
    const b = p.data;
    if (b.action === "cancel") await cancelOfficial(me._id);
    else if (b.action === "change") await askChange(me._id, b);
    else { const r = await requestOfficial(me._id, b); void logEvent(me, "official_requested", { ulang: r.retake }); }
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
