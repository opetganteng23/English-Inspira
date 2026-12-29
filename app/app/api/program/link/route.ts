import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { limit } from "@/lib/ratelimit";
import { enqueueMail } from "@/lib/mailq";

/** Peserta membuka tes dari ponsel: kirim tautan persiapan ke emailnya sendiri. */
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant", "admin"]);
    const p = z.object({ testId: z.string().regex(/^[0-9a-f]{24}$/) }).safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, "Tautan ini belum bisa dikirim. Coba lagi.");
    await limit("supportEmail", `link:${me.email}`);
    await enqueueMail(me.email, "test_link", { link: `${process.env.APP_URL ?? "http://localhost:3000"}/tests/prepare/${p.data.testId}` }, { priority: 2 });
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
