import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireRole, handleError } from "@/lib/rbac";
import { User } from "@/models/User";
import { TARGETS } from "@/lib/istilah";
import { logEvent } from "@/lib/peristiwa";

const schema = z.object({
  goal: z.enum(["graduation", "scholarship", "career", "other"]).nullable().optional(),
  target: z.number().int().refine((n) => (TARGETS as readonly number[]).includes(n)).nullable().optional(),
  skip: z.enum(["goal", "target", "sample"]).optional(),
  prep: z.enum(["device", "sample", "rules"]).optional(),
});

/** Langkah Beranda akun baru dan persiapan tes. Null berarti "belum tahu". */
export async function POST(req: Request) {
  try {
    const me = await requireRole(["participant", "admin"]);
    const b = schema.parse(await req.json());
    await connectDB();
    const set: Record<string, unknown> = {}, unset: Record<string, 1> = {};
    if (b.goal !== undefined) { if (b.goal) set.goal = b.goal; set["onboarding.goal"] = b.goal ? "done" : "skipped"; }
    if (b.target !== undefined) { if (b.target) set.targetScore = b.target; else unset.targetScore = 1; set["onboarding.target"] = b.target ? "done" : "skipped"; }
    if (b.skip) set[`onboarding.${b.skip}`] = "skipped";
    if (b.prep) set[`prep.${b.prep}`] = new Date();
    await User.updateOne({ _id: me._id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
    if (b.goal !== undefined) await logEvent(me, "onboarding_step_done", { langkah: "tujuan", dilewati: !b.goal });
    if (b.target !== undefined) await logEvent(me, "onboarding_step_done", { langkah: "target", dilewati: !b.target });
    if (b.skip) await logEvent(me, "onboarding_step_done", { langkah: { goal: "tujuan", target: "target", sample: "contoh soal" }[b.skip], dilewati: true });
    if (b.prep) await logEvent(me, "prep_item_done", { jenis: { device: "perangkat", sample: "contoh soal", rules: "aturan" }[b.prep] });
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
