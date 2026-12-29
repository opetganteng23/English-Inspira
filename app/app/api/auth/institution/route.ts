import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Institution } from "@/models/Institution";
import { activeInstitution } from "@/lib/participants";
import { limit, clientIp } from "@/lib/ratelimit";
import { handleError, HttpError } from "@/lib/rbac";

const BAD = "Institution code not found. Check the code with your institution.";
/** Langkah 1 Buat akun: kode dikenali, nama institusinya tampil. Dibatasi per IP agar kode tidak bisa ditebak beruntun. */
export async function POST(req: Request) {
  try {
    await limit("registerIp", clientIp(req));
    const p = z.object({ code: z.string().trim().min(3).max(20).transform((s) => s.toUpperCase()) }).safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, BAD);
    await connectDB();
    const found = await Institution.findOne({ code: p.data.code }).select("_id").lean();
    if (!found) throw new HttpError(400, BAD);
    const inst = await activeInstitution(found._id);
    if ((inst.seatsUsed ?? 0) >= (inst.seats ?? 0)) throw new HttpError(409, "This institution has no seats left. Contact your institution.");
    return NextResponse.json({ name: inst.name });
  } catch (e) { return handleError(e); }
}
